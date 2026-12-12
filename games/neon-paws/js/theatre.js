/* The paper theatre: every dream can be played again with a choice before its last card, and each choice has its own ending.
   Pure: which dreams are open and which endings you have found. The playing is in book.js, the list screen in theatreui.js. */
import { COLLECTIBLE } from './dreams.js';
export const THEATRE_IDS = [...COLLECTIBLE];
export const SIDES = ['a', 'b'];
/** The found-endings map from storage, repaired: { dreamId: 'a' | 'b' | 'ab' }. */
export function cleanTheatre(m) {
  const out = {}; for (const id of THEATRE_IDS) { const v = m && m[id]; if (typeof v !== 'string') continue; const s = SIDES.filter((x) => v.includes(x)).join(''); if (s) out[id] = s; } return out;
}
/** Writes a chosen ending down; returns { map, fresh } (fresh is true the first time you see that ending). Never mutates. */
export function recordEnding(map, id, side) {
  const cur = cleanTheatre(map); if (!THEATRE_IDS.includes(id) || !SIDES.includes(side)) return { map: cur, fresh: false };
  const had = cur[id] || ''; if (had.includes(side)) return { map: cur, fresh: false };
  return { map: { ...cur, [id]: SIDES.filter((x) => had.includes(x) || x === side).join('') }, fresh: true };
}
export const endingsFound = (map) => Object.values(cleanTheatre(map)).reduce((n, v) => n + v.length, 0);
export const TOTAL_ENDINGS = THEATRE_IDS.length * SIDES.length;
/** A dream is open once you have dreamt it. */
export const openDreams = (snap) => THEATRE_IDS.filter((id) => ((snap && snap.dreams) || []).includes(id));
export const theatreKey = (id, part) => `theatre.${id}.${part}`;     // part: q, a, b, a.btn, b.btn
