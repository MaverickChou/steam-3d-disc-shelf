import React from 'react';
import {
  Search,
  X,
  Dices,
  Sparkles,
  Columns3,
  LayoutGrid,
  Library,
  Folders,
} from 'lucide-react';
import type { QuickFilterTag, ShelfViewMode } from '../types/steam';
import { SteamIcon } from './SteamIcon';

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
}

const FILTER_OPTIONS: Array<{ id: QuickFilterTag; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'recent', label: '最近游玩' },
  { id: 'perfect', label: '100% 全成就' },
  { id: 'hardcore', label: '百小时肝帝 (>100H)' },
  { id: 'unplayed', label: '吃灰未玩 (0H)' },
];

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
}) => {
  const hasQuery = searchQuery.trim().length > 0;

  return (
    <header className="floating-toolbar">
      <div className="toolbar-inner">
        {/* 左侧品牌标识 */}
        <div className="toolbar-brand">
          <div className="brand-logo-orb">
            <SteamIcon size={20} />
          </div>
          <div className="brand-text">
            <h1>STEAM 3D DISC SHELF</h1>
            <span className="brand-stats">
              实体收藏室 · <strong>{filteredCount}</strong> / {totalCount} 盒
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
            placeholder="搜索游戏名 / 英文名 / AppID（命中光盘自动抽出高亮）..."
            aria-label="搜索游戏库"
          />
          {hasQuery && (
            <div className="search-match-pill">
              <Sparkles size={12} />
              <span>命中 {searchMatchCount}</span>
            </div>
          )}
          {hasQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="清空搜索"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* 右侧随机抽一盒趣味按钮 */}
        <button
          type="button"
          className={`random-draw-btn ${isRandomizing ? 'is-rolling' : ''}`}
          onClick={onRandomPick}
          disabled={isRandomizing || filteredCount === 0}
        >
          <Dices size={17} className="dice-icon" />
          <span>{isRandomizing ? '镜头扫掠中...' : '🎲 随机抽一盒'}</span>
        </button>
      </div>

      {/* 下方快捷筛选标签栏 + [ 书脊陈列 | 封面墙 ] 视图切换 */}
      <div className="toolbar-filters-bar">
        <div className="toolbar-filters" role="tablist" aria-label="游戏筛选">
          {FILTER_OPTIONS.map((opt) => {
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
            aria-label="布局模式切换"
          >
            <button
              type="button"
              className={`view-mode-btn ${layoutMode === 'wall' ? 'active' : ''}`}
              onClick={() => onLayoutModeChange('wall')}
            >
              <Library size={14} />
              <span>全部游戏墙</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${layoutMode === 'collections' ? 'active' : ''}`}
              onClick={() => onLayoutModeChange('collections')}
            >
              <Folders size={14} />
              <span>按分类展示</span>
            </button>
          </div>

          {layoutMode === 'wall' && collections.length > 0 && (
            <select
              className="collection-select"
              value={selectedCollection}
              onChange={(e) => onCollectionChange(e.target.value)}
              aria-label="按 Steam 自定义分类筛选"
            >
              <option value="">全部游戏（不分组）</option>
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
            aria-label="书架展示模式切换"
          >
            <button
              type="button"
              className={`view-mode-btn ${shelfViewMode === 'spine' ? 'active' : ''}`}
              onClick={() => onShelfViewModeChange('spine')}
            >
              <Columns3 size={14} />
              <span>书脊陈列</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${shelfViewMode === 'cover' ? 'active' : ''}`}
              onClick={() => onShelfViewModeChange('cover')}
            >
              <LayoutGrid size={14} />
              <span>封面墙</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
