use chrono::{TimeZone, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

const STEAM_CDN_BASE: &str =
    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SteamGameAssets {
    #[serde(rename = "developerLogoUrl", skip_serializing_if = "Option::is_none")]
    pub developer_logo_url: Option<String>,
    #[serde(rename = "coverUrl")]
    pub cover_url: String,
    #[serde(rename = "logoUrl")]
    pub logo_url: String,
    #[serde(rename = "headerUrl")]
    pub header_url: String,
    pub screenshots: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SteamGame {
    pub id: String,
    pub appid: u32,
    pub title: String,
    #[serde(rename = "englishTitle")]
    pub english_title: String,
    pub publisher: String,
    pub developer: String,
    #[serde(rename = "releaseYear")]
    pub release_year: i32,
    pub description: String,
    pub collections: Vec<String>,
    #[serde(rename = "playtimeHours")]
    pub playtime_hours: f64,
    #[serde(rename = "achievementsUnlocked")]
    pub achievements_unlocked: u32,
    #[serde(rename = "achievementsTotal")]
    pub achievements_total: u32,
    #[serde(rename = "lastPlayed")]
    pub last_played: Option<String>,
    #[serde(rename = "isPinnedRecent")]
    pub is_pinned_recent: bool,
    #[serde(rename = "dominantColor")]
    pub dominant_color: String,
    #[serde(rename = "accentColor")]
    pub accent_color: String,
    pub assets: SteamGameAssets,
    #[serde(rename = "isMockClone")]
    pub is_mock_clone: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncedCollection {
    pub id: String,
    pub name: String,
    #[serde(rename = "isFavorite")]
    pub is_favorite: bool,
    pub appids: Vec<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncedLibraryPayload {
    #[serde(rename = "syncedAt")]
    pub synced_at: String,
    #[serde(rename = "steamRoot")]
    pub steam_root: String,
    #[serde(rename = "accountUid")]
    pub account_uid: String,
    #[serde(rename = "totalGames")]
    pub total_games: usize,
    #[serde(rename = "totalCollections")]
    pub total_collections: usize,
    pub collections: Vec<SyncedCollection>,
    pub games: Vec<SteamGame>,
}

fn pick_spine_colors(appid: u32) -> (&'static str, &'static str) {
    match appid {
        1245620 => ("#181512", "#c7a44a"),
        2358720 => ("#1b1613", "#d97b38"),
        1091500 => ("#fcee0a", "#d4be00"),
        2246340 => ("#2c221b", "#c98a5b"),
        1086940 => ("#16263b", "#3b6ea5"),
        814380 => ("#262322", "#5c4b45"),
        1687950 => ("#b91c1c", "#7f1d1d"),
        2679460 => ("#1f2342", "#6fa8ff"),
        1174180 => ("#7f1d1d", "#dc2626"),
        292030 => ("#211c24", "#d9483b"),
        374320 => ("#241e19", "#c98a4a"),
        582010 => ("#1b2d26", "#69b87e"),
        553850 => ("#1e1c14", "#f5d033"),
        1462040 => ("#0e2d32", "#3dd6c6"),
        2161700 => ("#0c2745", "#29b6f6"),
        601150 => ("#1b2338", "#4c9aff"),
        367520 => ("#171f2e", "#8ba4d0"),
        1145360 => ("#3d161b", "#ff5252"),
        730 => ("#1b2638", "#de9b35"),
        271590 => ("#18291f", "#4ade80"),
        _ => {
            const PALETTE: [(&str, &str); 12] = [
                ("#182230", "#3a7bd5"),
                ("#231b2e", "#8b5cf6"),
                ("#2a1919", "#d94646"),
                ("#172926", "#2dd4bf"),
                ("#292216", "#d99b38"),
                ("#1a2438", "#38bdf8"),
                ("#281a24", "#ec4899"),
                ("#1e261b", "#65a30d"),
                ("#221f29", "#a78bfa"),
                ("#2b1e16", "#ea580c"),
                ("#162632", "#0ea5e9"),
                ("#26191e", "#e11d48"),
            ];
            PALETTE[(appid as usize) % PALETTE.len()]
        }
    }
}

pub fn detect_steam_root(preferred: Option<&str>) -> Option<PathBuf> {
    if let Some(p) = preferred {
        if !p.trim().is_empty() {
            let pb = PathBuf::from(p.trim());
            if pb.join("userdata").exists() {
                return Some(pb);
            }
        }
    }
    let candidates = [
        r"C:\Program Files (x86)\Steam",
        r"C:\Program Files\Steam",
        r"D:\Steam",
        r"E:\Steam",
        r"F:\Steam",
    ];
    for c in candidates {
        let pb = PathBuf::from(c);
        if pb.join("userdata").exists() {
            return Some(pb);
        }
    }
    None
}

fn find_active_user_dir(steam_root: &Path) -> Result<(String, PathBuf), String> {
    let userdata = steam_root.join("userdata");
    let entries = fs::read_dir(&userdata).map_err(|e| format!("无法读取 userdata: {e}"))?;

    let mut best: Option<(String, PathBuf, std::time::SystemTime)> = None;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name == "0" || !name.chars().all(|c| c.is_ascii_digit()) {
            continue;
        }
        let lc = path.join("config").join("localconfig.vdf");
        if let Ok(meta) = fs::metadata(&lc) {
            if let Ok(mtime) = meta.modified() {
                let replace = match &best {
                    None => true,
                    Some((_, _, prev)) => mtime > *prev,
                };
                if replace {
                    best = Some((name, path, mtime));
                }
            }
        }
    }

    best.map(|(uid, dir, _)| (uid, dir))
        .ok_or_else(|| "未在 Steam userdata 中找到活跃账号的 localconfig.vdf".to_string())
}

// 轻量递归文本 VDF 解析器
fn parse_text_vdf(text: &str) -> Value {
    let bytes = text.as_bytes();
    let mut i = 0usize;

    fn skip_ws(bytes: &[u8], i: &mut usize) {
        while *i < bytes.len() {
            match bytes[*i] {
                b' ' | b'\t' | b'\r' | b'\n' => *i += 1,
                b'/' if *i + 1 < bytes.len() && bytes[*i + 1] == b'/' => {
                    while *i < bytes.len() && bytes[*i] != b'\n' {
                        *i += 1;
                    }
                }
                _ => break,
            }
        }
    }

    fn read_str(text: &str, bytes: &[u8], i: &mut usize) -> Option<String> {
        skip_ws(bytes, i);
        if *i >= bytes.len() {
            return None;
        }
        if bytes[*i] == b'"' {
            *i += 1;
            let mut out = String::new();
            let rest = &text[*i..];
            let mut chars = rest.char_indices();
            while let Some((off, ch)) = chars.next() {
                if ch == '\\' {
                    if let Some((_, next_ch)) = chars.next() {
                        out.push(next_ch);
                    }
                } else if ch == '"' {
                    *i += off + 1;
                    return Some(out);
                } else {
                    out.push(ch);
                }
            }
            *i = bytes.len();
            Some(out)
        } else {
            let start = *i;
            while *i < bytes.len()
                && !matches!(bytes[*i], b' ' | b'\t' | b'\r' | b'\n' | b'{' | b'}')
            {
                *i += 1;
            }
            Some(text[start..*i].to_string())
        }
    }

    fn read_obj(text: &str, bytes: &[u8], i: &mut usize) -> Value {
        let mut map = Map::new();
        while *i < bytes.len() {
            skip_ws(bytes, i);
            if *i >= bytes.len() || bytes[*i] == b'}' {
                if *i < bytes.len() {
                    *i += 1;
                }
                break;
            }
            let Some(key) = read_str(text, bytes, i) else {
                break;
            };
            skip_ws(bytes, i);
            if *i < bytes.len() && bytes[*i] == b'{' {
                *i += 1;
                let child = read_obj(text, bytes, i);
                map.insert(key, child);
            } else if let Some(val) = read_str(text, bytes, i) {
                map.insert(key, Value::String(val));
            }
        }
        Value::Object(map)
    }

    read_obj(text, bytes, &mut i)
}

fn get_ci<'a>(val: &'a Value, key: &str) -> Option<&'a Value> {
    let obj = val.as_object()?;
    for (k, v) in obj {
        if k.eq_ignore_ascii_case(key) {
            return Some(v);
        }
    }
    None
}

fn parse_collections(uid_dir: &Path) -> (Vec<SyncedCollection>, HashSet<u32>) {
    let cs_path = uid_dir
        .join("config")
        .join("cloudstorage")
        .join("cloud-storage-namespace-1.json");
    let mut collections = Vec::new();
    let mut hidden = HashSet::new();

    let Ok(raw) = fs::read_to_string(&cs_path) else {
        return (collections, hidden);
    };
    let Ok(Value::Array(entries)) = serde_json::from_str::<Value>(&raw) else {
        return (collections, hidden);
    };

    for entry in entries {
        let Some(arr) = entry.as_array() else { continue };
        if arr.len() < 2 {
            continue;
        }
        let Some(key) = arr[0].as_str() else { continue };
        if !key.starts_with("user-collections") {
            continue;
        }
        let meta = &arr[1];
        if meta.get("is_deleted").and_then(|v| v.as_bool()).unwrap_or(false) {
            continue;
        }
        let Some(val_str) = meta.get("value").and_then(|v| v.as_str()) else {
            continue;
        };
        let Ok(parsed) = serde_json::from_str::<Value>(val_str) else {
            continue;
        };

        let name = parsed
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let id = parsed
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or(key)
            .to_string();

        let mut appids = Vec::new();
        let mut seen = HashSet::new();
        if let Some(added) = parsed.get("added").and_then(|v| v.as_array()) {
            for n in added {
                if let Some(id_num) = n.as_u64() {
                    if id_num > 0 && seen.insert(id_num as u32) {
                        appids.push(id_num as u32);
                    }
                }
            }
        }

        if id == "hidden" || name == "已隐藏" {
            for a in appids {
                hidden.insert(a);
            }
            continue;
        }
        if name.is_empty() || appids.is_empty() {
            continue;
        }

        let is_favorite = id == "favorite" || name == "收藏夹";
        collections.push(SyncedCollection {
            id,
            name,
            is_favorite,
            appids,
        });
    }

    collections.sort_by_key(|c| if c.is_favorite { 0 } else { 1 });
    (collections, hidden)
}

fn parse_local_config_apps(uid_dir: &Path) -> HashMap<u32, (u64, i64)> {
    let mut stats = HashMap::new();
    let lc_path = uid_dir.join("config").join("localconfig.vdf");
    let Ok(text) = fs::read_to_string(&lc_path) else {
        return stats;
    };
    let root = parse_text_vdf(&text);
    let apps = get_ci(&root, "UserLocalConfigStore")
        .and_then(|v| get_ci(v, "Software"))
        .and_then(|v| get_ci(v, "Valve"))
        .and_then(|v| get_ci(v, "Steam"))
        .and_then(|v| get_ci(v, "apps"))
        .and_then(|v| v.as_object());

    if let Some(map) = apps {
        for (k, v) in map {
            if let Ok(appid) = k.parse::<u32>() {
                let playtime_min = get_ci(v, "Playtime")
                    .and_then(|x| x.as_str())
                    .and_then(|s| s.parse::<u64>().ok())
                    .unwrap_or(0);
                let last_played = get_ci(v, "LastPlayed")
                    .and_then(|x| x.as_str())
                    .and_then(|s| s.parse::<i64>().ok())
                    .unwrap_or(0);
                stats.insert(appid, (playtime_min, last_played));
            }
        }
    }
    stats
}

fn parse_installed_manifests(steam_root: &Path) -> HashMap<u32, String> {
    let mut dirs = HashSet::new();
    dirs.insert(steam_root.to_path_buf());

    let lf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
    if let Ok(text) = fs::read_to_string(&lf_path) {
        let parsed = parse_text_vdf(&text);
        let folders = get_ci(&parsed, "libraryfolders").unwrap_or(&parsed);
        if let Some(obj) = folders.as_object() {
            for val in obj.values() {
                if let Some(p) = get_ci(val, "path").and_then(|v| v.as_str()) {
                    let pb = PathBuf::from(p);
                    if pb.exists() {
                        dirs.insert(pb);
                    }
                }
            }
        }
    }

    for drive in ['C', 'D', 'E', 'F', 'G', 'H', 'I'] {
        let cand = PathBuf::from(format!("{drive}:\\SteamLibrary"));
        if cand.join("steamapps").exists() {
            dirs.insert(cand);
        }
    }

    let mut manifests = HashMap::new();
    for dir in dirs {
        let steamapps = dir.join("steamapps");
        let Ok(entries) = fs::read_dir(&steamapps) else { continue };
        for entry in entries.flatten() {
            let fname = entry.file_name().to_string_lossy().to_string();
            if !fname.starts_with("appmanifest_") || !fname.ends_with(".acf") {
                continue;
            }
            if let Ok(text) = fs::read_to_string(entry.path()) {
                let parsed = parse_text_vdf(&text);
                if let Some(state) = get_ci(&parsed, "AppState") {
                    let appid = get_ci(state, "appid")
                        .and_then(|v| v.as_str())
                        .and_then(|s| s.parse::<u32>().ok());
                    let name = get_ci(state, "name").and_then(|v| v.as_str());
                    if let (Some(id), Some(n)) = (appid, name) {
                        manifests.insert(id, n.to_string());
                    }
                }
            }
        }
    }
    manifests
}

#[derive(Debug, Default)]
struct AppInfoMeta {
    title: String,
    english_title: String,
    app_type: String,
    developer: String,
    publisher: String,
    release_year: i32,
}

fn parse_binary_appinfo(steam_root: &Path, target_ids: &HashSet<u32>) -> HashMap<u32, AppInfoMeta> {
    let mut out = HashMap::new();
    let path = steam_root.join("appcache").join("appinfo.vdf");
    let Ok(buf) = fs::read(&path) else {
        return out;
    };
    if buf.len() < 16 {
        return out;
    }
    let magic = u32::from_le_bytes(buf[0..4].try_into().unwrap_or([0; 4]));
    if magic != 0x0756_4429 {
        return out;
    }

    let st_off = i64::from_le_bytes(buf[8..16].try_into().unwrap_or([0; 8])) as usize;
    if st_off + 4 > buf.len() {
        return out;
    }
    let str_count = u32::from_le_bytes(buf[st_off..st_off + 4].try_into().unwrap_or([0; 4])) as usize;
    let mut strings = Vec::with_capacity(str_count);
    let mut sp = st_off + 4;
    for _ in 0..str_count {
        if sp >= buf.len() {
            break;
        }
        let end = buf[sp..].iter().position(|&b| b == 0).map(|o| sp + o).unwrap_or(buf.len());
        strings.push(String::from_utf8_lossy(&buf[sp..end]).to_string());
        sp = end + 1;
    }

    fn read_bin_obj(buf: &[u8], strings: &[String], pos: &mut usize, limit: usize) -> Value {
        let mut map = Map::new();
        while *pos < limit {
            let t = buf[*pos];
            *pos += 1;
            if t == 0x08 {
                break;
            }
            if *pos + 4 > limit {
                *pos = limit;
                break;
            }
            let key_idx = u32::from_le_bytes(buf[*pos..*pos + 4].try_into().unwrap_or([0; 4])) as usize;
            *pos += 4;
            let key = strings.get(key_idx).cloned().unwrap_or_else(|| format!("_{key_idx}"));

            match t {
                0x00 => {
                    let child = read_bin_obj(buf, strings, pos, limit);
                    map.insert(key, child);
                }
                0x01 => {
                    let end = buf[*pos..limit].iter().position(|&b| b == 0).map(|o| *pos + o).unwrap_or(limit);
                    let s = String::from_utf8_lossy(&buf[*pos..end]).to_string();
                    *pos = (end + 1).min(limit);
                    map.insert(key, Value::String(s));
                }
                0x02 => {
                    if *pos + 4 <= limit {
                        let v = i32::from_le_bytes(buf[*pos..*pos + 4].try_into().unwrap_or([0; 4]));
                        *pos += 4;
                        map.insert(key, Value::Number(v.into()));
                    } else {
                        *pos = limit;
                    }
                }
                0x03 | 0x04 | 0x06 => {
                    *pos = (*pos + 4).min(limit);
                }
                0x07 => {
                    *pos = (*pos + 8).min(limit);
                }
                0x05 => {
                    while *pos + 1 < limit && (buf[*pos] != 0 || buf[*pos + 1] != 0) {
                        *pos += 2;
                    }
                    *pos = (*pos + 2).min(limit);
                }
                _ => {
                    *pos = limit;
                    break;
                }
            }
        }
        Value::Object(map)
    }

    let mut pos = 16usize;
    while pos + 8 <= st_off {
        let appid = u32::from_le_bytes(buf[pos..pos + 4].try_into().unwrap_or([0; 4]));
        pos += 4;
        if appid == 0 {
            break;
        }
        let size = u32::from_le_bytes(buf[pos..pos + 4].try_into().unwrap_or([0; 4])) as usize;
        pos += 4;
        let entry_end = (pos + size).min(st_off);

        if target_ids.contains(&appid) && pos + 60 < entry_end {
            let mut cursor = pos + 60;
            let root = read_bin_obj(&buf, &strings, &mut cursor, entry_end);
            let appinfo = root.get("appinfo").unwrap_or(&root);
            if let Some(common) = appinfo.get("common") {
                let en = common.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let zh = common
                    .get("name_localized")
                    .and_then(|l| {
                        l.get("schinese")
                            .or_else(|| l.get("tchinese"))
                            .and_then(|v| v.as_str())
                    })
                    .unwrap_or(&en)
                    .to_string();
                let app_type = common
                    .get("type")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Game")
                    .to_string();
                let mut dev = common.get("developer").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let mut pub_ = common.get("publisher").and_then(|v| v.as_str()).unwrap_or("").to_string();
                if (dev.is_empty() || pub_.is_empty()) && common.get("associations").is_some() {
                    if let Some(assocs) = common.get("associations").and_then(|v| v.as_object()) {
                        for a in assocs.values() {
                            let at = a.get("type").and_then(|v| v.as_str()).unwrap_or("");
                            let an = a.get("name").and_then(|v| v.as_str()).unwrap_or("");
                            if dev.is_empty() && at == "developer" {
                                dev = an.to_string();
                            }
                            if pub_.is_empty() && at == "publisher" {
                                pub_ = an.to_string();
                            }
                        }
                    }
                }
                let rel_ts = common
                    .get("steam_release_date")
                    .or_else(|| common.get("original_release_date"))
                    .and_then(|v| v.as_i64())
                    .unwrap_or(0);
                let year = if rel_ts > 0 {
                    Utc.timestamp_opt(rel_ts, 0)
                        .single()
                        .map(|d| d.format("%Y").to_string().parse::<i32>().unwrap_or(2020))
                        .unwrap_or(2020)
                } else {
                    2020
                };

                out.insert(
                    appid,
                    AppInfoMeta {
                        title: if zh.is_empty() { en.clone() } else { zh },
                        english_title: if en.is_empty() { format!("App {appid}") } else { en },
                        app_type,
                        developer: if dev.is_empty() { "Steam Developer".into() } else { dev },
                        publisher: if pub_.is_empty() { "Steam Publisher".into() } else { pub_ },
                        release_year: year,
                    },
                );
            }
        }
        pos = entry_end;
    }

    out
}

fn resolve_local_assets(steam_root: &Path, appid: u32) -> SteamGameAssets {
    let cache_root = steam_root.join("appcache").join("librarycache");
    let app_dir = cache_root.join(appid.to_string());

    let mut cover_url = format!("{STEAM_CDN_BASE}/{appid}/library_600x900.jpg");
    let mut logo_url = format!("{STEAM_CDN_BASE}/{appid}/logo.png");
    let mut developer_logo_url: Option<String> = None;
    let mut header_url = format!("{STEAM_CDN_BASE}/{appid}/header.jpg");
    let mut hero_url = format!("{STEAM_CDN_BASE}/{appid}/library_hero.jpg");

    if app_dir.is_dir() {
        let find_in = |names: &[&str]| -> Option<String> {
            for n in names {
                if app_dir.join(n).is_file() {
                    return Some(format!("/__steam_cache__/{appid}/{n}"));
                }
            }
            None
        };
        let hashed_dirs: Vec<String> = fs::read_dir(&app_dir)
            .ok()
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| {
                if !e.path().is_dir() {
                    return None;
                }
                let name = e.file_name().to_string_lossy().to_string();
                if name.len() == 40 && name.chars().all(|c| c.is_ascii_hexdigit()) {
                    Some(name)
                } else {
                    None
                }
            })
            .collect();
        let find_logo = |names: &[&str]| -> Option<String> {
            if let Some(direct) = find_in(names) {
                return Some(direct);
            }
            for n in names {
                for dir in &hashed_dirs {
                    if app_dir.join(dir).join(n).is_file() {
                        return Some(format!("/__steam_cache__/{appid}/{dir}/{n}"));
                    }
                }
            }
            None
        };

        if let Some(u) = find_in(&[
            "library_capsule.jpg",
            "library_600x900_schinese.jpg",
            "library_600x900.jpg",
            "library_capsule_schinese.jpg",
        ]) {
            cover_url = u;
        }
        if let Some(u) = find_logo(&["logo_schinese.png", "logo.png"]) {
            logo_url = u;
        }
        developer_logo_url = find_logo(&["developer_logo.png", "developer_logo.webp"]);
        if let Some(u) = find_in(&["header_schinese.jpg", "header.jpg"]) {
            header_url = u;
        }
        if let Some(u) = find_in(&["library_hero_schinese.jpg", "library_hero.jpg"]) {
            hero_url = u;
        }
    } else {
        let flat = |suffix: &str| -> Option<String> {
            let f = format!("{appid}_{suffix}");
            if cache_root.join(&f).is_file() {
                Some(format!("/__steam_cache__/{f}"))
            } else {
                None
            }
        };
        if let Some(u) = flat("library_600x900.jpg") {
            cover_url = u;
        }
        if let Some(u) = flat("logo.png") {
            logo_url = u;
        }
        developer_logo_url = flat("developer_logo.png").or_else(|| flat("developer_logo.webp"));
        if let Some(u) = flat("header.jpg") {
            header_url = u;
        }
        if let Some(u) = flat("library_hero.jpg") {
            hero_url = u;
        }
    }

    SteamGameAssets {
        developer_logo_url,
        cover_url,
        logo_url,
        header_url: header_url.clone(),
        screenshots: vec![header_url, hero_url],
    }
}

