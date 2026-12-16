# Shelf Sync

**Shelf Sync** 是一款面向 VRChat Steam 收藏室的**本地游戏库扫描、SSTP1 (BC1/DXT1) 纹理打包与 GitHub Pages 发布工具**（纯 Rust + Tauri 2 构建，单文件 `Shelf Sync.exe`，无需安装 Python / Blender，无需命令行，无需手动编辑 JSON）。

---

## 使用流程

```text
打开 Shelf Sync.exe
       ↓
自动识别本机 Steam 目录与已登录用户
       ↓
选择 Steam 账号与导出规模 → 生成 SSTP1 数据包
       ↓
授权发布至自己的 GitHub Pages 静态仓库（无中心服务器）
       ↓
一键复制专属链接 → 进入 VRChat 展柜控制台粘贴
```

---

## 重要说明与边界（发布前必读）

| 项目 | 准确说明 |
| :--- | :--- |
| **本地扫描覆盖率** | 本工具读取本机 Steam `appcache/librarycache` 缓存，仅包含本地已缓存封面与透明 Logo 的游戏；**未安装或从未在本地客户端加载过封面的游戏可能不会被包含**。 |
| **打包耗时** | 实际生成速度取决于本机 CPU 性能与导出的游戏数量（136 款通常数秒，1,268 款可能需要十余秒至数十秒）。 |
| **账号要求** | **无需登录 Steam 账号，也无需申请 Steam API Key**；但若使用 GitHub Pages 托管，**仍需要您自己的 GitHub 账号**。 |
| **隐私提示（重要）** | **Steam 个人资料设为私密 ≠ 导出的收藏数据私密。** 通过 GitHub Pages 发布的 `shelf_pack_bc1.sstp.txt` 文件托管在公开的 `*.github.io` 域名下，内含您导出的游戏列表、封面图集及您填写的昵称/SteamID，任何知道该链接的人均可访问。请确认后再发布。 |
| **GitHub Pages 生效时间** | 推送后 GitHub Pages 静态部署通常需要**数分钟**生效，请稍候片刻再在 VRChat 内加载。 |
| **VRChat 存档机制** | VRChat 端通过官方 Persistence 机制**持久保存**房主输入的链接（具体持久性以 VRChat 平台规则为准，不承诺绝对永久）。 |

---

## 本地构建方式

```bash
cd shelf-sync
cargo build --release
```

编译产物：`shelf-sync/target/release/Shelf Sync.exe`。
