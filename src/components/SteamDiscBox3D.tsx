import React, { useState } from 'react';
import {
  Play,
  Trophy,
  Clock,
  Calendar,
  Disc3,
} from 'lucide-react';
import type { SteamGame } from '../types/steam';
import { isPerfectGame } from '../services/steamDataService';
import { getDisplayTitle, getSecondaryTitle, useI18n } from '../i18n';
import { useCustomization } from '../contexts/CustomizationContext';
import { resolveCaseAppearance } from '../services/customizationStore';
import { SteamIcon } from './SteamIcon';

interface LogoBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

const FULL_LOGO: LogoBounds = { left: 0, top: 0, width: 1, height: 1 };
const measuredLogos = new Map<string, LogoBounds | null>();

function getLogoBounds(image: HTMLImageElement): LogoBounds | null {
  // A small sample is enough to find the printed area without processing the original texture.
  const scale = Math.min(1, 160 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  const width = Math.max(1, Math.ceil(image.naturalWidth * scale));
  const height = Math.max(1, Math.ceil(image.naturalHeight * scale));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return FULL_LOGO;
  let pixels: Uint8ClampedArray;
  try {
    context.drawImage(image, 0, 0, width, height);
    pixels = context.getImageData(0, 0, width, height).data;
  } catch {
    return FULL_LOGO;
  }
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] < 16) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return null;

  const paddedLeft = Math.max(0, left - 1);
  const paddedTop = Math.max(0, top - 1);
  return {
    left: paddedLeft / width,
    top: paddedTop / height,
    width: (Math.min(width, right + 2) - paddedLeft) / width,
    height: (Math.min(height, bottom + 2) - paddedTop) / height,
  };
}

