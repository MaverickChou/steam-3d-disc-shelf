#!/usr/bin/env python3
"""
Steam 3D Disc Shelf -> VRChat SSTP1 (BC1/DXT1) Generator
Zero-Blender standalone script (only requires Pillow + numpy).

Supports two modes automatically:
  1. Local PC Mode (0 API Key, works even when Steam profile is Private!):
     Reads local Steam `appcache/librarycache`, `config/loginusers.vdf`, and `userdata/*/config/localconfig.vdf`.
  2. GitHub Actions / Cloud Mode (when STEAM_API_KEY env var is set):
     Fetches owned games, playtime, Steam level, and achievements via official Steam Web API + Steam CDN.

Output:
  vrchat/shelf_pack_bc1.sstp.txt (1 single file ready for GitHub Pages + VRChat VRCStringDownloader!)
"""

import os
import re
import sys
import json
import time
import base64
import urllib.request
import urllib.error
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(SCRIPT_DIR, "vrchat_config.json")
OUT_DEFAULT = os.path.join(os.path.dirname(SCRIPT_DIR), "vrchat", "shelf_pack_bc1.sstp.txt")

STEAM_DIRS = [
    r"C:\Program Files (x86)\Steam",
    r"C:\Program Files\Steam",
    os.path.expanduser("~/.local/share/Steam"),
    os.path.expanduser("~/Library/Application Support/Steam"),
]


def load_config():
    cfg = {
        "steamId": "",
        "steamName": "STEAM COLLECTOR",
        "steamLevel": 1,
        "maxSpines": 132,
        "maxFronts": 4,
        "spineAtlasCols": 32,
        "spineAtlasRows": 5,
        "spineCellWidth": 64,
        "spineCellHeight": 384,
        "frontCellWidth": 384,
        "frontCellHeight": 512,
    }
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, "r", encoding="utf-8-sig") as f:
            cfg.update(json.load(f))
    if os.environ.get("STEAM_ID"):
        cfg["steamId"] = os.environ["STEAM_ID"].strip()
    return cfg


def http_get_json(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "Steam3DDiscShelf-VRChatSync/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="ignore"))


def http_get_image(url, timeout=10):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Steam3DDiscShelf-VRChatSync/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            from io import BytesIO
            return Image.open(BytesIO(resp.read())).convert("RGBA")
    except Exception:
        return None


def crop_logo_alpha(logo_img):
    """Exact port of SteamDiscBox3D.tsx getLogoBounds(): trim transparent margins."""
    arr = np.array(logo_img)
    if arr.ndim != 3 or arr.shape[2] < 4:
        return logo_img
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 15)
    if len(xs) == 0 or len(ys) == 0:
        return logo_img
    return logo_img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def render_spine_cell(cover_img, logo_img, cw=64, ch=384):
    """1:1 match of SteamDiscBox3D.tsx colorful spine with left-strip art + rotated cropped logo."""
    cell = Image.new("RGBA", (cw, ch), (18, 26, 38, 255))

    # 1. Left-edge cover strip background (vibrant full color with light alpha=48 darken)
    if cover_img is not None:
        cov_w, cov_h = cover_img.size
        strip_w = max(1, int(cov_w * 0.24))
        strip = cover_img.crop((0, 0, strip_w, cov_h)).resize((cw, ch), Image.Resampling.LANCZOS)
        cell.paste(strip, (0, 0))
        overlay = Image.new("RGBA", (cw, ch), (8, 12, 20, 48))
        cell = Image.alpha_composite(cell, overlay)

    # 2. Top Steam blue header band
    hdr_h = int(ch * 0.115)
    draw = ImageDraw.Draw(cell)
    draw.rectangle([0, 0, cw, hdr_h], fill=(12, 58, 132, 255))
    draw.rectangle([0, hdr_h - 2, cw, hdr_h], fill=(42, 140, 230, 255))

    # 3. Rotated alpha-cropped game logo in the center body
    if logo_img is not None:
        cropped = crop_logo_alpha(logo_img)
        rotated = cropped.rotate(-90, expand=True, resample=Image.Resampling.BICUBIC)
        body_top = hdr_h + 10
        body_h = ch - body_top - 14
        max_w = cw - 10
        rw, rh = rotated.size
        if rw > 0 and rh > 0:
            scale = min(max_w / rw, body_h / rh)
            nw, nh = max(1, int(rw * scale)), max(1, int(rh * scale))
            resized = rotated.resize((nw, nh), Image.Resampling.LANCZOS)
            px = (cw - nw) // 2
            py = body_top + (body_h - nh) // 2
            cell.alpha_composite(resized, (px, py))

    return cell.convert("RGB")


