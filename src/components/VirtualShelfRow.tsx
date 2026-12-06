import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type {
  OriginRect,
  ShelfSection,
  ShelfViewMode,
  SteamGame,
} from '../types/steam';
import { DiscCaseSlot } from './DiscCaseSlot';
import { useI18n } from '../i18n';

interface VirtualShelfRowProps {
  section: ShelfSection;
  viewMode: ShelfViewMode;
  searchQuery: string;
  matchedIds: Set<string>;
  sweepingGameId: string | null;
  selectedGameId: string | null;
  onSelectGame: (game: SteamGame, originRect: OriginRect) => void;
}

/**
 * 3D 实体木质/金属展示柜分类层架：
 * - 默认“书脊陈列”模式：每页 2 个独立展格 × 7 盒 = 14 盒纯竖排书脊，端正平行整齐排列，悬停单独抽出侧转露封面
 * - “封面墙”模式：每页 2 个独立展格 × 3 盒 = 6 盒正面封面整齐陈列
 * - 使用 IntersectionObserver 懒挂载 + 翻页/横向滚轮翻页，1000+ 大库流畅 60fps
 */
export const VirtualShelfRow: React.FC<VirtualShelfRowProps> = React.memo(
  ({
    section,
    viewMode,
    searchQuery,
    matchedIds,
    sweepingGameId,
    selectedGameId,
    onSelectGame,
  }) => {
    const { t } = useI18n();
    const rowRef = useRef<HTMLElement | null>(null);
    const wheelCooldownRef = useRef(0);

    const [isNearViewport, setIsNearViewport] = useState(false);
    const [pageIndex, setPageIndex] = useState(0);

    const itemsPerBay = viewMode === 'spine' ? 7 : 3;
    const pageSize = itemsPerBay * 2; // 书脊陈列 14 盒/页，封面墙 6 盒/页

    const hasSearch = searchQuery.trim().length > 0;
    const totalGames = section.games.length;
    const totalPages = Math.max(1, Math.ceil(totalGames / pageSize));

    useEffect(() => {
      if (pageIndex >= totalPages) {
        setPageIndex(Math.max(0, totalPages - 1));
      }
    }, [pageIndex, totalPages]);

    useEffect(() => {
      const node = rowRef.current;
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setIsNearViewport(entry.isIntersecting);
          }
        },
        { rootMargin: '420px 0px 420px 0px' },
      );
      observer.observe(node);
      return () => observer.disconnect();
    }, []);

    useEffect(() => {
      if (sweepingGameId) {
        const idx = section.games.findIndex((g) => g.id === sweepingGameId);
        if (idx >= 0) {
          setPageIndex(Math.floor(idx / pageSize));
          return;
        }
      }

      if (hasSearch) {
        const firstMatchIdx = section.games.findIndex((g) =>
          matchedIds.has(g.id),
        );
        if (firstMatchIdx >= 0) {
          setPageIndex(Math.floor(firstMatchIdx / pageSize));
        }
      }
    }, [hasSearch, matchedIds, sweepingGameId, section.games, pageSize]);

    const bays = useMemo(() => {
      if (!isNearViewport) return [] as SteamGame[][];
      const start = pageIndex * pageSize;
      const pageGames = section.games.slice(start, start + pageSize);
      const chunks: SteamGame[][] = [];
      for (let i = 0; i < pageGames.length; i += itemsPerBay) {
        chunks.push(pageGames.slice(i, i + itemsPerBay));
      }
      return chunks;
    }, [isNearViewport, pageIndex, pageSize, itemsPerBay, section.games]);

    const handlePageStep = (direction: -1 | 1) => {
      setPageIndex((prev) =>
        Math.max(0, Math.min(totalPages - 1, prev + direction)),
      );
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      if (totalPages <= 1) return;
      const isHorizontalIntent =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!isHorizontalIntent) return;

      const delta = e.deltaX !== 0 ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 12) return;

      const now = Date.now();
      if (now - wheelCooldownRef.current < 260) {
        e.preventDefault();
        return;
      }

      const direction: -1 | 1 = delta > 0 ? 1 : -1;
      const next = pageIndex + direction;
      if (next >= 0 && next < totalPages) {
        e.preventDefault();
        wheelCooldownRef.current = now;
        setPageIndex(next);
      }
    };

    const matchCountInRow = useMemo(() => {
      if (!hasSearch) return 0;
      let count = 0;
      for (const g of section.games) {
        if (matchedIds.has(g.id)) count++;
      }
      return count;
    }, [hasSearch, matchedIds, section.games]);

    return (
      <section
        ref={rowRef}
        className={`shelf-section material-${section.material} shelf-view-${viewMode}`}
        data-shelf-id={section.id}
      >
        <div className="shelf-header">
          <div className="shelf-title-wrap">
            <span className="shelf-icon" aria-hidden="true">
              {section.icon}
            </span>
            <div>
              <h3>{section.title}</h3>
              <p>{section.subtitle}</p>
            </div>
            <span className="shelf-count-badge">{t.shelfCasesCount(totalGames)}</span>
            {hasSearch && matchCountInRow > 0 && (
              <span className="shelf-match-badge">{t.searchMatch(matchCountInRow)}</span>
            )}
          </div>

          <div className="shelf-pagination">
            <span className="page-indicator">
              {t.shelfPageIndicator(pageIndex + 1, totalPages, pageSize)}
            </span>
            <button
              type="button"
              className="shelf-nav-btn"
              onClick={() => handlePageStep(-1)}
              disabled={pageIndex === 0}
              aria-label={t.shelfPrevPage}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="shelf-nav-btn"
              onClick={() => handlePageStep(1)}
              disabled={pageIndex >= totalPages - 1}
              aria-label={t.shelfNextPage}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="shelf-board-wrapper" onWheel={handleWheel}>
          <div className="shelf-cabinet-stage">
            <div className="shelf-cabinet-box">
              <div className="cabinet-crown-trim" aria-hidden="true" />

              <div className="shelf-cabinet-frame">
                <div
                  className="cabinet-pillar cabinet-pillar-end"
                  aria-hidden="true"
                />

                <div className="shelf-bays-row">
                  {bays.map((bayGames, bayIdx) => (
                    <React.Fragment
                      key={`${section.id}-bay-${pageIndex}-${bayIdx}`}
                    >
                      <div className="shelf-bay-compartment">
                        <div className="bay-downlight-glow" aria-hidden="true" />

                        <div className="shelf-bay-group">
                          <div className="bay-spines-cluster">
                            {bayGames.map((game) => {
                              const isMatch = matchedIds.has(game.id);
                              const isSweep = sweepingGameId === game.id;
                              return (
                                <div key={game.id} className="shelf-slot-cell">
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
                        </div>
                      </div>

                      {bayIdx < bays.length - 1 && (
                        <div
                          className="cabinet-pillar cabinet-divider"
                          aria-hidden="true"
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <div
                  className="cabinet-pillar cabinet-pillar-end"
                  aria-hidden="true"
                />
              </div>

              <div className="shelf-plank" aria-hidden="true">
                <div className="shelf-plank-top" />
                <div className="shelf-plank-front">
                  <div className="shelf-plank-trim" />
                </div>
                <div className="shelf-plank-shadow" />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  },
);

VirtualShelfRow.displayName = 'VirtualShelfRow';
