// Versioned saves. A save from an older version is migrated step by step; one
// that cannot be read is set aside, never overwritten in silence.
import { VERSION } from './season.js';
export const KEY = 'seriea_save', BROKEN = 'seriea_save_broken', OPT = 'campanile_settings'; // the folder's historical key, known to the portfolio's catalogue
const box = () => { try { return globalThis.localStorage; } catch { return null; } };
/** from version n to n + 1 */
export const MIGRATE = { 0: (g) => { g.trophies ??= []; g.history ??= []; g.seen ??= []; g.flags ??= {}; g.v = 1; return g; } };
export function pack(g) { return JSON.stringify(g); }
export function unpack(txt) {
  let g; try { g = JSON.parse(txt); } catch { return { error: 'broken' }; } if (!g || typeof g !== 'object' || !g.clubs || !g.me || !g.clubs[g.me]) return { error: 'broken' }; g.v ??= 0; if (g.v > VERSION) return { error: 'newer' };
  while (g.v < VERSION) { const m = MIGRATE[g.v]; if (!m) return { error: 'broken' }; g = m(g); } return { game: g };
}
export function save(g, s = box()) { if (!s) return false; try { s.setItem(KEY, pack(g)); return true; } catch { return false; } }
export function load(s = box()) { const t = s?.getItem(KEY); if (!t) return {}; const r = unpack(t); if (r.error === 'broken') { try { s.setItem(BROKEN, t); } catch { /* no room */ } } return r; }
export const erase = (s = box()) => s?.removeItem(KEY);
export const settings = (s = box()) => { try { return JSON.parse(s?.getItem(OPT)) || {}; } catch { return {}; } };
export const saveSettings = (o, s = box()) => { try { s?.setItem(OPT, JSON.stringify(o)); } catch { /* private mode */ } };
