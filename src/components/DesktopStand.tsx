import React, { useEffect, useState } from 'react';
import type { OriginRect, SteamGame } from '../types/steam';
import {
  loadSteamProfile,
  triggerSteamProtocol,
  type SteamUserProfile,
} from '../services/steamDataService';
import { DiscCaseSlot } from './DiscCaseSlot';
import {
  DesktopHardwareWing,
  type HardwareActionToast,
} from './DesktopHardwareProps';

interface DesktopStandProps {
  pinnedGames: SteamGame[];
  searchQuery: string;
  matchedIds: Set<string>;
  sweepingGameId: string | null;
  selectedGameId: string | null;
  onSelectGame: (game: SteamGame, originRect: OriginRect) => void;
}

const TOTAL_SLOTS = 10;

function getSteamLevelTierClass(level: number | null): string {
  if (level === null || level < 10) return 'lvl-tier-0';
  if (level < 20) return 'lvl-tier-10';
  if (level < 30) return 'lvl-tier-20';
  if (level < 40) return 'lvl-tier-30';
  if (level < 50) return 'lvl-tier-40';
  if (level < 60) return 'lvl-tier-50';
  if (level < 70) return 'lvl-tier-60';
  if (level < 100) return 'lvl-tier-70';
  return 'lvl-tier-100';
}

/**
 * 顶层木柜桌面陈列区：
 * - 左侧：Steam Machine（点击进入大屏模式）+ Steam Frame（点击启动 SteamVR）
 * - 正中 C 位：10 槽位黑色 3D 立式桌面收纳底座（最近在玩）
 * - 右侧：Steam Controller + Xbox 精英 2 + DualSense Edge（点击进入 Steam 手柄设置）
 * - 所有硬件与底座均直接坐落在下方胡桃木收藏柜的实体顶面上
 */
