import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CaseInteractionState,
  OriginRect,
  QuickFilterTag,
  ShelfViewMode,
  SteamGame,
} from './types/steam';
import {
  buildShelfSections,
  getAvailableCollections,
  matchesQuickFilter,
  matchesSearchQuery,
  steamDataService,
} from './services/steamDataService';
import {
  FloatingToolbar,
  type ShelfLayoutMode,
} from './components/FloatingToolbar';
import { DesktopStand } from './components/DesktopStand';
import { AllGamesWall } from './components/AllGamesWall';
import { VirtualShelfRow } from './components/VirtualShelfRow';
import { InspectStage } from './components/InspectStage';
import { LaunchToast } from './components/LaunchToast';
import { CollectionStatsModal } from './components/CollectionStatsModal';
import { useI18n } from './i18n';
import { useCustomization } from './contexts/CustomizationContext';
import { soundEffects } from './services/soundEffects';

export const App: React.FC = () => {
  const { t } = useI18n();
  const { roomTheme } = useCustomization();
  const [library, setLibrary] = useState<SteamGame[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<QuickFilterTag>('all');
  const [layoutMode, setLayoutMode] = useState<ShelfLayoutMode>('wall');
  const [selectedCollection, setSelectedCollection] = useState('');
  const [shelfViewMode, setShelfViewMode] = useState<ShelfViewMode>('spine');
  const [statsOpen, setStatsOpen] = useState(false);

  // 四段式状态机中的活跃特写对象、起始卡槽坐标（FLIP）与阶段
  const [selectedGame, setSelectedGame] = useState<SteamGame | null>(null);
  const [selectedOriginRect, setSelectedOriginRect] =
    useState<OriginRect | null>(null);
  const [stageState, setStageState] = useState<
    Extract<CaseInteractionState, 'inspect' | 'opened'>
  >('inspect');

  // 随机抽一盒动画状态
  const [isRandomizing, setIsRandomizing] = useState(false);
  const [sweepingGameId, setSweepingGameId] = useState<string | null>(null);
  const randomTimersRef = useRef<number[]>([]);

  // 启动反馈提示
  const [launchInfo, setLaunchInfo] = useState<{
    game: SteamGame;
    protocolUrl: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // 从独立服务层加载 1000+ Steam 游戏库
  useEffect(() => {
    let mounted = true;
    steamDataService.loadLibrary().then((games) => {
      if (mounted) {
        setLibrary(games);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // 清理定时器
  useEffect(() => {
    return () => {
      randomTimersRef.current.forEach((t) => window.clearTimeout(t));
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const availableCollections = useMemo(() => {
    if (loading) return [];
    return getAvailableCollections();
  }, [loading]);

  // 1. 按快捷筛选标签 +（墙模式下可选）Steam 自定义分类过滤
  const filteredGames = useMemo(() => {
    return library.filter((game) => {
      if (!matchesQuickFilter(game, activeFilter)) return false;
      if (
        layoutMode === 'wall' &&
        selectedCollection &&
        !game.collections.includes(selectedCollection)
      ) {
        return false;
      }
      return true;
    });
  }, [library, activeFilter, layoutMode, selectedCollection]);

  // 2. 实时搜索命中集合（命中盒子在架子上高亮并自动 peek，其余变暗）
  const matchedIds = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return new Set<string>();
    const set = new Set<string>();
    for (const g of filteredGames) {
      if (matchesSearchQuery(g, q)) {
        set.add(g.id);
      }
    }
    return set;
  }, [filteredGames, searchQuery]);

  // 3. 顶层 10 槽位立式收纳底座游戏（保留最多 8-10 个最近在玩，不足 10 个显示真实空槽位）
  const pinnedStandGames = useMemo(() => {
    const pinned = filteredGames.filter((g) => g.isPinnedRecent).slice(0, 10);
    if (pinned.length > 0 || (activeFilter === 'all' && !selectedCollection)) {
      return pinned;
    }
    return filteredGames.slice(0, 8);
  }, [filteredGames, activeFilter, selectedCollection]);

  // 4. 按分类展示模式：构建全部真实 Steam 自定义分类展柜
  const shelfSections = useMemo(() => {
    if (layoutMode !== 'collections') return [];
    return buildShelfSections(filteredGames);
  }, [filteredGames, layoutMode]);

  const handleJumpToSection = useCallback((sectionId: string) => {
    const el = document.querySelector(`[data-shelf-id="${sectionId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);
  const handleSelectGame = useCallback(
    (game: SteamGame, originRect: OriginRect) => {
      soundEffects.playSlideOut();
      setSelectedOriginRect(originRect);
      setSelectedGame(game);
      setStageState('inspect');
    },
    [],
  );

  // 第二次点击盒子：inspect <-> opened（前盖绕左侧合页轴翻开 -135deg）
  const handleToggleOpen = useCallback(() => {
    setStageState((prev) => {
      const next = prev === 'inspect' ? 'opened' : 'inspect';
      if (next === 'opened') soundEffects.playCaseOpen();
      else soundEffects.playCaseClose();
      return next;
    });
  }, []);

  // 仅合上盖子回到 inspect（供放回流程先合盖使用）
  const handleSetInspect = useCallback(() => {
    soundEffects.playCaseClose();
    setStageState('inspect');
  }, []);

  // 飞回原卡槽动画完成后销毁舞台并恢复架上卡槽显示
  const handleCloseStage = useCallback(() => {
    soundEffects.playSlotThud();
    setSelectedGame(null);
    setSelectedOriginRect(null);
    setStageState('inspect');
  }, []);

  // 启动游戏反馈（调用预留的 steam://rungameid/{appid} 接口）
  const handleLaunchGame = useCallback((game: SteamGame) => {
    soundEffects.playDiscSpin();
    const res = steamDataService.launchGame(game);
    setLaunchInfo({ game, protocolUrl: res.protocolUrl });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setLaunchInfo(null);
    }, 5200);
  }, []);

  // 🎲 随机抽一盒：镜头快速扫过书脊并随机抽出一盒飞到中央开盒
  const handleRandomPick = useCallback(() => {
    if (isRandomizing || filteredGames.length === 0) return;

    // 清理可能残留的定时器
    randomTimersRef.current.forEach((t) => window.clearTimeout(t));
    randomTimersRef.current = [];

    setSelectedGame(null);
    setIsRandomizing(true);

    // 优先在真实的精选游戏及靠前可见游戏里采样扫掠路径，确保视觉冲击力强
    const sweepPool =
      pinnedStandGames.length >= 4
        ? [
            ...pinnedStandGames,
            ...filteredGames.filter((g) => !g.isMockClone).slice(0, 14),
          ]
        : filteredGames.slice(0, 24);

    const uniquePool = Array.from(
      new Map(sweepPool.map((g) => [g.id, g])).values(),
    );

    const steps = Math.min(9, uniquePool.length);
    const chosenIndex = Math.floor(Math.random() * uniquePool.length);
    const winner = uniquePool[chosenIndex];

    // 构造快速扫掠序列，最后落点在 winner
    const sequence: SteamGame[] = [];
    for (let i = 0; i < steps - 1; i++) {
      const idx = (chosenIndex + i * 3 + 1) % uniquePool.length;
      sequence.push(uniquePool[idx]);
    }
    sequence.push(winner);

    let elapsed = 0;
    sequence.forEach((item, idx) => {
      const interval = 95 + idx * 24; // 越来越慢，模拟轮盘减速锁定感
      const timer = window.setTimeout(() => {
        setSweepingGameId(item.id);
      }, elapsed);
      randomTimersRef.current.push(timer);
      elapsed += interval;
    });

    // 锁定后查询其 DOM 卡槽位置并飞到中央 inspect
    const flyTimer = window.setTimeout(() => {
      const slotEl = document.querySelector(
        `[data-game-id="${winner.id}"]`,
      ) as HTMLElement | null;
      if (slotEl) {
        const rect = slotEl.getBoundingClientRect();
        setSelectedOriginRect({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        });
      } else {
        setSelectedOriginRect(null);
      }
      setSweepingGameId(null);
      setSelectedGame(winner);
      setStageState('inspect');
    }, elapsed + 160);
    randomTimersRef.current.push(flyTimer);

    // 短暂停顿展示正面封面后自动翻盖开盒
    const openTimer = window.setTimeout(() => {
      setStageState('opened');
      setIsRandomizing(false);
    }, elapsed + 780);
    randomTimersRef.current.push(openTimer);
  }, [filteredGames, isRandomizing, pinnedStandGames]);

  return (
    <div
      className="steam-room-app"
      data-shelf-material={roomTheme.shelfMaterial}
      data-room-light={roomTheme.roomLight}
    >
      {/* 环境深海蓝微光背景 */}
      <div className="room-ambient-backdrop" aria-hidden="true" />

      {/* 顶部悬浮工具栏 */}
      <FloatingToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        selectedCollection={selectedCollection}
        onCollectionChange={setSelectedCollection}
        collections={availableCollections}
        shelfViewMode={shelfViewMode}
        onShelfViewModeChange={setShelfViewMode}
        totalCount={library.length}
        filteredCount={filteredGames.length}
        searchMatchCount={matchedIds.size}
        isRandomizing={isRandomizing}
        onRandomPick={handleRandomPick}
        onOpenStats={() => setStatsOpen(true)}
      />

      <main className="room-main-content">
        {loading ? (
          <div className="room-loading-state">
            <div className="loading-spinner" />
            <p>{t.loadingLibrary}</p>
          </div>
        ) : (
          <>
            {layoutMode === 'wall' ? (
              <>
                {/* 顶层 C 位：10 槽位黑色 3D 立式桌面收纳底座（最近在玩） */}
                <DesktopStand
                  pinnedGames={pinnedStandGames}
                  searchQuery={searchQuery}
                  matchedIds={matchedIds}
                  sweepingGameId={sweepingGameId}
                  selectedGameId={selectedGame?.id ?? null}
                  onSelectGame={handleSelectGame}
                />

                {/* 紧挨顶层底座的整面无分类标题 3D 游戏光盘墙（一眼望去全是游戏） */}
                <div className="shelves-wall">
                  {filteredGames.length === 0 ? (
                    <div className="empty-wall-state">
                      <p>{t.emptyWall}</p>
                      <button
                        type="button"
                        className="reset-filter-btn"
                        onClick={() => {
                          setActiveFilter('all');
                          setSelectedCollection('');
                          setSearchQuery('');
                        }}
                      >
                        {t.resetFilters}
                      </button>
                    </div>
                  ) : (
                    <AllGamesWall
                      games={filteredGames}
                      viewMode={shelfViewMode}
                      searchQuery={searchQuery}
                      matchedIds={matchedIds}
                      sweepingGameId={sweepingGameId}
                      selectedGameId={selectedGame?.id ?? null}
                      onSelectGame={handleSelectGame}
                    />
                  )}
                </div>
              </>
            ) : (
              /* 按分类展示界面：顶部分类快速跳转目录 + 全部真实 Steam 自定义分类 3D 展示柜 */
              <div className="collections-page">
                <nav
                  className="collections-jump-nav"
                  aria-label={t.collectionsJumpAria}
                >
                  <div className="jump-nav-header">
                    <span>{t.collectionsCatalog}</span>
                    <strong>{t.collectionsCount(shelfSections.length)}</strong>
                  </div>
                  <div className="jump-nav-pills">
                    {shelfSections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        className="jump-pill"
                        onClick={() => handleJumpToSection(sec.id)}
                      >
                        <span>{sec.icon}</span>
                        <span>{sec.title}</span>
                        <span className="jump-pill-count">
                          {sec.games.length}
                        </span>
                      </button>
                    ))}
                  </div>
                </nav>

                <div className="shelves-wall">
                  {shelfSections.length === 0 ? (
                    <div className="empty-wall-state">
                      <p>{t.emptyCollections}</p>
                      <button
                        type="button"
                        className="reset-filter-btn"
                        onClick={() => {
                          setActiveFilter('all');
                          setSearchQuery('');
                        }}
                      >
                        {t.resetFilters}
                      </button>
                    </div>
                  ) : (
                    shelfSections.map((section) => (
                      <VirtualShelfRow
                        key={section.id}
                        section={section}
                        viewMode={shelfViewMode}
                        searchQuery={searchQuery}
                        matchedIds={matchedIds}
                        sweepingGameId={sweepingGameId}
                        selectedGameId={selectedGame?.id ?? null}
                        onSelectGame={handleSelectGame}
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* 中央特写舞台（FLIP 双向飞出/飞回 + inspect 360° 端详 & opened 翻盖开盒） */}
      <InspectStage
        game={selectedGame}
        originRect={selectedOriginRect}
        stageState={stageState}
        onToggleOpen={handleToggleOpen}
        onSetInspect={handleSetInspect}
        onClose={handleCloseStage}
        onLaunchGame={handleLaunchGame}
      />

      {/* 收藏统计展板 + 2K/4K 高清海报导出 */}
      <CollectionStatsModal
        open={statsOpen}
        games={library}
        onClose={() => setStatsOpen(false)}
      />

      {/* 光驱启动反馈条 */}
      <LaunchToast
        launchInfo={launchInfo}
        onDismiss={() => setLaunchInfo(null)}
      />
    </div>
  );
};

export default App;
