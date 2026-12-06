import type { SteamGame } from '../types/steam';
import { OFFLINE_DELISTED_APPIDS } from '../data/delistedAppIds';

export type ShelfMaterialTheme =
  | 'walnut'
  | 'cherry'
  | 'oak'
  | 'gunmetal'
  | 'acrylic';

export type RoomLightTheme =
  | 'steam'
  | 'gallery'
  | 'daylight'
  | 'cyber'
  | 'cinema';

export type CaseFormat = 'bluray' | 'dvd' | 'cd';
export type EditionSkin = 'standard' | 'steelbook' | 'deluxe' | 'collector';

export type CustomArtSlot = 'front' | 'spine' | 'back';

export interface CustomArtUrls {
  front?: string;
  spine?: string;
  back?: string;
}

export interface GameCaseOverride {
  caseFormat?: CaseFormat;
  editionSkin?: EditionSkin;
  isDelisted?: boolean;
  customArt?: CustomArtUrls;
}

export interface RoomThemeState {
  shelfMaterial: ShelfMaterialTheme;
  roomLight: RoomLightTheme;
}

const ROOM_THEME_KEY = 'steam-3d-disc-shelf-room-theme';
const CASE_OVERRIDES_KEY = 'steam-3d-disc-shelf-case-overrides';

export const DEFAULT_ROOM_THEME: RoomThemeState = {
  shelfMaterial: 'walnut',
  roomLight: 'steam',
};

export function loadRoomTheme(): RoomThemeState {
  try {
    const raw = window.localStorage.getItem(ROOM_THEME_KEY);
    if (!raw) return DEFAULT_ROOM_THEME;
    const parsed = JSON.parse(raw) as Partial<RoomThemeState>;
    return {
      shelfMaterial: parsed.shelfMaterial ?? 'walnut',
      roomLight: parsed.roomLight ?? 'steam',
    };
  } catch {
    return DEFAULT_ROOM_THEME;
  }
}

export function saveRoomTheme(theme: RoomThemeState): void {
  try {
    window.localStorage.setItem(ROOM_THEME_KEY, JSON.stringify(theme));
  } catch {
    // ignore
  }
}

export function loadCaseOverrides(): Record<number, GameCaseOverride> {
  try {
    const raw = window.localStorage.getItem(CASE_OVERRIDES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, GameCaseOverride>;
  } catch {
    return {};
  }
}

export function saveCaseOverride(
  appid: number,
  patch: GameCaseOverride,
): Record<number, GameCaseOverride> {
  const all = loadCaseOverrides();
  all[appid] = { ...(all[appid] ?? {}), ...patch };
  try {
    window.localStorage.setItem(CASE_OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return all;
}

export function clearCaseOverride(
  appid: number,
): Record<number, GameCaseOverride> {
  const all = loadCaseOverrides();
  delete all[appid];
  try {
    window.localStorage.setItem(CASE_OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return all;
}

/**
 * 智能自动推断 + 单作手动覆盖：
 * - 盒型：<=2004 自动 CD 水晶盒，2005–2012 自动 DVD 黑盒，>=2013 默认蓝光盒
 * - 版本皮肤：按标题关键词自动识别典藏/铁盒/豪华，默认标准版
 */
export function resolveCaseAppearance(
  game: SteamGame,
  overrides?: Record<number, GameCaseOverride>,
): {
  caseFormat: CaseFormat;
  editionSkin: EditionSkin;
  isDelisted: boolean;
  customArt: CustomArtUrls;
} {
  const ov = overrides?.[game.appid];

  let caseFormat: CaseFormat = 'bluray';
  if (ov?.caseFormat) {
    caseFormat = ov.caseFormat;
  } else if (game.releaseYear > 0 && game.releaseYear <= 2004) {
    caseFormat = 'cd';
  } else if (game.releaseYear > 2004 && game.releaseYear <= 2012) {
    caseFormat = 'dvd';
  }

  let editionSkin: EditionSkin = 'standard';
  if (ov?.editionSkin) {
    editionSkin = ov.editionSkin;
  } else {
    const combined = `${game.title} ${game.englishTitle}`;
    if (/collector|典藏|限定|limited|anniversary|纪念/i.test(combined)) {
      editionSkin = 'collector';
    } else if (/steelbook|铁盒|complete|goty|年度|definitive|终极|remastered/i.test(combined)) {
      editionSkin = 'steelbook';
    } else if (/deluxe|豪华|ultimate|gold|黄金|premium|special edition/i.test(combined)) {
      editionSkin = 'deluxe';
    }
  }

  const isDelisted =
    typeof ov?.isDelisted === 'boolean'
      ? ov.isDelisted
      : OFFLINE_DELISTED_APPIDS.has(game.appid);

  return {
    caseFormat,
    editionSkin,
    isDelisted,
    customArt: ov?.customArt ?? {},
  };
}
