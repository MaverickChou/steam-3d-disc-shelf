import type {
  QuickFilterTag,
  ShelfMaterial,
  ShelfSection,
  SteamDataProvider,
  SteamGame,
} from '../types/steam';
import demoLibraryRaw from '../data/demoLibrary.json';

const localLibraryModules = import.meta.glob('../data/mySteamLibrary.json', {
  eager: true,
}) as Record<string, { default?: SyncedLibraryPayload } | SyncedLibraryPayload>;

function resolveEmbeddedLibrary(): SyncedLibraryPayload {
  const localMod = Object.values(localLibraryModules)[0];
  if (localMod) {
    const payload =
      'default' in localMod && localMod.default ? localMod.default : localMod;
    if (Array.isArray((payload as SyncedLibraryPayload).games)) {
      return payload as SyncedLibraryPayload;
    }
  }
  return demoLibraryRaw as unknown as SyncedLibraryPayload;
}

interface SyncedCollectionMeta {
  id: string;
  name: string;
  isFavorite?: boolean;
  appids: number[];
}

export interface SteamUserProfile {
  personaName: string;
  steamId64: string;
  accountUid: string;
  level: number | null;
  avatarUrl: string;
  avatarFallbackUrl?: string;
}

interface SyncedLibraryPayload {
  syncedAt: string;
  steamRoot: string;
  accountUid: string;
  totalGames: number;
  totalCollections: number;
  collections: SyncedCollectionMeta[];
  games: SteamGame[];
  profile?: Partial<SteamUserProfile>;
}

const SYNCED_LIBRARY = resolveEmbeddedLibrary();

const STEAM_CDN_BASE =
  'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps';

/**
 * 构建 Steam 官方 CDN 资源链接（供外部扩展调用）
 */
export function buildSteamAssets(appid: number) {
  return {
    coverUrl: `${STEAM_CDN_BASE}/${appid}/library_600x900.jpg`,
    logoUrl: `${STEAM_CDN_BASE}/${appid}/logo.png`,
    headerUrl: `${STEAM_CDN_BASE}/${appid}/header.jpg`,
    screenshots: [
      `${STEAM_CDN_BASE}/${appid}/header.jpg`,
      `${STEAM_CDN_BASE}/${appid}/library_hero.jpg`,
    ],
  };
}

/**
 * 获取本地真实 Steam 自定义分类列表（供工具栏下拉筛选使用）
 */
export function getAvailableCollections(): Array<{
  id: string;
  name: string;
  count: number;
  isFavorite?: boolean;
}> {
  return activeCollectionsMeta.map((c) => ({
    id: c.id,
    name: c.name,
    count: c.appids.length,
    isFavorite: c.isFavorite,
  }));
}

let cachedSteamProfile: SteamUserProfile | null = null;

/**
 * 加载当前登录 Steam 账号的昵称、头像与等级（用于中置底座右下角立体铭牌）
 */
export async function loadSteamProfile(): Promise<SteamUserProfile> {
  if (cachedSteamProfile) {
    return cachedSteamProfile;
  }
  const fallbackUid = activeAccountUid || SYNCED_LIBRARY.accountUid || '';
  const fallbackId64 = fallbackUid
    ? String(BigInt('76561197960265728') + BigInt(fallbackUid))
    : '';
  const fallback: SteamUserProfile = {
    personaName: SYNCED_LIBRARY.profile?.personaName || 'Steam Collector',
    steamId64: SYNCED_LIBRARY.profile?.steamId64 || fallbackId64,
    accountUid: fallbackUid,
    level: SYNCED_LIBRARY.profile?.level ?? null,
    avatarUrl: '/__steam_avatar__',
    avatarFallbackUrl: SYNCED_LIBRARY.profile?.avatarFallbackUrl,
  };

  try {
    const res = await fetch('/__steam_profile__.json', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<SteamUserProfile>;
      cachedSteamProfile = {
        personaName: data.personaName || fallback.personaName,
        steamId64: data.steamId64 || fallback.steamId64,
        accountUid: data.accountUid || fallback.accountUid,
        level: typeof data.level === 'number' ? data.level : fallback.level,
        avatarUrl: data.avatarUrl || '/__steam_avatar__',
        avatarFallbackUrl: data.avatarFallbackUrl || fallback.avatarFallbackUrl,
      };
      return cachedSteamProfile;
    }
  } catch {
    // 非伴侣环境回退
  }
  cachedSteamProfile = fallback;
  return fallback;
}

