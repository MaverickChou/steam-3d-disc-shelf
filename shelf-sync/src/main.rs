#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod github;
mod sstp;
mod steam;

use std::path::PathBuf;

#[tauri::command]
fn scan_steam(custom_path: Option<String>) -> Result<steam::SteamScanResult, String> {
    let path = match custom_path.filter(|s| !s.trim().is_empty()) {
        Some(p) => PathBuf::from(p),
        None => steam::detect_steam_path()
            .ok_or_else(|| "Steam installation not found. Please specify your Steam folder path.".to_string())?,
    };

    if !path.join("appcache").join("librarycache").is_dir() {
        return Err(format!(
            "Invalid Steam directory (appcache/librarycache not found): {}",
            path.display()
        ));
    }

    let users = steam::parse_login_users(&path);
    let cached = steam::scan_cached_games(&path);

    Ok(steam::SteamScanResult {
        steam_path: path.to_string_lossy().to_string(),
        users,
        cached_game_count: cached.len(),
    })
}

#[tauri::command]
fn generate_sstp(req: sstp::PackRequest) -> Result<sstp::PackResult, String> {
    let steam_path = PathBuf::from(&req.steam_path);
    let cached = steam::scan_cached_games(&steam_path);
    sstp::build_sstp_pack(&req, &cached)
}

#[tauri::command]
fn default_output_path() -> String {
    let base = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("vrchat")
        .join("shelf_pack_bc1.sstp.txt")
        .to_string_lossy()
        .to_string()
}

#[tauri::command]
fn github_start_device_flow(client_id: String) -> Result<github::DeviceCodeResponse, String> {
    github::start_device_flow(&client_id)
}

#[tauri::command]
fn github_poll_device_token(client_id: String, device_code: String) -> Result<Option<String>, String> {
    github::poll_device_token(&client_id, &device_code)
}

#[tauri::command]
fn publish_github_pages(
    token: String,
    repo_name: String,
    sstp_file_path: String,
) -> Result<github::PublishResult, String> {
    github::publish_to_github_pages(&token, &repo_name, &sstp_file_path)
}

#[tauri::command]
fn open_folder(file_path: String) -> Result<(), String> {
    let p = PathBuf::from(&file_path);
    let dir = p.parent().unwrap_or(&p);
    std::process::Command::new("explorer")
        .arg(dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only https:// URLs are allowed.".to_string());
    }
    std::process::Command::new("cmd")
        .args(["/C", "start", "", &url])
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            scan_steam,
            generate_sstp,
            default_output_path,
            github_start_device_flow,
            github_poll_device_token,
            publish_github_pages,
            open_folder,
            open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running Shelf Sync");
}
