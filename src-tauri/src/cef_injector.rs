use serde::Deserialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
#[cfg(windows)]
use std::os::windows::process::CommandExt;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tiny_http::{Header, Method, Response, Server};
use tungstenite::{connect, Message};

#[derive(Debug, Clone, Default)]
pub struct RuntimeStatus {
    pub server_running: bool,
    pub server_port: u16,
    pub cef_ready: bool,
    pub injected: bool,
    pub total_games: usize,
    pub total_collections: usize,
    pub account_uid: String,
}

#[derive(Debug, Deserialize)]
struct CdpTarget {
    id: String,
    #[serde(rename = "type")]
    target_type: String,
    title: Option<String>,
    url: Option<String>,
    #[serde(rename = "webSocketDebuggerUrl")]
    ws_url: Option<String>,
}

fn mime_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "application/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

fn is_allowed_origin(origin: &str, port: u16) -> bool {
    let o = origin.trim().trim_end_matches('/');
    o == format!("http://127.0.0.1:{port}")
        || o == format!("http://localhost:{port}")
        || o == "https://steamloopback.host"
        || o == "http://tauri.localhost"
        || o == "tauri://localhost"
}

fn is_allowed_steam_protocol(url: &str) -> bool {
    if let Some(id) = url.strip_prefix("steam://rungameid/") {
        return !id.is_empty() && id.len() <= 12 && id.chars().all(|c| c.is_ascii_digit());
    }
    matches!(
        url,
        "steam://run/250820"
            | "steam://open/bigpicture"
            | "steam://settings/controller"
            | "steam://url/SteamIDMyProfile"
            | "steam://open/library"
    )
}

