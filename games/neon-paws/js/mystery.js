/* The case of the missing yarn ball: a small cosy mystery. Clues turn up as you play (Pip does not have to look for them: they
   come from the cosy places you have finished, the friends you have made and the kitten you have met). Pure rules. */
import { heartsOf } from './purr.js';

const has = (list, id) => Array.isArray(list) && list.includes(id);
/** id, and the test on a save snapshot (story snapshot plus the device extras) that makes the clue appear. */
export const CLUES = [
  { id: 'threads', need: (s) => has(s.collars, 'daisy') },       // the garden: pink threads into the hedge
  { id: 'hairs', need: (s) => !!(s.flags && s.flags.kitten) },    // the grey kitten joined Pip: short grey hairs
  { id: 'print', need: (s) => has(s.collars, 'crust') },          // the bakery: a tiny paw print in the flour
  { id: 'ink', need: (s) => has(s.collars, 'ink') },              // the library: pink wool with ink spots
  { id: 'ripple', need: (s) => has(s.collars, 'ripple') },        // the canal: a paper boat tied with pink yarn
  { id: 'nap', need: (s) => heartsOf(((s && s.friends) || {}).dune) >= 1 },   // Dune slept through everything
];
export const CLUE_IDS = CLUES.map((c) => c.id);
export const SUSPECTS = ['dune', 'crumb', 'kitten', 'dot'];
export const SOLUTION = 'kitten';
/** The clue that clears each wrong suspect. */
export const CLEARED_BY = { dune: 'nap', crumb: 'print', dot: 'ripple' };
export const NEED_CLUES = 4;

export const cluesFound = (snap) => CLUES.filter((c) => c.need(snap || {})).map((c) => c.id);
/** Making an accusation. { result: 'early' | 'wrong' | 'right', clue } (clue: what clears the suspect, if you already have it). */
export function accuse(snap, suspect) {
  const found = cluesFound(snap);
  if (found.length < NEED_CLUES || !SUSPECTS.includes(suspect)) return { result: 'early', clue: null };
  if (suspect === SOLUTION) return { result: 'right', clue: null };
  const c = CLEARED_BY[suspect]; return { result: 'wrong', clue: found.includes(c) ? c : null };
}
/** The saved state { solved, tries }, repaired. */
export function cleanCase(c) { return { solved: !!(c && c.solved), tries: c && Number.isFinite(c.tries) && c.tries > 0 ? Math.min(999, Math.floor(c.tries)) : 0 }; }
