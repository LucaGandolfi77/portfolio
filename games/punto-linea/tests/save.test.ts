import { describe, expect, it } from "vitest";
import {
  PRACTICE_KEY, SAVE_KEY, SETTINGS_KEY, clearSave, defaultPractice, defaultSettings, emptyProgress,
  loadPractice, loadSave, loadSettings, newSave, sanitizeSave, sanitizeSettings, writePractice,
  writeSave, writeSettings
} from "../src/game/save";
import {
  advanceBlock, completeLesson, countWords, currentBlock, currentNight, evaluateEnding, finishNight,
  markContextSolved, recordSignal, signalClock, unlockNotes
} from "../src/game/progress";
import { NIGHTS, NOTES } from "../src/data/story";
import type { SaveData } from "../src/data/types";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string): string | null { return this.data.get(key) ?? null; }
  setItem(key: string, value: string): void { this.data.set(key, value); }
  removeItem(key: string): void { this.data.delete(key); }
}

describe("save persistence", () => {
  it("uses the puntoLinea.* localStorage keys", () => {
    expect(SAVE_KEY).toBe("puntoLinea.save.v1");
    expect(SETTINGS_KEY).toBe("puntoLinea.settings.v1");
    expect(PRACTICE_KEY).toBe("puntoLinea.practice.v1");
  });

  it("sanitises malformed and partial save data", () => {
    expect(sanitizeSave(null).progress.night).toBe(1);
    const dirty = {
      progress: { night: 99, blockIndex: -4, completedLessons: ["l01", "bad", "l01"], flags: { introSeen: 1 }, stats: { correct: -3, mistakes: "x" } },
      mastery: { E: { level: 99, attempts: -1, correct: 2, streak: 3, lastSeen: 5, due: "4" }, BAD: null },
      bestSpeedWpm: 999
    };
    const clean = sanitizeSave(dirty, 1000);
    expect(clean.progress.night).toBe(5);
    expect(clean.progress.blockIndex).toBe(0);
    expect(clean.progress.completedLessons).toEqual(["l01"]);
    expect(clean.progress.flags.introSeen).toBe(true);
    expect(clean.progress.stats.correct).toBe(0);
    expect(clean.progress.stats.mistakes).toBe(0);
    expect(clean.mastery.E).toMatchObject({ level: 5, attempts: 0, streak: 3, due: 4 });
    expect(clean.mastery.BAD).toBeUndefined();
    expect(clean.bestSpeedWpm).toBe(99);
    expect(clean.progress.polaroids).toEqual([]);
    expect(clean.progress.activity).toEqual({});
    const withExtras = sanitizeSave({
      progress: {
        polaroids: ["p1", "bad", "p1", "p3"],
        activity: { "2026-12-21": 125000, "bad-day": 20, "2026-12-20": -5, "2026-12-19": 999999999 }
      }
    }, 1000);
    expect(withExtras.progress.polaroids).toEqual(["p1", "p3"]);
    expect(withExtras.progress.activity).toEqual({ "2026-12-21": 125000, "2026-12-19": 86400000 });
  });

  it("round-trips save, settings and practice through storage", () => {
    const storage = new MemoryStorage();
    const save = newSave(500);
    save.progress.night = 2;
    writeSave(save, storage, 900);
    expect(loadSave(storage).progress.night).toBe(2);
    expect(loadSave(storage).progress.updatedAt).toBe(900);
    const settings = { ...defaultSettings(), lang: "en" as const, wpm: 11, tone: 720, volume: 0.5, lightsOnly: true };
    writeSettings(settings, storage);
    expect(loadSettings(storage)).toEqual(settings);
    const practice = { ...defaultPractice("2026-12-21"), dailyDone: "2026-12-21", history: [{ id: "x", date: 1, mode: "speed" as const, score: 8, total: 10, wpm: 8 }] };
    writePractice(practice, storage);
    expect(loadPractice(storage)).toEqual(practice);
    clearSave(storage);
    expect(loadSave(storage).progress.night).toBe(1);
    expect(loadSave(storage).progress.polaroids).toEqual([]);
    expect(loadSave(storage).progress.activity).toEqual({});
    expect(storage.getItem(PRACTICE_KEY)).toBeNull();
    expect(loadSettings(storage)).toEqual(defaultSettings());
    storage.setItem(SAVE_KEY, "{not json");
    expect(loadSave(storage).progress.night).toBe(1);
  });

  it("clamps settings to safe ranges", () => {
    const s = sanitizeSettings({ lang: "fr" as never, volume: 3, tone: 10, wpm: 99, farnsworth: 1, reducedMotion: "true" as never });
    expect(s.lang).toBe("it");
    expect(s.volume).toBe(1);
    expect(s.tone).toBe(500);
    expect(s.wpm).toBe(12);
    expect(s.farnsworth).toBe(5);
    expect(s.reducedMotion).toBe("auto");
  });
});

