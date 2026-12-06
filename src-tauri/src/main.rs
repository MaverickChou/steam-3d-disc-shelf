#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cef_injector;
mod steam_sync;

use cef_injector::RuntimeStatus;
use serde::{Deserialize, Serialize};
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use winreg::enums::*;
use winreg::RegKey;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const AUTOSTART_REG_NAME: &str = "Steam3DDiscShelf";

fn default_language() -> String {
    "auto".to_string()
}

fn default_run_mode() -> String {
    "standalone".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompanionConfig {
    pub steam_path: String,
    pub server_port: u16,
    pub cef_port: u16,
    pub auto_start_with_windows: bool,
    pub auto_launch_steam: bool,
    pub sync_on_start: bool,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default = "default_run_mode")]
    pub run_mode: String,
    #[serde(default)]
    pub integrated_risk_accepted: bool,
}

impl Default for CompanionConfig {
    fn default() -> Self {
        let detected = steam_sync::detect_steam_root(None)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|| r"C:\Program Files (x86)\Steam".to_string());
        Self {
            steam_path: detected,
            server_port: 15173,
            cef_port: 8080,
            auto_start_with_windows: false,
            auto_launch_steam: false,
            sync_on_start: true,
            language: default_language(),
            run_mode: default_run_mode(),
            integrated_risk_accepted: false,
        }
    }
}

struct AppState {
    config: Arc<Mutex<CompanionConfig>>,
    status: Arc<Mutex<RuntimeStatus>>,
    steam_cache_dir: Arc<Mutex<PathBuf>>,
    shared_lang: Arc<Mutex<String>>,
    cef_enabled: Arc<AtomicBool>,
    config_path: PathBuf,
    library_json_path: PathBuf,
}

