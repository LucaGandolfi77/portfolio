/* Matcha Gacha — EN/IT with project-shell sync */
import { STR } from './catalog.js';

const KEY = 'pf.matcha.lang';
let current = 'en';

export function detect() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || localStorage.getItem(KEY) || '').toLowerCase();
    if (stored === 'it' || stored === 'en') return stored;
    const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').toLowerCase();
    return nav.indexOf('it') === 0 ? 'it' : 'en';
  } catch (e) { return 'en'; }
}

export function initLang(v) {
  current = v === 'it' ? 'it' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang() { return current; }

export function setLang(v) {
  current = v === 'it' ? 'it' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = current;
  try {
    localStorage.setItem(KEY, current);
    localStorage.setItem('lang', current);
    localStorage.setItem('site_lang', current);
    localStorage.setItem('pf.lang', current);
  } catch (e) { /* storage unavailable */ }
  applyStatic(typeof document !== 'undefined' ? document : null);
  if (typeof window !== 'undefined' && window.dispatchEvent) {
    window.dispatchEvent(new CustomEvent('matcha:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars) {
  let text = (STR[current] && STR[current][key]) ?? STR.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll('{' + k + '}', String(v));
  }
  return text;
}

export function tr(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[current] ?? obj.en ?? Object.values(obj)[0] ?? '';
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('project:langchange', e => { if (e.detail && e.detail.lang) setLang(e.detail.lang); });
}
