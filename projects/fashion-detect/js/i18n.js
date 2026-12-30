/* Fashion Detect — EN/IT strings, synced with the project shell language */
import { STR } from './config.js';

const KEY = 'pf.fashionDetect.lang';
let current = 'en';

export function detect() {
  try {
    const stored = localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem(KEY);
    if (stored === 'it' || stored === 'en') return stored;
    const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return nav === 'it' ? 'it' : 'en';
  } catch (e) {
    return 'en';
  }
}

export function initLang(v) {
  current = v === 'it' ? 'it' : 'en';
  document.documentElement.lang = current;
}

export function getLang() { return current; }

export function setLang(v) {
  current = v === 'it' ? 'it' : 'en';
  document.documentElement.lang = current;
  try { localStorage.setItem(KEY, current); } catch (e) { /* storage may be disabled */ }
  applyStatic(document);
  window.dispatchEvent(new CustomEvent('fashiondetect:langchange', { detail: { lang: current } }));
}

export function t(key, vars) {
  let text = (STR[current] && STR[current][key]) ?? STR.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll('{' + k + '}', String(v));
  }
  return text;
}

function setText(el, key) {
  const value = t(key);
  if (value !== key || !el.dataset.i18nKeep) el.textContent = value;
}

export function applyStatic(root = document) {
  root.querySelectorAll?.('[data-i18n]').forEach((el) => setText(el, el.dataset.i18n));
  root.querySelectorAll?.('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll?.('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll?.('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll?.('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

window.addEventListener('project:langchange', (e) => {
  if (e.detail?.lang && e.detail.lang !== current) setLang(e.detail.lang);
});