fn app_data_dir() -> PathBuf {
    let base = std::env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = base.join("steam-3d-disc-shelf");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn load_config(path: &Path) -> CompanionConfig {
    if let Ok(text) = fs::read_to_string(path) {
        if let Ok(cfg) = serde_json::from_str::<CompanionConfig>(&text) {
            return cfg;
        }
    }
    CompanionConfig::default()
}

fn apply_windows_autostart(enabled: bool) -> Result<(), String> {
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run")
        .map_err(|e| e.to_string())?;
    if enabled {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let cmd = format!("\"{}\" --minimized", exe.to_string_lossy());
        key.set_value(AUTOSTART_REG_NAME, &cmd)
            .map_err(|e| e.to_string())?;
    } else {
        let _ = key.delete_value(AUTOSTART_REG_NAME);
    }
    Ok(())
}

fn is_steam_running() -> bool {
    let out = Command::new("tasklist")
        .args(["/FI", "IMAGENAME eq steam.exe"])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
    if let Ok(o) = out {
        return String::from_utf8_lossy(&o.stdout)
            .to_lowercase()
            .contains("steam.exe");
    }
    false
}

fn is_cef_port_ready(port: u16) -> bool {
    let url = format!("http://127.0.0.1:{port}/json");
    ureq::get(&url).timeout(Duration::from_millis(1200)).call().is_ok()
}

fn launch_steam_internal(steam_root: &str, cef_port: u16) -> Result<String, String> {
    if is_cef_port_ready(cef_port) {
        return Ok("Steam 已处于 -cef-enable-debugging 调试模式，正在自动挂载「收藏架」".into());
    }
    let exe = PathBuf::from(steam_root).join("steam.exe");
    if !exe.exists() {
        return Err(format!("未找到 steam.exe: {}", exe.display()));
    }

    if is_steam_running() {
        let _ = Command::new(&exe)
            .arg("-shutdown")
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        for _ in 0..10 {
            thread::sleep(Duration::from_millis(800));
            if !is_steam_running() {
                break;
            }
        }
    }

    Command::new(&exe)
        .arg("-cef-enable-debugging")
        .spawn()
        .map_err(|e| format!("启动 Steam 失败: {e}"))?;

    Ok("已带 -cef-enable-debugging 启动 Steam，主窗口加载后将自动挂载「收藏架」按钮".into())
}

fn do_sync(state: &AppState) -> Result<String, String> {
    let steam_path_str = state.config.lock().unwrap().steam_path.clone();
    let root = steam_sync::detect_steam_root(Some(&steam_path_str))
        .ok_or_else(|| "未检测到有效的 Steam 目录，请在设置中确认路径".to_string())?;

    *state.steam_cache_dir.lock().unwrap() = root.join("appcache").join("librarycache");
    let payload = steam_sync::sync_local_steam_library(&root, &state.library_json_path)?;

    if let Ok(mut st) = state.status.lock() {
        st.total_games = payload.total_games;
        st.total_collections = payload.total_collections;
        st.account_uid = payload.account_uid.clone();
    }

    Ok(format!(
        "✓ 同步完成：共 {} 款真实游戏、{} 个自定义分类（UID {}）",
        payload.total_games, payload.total_collections, payload.account_uid
    ))
}

#[tauri::command]
fn get_config(state: State<'_, AppState>) -> CompanionConfig {
    state.config.lock().unwrap().clone()
}

#[tauri::command]
fn save_config(mut config: CompanionConfig, state: State<'_, AppState>) -> Result<(), String> {
    // 未显式确认风险提示时，强制保持在安全的 standalone 独立模式
    if config.run_mode != "integrated" || !config.integrated_risk_accepted {
        config.run_mode = "standalone".to_string();
    }
    let enable_cef = config.run_mode == "integrated" && config.integrated_risk_accepted;
    let was_cef_enabled = state.cef_enabled.swap(enable_cef, Ordering::Relaxed);
    if was_cef_enabled && !enable_cef {
        let cef_port = config.cef_port;
        thread::spawn(move || {
            let _ = cef_injector::unmount_cef_injection(cef_port);
        });
    }

    apply_windows_autostart(config.auto_start_with_windows)?;
    *state.steam_cache_dir.lock().unwrap() = PathBuf::from(&config.steam_path)
        .join("appcache")
        .join("librarycache");
    *state.shared_lang.lock().unwrap() = config.language.clone();
    let json = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(&state.config_path, json).map_err(|e| e.to_string())?;
    *state.config.lock().unwrap() = config;
    Ok(())
}

#[derive(Serialize)]
struct StatusDto {
    server_running: bool,
    server_port: u16,
    cef_ready: bool,
    injected: bool,
    run_mode: String,
    total_games: usize,
    total_collections: usize,
    account_uid: String,
}

#[tauri::command]
fn get_status(state: State<'_, AppState>) -> StatusDto {
    let st = state.status.lock().unwrap().clone();
    let mode = state.config.lock().unwrap().run_mode.clone();
    StatusDto {
        server_running: st.server_running,
        server_port: st.server_port,
        cef_ready: st.cef_ready,
        injected: st.injected,
        run_mode: mode,
        total_games: st.total_games,
        total_collections: st.total_collections,
        account_uid: st.account_uid,
    }
}

#[tauri::command]
fn sync_library_now(state: State<'_, AppState>) -> Result<String, String> {
    do_sync(&state)
}

#[tauri::command]
fn launch_steam_with_debug(state: State<'_, AppState>) -> Result<String, String> {
    let cfg = state.config.lock().unwrap().clone();
    if cfg.run_mode != "integrated" || !cfg.integrated_risk_accepted {
        return Err("请先切换到「Steam 集成模式」并确认风险提示后再开启 CEF 调试端口".into());
    }
    launch_steam_internal(&cfg.steam_path, cfg.cef_port)
}

#[tauri::command]
fn open_shelf_window(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let port = state.config.lock().unwrap().server_port;
    show_or_create_shelf_window(&app, port);
    Ok(())
}

#[tauri::command]
fn disable_and_restore_steam(state: State<'_, AppState>) -> Result<String, String> {
    let (steam_path, cef_port) = {
        let mut cfg = state.config.lock().unwrap();
        cfg.run_mode = "standalone".to_string();
        cfg.auto_launch_steam = false;
        let json = serde_json::to_string_pretty(&*cfg).map_err(|e| e.to_string())?;
        let _ = fs::write(&state.config_path, json);
        (cfg.steam_path.clone(), cfg.cef_port)
    };

    // 1. 停用 CEF 注入线程并立即从 Steam DOM 卸载节点
    state.cef_enabled.store(false, Ordering::Relaxed);
    let unmounted = cef_injector::unmount_cef_injection(cef_port);

    // 2. 清理桌面与开始菜单 Steam 快捷方式中的 -cef-enable-debugging 参数
    let ps_unpatch = r#"
$paths = @(
  "$env:USERPROFILE\Desktop\Steam.lnk",
  "$env:PUBLIC\Desktop\Steam.lnk",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Steam\Steam.lnk"
)
$ws = New-Object -ComObject WScript.Shell
$cleaned = 0
foreach ($p in $paths) {
  if (Test-Path $p) {
    $sc = $ws.CreateShortcut($p)
    if ($sc.Arguments -like '*-cef-enable-debugging*') {
      $sc.Arguments = ($sc.Arguments -replace '(?i)\s*-cef-enable-debugging\b', '').Trim()
      $sc.Save()
      $cleaned++
    }
  }
}
Write-Output $cleaned
"#;
    let cleaned_shortcuts = Command::new("powershell")
        .args(["-NoProfile", "-Command", ps_unpatch])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_else(|_| "0".to_string());

    // 3. 若当前 Steam 正开启 8080 调试端口，则以纯净模式（无调试参数）优雅重启 Steam
    let mut restarted_clean = false;
    if is_cef_port_ready(cef_port) {
        let exe = PathBuf::from(&steam_path).join("steam.exe");
        if exe.is_file() {
            let _ = Command::new(&exe)
                .arg("-shutdown")
                .creation_flags(CREATE_NO_WINDOW)
                .status();
            for _ in 0..10 {
                thread::sleep(Duration::from_millis(800));
                if !is_steam_running() {
                    break;
                }
            }
            if Command::new(&exe).spawn().is_ok() {
                restarted_clean = true;
            }
        }
    }

    if let Ok(mut st) = state.status.lock() {
        st.cef_ready = false;
        st.injected = false;
    }

    Ok(format!(
        "✓ 已切换至独立模式：卸载注入={}, 还原快捷方式={}个, 纯净重启Steam={}",
        if unmounted { "完成" } else { "无需" },
        cleaned_shortcuts,
        if restarted_clean { "已关闭调试端口" } else { "未开启调试端口" }
    ))
}

#[tauri::command]
fn patch_steam_shortcut() -> Result<String, String> {
    let ps_script = r#"
$paths = @(
  "$env:USERPROFILE\Desktop\Steam.lnk",
  "$env:PUBLIC\Desktop\Steam.lnk",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Steam\Steam.lnk"
)
$ws = New-Object -ComObject WScript.Shell
$patched = 0
foreach ($p in $paths) {
  if (Test-Path $p) {
    $sc = $ws.CreateShortcut($p)
    if ($sc.Arguments -notlike '*-cef-enable-debugging*') {
      $sc.Arguments = ($sc.Arguments + ' -cef-enable-debugging').Trim()
      $sc.Save()
      $patched++
    }
  }
}
Write-Output $patched
"#;
    let out = Command::new("powershell")
        .args(["-NoProfile", "-Command", ps_script])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    let count = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if count == "0" {
        Ok("桌面 / 开始菜单 Steam 快捷方式已包含 -cef-enable-debugging（或未找到快捷方式）".into())
    } else {
        Ok(format!("✓ 已成功为 {count} 个 Steam 快捷方式补齐 -cef-enable-debugging 参数"))
    }
}

#[tauri::command]
fn open_in_browser(state: State<'_, AppState>) {
    let port = state.config.lock().unwrap().server_port;
    let url = format!("http://127.0.0.1:{port}/");
    let _ = Command::new("cmd")
        .args(["/C", "start", "", &url])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
}

fn resolve_dist_dir(app: &AppHandle) -> PathBuf {
    // 1. 优先读取 Tauri 打包内嵌的 resources/dist
    if let Ok(res_dir) = app.path().resource_dir() {
        let candidate = res_dir.join("dist");
        if candidate.join("index.html").exists() {
            return candidate;
        }
        // 兼容 Tauri resource 相对路径映射 (_up_/dist)
        let up_candidate = res_dir.join("_up_").join("dist");
        if up_candidate.join("index.html").exists() {
            return up_candidate;
        }
    }
    // 2. 开发 / 同目录运行回退
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            let local_dist = exe_dir.join("dist");
            if local_dist.join("index.html").exists() {
                return local_dist;
            }
            // target/release/ -> 项目根目录/dist
            for ancestor in exe_dir.ancestors() {
                let d = ancestor.join("dist");
                if d.join("index.html").exists() {
                    return d;
                }
            }
        }
    }
    PathBuf::from("dist")
}

