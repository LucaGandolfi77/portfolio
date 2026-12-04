/*
 * PESO MASSIMO — motore puro.
 *
 * Niente DOM, niente localStorage, niente timer: qui vivono soltanto i conti
 * che devono restare identici tra browser, test e biglietto condiviso. Se un
 * numero non torna in `engine.test.mjs`, non deve tornare nemmeno a schermo.
 */

export const MAX_BASE = 1000;
export const ROUNDS_CLASSIC = 10;
export const ROUNDS_BALANCE = 5;
export const ROUNDS_DUEL = 3;
export const LINEUP_SIZE = 5;
export const LINEUP_ROUNDS = 3;

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(value) {
  let h = 2166136261 >>> 0;
  const text = String(value);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle(list, seed) {
  const out = [...list];
  const random = mulberry32(typeof seed === 'string' ? hashString(seed) : seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickObjects(objects, count, { seed = 1, exclude = [] } = {}) {
  const blocked = new Set(exclude);
  const pool = objects.filter((item) => !blocked.has(item.id));
  return seededShuffle(pool, seed).slice(0, Math.min(count, pool.length));
}

export function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function previousDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
}

export function isPreviousDay(previous, current) {
  if (!previous || !current) return false;
  return previousDateKey(current) === previous;
}

export function dailyIndex(dateKey, length) {
  if (!length) return 0;
  return hashString(`peso-massimo:${dateKey}`) % length;
}

export function dailyObject(objects, dateKey = localDateKey()) {
  if (!objects.length) return null;
  return objects[dailyIndex(dateKey, objects.length)];
}

/** Log slider: 0 → minimo, 1 → massimo. La luce pesa meno del piombo. */
export function valueFromSlider(t, min, max) {
  if (!(max > 0) || !(min > 0)) return min;
  return min * Math.pow(max / min, clamp(t, 0, 1));
}

export function sliderFromValue(value, min, max) {
  if (!(max > min) || !(min > 0)) return 0;
  return clamp(Math.log(value / min) / Math.log(max / min), 0, 1);
}

export function roundWeight(value) {
  if (value >= 1000) return Math.round(value);
  if (value >= 100) return Math.round(value * 10) / 10;
  if (value >= 10) return Math.round(value * 100) / 100;
  if (value >= 1) return Math.round(value * 100) / 100;
  return Math.round(value * 1000) / 1000;
}

export function formatWeight(value, lang = 'it', { unit = 'kg', compact = false } = {}) {
  const locale = lang === 'en' ? 'en-GB' : 'it-IT';
  if (unit === 'g') {
    const grams = value * 1000;
    const digits = grams >= 100 ? 0 : grams >= 10 ? 1 : 2;
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(grams)} g`;
  }
  if (value < 0.1 && !compact) {
    const grams = value * 1000;
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: grams < 10 ? 1 : 0 }).format(grams)} g`;
  }
  const digits = value < 1 ? 2 : value < 10 ? 1 : value < 100 ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} kg`;
}

export function formatDelta(delta, lang = 'it') {
  const abs = Math.abs(delta);
  const text = formatWeight(abs, lang);
  return `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${text}`;
}

export function formatPercent(ratio, lang = 'it') {
  const locale = lang === 'en' ? 'en-GB' : 'it-IT';
  return `${new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: ratio < 0.1 ? 1 : 0 }).format(ratio)}`;
}

/** Quanto è lontana una stima, in proporzione al peso vero. */
export function relativeError(guess, trueWeight) {
  if (!(trueWeight > 0)) return 1;
  return Math.abs(guess - trueWeight) / trueWeight;
}

export function rankIndex(ratio) {
  if (ratio >= 0.88) return 4;
  if (ratio >= 0.74) return 3;
  if (ratio >= 0.58) return 2;
  if (ratio >= 0.38) return 1;
  return 0;
}

export function scoreBase(error) {
  if (error <= 0.01) return MAX_BASE;
  return Math.round(MAX_BASE * Math.exp(-error * 11));
}

export function evaluateGuess(guess, trueWeight) {
  const error = relativeError(guess, trueWeight);
  const perfect = error <= 0.01;
  const base = scoreBase(error);
  return {
    guess,
    trueWeight,
    error,
    perfect,
    base,
    label: perfect ? 'perfect' : error <= 0.05 ? 'near' : error <= 0.12 ? 'close' : 'off',
    accuracy: Math.max(0, 1 - error),
  };
}

/** La serie accende le lampadine: +10% per ogni round buono, fino a +50%. */
export function streakMultiplier(streak) {
  return 1 + Math.min(Math.max(streak, 0), 5) * 0.1;
}

export function roundPoints(evaluation, streak = 0) {
  const good = evaluation.error <= 0.1;
  const nextStreak = good ? streak + 1 : 0;
  const multiplier = good ? streakMultiplier(nextStreak) : 1;
  return {
    points: Math.round(evaluation.base * multiplier),
    multiplier,
    nextStreak,
    good,
  };
}

export function lineupScore(guessIds, objects) {
  const byId = new Map(objects.map((item) => [item.id, item]));
  const truth = [...objects].sort((a, b) => a.weight - b.weight).map((item) => item.id);
  const positions = guessIds.map((id, index) => (truth[index] === id ? 1 : 0));
  const correct = positions.reduce((sum, n) => sum + n, 0);
  const perfect = correct === objects.length;
  return {
    correct,
    total: objects.length,
    perfect,
    points: correct * (objects.length <= 5 ? 200 : 160) + (perfect ? 200 : 0),
    truth,
    positions,
    byId,
  };
}

export function balanceScore(sum, trueWeight, used) {
  const error = relativeError(sum, trueWeight);
  const perfect = error <= 0.005 && used > 0;
  const base = perfect ? MAX_BASE : scoreBase(error);
  const penalty = Math.max(0, used - 1) * 25;
  return {
    points: Math.max(0, Math.round(base - penalty)),
    error,
    perfect,
    base,
    penalty,
    used,
    sum,
    trueWeight,
  };
}

/** La corda si stringe: 28% al primo round, poi sempre più sottile. */
export function endlessTolerance(round) {
  return Math.max(0.02, 0.28 * Math.pow(0.9, Math.max(0, round)));
}

export function duelWinner(errors) {
  if (errors[0] === errors[1]) return 'tie';
  return errors[0] < errors[1] ? 0 : 1;
}

export function ticketNumber(seedText) {
  return String((hashString(seedText) % 90000) + 10000);
}

export function summarize(objects, state) {
  const unlocked = objects.filter((item) => state && state.museum && state.museum[item.id]).length;
  return {
    unlocked,
    total: objects.length,
    ratio: objects.length ? unlocked / objects.length : 0,
  };
}

export function rankForScore(score, rounds = ROUNDS_CLASSIC) {
  const ratio = rounds > 0 ? clamp(score / (rounds * 1500), 0, 1) : 0;
  return { ratio, index: rankIndex(ratio) };
}

export function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function closestObject(weight, objects) {
  if (!objects.length) return null;
  return objects.reduce((best, item) => (
    Math.abs(item.weight - weight) < Math.abs(best.weight - weight) ? item : best
  ), objects[0]);
}

export function prettyRange(range, lang = 'it') {
  return `${formatWeight(range[0], lang)} – ${formatWeight(range[1], lang)}`;
}
