<p align="center">
  <strong>English</strong> ·
  <a href="docs/README.zh-CN.md">简体中文</a> ·
  <a href="docs/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/README.ja.md">日本語</a> ·
  <a href="docs/README.ko.md">한국어</a> ·
  <a href="docs/README.ru.md">Русский</a>
</p>

# Steam 3D Disc Shelf

![Steam 3D Disc Shelf Demo](docs/screenshots/demo.gif)

Turn your Steam digital library into a tactile **3D physical Blu-ray disc collection wall**, natively integrated into the Steam desktop client top navigation bar via a lightweight Rust + Tauri 2 companion app.

## Preview

![Steam 3D Disc Shelf Overview](docs/screenshots/shelf-overview.jpg)

| 3D Blu-ray Front Case | Collector's Back Cover | Opened Manual & Holographic Disc |
| :---: | :---: | :---: |
| ![3D Case Front](docs/screenshots/case-front-3d.jpg) | ![3D Case Back](docs/screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](docs/screenshots/case-opened-disc.jpg) |

---

## Features

- **Native Steam Client Integration**: Clones Steam's native top navigation tab style via Steam CEF debugging port (`STORE · LIBRARY · COMMUNITY · SHELF`), automatically matching font, weight, baseline, and active underline.
- **100% Offline Local Library Sync (No API Key Required)**: Directly parses local Steam files (`cloud-storage-namespace-1.json`, `localconfig.vdf`, `appinfo.vdf`, `appmanifest_*.acf`, and binary `UserGameStats_*.bin`) for real custom collections, playtime, last-played timestamps, and offline achievement progress. Serves local `librarycache` covers zero-copy.
- **Tactile 3D Blu-ray Case Physics**:
  - Switch seamlessly between **Spines / Covers** and **All Games Wall / By Collection**;
  - 4-stage physical state machine (Slotted → Hover Peek → 360° Fly-out Inspection → Hinged Open Case with archive manual & holographic optical disc). Click the disc to spin up and launch via `steam://rungameid/<appid>`.
- **Walnut Tabletop Hardware Props & 3D Profile Plaque**:
  - Left: **Steam Machine** (enters Steam Big Picture Mode) + **Steam Frame & VR Controllers** (launches SteamVR);
  - Center: 10-slot **Recently Played** desktop stand with a 3D machined-metal inlaid Steam Profile Plaque (local avatar & Steam ID);
  - Right: **Steam Deck** (Big Picture Mode) + 3-tier vertical controller stand (**Steam Controller / Xbox Elite Series 2 / DualSense Edge** → opens Steam Controller Settings).
- **Multi-language & 100% Offline (`v1.1.0`)**: Built-in **English / 简体中文 / 繁體中文 / 日本語 / 한국어** across the 3D Shelf UI, Steam navbar tab, and `.exe` companion settings window, with automatic locale detection and zero outbound network calls.

---

## Quick Start

### Option 1: Prebuilt Windows Release (Recommended)
1. Download `steam-3d-disc-shelf-windows-x64.zip` from [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) and extract it;
2. Run `steam-3d-disc-shelf.exe` and click **"Patch Desktop Steam Shortcut"** or **"Launch / Restart Steam with 3D Shelf"**;
3. Open Steam and click the new **"SHELF"** tab in the top navigation bar.

### Option 2: Build from Source

```bash
# 1. Install frontend dependencies
npm install

# 2. (Optional) Sync local Steam library for standalone browser dev
npm run sync:steam
npm run dev

# 3. Build frontend dist
npm run build

# 4. Build Tauri 2 Rust Windows companion (requires Rust toolchain)
cd src-tauri
cargo build --release
```

---

## Privacy & Security

- All Steam library parsing, achievement reading, avatar loading, and language switching run **100% offline on your local machine** with zero outbound telemetry or network calls.
- `.gitignore` strictly excludes `src/data/mySteamLibrary.json` and local caches; the repository only ships a 3-game public Valve demo fallback (`src/data/demoLibrary.json`).

## License

[MIT](./LICENSE) © 2026 MaverickChou