/**
 * 通用 Steam 客户端协议调用（大屏模式 / SteamVR / 手柄设置 / 启动游戏）
 * 优先走本地 Rust 伴侣后端 /__steam_open__（绕过 Steam CEF iframe 对大屏/设置协议的拦截），
 * 若不在伴侣服务环境下则回退到隐藏 iframe 触发。
 */
export function triggerSteamProtocol(protocolUrl: string): boolean {
  const fallbackIframe = () => {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = protocolUrl;
      document.body.appendChild(iframe);
      window.setTimeout(() => {
        iframe.remove();
      }, 1500);
    } catch {
      // ignore
    }
  };

  try {
    void fetch(`/__steam_open__?url=${encodeURIComponent(protocolUrl)}`, {
      method: 'POST',
    })
      .then((res) => {
        if (!res.ok) {
          fallbackIframe();
        }
      })
      .catch(() => {
        fallbackIframe();
      });
    return true;
  } catch {
    fallbackIframe();
    return false;
  }
}

/**
 * 判断游戏是否为 100% 全成就
 */
export function isPerfectGame(game: SteamGame): boolean {
  return (
    game.achievementsTotal > 0 &&
    game.achievementsUnlocked >= game.achievementsTotal
  );
}

/**
 * 判断游戏是否匹配快捷筛选标签
 */
export function matchesQuickFilter(
  game: SteamGame,
  filter: QuickFilterTag,
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'recent':
      return (
        game.isPinnedRecent ||
        (game.lastPlayed !== null && game.lastPlayed >= '2026-06-01')
      );
    case 'perfect':
      return isPerfectGame(game);
    case 'hardcore':
      return game.playtimeHours >= 100;
    case 'unplayed':
      return game.playtimeHours === 0;
  }
}

/**
 * 判断游戏是否命中搜索关键字（支持中文名、英文名、发行商、分类名、AppID）
 */
export function matchesSearchQuery(game: SteamGame, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return false;
  return (
    game.title.toLowerCase().includes(q) ||
    game.englishTitle.toLowerCase().includes(q) ||
    game.publisher.toLowerCase().includes(q) ||
    game.collections.some((c) => c.toLowerCase().includes(q)) ||
    String(game.appid).includes(q)
  );
}

const SHELF_MATERIALS: ShelfMaterial[] = ['walnut', 'gunmetal', 'obsidian'];

function pickCollectionIcon(name: string, isFavorite?: boolean): string {
  if (isFavorite || name.includes('收藏')) return '⭐';
  if (/魂|宫崎|黑暗|只狼|仁王/.test(name)) return '🔥';
  if (/幻想|仙剑|如龙|传说|JRPG/i.test(name)) return '✦';
  if (/枪|使命|cs|彩虹|战|潜行|狙击|cqb|pfs|fps|halo|arma/i.test(name)) return '🎯';
  if (/车|驾驶|f1|ride|极品/i.test(name)) return '🏎';
  if (/生化|逃生|恐怖|瘟疫/.test(name)) return '☣';
  if (/国产/.test(name)) return '🐉';
  if (/星战|赛博|vr|deus/i.test(name)) return '⚡';
  return '💿';
}

/**
 * 根据本地真实 Steam 自定义分类（Collections）动态构建多层 3D 展示柜
 * 顺序：收藏夹 -> 其余自定义分类 -> 未分类游戏 -> A–Z 完整字母索引
 */
