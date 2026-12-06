<p align="center">
  <img src="brand-logo.png" alt="SHELF Logo" width="110" style="border-radius: 22px;" />
</p>

<h1 align="center">S H E L F</h1>

<p align="center">
  <strong>STEAM 3D DISC SHELF</strong><br/>
  <em>Your digital games. Your physical collection.</em>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <strong>日本語</strong> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Steam のデジタルライブラリを**リアルな 3D 物理 Blu-ray / DVD / CD パッケージ棚**として再現する、完全オフラインの Rust + Tauri 2 デスクトップアプリです。

> **免責事項**：本プロジェクトは非公式のオープンソース作品であり、**Valve Corporation / Steam とは一切関係ありません**。アカウント制限が絶対に発生しないことは保証できません。

## `v1.4.0` の新機能

- **新ブランド「SHELF」ロゴ**：独立アイコン＆ワードマークへ刷新。
- **3D プレビューのマウスホイール拡大縮小**：`0.65x – 1.9x` のスムーズなズームに対応。
- **カスタム表面 / 背表紙 / 裏面アート**：ローカル画像を `%APPDATA%\steam-3d-disc-shelf\custom-art\` にオフライン保存。
- **絶版（Delisted）ゲーム識別＆スタンプ**：オフライン名簿＋手動切替で `絶版 / OUT OF PRINT` スタンプを表示。
- **コレクション統計ダッシュボード＆ 2K/4K ポスター PNG 出力**：総プレイ時間・積みゲー率・発売年グラフ・実績100%トロフィーウォール・任意単価試算・高画質ポスター書き出しに対応。

## デュアルモード構成（`v1.3.0+`）

| 項目 | スタンドアロンモード（標準・推奨） | Steam 統合モード（任意） |
| :--- | :--- | :--- |
| **表示方式** | 独立 Tauri ウィンドウ（Steam UI 無変更） | Steam 上部バーに「シェルフ」タブを埋め込み |
| **CEF デバッグポート (`127.0.0.1:8080`)** | **使用しない** | ローカルのみ `-cef-enable-debugging` 有効化 |
| **Steam 利用規約（SSA）リスク** | **極めて低い**（読取専用 + 公式 URI 起動） | **潜在的な規約リスクあり**（同意必須・ワンクリック復元可） |

## プレビュー

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D パッケージ表面 | パッケージ裏面 | 開封・マニュアル＆ディスク |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

## インストール・復元・アンインストール

1. [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) から `steam-3d-disc-shelf-windows-x64.zip` を展開し、`steam-3d-disc-shelf.exe` を実行すると標準のスタンドアロンモードで起動します。
2. 統合モードを解除するには、設定画面の **「🛡️ ワンクリック注入解除・ショートカット復元・ポート閉鎖」** を押してください。
3. アンインストール時はトレイから終了し、展開フォルダと `%APPDATA%\steam-3d-disc-shelf\` を削除します。

## License

[MIT](../LICENSE) © 2026 MaverickChou
