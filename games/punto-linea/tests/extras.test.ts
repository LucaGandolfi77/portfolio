import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DICTATION_TAPES, FINALE_MESSAGE, POLAROIDS, SOFT_GOALS, TAPE_BY_ID } from "../src/data/extras";
import { codeForText, decodeMorse, encodeMorse, matchesSymbol } from "../src/data/morse";
import { LESSON_BY_ID, NIGHTS } from "../src/data/story";
import { lessonNumber } from "../src/game/progress";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("dictation tapes", () => {
  it("ships twelve unlockable tapes tied to lessons", () => {
    expect(DICTATION_TAPES).toHaveLength(12);
    expect(new Set(DICTATION_TAPES.map((t) => t.id)).size).toBe(12);
    let last = 0;
    for (const tape of DICTATION_TAPES) {
      expect(LESSON_BY_ID[tape.unlockLesson], tape.id).toBeTruthy();
      const num = lessonNumber(tape.unlockLesson);
      expect(num, tape.id).toBeGreaterThanOrEqual(last);
      last = num;
      expect(tape.groups.length).toBeGreaterThanOrEqual(2);
      expect(tape.title.it.length + tape.title.en.length).toBeGreaterThan(6);
      expect(tape.intro.it.length + tape.intro.en.length).toBeGreaterThan(12);
      for (const group of tape.groups) {
        expect(group).toBe(group.toUpperCase());
        expect(encodeMorse(group).length).toBeGreaterThan(0);
        expect(decodeMorse(encodeMorse(group)).replaceAll(" ", "")).toBe(group.replaceAll(" ", ""));
      }
    }
    expect(TAPE_BY_ID.t01.groups).toEqual(["SERA", "MARE", "DORA"]);
    expect(TAPE_BY_ID.t01.unlockLesson).toBe("l04");
    expect(TAPE_BY_ID.t12.unlockLesson).toBe("l24");
  });

  it("only uses symbols learned by the unlocking lesson", () => {
    const firstTape = DICTATION_TAPES[0];
    const learned = new Set<string>([" ", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    for (const lesson of Object.values(LESSON_BY_ID)) {
      if (lessonNumber(lesson.id) > lessonNumber(firstTape.unlockLesson)) break;
      for (const s of lesson.symbols) for (const ch of s) learned.add(ch);
    }
    for (const group of firstTape.groups) {
      for (const ch of group) expect(learned.has(ch), `${group}:${ch}`).toBe(true);
    }
  });
});

describe("polaroids and finale", () => {
  it("has one polaroid per night with an existing illustration", () => {
    expect(POLAROIDS).toHaveLength(5);
    expect(POLAROIDS.map((p) => p.night)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(POLAROIDS.map((p) => p.id)).size).toBe(5);
    for (const pol of POLAROIDS) {
      expect(pol.title.it.trim().length).toBeGreaterThan(0);
      expect(pol.title.en.trim().length).toBeGreaterThan(0);
      expect(pol.caption.it.length).toBeGreaterThan(30);
      expect(pol.caption.en.length).toBeGreaterThan(30);
      expect(existsSync(join(ROOT, "public", pol.image)), pol.image).toBe(true);
    }
    expect(SOFT_GOALS.map((g) => g.id)).toEqual(["daily", "dictation", "polaroids"]);
  });

  it("places the interactive finale after lesson 24 and before the final scene", () => {
    const blocks = NIGHTS[4].blocks;
    const finaleIndex = blocks.findIndex((b) => b.kind === "finale");
    const l24 = blocks.findIndex((b) => b.kind === "lesson" && b.id === "l24");
    const n5d = blocks.findIndex((b) => b.kind === "scene" && b.id === "n5-d");
    expect(finaleIndex).toBeGreaterThan(l24);
    expect(finaleIndex).toBeLessThan(n5d);
    expect(NIGHTS.flatMap((n) => n.blocks).filter((b) => b.kind === "finale")).toHaveLength(1);
    expect(FINALE_MESSAGE).toContain("ARIA SERENA");
    expect(FINALE_MESSAGE).toContain("73, VIOLA");
    expect(encodeMorse(FINALE_MESSAGE).length).toBeGreaterThan(20);
  });

  it("matches keyed rhythms for words, prosigns and phrases", () => {
    const rhythm = (text: string) => codeForText(text).replace(/[^.-]/g, "");
    expect(rhythm("ARIA SERENA")).toBe(matchesInput("ARIA SERENA"));
    expect(matchesSymbol(".- .-. .. .- ... . .-. . -. .-", "ARIA SERENA")).toBe(true);
    expect(matchesSymbol(".-.-...-.", "SERA")).toBe(false);
    expect(matchesSymbol(rhythm("SERA"), "SERA")).toBe(true);
    expect(matchesSymbol(rhythm("73"), "73")).toBe(true);
    expect(matchesSymbol(rhythm("QTH"), "QTH")).toBe(true);
    expect(matchesSymbol("--.- - ....".replace(/[^.-]/g, ""), "QTH")).toBe(true);
    expect(matchesSymbol("", "E")).toBe(false);
    expect(matchesSymbol("...---...", "SOS")).toBe(true);
    expect(matchesSymbol(".-.-.", "AR")).toBe(true);
    expect(codeForText("E")).toBe(".");
    expect(codeForText("SOS")).toBe("...---...");
    expect(codeForText("aria serena")).toBe(encodeMorse("ARIA SERENA"));
  });
});

function matchesInput(text: string): string {
  return codeForText(text).replace(/[^.-]/g, "");
}
