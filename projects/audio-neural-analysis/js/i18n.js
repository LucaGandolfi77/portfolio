/* Audio Neural Analysis — local language state, synced with the site top bar */

import { STR } from './config.js';

const STORAGE_KEY = 'pf.audio-neural.lang';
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
  return 'en';
}

let lang = detect();
let onChange = null;

function lookup(table, key) {
  return key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), table);
}

export function t(key) {
  const value = lookup(STR[lang], key);
  if (typeof value === 'string') return value;
  const fallback = lookup(STR.en, key);
  return typeof fallback === 'string' ? fallback : key;
}

export function getLang() { return lang; }

export function setLang(value, persist = true) {
  const next = value === 'it' ? 'it' : 'en';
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

export function syncFromStorage() {
  const stored = detect();
  if (stored !== lang) setLang(stored, true);
}
