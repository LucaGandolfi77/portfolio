/* World Tour: six courts x two opponents, then the final boss. PURE data + rules (no DOM, no storage). */
import { OPPONENT_ORDER } from './ai.js';

export const STAGES = [
  { id: 'rooftop', name: 'Rooftop Open', court: 'hard', opp: ['wall', 'tito'] },
  { id: 'piazza', name: 'Piazza Clay Cup', court: 'clay', opp: ['tito', 'nonna'] },
  { id: 'beach', name: 'Beach Breeze Classic', court: 'beach', opp: ['nonna', 'spin'] },
  { id: 'neon', name: 'Neon Night Series', court: 'neon', opp: ['spin', 'mirror'] },
  { id: 'chalet', name: 'Snowy Chalet Masters', court: 'chalet', opp: ['nonna', 'mirror'] },
  { id: 'moon', name: 'Moon Base Invitational', court: 'moon', opp: ['spin', 'mirror'] }
];
/** Linear list of fixtures: 12 stage matches + the final boss (on the moon). */
export const FIXTURES = [
  ...STAGES.flatMap((s, i) => s.opp.map((opp, j) => ({ id: `${s.id}-${j + 1}`, stage: i, name: s.name, court: s.court, opp, len: 2, boss: false }))),
  { id: 'final', stage: STAGES.length, name: 'The Final', court: 'moon', opp: 'boss', len: 2, boss: true }
];

/** `state` = {cleared:{[fixtureId]:stars}}. A fixture is playable when the previous one is cleared. */
export const isUnlocked = (state, i) => i === 0 || !!(state.cleared && state.cleared[FIXTURES[i - 1].id]);
export const nextFixture = (state) => FIXTURES.findIndex((f) => !(state.cleared && state.cleared[f.id]));
export const tourStars = (state) => FIXTURES.reduce((a, f) => a + ((state.cleared && state.cleared[f.id]) || 0), 0);
export const tourDone = (state) => nextFixture(state) === -1;

/** Stars for a won match: 1 for winning, +1 for conceding no game, +1 for >= 5 perfect hits. */
export function starsFor(res) {
  if (!res || !res.won) return 0;
  return 1 + (res.gamesLost === 0 ? 1 : 0) + ((res.perfects || 0) >= 5 ? 1 : 0);
}
/** Opponents and courts that Quick Match has unlocked: the first two Beans are free, every other one opens once beaten
 *  in the Tour; a court opens when its stage is reached. */
export function openedOpponents(state) {
  const set = new Set(['wall', 'tito']);
  for (const f of FIXTURES) if (state.cleared && state.cleared[f.id]) set.add(f.opp);
  return OPPONENT_ORDER.filter((o) => set.has(o));
}
export function openedCourts(state) {
  const set = new Set(['hard']);
  FIXTURES.forEach((f, i) => { if (isUnlocked(state, i)) set.add(f.court); });
  return [...set];
}
