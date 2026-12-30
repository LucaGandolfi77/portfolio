/* People Simulator 3D — EN/IT strings with Project Shell sync */
import { STR } from './config.js';

const LEGACY_KEY = 'pf.people.lang';

function normalize(value) {
  return String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
}

let current = 'en';

export function detect() {
  try {
    const stored = (localStorage.getItem('pf.lang')
      || localStorage.getItem('site_lang')
      || localStorage.getItem(LEGACY_KEY)
      || localStorage.getItem('lang')
      || '').toLowerCase().slice(0, 2);
    if (STR[stored]) return stored;
  } catch (err) { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2).toLowerCase();
  return nav === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  current = normalize(value);
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang() {
  return current;
}

export function localeFor(lang) {
  return normalize(lang || current) === 'it' ? 'it-IT' : 'en-GB';
}

export function setLang(value) {
  const next = normalize(value);
  const changed = next !== current;
  current = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    applyStatic(document);
  }
  try {
    localStorage.setItem('pf.lang', current);
    localStorage.setItem('site_lang', current);
    localStorage.setItem(LEGACY_KEY, current);
  } catch (err) { /* ignore */ }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('people:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars, lang) {
  const code = normalize(lang || current);
  let text = (STR[code] && STR[code][key]) ?? STR.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((node) => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((node) => { node.title = t(node.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = t(node.dataset.i18nPlaceholder); });
}

export function dictKeys() {
  return { en: Object.keys(STR.en).sort(), it: Object.keys(STR.it).sort() };
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
  });
}
