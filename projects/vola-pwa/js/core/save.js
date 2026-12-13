/* Versioned save in localStorage (or any object with getItem/setItem). Migrates the 0.1.0 keys (vola_opts_v1, vola_trophies_v1, vola_best_v1). */
import { emptyTotals } from './trophies.js';

export const KEY = 'vola_save_v2';
const OLD = { opts: 'vola_opts_v1', trophies: 'vola_trophies_v1', best: 'vola_best_v1' };

export const defaultOpts = () => ({ invYaw: false, invClimb: false, invRoll: false, sound: true, haptics: true, sensitivity: 1, mode: 'touch' });

export function defaultSave() {
  return { v: 2, best: 0, bestRings: 0, totals: emptyTotals(), trophies: [], opts: defaultOpts(), seen: false };
}

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

function sanitize(raw) {
  const s = defaultSave();
  if (!raw || typeof raw !== 'object') return s;
  s.best = Math.max(0, num(raw.best)); s.bestRings = Math.max(0, num(raw.bestRings));
  if (raw.totals && typeof raw.totals === 'object') for (const k of Object.keys(s.totals)) s.totals[k] = Math.max(0, num(raw.totals[k], s.totals[k]));
  if (s.totals.bestLevel < 1) s.totals.bestLevel = 1;
  if (Array.isArray(raw.trophies)) s.trophies = raw.trophies.filter((x) => typeof x === 'string').slice(0, 64);
  if (raw.opts && typeof raw.opts === 'object') {
    const o = raw.opts;
    for (const k of ['invYaw', 'invClimb', 'invRoll', 'sound', 'haptics']) if (typeof o[k] === 'boolean') s.opts[k] = o[k];
    if (Number.isFinite(o.sensitivity)) s.opts.sensitivity = Math.min(1.6, Math.max(0.5, o.sensitivity));
    if (o.mode === 'camera' || o.mode === 'touch') s.opts.mode = o.mode;
  }
  s.seen = !!raw.seen;
  return s;
}

const read = (st, k) => { try { return st.getItem(k); } catch (e) { return null; } };

export function loadSave(storage) {
  if (!storage) return defaultSave();
  const cur = read(storage, KEY);
  if (cur) { try { return sanitize(JSON.parse(cur)); } catch (e) { /* fall through to a fresh save */ } }
  // first run of 0.2: bring over what 0.1.0 kept
  const s = defaultSave();
  try {
    const o = JSON.parse(read(storage, OLD.opts) || 'null');
    if (o && typeof o === 'object') { s.opts.invYaw = !!o.invYaw; s.opts.invClimb = !!o.invClimb; s.opts.invRoll = !!o.invRoll; }
    const t = JSON.parse(read(storage, OLD.trophies) || 'null');
    if (Array.isArray(t)) s.trophies = t.filter((x) => typeof x === 'string');
    s.best = Math.max(0, parseInt(read(storage, OLD.best) || '0', 10) || 0);
    if (read(storage, OLD.opts) || read(storage, OLD.best) || read(storage, OLD.trophies)) s.seen = true;
  } catch (e) { /* ignore */ }
  return s;
}

export function writeSave(storage, save) {
  if (!storage) return false;
  try { storage.setItem(KEY, JSON.stringify(save)); return true; } catch (e) { return false; }
}
