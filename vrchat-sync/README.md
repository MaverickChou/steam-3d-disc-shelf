# VRChat Steam Shelf — 个人游戏库同步指南

任何玩家都可以 **Fork / Clone** 本仓库，生成属于自己的 `shelf_pack_bc1.sstp.txt`，托管在自己的 **GitHub Pages**（VRChat 官方白名单域名，无需开启 Untrusted URLs），然后在 VRChat 收藏室控制台输入一次即可永久云存档！

---

## 方式一：本机一键生成（推荐 · 0 API Key · 支持私密 Steam 资料）

> **说明**：Steam 近期已将未登录状态下的网页 `/games/` 列表改为强制登录，因此**最安全、零 API Key 且支持私密资料**的方式是在自己电脑上直接运行 3 秒脚本读取本地 Steam 缓存！

1. 安装 Python 依赖（仅需一次）：
   ```bash
   pip install pillow numpy
   ```
2. 编辑 [`vrchat_config.json`](./vrchat_config.json)，填入你的 `steamId`、`steamName`、`steamLevel`。
3. 运行生成脚本：
   ```bash
   python vrchat-sync/generate_sstp.py
   ```
   约 2~3 秒后自动生成 `vrchat/shelf_pack_bc1.sstp.txt`（仅 ~3 MiB 单文件，内含全部侧脊、正面封面与 85" 电视档案 JSON）。
4. 将 `vrchat/shelf_pack_bc1.sstp.txt` 推送到你 Fork 仓库的 `gh-pages` 分支，并在 GitHub 仓库 **Settings → Pages** 中启用 `gh-pages`。
5. 进入 VRChat 收藏室，在控制台输入你的专属链接：
   ```text
   https://<你的GitHub用户名>.github.io/steam-3d-disc-shelf/vrchat/shelf_pack_bc1.sstp.txt
   ```
   点击 **LOAD & SAVE TO CLOUD**，下次自己开房进来自动加载，无需再输入！

---

## 方式二：GitHub Actions 云端自动同步（每周定时更新）

1. **Fork** 本仓库到你的 GitHub 账号。
2. 在你仓库的 **Settings → Secrets and variables → Actions** 中添加：
   - `STEAM_ID`：你的 17 位 SteamID64
   - `STEAM_API_KEY`：你在 `https://steamcommunity.com/dev/apikey` 申请的个人 Key（仅存在你自己的加密 Secrets 中，不传给任何第三方）。
3. 进入仓库 **Actions → Sync Steam Shelf to VRChat (gh-pages) → Run workflow**，约 1 分钟后自动发布到你的 `gh-pages`！
