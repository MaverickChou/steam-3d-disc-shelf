export type Lang = 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko';

export interface LangOption {
  code: Lang;
  nativeName: string;
  shortLabel: string;
}

export const LANG_OPTIONS: LangOption[] = [
  { code: 'zh-CN', nativeName: '简体中文', shortLabel: '简中' },
  { code: 'zh-TW', nativeName: '繁體中文', shortLabel: '繁中' },
  { code: 'en', nativeName: 'English', shortLabel: 'EN' },
  { code: 'ja', nativeName: '日本語', shortLabel: '日本語' },
  { code: 'ko', nativeName: '한국어', shortLabel: '한국어' },
];

export interface I18nMessages {
  brandPrefix: string;
  brandUnit: string;
  searchPlaceholder: string;
  searchAria: string;
  searchMatch: (n: number) => string;
  clearSearch: string;
  randomRolling: string;
  randomPick: string;
  filtersAria: string;
  filterAll: string;
  filterRecent: string;
  filterPerfect: string;
  filterHardcore: string;
  filterUnplayed: string;
  layoutSwitchAria: string;
  layoutWall: string;
  layoutCollections: string;
  collectionSelectAria: string;
  collectionAll: string;
  viewSwitchAria: string;
  viewSpine: string;
  viewCover: string;
  loadingLibrary: string;
  emptyWall: string;
  emptyCollections: string;
  resetFilters: string;
  collectionsJumpAria: string;
  collectionsCatalog: string;
  collectionsCount: (n: number) => string;
  standTitle: string;
  standSlots: (filled: number, total: number) => string;
  standHint: string;
  emptySlotAria: (n: number) => string;
  hwLeftAria: string;
  hwRightAria: string;
  hwMachineToast: string;
  hwMachineTitle: string;
  hwFrameToast: string;
  hwFrameTitle: string;
  hwDeckToast: string;
  hwDeckTitle: string;
  hwControllerToast: (name: string) => string;
  hwControllerTitle: (name: string) => string;
  hwXboxName: string;
  profileToast: (name: string) => string;
  profileTitle: (name: string, level: number | null) => string;
  profileLevelAria: (level: number) => string;
  shelfCasesCount: (n: number) => string;
  shelfPageIndicator: (page: number, total: number, size: number) => string;
  shelfPrevPage: string;
  shelfNextPage: string;
  inspectDialogAria: (title: string) => string;
  inspectViewFront: string;
  inspectViewBack: string;
  inspectResetTitle: string;
  inspectReset: string;
  inspectOpenCase: string;
  inspectCloseCase: string;
  inspectPutBackAria: string;
  inspectPutBack: string;
  inspectHintClosed: string;
  inspectHintOpened: string;
  discLaunchAria: (title: string) => string;
  discReading: string;
  discClickHint: string;
  backPublisher: string;
  backDeveloper: string;
  manualCloseAria: string;
  manualCloseTitle: string;
  manualPlaytime: string;
  manualHoursUnit: string;
  manualAchievements: string;
  manualLastPlayed: string;
  manualNeverPlayed: string;
  manualLaunching: string;
  manualLaunchBtn: string;
  slotAria: (title: string, hours: number) => string;
  toastLaunching: (title: string) => string;
  toastProtocolTitle: string;
  toastCallSteam: string;
  toastClose: string;
  langMenuAria: string;
  // v1.2.0 Room Studio, SFX, Case Formats & Edition Skins
  studioBtn: string;
  studioTitle: string;
  studioMaterialLabel: string;
  matWalnut: string;
  matCherry: string;
  matOak: string;
  matGunmetal: string;
  matAcrylic: string;
  studioLightLabel: string;
  lightSteam: string;
  lightGallery: string;
  lightDaylight: string;
  lightCyber: string;
  lightCinema: string;
  sfxToggleLabel: string;
  sfxOn: string;
  sfxOff: string;
  caseFormatLabel: string;
  formatBluray: string;
  formatDvd: string;
  formatCd: string;
  editionSkinLabel: string;
  editionStandard: string;
  editionSteelbook: string;
  editionDeluxe: string;
  editionCollector: string;
  appearanceResetAuto: string;
  openSettingsTitle: string;
  // v1.4.0 Custom Art, Delisted Badge, Collection Stats & 2K/4K Poster Export
  customArtBtn: string;
  customArtFront: string;
  customArtSpine: string;
  customArtBack: string;
  customArtClear: string;
  delistedStamp: string;
  delistedToggle: string;
  statsBtn: string;
  statsTitle: string;
  statsTotalGames: string;
  statsTotalHours: string;
  statsBacklogRate: string;
  statsPerfectGames: string;
  statsDelistedCount: string;
  statsEstimatedValue: string;
  statsAvgPriceLabel: string;
  statsValueNote: string;
  statsYearDist: string;
  statsTopPlayed: string;
  statsTopPublishers: string;
  statsTrophyWall: string;
  statsNoPerfect: string;
  exportPosterBtn: string;
  exportPoster2k: string;
  exportPoster4k: string;
  exportingPoster: string;
}
