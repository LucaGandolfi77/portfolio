/* Saves (written when you rest at a Solar Brazier) and secrets (easter eggs, which survive a new
   journey). Storage is injected so Node tests can use a Map. */
import { baseStats } from './stats.js';
import { START_WEIGHT } from './heart.js';

export const SAVE_KEY = 'duat.save.v1';
export const SECRETS_KEY = 'duat.secrets.v1';

export function newState() {
  return {
    v: 1,
    zone: 'isfet', brazier: 'b1',
    stats: baseStats(), ka: 0, heart: START_WEIGHT, deeds: {},
    flaskLevel: 0, extraFlasks: 0,
    items: [], amulets: [], equipped: [], leftHand: 'buckler', weapon: 'khopesh', weapons: ['khopesh'], spell: null, spells: [],
    flags: {}, bosses: [], altars: [], pickups: [],
    drop: null, deaths: 0, playTime: 0, ng: 0,
  };
}

export const newSecrets = () => ({ senetWon: false, lotusGiven: false, scarabFound: false, endings: [] });

export function memoryStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

function read(storage, key) {
  try { const raw = storage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export function loadGame(storage) {
  const s = read(storage, SAVE_KEY);
  if (!s || s.v !== 1) return null;
  /* fill anything a newer build added */
  const base = newState();
  return { ...base, ...s, stats: { ...base.stats, ...s.stats }, flags: { ...s.flags } };
}

export function saveGame(storage, state) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export function clearGame(storage) { try { storage.removeItem(SAVE_KEY); } catch { /* private mode */ } }

export function loadSecrets(storage) { return { ...newSecrets(), ...(read(storage, SECRETS_KEY) || {}) }; }
export function saveSecrets(storage, secrets) {
  try { storage.setItem(SECRETS_KEY, JSON.stringify(secrets)); return true; } catch { return false; }
}