def encode_bc1_fast(rgb_u8):
    """Vectorized NumPy BC1 (DXT1) 4x4 block compressor -> Unity LoadRawTextureData order (bottom-up!)."""
    # Flip vertically for Unity bottom-up LoadRawTextureData!
    rgb_bu = np.ascontiguousarray(rgb_u8[::-1, :, :])
    h, w, _ = rgb_bu.shape
    bh, bw = h // 4, w // 4
    blocks = rgb_bu.reshape(bh, 4, bw, 4, 3).transpose(0, 2, 1, 3, 4).reshape(-1, 16, 3).astype(np.float32)

    cmin = blocks.min(axis=1)
    cmax = blocks.max(axis=1)
    inset = (cmax - cmin) * (1.0 / 16.0)
    c0 = np.clip(cmax - inset, 0, 255)
    c1 = np.clip(cmin + inset, 0, 255)

    def to_565(c):
        r5 = np.clip(np.round(c[:, 0] * (31.0 / 255.0)), 0, 31).astype(np.uint16)
        g6 = np.clip(np.round(c[:, 1] * (63.0 / 255.0)), 0, 63).astype(np.uint16)
        b5 = np.clip(np.round(c[:, 2] * (31.0 / 255.0)), 0, 31).astype(np.uint16)
        return (r5 << 11) | (g6 << 5) | b5

    q0 = to_565(c0)
    q1 = to_565(c1)
    swap = q0 < q1
    q0_f = np.where(swap, q1, q0)
    q1_f = np.where(swap, q0, q1)

    def from_565(q):
        r = (((q >> 11) & 31) * 255.0 / 31.0)
        g = (((q >> 5) & 63) * 255.0 / 63.0)
        b = ((q & 31) * 255.0 / 31.0)
        return np.stack([r, g, b], axis=-1)

    p0 = from_565(q0_f)
    p1 = from_565(q1_f)
    p2 = (2.0 * p0 + p1) / 3.0
    p3 = (p0 + 2.0 * p1) / 3.0
    pal = np.stack([p0, p1, p2, p3], axis=1)

    diff = blocks[:, :, None, :] - pal[:, None, :, :]
    dist = np.sum(diff * diff, axis=-1)
    idx = np.argmin(dist, axis=-1).astype(np.uint32)
    eq = (q0_f == q1_f)
    if np.any(eq):
        idx[eq] = 0

    shifts = (np.arange(16, dtype=np.uint32) * 2)[None, :]
    bits = np.bitwise_or.reduce(idx << shifts, axis=1)

    out = np.empty((blocks.shape[0], 8), dtype=np.uint8)
    out[:, 0] = q0_f & 0xFF
    out[:, 1] = (q0_f >> 8) & 0xFF
    out[:, 2] = q1_f & 0xFF
    out[:, 3] = (q1_f >> 8) & 0xFF
    out[:, 4] = bits & 0xFF
    out[:, 5] = (bits >> 8) & 0xFF
    out[:, 6] = (bits >> 16) & 0xFF
    out[:, 7] = (bits >> 24) & 0xFF
    return out.tobytes()


def find_local_steam_dir():
    for d in STEAM_DIRS:
        if os.path.isdir(os.path.join(d, "appcache", "librarycache")):
            return d
    return None


