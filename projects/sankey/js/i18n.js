/* Sankey Studio — local EN/IT, compatible with the project shell */
import { STR } from './config.js';

const KEY = 'pf.sankey.lang';
let current = 'en';

export function detect() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || localStorage.getItem(KEY) || '').toLowerCase();
    if (stored === 'it' || stored === 'en') return stored;
    const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').toLowerCase();
    return nav.indexOf('it') === 0 ? 'it' : 'en';
  } catch (error) {
    return 'en';
  }
}

export function initLang(value) {
  current = value === 'it' ? 'it' : 'en';
  document.documentElement.lang = current;
}

export function getLang() {
  return current;
}

export function setLang(value) {
  current = value === 'it' ? 'it' : 'en';
  document.documentElement.lang = current;
  try {
    localStorage.setItem(KEY, current);
    localStorage.setItem('lang', current);
    localStorage.setItem('site_lang', current);
  } catch (error) {
    /* storage may be unavailable */
  }
  applyStatic(document);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sankey:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars) {
  let text = (STR[current] && STR[current][key]) ?? STR.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll('{' + name + '}', String(value));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', (event) => {
    if (event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}
