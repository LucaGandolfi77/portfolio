/** i18n.js — Orlog bilingual helpers on top of games/_kit/i18n.js */

import { createI18n } from '../../_kit/i18n.js';
import { STRINGS } from './strings.js';

export const i18n = createI18n(STRINGS, 'en');
export const t = i18n.t;

/** Translate a key, falling back to a configuration string when missing. */
export function tx(key, fallback, vars) {
  const value = i18n.t(key, vars);
  return value === key || value == null ? fallback : value;
}

export function currentLang() {
  return i18n.getLang();
}

export function setLang(lang, persist = true) {
  i18n.setLang(lang, persist);
}

export function onLangChange(handler) {
  return i18n.onChange(handler);
}

export function applyStatic(root = document) {
  i18n.apply(root);
}

export function pickLine(value) {
  if (Array.isArray(value)) return value[Math.floor(Math.random() * value.length)] || '';
  return value || '';
}
