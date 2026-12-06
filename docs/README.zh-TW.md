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

將你的 Steam 數位遊戲庫化為一面**擬真 3D 實體藍光 / DVD / CD 收藏牆**，由純離線 Rust + Tauri 2 桌面伴侶驅動。

> **免責聲明**：本專案為獨立開源作品，**與 Valve Corporation / Steam 無任何官方關聯**。我們無法在所有未來政策變動下承諾絕對不會封鎖帳號。

## 雙模式架構對比（`v1.3.0`）

| 特性 | Standalone 獨立模式（預設 · 推薦） | Steam 整合模式（可選） |
| :--- | :--- | :--- |
| **顯示方式** | 獨立 Tauri 桌面視窗（不修改 Steam 介面） | 於 Steam 頂欄嵌入「收藏架」頁籤 |
| **CEF 除錯連接埠 (`127.0.0.1:8080`)** | **絕不開啟** | 僅本機回環開啟 `-cef-enable-debugging` |
| **Steam 用戶端注入** | **無任何注入** | 最小化 DOM 頁籤（需主動確認風險） |
| **SSA 協議風險** | **極低**（唯讀本機檔案 + 官方 URI） | **存在潛在協議風險**（可隨時一鍵還原） |

## 介面預覽

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 實體藍光盒正面 | 典藏封底資訊 | 開盒說明書與全像光碟 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

## 安裝、還原與移除

1. 前往 [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) 下載 `steam-3d-disc-shelf-windows-x64.zip` 並解壓縮，執行 `steam-3d-disc-shelf.exe` 預設以獨立視窗開啟；
2. 若曾啟用整合模式，可在設定面板點擊 **🛡️ 一鍵解除注入、還原捷徑並關閉除錯連接埠** 徹底恢復 Steam；
3. 移除時退出系統匣程式，刪除解壓目錄與 `%APPDATA%\steam-3d-disc-shelf\` 即可。

## License

[MIT](../LICENSE) © 2026 MaverickChou
