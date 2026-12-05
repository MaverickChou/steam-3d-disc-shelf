export type CaseInteractionState = 'slotted' | 'peek' | 'inspect' | 'opened';

export type ShelfViewMode = 'spine' | 'cover';

export interface OriginRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export type QuickFilterTag =
  | 'all'
  | 'recent'
  | 'perfect'
  | 'hardcore'
  | 'unplayed';

export type ShelfMaterial = 'walnut' | 'gunmetal' | 'obsidian';

export interface SteamGameAssets {
  developerLogoUrl?: string;
  /** 600x900 portrait cover */
  coverUrl: string;
  /** Transparent game logo PNG */
  logoUrl: string;
  /** Landscape header/banner (used on disc face & back preview) */
  headerUrl: string;
  /** Additional preview screenshots for back cover */
  screenshots: string[];
}

export interface SteamGame {
  /** Unique entry ID (supports 1000+ cloned mock entries cleanly) */
  id: string;
  /** Real Steam AppID */
  appid: number;
  /** Primary display title (CN / localized) */
  title: string;
  /** English / alternate title for search & A-Z indexing */
  englishTitle: string;
  /** Publisher name */
  publisher: string;
  /** Developer name */
  developer: string;
  /** Release year */
  releaseYear: number;
  /** Short Chinese description for back cover */
  description: string;
  /** Genre / collection tags */
  collections: string[];
  /** Total playtime in hours */
  playtimeHours: number;
  /** Achievements unlocked */
  achievementsUnlocked: number;
  /** Total achievements */
  achievementsTotal: number;
  /** Last played date ISO or YYYY-MM-DD (null if unplayed) */
  lastPlayed: string | null;
  /** Whether pinned to top 10-slot desktop stand ("最近在玩") */
  isPinnedRecent: boolean;
  /** Dominant spine color hex (extracted / curated from cover art) */
  dominantColor: string;
  /** Secondary accent color hex for spine gradient */
  accentColor: string;
  /** Steam CDN asset URLs */
  assets: SteamGameAssets;
  /** Whether this is a generated clone for 1000+ library stress testing */
  isMockClone?: boolean;
  /** Edition label for generated editions */
  editionLabel?: string;
}

export interface ShelfSection {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  material: ShelfMaterial;
  games: SteamGame[];
}

export interface SteamDataProvider {
  /** Load all games (swap this implementation with localconfig.vdf parser) */
  loadLibrary(): Promise<SteamGame[]>;
  /** Launch game via Steam protocol (steam://rungameid/{appid}) */
  launchGame(game: SteamGame): { protocolUrl: string; triggered: boolean };
}
