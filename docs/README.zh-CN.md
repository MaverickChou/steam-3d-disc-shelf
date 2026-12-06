<p align="center">
  <a href="../README.md">English</a> ·
  <strong>简体中文</strong> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

# Steam 3D 实体光盘收藏室 (Steam 3D Disc Shelf)

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

把你的 Steam 数字游戏库变成一面**拟真 3D 实体蓝光光盘收藏墙**，并通过原生 Rust + Tauri 2 伴侣程序无缝嵌入 Steam 客户端顶部导航栏（「商店 · 库 · 社区 · **收藏架**」）。

## 界面预览

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 实体蓝光盒正面 | 典藏封底信息 | 开盒说明书与全息光盘 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## 核心特性

- **无缝融入 Steam 客户端**：通过 Steam CEF 调试端口原生克隆顶栏节点，与「商店 / 库 / 社区」字体、字重、基线和选中蓝线完全一致。
- **100% 纯离线本地全量同步（零 API Key）**：直接解析本机 Steam 的 `cloud-storage-namespace-1.json`、`localconfig.vdf`、`appinfo.vdf`、`appmanifest_*.acf` 以及二进制成就文件 `UserGameStats_*.bin`，本地 `librarycache` 封面零拷贝直出。
- **拟真 3D 实体蓝光光盘盒交互**：支持「书脊陈列 / 封面墙」与「全部游戏墙 / 按分类展示」切换；四阶段物理状态机（入柜 → 抽出预览 → 360° 飞出检视 → 开盒展示说明书与全息光盘），点击光盘直接调起 `steam://rungameid/<appid>` 启动游戏。
- **胡桃木桌面硬件陈列 & 3D 个人铭牌**：左侧 Steam Machine（大屏模式）+ Steam Frame & 双 VR 手柄（SteamVR）；正中 10 槽位底座带 3D 金属个人铭牌；右侧 Steam Deck（大屏模式）+ 三层手柄架（Steam Controller / Xbox 精英 2 / DualSense Edge → 手柄设置）。
- **5 语离线自动检测（`v1.1.0`）**：3D 收藏室、Steam 顶栏按钮、`.exe` 伴侣设置窗口全链路支持 **简体中文 / 繁體中文 / English / 日本語 / 한국어**，零联网请求。

---

## 快速开始

### 方式一：直接运行预编译版（推荐）
1. 前往 [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) 下载 `steam-3d-disc-shelf-windows-x64.zip` 并解压；
2. 双击运行 `steam-3d-disc-shelf.exe`，在设置面板中点击 **「启动 / 重启带 3D 收藏架的 Steam」** 或 **「为桌面 Steam 快捷方式补调试参数」**；
3. 打开 Steam，点击顶部导航栏新增的 **「收藏架」** 即可体验。

### 方式二：本地源码编译

```bash
npm install
npm run build
cd src-tauri
cargo build --release
```

## License

[MIT](../LICENSE) © 2026 MaverickChou