def collect_local_steam_games(steam_dir, cfg):
    """Collect real games & local cover/logo images directly from Steam's librarycache (0 API Key!)."""
    cache_dir = os.path.join(steam_dir, "appcache", "librarycache")
    login_vdf = os.path.join(steam_dir, "config", "loginusers.vdf")

    steam_name = cfg.get("steamName", "STEAM COLLECTOR")
    steam_id = cfg.get("steamId", "")
    if os.path.exists(login_vdf):
        try:
            with open(login_vdf, "r", encoding="utf-8", errors="ignore") as f:
                txt = f.read()
            m = re.search(r'"(7656119\d{10})"\s*\{[^}]*?"PersonaName"\s*"([^"]+)"', txt, re.S)
            if m:
                if not steam_id:
                    steam_id = m.group(1)
                steam_name = m.group(2)
        except Exception:
            pass

    # Scan librarycache for appIds that have BOTH cover and transparent logo!
    entries = []
    for name in os.listdir(cache_dir):
        full = os.path.join(cache_dir, name)
        if os.path.isdir(full) and name.isdigit():
            cov = None
            logo = None
            for fn in os.listdir(full):
                low = fn.lower()
                if low in ("library_600x900.jpg", "library_capsule.jpg") or (low.startswith("library_600x900") and low.endswith(".jpg")):
                    cov = os.path.join(full, fn)
                elif low == "logo.png" or (low.endswith("logo.png")):
                    logo = os.path.join(full, fn)
            if cov and logo:
                entries.append({"appId": name, "coverPath": cov, "logoPath": logo, "playtimeHours": 0.0, "title": f"Steam App {name}"})

    # Also support flat librarycache naming (<appid>_library_600x900.jpg + <appid>_logo.png)
    if len(entries) == 0:
        covers = {}
        logos = {}
        for fn in os.listdir(cache_dir):
            m_c = re.match(r"^(\d+)_library_600x900\.jpg$", fn, re.I)
            m_l = re.match(r"^(\d+)_logo\.png$", fn, re.I)
            if m_c:
                covers[m_c.group(1)] = os.path.join(cache_dir, fn)
            elif m_l:
                logos[m_l.group(1)] = os.path.join(cache_dir, fn)
        for aid in sorted(set(covers.keys()) & set(logos.keys()), key=lambda x: int(x), reverse=True):
            entries.append({"appId": aid, "coverPath": covers[aid], "logoPath": logos[aid], "playtimeHours": 0.0, "title": f"Steam App {aid}"})
    else:
        entries.sort(key=lambda e: int(e["appId"]), reverse=True)

    return {
        "steamName": steam_name,
        "steamId": steam_id,
        "steamLevel": int(cfg.get("steamLevel", 1)),
        "totalPlaytimeHours": 0.0,
        "games": entries,
    }


def collect_cloud_steam_games(steam_id, api_key, cfg):
    """Fetch owned games, Steam level, and Steam CDN artwork via official Steam Web API."""
    prof = http_get_json(f"https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key={api_key}&steamids={steam_id}")
    players = prof.get("response", {}).get("players", [])
    steam_name = players[0].get("personaname", cfg.get("steamName", "STEAM COLLECTOR")) if players else cfg.get("steamName", "STEAM COLLECTOR")

    lvl_res = http_get_json(f"https://api.steampowered.com/IPlayerService/GetSteamLevel/v1/?key={api_key}&steamid={steam_id}")
    steam_level = int(lvl_res.get("response", {}).get("player_level", cfg.get("steamLevel", 1)))

    owned = http_get_json(f"https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key={api_key}&steamid={steam_id}&include_appinfo=1&include_played_free_games=1")
    raw_games = owned.get("response", {}).get("games", [])
    raw_games.sort(key=lambda g: g.get("playtime_forever", 0), reverse=True)

    total_hours = sum(g.get("playtime_forever", 0) for g in raw_games) / 60.0
    entries = []
    for g in raw_games:
        aid = str(g["appid"])
        entries.append({
            "appId": aid,
            "title": g.get("name", f"Steam App {aid}"),
            "playtimeHours": round(g.get("playtime_forever", 0) / 60.0, 1),
            "coverUrl": f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{aid}/library_600x900.jpg",
            "logoUrl": f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{aid}/logo.png",
        })

    return {
        "steamName": steam_name,
        "steamId": steam_id,
        "steamLevel": steam_level,
        "totalPlaytimeHours": round(total_hours, 1),
        "games": entries,
    }


def enrich_showcase_game(entry, steam_id, api_key):
    """Fetch Store description/tags/year (0 API Key!) + optional achievements for showcase games."""
    aid = entry["appId"]
    info = {
        "title": entry.get("title", f"Steam App {aid}"),
        "releaseYear": 0,
        "tags": "Steam Library",
        "playtimeHours": entry.get("playtimeHours", 0.0),
        "achievementsUnlocked": 0,
        "achievementsTotal": 0,
        "description": "Synced via Steam 3D Disc Shelf VRChat SSTP1.",
    }
    try:
        st = http_get_json(f"https://store.steampowered.com/api/appdetails?appids={aid}&l=english", timeout=8)
        node = st.get(aid, {})
        if node.get("success") and "data" in node:
            d = node["data"]
            info["title"] = d.get("name", info["title"])
            desc = re.sub(r"<[^>]+>", "", d.get("short_description", "")).strip()
            if desc:
                info["description"] = desc[:280]
            genres = [g.get("description", "") for g in d.get("genres", [])[:3] if g.get("description")]
            if genres:
                info["tags"] = " · ".join(genres)
            rd = d.get("release_date", {}).get("date", "")
            my = re.search(r"(19|20)\d{2}", rd)
            if my:
                info["releaseYear"] = int(my.group(0))
    except Exception:
        pass

    if api_key and steam_id:
        try:
            ach = http_get_json(f"https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?appid={aid}&key={api_key}&steamid={steam_id}", timeout=8)
            alist = ach.get("playerstats", {}).get("achievements", [])
            if alist:
                info["achievementsTotal"] = len(alist)
                info["achievementsUnlocked"] = sum(1 for a in alist if a.get("achieved") == 1)
        except Exception:
            pass

    return info