fn read_simple_binary_vdf(buf: &[u8]) -> Value {
    let mut pos = 0usize;
    let len = buf.len();

    fn read_null(buf: &[u8], pos: &mut usize) -> String {
        let end = buf[*pos..]
            .iter()
            .position(|&b| b == 0)
            .map(|o| *pos + o)
            .unwrap_or(buf.len());
        let s = String::from_utf8_lossy(&buf[*pos..end]).to_string();
        *pos = (end + 1).min(buf.len());
        s
    }

    fn read_obj(buf: &[u8], pos: &mut usize, len: usize) -> Value {
        let mut map = Map::new();
        while *pos < len {
            let t = buf[*pos];
            *pos += 1;
            if t == 8 {
                break;
            }
            let k = read_null(buf, pos);
            match t {
                0 => {
                    let child = read_obj(buf, pos, len);
                    map.insert(k, child);
                }
                1 => {
                    let v = read_null(buf, pos);
                    map.insert(k, Value::String(v));
                }
                2 => {
                    if *pos + 4 <= len {
                        let v = i32::from_le_bytes(buf[*pos..*pos + 4].try_into().unwrap_or([0; 4]));
                        *pos += 4;
                        map.insert(k, Value::Number(v.into()));
                    } else {
                        break;
                    }
                }
                3 | 4 | 6 => {
                    *pos = (*pos + 4).min(len);
                }
                7 => {
                    *pos = (*pos + 8).min(len);
                }
                _ => break,
            }
        }
        Value::Object(map)
    }

    read_obj(buf, &mut pos, len)
}

