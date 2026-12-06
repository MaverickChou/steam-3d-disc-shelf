import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  X,
  Dices,
  Sparkles,
  Columns3,
  LayoutGrid,
  Library,
  Folders,
  Globe,
  ChevronDown,
  Check,
  Palette,
  Volume2,
  VolumeX,
  Settings,
  BarChart3,
} from 'lucide-react';
import type { QuickFilterTag, ShelfViewMode } from '../types/steam';
import { LANG_OPTIONS, useI18n } from '../i18n';
import { useCustomization } from '../contexts/CustomizationContext';
import type {
  RoomLightTheme,
  ShelfMaterialTheme,
} from '../services/customizationStore';

export type ShelfLayoutMode = 'wall' | 'collections';

interface FloatingToolbarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  activeFilter: QuickFilterTag;
  onFilterChange: (filter: QuickFilterTag) => void;
  layoutMode: ShelfLayoutMode;
  onLayoutModeChange: (mode: ShelfLayoutMode) => void;
  selectedCollection: string;
  onCollectionChange: (colName: string) => void;
  collections: Array<{ id: string; name: string; count: number; isFavorite?: boolean }>;
  shelfViewMode: ShelfViewMode;
  onShelfViewModeChange: (mode: ShelfViewMode) => void;
  totalCount: number;
  filteredCount: number;
  searchMatchCount: number;
  isRandomizing: boolean;
  onRandomPick: () => void;
  onOpenStats: () => void;
}

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  layoutMode,
  onLayoutModeChange,
  selectedCollection,
  onCollectionChange,
  collections,
  shelfViewMode,
  onShelfViewModeChange,
  totalCount,
  filteredCount,
  searchMatchCount,
  isRandomizing,
  onRandomPick,
  onOpenStats,
}) => {
  const { lang, setLang, t } = useI18n();
  const {
    roomTheme,
    setShelfMaterial,
    setRoomLight,
    sfxEnabled,
    toggleSfx,
  } = useCustomization();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const studioRef = useRef<HTMLDivElement | null>(null);
  const hasQuery = searchQuery.trim().length > 0;

  useEffect(() => {
    if (!langMenuOpen && !studioOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
      if (studioRef.current && !studioRef.current.contains(e.target as Node)) {
        setStudioOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [langMenuOpen, studioOpen]);

  const materialOptions: Array<{
    id: ShelfMaterialTheme;
    label: string;
    swatch: string;
  }> = [
    { id: 'walnut', label: t.matWalnut, swatch: '#4a2e1b' },
    { id: 'cherry', label: t.matCherry, swatch: '#6b281c' },
    { id: 'oak', label: t.matOak, swatch: '#a88459' },
    { id: 'gunmetal', label: t.matGunmetal, swatch: '#2b3340' },
    { id: 'acrylic', label: t.matAcrylic, swatch: 'linear-gradient(135deg,#7dd3fc,#1e3a5f)' },
  ];

  const lightOptions: Array<{
    id: RoomLightTheme;
    label: string;
    swatch: string;
  }> = [
    { id: 'steam', label: t.lightSteam, swatch: '#1a9fff' },
    { id: 'gallery', label: t.lightGallery, swatch: '#f5b855' },
    { id: 'daylight', label: t.lightDaylight, swatch: '#e2eefc' },
    { id: 'cyber', label: t.lightCyber, swatch: 'linear-gradient(135deg,#ec4899,#22d3ee)' },
    { id: 'cinema', label: t.lightCinema, swatch: '#18202c' },
  ];

  const currentLangOption =
    LANG_OPTIONS.find((opt) => opt.code === lang) ?? LANG_OPTIONS[0];

  const filterOptions: Array<{ id: QuickFilterTag; label: string }> = [
    { id: 'all', label: t.filterAll },
    { id: 'recent', label: t.filterRecent },
    { id: 'perfect', label: t.filterPerfect },
    { id: 'hardcore', label: t.filterHardcore },
    { id: 'unplayed', label: t.filterUnplayed },
  ];

  return (
    <header className="floating-toolbar">
      <div className="toolbar-inner">
        {/* 左侧完整 SHELF 品牌标识 */}
        <div className="toolbar-brand">
          <div className="brand-logo-orb">
            <img
              src="/logo-icon.png"
              alt="SHELF"
              className="brand-logo-img"
              draggable={false}
            />
          </div>
          <div className="brand-text">
            <h1 className="brand-wordmark">S H E L F</h1>
            <span className="brand-stats">
              STEAM 3D DISC SHELF · <strong>{filteredCount}</strong> / {totalCount} {t.brandUnit}
            </span>
          </div>
        </div>

        {/* 中央实时搜索框 */}
        <div className={`toolbar-search ${hasQuery ? 'has-query' : ''}`}>
          <Search size={16} className="search-icon" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
          />
          {hasQuery && (
            <div className="search-match-pill">
              <Sparkles size={12} />
              <span>{t.searchMatch(searchMatchCount)}</span>
            </div>
          )}
          {hasQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label={t.clearSearch}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* 右侧：伴侣设置 + 音效开关 + 展厅装潢 + 语言切换胶囊 + 随机抽一盒趣味按钮 */}
        <div className="toolbar-top-actions">
          <button
            type="button"
            className="icon-pill-btn"
            onClick={() => {
              void fetch('/__open_settings__', { method: 'POST' }).catch(() => {});
            }}
            title={t.openSettingsTitle}
            aria-label={t.openSettingsTitle}
          >
            <Settings size={15} />
          </button>

          <button
            type="button"
            className={`icon-pill-btn ${sfxEnabled ? 'is-on' : 'is-muted'}`}
            onClick={toggleSfx}
            title={sfxEnabled ? t.sfxOn : t.sfxOff}
            aria-label={sfxEnabled ? t.sfxOn : t.sfxOff}
          >
            {sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <button
            type="button"
            className="lang-switcher-btn"
            onClick={onOpenStats}
            title={t.statsTitle}
          >
            <BarChart3 size={14} />
            <span>{t.statsBtn}</span>
          </button>

          <div className="studio-popover-wrap" ref={studioRef}>
            <button
              type="button"
              className={`lang-switcher-btn ${studioOpen ? 'is-open' : ''}`}
              onClick={() => {
                setStudioOpen((v) => !v);
                setLangMenuOpen(false);
              }}
              aria-expanded={studioOpen}
              title={t.studioTitle}
            >
              <Palette size={14} />
              <span>{t.studioBtn}</span>
              <ChevronDown size={13} className="lang-chevron" />
            </button>

            {studioOpen && (
              <div className="studio-dropdown-panel" role="dialog" aria-label={t.studioTitle}>
                <div className="studio-group">
                  <div className="studio-group-label">{t.studioMaterialLabel}</div>
                  <div className="studio-swatch-grid">
                    {materialOptions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`studio-swatch-btn ${roomTheme.shelfMaterial === m.id ? 'is-active' : ''}`}
                        onClick={() => setShelfMaterial(m.id)}
                      >
                        <span className="studio-dot" style={{ background: m.swatch }} />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-group">
                  <div className="studio-group-label">{t.studioLightLabel}</div>
                  <div className="studio-swatch-grid">
                    {lightOptions.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className={`studio-swatch-btn ${roomTheme.roomLight === l.id ? 'is-active' : ''}`}
                        onClick={() => setRoomLight(l.id)}
                      >
                        <span className="studio-dot" style={{ background: l.swatch }} />
                        <span>{l.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lang-switcher" ref={langMenuRef}>
            <button
              type="button"
              className={`lang-switcher-btn ${langMenuOpen ? 'is-open' : ''}`}
              onClick={() => {
                setLangMenuOpen((v) => !v);
                setStudioOpen(false);
              }}
              aria-haspopup="listbox"
              aria-expanded={langMenuOpen}
              aria-label={t.langMenuAria}
              title={t.langMenuAria}
            >
              <Globe size={14} />
              <span>{currentLangOption.shortLabel}</span>
              <ChevronDown size={13} className="lang-chevron" />
            </button>

            {langMenuOpen && (
              <div className="lang-dropdown-menu" role="listbox" aria-label={t.langMenuAria}>
                {LANG_OPTIONS.map((opt) => {
                  const active = opt.code === lang;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`lang-dropdown-item ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        setLang(opt.code);
                        setLangMenuOpen(false);
                      }}
                    >
                      <span>{opt.nativeName}</span>
                      {active && <Check size={13} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`random-draw-btn ${isRandomizing ? 'is-rolling' : ''}`}
            onClick={onRandomPick}
            disabled={isRandomizing || filteredCount === 0}
          >
            <Dices size={17} className="dice-icon" />
            <span>{isRandomizing ? t.randomRolling : t.randomPick}</span>
          </button>
        </div>
      </div>

      {/* 下方快捷筛选标签栏 + [ 书脊陈列 | 封面墙 ] 视图切换 */}
      <div className="toolbar-filters-bar">
        <div className="toolbar-filters" role="tablist" aria-label={t.filtersAria}>
          {filterOptions.map((opt) => {
            const isActive = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`filter-chip ${isActive ? 'active' : ''}`}
                onClick={() => onFilterChange(opt.id)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="toolbar-right-controls">
          {/* 页面级切换：[ 全部游戏墙 | 按分类展示 ] */}
          <div
            className="view-mode-switch"
            role="group"
            aria-label={t.layoutSwitchAria}
          >
            <button
              type="button"
              className={`view-mode-btn ${layoutMode === 'wall' ? 'active' : ''}`}
              onClick={() => onLayoutModeChange('wall')}
            >
              <Library size={14} />
              <span>{t.layoutWall}</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${layoutMode === 'collections' ? 'active' : ''}`}
              onClick={() => onLayoutModeChange('collections')}
            >
              <Folders size={14} />
              <span>{t.layoutCollections}</span>
            </button>
          </div>

          {layoutMode === 'wall' && collections.length > 0 && (
            <select
              className="collection-select"
              value={selectedCollection}
              onChange={(e) => onCollectionChange(e.target.value)}
              aria-label={t.collectionSelectAria}
            >
              <option value="">{t.collectionAll}</option>
              {collections.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.isFavorite ? '⭐ ' : ''}
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          )}

          <div
            className="view-mode-switch"
            role="group"
            aria-label={t.viewSwitchAria}
          >
            <button
              type="button"
              className={`view-mode-btn ${shelfViewMode === 'spine' ? 'active' : ''}`}
              onClick={() => onShelfViewModeChange('spine')}
            >
              <Columns3 size={14} />
              <span>{t.viewSpine}</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${shelfViewMode === 'cover' ? 'active' : ''}`}
              onClick={() => onShelfViewModeChange('cover')}
            >
              <LayoutGrid size={14} />
              <span>{t.viewCover}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
