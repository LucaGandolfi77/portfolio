// One key for this version. The endings of 0.1.0 are read once and never deleted.
import { ENDINGS, CLUES } from './data/story.js';
export const KEY = 'wfr.save.v2', OLD = 'wfr_endings_v1';
const ids = new Set(ENDINGS.map(e => e.id));
const read = (ls, k) => { try { return JSON.parse(ls.getItem(k)); } catch { return null; } };
export const blank = () => ({ v: 2, runs: 0, endings: {}, clues: [], opts: { lang: null, sound: true, slow: 1, soft: false, calm: false, quality: 'auto', captions: true, text: 1 }, old: false });
export function load(ls) {
  const b = blank(), raw = read(ls, KEY), d = raw && typeof raw === 'object' ? { ...b, ...raw, opts: { ...b.opts, ...(raw.opts || {}) } } : b;
  if (!d.endings || typeof d.endings !== 'object' || Array.isArray(d.endings)) d.endings = {};
  d.clues = Array.isArray(d.clues) ? [...new Set(d.clues.filter(c => CLUES[c]))] : [];
  d.runs = Number.isFinite(d.runs) && d.runs > 0 ? Math.floor(d.runs) : 0;
  const old = read(ls, OLD); if (!d.old && Array.isArray(old)) for (const id of old) if (ids.has(id)) d.endings[id] ??= { n: 1 };
  d.old = true; for (const k of Object.keys(d.endings)) if (!ids.has(k)) delete d.endings[k];
  return d;
}
export function save(ls, d) { try { ls.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
/** Keep what a finished night taught. */
export function record(d, n) { d.runs++; const e = d.endings[n.over] ||= { n: 0 }; const first = !e.n; e.n++; for (const c of n.known) if (!d.clues.includes(c)) d.clues.push(c); return first; }