fn show_settings_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn show_or_create_shelf_window(app: &AppHandle, server_port: u16) {
    if let Some(win) = app.get_webview_window("shelf") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        return;
    }
    if let Ok(url) = format!("http://127.0.0.1:{server_port}/").parse() {
        let _ = WebviewWindowBuilder::new(app, "shelf", WebviewUrl::External(url))
            .title("Steam 3D Disc Shelf")
            .inner_size(1440.0, 900.0)
            .min_inner_size(960.0, 640.0)
            .center()
            .resizable(true)
            .visible(true)
            .build();
    }
}

fn main() {
    let data_dir = app_data_dir();
    let config_path = data_dir.join("config.json");
    let library_json_path = data_dir.join("mySteamLibrary.json");
    let mut config = load_config(&config_path);
    if config.run_mode != "integrated" || !config.integrated_risk_accepted {
        config.run_mode = "standalone".to_string();
    }

    let steam_cache_dir = Arc::new(Mutex::new(
        PathBuf::from(&config.steam_path)
            .join("appcache")
            .join("librarycache"),
    ));
    let status = Arc::new(Mutex::new(RuntimeStatus {
        server_port: config.server_port,
        ..Default::default()
    }));
    let config_arc = Arc::new(Mutex::new(config.clone()));
    let shared_lang = Arc::new(Mutex::new(config.language.clone()));
    let cef_enabled = Arc::new(AtomicBool::new(
        config.run_mode == "integrated" && config.integrated_risk_accepted,
    ));

    let start_minimized = std::env::args().any(|a| a == "--minimized");

    let app_state = AppState {
        config: config_arc.clone(),
        status: status.clone(),
        steam_cache_dir: steam_cache_dir.clone(),
        shared_lang: shared_lang.clone(),
        cef_enabled: cef_enabled.clone(),
        config_path: config_path.clone(),
        library_json_path: library_json_path.clone(),
    };

    tauri::Builder::default()
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            get_config,
            save_config,
            get_status,
            sync_library_now,
            launch_steam_with_debug,
            patch_steam_shortcut,
            open_in_browser,
            open_shelf_window,
            disable_and_restore_steam,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();

            // 1. 启动本地 HTTP 静态与 Steam 缓存直出服务（纯离线 127.0.0.1 + 严格 Origin 白名单）
            let dist_dir = resolve_dist_dir(&handle);
            let handle_for_settings = handle.clone();
            cef_injector::spawn_local_http_server(
                config.server_port,
                dist_dir,
                steam_cache_dir.clone(),
                library_json_path.clone(),
                config_path.clone(),
                shared_lang.clone(),
                status.clone(),
                Arc::new(move || {
                    show_settings_window(&handle_for_settings);
                }),
            );

            // 2. 启动 Steam CEF 守护线程（仅在用户主动确认并启用 Integrated Mode 时运行）
            cef_injector::spawn_cef_injector_loop(
                config.server_port,
                config.cef_port,
                cef_enabled.clone(),
                status.clone(),
            );

            // 3. 后台静默同步一次本地 Steam 真实库（只读）
            if config.sync_on_start {
                let st_clone = status.clone();
                let cfg_clone = config_arc.clone();
                let cache_clone = steam_cache_dir.clone();
                let lib_path_clone = library_json_path.clone();
                thread::spawn(move || {
                    let sp = cfg_clone.lock().unwrap().steam_path.clone();
                    if let Some(root) = steam_sync::detect_steam_root(Some(&sp)) {
                        *cache_clone.lock().unwrap() =
                            root.join("appcache").join("librarycache");
                        if let Ok(payload) =
                            steam_sync::sync_local_steam_library(&root, &lib_path_clone)
                        {
                            if let Ok(mut st) = st_clone.lock() {
                                st.total_games = payload.total_games;
                                st.total_collections = payload.total_collections;
                                st.account_uid = payload.account_uid;
                            }
                        }
                    }
                });
            }

            // 4. 仅在 Integrated Mode + 已确认风险 + 勾选自动拉起 Steam 时才启动调试模式 Steam
            if config.run_mode == "integrated"
                && config.integrated_risk_accepted
                && config.auto_launch_steam
            {
                let sp = config.steam_path.clone();
                let port = config.cef_port;
                thread::spawn(move || {
                    let _ = launch_steam_internal(&sp, port);
                });
            }

            // 5. 启动时窗口展示策略：
            //    - Standalone Mode（默认）：直接打开独立的 3D 收藏室桌面窗口
            //    - Integrated Mode：打开设置控制面板（--minimized 时静默常驻托盘）
            if !start_minimized {
                if config.run_mode == "standalone" {
                    let h = handle.clone();
                    let p = config.server_port;
                    thread::spawn(move || {
                        thread::sleep(Duration::from_millis(220));
                        show_or_create_shelf_window(&h, p);
                    });
                } else {
                    show_settings_window(&handle);
                }
            }

            // 6. 构建 Windows 系统托盘菜单
            let item_shelf = MenuItem::with_id(
                app,
                "open_shelf",
                "打开 3D 收藏室（独立窗口）",
                true,
                None::<&str>,
            )?;
            let item_open =
                MenuItem::with_id(app, "open_settings", "打开设置面板", true, None::<&str>)?;
            let item_sync =
                MenuItem::with_id(app, "sync_now", "立即同步本地 Steam 游戏库", true, None::<&str>)?;
            let item_browser =
                MenuItem::with_id(app, "open_browser", "在浏览器中预览", true, None::<&str>)?;
            let item_quit =
                MenuItem::with_id(app, "quit", "退出 Steam 3D Disc Shelf", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&item_shelf, &item_open, &item_sync, &item_browser, &item_quit],
            )?;

            let tray_icon = tauri::image::Image::from_bytes(include_bytes!("../icons/icon.png"))?;

            TrayIconBuilder::new()
                .icon(tray_icon)
                .tooltip("Steam 3D Disc Shelf")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_shelf" => {
                        let state = app.state::<AppState>();
                        let port = state.config.lock().unwrap().server_port;
                        show_or_create_shelf_window(app, port);
                    }
                    "open_settings" => show_settings_window(app),
                    "sync_now" => {
                        let state = app.state::<AppState>();
                        let _ = do_sync(&state);
                    }
                    "open_browser" => {
                        let state = app.state::<AppState>();
                        open_in_browser(state);
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        let state = app.state::<AppState>();
                        let cfg = state.config.lock().unwrap().clone();
                        if cfg.run_mode == "standalone" {
                            show_or_create_shelf_window(app, cfg.server_port);
                        } else {
                            show_settings_window(app);
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            // 点击关闭按钮时最小化至系统托盘，保持伴侣持续运行
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Steam 3D Disc Shelf Companion");
}