/// 启动内嵌本地静态 + Steam 封面缓存 HTTP 服务（纯离线 127.0.0.1，严格 Origin 白名单）
pub fn spawn_local_http_server(
    port: u16,
    dist_dir: PathBuf,
    steam_cache_dir: Arc<Mutex<PathBuf>>,
    library_json_path: PathBuf,
    config_path: PathBuf,
    shared_lang: Arc<Mutex<String>>,
    status: Arc<Mutex<RuntimeStatus>>,
    on_open_settings: Arc<dyn Fn() + Send + Sync>,
) {
    thread::spawn(move || {
        let addr = format!("127.0.0.1:{port}");
        let server = match Server::http(&addr) {
            Ok(s) => {
                if let Ok(mut st) = status.lock() {
                    st.server_running = true;
                    st.server_port = port;
                }
                s
            }
            Err(_) => {
                // 若端口已被另一个实例占用，标记为运行中以复用
                if let Ok(mut st) = status.lock() {
                    st.server_running = true;
                    st.server_port = port;
                }
                return;
            }
        };

        for mut request in server.incoming_requests() {
            let raw_url = request.url().to_string();
            let clean = raw_url.split('?').next().unwrap_or("/");
            let req_origin = request
                .headers()
                .iter()
                .find(|h| h.field.equiv("Origin"))
                .map(|h| h.value.as_str().to_string());

            let origin_ok = match &req_origin {
                Some(o) => is_allowed_origin(o, port),
                None => true,
            };

            let cors_origin = match &req_origin {
                Some(o) if is_allowed_origin(o, port) => o.clone(),
                _ => format!("http://127.0.0.1:{port}"),
            };
            let cors = Header::from_bytes("Access-Control-Allow-Origin", cors_origin.as_bytes()).unwrap();

            if request.method() == &Method::Options {
                if !origin_ok {
                    let _ = request.respond(Response::from_string("Forbidden").with_status_code(403));
                    continue;
                }
                let resp = Response::from_string("")
                    .with_status_code(204)
                    .with_header(cors)
                    .with_header(
                        Header::from_bytes("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
                            .unwrap(),
                    );
                let _ = request.respond(resp);
                continue;
            }

            if clean.starts_with("/__") && !origin_ok {
                let _ = request.respond(
                    Response::from_string(r#"{"ok":false,"error":"forbidden_origin"}"#)
                        .with_status_code(403),
                );
                continue;
            }

            if let Some(rest) = clean.strip_prefix("/__custom_art__/") {
                let parts: Vec<&str> = rest.split('/').collect();
                let valid = parts.len() == 2
                    && !parts[0].is_empty()
                    && parts[0].len() <= 12
                    && parts[0].chars().all(|c| c.is_ascii_digit())
                    && matches!(parts[1], "front" | "spine" | "back");
                if !valid {
                    let _ = request.respond(
                        Response::from_string(r#"{"ok":false,"error":"invalid_slot"}"#)
                            .with_status_code(400)
                            .with_header(cors),
                    );
                    continue;
                }
                let custom_dir = config_path
                    .parent()
                    .unwrap_or_else(|| Path::new("."))
                    .join("custom-art")
                    .join(parts[0]);
                let file_path = custom_dir.join(format!("{}.img", parts[1]));

                match request.method() {
                    Method::Get => {
                        if let Ok(file) = fs::File::open(&file_path) {
                            let resp = Response::from_file(file)
                                .with_header(cors)
                                .with_header(Header::from_bytes("Content-Type", "image/png").unwrap())
                                .with_header(Header::from_bytes("Cache-Control", "no-cache").unwrap());
                            let _ = request.respond(resp);
                        } else {
                            let _ = request.respond(
                                Response::from_string("Not Found")
                                    .with_status_code(404)
                                    .with_header(cors),
                            );
                        }
                    }
                    Method::Post => {
                        let mut bytes: Vec<u8> = Vec::new();
                        let reader = request.as_reader();
                        let mut limited = std::io::Read::take(reader, 10 * 1024 * 1024);
                        if std::io::Read::read_to_end(&mut limited, &mut bytes).is_ok() && !bytes.is_empty() {
                            let _ = fs::create_dir_all(&custom_dir);
                            if fs::write(&file_path, &bytes).is_ok() {
                                let resp = Response::from_string(r#"{"ok":true}"#)
                                    .with_header(cors)
                                    .with_header(
                                        Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                                            .unwrap(),
                                    );
                                let _ = request.respond(resp);
                                continue;
                            }
                        }
                        let _ = request.respond(
                            Response::from_string(r#"{"ok":false,"error":"write_failed"}"#)
                                .with_status_code(500)
                                .with_header(cors),
                        );
                    }
                    Method::Delete => {
                        let _ = fs::remove_file(&file_path);
                        let resp = Response::from_string(r#"{"ok":true}"#)
                            .with_header(cors)
                            .with_header(
                                Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                                    .unwrap(),
                            );
                        let _ = request.respond(resp);
                    }
                    _ => {
                        let _ = request.respond(
                            Response::from_string("Method Not Allowed")
                                .with_status_code(405)
                                .with_header(cors),
                        );
                    }
                }
                continue;
            }

            if clean == "/__open_settings__" {
                if request.method() != &Method::Post {
                    let _ = request.respond(
                        Response::from_string(r#"{"ok":false,"error":"method_not_allowed"}"#)
                            .with_status_code(405)
                            .with_header(cors),
                    );
                    continue;
                }
                (on_open_settings)();
                let resp = Response::from_string(r#"{"ok":true}"#)
                    .with_header(cors)
                    .with_header(
                        Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                            .unwrap(),
                    );
                let _ = request.respond(resp);
                continue;
            }

            if clean == "/__steam_open__" {
                if request.method() != &Method::Post {
                    let _ = request.respond(
                        Response::from_string(r#"{"ok":false,"error":"method_not_allowed"}"#)
                            .with_status_code(405)
                            .with_header(cors),
                    );
                    continue;
                }
                let query = raw_url.splitn(2, '?').nth(1).unwrap_or("");
                let mut target_url = String::new();
                for pair in query.split('&') {
                    if let Some(val) = pair.strip_prefix("url=") {
                        target_url = percent_decode(val);
                        break;
                    }
                }
                if is_allowed_steam_protocol(&target_url) {
                    #[cfg(windows)]
                    {
                        const CREATE_NO_WINDOW: u32 = 0x08000000;
                        let steam_exe = steam_cache_dir
                            .lock()
                            .ok()
                            .and_then(|p| p.parent().and_then(|a| a.parent()).map(|s| s.join("steam.exe")))
                            .filter(|p| p.is_file());
                        if let Some(exe) = steam_exe {
                            let _ = Command::new(exe)
                                .args(["--", &target_url])
                                .creation_flags(CREATE_NO_WINDOW)
                                .spawn();
                        } else {
                            let _ = Command::new("rundll32.exe")
                                .args(["url.dll,FileProtocolHandler", &target_url])
                                .creation_flags(CREATE_NO_WINDOW)
                                .spawn();
                        }
                    }
                    let resp = Response::from_string(r#"{"ok":true}"#)
                        .with_header(cors)
                        .with_header(
                            Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                                .unwrap(),
                        );
                    let _ = request.respond(resp);
                } else {
                    let resp = Response::from_string(r#"{"ok":false,"error":"invalid_url"}"#)
                        .with_status_code(400)
                        .with_header(cors);
                    let _ = request.respond(resp);
                }
                continue;
            }

            if clean == "/__steam_lang__" {
                let query = raw_url.splitn(2, '?').nth(1).unwrap_or("");
                let mut requested_lang = None;
                for pair in query.split('&') {
                    if let Some(val) = pair.strip_prefix("lang=") {
                        let decoded = percent_decode(val);
                        if matches!(
                            decoded.as_str(),
                            "auto" | "zh-CN" | "zh-TW" | "en" | "ja" | "ko"
                        ) {
                            requested_lang = Some(decoded);
                        }
                        break;
                    }
                }
                if let Some(new_lang) = requested_lang {
                    if let Ok(mut g) = shared_lang.lock() {
                        *g = new_lang.clone();
                    }
                    if let Ok(text) = fs::read_to_string(&config_path) {
                        if let Ok(mut val) = serde_json::from_str::<serde_json::Value>(&text) {
                            if let Some(obj) = val.as_object_mut() {
                                obj.insert(
                                    "language".to_string(),
                                    serde_json::Value::String(new_lang),
                                );
                                if let Ok(out) = serde_json::to_string_pretty(&val) {
                                    let _ = fs::write(&config_path, out);
                                }
                            }
                        }
                    }
                }
                let cur_lang = shared_lang
                    .lock()
                    .map(|g| g.clone())
                    .unwrap_or_else(|_| "auto".to_string());
                let body = serde_json::json!({ "language": cur_lang }).to_string();
                let resp = Response::from_string(body)
                    .with_header(cors)
                    .with_header(
                        Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                            .unwrap(),
                    )
                    .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
                let _ = request.respond(resp);
                continue;
            }

            if clean == "/__steam_avatar__" {
                let steam_dir_opt = steam_cache_dir
                    .lock()
                    .ok()
                    .and_then(|p| p.parent().and_then(|a| a.parent()).map(|s| s.to_path_buf()));
                let uid_str = status
                    .lock()
                    .ok()
                    .map(|s| s.account_uid.clone())
                    .unwrap_or_default();
                let avatar_path = steam_dir_opt.and_then(|sd| {
                    let uid: u64 = uid_str.parse().ok()?;
                    let steam_id64 = 76561197960265728u64.saturating_add(uid);
                    let p = sd.join("config").join("avatarcache").join(format!("{steam_id64}.png"));
                    if p.is_file() { Some(p) } else { None }
                });
                if let Some(p) = avatar_path {
                    if let Ok(file) = fs::File::open(&p) {
                        let resp = Response::from_file(file)
                            .with_header(cors)
                            .with_header(Header::from_bytes("Content-Type", "image/png").unwrap())
                            .with_header(
                                Header::from_bytes("Cache-Control", "public, max-age=3600").unwrap(),
                            );
                        let _ = request.respond(resp);
                        continue;
                    }
                }
                let _ = request.respond(Response::from_string("Not Found").with_status_code(404));
                continue;
            }

            if clean == "/__steam_profile__.json" {
                let steam_dir_opt = steam_cache_dir
                    .lock()
                    .ok()
                    .and_then(|p| p.parent().and_then(|a| a.parent()).map(|s| s.to_path_buf()));
                let uid_str = status
                    .lock()
                    .ok()
                    .map(|s| s.account_uid.clone())
                    .unwrap_or_default();
                let profile_json = resolve_steam_profile_json(steam_dir_opt.as_deref(), &uid_str);
                let resp = Response::from_string(profile_json)
                    .with_header(cors)
                    .with_header(
                        Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                            .unwrap(),
                    )
                    .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
                let _ = request.respond(resp);
                continue;
            }

            if clean == "/__steam_library__.json" {
                if let Ok(data) = fs::read(&library_json_path) {
                    let resp = Response::from_data(data)
                        .with_header(cors)
                        .with_header(
                            Header::from_bytes("Content-Type", "application/json; charset=utf-8")
                                .unwrap(),
                        )
                        .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
                    let _ = request.respond(resp);
                } else {
                    let _ = request.respond(Response::from_string("Not Found").with_status_code(404));
                }
                continue;
            }

            if let Some(rel) = clean.strip_prefix("/__steam_cache__/") {
                let cache_root = steam_cache_dir.lock().unwrap().clone();
                let candidate = cache_root.join(rel);
                if let (Ok(canon_root), Ok(canon_file)) =
                    (cache_root.canonicalize(), candidate.canonicalize())
                {
                    if canon_file.starts_with(&canon_root) && canon_file.is_file() {
                        if let Ok(file) = fs::File::open(&canon_file) {
                            let resp = Response::from_file(file)
                                .with_header(cors)
                                .with_header(
                                    Header::from_bytes("Content-Type", mime_for(&canon_file))
                                        .unwrap(),
                                )
                                .with_header(
                                    Header::from_bytes("Cache-Control", "public, max-age=86400")
                                        .unwrap(),
                                );
                            let _ = request.respond(resp);
                            continue;
                        }
                    }
                }
                let _ = request.respond(Response::from_string("Not Found").with_status_code(404));
                continue;
            }

            let rel_path = if clean == "/" {
                "index.html"
            } else {
                clean.trim_start_matches('/')
            };
            let mut target = dist_dir.join(rel_path);
            if !target.is_file() {
                target = dist_dir.join("index.html");
            }

            if let Ok(file) = fs::File::open(&target) {
                let resp = Response::from_file(file)
                    .with_header(cors)
                    .with_header(Header::from_bytes("Content-Type", mime_for(&target)).unwrap())
                    .with_header(Header::from_bytes("Cache-Control", "no-cache").unwrap());
                let _ = request.respond(resp);
            } else {
                let _ = request
                    .respond(Response::from_string("dist/index.html missing").with_status_code(500));
            }
        }
    });
}

fn build_injection_js(app_url: &str) -> String {
    format!(
        r#"
(() => {{
  const APP_URL = {app_url_json};
  const BTN_ID = 'steam-3d-disc-shelf-nav-btn';
  const OVERLAY_ID = 'steam-3d-disc-shelf-overlay';
  const STYLE_ID = 'steam-3d-disc-shelf-style';
  if (window.__STEAM_SHELF_NAV_VERSION__ !== 7) {{
    window.__STEAM_3D_SHELF_UNMOUNT__?.();
    window.__STEAM_SHELF_NAV_VERSION__ = 7;
  }}

  window.__STEAM_3D_SHELF_UNMOUNT__ = () => {{
    window.__STEAM_3D_SHELF_OBSERVER__?.disconnect();
    window.__STEAM_3D_SHELF_OBSERVER__ = null;
    document.getElementById(BTN_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
    document.getElementById(OVERLAY_ID)?.remove();
    window.__STEAM_SHELF_NAV_VERSION__ = 0;
  }};

  function resolveShelfNavLabel(overrideLang) {{
    const raw = (overrideLang && overrideLang !== 'auto'
      ? overrideLang
      : (document.documentElement.lang || navigator.language || 'en')
    ).toLowerCase().replace('_', '-');
    if (raw.startsWith('zh') || raw === 'schinese' || raw === 'tchinese') return {{ text: '收藏架', title: '打开 Steam 3D 实体光盘收藏室', lang: raw.includes('tw') || raw.includes('hk') ? 'zh-TW' : 'zh-CN' }};
    if (raw.startsWith('ja') || raw === 'japanese') return {{ text: 'シェルフ', title: 'Steam 3D パッケージ棚を開く', lang: 'ja' }};
    if (raw.startsWith('ko') || raw === 'korean') return {{ text: '선반', title: 'Steam 3D 블루레이 선반 열기', lang: 'ko' }};
    return {{ text: 'SHELF', title: 'Open Steam 3D Disc Shelf', lang: 'en' }};
  }}

  function applyShelfNavLabel(btn, overrideLang) {{
    if (!btn) return;
    const info = resolveShelfNavLabel(overrideLang);
    const inner = btn.querySelector('div, span') || btn;
    if (inner.textContent !== info.text) inner.textContent = info.text;
    btn.title = info.title;
    btn.setAttribute('lang', info.lang);
  }}

  if (!document.getElementById(STYLE_ID)) {{
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${{BTN_ID}} {{
        cursor: pointer;
        user-select: none;
        white-space: nowrap;
        -webkit-app-region: no-drag;
      }}
      #${{BTN_ID}}.is-fallback-nav {{
        display: inline-flex;
        align-items: center;
        position: relative;
        color: #dcdedf;
        padding: 0 10px;
      }}
      #${{BTN_ID}}.is-fallback-nav.is-active {{ color: #1a9fff !important; }}
      #${{BTN_ID}}.is-fallback-nav.is-active::after {{
        content: '';
        position: absolute;
        left: 10px; right: 10px; bottom: 0;
        height: 3px; border-radius: 2px;
        background: #1a9fff;
      }}
      #${{OVERLAY_ID}} {{
        position: fixed;
        left: 0; right: 0; bottom: 0; top: 66px;
        z-index: 99999;
        background: #101319;
        display: none;
      }}
      #${{OVERLAY_ID}}.is-visible {{ display: block; }}
      #${{OVERLAY_ID}} iframe {{
        width: 100%; height: 100%;
        border: none; display: block;
        background: #101319;
      }}
    `;
    document.head.appendChild(style);
  }}

  function findSuperNav() {{
    const byClass = document.querySelector(
      '._2D64jIEK7wpUR_NlObDW76, [class*="supernav_SuperNav_"], [class*="steamdesktop_SuperNavBar_"] [class*="SuperNav"]'
    );
    if (byClass) return byClass;
    for (const el of document.querySelectorAll('div, nav, button, span')) {{
      const t = (el.textContent || '').trim().toUpperCase();
      if (t === '商店' || t === 'STORE') {{
        let p = el.parentElement;
        for (let d = 0; d < 4 && p; d++) {{
          const pt = (p.textContent || '').toUpperCase();
          if ((pt.includes('库') || pt.includes('LIBRARY')) && (pt.includes('社区') || pt.includes('COMMUNITY')) && p.children.length >= 3 && p.children.length <= 10) {{
            return p;
          }}
          p = p.parentElement;
        }}
      }}
    }}
    return null;
  }}

  function findLibraryLabel(nav) {{
    if (!nav) return null;
    return Array.from(nav.querySelectorAll('*')).find((el) =>
      Array.from(el.childNodes).some((n) => n.nodeType === 3 &&
        /^(库|庫|library)$/i.test(n.textContent.trim())) && el.getClientRects().length
    ) || null;
  }}

  function syncTypography(btn, nav) {{
    const label = findLibraryLabel(nav);
    if (!label) return;
    const ts = getComputedStyle(label);
    btn.setAttribute('lang', 'zh-CN');
    btn.style.fontFamily = '"Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", sans-serif';
    for (const prop of ['fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'textShadow']) {{
      btn.style[prop] = ts[prop];
    }}
    btn.style.letterSpacing = '0.02em';
    btn.style.paddingInline = '7px';
    btn.style.alignSelf = 'center';
    btn.style.transform = 'none';
    const r1 = label.getBoundingClientRect();
    const r2 = btn.getBoundingClientRect();
    if (r1.height > 0 && r2.height > 0) {{
      const dy = Math.round((r1.top + r1.height / 2) - (r2.top + r2.height / 2));
      btn.style.top = (Math.abs(dy) >= 1 && Math.abs(dy) <= 10) ? (dy + 'px') : '0px';
    }}
  }}

  function headerBottom(nav) {{
    const bar = nav.closest('[class*="steamdesktop_TopBar_"], [class*="titlebarcontrols"], [class*="RootMenuBar"]') || nav.parentElement;
    const r = (bar || nav).getBoundingClientRect();
    return Math.max(48, Math.min(110, Math.round(r.bottom)));
  }}

  function ensureOverlay(nav) {{
    let ov = document.getElementById(OVERLAY_ID);
    if (!ov) {{
      ov = document.createElement('div');
      ov.id = OVERLAY_ID;
      const ifr = document.createElement('iframe');
      ifr.src = APP_URL;
      ifr.allow = 'fullscreen';
      ifr.title = 'Steam 3D 实体光盘收藏室';
      ov.appendChild(ifr);
      document.body.appendChild(ov);
    }}
    ov.style.top = headerBottom(nav) + 'px';
    return ov;
  }}

  let opening = 0;
  let pending = false;

  function librarySelected(nav) {{
    const label = findLibraryLabel(nav);
    return Boolean(label && (label.closest('[aria-current="page"], ._1gqEjB5QsKT_NftD1dEsdZ, [class*="Selected"]') ||
      /(?:^|[/#])library(?:[/#?]|$)/i.test(location.pathname + location.hash)));
  }}

  function setBtnActive(active) {{
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    btn.classList.toggle('is-active', active);
    if (!btn.classList.contains('is-fallback-nav')) {{
      btn.classList.toggle('_1gqEjB5QsKT_NftD1dEsdZ', active);
    }}
  }}

  function setVisible(show, navEl) {{
    const token = ++opening;
    pending = show;
    if (!show) {{
      document.getElementById(OVERLAY_ID)?.classList.remove('is-visible');
      setBtnActive(false);
      return;
    }}
    if (!librarySelected(navEl)) location.href = 'steam://open/library';
    const started = performance.now();
    function showWhenReady() {{
      if (token !== opening) return;
      const nav = findSuperNav();
      if (!nav || !librarySelected(nav)) {{
        if (performance.now() - started < 5000) setTimeout(showWhenReady, 60);
        else pending = false;
        return;
      }}
      requestAnimationFrame(() => requestAnimationFrame(() => {{
        if (token !== opening) return;
        pending = false;
        ensureOverlay(nav).classList.add('is-visible');
        setBtnActive(true);
      }}));
    }}
    showWhenReady();
  }}

  function mount() {{
    const nav = findSuperNav();
    if (!nav) return false;
    let btn = document.getElementById(BTN_ID);
    if (!btn) {{
      // 直接克隆原生「商店 / 社区」导航节点，100% 复用 Steam 原生字重、基线、行高、下划线样式
      const sample = Array.from(nav.children).find((ch) =>
        /^(商店|store|社区|community|ストア|コミュニティ|상점|커뮤니티)$/i.test((ch.textContent || '').trim())
      );
      if (sample) {{
        btn = sample.cloneNode(true);
        btn.classList.remove('_1gqEjB5QsKT_NftD1dEsdZ', 'is-active');
      }} else {{
        btn = document.createElement('div');
        btn.className = 'is-fallback-nav';
      }}
      btn.id = BTN_ID;
      btn.setAttribute('role', 'button');
      btn.setAttribute('tabindex', '0');
      applyShelfNavLabel(btn, null);
      fetch(APP_URL.replace(/\/+$/, '') + '/__steam_lang__', {{ cache: 'no-store' }})
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {{ if (d && d.language) applyShelfNavLabel(btn, d.language); }})
        .catch(() => {{}});
      btn.addEventListener('click', (e) => {{
        e.stopPropagation();
        const ov = document.getElementById(OVERLAY_ID);
        const currentlyOpen = Boolean(ov && ov.classList.contains('is-visible'));
        setVisible(!currentlyOpen, nav);
      }});
      nav.appendChild(btn);
      if (!nav.dataset.steamShelfBound) {{
        nav.dataset.steamShelfBound = '1';
        nav.addEventListener('click', (e) => {{
          if (pending) return;
          if (e.target && e.target.closest && e.target.closest('#' + BTN_ID)) return;
          setVisible(false, nav);
        }}, true);
      }}
    }}
    return true;
  }}

  mount();
  if (!window.__STEAM_3D_SHELF_OBSERVER__) {{
    const ob = new MutationObserver(() => {{ if (!document.getElementById(BTN_ID)) mount(); }});
    ob.observe(document.body, {{ childList: true, subtree: true }});
    window.__STEAM_3D_SHELF_OBSERVER__ = ob;
  }}
  return Boolean(document.getElementById(BTN_ID));
}})();
"#,
        app_url_json = serde_json::to_string(app_url).unwrap()
    )
}

fn evaluate_cdp(ws_url: &str, js: &str) -> Result<bool, String> {
    let (mut socket, _) = connect(ws_url).map_err(|e| e.to_string())?;
    let payload = serde_json::json!({
        "id": 1,
        "method": "Runtime.evaluate",
        "params": {
            "expression": js,
            "returnByValue": true
        }
    });
    socket
        .send(Message::Text(payload.to_string().into()))
        .map_err(|e| e.to_string())?;

    for _ in 0..8 {
        if let Ok(Message::Text(txt)) = socket.read() {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&txt) {
                if val.get("id").and_then(|v| v.as_u64()) == Some(1) {
                    let _ = socket.close(None);
                    let ok = val
                        .pointer("/result/result/value")
                        .and_then(|v| v.as_bool())
                        .unwrap_or(false);
                    return Ok(ok);
                }
            }
        }
    }
    let _ = socket.close(None);
    Ok(false)
}

/// 一键从 Steam 主窗口卸载所有注入 DOM、样式与观察器（安全退出集成模式）
pub fn unmount_cef_injection(cef_port: u16) -> bool {
    let endpoint = format!("http://127.0.0.1:{cef_port}/json");
    let resp = match ureq::get(&endpoint).timeout(Duration::from_secs(2)).call() {
        Ok(r) => r,
        Err(_) => return false,
    };
    let targets = match resp.into_json::<Vec<CdpTarget>>() {
        Ok(t) => t,
        Err(_) => return false,
    };
    let unmount_js = r#"(() => {
        if (typeof window.__STEAM_3D_SHELF_UNMOUNT__ === 'function') {
            window.__STEAM_3D_SHELF_UNMOUNT__();
        } else {
            window.__STEAM_3D_SHELF_OBSERVER__?.disconnect();
            window.__STEAM_3D_SHELF_OBSERVER__ = null;
            document.getElementById('steam-3d-disc-shelf-nav-btn')?.remove();
            document.getElementById('steam-3d-disc-shelf-style')?.remove();
            document.getElementById('steam-3d-disc-shelf-overlay')?.remove();
            window.__STEAM_SHELF_NAV_VERSION__ = 0;
        }
        return true;
    })()"#;
    let mut unmounted = false;
    for t in &targets {
        if t.target_type != "page" {
            continue;
        }
        let title = t.title.as_deref().unwrap_or("");
        let url = t.url.as_deref().unwrap_or("");
        if title == "SharedJSContext" || title.contains("Popup") {
            continue;
        }
        if title == "Steam" || url.contains("steamloopback.host") {
            if let Some(ws) = &t.ws_url {
                if let Ok(true) = evaluate_cdp(ws, unmount_js) {
                    unmounted = true;
                }
            }
        }
    }
    unmounted
}

/// 后台轮询 Steam CEF 8080 端口（仅在用户主动启用 Integrated Mode 时运行；Standalone Mode 下完全休眠不访问 8080）
pub fn spawn_cef_injector_loop(
    server_port: u16,
    cef_port: u16,
    cef_enabled: Arc<AtomicBool>,
    status: Arc<Mutex<RuntimeStatus>>,
) {
    thread::spawn(move || {
        let app_url = format!("http://127.0.0.1:{server_port}/");
        let js = build_injection_js(&app_url);
        let mut injected_ids: HashSet<String> = HashSet::new();

        loop {
            if !cef_enabled.load(Ordering::Relaxed) {
                if !injected_ids.is_empty() {
                    injected_ids.clear();
                }
                if let Ok(mut st) = status.lock() {
                    st.cef_ready = false;
                    st.injected = false;
                }
                thread::sleep(Duration::from_millis(1200));
                continue;
            }
            let endpoint = format!("http://127.0.0.1:{cef_port}/json");
            let resp = ureq::get(&endpoint).timeout(Duration::from_secs(2)).call();
            match resp {
                Ok(r) => {
                    if let Ok(targets) = r.into_json::<Vec<CdpTarget>>() {
                        let main_targets: Vec<&CdpTarget> = targets
                            .iter()
                            .filter(|t| {
                                if t.target_type != "page" || t.ws_url.is_none() {
                                    return false;
                                }
                                let title = t.title.as_deref().unwrap_or("");
                                let url = t.url.as_deref().unwrap_or("");
                                if title == "SharedJSContext"
                                    || url.contains(&format!("127.0.0.1:{server_port}"))
                                {
                                    return false;
                                }
                                title == "Steam"
                                    || url.contains("steamloopback.host/index.html")
                                    || (url.contains("steamloopback.host")
                                        && !title.contains("Popup"))
                            })
                            .collect();

                        let active_ids: HashSet<String> =
                            main_targets.iter().map(|t| t.id.clone()).collect();
                        injected_ids.retain(|id| active_ids.contains(id));

                        for t in &main_targets {
                            if injected_ids.contains(&t.id) {
                                continue;
                            }
                            if let Some(ws) = &t.ws_url {
                                if let Ok(true) = evaluate_cdp(ws, &js) {
                                    injected_ids.insert(t.id.clone());
                                }
                            }
                        }

                        if let Ok(mut st) = status.lock() {
                            st.cef_ready = true;
                            st.injected = !injected_ids.is_empty();
                        }
                    }
                }
                Err(_) => {
                    injected_ids.clear();
                    if let Ok(mut st) = status.lock() {
                        st.cef_ready = false;
                        st.injected = false;
                    }
                }
            }
            thread::sleep(Duration::from_millis(2200));
        }
    });
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn read_persona_from_loginusers(steam_dir: &Path, steam_id64: &str) -> Option<String> {
    let text = fs::read_to_string(steam_dir.join("config").join("loginusers.vdf")).ok()?;
    let needle = format!("\"{steam_id64}\"");
    let start = text.find(&needle)?;
    let slice = &text[start..text.len().min(start + 1200)];
    let key = "\"PersonaName\"";
    let kpos = slice.find(key)?;
    let rest = &slice[kpos + key.len()..];
    let q1 = rest.find('"')?;
    let after_q1 = &rest[q1 + 1..];
    let q2 = after_q1.find('"')?;
    Some(after_q1[..q2].to_string())
}

fn resolve_steam_profile_json(steam_dir: Option<&Path>, uid_str: &str) -> String {
    static CACHE: std::sync::OnceLock<Mutex<Option<(String, String)>>> = std::sync::OnceLock::new();
    let cache_lock = CACHE.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = cache_lock.lock() {
        if let Some((cached_uid, cached_json)) = guard.as_ref() {
            if cached_uid == uid_str && !uid_str.is_empty() {
                return cached_json.clone();
            }
        }
    }

    let uid_num: u64 = uid_str.parse().unwrap_or(0);
    let steam_id64 = if uid_num > 0 {
        76561197960265728u64.saturating_add(uid_num).to_string()
    } else {
        String::new()
    };

    let persona_name = steam_dir
        .and_then(|sd| read_persona_from_loginusers(sd, &steam_id64))
        .unwrap_or_else(|| "Steam Collector".to_string());

    // 纯离线模式：不向外部网络发起请求，仅读取本地 loginusers.vdf 与 avatarcache
    let payload = serde_json::json!({
        "personaName": persona_name,
        "steamId64": steam_id64,
        "accountUid": uid_str,
        "level": serde_json::Value::Null,
        "avatarUrl": "/__steam_avatar__",
        "avatarFallbackUrl": serde_json::Value::Null,
    })
    .to_string();

    if !uid_str.is_empty() {
        if let Ok(mut guard) = cache_lock.lock() {
            *guard = Some((uid_str.to_string(), payload.clone()));
        }
    }
    payload
}
