/* Versioned saves with migrations. The storage itself is injected, so tests run without a browser. */
import { SAVE_VERSION, newGame } from './season.js';
import { GARMENT, FABRIC, COLOUR, FIT, TWEAK } from './data.js';

export const SAVE_KEY = 'maison-zero.save';

/* v1 (0.1 dev builds) kept `money` and a flat `looks` draft; v2 renames and nests them. */
const MIGRATIONS = {
  1: s => {
    const out = { ...s, v: 2 };
    if ('money' in out) { out.cash = out.money; delete out.money; }
    if (Array.isArray(out.looks)) { out.draft = null; delete out.looks; }
    out.secrets = out.secrets || {};
    out.deadstock = out.deadstock || {};
    return out;
  }
};

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let s = { ...raw };
  let v = Number(s.v) || 1;
  if (v > SAVE_VERSION) return null;          // from a newer build: refuse rather than corrupt
  while (v < SAVE_VERSION) {
    s = MIGRATIONS[v](s);
    v = s.v;
  }
  return sanitize(s);
}

/* Fill gaps and drop unknown ids, so a hand-edited or older save cannot crash the game. */
export function sanitize(s) {
  const base = newGame(s.house?.name, s.seed);
  const out = { ...base, ...s, house: { ...base.house, ...(s.house || {}) }, settings: { ...base.settings, ...(s.settings || {}) } };
  for (const k of ['traits', 'badges', 'unlocked', 'history']) if (!Array.isArray(out[k])) out[k] = [];
  out.unlocked = out.unlocked.filter(id => GARMENT[id]);
  for (const k of ['prestige', 'hype', 'cash', 'archive', 'n']) if (!Number.isFinite(out[k])) out[k] = base[k];
  if (out.draft && !validDraft(out.draft)) out.draft = null;
  out.v = SAVE_VERSION;
  return out;
}

function validDraft(d) {
  return Array.isArray(d.looks) && d.looks.every(l =>
    ['base', 'outerwear', 'bottoms', 'footwear', 'accessory'].every(k => GARMENT[l[k]])
    && FABRIC[l.fabric] && FABRIC[l.fabric2] && COLOUR[l.colour] && COLOUR[l.colour2] && FIT[l.fit] && TWEAK[l.tweak]);
}

export function load(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function save(storage, state) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function wipe(storage) {
  try { storage.removeItem(SAVE_KEY); } catch { /* private mode */ }
}
