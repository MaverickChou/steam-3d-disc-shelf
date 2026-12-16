use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use winreg::enums::HKEY_CURRENT_USER;
use winreg::RegKey;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamUser {
    pub steam_id: String,
    pub account_name: String,
    pub persona_name: String,
    pub most_recent: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedGame {
    pub app_id: String,
    pub cover_path: String,
    pub logo_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamScanResult {
    pub steam_path: String,
    pub users: Vec<SteamUser>,
    pub cached_game_count: usize,
}

pub fn detect_steam_path() -> Option<PathBuf> {
    // 1. Windows Registry HKCU\Software\Valve\Steam\SteamPath
    if let Ok(hkcu) = RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software\\Valve\\Steam") {
        if let Ok(path_str) = hkcu.get_value::<String, _>("SteamPath") {
            let p = PathBuf::from(path_str.replace('/', "\\"));
            if p.join("appcache").join("librarycache").is_dir() {
                return Some(p);
            }
        }
    }
    // 2. Standard fallback directories
    for cand in [
        r"C:\Program Files (x86)\Steam",
        r"C:\Program Files\Steam",
        r"D:\Steam",
        r"E:\Steam",
    ] {
        let p = PathBuf::from(cand);
        if p.join("appcache").join("librarycache").is_dir() {
            return Some(p);
        }
    }
    None
}

pub fn parse_login_users(steam_path: &Path) -> Vec<SteamUser> {
    let vdf_path = steam_path.join("config").join("loginusers.vdf");
    let content = match fs::read_to_string(&vdf_path) {
        Ok(c) => c,
        Err(_) => return Vec::new(),
    };

    let mut users = Vec::new();
    let mut current_id: Option<String> = None;
    let mut account_name = String::new();
    let mut persona_name = String::new();
    let mut most_recent = false;
    let mut depth: i32 = 0;

    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line == "{" {
            depth += 1;
            continue;
        }
        if line == "}" {
            if depth == 2 {
                if let Some(sid) = current_id.take() {
                    users.push(SteamUser {
                        steam_id: sid,
                        account_name: account_name.clone(),
                        persona_name: if persona_name.is_empty() {
                            account_name.clone()
                        } else {
                            persona_name.clone()
                        },
                        most_recent,
                    });
                    account_name.clear();
                    persona_name.clear();
                    most_recent = false;
                }
            }
            depth -= 1;
            continue;
        }

        let tokens = extract_quoted_tokens(line);
        if depth == 1 && tokens.len() == 1 && tokens[0].len() == 17 && tokens[0].chars().all(|c| c.is_ascii_digit()) {
            current_id = Some(tokens[0].clone());
        } else if depth == 2 && tokens.len() >= 2 {
            match tokens[0].to_lowercase().as_str() {
                "accountname" => account_name = tokens[1].clone(),
                "personaname" => persona_name = tokens[1].clone(),
                "mostrecent" => most_recent = tokens[1] == "1",
                _ => {}
            }
        }
    }

    users.sort_by(|a, b| b.most_recent.cmp(&a.most_recent));
    users
}

fn extract_quoted_tokens(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut in_quote = false;
    let mut cur = String::new();
    let mut escaped = false;

    for ch in line.chars() {
        if escaped {
            cur.push(ch);
            escaped = false;
            continue;
        }
        if ch == '\\' && in_quote {
            escaped = true;
            continue;
        }
        if ch == '"' {
            if in_quote {
                out.push(cur.clone());
                cur.clear();
                in_quote = false;
            } else {
                in_quote = true;
            }
        } else if in_quote {
            cur.push(ch);
        }
    }
    out
}

pub fn scan_cached_games(steam_path: &Path) -> Vec<CachedGame> {
    let cache_dir = steam_path.join("appcache").join("librarycache");
    let mut games = Vec::new();

    let entries = match fs::read_dir(&cache_dir) {
        Ok(e) => e,
        Err(_) => return games,
    };

    let mut flat_covers: HashMap<String, PathBuf> = HashMap::new();
    let mut flat_logos: HashMap<String, PathBuf> = HashMap::new();

    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if path.is_dir() && name.chars().all(|c| c.is_ascii_digit()) {
            let mut cover: Option<PathBuf> = None;
            let mut logo: Option<PathBuf> = None;

            if let Ok(sub) = fs::read_dir(&path) {
                for f in sub.flatten() {
                    let fp = f.path();
                    if !fp.is_file() {
                        continue;
                    }
                    let fn_low = f.file_name().to_string_lossy().to_lowercase();
                    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
                    if cover.is_none()
                        && len > 5000
                        && (fn_low == "library_600x900.jpg"
                            || fn_low == "library_capsule.jpg"
                            || (fn_low.starts_with("library_600x900") && fn_low.ends_with(".jpg")))
                    {
                        cover = Some(fp);
                    } else if logo.is_none()
                        && len > 1000
                        && (fn_low == "logo.png" || fn_low.ends_with("logo.png"))
                    {
                        logo = Some(fp);
                    }
                }
            }

            if let (Some(c), Some(l)) = (cover, logo) {
                games.push(CachedGame {
                    app_id: name,
                    cover_path: c.to_string_lossy().to_string(),
                    logo_path: l.to_string_lossy().to_string(),
                });
            }
        } else if path.is_file() {
            let low = name.to_lowercase();
            if let Some(aid) = low.strip_suffix("_library_600x900.jpg") {
                if aid.chars().all(|c| c.is_ascii_digit()) {
                    flat_covers.insert(aid.to_string(), path);
                }
            } else if let Some(aid) = low.strip_suffix("_logo.png") {
                if aid.chars().all(|c| c.is_ascii_digit()) {
                    flat_logos.insert(aid.to_string(), path);
                }
            }
        }
    }

    if games.is_empty() && !flat_covers.is_empty() {
        for (aid, cov) in flat_covers {
            if let Some(logo) = flat_logos.get(&aid) {
                games.push(CachedGame {
                    app_id: aid,
                    cover_path: cov.to_string_lossy().to_string(),
                    logo_path: logo.to_string_lossy().to_string(),
                });
            }
        }
    }

    games.sort_by(|a, b| {
        let na: u64 = a.app_id.parse().unwrap_or(0);
        let nb: u64 = b.app_id.parse().unwrap_or(0);
        nb.cmp(&na)
    });
    games
}
