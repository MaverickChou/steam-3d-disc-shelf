import type { SteamGame } from '../types/steam';
import type {
  GameCaseOverride,
  RoomThemeState,
} from './customizationStore';
import { resolveCaseAppearance } from './customizationStore';
import { isPerfectGame, loadSteamProfile } from './steamDataService';
import type { Lang } from '../i18n';
import { getDisplayTitle } from '../i18n';

export type PosterResolution = '2k' | '4k';

const BG_PALETTES: Record<RoomThemeState['roomLight'], [string, string, string]> = {
  steam: ['#172130', '#10151f', '#0a0d14'],
  gallery: ['#261d14', '#16110c', '#0c0907'],
  daylight: ['#222c3a', '#161e29', '#0f141c'],
  cyber: ['#1c1130', '#100e24', '#080714'],
  cinema: ['#0e1118', '#080a0f', '#040508'],
};

const PLANK_PALETTES: Record<RoomThemeState['shelfMaterial'], [string, string]> = {
  walnut: ['#5a3922', '#2f1b0e'],
  cherry: ['#742d20', '#3a130d'],
  oak: ['#aa865a', '#644a2c'],
  gunmetal: ['#343f50', '#171c26'],
  acrylic: ['#3b82a6', '#16384d'],
};

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 2600);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * 离屏 Canvas 原生渲染 2K (2560×1440) / 4K (3840×2160) 个人收藏墙高清海报 PNG
 */