fn parse_local_achievements(steam_root: &Path, uid: &str, appid: u32) -> (u32, u32) {
    let stats_dir = steam_root.join("appcache").join("stats");
    let schema_path = stats_dir.join(format!("UserGameStatsSchema_{appid}.bin"));
    let user_path = stats_dir.join(format!("UserGameStats_{uid}_{appid}.bin"));

    let mut total = 0u32;
    let mut unlocked = 0u32;

    if let Ok(buf) = fs::read(&schema_path) {
        let obj = read_simple_binary_vdf(&buf);
        if let Some(root) = obj.as_object().and_then(|m| m.values().next()) {
            if let Some(stats_def) = root.get("stats").and_then(|v| v.as_object()) {
                for st in stats_def.values() {
                    if let Some(bits) = st.get("bits").and_then(|v| v.as_object()) {
                        total += bits.len() as u32;
                    }
                }
            }
        }
    }

    if let Ok(buf) = fs::read(&user_path) {
        let obj = read_simple_binary_vdf(&buf);
        if let Some(root) = obj.as_object().and_then(|m| m.values().next()).and_then(|v| v.as_object()) {
            for v in root.values() {
                if let Some(times) = v.get("AchievementTimes").and_then(|x| x.as_object()) {
                    unlocked += times.len() as u32;
                }
            }
        }
    }

    if total > 0 && unlocked > total {
        unlocked = total;
    }
    (unlocked, total)
}

