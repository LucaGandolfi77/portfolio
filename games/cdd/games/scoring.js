/* Pure scoring rules for the 3.0 minigames (no DOM: unit-tested in Node). */

/* Deterministic PRNG so layouts can be reproduced in tests. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ── BRINDISI ─────────────────────────────────────────────
 * level/target are fractions of the bowl height (1 = brim). */
export const TOAST_GRADES = [
  { id: 'perfect', within: 0.03, points: 300 },
  { id: 'good', within: 0.07, points: 180 },
  { id: 'ok', within: 0.13, points: 80 }
];

export function judgePour(level, target) {
  if (!(level >= 0)) return { grade: 'miss', points: 0, diff: 1 };
  if (level > 1) return { grade: 'spill', points: 0, diff: level - target };
  const diff = Math.abs(level - target);
  for (const g of TOAST_GRADES) {
    if (diff <= g.within) return { grade: g.id, points: g.points, diff };
  }
  return { grade: 'miss', points: 0, diff };
}

/* Perfect pours in a row raise a multiplier: ×1, ×1.25, … capped at ×2. */
export function toastMultiplier(perfectStreak) {
  return Math.min(2, 1 + Math.max(0, perfectStreak - 1) * 0.25);
}

/* Foam keeps rising after release: faster pours overshoot more. */
export function foamOvershoot(rate) {
  return Math.max(0, rate) * 0.16;
}

/* ── SCAMBIO DI REGALI ─────────────────────────────────── */
export function pairPoints(streak) {
  return 100 + Math.min(4, Math.max(0, streak - 1)) * 50;
}

export function memoryTimeBonus(secondsLeft) {
  return Math.max(0, Math.floor(secondsLeft)) * 10;
}

/* Pick the grid (cols × rows) that gives the biggest card with the given
 * aspect (w/h) inside a box, for an even number of cards. */
export function bestGrid(count, boxW, boxH, aspect = 0.75, gap = 8) {
  let best = { cols: count, rows: 1, cardW: 0, cardH: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    if (cols * rows !== count) continue;
    const maxW = (boxW - gap * (cols - 1)) / cols;
    const maxH = (boxH - gap * (rows - 1)) / rows;
    const cardW = Math.min(maxW, maxH * aspect);
    if (cardW > best.cardW) best = { cols, rows, cardW, cardH: cardW / aspect };
  }
  return best;
}

/* ── FOTO DI GRUPPO ───────────────────────────────────── */
export function photoPoints(ready, total) {
  const r = Math.max(0, Math.min(total, ready));
  return r * 100 + (total > 0 && r === total ? 500 : 0);
}

/* ── TORTELLI AL VOLO ─────────────────────────────────── */
export const CATCH_VALUES = { tortelli: 25, panettone: 60, gift: 100 };
export const SERVE_EVERY = 8;
export const SERVE_BONUS = 150;

export function catchMultiplier(combo) {
  return Math.min(3, 1 + Math.floor(Math.max(0, combo) / 6));
}

export function catchPoints(kind, combo) {
  return (CATCH_VALUES[kind] || 0) * catchMultiplier(combo);
}
