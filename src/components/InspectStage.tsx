import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, BookOpen, X } from 'lucide-react';
import type {
  CaseInteractionState,
  OriginRect,
  SteamGame,
} from '../types/steam';
import { SteamIcon } from './SteamIcon';
import { SteamDiscBox3D } from './SteamDiscBox3D';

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
  const [flightPhase, setFlightPhase] = useState<FlightPhase>('pulling-out');
  const [rotY, setRotY] = useState(85);
  const [rotX, setRotX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [discSpinningFast, setDiscSpinningFast] = useState(false);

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

  return (
    <div
      className={`inspect-overlay ${isOpened ? 'state-opened' : 'state-inspect'} phase-${flightPhase}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${game.title} 3D 光盘盒详情`}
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
          <span className="inspect-crumb-title">{game.title}</span>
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
                {isViewingBack ? '查看正面' : '查看背面'}
              </button>
              <button
                type="button"
                className="inspect-mini-btn"
                onClick={() => {
                  setRotY(0);
                  setRotX(2);
                }}
                title="重置视角"
              >
                <RotateCcw size={14} />
                回正
              </button>
              <button
                type="button"
                className="inspect-mini-btn primary"
                onClick={onToggleOpen}
              >
                <BookOpen size={14} />
                翻盖开盒
              </button>
            </>
          ) : (
            <button
              type="button"
              className="inspect-mini-btn"
              onClick={onToggleOpen}
            >
              合上盒子
            </button>
          )}
          <button
            type="button"
            className="inspect-mini-btn close-btn"
            onClick={handlePutBack}
            aria-label="放回架子"
          >
            <X size={15} />
            放回
          </button>
        </div>
      </div>

      <div
        className={`inspect-stage-viewport ${isDragging ? 'is-dragging' : ''}`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
      >
        <div
          className={`hero-flight-rig phase-${flightPhase}`}
          style={
            {
              '--flight-dx': `${flightVector.dx}px`,
              '--flight-dy': `${flightVector.dy}px`,
              '--flight-scale': flightVector.scale,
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
        {!isOpened ? (
          <span>
            点击盒子打开 · 左右拖拽 360° 旋转查看书脊与封底 · 点击空白处放回
          </span>
        ) : (
          <span>
            点击左内页合盖 · 点击右侧光盘或启动按钮运行游戏 · 点击空白处放回架子
          </span>
        )}
      </div>
    </div>
  );
};