describe("story progression and endings", () => {
  it("walks every block of every night and unlocks all diary notes", () => {
    const save: SaveData = newSave(1);
    save.progress.flags.introSeen = true;
    save.progress.night = 2;
    unlockNotes(save);
    expect(save.progress.notes).toContain("n-station");
    save.progress.night = 1;
    let steps = 0;
    for (let night = 1; night <= 5; night += 1) {
      expect(currentNight(save).number).toBe(night);
      let safety = 0;
      for (;;) {
        const block = currentBlock(save);
        if (!block) break;
        steps += 1;
        if (block.kind === "scene") {
          const res = advanceBlock(save);
          if (res === "night-end" || res === "story-end") break;
        } else if (block.kind === "finale") {
          const res = advanceBlock(save);
          expect(["continue", "night-end", "story-end"]).toContain(res);
          if (res === "night-end" || res === "story-end") break;
        } else {
          const comp = completeLesson(save, block.id, 90);
          expect(save.progress.completedLessons).toContain(block.id);
          if (comp.nightEnded) break;
        }
        if (++safety > 100) throw new Error("loop");
      }
      expect(currentBlock(save)).toBeNull();
      const finished = finishNight(save);
      expect(finished.finishedNight).toBe(night);
      expect(finished.storyDone).toBe(night === 5);
      expect(finished.polaroid).toBe(`p${night}`);
      expect(save.progress.polaroids).toContain(`p${night}`);
      expect(save.progress.night).toBe(night === 5 ? 5 : night + 1);
    }
    expect(steps).toBe(NIGHTS.reduce((sum, n) => sum + n.blocks.length, 0));
    expect(save.progress.completedLessons).toHaveLength(24);
    expect(save.progress.flags.storyDone).toBe(true);
    for (const note of NOTES) expect(save.progress.notes).toContain(note.id);
  });

  it("evaluates ending variants from mastery and decoded contexts", () => {
    const save = newSave(1);
    save.progress.flags.storyDone = true;
    let ev = evaluateEnding(save);
    expect(ev.variants.map((v) => v.id)).toEqual(["patient", "lantern"]);
    expect(ev.codes).toHaveLength(3);
    expect(ev.allSeeds).toBe(false);
    for (const sym of ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T"]) {
      save.mastery[sym] = { level: 4, attempts: 6, correct: 6, streak: 5, lastSeen: 1, due: 20 };
    }
    for (let i = 0; i < 12; i += 1) markContextSolved(save, `l${String(i + 1).padStart(2, "0")}`);
    ev = evaluateEnding(save);
    expect(ev.variants.map((v) => v.id)).toEqual(["master", "plaque"]);
    expect(ev.masteredCount).toBe(20);
    expect(ev.contextsSolved).toBe(12);
    expect(ev.allSeeds).toBe(true);
    expect(countWords(save, 4)).toBe(20);
    // duplicate context marks do not count twice
    expect(markContextSolved(save, "l01")).toBe(false);
  });

  it("records signals and advances the review clock", () => {
    const save = newSave(1);
    expect(signalClock(save)).toBe(0);
    recordSignal(save, "E", true, 10);
    recordSignal(save, "E", true, 11);
    recordSignal(save, "E", true, 12);
    recordSignal(save, "E", false, 13);
    expect(save.progress.stats.correct).toBe(3);
    expect(save.progress.stats.mistakes).toBe(1);
    expect(save.mastery.E.level).toBe(1);
    expect(save.mastery.E.due).toBeGreaterThan(0);
    expect(emptyProgress(5).startedAt).toBe(5);
  });
});
