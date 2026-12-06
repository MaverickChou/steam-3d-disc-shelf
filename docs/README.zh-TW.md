<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

# Steam 3D 實體光碟收藏室 (Steam 3D Disc Shelf)

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

將你的 Steam 數位遊戲庫化為一面**擬真 3D 實體藍光光碟收藏牆**，並透過原生 Rust + Tauri 2 桌面伴侶無縫嵌入 Steam 用戶端頂部導覽列（「商店 · 收藏庫 · 社群 · **收藏架**」）。

## 介面預覽

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 實體藍光盒正面 | 典藏封底資訊 | 開盒說明書與全像光碟 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## 核心特色

- **無縫融入 Steam 用戶端**：透過 Steam CEF 除錯連接埠原生複製導覽列節點，與原生頁籤字型、基線與底線完全一致。
- **100% 純離線本機全量同步（免 API Key）**：直接讀取本機 Steam 自訂分類、遊玩時數、離線成就進度與本機封面快取，不向外部伺服器傳送任何資料。
- **擬真 3D 藍光光碟盒互動**：支援「書背陳列 / 封面牆」與「全部遊戲牆 / 依分類顯示」切換；完整四階段物理狀態機，點擊光碟即可呼叫 `steam://rungameid/<appid>` 啟動遊戲。
- **胡桃木桌面硬體擺飾 & 3D 個人銘牌**：左側 Steam Machine（大螢幕模式）+ Steam Frame & 雙 VR 控制器（SteamVR）；中央 10 槽位底座內嵌 3D 金屬個人銘牌；右側 Steam Deck + 三層控制器展示架（一鍵開啟 Steam 控制器設定）。
- **5 語離線自動偵測（`v1.1.0`）**：3D 收藏室、Steam 頂欄按鈕與 `.exe` 設定視窗全面支援 **繁體中文 / 简体中文 / English / 日本語 / 한국어**。

---

## 快速開始

1. 前往 [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) 下載 `steam-3d-disc-shelf-windows-x64.zip` 並解壓縮；
2. 執行 `steam-3d-disc-shelf.exe`，點擊 **「啟動 / 重啟附帶 3D 收藏架的 Steam」**；
3. 在 Steam 頂部導覽列點擊 **「收藏架」** 即可開始使用。

## License

[MIT](../LICENSE) © 2026 MaverickChou
