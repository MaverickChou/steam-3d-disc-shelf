import React, { useMemo, useState } from 'react';
import { X, Trophy, Clock, Disc3, Tag, Sparkles, Camera } from 'lucide-react';
import type { SteamGame } from '../types/steam';
import { isPerfectGame } from '../services/steamDataService';
import { resolveCaseAppearance } from '../services/customizationStore';
import { useCustomization } from '../contexts/CustomizationContext';
import { getDisplayTitle, useI18n } from '../i18n';
import {
  exportCollectionPoster,
  type PosterResolution,
} from '../services/posterExporter';

interface CollectionStatsModalProps {
  open: boolean;
  games: SteamGame[];
  onClose: () => void;
}

const AVG_PRICE_KEY = 'steam-3d-disc-shelf-avg-price';
const CURRENCY_KEY = 'steam-3d-disc-shelf-currency';

export const CollectionStatsModal: React.FC<CollectionStatsModalProps> = ({
  open,
  games,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const { roomTheme, caseOverrides } = useCustomization();

  const [avgPrice, setAvgPrice] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(AVG_PRICE_KEY));
      return Number.isFinite(saved) && saved >= 0 ? saved : 45;
    } catch {
      return 45;
    }
  });
  const [currency, setCurrency] = useState<'¥' | '$'>(() => {
    try {
      return window.localStorage.getItem(CURRENCY_KEY) === '$' ? '$' : '¥';
    } catch {
      return '¥';
    }
  });
  const [exporting, setExporting] = useState<PosterResolution | null>(null);

  const stats = useMemo(() => {
    const totalGames = games.length;
    const totalHours = games.reduce((s, g) => s + g.playtimeHours, 0);
    const unplayedCount = games.filter((g) => g.playtimeHours === 0).length;
    const backlogRate =
      totalGames > 0 ? Math.round((unplayedCount / totalGames) * 100) : 0;
    const perfectGames = games.filter((g) => isPerfectGame(g));
    const delistedCount = games.filter(
      (g) => resolveCaseAppearance(g, caseOverrides).isDelisted,
    ).length;

    const yearMap = new Map<number, number>();
    const pubMap = new Map<string, number>();
    for (const g of games) {
      if (g.releaseYear >= 1995 && g.releaseYear <= 2030) {
        yearMap.set(g.releaseYear, (yearMap.get(g.releaseYear) ?? 0) + 1);
      }
      const pub = g.publisher?.trim();
      if (pub && pub !== 'Unknown' && pub !== 'Steam') {
        pubMap.set(pub, (pubMap.get(pub) ?? 0) + 1);
      }
    }

    const years = Array.from(yearMap.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(-16);
    const maxYearCount = Math.max(1, ...years.map((y) => y[1]));

    const topPlayed = [...games]
      .filter((g) => g.playtimeHours > 0)
      .sort((a, b) => b.playtimeHours - a.playtimeHours)
      .slice(0, 8);

    const topPublishers = Array.from(pubMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    return {
      totalGames,
      totalHours,
      unplayedCount,
      backlogRate,
      perfectGames,
      delistedCount,
      years,
      maxYearCount,
      topPlayed,
      topPublishers,
    };
  }, [games, caseOverrides]);

  if (!open) return null;

  const handlePriceChange = (val: string) => {
    const n = Math.max(0, Math.min(9999, Number(val) || 0));
    setAvgPrice(n);
    try {
      window.localStorage.setItem(AVG_PRICE_KEY, String(n));
    } catch {
      // ignore
    }
  };

  const handleCurrencyToggle = () => {
    const next = currency === '¥' ? '$' : '¥';
    setCurrency(next);
    try {
      window.localStorage.setItem(CURRENCY_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleExport = async (resolution: PosterResolution) => {
    if (exporting) return;
    setExporting(resolution);
    try {
      await exportCollectionPoster({
        games,
        roomTheme,
        caseOverrides,
        lang,
        resolution,
      });
    } finally {
      setExporting(null);
    }
  };

  const estimatedTotal = Math.round(stats.totalGames * avgPrice).toLocaleString();

  return (
    <div
      className="stats-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.statsTitle}
      onClick={onClose}
    >
      <div className="stats-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="stats-modal-header">
          <div className="stats-modal-title">
            <Sparkles size={18} className="text-steam-blue" />
            <h2>{t.statsTitle}</h2>
          </div>

          <div className="stats-modal-actions">
            <button
              type="button"
              className="stats-export-btn"
              disabled={Boolean(exporting)}
              onClick={() => void handleExport('2k')}
            >
              <Camera size={14} />
              <span>{exporting === '2k' ? t.exportingPoster : '2K PNG'}</span>
            </button>
            <button
              type="button"
              className="stats-export-btn primary"
              disabled={Boolean(exporting)}
              onClick={() => void handleExport('4k')}
            >
              <Camera size={14} />
              <span>{exporting === '4k' ? t.exportingPoster : '4K PNG'}</span>
            </button>
            <button
              type="button"
              className="stats-close-btn"
              onClick={onClose}
              aria-label={t.toastClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 6 核心 KPI 卡片 */}
        <div className="stats-kpi-grid">
          <div className="stats-kpi-card">
            <span className="kpi-label"><Disc3 size={13} /> {t.statsTotalGames}</span>
            <strong className="kpi-value">{stats.totalGames.toLocaleString()}</strong>
          </div>
          <div className="stats-kpi-card">
            <span className="kpi-label"><Clock size={13} /> {t.statsTotalHours}</span>
            <strong className="kpi-value">{Math.round(stats.totalHours).toLocaleString()}H</strong>
          </div>
          <div className="stats-kpi-card">
            <span className="kpi-label">{t.statsBacklogRate}</span>
            <strong className="kpi-value">{stats.backlogRate}%</strong>
            <span className="kpi-sub">{stats.unplayedCount} / {stats.totalGames}</span>
          </div>
          <div className="stats-kpi-card is-gold">
            <span className="kpi-label"><Trophy size={13} /> {t.statsPerfectGames}</span>
            <strong className="kpi-value">{stats.perfectGames.length}</strong>
          </div>
          <div className="stats-kpi-card is-crimson">
            <span className="kpi-label"><Tag size={13} /> {t.statsDelistedCount}</span>
            <strong className="kpi-value">{stats.delistedCount}</strong>
          </div>
          <div className="stats-kpi-card is-value">
            <span className="kpi-label">{t.statsEstimatedValue}</span>
            <strong className="kpi-value">{currency}{estimatedTotal}</strong>
            <div className="kpi-price-editor">
              <button type="button" className="kpi-currency-btn" onClick={handleCurrencyToggle}>
                {currency}
              </button>
              <input
                type="number"
                min={0}
                max={9999}
                value={avgPrice}
                onChange={(e) => handlePriceChange(e.target.value)}
                aria-label={t.statsAvgPriceLabel}
              />
              <span>/{t.brandUnit}</span>
            </div>
            <span className="kpi-sub">{t.statsValueNote}</span>
          </div>
        </div>

        {/* 发行年份分布柱状图 */}
        {stats.years.length > 0 && (
          <div className="stats-block">
            <h3>{t.statsYearDist}</h3>
            <div className="stats-year-chart">
              {stats.years.map(([yr, cnt]) => {
                const pct = Math.max(8, Math.round((cnt / stats.maxYearCount) * 100));
                return (
                  <div key={yr} className="year-bar-col" title={`${yr}: ${cnt}`}>
                    <span className="year-bar-count">{cnt}</span>
                    <div className="year-bar-track">
                      <div className="year-bar-fill" style={{ height: `${pct}%` }} />
                    </div>
                    <span className="year-bar-label">{String(yr).slice(2)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 双栏排行：时长 Top 8 + 发行商 Top 8 */}
        <div className="stats-two-col">
          <div className="stats-block">
            <h3>{t.statsTopPlayed}</h3>
            <div className="stats-rank-list">
              {stats.topPlayed.map((g, i) => (
                <div key={g.id} className="stats-rank-row">
                  <span className="rank-idx">#{i + 1}</span>
                  <span className="rank-name">{getDisplayTitle(g, lang)}</span>
                  <strong className="rank-metric">{g.playtimeHours.toFixed(1)}H</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="stats-block">
            <h3>{t.statsTopPublishers}</h3>
            <div className="stats-rank-list">
              {stats.topPublishers.map(([pub, cnt], i) => (
                <div key={pub} className="stats-rank-row">
                  <span className="rank-idx">#{i + 1}</span>
                  <span className="rank-name">{pub}</span>
                  <strong className="rank-metric">{cnt}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 100% 全成就奖杯墙 */}
        <div className="stats-block">
          <h3>
            <Trophy size={14} className="gold-trophy" style={{ marginRight: 6 }} />
            {t.statsTrophyWall} ({stats.perfectGames.length})
          </h3>
          {stats.perfectGames.length === 0 ? (
            <p className="stats-empty-text">{t.statsNoPerfect}</p>
          ) : (
            <div className="stats-trophy-grid">
              {stats.perfectGames.slice(0, 24).map((g) => (
                <div key={g.id} className="trophy-pill-card">
                  <Trophy size={13} className="gold-trophy" />
                  <span className="trophy-game-name">{getDisplayTitle(g, lang)}</span>
                  <span className="trophy-ach-num">
                    {g.achievementsUnlocked}/{g.achievementsTotal}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
