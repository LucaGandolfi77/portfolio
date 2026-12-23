import { describe, expect, it } from "vitest";
import { encodeMorse, decodeMorse, symbolCode } from "../src/data/morse";
import { ENDING_CODES, ENDING_PARAGRAPHS, ENDING_VARIANTS, INTRO, LESSONS, LESSON_BY_ID, NIGHTS, NOTES, PRACTICE_LABELS } from "../src/data/story";
import { lessonsForNight } from "../src/game/progress";

describe("story and curriculum", () => {
  it("ships five nights and 24 ordered lessons", () => {
    expect(NIGHTS).toHaveLength(5);
    expect(LESSONS).toHaveLength(24);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(24);
    NIGHTS.forEach((night, i) => {
      expect(night.number).toBe(i + 1);
      expect(night.blocks.length).toBeGreaterThan(4);
      const ids = lessonsForNight(night.number);
      expect(ids.length).toBeGreaterThanOrEqual(3);
      for (const id of ids) expect(LESSON_BY_ID[id]).toBeTruthy();
    });
    expect(NIGHTS[0].title.en).toBe("The empty station");
    expect(NIGHTS[4].title.it).toBe("Alba");
    expect(NIGHTS[0].blocks.some((b) => b.kind === "lesson")).toBe(true);
    expect(NIGHTS[0].blocks.some((b) => b.kind === "scene")).toBe(true);
  });

  it("teaches letters, digits, prosigns and punctuation", () => {
    const symbols = new Set(LESSONS.flatMap((l) => l.symbols));
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") expect(symbols.has(letter), letter).toBe(true);
    for (const digit of "0123456789") expect(symbols.has(digit), digit).toBe(true);
    for (const p of ["SOS", "CQ", "DE", "K", "AR", "R", "AS", "TU", "73", "."]) expect(symbols.has(p), p).toBe(true);
    expect(LESSONS[0].symbols).toEqual(["E", "T", "I"]);
    expect(LESSONS[2].symbols).toEqual(["S", "O"]);
    expect(LESSONS[12].symbols).toEqual(["1", "2", "3"]);
  });

  it("keeps drills, context answers and messages encodable", () => {
    for (const lesson of LESSONS) {
      expect(lesson.title.it.length).toBeGreaterThan(0);
      expect(lesson.title.en.length).toBeGreaterThan(0);
      expect(lesson.brief.it.length).toBeGreaterThan(0);
      expect(lesson.brief.en.length).toBeGreaterThan(0);
      expect(lesson.drills.length).toBeGreaterThan(0);
      expect(lesson.context.choices).toContain(lesson.context.answer);
      expect(lesson.context.choices.length).toBeGreaterThanOrEqual(2);
      const code = encodeMorse(lesson.context.message);
      expect(code.length).toBeGreaterThan(0);
      expect(decodeMorse(code, { raw: true }).length).toBeGreaterThan(0);
      for (const sym of lesson.symbols) {
        const c = sym.length > 1 && /^[A-Z0-9]+$/.test(sym) ? encodeMorse(sym) : symbolCode(sym);
        expect(c, `${lesson.id}:${sym}`).toMatch(/^[.\-\s]+$/);
      }
    }
    expect(encodeMorse(LESSON_BY_ID.l20.context.message)).toBe(encodeMorse("ARIA SERENA?"));
  });

  it("contains a full melancholic cast, diary pages and ending", () => {
    const speakers = new Set(NIGHTS.flatMap((n) => n.blocks.flatMap((b) => (b.kind === "scene" ? b.lines.map((l) => l.who) : []))));
    for (const who of ["narrator", "viola", "bianca", "sandro", "michele"]) expect(speakers.has(who as never), who).toBe(true);
    expect(NIGHTS.some((n) => n.blocks.some((b) => b.kind === "scene" && b.lines.some((l) => l.who === "briciola")))).toBe(true);
    expect(NOTES).toHaveLength(10);
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(10);
    for (const note of NOTES) {
      expect(note.title.it.length + note.title.en.length).toBeGreaterThan(5);
      expect(note.text.it.length + note.text.en.length).toBeGreaterThan(30);
      expect(note.night).toBeGreaterThanOrEqual(1);
      expect(note.night).toBeLessThanOrEqual(5);
    }
    expect(NOTES.some((n) => n.lesson)).toBe(true);
    expect(INTRO).toHaveLength(3);
    expect(ENDING_PARAGRAPHS).toHaveLength(3);
    expect(ENDING_CODES).toEqual(["CQ CQ DE I4RON K", "ARIA SERENA", "73 TU"]);
    expect(ENDING_VARIANTS.map((v) => v.id).sort()).toEqual(["lantern", "master", "patient", "plaque"]);
    expect(Object.keys(PRACTICE_LABELS)).toHaveLength(5);
    for (const p of ENDING_PARAGRAPHS) expect(encodeMorse(p.en).length).toBeGreaterThan(10);
  });
});