export function buildShelfSections(games: SteamGame[]): ShelfSection[] {
  const sections: ShelfSection[] = [];
  const gameByAppId = new Map<number, SteamGame>();
  for (const g of games) {
    gameByAppId.set(g.appid, g);
  }

  const categorizedAppIds = new Set<number>();
  const syncedCollections = activeCollectionsMeta;

  syncedCollections.forEach((col, index) => {
    const matched: SteamGame[] = [];
    for (const appid of col.appids) {
      const g = gameByAppId.get(appid);
      if (g) {
        matched.push(g);
        categorizedAppIds.add(appid);
      }
    }
    if (matched.length === 0) return;

    sections.push({
      id: `col-${col.id}`,
      title: col.name,
      subtitle: col.isFavorite
        ? 'Steam 客户端置顶收藏夹'
        : `Steam 自定义分类 · 共 ${matched.length} 款实体光盘`,
      icon: pickCollectionIcon(col.name, col.isFavorite),
      material: SHELF_MATERIALS[index % SHELF_MATERIALS.length],
      games: matched,
    });
  });

  // 未分类游戏层架
  const uncategorized = games.filter((g) => !categorizedAppIds.has(g.appid));
  if (uncategorized.length > 0) {
    sections.push({
      id: 'uncategorized',
      title: '未分类游戏 · UNCATEGORIZED',
      subtitle: '尚未归入自定义收藏夹的 Steam 库藏游戏',
      icon: '📦',
      material: 'gunmetal',
      games: uncategorized,
    });
  }

  // A-Z 全库字母索引层架
  const sortedAZ = [...games].sort((a, b) =>
    a.englishTitle.localeCompare(b.englishTitle, 'en'),
  );
  if (sortedAZ.length > 0) {
    sections.push({
      id: 'az-index',
      title: 'A–Z 完整字母索引 · FULL ARCHIVE',
      subtitle: `UID ${activeAccountUid} · 全部 ${sortedAZ.length} 款 Steam 收藏档案`,
      icon: '📚',
      material: 'obsidian',
      games: sortedAZ,
    });
  }

  return sections;
}

/**
 * 独立的数据读取服务层：
 * 默认加载由 scripts/sync-steam-library.mjs 生成的真实本地 Steam 游戏库（mySteamLibrary.json），
 * 在本地守护进程模式下优先尝试拉取最新 /__steam_library__.json 实现免重打包实时刷新。
 */
let activeCollectionsMeta: SyncedCollectionMeta[] =
  SYNCED_LIBRARY.collections || [];
let activeAccountUid: string = SYNCED_LIBRARY.accountUid || '';

class SteamDataServiceImpl implements SteamDataProvider {
  private cachedLibrary: SteamGame[] | null = null;

  async loadLibrary(): Promise<SteamGame[]> {
    if (this.cachedLibrary) {
      return this.cachedLibrary;
    }
    try {
      const res = await fetch('/__steam_library__.json', { cache: 'no-store' });
      if (res.ok) {
        const live = (await res.json()) as SyncedLibraryPayload;
        if (Array.isArray(live.games) && live.games.length > 0) {
          activeCollectionsMeta = live.collections || [];
          activeAccountUid = live.accountUid || activeAccountUid;
          this.cachedLibrary = live.games;
          return this.cachedLibrary;
        }
      }
    } catch {
      // 回退到构建时内嵌的 mySteamLibrary.json
    }
    this.cachedLibrary = SYNCED_LIBRARY.games;
    return this.cachedLibrary;
  }

  injectParsedVdfLibrary(parsedGames: SteamGame[]): void {
    this.cachedLibrary = parsedGames;
  }

  launchGame(game: SteamGame): { protocolUrl: string; triggered: boolean } {
    const protocolUrl = `steam://rungameid/${game.appid}`;
    const triggered = triggerSteamProtocol(protocolUrl);
    return { protocolUrl, triggered };
  }
}

export const steamDataService = new SteamDataServiceImpl();
