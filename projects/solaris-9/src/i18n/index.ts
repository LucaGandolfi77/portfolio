import { en, type TranslationDict } from './en';
import { it } from './it';

export type Locale = 'en' | 'it';

const DICTS: Record<Locale, TranslationDict> = { en, it };

let currentLocale: Locale = 'en';
const listeners = new Set<(loc: Locale) => void>();

export function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem('solaris9_locale');
    if (saved === 'en' || saved === 'it') return saved;
    const portfolioLang = localStorage.getItem('portfolio_lang');
    if (portfolioLang === 'it') return 'it';
    if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('it')) {
      return 'it';
    }
  } catch {
    // Ignore
  }
  return 'en';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(loc: Locale): void {
  currentLocale = loc;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = loc;
  }
  try {
    localStorage.setItem('solaris9_locale', loc);
  } catch {
    // Ignore
  }
  for (const cb of listeners) cb(loc);
}

export function t(): TranslationDict {
  return DICTS[currentLocale];
}

export function onLocaleChange(cb: (loc: Locale) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
