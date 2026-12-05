import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { OriginRect, ShelfViewMode, SteamGame } from '../types/steam';
import { DiscCaseSlot } from './DiscCaseSlot';

interface AllGamesWallProps {
  games: SteamGame[];
  viewMode: ShelfViewMode;
  searchQuery: string;
  matchedIds: Set<string>;
  sweepingGameId: string | null;
  selectedGameId: string | null;
  onSelectGame: (game: SteamGame, originRect: OriginRect) => void;
}

interface WallTierProps {
  tierGames: SteamGame[];
  tierIndex: number;
  viewMode: ShelfViewMode;
  hasSearch: boolean;
  matchedIds: Set<string>;
  sweepingGameId: string | null;
  selectedGameId: string | null;
  onSelectGame: (game: SteamGame, originRect: OriginRect) => void;
}

/**
 * 单层紧邻书架（无分类标题、无缝堆叠，使用 IntersectionObserver 懒挂载保证 1300+ 游戏 60fps）
 */
const WallTierRow: React.FC<WallTierProps> = React.memo(
  ({
    tierGames,
    tierIndex,
    viewMode,
    hasSearch,
    matchedIds,
    sweepingGameId,
    selectedGameId,
    onSelectGame,
  }) => {
    const tierRef = useRef<HTMLDivElement | null>(null);
    // 前 4 层默认直接挂载，首屏瞬间满屏震撼
    const [visible, setVisible] = useState(tierIndex === 0);

    useEffect(() => {
      const node = tierRef.current;
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setVisible(entry.isIntersecting);
          }
        },
        { rootMargin: '520px 0px 520px 0px' },
      );
      observer.observe(node);
      return () => observer.disconnect();
    }, []);

    return (
      <div
        ref={tierRef}
        className={`wall-tier-row wall-tier-${viewMode}`}
        data-tier-index={tierIndex}
      >
        <div className="wall-tier-stage">
          {visible ? (
            <div className="wall-tier-cases">
              {tierGames.map((game) => {
                const isMatch = matchedIds.has(game.id);
                const isSweep = sweepingGameId === game.id;
                return (
                  <div key={game.id} className="wall-tier-cell">
                    <DiscCaseSlot
                      game={game}
                      variant="shelf"
                      viewMode={viewMode}
                      forcePeek={(hasSearch && isMatch) || isSweep}
                      dimmed={hasSearch && !isMatch && !isSweep}
                      isSelected={selectedGameId === game.id}
                      onSelect={onSelectGame}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="wall-tier-placeholder" aria-hidden="true" />
          )}
        </div>

        {/* 紧贴底部的实体暗胡桃木/金属隔板层板 */}
        <div className="wall-tier-plank" aria-hidden="true">
          <div className="wall-plank-top" />
          <div className="wall-plank-front" />
        </div>
      </div>
    );
  },
);

WallTierRow.displayName = 'WallTierRow';

/**
 * 整面无分类标题的沉浸式 3D 实体光盘墙：
 * 紧挨顶层「最近在玩」底座向下铺开所有游戏，一眼望去全是密密麻麻整齐陈列的实体光盘盒
 */
export const AllGamesWall: React.FC<AllGamesWallProps> = ({
  games,
  viewMode,
  searchQuery,
  matchedIds,
  sweepingGameId,
  selectedGameId,
  onSelectGame,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(1320);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setContainerWidth(el.clientWidth || 1320);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 根据容器宽度自动计算每层铺满的游戏盒数量（书脊每盒 34px 含间距，封面墙每盒 178px 含间距）
  const itemsPerTier = useMemo(() => {
    const usable = Math.max(300, containerWidth - 44);
    if (viewMode === 'cover') {
      return Math.max(2, Math.floor(usable / 180));
    }
    return Math.max(8, Math.floor(usable / 35));
  }, [containerWidth, viewMode]);

  const tiers = useMemo(() => {
    const rows: SteamGame[][] = [];
    for (let i = 0; i < games.length; i += itemsPerTier) {
      rows.push(games.slice(i, i + itemsPerTier));
    }
    return rows;
  }, [games, itemsPerTier]);

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <section
      ref={containerRef}
      className={`all-games-wall-cabinet wall-mode-${viewMode}`}
      aria-label="全部游戏 3D 光盘墙"
    >
      <div className="wall-cabinet-inner">
        {tiers.map((tierGames, idx) => (
          <WallTierRow
            key={`tier-${viewMode}-${idx}`}
            tierGames={tierGames}
            tierIndex={idx}
            viewMode={viewMode}
            hasSearch={hasSearch}
            matchedIds={matchedIds}
            sweepingGameId={sweepingGameId}
            selectedGameId={selectedGameId}
            onSelectGame={onSelectGame}
          />
        ))}
      </div>
    </section>
  );
};
