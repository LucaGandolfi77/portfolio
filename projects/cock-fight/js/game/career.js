/* The championship as pure state transitions on the save data (no DOM), so it is tested in Node. */
import { STATS, STAT_CAP, GEAR, byId } from '../content/roosters.js';
import { rivalsFor, BOUTS, VENUE_OF_BOUT } from '../content/story.js';
import { DIFFICULTY } from '../sim/fight.js';

export const TRAININGS_PER_GAP = 2;
export const BOUT_REWARD = [60, 80, 100, 130, 250];
export const KO_BONUS = 25;
export const NONNA_GIFT = 60;
export const MEDAL_LEVELS = { bronze: 1, silver: 2, gold: 3 };

export function newCareer(roosterId) {
  return { rooster: roosterId, stats: Object.fromEntries(STATS.map((s) => [s, 0])), worn: { a: null, b: null }, bout: 0, trainingLeft: TRAININGS_PER_GAP, history: [], losses: 0, done: false, seenScenes: [] };
}

export const rivals = (c) => rivalsFor(c.rooster);
export const currentRival = (c) => rivals(c)[c.bout];
export const venueFor = (c) => VENUE_OF_BOUT[Math.min(c.bout, BOUTS - 1)];
export const wornGear = (c) => [c.worn.a, c.worn.b].filter(Boolean);

/** Rival stats grow with the bout so training keeps mattering. */
export function rivalStats(bout, boss = false) {
  const lvl = Math.min(STAT_CAP, Math.round(bout * 1.5) + (boss ? 2 : 0));
  return Object.fromEntries(STATS.map((s) => [s, lvl]));
}

/** Fight config for the current bout. */
export function boutConfig(c, difficulty = 'normal', seed = 1) {
  const rid = currentRival(c);
  return {
    seed: seed + c.bout * 101 + c.losses * 7,
    a: { id: c.rooster, name: byId(c.rooster).name, stats: c.stats, gear: wornGear(c) },
    b: { id: rid, name: byId(rid).name, stats: rivalStats(c.bout, rid === 'corona'), mods: DIFFICULTY[difficulty] },
  };
}

export function medalFor(score) { return score >= 0.85 ? 'gold' : score >= 0.6 ? 'silver' : 'bronze'; }

/** Apply a training result (score 0..1) to a stat. Returns the medal and levels gained. */
export function applyTraining(c, stat, score) {
  const medal = medalFor(score);
  const before = c.stats[stat];
  c.stats[stat] = Math.min(STAT_CAP, before + MEDAL_LEVELS[medal]);
  if (c.trainingLeft > 0) c.trainingLeft--;
  return { medal, gained: c.stats[stat] - before };
}

/** Record a finished bout. result = { won, ko, roundsLost }. Returns { reward, finished }. */
export function finishBout(save, result) {
  const c = save.career;
  save.totals.fights++;
  if (result.won) save.totals.wins++;
  if (result.ko && result.won) save.totals.kos++;
  save.totals.counters += result.counters || 0;
  c.history.push({ bout: c.bout, rival: currentRival(c), won: result.won, ko: !!result.ko });
  let reward = 0;
  if (result.won) {
    reward = BOUT_REWARD[c.bout] + (result.ko ? KO_BONUS : 0);
    save.grains += reward;
    c.bout++;
    c.trainingLeft = c.bout < BOUTS ? TRAININGS_PER_GAP : 0;
    if (c.bout >= BOUTS) { c.done = true; if (!save.cupsWon.includes(c.rooster)) save.cupsWon.push(c.rooster); }
  } else {
    c.losses++;
    reward = 15;               // a little something for trying
    save.grains += reward;
    c.trainingLeft = Math.max(c.trainingLeft, 1);  // one more session to prepare the rematch
  }
  return { reward, finished: c.done };
}

/** Optional stake on a goal of your own. Fixed multipliers, never needed. */
export const STAKE_GOALS = { win: 2, ko: 3, perfect: 3 };
export function settleStake(save, stake, result) {
  if (!stake || !stake.amount) return 0;
  const met = stake.goal === 'win' ? result.won : stake.goal === 'ko' ? result.won && result.ko : result.won && result.roundsLost === 0;
  const delta = met ? stake.amount * (STAKE_GOALS[stake.goal] - 1) : -stake.amount;
  save.grains = Math.max(0, save.grains + delta);
  return delta;
}
export function placeStake(save, goal, amount) {
  const a = Math.max(0, Math.min(save.grains, Math.floor(amount)));
  return a > 0 && STAKE_GOALS[goal] ? { goal, amount: a } : null;
}

/** Free restart when broke: Granny Hen's gift. */
export function nonnaCheck(save) {
  if (save.grains < 20) { save.grains += NONNA_GIFT; return NONNA_GIFT; }
  return 0;
}

export function buyGear(save, id) {
  const g = GEAR[id];
  if (!g || save.gearOwned.includes(id) || save.grains < g.price) return false;
  save.grains -= g.price; save.gearOwned.push(id); return true;
}
export function wear(c, id) {
  const g = GEAR[id]; if (!g) return;
  c.worn[g.slot] = c.worn[g.slot] === id ? null : id;
}
