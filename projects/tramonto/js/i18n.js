/* Sunset Compass — local language state, synced with the site top bar */

import { STR } from './config.js';

const STORAGE_KEY = 'pf.tramonto.lang';
const LEGACY_KEYS = ['lang', 'site_lang'];

function readStorage(key) {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function detect() {
  const own = readStorage(STORAGE_KEY);
  if (own === 'en' || own === 'it') return own;
  for (const key of LEGACY_KEYS) {
    const v = readStorage(key);
    if (v === 'en' || v === 'it') return v;
  }
  return 'it';
}

let lang = detect();
let onChange = null;

export function t(key) {
  return (STR[lang] && STR[lang][key]) || STR.it[key] || STR.en[key] || key;
}

export function getLang() { return lang; }

export function setLang(value, persist = true) {
  const next = value === 'en' ? 'en' : 'it';
  const changed = next !== lang;
  lang = next;
  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, lang);
        localStorage.setItem('lang', lang);
        localStorage.setItem('site_lang', lang);
      }
    } catch (e) { /* ignore */ }
  }
  if (changed) onChange?.(lang);
}

export function onLanguageChange(fn) { onChange = fn; }

/* The site top bar writes localStorage without firing a storage event in the
   same tab, so poll it from the app loop to stay in sync. */
export function syncFromStorage() {
  const stored = detect();
  if (stored !== lang) setLang(stored, true);
}
