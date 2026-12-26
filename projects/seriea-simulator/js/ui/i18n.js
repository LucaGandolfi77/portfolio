// Two languages, one table per area. t('key', {name:'…'}) fills {name}.
import { MATCH } from '../data/text-match.js';
import { GAME } from '../data/text-game.js';
export const TABLE = { ...MATCH, ...GAME };
let lang = 'it';
export const LANGS = ['it', 'en'];
export function setLang(l) { lang = LANGS.includes(l) ? l : 'it'; if (globalThis.document) document.documentElement.lang = lang; return lang; }
export const getLang = () => lang;
export const guessLang = () => (/^it/i.test(globalThis.navigator?.language || 'it') ? 'it' : 'en');
export function t(key, v = {}) { const e = TABLE[key]; if (!e) return key; return e[lang === 'it' ? 0 : 1].replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); }
/** One of several phrasings: key.0, key.1, … chosen by a number, so a match reads the same twice. */
export function pick(key, n, v) { let c = 0; while (TABLE[`${key}.${c}`]) c++; return c ? t(`${key}.${Math.abs(Math.floor(n)) % c}`, v) : t(key, v); }
export const L = (o) => (typeof o === 'string' ? o : o?.[lang] ?? o?.it ?? '');
export const num = (n, d = 0) => n.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
