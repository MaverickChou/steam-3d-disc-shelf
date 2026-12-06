import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, BookOpen, X, ImagePlus, Tag } from 'lucide-react';
import type {
  CaseInteractionState,
  OriginRect,
  SteamGame,
} from '../types/steam';
import { SteamIcon } from './SteamIcon';
import { SteamDiscBox3D } from './SteamDiscBox3D';
import { getDisplayTitle, useI18n } from '../i18n';
import { useCustomization } from '../contexts/CustomizationContext';
import {
  resolveCaseAppearance,
  type CaseFormat,
  type CustomArtSlot,
  type EditionSkin,
} from '../services/customizationStore';

interface InspectStageProps {
  game: SteamGame | null;
  originRect: OriginRect | null;
  stageState: Extract<CaseInteractionState, 'inspect' | 'opened'>;
  onToggleOpen: () => void;
  onSetInspect: () => void;
  onClose: () => void;
  onLaunchGame: (game: SteamGame) => void;
}

type FlightPhase = 'pulling-out' | 'idle' | 'closing-lid' | 'putting-back';


/**
 * 中央特写舞台（复用统一的 SteamDiscBox3D，支持 FLIP 双向空间飞出/飞回 + 严格点击事件隔离）
 */
export const InspectStage: React.FC<InspectStageProps> = ({
  game,
  originRect,
  stageState,
  onToggleOpen,
  onSetInspect,
  onClose,
  onLaunchGame,
}) => {
  const { lang, t } = useI18n();
  const {
    caseOverrides,
    updateCaseOverride,
    setCustomArt,
    clearCustomArt,
    resetCaseOverride,
  } = useCustomization();
  const [flightPhase, setFlightPhase] = useState<FlightPhase>('pulling-out');
  const [rotY, setRotY] = useState(85);
  const [rotX, setRotX] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [isZooming, setIsZooming] = useState(false);
  const [artDrawerOpen, setArtDrawerOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [discSpinningFast, setDiscSpinningFast] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const rafIdsRef = useRef<number[]>([]);
  const isPuttingBackRef = useRef(false);

  const dragRef = useRef({
    active: false,
    startedOnCase: false,
    startX: 0,
    startY: 0,
    startRotY: 0,
    startRotX: 0,
    movedDistance: 0,
  });

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    rafIdsRef.current.forEach((id) => window.cancelAnimationFrame(id));
    rafIdsRef.current = [];
  }, []);

  const flightVector = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

    if (!originRect) {
      return { dx: 0, dy: 140, scale: 0.56 };
    }

    const originCenterX = originRect.left + originRect.width / 2;
    const originCenterY = originRect.top + originRect.height / 2;
    const dx = originCenterX - vw / 2;
    const dy = originCenterY - vh / 2;
    const scale = Math.max(
      0.42,
      Math.min(0.68, originRect.height / parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--case-h'))),
    );
    return { dx, dy, scale };
  }, [originRect]);

  useEffect(() => {
    if (!game) return;
    clearScheduled();
    isPuttingBackRef.current = false;
    setDiscSpinningFast(false);

    // 帧 0：贴合原卡槽位置与书脊朝前姿态（rotateY(90deg) 与架上 100% 衔接）
    setFlightPhase('pulling-out');
    setRotY(90);
    setRotX(0);
    setZoom(1);
    setIsZooming(false);

    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        setFlightPhase('idle');
        setRotY(0);
        setRotX(2);
      });
      rafIdsRef.current.push(raf2);
    });
    rafIdsRef.current.push(raf1);

    return () => {
      clearScheduled();
    };
  }, [game?.id, clearScheduled]);

  useEffect(() => {
    if (stageState === 'opened' && flightPhase === 'idle') {
      setRotY(0);
      setRotX(2);
    }
  }, [stageState, flightPhase]);

  const handlePutBack = useCallback(() => {
    if (isPuttingBackRef.current) return;
    isPuttingBackRef.current = true;
    clearScheduled();

    const startReturnFlight = () => {
      setFlightPhase('putting-back');
      setRotY(90);
      setRotX(0);

      const doneTimer = window.setTimeout(() => {
        isPuttingBackRef.current = false;
        onClose();
      }, 430);
      timersRef.current.push(doneTimer);
    };

    if (stageState === 'opened') {
      setFlightPhase('closing-lid');
      onSetInspect();
      const closeLidTimer = window.setTimeout(startReturnFlight, 250);
      timersRef.current.push(closeLidTimer);
    } else {
      startReturnFlight();
    }
  }, [clearScheduled, onClose, onSetInspect, stageState]);

  useEffect(() => {
    if (!game) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handlePutBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game, handlePutBack]);

  // 鼠标滚轮平滑缩放（非 passive 监听以阻止底层书墙跟随滚动）
  useEffect(() => {
    const el = viewportRef.current;
    if (!game || !el) return;
    const handleWheel = (e: WheelEvent) => {
      if (flightPhase !== 'idle') return;
      e.preventDefault();
      e.stopPropagation();
      const delta = -e.deltaY * 0.0012;
      setIsZooming(true);
      setZoom((prev) => {
        const next = prev + delta;
        return Math.max(0.65, Math.min(1.9, Number(next.toFixed(3))));
      });
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      zoomTimerRef.current = window.setTimeout(() => {
        setIsZooming(false);
      }, 200);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    };
  }, [game, flightPhase]);

  if (!game) return null;

  const isOpened = stageState === 'opened';
  const isAtOrigin =
    flightPhase === 'pulling-out' || flightPhase === 'putting-back';

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flightPhase !== 'idle') return;
    if ((e.target as HTMLElement).closest('button')) return;

    const targetEl = e.target as HTMLElement;
    const startedOnCase = Boolean(targetEl.closest('.hero-case-assembly'));

    if (isOpened) {
      if (!startedOnCase) {
        handlePutBack();
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      active: true,
      startedOnCase,
      startX: e.clientX,
      startY: e.clientY,
      startRotY: rotY,
      startRotX: rotX,
      movedDistance: 0,
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || isOpened || flightPhase !== 'idle') return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    dragRef.current.movedDistance = Math.hypot(dx, dy);

    if (dragRef.current.movedDistance >= 3) {
      setRotY(dragRef.current.startRotY + dx * 0.62);
      setRotX(
        Math.max(-24, Math.min(24, dragRef.current.startRotX - dy * 0.25)),
      );
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasClick = dragRef.current.movedDistance < 5;
    const startedOnCase = dragRef.current.startedOnCase;
    dragRef.current.active = false;
    setIsDragging(false);

    if (!wasClick || flightPhase !== 'idle') return;

    if (startedOnCase && !isOpened) {
      onToggleOpen();
    } else if (!startedOnCase) {
      handlePutBack();
    }
  };

  const handleTriggerLaunch = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDiscSpinningFast(true);
    onLaunchGame(game);
    const t = window.setTimeout(() => {
      setDiscSpinningFast(false);
    }, 3200);
    timersRef.current.push(t);
  };

  const normRotY = ((rotY % 360) + 360) % 360;
  const isViewingBack = normRotY > 90 && normRotY < 270;
  const displayTitle = getDisplayTitle(game, lang);
  const { caseFormat, editionSkin, isDelisted, customArt } =
    resolveCaseAppearance(game, caseOverrides);
  const hasCustomOverride = Boolean(caseOverrides[game.appid]);

  const artSlots: Array<{ id: CustomArtSlot; label: string; hasArt: boolean }> = [
    { id: 'front', label: t.customArtFront, hasArt: Boolean(customArt.front) },
    { id: 'spine', label: t.customArtSpine, hasArt: Boolean(customArt.spine) },
    { id: 'back', label: t.customArtBack, hasArt: Boolean(customArt.back) },
  ];

  const formatOptions: Array<{ id: CaseFormat; label: string }> = [
    { id: 'bluray', label: t.formatBluray },
    { id: 'dvd', label: t.formatDvd },
    { id: 'cd', label: t.formatCd },
  ];

  const editionOptions: Array<{ id: EditionSkin; label: string }> = [
    { id: 'standard', label: t.editionStandard },
    { id: 'steelbook', label: t.editionSteelbook },
    { id: 'deluxe', label: t.editionDeluxe },
    { id: 'collector', label: t.editionCollector },
  ];

  return (
    <div
      className={`inspect-overlay ${isOpened ? 'state-opened' : 'state-inspect'} phase-${flightPhase}`}
      role="dialog"
      aria-modal="true"
      aria-label={t.inspectDialogAria(displayTitle)}
    >
      <div
        className={`inspect-backdrop ${isAtOrigin ? 'is-hidden' : ''}`}
        onClick={handlePutBack}
        aria-hidden="true"
      />

      <div
        className={`inspect-top-bar ${isAtOrigin ? 'is-fading' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inspect-breadcrumb">
          <SteamIcon size={16} className="text-steam-blue" />
          <span className="inspect-crumb-title">{displayTitle}</span>
          <span className="inspect-crumb-appid">APPID {game.appid}</span>
        </div>

        <div className="inspect-top-actions">
          {!isOpened ? (
            <>
              <button
                type="button"
                className="inspect-mini-btn"
                onClick={() => {
                  setRotY(isViewingBack ? 0 : 180);
                  setRotX(isViewingBack ? 2 : 0);
                }}
              >
                {isViewingBack ? t.inspectViewFront : t.inspectViewBack}
              </button>
              <button
                type="button"
                className="inspect-mini-btn"
                onClick={() => {
                  setRotY(0);
                  setRotX(2);
                  setZoom(1);
                }}
                title={t.inspectResetTitle}
              >
                <RotateCcw size={14} />
                {t.inspectReset}
              </button>
              <button
                type="button"
                className="inspect-mini-btn primary"
                onClick={onToggleOpen}
              >
                <BookOpen size={14} />
                {t.inspectOpenCase}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="inspect-mini-btn"
              onClick={onToggleOpen}
            >
              {t.inspectCloseCase}
            </button>
          )}
          <button
            type="button"
            className="inspect-mini-btn close-btn"
            onClick={handlePutBack}
            aria-label={t.inspectPutBackAria}
          >
            <X size={15} />
            {t.inspectPutBack}
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`inspect-stage-viewport ${isDragging ? 'is-dragging' : ''}`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
      >
        <div
          className={`hero-flight-rig phase-${flightPhase} ${isZooming ? 'is-zooming' : ''}`}
          style={
            {
              '--flight-dx': `${flightVector.dx}px`,
              '--flight-dy': `${flightVector.dy}px`,
              '--flight-scale': flightVector.scale,
              '--inspect-zoom': zoom,
            } as React.CSSProperties
          }
        >
          <SteamDiscBox3D
            key={game.id}
            game={game}
            mode="hero"
            isOpened={isOpened}
            discSpinningFast={discSpinningFast}
            onCloseLid={() => {
              if (flightPhase === 'idle') onToggleOpen();
            }}
            onTriggerLaunch={handleTriggerLaunch}
            className={`${
              isDragging || flightPhase === 'pulling-out' ? 'no-transition' : ''
            } phase-${flightPhase}`}
            style={
              {
                '--case-rot-y': `${rotY}deg`,
                '--case-rot-x': `${rotX}deg`,
              } as React.CSSProperties
            }
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      </div>

      <div
        className={`inspect-bottom-hint ${isAtOrigin ? 'is-fading' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {artDrawerOpen && (
          <div className="custom-art-drawer">
            {artSlots.map((slot) => (
              <div key={slot.id} className="custom-art-slot-item">
                <label className="custom-art-upload-btn">
                  <ImagePlus size={13} />
                  <span>{slot.label}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void setCustomArt(game.appid, slot.id, file);
                      e.target.value = '';
                    }}
                  />
                </label>
                {slot.hasArt && (
                  <button
                    type="button"
                    className="custom-art-clear-btn"
                    onClick={() => void clearCustomArt(game.appid, slot.id)}
                  >
                    {t.customArtClear}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="inspect-appearance-bar">
          <div className="appearance-pill-group">
            <span className="appearance-group-tag">{t.caseFormatLabel}</span>
            {formatOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`appearance-chip ${caseFormat === opt.id ? 'is-active' : ''}`}
                onClick={() => updateCaseOverride(game.appid, { caseFormat: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="appearance-pill-group">
            <span className="appearance-group-tag">{t.editionSkinLabel}</span>
            {editionOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`appearance-chip ${editionSkin === opt.id ? 'is-active' : ''}`}
                onClick={() => updateCaseOverride(game.appid, { editionSkin: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`appearance-chip ${isDelisted ? 'is-delisted-active' : ''}`}
            onClick={() => updateCaseOverride(game.appid, { isDelisted: !isDelisted })}
          >
            <Tag size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
            {t.delistedToggle}
          </button>

          <button
            type="button"
            className={`appearance-chip ${artDrawerOpen ? 'is-active' : ''}`}
            onClick={() => setArtDrawerOpen((v) => !v)}
          >
            <ImagePlus size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
            {t.customArtBtn}
          </button>

          {hasCustomOverride && (
            <button
              type="button"
              className="appearance-chip is-reset"
              onClick={() => resetCaseOverride(game.appid)}
            >
              {t.appearanceResetAuto}
            </button>
          )}
        </div>

        {!isOpened ? (
          <span>{t.inspectHintClosed}</span>
        ) : (
          <span>{t.inspectHintOpened}</span>
        )}
      </div>
    </div>
  );
};
