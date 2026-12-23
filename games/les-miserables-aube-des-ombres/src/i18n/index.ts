import type { Lang, Localized } from '../data/types';
import { IT } from './it';
import { EN } from './en';

export type MessageKey = keyof typeof IT;

const LANG_KEY = 'lesmiserables.aube.lang.v1';

function detectLang(): Lang {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'it') return saved;
    }
  } catch {
    /* storage denied */
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')) return 'en';
  return 'it';
}

let current: Lang = detectLang();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  current = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lm-langchange', { detail: { lang } }));
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  let text: string = (current === 'it' ? IT : EN)[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function loc(value: Localized, lang: Lang = current): string {
  return value[lang] ?? value.it;
}

export { IT, EN };
