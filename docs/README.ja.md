<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <strong>日本語</strong> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

# Steam 3D Disc Shelf

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Steam のデジタルライブラリを**リアルな 3D 物理 Blu-ray パッケージ棚**として再現し、Rust + Tauri 2 製ネイティブコンパニオンによって Steam クライアント上部ナビゲーションバーへシームレスに統合します。

## プレビュー

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D パッケージ表面 | パッケージ裏面 | 開封・マニュアル＆ディスク |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## 主な機能

- **Steam クライアントへ自然に統合**：Steam CEF デバッグポート経由で上部ナビゲーションバーへ「シェルフ」タブをネイティブスタイルで追加。
- **完全オフライン・API キー不要**：ローカルの Steam 設定・カスタムコレクション・プレイ時間・オフライン実績・ローカルカバーキャッシュを直接読み込みます。外部ネットワーク通信は一切行いません。
- **3D Blu-ray ケース物理インタラクション**：「背表紙表示 / パッケージ表示」「全ゲームウォール / コレクション別」切替に対応。ケースを開いてホログラムディスクをクリックすると `steam://rungameid/<appid>` で直接起動できます。
- **デスク上ハードウェア＆ 3D プロフィールプレート**：Steam Machine / Steam Deck（Big Picture モード）、Steam Frame（SteamVR）、3 段コントローラースタンド（Steam コントローラー設定）をワンクリック起動。
- **5 言語オフライン自動検出（`v1.1.0`）**：3D シェルフ画面、Steam 上部タブ、`.exe` 設定ウィンドウすべてで **日本語 / English / 简体中文 / 繁體中文 / 한국어** に対応。

---

## クイックスタート

1. [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) から `steam-3d-disc-shelf-windows-x64.zip` をダウンロードして解凍します。
2. `steam-3d-disc-shelf.exe` を起動し、**「3D シェルフ付きで Steam を起動 / 再起動」** をクリックします。
3. Steam 上部ナビゲーションバーに追加された **「シェルフ」** タブを開いてお楽しみください。

## License

[MIT](../LICENSE) © 2026 MaverickChou
