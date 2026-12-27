/** Versioned saves with a spare copy, and the gift for whoever played the old sandbox. */
import * as W from './world.js';
import { VERSION } from './sim.js';
import { ARCS } from '../data/story.js';
export const KEY = 'laguna.save.v1', SPARE = 'laguna.save.v1.bak', OLD = 'animal_crossing_save_v1';

export function check(d) {
  return !!d && typeof d === 'object' && d.v >= 1 && d.v <= VERSION && Number.isFinite(d.day) && d.phase >= 0 && d.phase < 4 && d.level >= 0 && d.level < 3 &&
    d.player && Number.isFinite(d.player.x) && Number.isFinite(d.player.z) && Array.isArray(d.placed) && !!d.inv && !!d.journal;
}
/** One step per version. Nothing the player owned or did is changed. */
export function migrate(d) {
  if (d.v < 2) { // 0.1: before the outer lagoon and the missions
    d.v = 2; d.q ||= {}; d.track ??= null; d.docks ||= ['paese'];
    for (const [w, a] of Object.entries(ARCS)) if (a.spot && d.arcs?.[w] === 1) d.flags[`spot_${a.spot}`] = 1; // asked before these jobs existed
    const p = d.player; if (p && !p.in && !W.passable(W.cellOf(p.x, p.z), d.level)) { const c = W.nearestOpen(p.x, p.z, d.level); if (c >= 0) { p.x = W.cellX(c); p.z = W.cellZ(c); } } // something new stands there
  }
  return d;
}
export function read(storage) {
  for (const k of [KEY, SPARE]) { try { const d = JSON.parse(storage.getItem(k)); if (check(d)) return migrate(d); } catch { /* try the spare copy */ } }
  return null;
}
export function write(storage, data) {
  try {
    const old = storage.getItem(KEY);
    if (old) { try { if (check(JSON.parse(old))) storage.setItem(SPARE, old); } catch { /* a broken save is not worth a copy */ } }
    storage.setItem(KEY, JSON.stringify(data)); return true;
  } catch { return false; }
}
/** Old sandbox: wood, stone, sand, placed objects and caught creatures become a welcome gift. The old save is not touched. */
export function oldGift(storage) {
  try {
    const d = JSON.parse(storage.getItem(OLD)); if (!d || typeof d !== 'object') return null;
    const n = (v, k, max) => Math.max(0, Math.min(max, Math.round((Number(v) || 0) / k)));
    const inv = { legno: 2 + n(d.wood, 20, 6), creta: 1 + n(d.stone, 20, 5), vetro: 1 + n(d.sand, 20, 5) }, store = {};
    const map = { bench: 'panca', fence: 'staccionata', well: 'orcio', streetlamp: 'lanterna', fountain: 'vaso' };
    for (const p of Array.isArray(d.placed) ? d.placed : []) { const k = map[p?.type]; if (k) store[k] = Math.min(4, (store[k] || 0) + 1); }
    return { inv, store, knots: Math.min(4, Array.isArray(d.caught) ? d.caught.length : 0) };
  } catch { return null; }
}
export function applyGift(sim, g) {
  for (const [k, n] of Object.entries(g.inv)) sim.s.inv[k] = (sim.s.inv[k] || 0) + n;
  for (const [k, n] of Object.entries(g.store)) sim.s.store[k] = (sim.s.store[k] || 0) + n;
  sim.s.knots += g.knots; sim.s.flags.dono_vecchio = 1;
}