export const DesktopStand: React.FC<DesktopStandProps> = ({
  pinnedGames,
  searchQuery,
  matchedIds,
  sweepingGameId,
  selectedGameId,
  onSelectGame,
}) => {
  const [hwToast, setHwToast] = useState<HardwareActionToast | null>(null);
  const [profile, setProfile] = useState<SteamUserProfile | null>(null);
  const [avatarSrc, setAvatarSrc] = useState<string>('/__steam_avatar__');

  useEffect(() => {
    let alive = true;
    loadSteamProfile().then((p) => {
      if (!alive) return;
      setProfile(p);
      setAvatarSrc(p.avatarUrl || '/__steam_avatar__');
    });
    return () => {
      alive = false;
    };
  }, []);
  const hasSearch = searchQuery.trim().length > 0;
  const slots = Array.from({ length: TOTAL_SLOTS }, (_, idx) => {
    return pinnedGames[idx] ?? null;
  });

  const handleHardwareAction = (info: HardwareActionToast) => {
    setHwToast(info);
    window.setTimeout(() => {
      setHwToast((curr) => (curr === info ? null : curr));
    }, 3200);
  };

  return (
    <section
      className="desktop-stand-section"
      aria-label="木柜桌面陈列：主机、VR、最近在玩底座与专业手柄"
    >
      <div className="stand-header-meta">
        <div className="stand-title-group">
          <span className="stand-live-dot" />
          <h2>最近在玩 · DESKTOP 10-SLOT STAND</h2>
          <span className="stand-slot-counter">
            {Math.min(pinnedGames.length, TOTAL_SLOTS)} / {TOTAL_SLOTS} 槽位已入列
          </span>
          {hwToast && (
            <span className="hw-action-pill">
              ⚡ {hwToast.label} ({hwToast.protocolUrl})
            </span>
          )}
        </div>
        <span className="stand-hint">
          左侧点击主机/VR 快捷启动 · 右侧点击手柄进入控制器设置
        </span>
      </div>

      {/* 三段式木柜桌面陈列舞台：左（主机+VR） · 中（10槽底座） · 右（三款手柄） */}
      <div className="cabinet-tabletop-stage">
        <div className="cabinet-tabletop-items">
          {/* 左侧：Steam Machine & Steam Frame */}
          <DesktopHardwareWing side="left" onAction={handleHardwareAction} />

          {/* 正中 C 位：10 槽位黑色 3D 立式桌面收纳底座 */}
          <div className="stand-stage-perspective">
            <div className="stand-chassis">
              <div className="stand-slots-grid">
                {slots.map((game, idx) => {
                  const isMatch = game ? matchedIds.has(game.id) : false;
                  const isSweep = game ? sweepingGameId === game.id : false;

                  return (
                    <div key={`stand-slot-${idx}`} className="stand-slot-bay">
                      <div className="slot-divider-fin" aria-hidden="true" />

                      <div className="slot-recess-cavity">
                        {game ? (
                          <DiscCaseSlot
                            game={game}
                            variant="stand"
                            forcePeek={(hasSearch && isMatch) || isSweep}
                            dimmed={hasSearch && !isMatch && !isSweep}
                            isSelected={selectedGameId === game.id}
                            onSelect={onSelectGame}
                          />
                        ) : (
                          <div
                            className="empty-slot-groove"
                            aria-label={`空槽位 ${idx + 1}`}
                          >
                            <span className="empty-slot-num">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="empty-slot-label">EMPTY</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div className="slot-divider-fin end-fin" aria-hidden="true" />
              </div>

              <div className="stand-front-apron">
                <div className="stand-apron-led-line" />
                <div className="stand-steam-emboss" aria-label="STEAM">
                  STEAM
                </div>

                {/* 右下角立体金属镶嵌铭牌：Steam 头像 + ID + 等级徽章 */}
                {profile && (
                  <button
                    type="button"
                    className="stand-profile-plaque"
                    onClick={() => {
                      triggerSteamProtocol('steam://url/SteamIDMyProfile');
                      handleHardwareAction({
                        label: `正在打开 ${profile.personaName} 的 Steam 个人资料`,
                        protocolUrl: 'steam://url/SteamIDMyProfile',
                      });
                    }}
                    title={`${profile.personaName}${profile.level !== null ? ` · Steam 等级 ${profile.level}` : ''} · 点击打开个人资料`}
                  >
                    <span className="plaque-rivet plaque-rivet-tl" aria-hidden="true" />
                    <span className="plaque-rivet plaque-rivet-br" aria-hidden="true" />
                    <span className="plaque-avatar-frame">
                      <img
                        src={avatarSrc}
                        alt={profile.personaName}
                        className="plaque-avatar-img"
                        draggable={false}
                        onError={() => {
                          if (
                            profile.avatarFallbackUrl &&
                            avatarSrc !== profile.avatarFallbackUrl
                          ) {
                            setAvatarSrc(profile.avatarFallbackUrl);
                          }
                        }}
                      />
                      <span className="plaque-avatar-glass" aria-hidden="true" />
                    </span>
                    <span className="plaque-identity">
                      <span className="plaque-steam-id">{profile.personaName}</span>
                    </span>
                    {profile.level !== null && (
                      <span
                        className={`plaque-level-badge ${getSteamLevelTierClass(profile.level)}`}
                        aria-label={`Steam 等级 ${profile.level}`}
                      >
                        <span className="plaque-level-num">{profile.level}</span>
                      </span>
                    )}
                  </button>
                )}

                <div className="stand-apron-feet" aria-hidden="true">
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>

          {/* 右侧：Steam Controller + Xbox 精英 2 + DualSense Edge */}
          <DesktopHardwareWing side="right" onAction={handleHardwareAction} />
        </div>

        {/* 胡桃木收藏柜实体顶面（无缝衔接下方 AllGamesWall 木柜，所有摆件稳稳放在柜面上） */}
        <div className="cabinet-wood-tabletop" aria-hidden="true">
          <div className="cabinet-tabletop-deck" />
          <div className="cabinet-tabletop-edge" />
        </div>
      </div>
    </section>
  );
};
