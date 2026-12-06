<p align="center">
  <img src="brand-logo.png" alt="SHELF Logo" width="110" style="border-radius: 22px;" />
</p>

<h1 align="center">S H E L F</h1>

<p align="center">
  <strong>STEAM 3D 实体光盘收藏室 (STEAM 3D DISC SHELF)</strong><br/>
  <em>Your digital games. Your physical collection.</em>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <strong>简体中文</strong> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a>
</p>

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

把你的 Steam 数字游戏库变成一面**拟真 3D 实体蓝光 / DVD / CD 收藏墙**，由纯离线 Rust + Tauri 2 桌面伴侣驱动。

> **免责声明**：本项目为独立开源社区作品，**与 Valve Corporation / Steam 无任何官方关联**。我们遵循最小权限与纯离线安全原则，但无法在所有未来政策变化下承诺绝对不会封号。

## 界面预览

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 实体蓝光盒正面 | 典藏封底信息 | 开盒说明书与全息光盘 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## `v1.4.0` 更新亮点

- **全新 SHELF 独立品牌视觉**：升级独立图标与完整字标排版（*Your digital games. Your physical collection.*）。
- **3D 检视页鼠标滚轮缩放**：支持 `0.65x – 1.9x` 平滑缩放，点击「回正」一键还原。
- **自定义封面 / 侧脊 / 背面贴图**：在 3D 检视页直接上传本地图片替换单款游戏封面/侧脊/背面，纯离线持久化至 `%APPDATA%\steam-3d-disc-shelf\custom-art\`。
- **绝版（Delisted）游戏识别与印章**：内置离线经典绝版 Steam 名单并支持手动标记，自动在封面与书脊加盖绯红烫金 `绝版 / OUT OF PRINT` 印章。
- **游戏收藏统计展板**：纯离线展示总收藏数、总时长、吃灰率（0H）、发行年份柱状图、时长/发行商排行、100% 全成就奖杯墙与可选自定义均价估值。
- **一键导出 2K / 4K 高清海报 PNG**：离屏 Canvas 原生渲染 `2560×1440 (2K)` 与 `3840×2160 (4K)` 个人收藏墙高清海报。

---

## 双模式架构对比（`v1.3.0+`）

两种模式共享同一套 3D 渲染核心、物理音效、5 书架材质 × 5 房间灯光、多盒型（蓝光 / DVD / CD）与版本皮肤（标准 / 铁盒 / 豪华 / 典藏）：

| 特性 | Standalone 独立模式（默认 · 推荐） | Steam 集成模式（可选） |
| :--- | :--- | :--- |
| **展示方式** | 独立 Tauri 桌面窗口（不修改 Steam 界面） | 在 Steam 客户端顶栏嵌入「收藏架」标签 |
| **CEF 调试端口 (`127.0.0.1:8080`)** | **绝不开启** | 仅本机回环开启 `-cef-enable-debugging` |
| **Steam 客户端注入** | **无任何注入** | 最小化 DOM 标签 + `<iframe>`（需手动确认风险） |
| **游戏启动方式** | 官方 `steam://rungameid/<appid>` 协议 | 官方 `steam://rungameid/<appid>` 协议 |
| **Steam 订户协议（SSA）风险** | **极低**（纯只读本地文件 + 官方 URI） | **存在潜在协议风险**（非官方界面修改，随时可一键还原） |

---

## 安全与隐私原则

- **100% 纯离线**：零外部联网请求、零遥测上报、无需 API Key。
- **对 Steam 目录严格只读**：不修改任何 Steam 核心文件、游戏文件、成就、时长、库存或交易数据，不读取登录 Cookie、`ssfn` 或认证 Token。
- **零游戏进程与反作弊干扰**：不注入 DLL、不读取游戏内存、不干预 VAC 或任何反作弊系统、不隐藏或伪装进程。
- **本机严格隔离**：本地服务仅监听 `127.0.0.1:15173`，强制 `Origin` 白名单与 `steam://` 协议白名单。

---

## 安装、切换模式与彻底卸载恢复

### 安装运行（默认独立模式）
1. 前往 [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) 下载 `steam-3d-disc-shelf-windows-x64.zip` 并解压；
2. 双击 `steam-3d-disc-shelf.exe`，直接弹出独立的 3D 收藏室窗口，不触碰 Steam 客户端；
3. 点击顶部工具栏 **⚙** 按钮或托盘图标即可随时打开设置面板。

### 可选：启用与一键解除 Steam 集成模式
- **启用**：打开设置面板 → 点击 **Steam 集成模式** → 阅读并勾选确认风险提示 → 点击启动调试模式 Steam。
- **一键恢复**：打开设置面板 → 点击 **🛡️ 一键解除注入、还原快捷方式并关闭调试端口**，将立即卸载 Steam DOM 注入、清理快捷方式中的 `-cef-enable-debugging` 并以纯净模式重启 Steam，切回独立模式。

### 彻底卸载
1. 如曾启用集成模式，先点击 **🛡️ 一键解除注入并恢复 Steam**（并关闭开机自启）；
2. 从系统托盘退出程序；
3. 删除解压目录与 `%APPDATA%\steam-3d-disc-shelf\` 即可彻底清除。

## License

[MIT](../LICENSE) © 2026 MaverickChou
