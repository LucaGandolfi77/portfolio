/* The Bean's wardrobe and the achievements that unlock it. PURE: works on the saved progress object. */
import { unlock, hasUnlock } from '../../_kit/progression.js';
import { OPPONENT_ORDER } from './ai.js';
import { FIXTURES, tourStars } from './tour.js';

export const SKINS = {
  orange: '#ff8a5b', sky: '#5cc8ff', mint: '#6fe3a2', lilac: '#b48cff', rose: '#ff7fb0', gold: '#ffd23f', snow: '#f1f5ff', ink: '#3a3f5a'
};
export const HATS = ['cap', 'band', 'crown', 'helmet', 'headphones', 'shades'];
export const RACKETS = ['classic', 'wood', 'neon'];
export const FREE = ['skin:orange', 'skin:sky', 'skin:mint', 'racket:classic'];
export const DEFAULT_LOOK = { skin: 'orange', hat: null, racket: 'classic' };

export const itemKey = (slot, id) => `${slot}:${id}`;
export const owns = (state, slot, id) => (slot === 'hat' && id === null) || FREE.includes(itemKey(slot, id)) || hasUnlock(state, 'gear:' + itemKey(slot, id));
/** Sets the look when the player owns the item; returns whether it was applied. */
export function setLook(state, slot, id) {
  const ok = (slot === 'skin' && SKINS[id]) || (slot === 'hat' && (id === null || HATS.includes(id))) || (slot === 'racket' && RACKETS.includes(id));
  if (!ok || !owns(state, slot, id)) return false;
  state.look = { ...DEFAULT_LOOK, ...(state.look || {}), [slot]: id };
  return true;
}
export const lookOf = (state) => ({ ...DEFAULT_LOOK, ...(state.look || {}) });

const nOpp = (s, id) => !!(s.stats && s.stats.beaten && s.stats.beaten[id]);
/** Each achievement: a test on the saved state and the item it unlocks. */
export const ACHIEVEMENTS = [
  { id: 'first_win', test: (s) => s.wins >= 1, reward: 'hat:cap' },
  { id: 'first_ace', test: (s) => (s.stats?.aces || 0) >= 1, reward: 'hat:shades' },
  { id: 'perfect_50', test: (s) => (s.stats?.perfects || 0) >= 50, reward: 'hat:band' },
  { id: 'perfect_250', test: (s) => (s.stats?.perfects || 0) >= 250, reward: 'skin:rose' },
  { id: 'wall_25', test: (s) => s.training.marathon >= 25, reward: 'hat:headphones' },
  { id: 'wall_50', test: (s) => s.training.marathon >= 50, reward: 'skin:lilac' },
  { id: 'target_40', test: (s) => s.training.target >= 40, reward: 'skin:snow' },
  { id: 'serve_130', test: (s) => s.training.serveKmh >= 130, reward: 'skin:gold' },
  { id: 'serve_150', test: (s) => s.training.serveKmh >= 150, reward: 'racket:neon' },
  { id: 'serve_10', test: (s) => s.training.serveIn >= 10, reward: null },
  { id: 'beat_nonna_clean', test: (s) => !!s.stats?.nonnaClean, reward: 'skin:ink' },
  { id: 'all_beans', test: (s) => OPPONENT_ORDER.every((o) => nOpp(s, o)), reward: 'racket:wood' },
  { id: 'daily_3', test: (s) => s.daily.wins >= 3, reward: null },
  { id: 'streak_7', test: (s) => (s.streak?.count || 0) >= 7, reward: null },
  { id: 'stars_12', test: (s) => tourStars(s) >= 12, reward: null },
  { id: 'stars_all', test: (s) => tourStars(s) >= FIXTURES.length * 3, reward: null },
  { id: 'six_courts', test: (s) => ['rooftop', 'piazza', 'beach', 'neon', 'chalet', 'moon'].every((c) => FIXTURES.some((f) => f.id.startsWith(c) && s.cleared[f.id])), reward: 'hat:helmet' },
  { id: 'final_won', test: (s) => !!s.cleared.final, reward: 'hat:crown' },
  { id: 'rating_silver', test: (s) => (s.rating || 1000) >= 1180, reward: null },
  { id: 'matches_20', test: (s) => s.matches >= 20, reward: null },
  { id: 'tutorial_done', test: (s) => s.tutorial === 'done', reward: null }
];

/** Checks every achievement; returns the newly earned ones [{id, reward}] and unlocks their rewards. `state.rating` must be set by the caller. */
export function checkAchievements(state) {
  state.achieved = state.achieved || [];
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (state.achieved.includes(a.id) || !a.test(state)) continue;
    state.achieved.push(a.id); if (a.reward) unlock(state, 'gear:' + a.reward);
    out.push({ id: a.id, reward: a.reward });
  }
  return out;
}
