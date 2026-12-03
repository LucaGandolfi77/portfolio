/* Daily Challenge: one match a day with a restriction. The same date gives the same challenge everywhere. PURE. */
import { dailySeed, seededRandom } from '../../_kit/core.js';
import { OPPONENT_ORDER } from './ai.js';

export const RULES = [
  { id: 'slice', label: 'Slice only', hint: 'Every return must be a slice (a chop down through the ball).', test: (ev) => ev.spin === 'slice' },
  { id: 'soft', label: 'No power shots', hint: 'Keep your swings gentle: a hard smash loses the point.', test: (ev) => (ev.power || 0) <= 1.0 },
  { id: 'sharp', label: 'Good timing only', hint: 'Only Perfect or Good timing counts: an OK hit loses the point.', test: (ev, grade) => grade !== 'ok' },
  { id: 'free', label: 'Anything goes', hint: 'No restriction: just beat them.', test: () => true }
];
export const COURT_IDS = ['hard', 'clay', 'beach', 'neon', 'chalet', 'moon'];

export function dailyChallenge(date = new Date()) {
  const seed = dailySeed(date), r = seededRandom(seed * 7 + 3);
  r(); r();
  const rule = RULES[Math.floor(r() * RULES.length)];
  return { seed, key: String(seed), opp: OPPONENT_ORDER[Math.floor(r() * 5)], court: COURT_IDS[Math.floor(r() * COURT_IDS.length)], len: 1, rule: rule.id, label: rule.label, hint: rule.hint };
}
/** The `(ev, grade) => boolean` hook MatchGame takes as `rule`. */
export const ruleFor = (id) => { const r = RULES.find((x) => x.id === id); return r ? r.test : null; };
