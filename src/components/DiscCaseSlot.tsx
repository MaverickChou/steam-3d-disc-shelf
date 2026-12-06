import React, { useState } from 'react';
import type { OriginRect, ShelfViewMode, SteamGame } from '../types/steam';
import { isPerfectGame } from '../services/steamDataService';
import { getDisplayTitle, useI18n } from '../i18n';
import { soundEffects } from '../services/soundEffects';
import { SteamDiscBox3D } from './SteamDiscBox3D';

interface DiscCaseSlotProps {
  game: SteamGame;
  /** Whether the case is currently highlighted/peeking (e.g., search match or randomizer sweep) */
  forcePeek?: boolean;
  /** Whether search is active and this game did NOT match */
  dimmed?: boolean;
  /** Whether this case is currently flying/selected in the center stage */
  isSelected?: boolean;
  /** Layout context: top desktop stand or lower display cabinet */
  variant?: 'stand' | 'shelf';
  /** 'spine' = upright parallel spines; 'cover' = front cover gallery wall */
  viewMode?: ShelfViewMode;
  /** Trigger inspect state on click, passing viewport originRect for FLIP flight */
  onSelect: (game: SteamGame, originRect: OriginRect) => void;
}

/**
 * 架上 / 底座中的单个光盘盒槽位：
 * - 直接复用统一的 SteamDiscBox3D 组件（仅通过 scale 缩放），确保架上与预览外观 100% 一致
 * - 默认入槽（slotted）：端正竖直平行排列，只干净展示书脊（rotateY(90deg) 使书脊正对用户，零外露封面）
 * - 鼠标悬停（peek）：向上抽出 36px + 向前突出 45px + 向侧方偏转 32deg（rotateY(58deg)），单独露出该盒正面封面一角
 */
export const DiscCaseSlot: React.FC<DiscCaseSlotProps> = React.memo(
  ({
    game,
    forcePeek = false,
    dimmed = false,
    isSelected = false,
    variant = 'shelf',
    viewMode = 'spine',
    onSelect,
  }) => {
    const { lang, t } = useI18n();
    const [hovered, setHovered] = useState(false);
    const [hasPreviewed, setHasPreviewed] = useState(false);

    const displayTitle = getDisplayTitle(game, lang);
    const flatSpine = viewMode === 'spine' && !hasPreviewed && !forcePeek;
    const perfect = isPerfectGame(game);
    const isPeeking = (hovered || forcePeek) && !isSelected;

    const handleTriggerSelect = (el: HTMLDivElement) => {
      const rect = el.getBoundingClientRect();
      onSelect(game, {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    };

    return (
      <div
        className={`disc-slot-wrapper ${flatSpine ? 'flat-spine' : ''} disc-slot-${variant} view-${viewMode} ${
          isPeeking ? 'is-peeking' : ''
        } ${forcePeek ? 'is-search-match' : ''} ${dimmed ? 'is-dimmed' : ''} ${
          isSelected ? 'is-selected' : ''
        }`}
        data-game-id={game.id}
        onMouseEnter={() => {
          setHovered(true);
          setHasPreviewed(true);
          soundEffects.playSlideOut();
        }}
        onMouseLeave={() => setHovered(false)}
        onClick={(e) => handleTriggerSelect(e.currentTarget)}
        role="button"
        tabIndex={0}
        aria-label={t.slotAria(displayTitle, game.playtimeHours)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTriggerSelect(e.currentTarget);
          }
        }}
        title={`${displayTitle} · ${game.playtimeHours}H`}
      >
        <div className="disc-slot-3d-anchor" onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && !hovered && !forcePeek) setHasPreviewed(false);
        }}>
          <SteamDiscBox3D game={game} mode="slot" showFront={viewMode === 'cover' || hasPreviewed || forcePeek} />
        </div>

        {/* 底部与层板接触的深色接触阴影 */}
        <div className="case-contact-shadow" aria-hidden="true" />

        {/* 悬停/命中时的浮标提示 */}
        {isPeeking && (
          <div className="disc-peek-tooltip">
            <div className="peek-tooltip-title">{displayTitle}</div>
            <div className="peek-tooltip-meta">
              <span>{game.playtimeHours}H</span>
              {perfect && <span className="peek-perfect-pill">100%</span>}
            </div>
          </div>
        )}
      </div>
    );
  },
);

DiscCaseSlot.displayName = 'DiscCaseSlot';
