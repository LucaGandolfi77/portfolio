import { describe, expect, it } from "vitest";
import { STRINGS, localize, translate } from "../src/data/strings";
import { ENDING_PARAGRAPHS, ENDING_VARIANTS, INTRO, LESSONS, NIGHTS, NOTES } from "../src/data/story";

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function expectLoc(value: { it: string; en: string }, label: string): void {
  expect(value.it.trim().length, `${label} IT`).toBeGreaterThan(0);
  expect(value.en.trim().length, `${label} EN`).toBeGreaterThan(0);
}

describe("bilingual copy", () => {
  it("has non-empty IT and EN strings with aligned placeholders", () => {
    const keys = Object.keys(STRINGS) as Array<keyof typeof STRINGS>;
    expect(keys.length).toBeGreaterThan(120);
    for (const key of keys) {
      expect(STRINGS[key].it.trim().length, `${key} it`).toBeGreaterThan(0);
      expect(STRINGS[key].en.trim().length, `${key} en`).toBeGreaterThan(0);
      expect(placeholders(STRINGS[key].it), `${key} placeholders`).toEqual(placeholders(STRINGS[key].en));
    }
    expect(STRINGS.appTitle.it).toBe("PUNTO · LINEA");
    expect(STRINGS.appTitle.en).toBe("DOT · DASH");
    expect(STRINGS.appTagline.it).toContain("silenzio");
    expect(translate("it", "nightLabel", { n: 3 })).toBe("Notte 3 di 5");
    expect(translate("en", "nightLabel", { n: 3 })).toBe("Night 3 of 5");
    expect(translate("en", "correctBody", { symbol: "E", code: "·" })).toContain("E");
  });

  it("localizes story, lessons, notes, intro and endings", () => {
    for (const lesson of LESSONS) {
      expectLoc(lesson.title, lesson.id);
      expectLoc(lesson.brief, lesson.id);
      expectLoc(lesson.context.explain, `${lesson.id} context`);
      for (const ch of lesson.context.choices) expect(typeof ch).toBe("string");
    }
    for (const night of NIGHTS) {
      expectLoc(night.title, night.id);
      expectLoc(night.subtitle, night.id);
      expectLoc(night.epigraph, night.id);
      expectLoc(night.date, night.id);
      for (const block of night.blocks) {
        if (block.kind === "scene") {
          for (const line of block.lines) {
            expectLoc(line.text, line.who);
            expect(line.text.it.length + line.text.en.length).toBeGreaterThan(8);
          }
        }
      }
      for (const line of night.outro) expectLoc(line.text, "outro");
    }
    for (const note of NOTES) {
      expectLoc(note.title, note.id);
      expectLoc(note.text, note.id);
    }
    for (const p of INTRO) expectLoc(p, "intro");
    for (const p of ENDING_PARAGRAPHS) expectLoc(p, "ending paragraph");
    for (const v of ENDING_VARIANTS) {
      expectLoc(v.heading, v.id);
      expectLoc(v.text, v.id);
      expect(v.text.it.length).toBeGreaterThan(80);
    }
    expect(localize(STRINGS.speakerViola, "en")).toBe("Viola");
  });
});