pub fn sync_local_steam_library(
    steam_root: &Path,
    output_json_path: &Path,
) -> Result<SyncedLibraryPayload, String> {
    let (uid, uid_dir) = find_active_user_dir(steam_root)?;
    let (collections, hidden_ids) = parse_collections(&uid_dir);
    let local_stats = parse_local_config_apps(&uid_dir);
    let manifests = parse_installed_manifests(steam_root);

    let ignored: HashSet<u32> = [
        228980, 250820, 1070560, 1391110, 1628350, 1493710, 1826330,
    ]
    .into_iter()
    .collect();

    let mut app_cols: HashMap<u32, Vec<String>> = HashMap::new();
    let mut all_ids: HashSet<u32> = HashSet::new();

    for c in &collections {
        for &appid in &c.appids {
            if hidden_ids.contains(&appid) || ignored.contains(&appid) {
                continue;
            }
            all_ids.insert(appid);
            app_cols.entry(appid).or_default().push(c.name.clone());
        }
    }
    for &appid in local_stats.keys() {
        if !hidden_ids.contains(&appid) && !ignored.contains(&appid) {
            all_ids.insert(appid);
        }
    }
    for &appid in manifests.keys() {
        if !hidden_ids.contains(&appid) && !ignored.contains(&appid) {
            all_ids.insert(appid);
        }
    }

    let appinfo_map = parse_binary_appinfo(steam_root, &all_ids);

    let mut rows: Vec<(i64, SteamGame)> = Vec::new();
    for appid in all_ids {
        let info = appinfo_map.get(&appid);
        let manifest_name = manifests.get(&appid);
        let (mins, last_ts) = local_stats.get(&appid).copied().unwrap_or((0, 0));
        let cols = app_cols.get(&appid).cloned().unwrap_or_default();

        if let Some(meta) = info {
            let t = meta.app_type.to_lowercase();
            if !matches!(t.as_str(), "game" | "application" | "demo") && cols.is_empty() {
                continue;
            }
        }

        let title = info
            .map(|m| m.title.clone())
            .filter(|s| !s.is_empty())
            .or_else(|| manifest_name.cloned())
            .unwrap_or_else(|| format!("Steam App #{appid}"));
        let english_title = info
            .map(|m| m.english_title.clone())
            .filter(|s| !s.is_empty())
            .or_else(|| manifest_name.cloned())
            .unwrap_or_else(|| title.clone());

        let hours = ((mins as f64 / 60.0) * 10.0).round() / 10.0;
        let last_played = if last_ts > 0 {
            Utc.timestamp_opt(last_ts, 0)
                .single()
                .map(|d| d.format("%Y-%m-%d").to_string())
        } else {
            None
        };

        let (dom, acc) = pick_spine_colors(appid);
        let (ach_unlocked, ach_total) = parse_local_achievements(steam_root, &uid, appid);
        let desc = if !cols.is_empty() {
            format!(
                "收录于我的 Steam 收藏夹：{}。累计游玩 {:.1} 小时。",
                cols.join(" / "),
                hours
            )
        } else {
            format!("来自我的本地 Steam 游戏库（AppID: {appid}）。累计游玩 {hours:.1} 小时。")
        };

        rows.push((
            last_ts,
            SteamGame {
                id: format!("steam-{appid}"),
                appid,
                title,
                english_title,
                publisher: info
                    .map(|m| m.publisher.clone())
                    .unwrap_or_else(|| "Steam Publisher".into()),
                developer: info
                    .map(|m| m.developer.clone())
                    .unwrap_or_else(|| "Steam Developer".into()),
                release_year: info.map(|m| m.release_year).unwrap_or(2020),
                description: desc,
                collections: cols,
                playtime_hours: hours,
                achievements_unlocked: ach_unlocked,
                achievements_total: ach_total,
                last_played,
                is_pinned_recent: false,
                dominant_color: dom.to_string(),
                accent_color: acc.to_string(),
                assets: resolve_local_assets(steam_root, appid),
                is_mock_clone: false,
            },
        ));
    }

    // 排序：最近游玩优先，其次游玩时长降序
    rows.sort_by(|a, b| {
        b.0.cmp(&a.0).then_with(|| {
            b.1.playtime_hours
                .partial_cmp(&a.1.playtime_hours)
                .unwrap_or(std::cmp::Ordering::Equal)
        })
    });

    // Top 8 最近在玩置顶到桌面 10 槽位底座
    for (idx, (ts, game)) in rows.iter_mut().enumerate() {
        if idx < 8 && *ts > 0 {
            game.is_pinned_recent = true;
        }
    }

    let games: Vec<SteamGame> = rows.into_iter().map(|(_, g)| g).collect();
    let valid_ids: HashSet<u32> = games.iter().map(|g| g.appid).collect();
    let clean_collections: Vec<SyncedCollection> = collections
        .into_iter()
        .map(|mut c| {
            c.appids.retain(|id| valid_ids.contains(id));
            c
        })
        .filter(|c| !c.appids.is_empty())
        .collect();

    let payload = SyncedLibraryPayload {
        synced_at: Utc::now().to_rfc3339(),
        steam_root: steam_root.to_string_lossy().to_string(),
        account_uid: uid,
        total_games: games.len(),
        total_collections: clean_collections.len(),
        collections: clean_collections,
        games,
    };

    if let Some(parent) = output_json_path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let json = serde_json::to_string(&payload).map_err(|e| format!("序列化失败: {e}"))?;
    fs::write(output_json_path, json).map_err(|e| format!("写入本地库 JSON 失败: {e}"))?;

    Ok(payload)
}
