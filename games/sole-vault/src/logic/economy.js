/* Rip charges, tokens, tickets, XP, milestone crates and the collection itself. */
import { rarityRank } from './catalog.js';

export const HOUR = 3600_000;

function eco(cat) {
  return cat.economy;
}

/** Adds the charges that came back since lastTick. One charge every rechargeHours, up to maxCharges. */
export function refreshCharges(state, cat, now) {
  const { maxCharges, rechargeHours } = eco(cat);
  const period = rechargeHours * HOUR;
  if (now < state.lastTick) state.lastTick = now;           // clock went backwards: never punish, never reward
  if (state.charges >= maxCharges) {
    state.charges = maxCharges;
    state.lastTick = now;
    return state;
  }
  const gained = Math.floor((now - state.lastTick) / period);
  if (gained > 0) {
    state.charges = Math.min(maxCharges, state.charges + gained);
    state.lastTick = state.charges >= maxCharges ? now : state.lastTick + gained * period;
  }
  return state;
}

export function msToNextCharge(state, cat, now) {
  const { maxCharges, rechargeHours } = eco(cat);
  if (state.charges >= maxCharges) return 0;
  return Math.max(0, state.lastTick + rechargeHours * HOUR - now);
}

export function canRip(state) {
  return state.charges > 0 || state.tokens > 0;
}

/** Spends a free charge if there is one, otherwise a Drop Token. Returns what was spent, or null. */
export function spendRip(state, cat, now) {
  refreshCharges(state, cat, now);
  if (state.charges > 0) {
    if (state.charges >= eco(cat).maxCharges) state.lastTick = now;   // the timer starts with the first missing charge
    state.charges -= 1;
    return 'charge';
  }
  if (state.tokens > 0) {
    state.tokens -= 1;
    return 'token';
  }
  return null;
}

export function formatDuration(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
}

/** Crate awarded on reaching `level`, from the fixed milestones and then the repeating cycle. */
export function crateForLevel(cat, level) {
  const p = cat.progression;
  if (p.milestones[level]) return p.milestones[level];
  const first = Math.max(...Object.keys(p.milestones).map(Number));
  if (level <= first) return null;
  return p.cycle[(level - first - 1) % p.cycle.length];
}

/** Adds XP, levels up, queues milestone crates. Returns the crates earned. */
export function addXp(state, cat, amount) {
  const per = cat.progression.xpPerLevel;
  state.xp += amount;
  const earned = [];
  while (state.xp >= state.level * per) {
    state.level += 1;
    const crate = crateForLevel(cat, state.level);
    if (crate) {
      state.crates.push(crate);
      earned.push(crate);
    }
  }
  return earned;
}

export function levelProgress(state, cat) {
  const per = cat.progression.xpPerLevel;
  const floor = (state.level - 1) * per;
  return Math.min(1, Math.max(0, (state.xp - floor) / per));
}

/** Puts pulled cards in the collection. Duplicates turn into lace points for flair. */
export function addCards(state, cat, skus, now = Date.now()) {
  const fresh = [];
  let points = 0;
  for (const sku of skus) {
    const entry = state.collection[sku];
    if (entry) {
      entry.n += 1;
      points += cat.rarityInfo.get(cat.get(sku).rarity).dupPoints;
    } else {
      state.collection[sku] = { n: 1, at: now, flair: [] };
      fresh.push(sku);
    }
  }
  state.lacePoints += points;
  return { fresh, points };
}

export function ownedCount(state) {
  return Object.keys(state.collection).length;
}

export function bestRarity(cat, skus) {
  return skus.map((s) => cat.get(s).rarity).sort((a, b) => rarityRank(b) - rarityRank(a))[0];
}