export async function exportCollectionPoster(params: {
  games: SteamGame[];
  roomTheme: RoomThemeState;
  caseOverrides: Record<number, GameCaseOverride>;
  lang: Lang;
  resolution: PosterResolution;
}): Promise<void> {
  const { games, roomTheme, caseOverrides, lang, resolution } = params;
  const W = resolution === '4k' ? 3840 : 2560;
  const H = resolution === '4k' ? 2160 : 1440;
  const S = W / 2560; // 基准缩放因子（2K = 1, 4K = 1.5）

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. 背景灯光渐变
  const [cTop, cMid, cBot] = BG_PALETTES[roomTheme.roomLight] ?? BG_PALETTES.steam;
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, cTop);
  bgGrad.addColorStop(0.55, cMid);
  bgGrad.addColorStop(1, cBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 顶部聚光灯晕
  const spot = ctx.createRadialGradient(W * 0.5, 0, 20 * S, W * 0.5, 0, W * 0.55);
  spot.addColorStop(0, 'rgba(26, 159, 255, 0.22)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H * 0.5);

  // 2. 顶部个人档案 & 收藏统计铭牌栏
  const profile = await loadSteamProfile();
  const avatarImg = await loadImageSafe(profile.avatarUrl);

  const totalHours = games.reduce((sum, g) => sum + g.playtimeHours, 0);
  const perfectCount = games.filter((g) => isPerfectGame(g)).length;
  const delistedCount = games.filter(
    (g) => resolveCaseAppearance(g, caseOverrides).isDelisted,
  ).length;

  const padX = Math.round(92 * S);
  const headerY = Math.round(64 * S);

  if (avatarImg) {
    ctx.save();
    drawRoundedRect(ctx, padX, headerY, Math.round(88 * S), Math.round(88 * S), Math.round(14 * S));
    ctx.clip();
    ctx.drawImage(avatarImg, padX, headerY, Math.round(88 * S), Math.round(88 * S));
    ctx.restore();
    ctx.strokeStyle = 'rgba(102, 192, 244, 0.7)';
    ctx.lineWidth = 3 * S;
    drawRoundedRect(ctx, padX, headerY, Math.round(88 * S), Math.round(88 * S), Math.round(14 * S));
    ctx.stroke();
  }

  const textX = padX + Math.round(112 * S);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(40 * S)}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  ctx.fillText(profile.personaName || 'Steam Collector', textX, headerY + Math.round(40 * S));

  ctx.fillStyle = '#7ccdff';
  ctx.font = `600 ${Math.round(22 * S)}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  ctx.fillText(
    `STEAM 3D DISC SHELF  ·  ${games.length} CASES  ·  ${Math.round(totalHours)}H PLAYED  ·  ${perfectCount} PERFECT  ·  ${delistedCount} OUT OF PRINT`,
    textX,
    headerY + Math.round(78 * S),
  );

  // 3. 精选最多 36 盒（3 层 × 12 盒，优先游玩时长 + 100% 全成就 + 最近游玩）
  const showcase = [...games]
    .sort((a, b) => {
      const scoreA = a.playtimeHours + (isPerfectGame(a) ? 60 : 0) + (a.isPinnedRecent ? 40 : 0);
      const scoreB = b.playtimeHours + (isPerfectGame(b) ? 60 : 0) + (b.isPinnedRecent ? 40 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 36);

  const loadedCovers = await Promise.all(
    showcase.map((g) => {
      const { customArt } = resolveCaseAppearance(g, caseOverrides);
      return loadImageSafe(customArt.front || g.assets.coverUrl || g.assets.headerUrl);
    }),
  );

  const rows = 3;
  const cols = 12;
  const gridTop = Math.round(205 * S);
  const rowStep = Math.round(392 * S);
  const availW = W - padX * 2;
  const gapX = Math.round(24 * S);
  const cardW = Math.floor((availW - gapX * (cols - 1)) / cols);
  const cardH = Math.round(cardW * 1.46);
  const [plankLight, plankDark] =
    PLANK_PALETTES[roomTheme.shelfMaterial] ?? PLANK_PALETTES.walnut;

  for (let r = 0; r < rows; r++) {
    const rowY = gridTop + r * rowStep;
    const plankY = rowY + cardH + Math.round(6 * S);

    // 绘制木质/金属层板
    const pGrad = ctx.createLinearGradient(0, plankY, 0, plankY + Math.round(28 * S));
    pGrad.addColorStop(0, plankLight);
    pGrad.addColorStop(1, plankDark);
    ctx.fillStyle = pGrad;
    drawRoundedRect(ctx, padX - Math.round(24 * S), plankY, availW + Math.round(48 * S), Math.round(28 * S), Math.round(6 * S));
    ctx.fill();

    // 层板底部投影
    const shadowGrad = ctx.createLinearGradient(0, plankY + Math.round(28 * S), 0, plankY + Math.round(62 * S));
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(padX - Math.round(20 * S), plankY + Math.round(28 * S), availW + Math.round(40 * S), Math.round(34 * S));

    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const game = showcase[idx];
      if (!game) continue;
      const x = padX + c * (cardW + gapX);
      const img = loadedCovers[idx];
      const { isDelisted, editionSkin } = resolveCaseAppearance(game, caseOverrides);

      // 实体盒阴影
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 18 * S;
      ctx.shadowOffsetY = 10 * S;
      ctx.fillStyle = '#0e131b';
      drawRoundedRect(ctx, x, rowY, cardW, cardH, Math.round(8 * S));
      ctx.fill();
      ctx.restore();

      // 蓝光/铁盒/典藏顶条
      const headerH = Math.round(22 * S);
      ctx.save();
      drawRoundedRect(ctx, x, rowY, cardW, cardH, Math.round(8 * S));
      ctx.clip();

      if (img) {
        ctx.drawImage(img, x, rowY + headerH, cardW, cardH - headerH);
      } else {
        ctx.fillStyle = game.dominantColor || '#1b2838';
        ctx.fillRect(x, rowY + headerH, cardW, cardH - headerH);
        ctx.fillStyle = '#e5eef7';
        ctx.font = `700 ${Math.round(14 * S)}px "Segoe UI", "Microsoft YaHei", sans-serif`;
        ctx.fillText(
          getDisplayTitle(game, lang).slice(0, 14),
          x + Math.round(8 * S),
          rowY + cardH * 0.55,
        );
      }

      ctx.fillStyle =
        editionSkin === 'deluxe'
          ? '#8a651b'
          : editionSkin === 'collector'
            ? '#3b1622'
            : editionSkin === 'steelbook'
              ? '#475569'
              : '#104e8b';
      ctx.fillRect(x, rowY, cardW, headerH);

      ctx.fillStyle = '#e2f2ff';
      ctx.font = `700 ${Math.round(10 * S)}px "Segoe UI", sans-serif`;
      ctx.fillText('STEAM', x + Math.round(8 * S), rowY + Math.round(15 * S));

      // 100% 全成就金标
      if (isPerfectGame(game)) {
        ctx.fillStyle = 'rgba(245, 197, 66, 0.92)';
        drawRoundedRect(ctx, x + cardW - Math.round(48 * S), rowY + headerH + Math.round(6 * S), Math.round(42 * S), Math.round(18 * S), Math.round(4 * S));
        ctx.fill();
        ctx.fillStyle = '#1b1404';
        ctx.font = `800 ${Math.round(10 * S)}px "Segoe UI", sans-serif`;
        ctx.fillText('100%', x + cardW - Math.round(41 * S), rowY + headerH + Math.round(19 * S));
      }

      // 绝版印章
      if (isDelisted) {
        ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
        drawRoundedRect(ctx, x + Math.round(6 * S), rowY + cardH - Math.round(26 * S), Math.round(78 * S), Math.round(19 * S), Math.round(4 * S));
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.font = `800 ${Math.round(9.5 * S)}px "Segoe UI", sans-serif`;
        ctx.fillText('OUT OF PRINT', x + Math.round(11 * S), rowY + cardH - Math.round(13 * S));
      }

      ctx.restore();
    }
  }

  // 4. 底部水印
  ctx.fillStyle = 'rgba(143, 152, 160, 0.55)';
  ctx.font = `600 ${Math.round(16 * S)}px "Segoe UI", sans-serif`;
  ctx.fillText(
    `Generated offline by Steam 3D Disc Shelf · ${resolution.toUpperCase()} (${W}×${H})`,
    padX,
    H - Math.round(32 * S),
  );

  // 5. 触发浏览器/WebView 下载
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `steam-3d-disc-shelf-poster-${resolution}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
