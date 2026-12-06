<p align="center">
  <img src="brand-logo.png" alt="SHELF Logo" width="110" style="border-radius: 22px;" />
</p>

<h1 align="center">S H E L F</h1>

<p align="center">
  <strong>STEAM 3D 實體光碟收藏室 (STEAM 3D DISC SHELF)</strong><br/>
  <em>Your digital games. Your physical collection.</em>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

將你的 Steam 數位遊戲庫化為一面**擬真 3D 實體藍光 / DVD / CD 收藏牆**，由純離線 Rust + Tauri 2 桌面伴侶驅動。

> **免責聲明**：本專案為獨立開源作品，**與 Valve Corporation / Steam 無任何官方關聯**。我們無法在所有未來政策變動下承諾絕對不會封鎖帳號。

## `v1.4.0` 更新亮點

- **全新 SHELF 獨立品牌視覺**：升級專屬圖示與字標排版。
- **3D 檢視頁滑鼠滾輪縮放**：支援 `0.65x – 1.9x` 平滑縮放。
- **自訂封面 / 書背 / 背面貼圖**：本機持久化儲存至 `%APPDATA%\steam-3d-disc-shelf\custom-art\`。
- **絕版（Delisted）遊戲辨識與印章**：內建離線經典絕版名單並支援手動標記 `絕版 / OUT OF PRINT` 印章。
- **遊戲收藏統計展板 & 一鍵匯出 2K/4K 高畫質海報 PNG**：純離線分析遊玩時數、吃灰率、年份分佈、全成就獎盃牆與可選自訂估值，並支援 2K/4K 海報無損輸出。

## 雙模式架構對比（`v1.3.0+`）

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
