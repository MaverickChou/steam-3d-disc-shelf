# Steam 3D Disc Shelf (Steam 3D 实体光盘收藏室)

把你的 Steam 数字游戏库变成一面**拟真 3D 实体蓝光光盘收藏墙**，并通过原生 Rust + Tauri 2 伴侣程序无缝嵌入 Steam 客户端顶部导航栏（「商店 · 库 · 社区 · **收藏架**」）。

Turn your Steam digital library into a tactile **3D physical Blu-ray disc collection wall**, natively integrated into the Steam desktop client top navigation bar via a lightweight Rust + Tauri 2 companion app.

## 界面预览 / Preview

![Steam 3D Disc Shelf Overview](docs/screenshots/shelf-overview.jpg)

| 3D 实体蓝光盒正面 / Front Case | 典藏封底信息 / Back Cover | 开盒说明书与全息光盘 / Opened Disc |
| :---: | :---: | :---: |
| ![3D Case Front](docs/screenshots/case-front-3d.jpg) | ![3D Case Back](docs/screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](docs/screenshots/case-opened-disc.jpg) |

---

## 核心特性 / Features

- **无缝融入 Steam 客户端**：通过 Steam CEF 调试端口将「收藏架」原生克隆注入顶部导航栏，与「商店 / 库 / 社区」字体、基线、蓝线完全一致。
- **零 API Key 本地全量同步**：直接解析本机 Steam 的 `cloud-storage-namespace-1.json`、`localconfig.vdf`、`appinfo.vdf`、`appmanifest_*.acf` 以及离线二进制成就文件 `UserGameStats_*.bin`，自动读取全部自定义分类、游玩时长、最近游玩与全成就进度；本地 `librarycache` 封面零拷贝直出。
- **拟真 3D 实体蓝光光盘盒交互**：
  - 支持「书脊陈列 / 封面墙」与「全部游戏墙 / 按分类展示」双视图切换；
  - 四阶段物理状态机（入柜 → 抽出预览 → 360° 飞出检视 → 开盒展示说明书与激光全息光盘），点击光盘直接旋转加速并调起 `steam://rungameid/<appid>` 启动游戏。
- **胡桃木桌面硬件陈列 & 3D 个人铭牌**：
  - 左侧 **Steam Machine**（点击进大屏模式）+ **Steam Frame & 双 VR 手柄**（点击进 SteamVR）；
  - 正中 10 槽位「最近在玩」立式底座，右下角镶嵌 3D 金属个人铭牌（自动读取你的真实 Steam 头像、ID 与等级徽章）；
  - 右侧 **Steam Deck**（大屏模式）+ 三层立式手柄架（**Steam Controller / Xbox 精英 2 / DualSense Edge**，点击直达 Steam 手柄设置）。
- **单文件 Windows 原生伴侣程序**：纯 Rust 后端（系统托盘、开机自启、一键为桌面 Steam 快捷方式注入 `-cef-enable-debugging`），无需安装 Node.js。

---

## 快速开始 / Quick Start

### 方式一：直接运行预编译版（推荐）
1. 前往 [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) 下载 `steam-3d-disc-shelf-windows-x64.zip` 并解压；
2. 双击运行 `steam-3d-disc-shelf.exe`，在设置面板中点击 **「一键配置 Steam 快捷方式并重启」**；
3. 打开 Steam，点击顶部导航栏新增的 **「收藏架」** 即可体验。

### 方式二：本地源码开发 / Build from Source

```bash
# 1. 安装前端依赖
npm install

# 2. （可选）同步本机 Steam 库供浏览器开发预览
npm run sync:steam
npm run dev

# 3. 构建前端产物
npm run build

# 4. 编译 Tauri 2 Rust 伴侣程序（需 Rust 工具链）
cd src-tauri
cargo build --release
```

---

## 隐私与安全 / Privacy & Security

- 所有 Steam 库解析、成就统计、头像读取均在**本机离线完成**，不上传任何用户数据；
- `.gitignore` 已严格排除 `src/data/mySteamLibrary.json` 及本地缓存文件，仓库中仅包含 3 款 Valve 经典游戏的公开演示数据 `src/data/demoLibrary.json`。

## License

[MIT](./LICENSE) © 2026 MaverickChou
