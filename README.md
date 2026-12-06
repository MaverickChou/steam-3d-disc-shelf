<p align="center">
  <img src="docs/brand-logo.png" alt="SHELF Logo" width="110" style="border-radius: 22px;" />
</p>

<h1 align="center">S H E L F</h1>

<p align="center">
  <strong>STEAM 3D DISC SHELF</strong><br/>
  <em>Your digital games. Your physical collection.</em>
</p>

<p align="center">
  <strong>English</strong> ·
  <a href="docs/README.zh-CN.md">简体中文</a> ·
  <a href="docs/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/README.ja.md">日本語</a> ·
  <a href="docs/README.ko.md">한국어</a> ·
  <a href="docs/README.ru.md">Русский</a>
</p>

![Steam 3D Disc Shelf Demo](docs/screenshots/demo.gif)

Turn your Steam digital library into a tactile **3D physical Blu-ray / DVD / CD collection wall**, powered by a lightweight **100% offline** Rust + Tauri 2 desktop companion.

> **Disclaimer**: Steam 3D Disc Shelf is an independent open-source project and is **not affiliated with, endorsed by, or associated with Valve Corporation or Steam**. We cannot guarantee zero risk of account action under all future Steam policy changes.

## Preview

![Steam 3D Disc Shelf Overview](docs/screenshots/shelf-overview.jpg)

| 3D Blu-ray Front Case | Collector's Back Cover | Opened Manual & Holographic Disc |
| :---: | :---: | :---: |
| ![3D Case Front](docs/screenshots/case-front-3d.jpg) | ![3D Case Back](docs/screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](docs/screenshots/case-opened-disc.jpg) |

---

## What's New in `v1.4.0`

- **SHELF Brand Identity**: Brand-new standalone **SHELF** icon and wordmark (`Your digital games. Your physical collection.`).
- **3D Wheel Zoom**: Smooth mouse-wheel zoom (`0.65x – 1.9x`) in the 3D case inspection & opened-case views.
- **Custom Cover / Spine / Back Art**: Upload local PNG/JPG/WebP artwork per game in the 3D inspection drawer, persisted offline in `%APPDATA%\steam-3d-disc-shelf\custom-art\`.
- **Offline Delisted (`OUT OF PRINT`) Recognition**: Built-in offline catalog of classic delisted Steam titles plus one-click manual toggle, stamping a crimson-gold `OUT OF PRINT` seal on covers and spines.
- **Collection Statistics Dashboard**: Offline analytics for total cases, total playtime, backlog rate (`0H`), release year distribution chart, Top Played & Top Publishers, 100% Perfect Trophy Wall, and optional offline custom value estimate.
- **One-Click 2K / 4K HD Poster Export**: Offscreen Canvas renderer exports crisp `2560×1440 (2K)` and `3840×2160 (4K)` PNG collector wall posters with your current room lighting, shelf material, avatar, and stats.

---

## Dual-Mode Architecture (`v1.3.0+`)

Both modes share the exact same 3D rendering engine, physical sound FX, room materials/lighting, multi-format cases (`Blu-ray / DVD / CD`), edition skins (`Standard / SteelBook / Deluxe / Collector's`), and read-only local library sync:

| Feature | Standalone Mode (Default · Recommended) | Steam Integrated Mode (Optional) |
| :--- | :--- | :--- |
| **Window** | Dedicated Tauri desktop window (`1440×900`) | Embedded `SHELF` tab inside Steam client navbar |
| **Steam CEF Debug Port (`127.0.0.1:8080`)** | **Never enabled** | Enabled locally (`-cef-enable-debugging`) |
| **Steam Client UI Injection** | **None** | Minimal DOM tab + `<iframe>` overlay (opt-in) |
| **Game Launching** | Official `steam://rungameid/<appid>` URI | Official `steam://rungameid/<appid>` URI |
| **Steam Subscriber Agreement (SSA) Risk** | **Minimal** (read-only local files + URI launch) | **Potential SSA risk** (unofficial UI modification; requires explicit risk acknowledgment) |

---

## Security & Privacy Principles

- **100% Offline**: Zero outbound network calls, zero telemetry, zero API keys.
- **Strictly Read-Only on Steam Files**: Never modifies Steam binaries, game files, achievements, playtime, inventory, or account data. Never reads login cookies, `ssfn` files, or auth tokens.
- **Zero Game / Anti-Cheat Interference**: No DLL injection, no game process attachment, no memory reading/writing, no VAC/anti-cheat interference, no process hiding.
- **Strict Localhost Isolation**: Local HTTP server binds strictly to `127.0.0.1:15173` with strict `Origin` allowlisting and `steam://` protocol allowlisting.

---

## Installation, Mode Switching & Uninstallation

### Install & Run (Default Standalone Mode)
1. Download `steam-3d-disc-shelf-windows-x64.zip` from [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) and extract it;
2. Run `steam-3d-disc-shelf.exe` — the standalone 3D Disc Shelf window opens directly with zero modification to Steam;
3. Click the **⚙** icon in the top toolbar (or tray icon) anytime to open Settings.

### Optional: Enable / Disable Steam Integrated Mode
- **Enable**: Open Settings → select **Steam Integrated Mode** → read and confirm the risk notice → click **Launch Debug Steam**.
- **One-Click Restore**: Open Settings → click **🛡️ One-Click Unmount Injection, Restore Shortcut & Close CEF Port**. This immediately removes injected DOM, strips `-cef-enable-debugging` from Desktop/Start Menu Steam shortcuts, restarts Steam cleanly, and switches back to Standalone Mode.

### Complete Uninstallation
1. If you used Integrated Mode, click **🛡️ One-Click Unmount & Restore Steam** first (and disable Windows autostart if enabled);
2. Exit `steam-3d-disc-shelf.exe` from the system tray;
3. Delete the extracted folder and `%APPDATA%\steam-3d-disc-shelf\`.

### Build from Source

```bash
npm install
npm run build
cd src-tauri
cargo build --release
```

## License

[MIT](./LICENSE) © 2026 MaverickChou
