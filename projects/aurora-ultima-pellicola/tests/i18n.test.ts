import { describe, expect, it } from "vitest";
import { STRINGS } from "../src/data/strings";
import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../src/data/story";

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

function expectLocalized(value: { it: string; en: string }, label: string): void {
  expect(value.it.trim().length, `${label} (it)`).toBeGreaterThan(0);
  expect(value.en.trim().length, `${label} (en)`).toBeGreaterThan(0);
}

describe("localization contract", () => {
  it("keeps UI copy and interpolation placeholders aligned between IT and EN", () => {
    const itKeys = Object.keys(STRINGS.it).sort();
    const enKeys = Object.keys(STRINGS.en).sort();
    expect(enKeys).toEqual(itKeys);
    expect(STRINGS.it.titleEyebrow).toContain("Cinque rulli");
    expect(STRINGS.en.titleEyebrow).toContain("Five reels");
    expect(STRINGS.it.giunte).toBe("Giunte");
    expect(STRINGS.en.facts).toBe("Frames");
    expect(STRINGS.it.alliances).toBe("Alleanze");
    expect(STRINGS.en.alliances).toBe("Alliances");
    expect(STRINGS.it.finalReelLabel.length).toBeGreaterThan(0);
    expect(STRINGS.it.bookMode).toBe("Modalità lettura");
    expect(STRINGS.en.bookMode).toBe("Reading mode");
    expect(STRINGS.it.journalCollected.length).toBeGreaterThan(0);
    for (const key of itKeys as Array<keyof typeof STRINGS.it>) {
      expect(STRINGS.it[key].trim().length, `IT ${key}`).toBeGreaterThan(0);
      expect(STRINGS.en[key].trim().length, `EN ${key}`).toBeGreaterThan(0);
      expect(placeholders(STRINGS.en[key]), `placeholders for ${key}`).toEqual(
        placeholders(STRINGS.it[key])
      );
    }
  });

  it("localizes every reel, character, journal entry and ending field", () => {
    expect(CHAPTERS.length).toBe(5);
    for (const chapter of CHAPTERS) {
      expectLocalized(chapter.title, `${chapter.id}.title`);
      expectLocalized(chapter.subtitle, `${chapter.id}.subtitle`);
      expectLocalized(chapter.location, `${chapter.id}.location`);
      expectLocalized(chapter.objective, `${chapter.id}.objective`);
      for (const hotspot of chapter.hotspots) {
        expectLocalized(hotspot.label, `${hotspot.id}.label`);
        expectLocalized(hotspot.hint, `${hotspot.id}.hint`);
      }
      for (const dialogue of chapter.dialogues) {
        expectLocalized(dialogue.title, `${dialogue.id}.title`);
        for (const node of dialogue.nodes) {
          expectLocalized(node.text, `${dialogue.id}/${node.id}.text`);
          for (const choice of node.choices ?? []) {
            expectLocalized(choice.text, `${dialogue.id}/${node.id}/${choice.id}.text`);
            if (choice.lockedHint) {
              expectLocalized(choice.lockedHint, `${dialogue.id}/${node.id}/${choice.id}.lockedHint`);
            }
          }
          if (node.rewindHint) expectLocalized(node.rewindHint, `${dialogue.id}/${node.id}.rewindHint`);
          for (const [variantIndex, variant] of (node.variants ?? []).entries()) {
            expectLocalized(variant.text, `${dialogue.id}/${node.id}.variants[${variantIndex}]`);
          }
        }
      }
    }
    for (const character of Object.values(CHARACTERS)) {
      if (character.id === "narrator") continue;
      expectLocalized(character.name, `${character.id}.name`);
      expectLocalized(character.role, `${character.id}.role`);
      expectLocalized(character.bio, `${character.id}.bio`);
    }
    for (const entry of JOURNAL) {
      expectLocalized(entry.title, `${entry.id}.title`);
      expectLocalized(entry.body, `${entry.id}.body`);
    }
    for (const ending of Object.values(ENDINGS)) {
      expectLocalized(ending.title, `${ending.id}.title`);
      expectLocalized(ending.kicker, `${ending.id}.kicker`);
      expectLocalized(ending.body, `${ending.id}.body`);
      expect(ending.epilogue.length, `${ending.id}.epilogue`).toBeGreaterThan(0);
      for (const line of ending.epilogue) {
        expectLocalized(line, `${ending.id}.epilogue`);
      }
      for (const [bonusIndex, bonus] of (ending.bonusEpilogue ?? []).entries()) {
        expectLocalized(bonus.line, `${ending.id}.bonusEpilogue[${bonusIndex}]`);
      }
    }
  });
});
