/* Saved progress: Tour stars, ELO rating, XP/unlocks, daily streak, training bests. Logic is pure on a plain state
   object; persistence goes through the shared _kit storage (crash-proof localStorage). */
import { load, store } from '../../_kit/storage.js';
import { createCampaign, tierFor } from '../../_kit/campaign.js';
import { grantXP, unlock, touchStreak } from '../../_kit/progression.js';
import { FIXTURES, starsFor, nextFixture } from './tour.js';
import { capStars } from './difficulty.js';
import { checkAchievements } from './wardrobe.js';
import { PERSONALITIES } from './ai.js';
import { dailyChallenge } from './daily.js';

const KEY = 'rally-beans:v1';
const DEFAULTS = { cleared: {}, xp: 0, level: 1, unlocks: [], streak: null, log: [], daily: { done: {}, wins: 0 }, training: { target: 0, marathon: 0, serveKmh: 0, serveIn: 0 }, matches: 0, wins: 0, hand: null, sound: { on: true, judge: true }, difficulty: 'normal', tutorial: 'new', look: { skin: 'orange', hat: null, racket: 'classic' }, stats: { aces: 0, perfects: 0, beaten: {}, nonnaClean: false }, achieved: [] };

export function createProgress({ key = KEY, persist = true } = {}) {
  const state = persist ? load(key, DEFAULTS) : JSON.parse(JSON.stringify(DEFAULTS));
  for (const k of ['daily', 'training', 'sound', 'look', 'stats']) state[k] = { ...DEFAULTS[k], ...(state[k] || {}) };
  state.cleared = state.cleared || {};
  const camp = persist ? createCampaign({ key: key + ':elo' }) : createCampaign({ key: key + ':elo:mem' });
  const save = () => { if (persist) store(key, state); };

  /** Records a finished match; returns what changed so the UI can announce it. `res` = {mode, fixture?, opp, won, gamesLost, perfects, rule?}. */
  function recordMatch(res) {
    const out = { stars: 0, newStars: 0, xp: 0, unlocked: [], elo: null };
    state.matches++; if (res.won) state.wins++;
    const oppRating = (PERSONALITIES[res.opp] || PERSONALITIES.wall).rating;
    if (res.mode !== 'daily') out.elo = camp.result(res.won ? 'win' : 'loss', oppRating);
    out.xp = res.won ? 40 + Math.round(oppRating / 50) : 12;
    if (res.mode === 'tour' && res.fixture) {
      const f = FIXTURES.find((x) => x.id === res.fixture);
      if (f && res.won) {
        out.stars = capStars(starsFor(res), res.diff);
        const before = state.cleared[f.id] || 0;
        if (out.stars > before) { state.cleared[f.id] = out.stars; out.newStars = out.stars - before; }
        if (unlock(state, 'opp:' + f.opp)) out.unlocked.push('opp:' + f.opp);
        const nx = FIXTURES[FIXTURES.indexOf(f) + 1];
        if (!before && nx && unlock(state, 'court:' + nx.court)) out.unlocked.push('court:' + nx.court);
        if (f.boss) out.xp += 200;
      }
    }
    if (res.mode === 'daily') {
      const c = dailyChallenge(res.date || new Date());
      if (res.won && !state.daily.done[c.key]) { state.daily.done[c.key] = true; state.daily.wins++; out.xp += 60; out.dailyDone = true; }
    }
    const st = state.stats; st.aces += res.aces || 0; st.perfects += res.perfects || 0;
    if (res.won && res.mode !== 'daily') { st.beaten[res.opp] = true; if (res.opp === 'nonna' && res.gamesLost === 0) st.nonnaClean = true; }
    grantXP(state, out.xp, res.mode);
    out.achievements = earn();
    save();
    return out;
  }
  /** Rating lives in the campaign object: copy it onto the state so the achievement tests can read it. */
  const pending = [];
  const earn = () => { state.rating = camp.state.rating; const a = checkAchievements(state); pending.push(...a); return a; };
  function recordTraining(kind, value) {
    const t = state.training; let record = false;
    if (kind === 'target' && value > t.target) { t.target = value; record = true; }
    if (kind === 'marathon' && value > t.marathon) { t.marathon = value; record = true; }
    if (kind === 'serveKmh' && value > t.serveKmh) { t.serveKmh = value; record = true; }
    if (kind === 'serveIn' && value > t.serveIn) { t.serveIn = value; record = true; }
    grantXP(state, Math.min(30, 4 + Math.round(value / 5)), 'training'); earn(); save();
    return record;
  }
  const touchDaily = (date) => { const n = touchStreak(state, date); earn(); save(); return n; };
  /** Achievements earned since the last call (the UI shows them as toasts). */
  const takeAchievements = () => pending.splice(0);
  const check = () => { const a = earn(); save(); return a; };
  return {
    state, save, recordMatch, recordTraining, touchDaily, takeAchievements, check,
    get rating() { return camp.state.rating; }, get tier() { return tierFor(camp.state.rating); },
    get next() { return nextFixture(state); },
    dailyDone: (date) => !!state.daily.done[dailyChallenge(date || new Date()).key]
  };
}
