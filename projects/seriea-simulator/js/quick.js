// Matches outside the career: a friendly, and the lessons.
import { club } from './data/clubs.js';
import { Rng, hashSeed } from './engine/rng.js';
import { makeSquad, pickEleven, resetNames } from './engine/people.js';
import { Match } from './engine/match.js';
function side(c, rng, str) { const squad = makeSquad(rng, c.id, str); return { club: c.id, squad, shape: c.shape, plan: c.plan, lineup: pickEleven(squad, c.shape) }; }
export function quickMatch(q, seed = (Math.random() * 2 ** 31) | 0) { resetNames(); const rng = new Rng(seed), H = club(q.home), A = club(q.away), even = q.even === '1'; return { clubs: [H, A], me: +q.side, match: new Match({ seed, home: side(H, rng, even ? 64 : H.str), away: side(A, rng, even ? 64 : A.str), derby: H.rival === A.id, human: +q.side }) }; }
/** Real moments, one skill at a time. `ok` says whether the skill was shown. */
export const LESSONS = [
  { side: 0, kind: 'manovra', text: 'tut.1', seed: 11, edge: 1, ok: (d, m) => m.passes > 0 },
  { side: 0, kind: 'rigore', text: 'tut.2', seed: 23, ok: (d) => d.shots > 0 },
  { side: 0, kind: 'contropiede', text: 'tut.3', seed: 37, edge: 1, ok: (d) => d.shots > 0 },
  { side: 1, kind: 'manovra', text: 'tut.4', seed: 41, edge: -1, ok: (d) => d.type !== 'goal' },
  { side: 1, kind: 'rigore', text: 'tut.5', seed: 53, ok: () => true },
];
export function lessons() { const q = quickMatch({ home: 'borgorivo', away: 'piandeigrilli', side: 0, even: '1' }, hashSeed('lessons')); return { ...q, level: 'passeggiata', sky: 'day', fill: 0.35, drills: LESSONS }; }
