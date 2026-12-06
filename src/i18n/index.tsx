import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SteamGame } from '../types/steam';
import type { I18nMessages, Lang } from './types';
import { LANG_OPTIONS } from './types';
import { zhCN } from './zh-CN';
import { zhTW } from './zh-TW';
import { en } from './en';
import { ja } from './ja';
import { ko } from './ko';

export type { I18nMessages, Lang };
export { LANG_OPTIONS };

const STORAGE_KEY = 'steam-3d-disc-shelf-lang';

const DICTIONARIES: Record<Lang, I18nMessages> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  en,
  ja,
  ko,
};

export function normalizeLang(raw?: string | null): Lang | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace('_', '-');
  if (!s || s === 'auto') return null;
  if (s === 'zh-tw' || s === 'zh-hk' || s === 'zh-mo' || s === 'zh-hant' || s === 'tchinese') {
    return 'zh-TW';
  }
  if (s.startsWith('zh') || s === 'schinese') return 'zh-CN';
  if (s.startsWith('ja') || s === 'japanese') return 'ja';
  if (s.startsWith('ko') || s === 'korean') return 'ko';
  if (s.startsWith('en') || s === 'english') return 'en';
  return null;
}

function detectInitialLang(): Lang {
  try {
    const saved = normalizeLang(window.localStorage.getItem(STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined') {
    const fromNav = normalizeLang(navigator.language);
    if (fromNav) return fromNav;
  }
  return 'en';
}

/**
 * 游戏标题显示策略：
 * - 简/繁中文模式优先显示中文 title（回退 englishTitle）
 * - 英/日/韩等非中文模式优先显示 englishTitle（回退 title）
 */
export function getDisplayTitle(game: SteamGame, lang: Lang): string {
  const zhTitle = game.title?.trim();
  const enTitle = game.englishTitle?.trim();
  if (lang === 'zh-CN' || lang === 'zh-TW') {
    return zhTitle || enTitle || `App ${game.appid}`;
  }
  return enTitle || zhTitle || `App ${game.appid}`;
}

export function getSecondaryTitle(game: SteamGame, lang: Lang): string {
  const primary = getDisplayTitle(game, lang);
  const zhTitle = game.title?.trim();
  const enTitle = game.englishTitle?.trim();
  if (lang === 'zh-CN' || lang === 'zh-TW') {
    return enTitle && enTitle !== primary ? enTitle : '';
  }
  return zhTitle && zhTitle !== primary ? zhTitle : '';
}

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: I18nMessages;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'zh-CN',
  setLang: () => {},
  t: zhCN,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);

  // 启动时从本地 Rust 伴侣读取统一语言设置（纯离线 127.0.0.1），实现 .exe 设置窗 ↔ 收藏室同步
  useEffect(() => {
    let alive = true;
    fetch('/__steam_lang__', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { language?: string } | null) => {
        if (!alive || !data) return;
        const normalized = normalizeLang(data.language);
        if (normalized) {
          setLangState(normalized);
          try {
            window.localStorage.setItem(STORAGE_KEY, normalized);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // 非伴侣环境直接忽略
      });
    return () => {
      alive = false;
    };
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
    // 同步写回本地 Rust 伴侣（纯离线 127.0.0.1），使 .exe 设置窗与 Steam 顶栏同步
    void fetch(`/__steam_lang__?lang=${encodeURIComponent(next)}`, {
      method: 'POST',
    }).catch(() => {
      // ignore
    });
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: DICTIONARIES[lang] }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
