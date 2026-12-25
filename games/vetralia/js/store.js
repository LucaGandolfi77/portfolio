/* Vetralia — preferenze e risultati, salvati solo su questo dispositivo. */
import { HERO_IDS, LEVEL_IDS } from './config.js';

const KEY = 'vetralia-save-v1';
const lang = () => (/^it/i.test(globalThis.navigator?.language || 'it') ? 'it' : 'en');
export const DEFAULTS = { hero: 'ottavia', level: 'apprentice', sound: true, music: true, haptics: true, lefty: false, reduce: false, taught: false, lang: null, played: 0, wins: {} };

/** Ripulisce qualunque dato salvato, anche corrotto. Esportata per i test. */
export function sanitize(raw) {
  const s = { ...DEFAULTS, wins: {} };
  if (!raw || typeof raw !== 'object') return s;
  if (HERO_IDS.includes(raw.hero)) s.hero = raw.hero;
  if (LEVEL_IDS.includes(raw.level)) s.level = raw.level;
  for (const k of ['sound', 'music', 'haptics', 'lefty', 'reduce', 'taught']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (raw.lang === 'it' || raw.lang === 'en') s.lang = raw.lang;
  const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  s.played = count(raw.played);
  for (const h of HERO_IDS) for (const l of LEVEL_IDS) { const n = count(raw.wins?.[`${h}.${l}`]); if (n) s.wins[`${h}.${l}`] = n; }
  return s;
}
export function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* salvataggio illeggibile */ }
  const s = sanitize(raw);
  s.lang ||= lang();
  return s;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* memoria piena o bloccata */ } }
