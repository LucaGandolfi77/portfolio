/* Drip Battle: five rounds, one card each, about two minutes.
 * Each round calls a stat (HYPE, HERITAGE, COMFORT, CRAFTSMANSHIP). Both sides play a card face down.
 * Power = stat × (1 + arena buff for the card's synergy) + streak bonus when the card shares a
 * synergy with the side's previous card, × 1.25 once per battle with the Spotlight. */
import { makeRng, shuffle, pick } from './rng.js';
import { STATS, rarityRank } from './catalog.js';

export const ROUNDS = 5;
export const BATTLE_SECONDS = 120;
export const STREAK_BONUS = 6;
export const SPOTLIGHT = 1.25;

/** Weekday opponent: Monday (1) to Friday (5). Weekends return null: the player picks anyone. */
export function opponentOfDay(cat, now) {
  const day = new Date(now).getDay();
  return cat.opponents.find((o) => o.day === day) ?? null;
}

export function weekKey(now) {
  const d = new Date(now);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return `${monday.getFullYear()}-${monday.getMonth() + 1}-${monday.getDate()}`;
}

export function power(card, stat, arena, prev, spotlight = false) {
  const buff = arena?.buffs?.[card.synergy] ?? 0;
  let p = card.stats[stat] * (1 + buff);
  if (prev && prev.synergy === card.synergy) p += STREAK_BONUS;
  if (spotlight) p *= SPOTLIGHT;
  return Math.round(p * 10) / 10;
}

/** The five strongest owned cards for this arena, as a default lineup. */
export function suggestLineup(cat, ownedSkus, arena) {
  const score = (s) => STATS.reduce((t, k) => t + s.stats[k], 0) * (1 + (arena?.buffs?.[s.synergy] ?? 0));
  return ownedSkus.map((sku) => cat.get(sku)).sort((a, b) => score(b) - score(a)).slice(0, ROUNDS).map((s) => s.sku);
}

/** The AI deck: mostly its favourite synergy, rarer cards for stronger opponents. */
export function opponentDeck(cat, opp, seed) {
  const rng = makeRng(`deck:${opp.name}:${seed}`);
  const maxRank = Math.min(6, 1 + Math.round(opp.skill * 5));
  const fits = cat.sneakers.filter((s) => rarityRank(s.rarity) <= maxRank);
  const fav = shuffle(rng, fits.filter((s) => s.synergy === opp.style));
  const rest = shuffle(rng, fits.filter((s) => s.synergy !== opp.style));
  return [...fav.slice(0, 3), ...rest].slice(0, ROUNDS).map((s) => s.sku);
}

export function newBattle(cat, { lineup, opponent, arenaId, seed }) {
  const rng = makeRng(`battle:${seed}`);
  const arena = cat.arenas.find((a) => a.id === (arenaId ?? opponent.arena));
  const calls = [...shuffle(rng, STATS), pick(rng, STATS)];
  return {
    seed, arena, opponent, calls, round: 0,
    you: { hand: [...lineup], played: [], score: 0, total: 0, spotlight: true },
    ai: { hand: opponentDeck(cat, opponent, seed), played: [], score: 0, total: 0, spotlight: true },
    log: [], over: false,
  };
}

function prevCard(cat, side) {
  const last = side.played[side.played.length - 1];
  return last ? cat.get(last) : null;
}

/** AI choice: with probability `skill` the best card for the call, else a random one. Spotlight on its best round. */
export function aiChoose(cat, b, rng) {
  const stat = b.calls[b.round];
  const prev = prevCard(cat, b.ai);
  const ranked = [...b.ai.hand].sort((x, y) => power(cat.get(y), stat, b.arena, prev) - power(cat.get(x), stat, b.arena, prev));
  const sku = rng() < b.opponent.skill ? ranked[0] : pick(rng, b.ai.hand);
  const best = power(cat.get(sku), stat, b.arena, prev);
  const spotlight = b.ai.spotlight && (best >= 70 || b.round === ROUNDS - 1);
  return { sku, spotlight };
}

/** Plays one round. Returns the round result. */
export function playRound(cat, b, yourSku, { spotlight = false, rng } = {}) {
  if (b.over) throw new Error('battle over');
  if (!b.you.hand.includes(yourSku)) throw new Error('card not in hand');
  const r = rng ?? makeRng(`ai:${b.seed}:${b.round}`);
  const stat = b.calls[b.round];
  const ai = aiChoose(cat, b, r);
  const useSpot = spotlight && b.you.spotlight;
  const yp = power(cat.get(yourSku), stat, b.arena, prevCard(cat, b.you), useSpot);
  const ap = power(cat.get(ai.sku), stat, b.arena, prevCard(cat, b.ai), ai.spotlight);
  for (const [side, sku, p, spot] of [[b.you, yourSku, yp, useSpot], [b.ai, ai.sku, ap, ai.spotlight]]) {
    side.hand.splice(side.hand.indexOf(sku), 1);
    side.played.push(sku);
    side.total += p;
    if (spot) side.spotlight = false;
  }
  const winner = yp > ap ? 'you' : ap > yp ? 'ai' : 'draw';
  if (winner !== 'draw') b[winner].score += 1;
  const result = { round: b.round, stat, you: { sku: yourSku, power: yp, spotlight: useSpot }, ai: { sku: ai.sku, power: ap, spotlight: ai.spotlight }, winner };
  b.log.push(result);
  b.round += 1;
  if (b.round >= ROUNDS) b.over = true;
  return result;
}

/** When the clock runs out the rest of your hand plays itself, best card first. */
export function autoPick(cat, b) {
  const stat = b.calls[b.round];
  const prev = prevCard(cat, b.you);
  return [...b.you.hand].sort((x, y) => power(cat.get(y), stat, b.arena, prev) - power(cat.get(x), stat, b.arena, prev))[0];
}

export function outcome(b) {
  if (b.you.score !== b.ai.score) return b.you.score > b.ai.score ? 'win' : 'loss';
  if (b.you.total !== b.ai.total) return b.you.total > b.ai.total ? 'win' : 'loss';
  return 'draw';
}

/** Records the result. Beating all five weekday opponents in one week earns a flight case, once. */
export function recordBattle(state, cat, b, now) {
  const res = outcome(b);
  const wk = weekKey(now);
  if (state.battle.week !== wk) state.battle = { ...state.battle, week: wk, beaten: [], weekly: false };
  state.battle.played += 1;
  const rewards = { tickets: 0, crate: null };
  if (res === 'win') {
    state.battle.won += 1;
    state.tickets += 1;
    rewards.tickets = 1;
    const day = b.opponent.day;
    if (!state.battle.beaten.includes(day)) state.battle.beaten.push(day);
    if (state.battle.beaten.length >= 5 && !state.battle.weekly) {
      state.battle.weekly = true;
      state.crates.push('flight');
      rewards.crate = 'flight';
    }
  }
  return { result: res, rewards };
}