def main():
    t0 = time.perf_counter()
    cfg = load_config()
    api_key = os.environ.get("STEAM_API_KEY", "").strip()
    steam_id = cfg["steamId"]
    out_path = sys.argv[1] if len(sys.argv) > 1 else OUT_DEFAULT
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    if api_key and steam_id:
        print(f"[Cloud Mode] Fetching Steam library for {steam_id} via Steam Web API...")
        data = collect_cloud_steam_games(steam_id, api_key, cfg)
    else:
        steam_dir = find_local_steam_dir()
        if not steam_dir:
            print("ERROR: No local Steam installation found and STEAM_API_KEY is not set.")
            sys.exit(1)
        print(f"[Local Mode] Scanning local Steam cache at {steam_dir} (0 API Key!)...")
        data = collect_local_steam_games(steam_dir, cfg)

    all_games = data["games"]
    max_fronts = int(cfg["maxFronts"])
    max_spines = int(cfg["maxSpines"])
    cols = int(cfg["spineAtlasCols"])
    rows = int(cfg["spineAtlasRows"])
    cw, ch = int(cfg["spineCellWidth"]), int(cfg["spineCellHeight"])
    fw_cell, fh_cell = int(cfg["frontCellWidth"]), int(cfg["frontCellHeight"])

    front_games = all_games[:max_fronts]
    spine_games = all_games[max_fronts:max_fronts + max_spines]

    # Build Front Atlas (fw_cell * max_fronts x fh_cell)
    fw = fw_cell * max(1, max_fronts)
    fh = fh_cell
    front_atlas = Image.new("RGB", (fw, fh), (14, 22, 34))
    showcase_meta = []

    for i, g in enumerate(front_games):
        cov = Image.open(g["coverPath"]).convert("RGBA") if "coverPath" in g else http_get_image(g["coverUrl"])
        if cov is not None:
            front_atlas.paste(cov.convert("RGB").resize((fw_cell, fh_cell), Image.Resampling.LANCZOS), (i * fw_cell, 0))
        info = enrich_showcase_game(g, data["steamId"], api_key)
        entry = {"coverSlot": i, "appId": g["appId"]}
        entry.update(info)
        showcase_meta.append(entry)

    # Build Spine Atlas (cols * cw x rows * ch)
    sw, sh = cols * cw, rows * ch
    spine_atlas = Image.new("RGB", (sw, sh), (12, 18, 28))
    for idx, g in enumerate(spine_games):
        cov = Image.open(g["coverPath"]).convert("RGBA") if "coverPath" in g else http_get_image(g["coverUrl"])
        logo = Image.open(g["logoPath"]).convert("RGBA") if "logoPath" in g else http_get_image(g["logoUrl"])
        cell = render_spine_cell(cov, logo, cw, ch)
        c = idx % cols
        r = idx // cols
        if r < rows:
            spine_atlas.paste(cell, (c * cw, r * ch))

    spine_bc1 = encode_bc1_fast(np.array(spine_atlas, dtype=np.uint8))
    front_bc1 = encode_bc1_fast(np.array(front_atlas, dtype=np.uint8))

    spine_b64 = base64.b64encode(spine_bc1).decode("ascii")
    front_b64 = base64.b64encode(front_bc1).decode("ascii")

    meta_obj = {
        "steamName": data["steamName"],
        "steamId": data["steamId"],
        "steamLevel": data["steamLevel"],
        "totalGames": len(spine_games) + len(front_games),
        "totalPlaytimeHours": data["totalPlaytimeHours"],
        "games": showcase_meta,
    }
    meta_json = json.dumps(meta_obj, ensure_ascii=False, separators=(",", ":"))

    header = f"SSTP1|{sw}|{sh}|{fw}|{fh}|{cols}|{rows}|{len(spine_games)}|{len(front_games)}"
    sstp = f"{header}\n{spine_b64}\n{front_b64}\n{meta_json}\n"

    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(sstp)

    dt = time.perf_counter() - t0
    print(f"DONE in {dt:.2f}s -> {out_path}")
    print(f"  Header: {header}")
    print(f"  Total size: {len(sstp)/(1024*1024):.2f} MiB | Showcase games: {len(showcase_meta)}")


if __name__ == "__main__":
    main()