export interface SteamDiscBox3DProps {
  game: SteamGame;
  /**
   * 'hero': Full interactive 3D Blu-ray case in InspectStage (all 6 faces + inside manual + laser disc tray)
   * 'slot': Lightweight shelf/stand instance using the exact same 3D geometry, Steam header, plastic bezel, spine & badge
   */
  mode: 'hero' | 'slot';
  showFront?: boolean;
  /** Whether the front lid is hinged open (-135deg) — hero mode only */
  isOpened?: boolean;
  /** Whether the laser disc is spinning fast — hero mode only */
  discSpinningFast?: boolean;
  /** Click handler on the left inside manual page to close lid — hero mode only */
  onCloseLid?: () => void;
  /** Click handler on disc or launch button — hero mode only */
  onTriggerLaunch?: (e: React.MouseEvent) => void;
  /** Additional className applied to the assembly root */
  className?: string;
  /** Inline CSS custom properties / styles */
  style?: React.CSSProperties;
  /** Click handler on the 3D assembly root */
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

/**
 * 统一的 Steam 3D 实体蓝光光盘盒核心组件（架上与中央预览 100% 复用同一套 3D 几何与视觉规范）
 * - 尺寸基准：300px × 438px × 46px（架上通过统一 scale 缩放，确保顶标高度、蓝光塑料边框与书脊排版完全一致）
 * - 正面和书脊共享同一张折叠封套，蓝色盒壳和 Steam 标条沿盒角对齐。
 */
export const SteamDiscBox3D: React.FC<SteamDiscBox3DProps> = React.memo(
  ({
    game,
    mode,
    showFront = true,
    isOpened = false,
    discSpinningFast = false,
    onCloseLid,
    onTriggerLaunch,
    className = '',
    style,
    onClick,
  }) => {
    const { lang, t } = useI18n();
    const { caseOverrides } = useCustomization();
    const { caseFormat, editionSkin, isDelisted, customArt } =
      resolveCaseAppearance(game, caseOverrides);
    const [failedCoverUrl, setFailedCoverUrl] = useState<string>();
    const [failedHeaderUrl, setFailedHeaderUrl] = useState<string>();
    const [logoWithoutCors, setLogoWithoutCors] = useState<string>();
    const [spineLogo, setSpineLogo] = useState<{
      url: string;
      ratio: number;
      imageStyle: React.CSSProperties;
    }>();

    const [failedDiscArt, setFailedDiscArt] = useState<string>();
    const discArt = game.assets.screenshots[1];
    const perfect = isPerfectGame(game);
    const title = getDisplayTitle(game, lang);
    const secondaryTitle = getSecondaryTitle(game, lang);
    const spineTitle = title.split(' · ')[0];
    const spineTitleLength = Array.from(spineTitle).reduce(
      (length, character) => length + (/[^\u0000-\u00ff]/u.test(character) ? 1.7 : 1),
      0,
    );
    const coverUrl = game.assets.coverUrl;
    const headerUrl = game.assets.headerUrl;
    const logoUrl = game.assets.logoUrl;
    const useLogoCors = /^https?:\/\//i.test(logoUrl) && logoWithoutCors !== logoUrl;
    const hasCover = Boolean(coverUrl && coverUrl !== failedCoverUrl);
    const hasHeader = Boolean(headerUrl && headerUrl !== failedHeaderUrl);
    const sleeveUrl = hasCover ? coverUrl : hasHeader ? headerUrl : undefined;
    const visibleLogo = spineLogo?.url === logoUrl ? spineLogo : undefined;
    const publisher = game.publisher?.trim();

    const handleLogoLoad = (image: HTMLImageElement) => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      const assetKey = image.currentSrc;
      if (!measuredLogos.has(assetKey)) {
        measuredLogos.set(assetKey, getLogoBounds(image));
      }
      const bounds = measuredLogos.get(assetKey);
      if (!bounds) return;
      setSpineLogo({
        url: logoUrl,
        ratio: (image.naturalWidth * bounds.width) / (image.naturalHeight * bounds.height),
        imageStyle: {
          left: `${(-bounds.left / bounds.width) * 100}%`,
          top: `${(-bounds.top / bounds.height) * 100}%`,
          width: `${100 / bounds.width}%`,
          height: `${100 / bounds.height}%`,
        },
      });
    };

    const handleSleeveLoad = ({ currentTarget }: React.SyntheticEvent<HTMLImageElement>) => {
      const { naturalWidth, naturalHeight, parentElement } = currentTarget;
      if (naturalHeight) {
        parentElement?.style.setProperty('--sleeve-art-ratio', String(naturalWidth / naturalHeight));
      }
    };

    const handleSleeveError = () => {
      if (hasCover) setFailedCoverUrl(coverUrl);
      else setFailedHeaderUrl(headerUrl);
    };

    const achievementPercent =
      game.achievementsTotal > 0
        ? Math.round((game.achievementsUnlocked / game.achievementsTotal) * 100)
        : 0;

    const editionBadgeText = (() => {
      if (editionSkin === 'steelbook') return 'STEELBOOK EDITION';
      if (editionSkin === 'collector') return "COLLECTOR'S EDITION";
      if (editionSkin === 'deluxe') return 'DELUXE GOLD EDITION';
      if (caseFormat === 'dvd') return 'PC DVD-ROM';
      if (caseFormat === 'cd') return 'CD-ROM JEWEL';
      return game.editionLabel ?? 'BLU-RAY EDITION';
    })();

    const collectorSerial = String((game.appid % 997) + 1).padStart(3, '0');

    return (
      <div
        className={`hero-case-assembly mode-${mode} case-format-${caseFormat} edition-${editionSkin} ${
          isOpened ? 'is-opened' : ''
        } ${className}`}
        style={
          {
            '--spine-bg': game.dominantColor,
            '--spine-accent': game.accentColor,
            '--sleeve-texture': sleeveUrl ? `url(${JSON.stringify(sleeveUrl)})` : undefined,
            ...style,
          } as React.CSSProperties
        }
        onClick={onClick}
      >
        {/* ====== 1. 后半盒体（书脊 + 右/顶/底蓝光边框 + [hero: 背面封底与光盘托盘]） ====== */}
        <div className="hero-back-shell">
          {mode === 'hero' && (
            <>
              {/* 右内壁：深灰光盘托盘 + 镭射光盘 */}
              <div className="hero-inside-tray">
                <div className="tray-mold-ring">
                  <button
                    type="button"
                    className={`laser-disc ${discSpinningFast ? 'spin-fast' : ''}`}
                    onClick={onTriggerLaunch}
                    tabIndex={isOpened ? 0 : -1}
                    aria-label={t.discLaunchAria(title)}
                  >
                    <span className="disc-art-layer">
                      {isOpened && discArt && discArt !== failedDiscArt && (
                        <img src={discArt} alt="" decoding="async" onError={() => setFailedDiscArt(discArt)} />
                      )}
                    </span>
                    <span className="disc-label">
                      {visibleLogo ? (
                        <span className="disc-label-logo" style={{ '--label-ratio': visibleLogo.ratio } as React.CSSProperties}>
                          <img src={logoUrl} alt="" style={visibleLogo.imageStyle} />
                        </span>
                      ) : title}
                    </span>
                    <span className="disc-holo-layer" />
                    <span className="disc-rim-text"><SteamIcon size={11} /> STEAM</span>
                    <span className="disc-clear-ring">
                      <span className="disc-spindle-hub">
                        <span className="spindle-claw" />
                        <span className="spindle-claw" />
                        <span className="spindle-claw" />
                      </span>
                    </span>
                  </button>
                </div>

                <div className="tray-bottom-caption">
                  <Disc3
                    size={14}
                    className={discSpinningFast ? 'spin-icon' : ''}
                  />
                  <span>
                    {discSpinningFast ? t.discReading : t.discClickHint}
                  </span>
                </div>
              </div>

              {/* 背面封底（360° 旋转可见） */}
              <div className="hero-back-cover">
                {customArt.back ? (
                  <img
                    src={customArt.back}
                    alt={`${title} Back`}
                    className="custom-back-art-img"
                    draggable={false}
                  />
                ) : (
                  <>
                <div className="back-cover-banner">
                  <div className="back-banner-left">
                    <SteamIcon size={15} />
                    <span>STEAM COLLECTOR&apos;S ARCHIVE</span>
                  </div>
                  <span className="back-year-tag">{game.releaseYear}</span>
                </div>

                <div className="back-cover-body">
                  <h3 className="back-title">{title}</h3>
                  {secondaryTitle && <p className="back-subtitle">{secondaryTitle}</p>}

                  <div className="back-screenshots">
                    {game.assets.screenshots.slice(0, 2).map((src, idx) => (
                      <div
                        className="back-shot-frame"
                        key={`${game.id}-shot-${idx}`}
                      >
                        <img
                          src={src}
                          alt={`${title} #${idx + 1}`}
                          loading="lazy"
                          onError={(e) => {
                            (
                              e.currentTarget as HTMLImageElement
                            ).style.opacity = '0.2';
                          }}
                        />
                      </div>
                    ))}
                  </div>

                  <p className="back-description">{game.description}</p>

                  <div className="back-meta-grid">
                    <div>
                      <span className="meta-label">{t.backPublisher}</span>
                      <span className="meta-value">{game.publisher}</span>
                    </div>
                    <div>
                      <span className="meta-label">{t.backDeveloper}</span>
                      <span className="meta-value">{game.developer}</span>
                    </div>
                  </div>

                  <div className="back-footer-strip">
                    <div className="spec-pills">
                      <span>CLOUD SAVE</span>
                      <span>FULL CONTROLLER</span>
                      <span>BLU-RAY 4K</span>
                    </div>
                    <div className="fake-barcode" aria-hidden="true">
                      <div className="barcode-lines" />
                      <span>07-{game.appid}-ST</span>
                    </div>
                  </div>
                </div>
                  </>
                )}
                <div className="case-plastic-sheen" />
              </div>
            </>
          )}

          {/* 书脊标题独立于封面图片，缺少素材的游戏也能辨认。 */}
          <div className="hero-spine">
            <div className="hero-spine-cap" aria-hidden="true" />
            <div className="hero-spine-header" aria-hidden="true">
              <SteamIcon size={28} />
            </div>
            <div className="hero-spine-visual">
              {customArt.spine ? (
                <img
                  src={customArt.spine}
                  alt=""
                  draggable={false}
                  className="custom-spine-art-img"
                />
              ) : (
                <>
              {sleeveUrl && (
                <img
                  key={sleeveUrl}
                  src={sleeveUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="case-sleeve-art case-sleeve-left"
                  onLoad={handleSleeveLoad}
                  onError={handleSleeveError}
                />
              )}
              {logoUrl && (
                <div
                  className={`hero-spine-wordmark ${visibleLogo ? 'is-ready' : ''}`}
                  style={{ '--wordmark-ratio': visibleLogo?.ratio } as React.CSSProperties}
                >
                  <img
                    key={`${logoUrl}-${useLogoCors}`}
                    src={logoUrl}
                    crossOrigin={useLogoCors ? 'anonymous' : undefined}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={visibleLogo?.imageStyle}
                    onLoad={({ currentTarget }) => handleLogoLoad(currentTarget)}
                    onError={() => {
                      setSpineLogo(undefined);
                      if (useLogoCors) setLogoWithoutCors(logoUrl);
                    }}
                  />
                </div>
              )}
              <span
                className={`hero-spine-title ${visibleLogo ? 'has-wordmark' : ''}`}
                style={{ fontSize: Math.max(16, Math.min(31, 480 / spineTitleLength)) }}
                title={title}
              >
                {spineTitle}
              </span>
                </>
              )}
              <div className="hero-spine-imprint">
                {isDelisted && (
                  <span className="spine-delisted-pip" title={t.delistedStamp} />
                )}
                {perfect && <Trophy size={13} />}
                {publisher && publisher.length <= 12 && (
                  <span>{publisher}</span>
                )}
              </div>
            </div>
            <div className="hero-spine-gloss" aria-hidden="true" />
          </div>

          {/* 右侧、顶部、底部深青蓝光盘盒边框 */}
          {showFront && <>
          <div className="hero-edge hero-edge-right" />
          <div className="hero-edge hero-edge-top" />
          <div className="hero-edge hero-edge-bottom" />
          </>}
        </div>

        {/* ====== 2. 前盖合页（正面封面 + [hero: 左内页说明书卡]） ====== */}
        {showFront && <div className={`hero-front-lid ${isOpened ? 'lid-open' : ''}`}>
          <div className="hero-front-bevel" aria-hidden="true">
            <div className="hero-front-cap" />
            <div className="front-steam-header" />
            <div className="hero-bevel-art">
              {sleeveUrl && (
                <img
                  key={sleeveUrl}
                  src={sleeveUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="case-sleeve-art case-sleeve-bevel"
                  onLoad={handleSleeveLoad}
                  onError={handleSleeveError}
                />
              )}
            </div>
          </div>
          {/* 正面封面（Front） */}
          <div className="hero-front-cover">
            <div className="hero-front-cap" aria-hidden="true" />
            <div className="front-steam-header">
              <div className="front-header-brand">
                <SteamIcon size={17} />
                <span>STEAM</span>
              </div>
              <span className="front-header-edition">{editionBadgeText}</span>
            </div>

            <div className="front-cover-art">
              {caseFormat === 'cd' && (
                <div className="cd-jewel-ribbed-strip" aria-hidden="true" />
              )}
              {isDelisted && (
                <div className="delisted-cover-stamp" aria-label={t.delistedStamp}>
                  <span>{t.delistedStamp}</span>
                </div>
              )}
              {editionSkin === 'collector' && (
                <div className="collector-serial-badge" aria-hidden="true">
                  NO. {collectorSerial} / 1000
                </div>
              )}
              {customArt.front ? (
                <img
                  src={customArt.front}
                  alt={title}
                  draggable={false}
                  className="custom-front-art-img"
                />
              ) : (
                <>
              {sleeveUrl && (
                <img
                  key={sleeveUrl}
                  src={sleeveUrl}
                  alt={title}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="case-sleeve-art case-sleeve-right"
                  onLoad={handleSleeveLoad}
                  onError={handleSleeveError}
                />
              )}
              {!hasCover && (
                <div className={`front-cover-fallback ${sleeveUrl ? 'has-sleeve-art' : ''}`}>
                  <span>{title}</span>
                </div>
              )}
                </>
              )}
              {game.assets.developerLogoUrl && (
                <img
                  key={game.assets.developerLogoUrl}
                  className="front-developer-logo"
                  src={game.assets.developerLogoUrl}
                  alt={game.developer}
                  loading="lazy"
                  decoding="async"
                  onError={({ currentTarget }) => { currentTarget.hidden = true; }}
                />
              )}
              <div className="case-plastic-sheen" />
            </div>
          </div>
          {/* 左内页：实体游戏档案说明书卡（仅 hero 模式挂载） */}
          {mode === 'hero' && (
            <div
              className="hero-inside-manual"
              onClick={(e) => {
                e.stopPropagation();
                if (isOpened && onCloseLid) {
                  onCloseLid();
                }
              }}
              role="button"
              tabIndex={isOpened ? 0 : -1}
              aria-label={t.manualCloseAria}
              title={t.manualCloseTitle}
              onKeyDown={(e) => {
                if (
                  isOpened &&
                  onCloseLid &&
                  (e.key === 'Enter' || e.key === ' ')
                ) {
                  e.preventDefault();
                  e.stopPropagation();
                  onCloseLid();
                }
              }}
            >
              <div className="manual-clip manual-clip-top" />
              <div className="manual-clip manual-clip-bottom" />

              <div className="manual-card">
                <div className="manual-card-header">
                  <span className="manual-tag">OFFICIAL ARCHIVE MANUAL</span>
                  <span className="manual-appid">#{game.appid}</span>
                </div>

                <div className="manual-title-block">
                  <h2>{title}</h2>
                  {secondaryTitle && <p>{secondaryTitle}</p>}
                </div>

                <div className="manual-playtime-box">
                  <div className="playtime-label">
                    <Clock size={14} />
                    <span>{t.manualPlaytime}</span>
                  </div>
                  <div className="playtime-figure">
                    <strong>{game.playtimeHours.toFixed(1)}</strong>
                    <span>{t.manualHoursUnit}</span>
                  </div>
                </div>

                <div className="manual-achievement-box">
                  <div className="achievement-row">
                    <span className="achievement-label">
                      <Trophy
                        size={14}
                        className={perfect ? 'gold-trophy' : 'blue-trophy'}
                      />
                      {t.manualAchievements}
                    </span>
                    <span
                      className={`achievement-count ${perfect ? 'is-perfect' : ''}`}
                    >
                      {game.achievementsUnlocked} / {game.achievementsTotal} (
                      {achievementPercent}%)
                    </span>
                  </div>
                  <div className="achievement-bar-track">
                    <div
                      className={`achievement-bar-fill ${perfect ? 'perfect-fill' : ''}`}
                      style={{ width: `${achievementPercent}%` }}
                    />
                  </div>
                </div>

                <div className="manual-meta-row">
                  <div className="manual-date">
                    <Calendar size={13} />
                    <span>{t.manualLastPlayed}</span>
                    <strong>{game.lastPlayed ?? t.manualNeverPlayed}</strong>
                  </div>
                  <div className="manual-tags">
                    {game.collections.slice(0, 2).map((tag) => (
                      <span key={tag} className="manual-collection-pill">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className={`manual-launch-btn ${discSpinningFast ? 'launching' : ''}`}
                  onClick={onTriggerLaunch}
                >
                  <Play size={16} fill="currentColor" />
                  <span>
                    {discSpinningFast ? t.manualLaunching : t.manualLaunchBtn}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>}
      </div>
    );
  },
);

SteamDiscBox3D.displayName = 'SteamDiscBox3D';
