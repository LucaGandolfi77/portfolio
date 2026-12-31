import { EN } from './en.ts';
import { IT } from './it.ts';

export type Locale = 'en' | 'it';

let currentLocale: Locale = detectInitialLocale();
// Hyphenation and screen readers rely on the page language from the first render
if (typeof document !== 'undefined') document.documentElement.lang = currentLocale;
const listeners = new Set<() => void>();

function detectInitialLocale(): Locale {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('tripod1899:lang') || localStorage.getItem('portfolio:lang');
      if (saved === 'it' || saved === 'en') return saved;
    }
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('it')) {
      return 'it';
    }
  } catch {
    // ignore
  }
  return 'en';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(lang: Locale): void {
  currentLocale = lang;
  try {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('tripod1899:lang', lang);
    }
  } catch {
    // ignore
  }
  listeners.forEach((fn) => fn());
}

export function onLocaleChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t() {
  return currentLocale === 'it' ? IT : EN;
}
