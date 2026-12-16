use crate::steam::CachedGame;
use base64::engine::general_purpose::STANDARD as B64;
use base64::Engine;
use image::imageops::{self, FilterType};
use image::{Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackRequest {
    pub steam_path: String,
    pub steam_id: String,
    pub steam_name: String,
    pub steam_level: u32,
    pub max_games: usize,
    pub fetch_store_meta: bool,
    pub output_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackResult {
    pub output_path: String,
    pub spine_count: usize,
    pub front_count: usize,
    pub total_bytes: usize,
    pub elapsed_secs: f64,
    pub header: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ShowcaseMeta {
    cover_slot: usize,
    app_id: String,
    title: String,
    release_year: u32,
    tags: String,
    playtime_hours: f32,
    achievements_unlocked: u32,
    achievements_total: u32,
    description: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SstpMetaRoot {
    steam_name: String,
    steam_id: String,
    steam_level: u32,
    total_games: usize,
    total_playtime_hours: f32,
    games: Vec<ShowcaseMeta>,
}

fn crop_logo_alpha(img: &RgbaImage) -> RgbaImage {
    let (w, h) = img.dimensions();
    let step_x = (w / 64).max(1);
    let step_y = (h / 64).max(1);
    let mut min_x = w;
    let mut max_x = 0u32;
    let mut min_y = h;
    let mut max_y = 0u32;

    let mut y = 0;
    while y < h {
        let mut x = 0;
        while x < w {
            if img.get_pixel(x, y)[3] >= 16 {
                if x < min_x { min_x = x; }
                if x > max_x { max_x = x; }
                if y < min_y { min_y = y; }
                if y > max_y { max_y = y; }
            }
            x += step_x;
        }
        y += step_y;
    }

    if max_x <= min_x || max_y <= min_y {
        return img.clone();
    }
    let lx = min_x.saturating_sub(step_x);
    let ty = min_y.saturating_sub(step_y);
    let rx = (max_x + step_x).min(w);
    let by = (max_y + step_y).min(h);
    imageops::crop_imm(img, lx, ty, (rx - lx).max(1), (by - ty).max(1)).to_image()
}

fn render_spine_cell(cover: Option<&RgbaImage>, logo: Option<&RgbaImage>, cw: u32, ch: u32) -> RgbaImage {
    let mut cell = RgbaImage::from_pixel(cw, ch, Rgba([14, 20, 32, 255]));
    let hdr_h: u32 = 22;

    // 1. Vibrant left cover strip
    if let Some(cov) = cover {
        let (cov_w, cov_h) = cov.dimensions();
        let strip_w = ((cov_w as f32) * 0.26).max(1.0) as u32;
        let strip = imageops::crop_imm(cov, 0, 0, strip_w.min(cov_w), cov_h).to_image();
        let resized = imageops::resize(&strip, cw, ch - hdr_h, FilterType::Triangle);
        for y in 0..(ch - hdr_h) {
            for x in 0..cw {
                let p = resized.get_pixel(x, y);
                // Light darken (alpha ~48) + subtle 3D crease edge
                let darken = if x < 3 || x >= cw - 3 { 0.65f32 } else { 0.82f32 };
                cell.put_pixel(
                    x,
                    y + hdr_h,
                    Rgba([
                        (p[0] as f32 * darken) as u8,
                        (p[1] as f32 * darken) as u8,
                        (p[2] as f32 * darken) as u8,
                        255,
                    ]),
                );
            }
        }
    }

    // 2. Steam Blu-ray blue header bar
    for y in 0..hdr_h {
        let c = if y >= hdr_h - 2 {
            Rgba([110, 206, 255, 255])
        } else {
            Rgba([24, 98, 204, 255])
        };
        for x in 0..cw {
            cell.put_pixel(x, y, c);
        }
    }

    // 3. Alpha-cropped rotated game logo
    if let Some(lg) = logo {
        let cropped = crop_logo_alpha(lg);
        let rotated = imageops::rotate90(&cropped);
        let (rw, rh) = rotated.dimensions();
        if rw > 0 && rh > 0 {
            let max_w = (cw.saturating_sub(12)) as f32;
            let max_h = (ch.saturating_sub(hdr_h + 24)) as f32;
            let scale = (max_w / rw as f32).min(max_h / rh as f32);
            let nw = ((rw as f32 * scale).round() as u32).max(1);
            let nh = ((rh as f32 * scale).round() as u32).max(1);
            let resized = imageops::resize(&rotated, nw, nh, FilterType::Triangle);
            let ox = (cw - nw) / 2;
            let oy = hdr_h + (ch - hdr_h - nh) / 2;
            imageops::overlay(&mut cell, &resized, ox as i64, oy as i64);
        }
    }

    cell
}

/// Fast Rust BC1 (DXT1) 4x4 block compressor in Unity bottom-up LoadRawTextureData layout!
fn encode_bc1_unity_bottom_up(img: &RgbaImage) -> Vec<u8> {
    let (w, h) = img.dimensions();
    let bw = (w / 4) as usize;
    let bh = (h / 4) as usize;
    let mut out = Vec::with_capacity(bw * bh * 8);

    for by in 0..bh {
        // Unity LoadRawTextureData expects row 0 at bottom!
        let src_block_y = (bh - 1 - by) * 4;
        for bx in 0..bw {
            let src_block_x = bx * 4;
            let mut pix = [[0f32; 3]; 16];
            let mut cmin = [255f32; 3];
            let mut cmax = [0f32; 3];

            for py in 0..4 {
                // Flip inside 4x4 block vertically too for bottom-up texture order
                let sy = (src_block_y + (3 - py)) as u32;
                for px in 0..4 {
                    let sx = (src_block_x + px) as u32;
                    let p = img.get_pixel(sx, sy);
                    let idx = py * 4 + px;
                    for c in 0..3 {
                        let v = p[c] as f32;
                        pix[idx][c] = v;
                        if v < cmin[c] { cmin[c] = v; }
                        if v > cmax[c] { cmax[c] = v; }
                    }
                }
            }

            let mut c0 = [0f32; 3];
            let mut c1 = [0f32; 3];
            for c in 0..3 {
                let inset = (cmax[c] - cmin[c]) / 16.0;
                c0[c] = (cmax[c] - inset).clamp(0.0, 255.0);
                c1[c] = (cmin[c] + inset).clamp(0.0, 255.0);
            }

            let to_565 = |rgb: [f32; 3]| -> u16 {
                let r5 = (rgb[0] * (31.0 / 255.0)).round().clamp(0.0, 31.0) as u16;
                let g6 = (rgb[1] * (63.0 / 255.0)).round().clamp(0.0, 63.0) as u16;
                let b5 = (rgb[2] * (31.0 / 255.0)).round().clamp(0.0, 31.0) as u16;
                (r5 << 11) | (g6 << 5) | b5
            };

            let mut q0 = to_565(c0);
            let mut q1 = to_565(c1);
            if q0 < q1 {
                std::mem::swap(&mut q0, &mut q1);
            }

            let from_565 = |q: u16| -> [f32; 3] {
                [
                    (((q >> 11) & 31) as f32) * (255.0 / 31.0),
                    (((q >> 5) & 63) as f32) * (255.0 / 63.0),
                    ((q & 31) as f32) * (255.0 / 31.0),
                ]
            };

            let p0 = from_565(q0);
            let p1 = from_565(q1);
            let p2 = [
                (2.0 * p0[0] + p1[0]) / 3.0,
                (2.0 * p0[1] + p1[1]) / 3.0,
                (2.0 * p0[2] + p1[2]) / 3.0,
            ];
            let p3 = [
                (p0[0] + 2.0 * p1[0]) / 3.0,
                (p0[1] + 2.0 * p1[1]) / 3.0,
                (p0[2] + 2.0 * p1[2]) / 3.0,
            ];
            let pal = [p0, p1, p2, p3];

            let mut bits: u32 = 0;
            if q0 != q1 {
                for i in 0..16 {
                    let mut best_k = 0u32;
                    let mut best_d = f32::MAX;
                    for k in 0..4 {
                        let dr = pix[i][0] - pal[k][0];
                        let dg = pix[i][1] - pal[k][1];
                        let db = pix[i][2] - pal[k][2];
                        let d = dr * dr + dg * dg + db * db;
                        if d < best_d {
                            best_d = d;
                            best_k = k as u32;
                        }
                    }
                    bits |= best_k << (i * 2);
                }
            }

            out.extend_from_slice(&q0.to_le_bytes());
            out.extend_from_slice(&q1.to_le_bytes());
            out.extend_from_slice(&bits.to_le_bytes());
        }
    }

    out
}

fn fetch_store_meta(app_id: &str) -> Option<(String, u32, String, u32, String)> {
    let url = format!("https://store.steampowered.com/api/appdetails?appids={}&l=english", app_id);
    let resp = ureq::get(&url)
        .timeout(std::time::Duration::from_secs(6))
        .call()
        .ok()?;
    let json: serde_json::Value = resp.into_json().ok()?;
    let node = json.get(app_id)?;
    if !node.get("success")?.as_bool()? {
        return None;
    }
    let data = node.get("data")?;
    let title = data.get("name")?.as_str()?.to_string();
    let desc_raw = data.get("short_description").and_then(|v| v.as_str()).unwrap_or("");
    let desc: String = desc_raw.chars().take(240).collect();
    let tags = data
        .get("genres")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|g| g.get("description").and_then(|d| d.as_str()))
                .take(3)
                .collect::<Vec<_>>()
                .join(" · ")
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Steam Library".to_string());
    let ach_total = data
        .get("achievements")
        .and_then(|a| a.get("total"))
        .and_then(|t| t.as_u64())
        .unwrap_or(0) as u32;
    let year = data
        .get("release_date")
        .and_then(|r| r.get("date"))
        .and_then(|d| d.as_str())
        .and_then(|s| s.split_whitespace().find_map(|tok| tok.trim_matches(',').parse::<u32>().ok()))
        .unwrap_or(0);
    Some((title, year, tags, ach_total, desc))
}

pub fn build_sstp_pack(req: &PackRequest, all_games: &[CachedGame]) -> Result<PackResult, String> {
    let t0 = Instant::now();
    let capped = all_games.len().min(req.max_games.min(1268));
    if capped == 0 {
        return Err("No cached Steam games with cover & logo found in librarycache.".to_string());
    }

    let front_count = capped.min(20);
    let spine_count = capped.saturating_sub(front_count).min(1248);

    // Full-capacity 64x20 Spine Atlas (4096x4080 -> 1280 slots) + 5x4 Front Atlas (1920x2048 -> 20 slots)
    let (cols, rows, cw, ch) = (64u32, 20u32, 64u32, 204u32);
    let (sw, sh) = (cols * cw, rows * ch);
    let mut spine_atlas = RgbaImage::from_pixel(sw, sh, Rgba([12, 18, 30, 255]));

    for i in 0..spine_count {
        let g = &all_games[front_count + i];
        let cov = image::open(&g.cover_path).ok().map(|im| im.to_rgba8());
        let lg = image::open(&g.logo_path).ok().map(|im| im.to_rgba8());
        let cell = render_spine_cell(cov.as_ref(), lg.as_ref(), cw, ch);
        let col = (i as u32) % cols;
        let row = (i as u32) / cols;
        if row < rows {
            imageops::replace(&mut spine_atlas, &cell, (col * cw) as i64, (row * ch) as i64);
        }
    }

    let (f_cols, f_rows, fw_cell, fh_cell) = (5u32, 4u32, 384u32, 512u32);
    let (fw, fh) = (f_cols * fw_cell, f_rows * fh_cell);
    let mut front_atlas = RgbaImage::from_pixel(fw, fh, Rgba([12, 18, 30, 255]));
    let mut showcase_meta = Vec::with_capacity(front_count);

    for k in 0..front_count {
        let g = &all_games[k];
        if let Ok(cov) = image::open(&g.cover_path) {
            let resized = imageops::resize(&cov.to_rgba8(), fw_cell, fh_cell, FilterType::Triangle);
            let fc = (k as u32) % f_cols;
            let fr = (k as u32) / f_cols;
            imageops::replace(&mut front_atlas, &resized, (fc * fw_cell) as i64, (fr * fh_cell) as i64);
        }

        let (title, year, tags, ach_total, desc) = if req.fetch_store_meta {
            fetch_store_meta(&g.app_id).unwrap_or_else(|| {
                (
                    format!("Steam App {}", g.app_id),
                    0,
                    "Steam Library".to_string(),
                    0,
                    "Exported locally by Shelf Sync.".to_string(),
                )
            })
        } else {
            (
                format!("Steam App {}", g.app_id),
                0,
                "Steam Library".to_string(),
                0,
                "Exported locally by Shelf Sync.".to_string(),
            )
        };

        showcase_meta.push(ShowcaseMeta {
            cover_slot: k,
            app_id: g.app_id.clone(),
            title,
            release_year: year,
            tags,
            playtime_hours: 0.0,
            achievements_unlocked: 0,
            achievements_total: ach_total,
            description: desc,
        });
    }

    let spine_bc1 = encode_bc1_unity_bottom_up(&spine_atlas);
    let front_bc1 = encode_bc1_unity_bottom_up(&front_atlas);

    let spine_b64 = B64.encode(&spine_bc1);
    let front_b64 = B64.encode(&front_bc1);

    let meta_root = SstpMetaRoot {
        steam_name: req.steam_name.clone(),
        steam_id: req.steam_id.clone(),
        steam_level: req.steam_level,
        total_games: spine_count + front_count,
        total_playtime_hours: 0.0,
        games: showcase_meta,
    };
    let meta_json = serde_json::to_string(&meta_root).map_err(|e| e.to_string())?;
    let header = format!(
        "SSTP1|{}|{}|{}|{}|{}|{}|{}|{}",
        sw, sh, fw, fh, cols, rows, spine_count, front_count
    );
    let sstp = format!("{}\n{}\n{}\n{}\n", header, spine_b64, front_b64, meta_json);

    let out_p = Path::new(&req.output_path);
    if let Some(parent) = out_p.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(out_p, sstp.as_bytes()).map_err(|e| e.to_string())?;

    Ok(PackResult {
        output_path: req.output_path.clone(),
        spine_count,
        front_count,
        total_bytes: sstp.len(),
        elapsed_secs: t0.elapsed().as_secs_f64(),
        header,
    })
}
