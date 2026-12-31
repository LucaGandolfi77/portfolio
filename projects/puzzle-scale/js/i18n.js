/* Scale Puzzle — EN/IT with Project Shell sync */
import { STR } from './config.js';

const KEY = 'pf.puzzle-scale.lang';
let current = 'it';

export function detect() {
  try {
    if (typeof localStorage === 'undefined') return 'it';
    const v = localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') ||
      localStorage.getItem(KEY) || localStorage.getItem('lang');
    if (v === 'en' || v === 'it') return v;
  } catch (e) {}
  return 'it';
}

export function initLang(value) {
  current = value === 'en' ? 'en' : 'it';
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = current;
  return current;
}

export function getLang() { return current; }

export function setLang(value) {
  current = value === 'en' ? 'en' : 'it';
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = current;
  try {
    localStorage.setItem(KEY, current);
    localStorage.setItem('lang', current);
    localStorage.setItem('site_lang', current);
  } catch (e) {}
  if (typeof document !== 'undefined') applyStatic(document);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('puzzle:langchange', { detail: { lang: current } }));
  }
  return current;
}

export function t(key, vars) {
  let text = (STR[current] && STR[current][key]) ?? STR.it[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll('{' + k + '}', String(v));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-i18n]').forEach(el => {
    const value = t(el.dataset.i18n);
    const children = [...(el.childNodes || [])];
    const textNode = children.find(n => n.nodeType === 3);
    if (textNode && children.some(n => n.nodeType === 1)) textNode.textContent = value;
    else el.textContent = value;
  });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => {
    if (el.setAttribute) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('project:langchange', event => {
    if (event && event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}
