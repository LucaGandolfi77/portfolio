import { describe, expect, it } from "vitest";
import type { MasteryMap } from "../src/data/types";
import {
  ALL_SYMBOLS, MAX_MASTERY, dailyChallenge, dayKey, emptyEntry, masteredCount, masteryOf,
  masteryPercent, mulberry32, optionsFor, pickReviewTargets, recordAttempt, reviewInterval,
  shuffle, stringSeed
} from "../src/game/review";

describe("adaptive mastery", () => {
  it("levels up after two correct answers then one per level, capped at 5", () => {
    const map: MasteryMap = {};
    let clock = 0;
    const first = recordAttempt(map, "E", true, ++clock, 1);
    expect(first.delta).toBe(0);
    expect(first.entry.level).toBe(0);
    const second = recordAttempt(map, "E", true, ++clock, 2);
    expect(second.delta).toBe(1);
    expect(second.entry.level).toBe(1);
    for (let i = 0; i < 10; i += 1) recordAttempt(map, "E", true, ++clock, 3 + i);
    expect(map.E.level).toBe(MAX_MASTERY);
    expect(map.E.attempts).toBe(12);
    expect(masteredCount(map)).toBe(1);
  });

  it("drops one level per mistake and never goes below zero", () => {
    const map: MasteryMap = {};
    recordAttempt(map, "K", false, 1, 1);
    expect(map.K.level).toBe(0);
    expect(masteryOf(map, "K").streak).toBe(0);
    for (let i = 0; i < 5; i += 1) recordAttempt(map, "K", true, i + 2, i + 2);
    expect(map.K.level).toBe(4);
    const miss = recordAttempt(map, "K", false, 20, 20);
    expect(miss.delta).toBe(-1);
    expect(map.K.level).toBe(3);
    expect(map.K.streak).toBe(0);
    expect(reviewInterval(0)).toBeLessThan(reviewInterval(1));
    expect(reviewInterval(5)).toBeGreaterThan(reviewInterval(3));
    expect(emptyEntry()).toMatchObject({ level: 0, attempts: 0 });
    expect(masteryPercent({})).toBe(0);
    expect(ALL_SYMBOLS.length).toBeGreaterThan(40);
  });

  it("puts due and weak symbols first in the review queue", () => {
    const map: MasteryMap = {};
    map.A = { level: 5, attempts: 10, correct: 10, streak: 10, lastSeen: 1, due: 100 };
    map.E = { level: 1, attempts: 4, correct: 2, streak: 0, lastSeen: 2, due: 2 };
    map.T = { level: 2, attempts: 5, correct: 4, streak: 2, lastSeen: 3, due: 50 };
    const picks = pickReviewTargets(map, ["A", "E", "T", "N"], 2, 10);
    expect(picks[0]).toBe("E");
    expect(picks).not.toContain("A");
    expect(pickReviewTargets({}, ["E", "T"], 3, 0)).toEqual([]);
  });
});

describe("practice generators", () => {
  it("is deterministic by date and varied across days", () => {
    const pool = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
    const a = dailyChallenge("2026-12-21", pool, 10);
    const b = dailyChallenge("2026-12-21", pool, 10);
    const c = dailyChallenge("2026-12-22", pool, 10);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a).toHaveLength(10);
    for (const item of a) {
      expect(item.options).toContain(item.symbol);
      expect(new Set(item.options).size).toBe(item.options.length);
    }
    expect(dayKey(new Date(2026, 11, 21))).toBe("2026-12-21");
    const rng = mulberry32(stringSeed("ronciglio"));
    expect(rng()).toBe(rng === rng ? mulberry32(stringSeed("ronciglio"))() : -1);
    expect(shuffle([1, 2, 3, 4], mulberry32(7)).sort()).toEqual([1, 2, 3, 4]);
    const opts = optionsFor("E", ["E", "T", "I", "A"], mulberry32(2));
    expect(opts).toContain("E");
    expect(new Set(opts).size).toBe(4);
  });
});
