/* Saves (written when you rest at a Solar Brazier or pass a gate) and secrets (which survive a new
   journey). Storage is injected so Node tests can use a Map.
   Version 2 lives under its own key: a 0.1.0 save is read, converted and left untouched, so an old
   build (or a failed conversion) never loses anything. */
import { baseStats } from './stats.js';
import { START_WEIGHT } from './heart.js';

export const SAVE_KEY = 'duat.save.v2';
export const OLD_SAVE_KEY = 'duat.save.v1';
export const SECRETS_KEY = 'duat.secrets.v1';

export function newState() {
  return {
    v: 2,
    zone: 'shore', brazier: 'b1',
    stats: baseStats(), ka: 0, heart: START_WEIGHT, deeds: {},
    flaskLevel: 0, extraFlasks: 0,
    items: [], amulets: [], equipped: [], leftHand: 'buckler', weapon: 'khopesh', weapons: ['khopesh'], spell: null, spells: [],
    flags: {}, bosses: [], altars: [], pickups: [], names: [],
    drop: null, deaths: 0, playTime: 0, ng: 0, difficulty: 'classic',
  };
}

export const newSecrets = () => ({ senetWon: false, lotusGiven: false, scarabFound: false, endings: [], names: [] });

export function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

function read(storage, key) {
  try { const raw = storage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const num = (v, d) => (Number.isFinite(v) ? v : d);

/* fill anything missing or damaged with a fresh value of the same kind */
function complete(s) {
  const base = newState(), out = { ...base };
  for (const k of Object.keys(base)) {
    const b = base[k], v = s[k];
    if (Array.isArray(b)) out[k] = Array.isArray(v) ? [...new Set(v)] : b;
    else if (typeof b === 'number') out[k] = num(v, b);
    else if (k === 'stats') { for (const n of Object.keys(b)) b[n] = Math.max(1, Math.min(40, num(obj(v)[n], 1))); out[k] = b; }
    else if (k === 'flags' || k === 'deeds') out[k] = { ...obj(v) };
    else if (k === 'drop') out[k] = v && typeof v.zone === 'string' && Number.isFinite(v.x) && Number.isFinite(v.z) && Number.isFinite(v.ka) ? v : null;
    else if (k === 'spell') out[k] = typeof v === 'string' ? v : null;
    else out[k] = typeof v === typeof b ? v : b;
  }
  return out;
}

/* 0.1.0 had four realms; each of its braziers still exists, now inside one of the twelve hours.
   Ka lying on a floor that no longer exists goes back to its owner. */
const OLD_ZONE = { b1: 'shore', b2: 'isfet', b3: 'truths', b5: 'fire', b4: 'scales' };
const REACHED = { shore: ['b1'], isfet: ['b1', 'b2'], truths: ['b1', 'b2', 'b3'], fire: ['b1', 'b2', 'b3', 'b5'], scales: ['b1', 'b2', 'b3', 'b5', 'b4'] };
export function migrateV1(old) {
  const s = complete({ ...old, v: 2 });
  s.v = 2;
  if (!OLD_ZONE[s.brazier]) s.brazier = 'b1';
  s.zone = OLD_ZONE[s.brazier];
  if (old.drop?.ka) s.ka += num(old.drop.ka, 0);
  s.drop = null;
  for (const b of REACHED[s.zone]) s.flags[`lit_${b}`] = true;
  /* the new hours between Isfet and the Terraces open from any brazier */
  if (s.zone !== 'shore' && s.zone !== 'isfet') s.flags.lit_h3 = true;
  if (s.flags.lotusGiven) s.flags.lotus_given = true;
  s.flags.migrated = '0.1.0';
  return s;
}

export function loadGame(storage) {
  const s = read(storage, SAVE_KEY);
  if (s && s.v === 2) return complete(s);
  const old = read(storage, OLD_SAVE_KEY);
  if (old && old.v === 1) { try { return migrateV1(old); } catch { return null; } }
  return null;
}

export function saveGame(storage, state) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/* a new journey also retires the converted 0.1.0 save, keeping a copy under another name */
export function clearGame(storage) {
  try {
    storage.removeItem(SAVE_KEY);
    const old = storage.getItem(OLD_SAVE_KEY);
    if (old) { storage.setItem(`${OLD_SAVE_KEY}.kept`, old); storage.removeItem(OLD_SAVE_KEY); }
  } catch { /* private mode */ }
}

export function loadSecrets(storage) { return { ...newSecrets(), ...obj(read(storage, SECRETS_KEY)) }; }
export function saveSecrets(storage, secrets) {
  try { storage.setItem(SECRETS_KEY, JSON.stringify(secrets)); return true; } catch { return false; }
}
