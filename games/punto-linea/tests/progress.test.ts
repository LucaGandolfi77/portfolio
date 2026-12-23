import { describe, expect, it } from "vitest";
import { LETTERS, DIGITS } from "../src/data/morse";
import { newSave, defaultPractice } from "../src/game/save";
import {
  dayMs, dayMinutes, dictationCompletions, groupMastery, heatmapDays, logActivity, softGoals,
  streakDays, suggestedWpm, unlockedTapes, weakestSymbols
} from "../src/game/progress-stats";

describe("progress statistics", () => {
  it("tracks activity, minutes and day streaks", () => {
    const save = newSave(1);
    const today = "2026-12-21";
    logActivity(save, 180_000, "2026-12-19");
    logActivity(save, 60_000, "2026-12-20");
    logActivity(save, 310_000, today);
    logActivity(save, 0, today);
    logActivity(save, -50, today);
    expect(dayMs(save, today)).toBe(310_000);
    expect(dayMinutes(save, today)).toBe(5);
    expect(streakDays(save.progress.activity, today)).toBe(3);
    // With today still empty, a streak ending yesterday is still alive.
    expect(streakDays({ "2026-12-20": 1000, "2026-12-19": 2000 }, today)).toBe(2);
    expect(streakDays({ "2026-12-19": 2000 }, today)).toBe(0);
    expect(streakDays({}, today)).toBe(0);
  });

  it("builds the 28-day heatmap with four intensity levels", () => {
    const activity = { "2026-12-21": 400_000, "2026-12-20": 180_000, "2026-12-19": 60_000 };
    const cells = heatmapDays(activity, 28, "2026-12-21");
    expect(cells).toHaveLength(28);
    expect(cells.every((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.date))).toBe(true);
    const last = cells[cells.length - 1];
    expect(last.date).toBe("2026-12-21");
    expect(last.isToday).toBe(true);
    expect(last.level).toBe(3);
    expect(cells[cells.length - 2].level).toBe(2);
    expect(cells[cells.length - 3].level).toBe(1);
    expect(cells[0].level).toBe(0);
    expect(cells.filter((c) => c.ms > 0)).toHaveLength(3);
    expect(cells.map((c) => c.date)).toEqual([...cells.map((c) => c.date)].sort());
  });

  it("summarises mastery groups and surfaces the weakest signals first", () => {
    const save = newSave(1);
    let groups = groupMastery(save.mastery);
    expect(groups.map((g) => g.id)).toEqual(["letters", "digits", "punctuation", "prosigns"]);
    expect(groups[0].total).toBe(LETTERS.length);
    expect(groups[1].total).toBe(DIGITS.length);
    expect(groups[0].percent).toBe(0);
    for (const letter of LETTERS) save.mastery[letter] = { level: 5, attempts: 6, correct: 6, streak: 5, lastSeen: 1, due: 99 };
    groups = groupMastery(save.mastery);
    expect(groups[0].percent).toBe(100);
    expect(groups[1].percent).toBe(0);
    save.mastery.E = { level: 1, attempts: 6, correct: 2, streak: 0, lastSeen: 5, due: 1 };
    save.mastery.T = { level: 1, attempts: 5, correct: 4, streak: 1, lastSeen: 3, due: 2 };
    save.mastery.A = { level: 3, attempts: 3, correct: 3, streak: 3, lastSeen: 9, due: 20 };
    const weak = weakestSymbols(save.mastery, 3);
    expect(weak[0]).toBe("E");
    expect(weak[1]).toBe("T");
    expect(weak[2]).toBe("A");
    expect(weak).not.toContain("B");
    expect(weakestSymbols({}, 5)).toEqual([]);
  });

  it("suggests gentle WPM changes based on accuracy and mastery", () => {
    const save = newSave(1);
    save.progress.stats.correct = 25;
    save.progress.stats.mistakes = 1;
    for (const letter of ["A", "B", "C", "D", "E", "F"]) save.mastery[letter] = { level: 4, attempts: 6, correct: 6, streak: 6, lastSeen: 1, due: 9 };
    expect(suggestedWpm(save, { wpm: 8 })).toEqual({ wpm: 8.5, reason: "up" });
    expect(suggestedWpm(save, { wpm: 11.5 }).wpm).toBe(12);
    expect(suggestedWpm(save, { wpm: 12 })).toEqual({ wpm: 12, reason: "keep" });
    const struggling = newSave(1);
    struggling.progress.stats.correct = 3;
    struggling.progress.stats.mistakes = 9;
    expect(suggestedWpm(struggling, { wpm: 8 })).toEqual({ wpm: 7.5, reason: "down" });
    expect(suggestedWpm(struggling, { wpm: 5 })).toEqual({ wpm: 5, reason: "keep" });
    expect(suggestedWpm(newSave(1), { wpm: 8 })).toEqual({ wpm: 8, reason: "keep" });
  });

  it("unlocks tapes and computes soft goal progress", () => {
    const save = newSave(1);
    expect(unlockedTapes(save)).toEqual([]);
    save.progress.completedLessons.push("l04");
    expect(unlockedTapes(save)).toEqual(["t01"]);
    save.progress.completedLessons.push("l12");
    expect(unlockedTapes(save)).toEqual(["t01", "t04"]);
    save.progress.completedLessons.push("l08", "l10");
    expect(unlockedTapes(save)).toEqual(["t01", "t02", "t03", "t04"]);
    const practice = defaultPractice();
    expect(dictationCompletions(practice)).toBe(0);
    practice.history.push(
      { id: "1", date: 1, mode: "dictation", score: 3, total: 3, wpm: 8 },
      { id: "2", date: 2, mode: "speed", score: 9, total: 10, wpm: 8 },
      { id: "3", date: 3, mode: "dictation", score: 2, total: 3, wpm: 8 },
      { id: "4", date: 4, mode: "dictation", score: 3, total: 3, wpm: 8 }
    );
    expect(dictationCompletions(practice)).toBe(3);
    const today = "2026-12-21";
    expect(softGoals(save, practice, today).map((g) => g.done)).toEqual([false, true, false]);
    logActivity(save, 300_000, today);
    save.progress.polaroids = ["p1", "p2", "p3", "p4", "p5"];
    const goals = softGoals(save, practice, today);
    expect(goals.every((g) => g.done)).toBe(true);
    expect(goals[0]).toMatchObject({ value: 5, target: 5 });
  });
});
