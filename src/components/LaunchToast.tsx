import React from 'react';
import { Disc3, ExternalLink, CheckCircle2 } from 'lucide-react';
import type { SteamGame } from '../types/steam';
import { getDisplayTitle, useI18n } from '../i18n';

interface LaunchToastProps {
  launchInfo: {
    game: SteamGame;
    protocolUrl: string;
  } | null;
  onDismiss: () => void;
}

/**
 * 光盘高速旋转并放入光驱后的 Steam 客户端启动反馈条
 */
export const LaunchToast: React.FC<LaunchToastProps> = ({
  launchInfo,
  onDismiss,
}) => {
  const { lang, t } = useI18n();
  if (!launchInfo) return null;

  const displayTitle = getDisplayTitle(launchInfo.game, lang);

  return (
    <div className="launch-toast" role="status" aria-live="polite">
      <div className="launch-toast-disc">
        <Disc3 size={24} className="spin-fast-icon" />
      </div>
      <div className="launch-toast-body">
        <div className="launch-toast-title">
          <CheckCircle2 size={14} className="toast-ok-icon" />
          <span>{t.toastLaunching(displayTitle)}</span>
        </div>
        <div className="launch-toast-protocol">
          <code>{launchInfo.protocolUrl}</code>
          <a
            href={launchInfo.protocolUrl}
            className="toast-protocol-link"
            title={t.toastProtocolTitle}
          >
            <ExternalLink size={12} />
            {t.toastCallSteam}
          </a>
        </div>
      </div>
      <button
        type="button"
        className="launch-toast-close"
        onClick={onDismiss}
        aria-label={t.toastClose}
      >
        ✕
      </button>
    </div>
  );
};
