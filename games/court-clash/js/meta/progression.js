/* Trophies, road, seasons, drafts, opponents, and applying a match result to the save. */

import { ARENAS, ROAD, SEASON_GOALS, arenaIndex } from '../data/arenas.js';
import { CARDS, CARD_BY_ID, MAX_LEVEL } from '../data/cards.js';
import { COACHES } from '../data/bots.js';
import { makeRng, monthKey } from '../core/rng.js';
import { matchReward, reboundBonus, settleStake, cardXpFromMatch, DIFF_TROPHIES, deckLevel, levelCap } from './economy.js';

export { arenaIndex };

export function grant(state, reward) {
  if (!reward) return null;
  if (reward.type === 'coins') { state.coins += reward.amount; state.stats.coinsEarned += reward.amount; }
  else if (reward.type === 'draft') state.drafts++;
  else if (reward.type === 'card') {
    if (!state.owned[reward.card]) state.owned[reward.card] = { level: 1, xp: 0 };
    else { state.coins += 150; state.stats.coinsEarned += 150; } // already owned: fixed coin value instead
  }
  return reward;
}

export function claimRoad(state) {
  const got = [];
  for (const r of ROAD) {
    if (state.bestTrophies >= r.at && !state.roadClaimed.includes(r.at)) { state.roadClaimed.push(r.at); got.push(grant(state, r)); }
  }
  return got;
}

/* ---- seasons ---- */
export function ensureSeason(state, now = new Date()) {
  const key = monthKey(now);
  if (state.seasonKey === key) return null;
  let report = null;
  if (state.seasonKey) {
    // Season reward is earned by playing: it scales with matches played that season (full at 10), zero if none.
    const best = arenaIndex(state.bestSeasonTrophies ?? state.trophies);
    const plays = state.season?.plays || 0;
    const reward = Math.round((100 + 120 * best) * Math.min(1, plays / 10));
    state.coins += reward; state.stats.coinsEarned += reward;
    report = { season: state.seasonKey, arena: best, reward, plays };
    state.seasonHistory.unshift(report); state.seasonHistory = state.seasonHistory.slice(0, 12);
  }
  state.seasonKey = key; state.season = { plays: 0, wins: 0, fires: 0, claimed: [] }; state.bestSeasonTrophies = state.trophies;
  return report;
}

export function seasonGoalsStatus(state) {
  return SEASON_GOALS.map(g => ({ ...g, value: Math.min(g.target, state.season[g.stat] || 0), done: (state.season[g.stat] || 0) >= g.target, claimed: state.season.claimed.includes(g.id) }));
}

export function claimSeasonGoals(state) {
  const got = [];
  for (const g of seasonGoalsStatus(state)) if (g.done && !g.claimed) { state.season.claimed.push(g.id); got.push(grant(state, g.reward)); }
  return got;
}

/* ---- drafts: pick 1 of 3 shown cards (deterministic, no hidden odds) ---- */
export function draftOffer(state) {
  if (state.draftOffer) return state.draftOffer;
  if (state.drafts <= 0) return null;
  const rng = makeRng(`draft-${state.draftCount}-${state.stats.matches}`);
  const arena = arenaIndex(state.trophies);
  const tierOk = c => c.tier === 'base' || (c.tier === 'speciale' && arena >= 1) || (c.tier === 'stella' && arena >= 3);
  let pool = CARDS.filter(c => !state.owned[c.id] && tierOk(c));
  if (pool.length < 3) pool = pool.concat(CARDS.filter(c => state.owned[c.id] && state.owned[c.id].level < MAX_LEVEL && !pool.includes(c)));
  const pick = [];
  while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(rng() * pool.length), 1)[0].id);
  state.draftOffer = pick;
  return pick;
}

export function chooseDraft(state, id) {
  if (!state.draftOffer || !state.draftOffer.includes(id) || state.drafts <= 0) return false;
  if (state.owned[id]) state.owned[id].xp += 6; else state.owned[id] = { level: 1, xp: 0 };
  state.drafts--; state.draftCount++; state.draftOffer = null;
  return true;
}

