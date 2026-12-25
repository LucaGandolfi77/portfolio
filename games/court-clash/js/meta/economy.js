/* Coins, stakes, odds and upgrades. Pure functions; the economy simulation test drives them.
 * Fixed rules: coins are only earned by playing, never bought, never exchangeable. */

import { CARD_BY_ID, MAX_LEVEL } from '../data/cards.js';
import { ARENAS } from '../data/arenas.js';

export const START_COINS = 500;
export const MARGIN = 0.05;          // declared margin on every odd
export const STAKE_SHARE = 0.2;      // max 20% of balance
export const STAKE_ABS_MAX = 200;
export const STAKE_MIN = 10;
export const FLOOR = 50;             // below this, matches pay a "rebound" top-up
export const FLOOR_PAY = 60;

/* Expected trophies per match rise with difficulty (measured win rates ~70/55/45%):
 * facile 0.7*14-0.3*14 = 5.6 · normale 0.55*30-0.45*18 = 8.4 · difficile 0.45*44-0.55*14 = 12.1 */
export const DIFF_TROPHIES = { facile: { win: 14, loss: 14 }, normale: { win: 30, loss: 18 }, difficile: { win: 44, loss: 14 } };

export function matchReward(result, arena, difficulty = 'normale') {
  const d = difficulty === 'difficile' ? 1.25 : difficulty === 'facile' ? 0.8 : 1;
  const base = result === 'win' ? 40 + 6 * arena : result === 'draw' ? 25 + 3 * arena : 15 + 2 * arena;
  return Math.round(base * d);
}

/** Top-up so a broke player always climbs back by playing (never by waiting or paying). */
export function reboundBonus(coinsAfter, earned) {
  if (coinsAfter >= FLOOR) return 0;
  return Math.max(0, FLOOR_PAY - earned);
}

export function maxStake(coins) {
  return Math.max(0, Math.min(STAKE_ABS_MAX, Math.floor(coins * STAKE_SHARE)));
}

export function clampStake(stake, coins) {
  const max = maxStake(coins);
  if (max < STAKE_MIN) return 0;
  const s = Math.round(Number(stake) || 0);
  if (s <= 0) return 0;
  return Math.max(STAKE_MIN, Math.min(max, s));
}

/** Decimal odds from a probability with the declared margin. */
export function oddsFor(p) {
  const q = Math.min(0.97, Math.max(0.03, p));
  return Math.max(1.02, Math.round((1 - MARGIN) / q * 100) / 100);
}

export function settleStake(stake, odds, outcome) {
  if (!stake) return 0;
  if (outcome === 'draw') return 0;            // refund: net 0
  return outcome === 'win' ? Math.round(stake * odds) - stake : -stake;
}

/* ---- upgrades ---- */
export function upgradeCost(level) { return Math.round(40 * Math.pow(level, 1.7)); }
export function xpNeeded(level) { return 2 + level * 2; }
export function levelCap(arena) { return ARENAS[Math.min(arena, ARENAS.length - 1)].cap; }

export function canUpgrade(state, id, arena) {
  const o = state.owned[id]; if (!o) return { ok: false, why: 'notOwned' };
  if (o.level >= MAX_LEVEL) return { ok: false, why: 'max' };
  if (o.level >= levelCap(arena)) return { ok: false, why: 'cap' };
  if (o.xp < xpNeeded(o.level)) return { ok: false, why: 'xp' };
  if (state.coins < upgradeCost(o.level)) return { ok: false, why: 'coins' };
  return { ok: true, cost: upgradeCost(o.level) };
}

export function doUpgrade(state, id, arena) {
  const c = canUpgrade(state, id, arena); if (!c.ok) return c;
  const o = state.owned[id];
  state.coins -= c.cost; o.xp -= xpNeeded(o.level); o.level++;
  state.stats.coinsSpent = (state.stats.coinsSpent || 0) + c.cost;
  return { ok: true, level: o.level, cost: c.cost };
}

/** Card XP from a match: +1 per deploy, max 4, and +1 if it was used in a win. */
export function cardXpFromMatch(cardUse = {}, won = false) {
  const out = {};
  for (const [id, n] of Object.entries(cardUse)) if (CARD_BY_ID[id]) out[id] = Math.min(4, n) + (won ? 1 : 0);
  return out;
}

export function deckLevel(state, deck = state.deck) {
  const ls = deck.map(id => state.owned[id]?.level || 1);
  return ls.reduce((a, b) => a + b, 0) / Math.max(1, ls.length);
}

/** Win-probability estimate for the player's own match: a level model blended with the player's recent record. */
export function ownMatchProbability(state, oppLevel, difficulty) {
  const lvl = deckLevel(state);
  const diffAdj = { facile: 0.55, normale: 0, difficile: -0.45 }[difficulty] ?? 0;
  const model = 1 / (1 + Math.exp(-((lvl - oppLevel) * 0.45 + diffAdj)));
  const recent = (state.history || []).filter(h => h.difficulty === difficulty && !h.training).slice(0, 20);
  const k = 8; const wins = recent.reduce((a, h) => a + (h.result === 'win' ? 1 : h.result === 'draw' ? 0.5 : 0), 0);
  return Math.min(0.9, Math.max(0.1, (wins + k * model) / (recent.length + k)));
}
