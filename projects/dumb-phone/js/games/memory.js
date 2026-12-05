/**
 * memory.js — pure Memory engine for the DUMB//PHONE game hub.
 *
 * The original Memory Garden keeps its cards, combos and scoring in
 * games/memory/js/core.js. This is a compact LCD-friendly adaptation:
 * 4×4 pairs, seeded boards, two-phase mismatch resolution and combo scoring.
 */

export const MEMORY_GLYPHS = ['★', '●', '▲', '◆', '♥', '♣', '♠', '♦', '☀', '☂', '☎', '✈', '♫', '⚑', '☕', '⌂', '⌚', '✉'];
export const MEMORY_PAIRS = 8;

export function mulberry32(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const result = list.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function comboMultiplier(combo) {
  return 1 + Math.min(9, Math.floor(combo / 2));
}

export class MemoryGame {
  constructor({ pairs = MEMORY_PAIRS, seed = null, rng = null } = {}) {
    this.pairs = Math.max(2, Math.min(MEMORY_GLYPHS.length, Number(pairs) || MEMORY_PAIRS));
    const random = typeof rng === 'function' ? rng : seed === null ? Math.random : mulberry32(seed);
    const values = MEMORY_GLYPHS.slice(0, this.pairs);
    this.cards = shuffle(values.flatMap((value) => [value, value]), random).map((value, id) => ({
      id,
      value,
      flipped: false,
      matched: false
    }));
    this.selected = [];
    this.moves = 0;
    this.matched = 0;
    this.misses = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.score = 0;
    this.over = false;
    this.busy = false;
  }

  get columns() {
    return 4;
  }

  flip(index) {
    if (this.over || this.busy) return { status: 'blocked' };
    const card = this.cards[index];
    if (!card || card.flipped || card.matched) return { status: 'blocked' };
    card.flipped = true;

    if (this.selected.length === 0) {
      this.selected.push(index);
      return { status: 'first', index };
    }

    this.selected.push(index);
    this.moves += 1;
    const [first, second] = this.selected.map((id) => this.cards[id]);

    if (first.value === second.value) {
      first.matched = true;
      second.matched = true;
      this.matched += 1;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const multiplier = comboMultiplier(this.combo);
      const points = 10 * multiplier;
      this.score += points;
      this.selected = [];
      this.over = this.matched === this.pairs;
      return {
        status: 'match',
        indexes: [first.id, second.id],
        points,
        multiplier,
        over: this.over
      };
    }

    this.misses += 1;
    this.combo = 0;
    this.busy = true;
    return { status: 'miss', indexes: [first.id, second.id] };
  }

  resolveMismatch() {
    if (!this.busy) return false;
    for (const index of this.selected) {
      const card = this.cards[index];
      if (card && !card.matched) card.flipped = false;
    }
    this.selected = [];
    this.busy = false;
    return true;
  }
}
