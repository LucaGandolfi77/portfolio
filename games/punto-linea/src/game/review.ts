import { DIGITS, LETTERS, PROSIGN_KEYS, PUNCTUATION } from "../data/morse";
import type { MasteryEntry, MasteryMap } from "../data/types";

export const MAX_MASTERY = 5;

/** Ordered pool of everything the course can teach. */
export const ALL_SYMBOLS: string[] = [...LETTERS, ...DIGITS, ...PUNCTUATION, ...PROSIGN_KEYS];

/** Number of review prompts until a symbol is due again, by mastery level. */
export function reviewInterval(level: number): number {
  const table = [0, 2, 4, 7, 12, 18];
  return table[Math.max(0, Math.min(MAX_MASTERY, Math.round(level)))];
}

export function emptyEntry(): MasteryEntry {
  return { level: 0, attempts: 0, correct: 0, streak: 0, lastSeen: 0, due: 0 };
}

export function masteryOf(map: MasteryMap, symbol: string): MasteryEntry {
  return map[symbol] ?? emptyEntry();
}

export interface AttemptOutcome {
  entry: MasteryEntry;
  /** +1 when levelled up, -1 when it dropped, 0 otherwise. */
  delta: number;
  levelledUp: boolean;
}

/**
 * Applies one attempt to a symbol. Correct answers raise mastery up to 5 with
 * a growing streak; mistakes lower it by one (never below zero) and reset the
 * streak. `clock` is a monotonically increasing signal counter.
 */
export function recordAttempt(
  map: MasteryMap,
  symbol: string,
  correct: boolean,
  clock: number,
  now: number = Date.now()
): AttemptOutcome {
  const prev = masteryOf(map, symbol);
  const next: MasteryEntry = { ...prev, attempts: prev.attempts + 1, lastSeen: now };
  let delta = 0;
  if (correct) {
    next.correct = prev.correct + 1;
    next.streak = prev.streak + 1;
    // Need two in a row for the first level, one afterwards (soft start).
    const threshold = prev.level === 0 ? 2 : 1;
    if (prev.level < MAX_MASTERY && next.streak >= threshold) {
      next.level = prev.level + 1;
      delta = 1;
    }
  } else {
    next.streak = 0;
    if (prev.level > 0) {
      next.level = prev.level - 1;
      delta = -1;
    }
  }
  next.due = clock + reviewInterval(next.level);
  map[symbol] = next;
  return { entry: next, delta, levelledUp: delta > 0 };
}

export function masteryPercent(map: MasteryMap): number {
  const total = ALL_SYMBOLS.length * MAX_MASTERY;
  const sum = ALL_SYMBOLS.reduce((acc, sym) => acc + masteryOf(map, sym).level, 0);
  return Math.round((sum / total) * 100);
}

export function masteredCount(map: MasteryMap, minLevel = 4): number {
  return ALL_SYMBOLS.filter((sym) => masteryOf(map, sym).level >= minLevel).length;
}

/**
 * Chooses the next review targets among symbols that have been seen and are
 * not yet mastered. Due symbols come first, then the weakest / most-missed.
 */
export function pickReviewTargets(
  map: MasteryMap,
  pool: string[],
  count: number,
  clock: number
): string[] {
  const seen = pool.filter((sym) => (map[sym]?.attempts ?? 0) > 0 && (map[sym]?.level ?? 0) < MAX_MASTERY);
  const score = (sym: string): number => {
    const e = map[sym];
    const dueBonus = e.due <= clock ? -1000 : 0;
    const ratio = e.attempts > 0 ? e.correct / e.attempts : 0;
    return dueBonus + e.level * 20 + ratio * 10 - (clock - e.lastSeen) * 0.001;
  };
  return [...seen].sort((a, b) => score(a) - score(b)).slice(0, Math.max(0, count));
}

/** Deterministic PRNG for daily challenge and reproducible selections. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stringSeed(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(list: T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Date key (YYYY-MM-DD) in local time, used for the daily challenge. */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface DailyItem {
  symbol: string;
  options: string[];
}

/** Ten deterministic items for a given day and candidate pool. */
export function dailyChallenge(day: string, pool: string[], count = 10): DailyItem[] {
  const rng = mulberry32(stringSeed("ronciglio:" + day));
  const chosen = shuffle(pool, rng).slice(0, Math.min(count, pool.length));
  return chosen.map((symbol) => {
    const distractors = shuffle(pool.filter((s) => s !== symbol), rng).slice(0, 3);
    return { symbol, options: shuffle([symbol, ...distractors], rng) };
  });
}

/** Builds four options for a recognition drill, deterministic-ish. */
export function optionsFor(symbol: string, pool: string[], rng: () => number = Math.random): string[] {
  const candidates = pool.filter((s) => s !== symbol);
  const picked = shuffle(candidates, rng).slice(0, 3);
  return shuffle([symbol, ...picked], rng);
}