/* ---- opponents ---- */
export function nextOpponent(state) {
  const arena = arenaIndex(state.trophies);
  const pool = COACHES.filter(c => !c.tutorial && c.minArena <= arena);
  const coach = pool[state.opponentIndex % pool.length];
  const diff = state.settings.difficulty;
  const lvl = Math.round(deckLevel(state) + (diff === 'facile' ? -0.6 : diff === 'difficile' ? 0.6 : 0) + arena * 0.15);
  return { coach, level: Math.max(1, Math.min(levelCap(arena), lvl)), difficulty: diff };
}

/* ---- apply a finished match ---- */
/** r: { result:'win'|'loss'|'draw', score:[a,b], stats, difficulty, coachId, training, stake, odds, fires } */
export function applyMatch(state, r, now = new Date()) {
  ensureSeason(state, now);
  const arena = arenaIndex(state.trophies);
  const out = { coins: 0, rebound: 0, trophies: 0, stake: 0, cardXp: {}, road: [], arenaUp: false };
  const won = r.result === 'win';
  // card xp
  out.cardXp = cardXpFromMatch(r.stats?.cardUse, won);
  for (const [id, x] of Object.entries(out.cardXp)) if (state.owned[id]) state.owned[id].xp = Math.min(state.owned[id].xp + x, 99);
  // coins
  out.coins = r.training ? 20 : matchReward(r.result, arena, r.difficulty);
  state.coins += out.coins; state.stats.coinsEarned += out.coins;
  // stake (own match)
  if (r.stake && !r.training) {
    out.stake = settleStake(r.stake, r.odds, r.result);
    state.coins += out.stake; state.stats.stakeNet += out.stake; state.stats.staked += r.stake; state.stats.stakeCount++;
  }
  out.rebound = reboundBonus(state.coins, out.coins);
  state.coins += out.rebound; state.stats.coinsEarned += out.rebound;
  // trophies
  if (!r.training) {
    const t = DIFF_TROPHIES[r.difficulty] || DIFF_TROPHIES.normale;
    const before = state.trophies;
    if (won) state.trophies += t.win;
    else if (r.result === 'loss') state.trophies = Math.max(ARENAS[arena].trophies, state.trophies - t.loss); // never fall out of a reached court
    out.trophies = state.trophies - before;
    state.bestTrophies = Math.max(state.bestTrophies, state.trophies);
    state.bestSeasonTrophies = Math.max(state.bestSeasonTrophies ?? 0, state.trophies);
    out.arenaUp = arenaIndex(state.trophies) > arena;
    out.road = claimRoad(state);
    state.opponentIndex++;
    // stats + season
    state.stats.matches++; state.season.plays++;
    if (won) { state.stats.wins++; state.season.wins++; state.stats.streak++; state.stats.bestStreak = Math.max(state.stats.bestStreak, state.stats.streak); }
    else { state.stats.streak = 0; if (r.result === 'loss') state.stats.losses++; else state.stats.draws++; }
    state.stats.points += r.score?.[0] || 0;
    state.stats.fires += r.fires || 0; state.season.fires += r.fires || 0;
  }
  state.history.unshift({ result: r.result, score: r.score, coach: r.coachId, difficulty: r.difficulty, training: !!r.training, stake: r.stake || 0, net: out.stake, at: now.toISOString().slice(0, 10) });
  state.history = state.history.slice(0, 30);
  return out;
}

/** A match left unfinished (app closed, crash, tab evicted) counts as a forfeit loss. The reserved stake is not refunded,
 * otherwise closing the app would be a free way to cancel a losing prediction. */
export function resolvePending(state, now = new Date()) {
  const p = state.pendingMatch; if (!p) return null;
  state.pendingMatch = null;
  const out = applyMatch(state, { result: 'loss', score: [0, 0], stats: { cardUse: {} }, difficulty: p.difficulty, coachId: p.coachId, stake: 0, forfeit: true }, now);
  if (p.stake) { state.stats.stakeNet -= p.stake; state.stats.staked += p.stake; state.stats.stakeCount++; }
  return out;
}
