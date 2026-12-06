/* Raffle Pick: packs other (simulated) collectors opened recently. Pay a ticket, pick one face-down card. */
import { makeRng, shuffle, pick } from './rng.js';
import { openPack } from './drops.js';

export const RAFFLE_SLOT_HOURS = 6;

export function raffleSlot(now) {
  return Math.floor(now / (RAFFLE_SLOT_HOURS * 3600_000));
}

/** Four packs, the same for everyone in the same six-hour window. */
export function collectorPacks(cat, slot) {
  const rng = makeRng(`raffle:${slot}`);
  const names = shuffle(rng, cat.collectors);
  return Array.from({ length: 4 }, (_, i) => {
    const pack = pick(rng, cat.packs);
    const res = openPack(cat, pack.id, makeRng(`raffle:${slot}:${i}`));
    const minutesAgo = 3 + Math.floor(rng() * 170);
    return { key: `${slot}:${i}`, collector: names[i], packId: pack.id, cards: res.cards, minutesAgo };
  });
}

export function refreshRaffle(state, now) {
  const slot = raffleSlot(now);
  if (state.raffle.slot !== slot) state.raffle = { slot, used: [] };
  return slot;
}

/** Shuffles the five cards face down. The player then picks a position. */
export function shuffleForPick(cards, rng) {
  return shuffle(rng, cards);
}

export function rafflePick(state, packKey, shuffled, index) {
  if (state.tickets < 1) return { ok: false, reason: 'no-ticket' };
  if (state.raffle.used.includes(packKey)) return { ok: false, reason: 'used' };
  if (index < 0 || index >= shuffled.length) return { ok: false, reason: 'index' };
  state.tickets -= 1;
  state.raffle.used.push(packKey);
  return { ok: true, sku: shuffled[index] };
}
