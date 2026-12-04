import { EN_DICT } from './en.ts';
import { IT_DICT } from './it.ts';

export type Locale = 'en' | 'it';

let currentLocale: Locale = 'en';

export function detectInitialLocale(): Locale {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('mythos_pocket_lang') || localStorage.getItem('portfolio_lang');
    if (saved === 'it' || saved === 'en') return saved;
  }
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('it')) {
    return 'it';
  }
  return 'en';
}

export function setLocale(lang: Locale): void {
  currentLocale = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('mythos_pocket_lang', lang);
    } catch {
      // Ignore storage error
    }
  }
}

export function getLocale(): Locale {
  return currentLocale;
}

export function getDict() {
  return currentLocale === 'it' ? IT_DICT : EN_DICT;
}

export function t(path: string, vars?: Record<string, string | number>): string {
  const dict = getDict() as unknown as Record<string, unknown>;
  const parts = path.split('.');
  let node: unknown = dict;
  for (const p of parts) {
    if (node && typeof node === 'object' && p in (node as Record<string, unknown>)) {
      node = (node as Record<string, unknown>)[p];
    } else {
      return path;
    }
  }
  if (typeof node !== 'string') return path;
  if (!vars) return node;
  return node.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
