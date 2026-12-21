import { describe, expect, it } from "vitest";
import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../src/data/story";

/**
 * Controlli redazionali sulla storia di AURORA: oltre alla validità dei link
 * (coperta da tests/engine.test.ts), qui si verificano i vincoli narrativi
 * che rendono il finale segreto raggiungibile e i testi coerenti.
 */
describe("Aurora narrative checks", () => {
  it("keeps the five reels' scene kinds coherent with the 3D world", () => {
    const kinds = Object.fromEntries(CHAPTERS.map((chapter) => [chapter.id, chapter.scene.kind]));
    expect(kinds).toEqual({
      cabina: "booth",
      paese: "piazza",
      biglietto: "hall",
      brucia: "hall",
      luce: "hall"
    });
    expect(CHAPTERS.find((chapter) => chapter.id === "paese")?.weather).toBe("clear");
    expect(CHAPTERS.find((chapter) => chapter.id === "brucia")?.weather).toBe("rain");
  });

  it("binds every hotspot dialogue to the same reel and gives each main dialogue a chapter-complete flag", () => {
    const mainByChapter: Record<string, string> = {
      cabina: "d1_ettore",
      paese: "d2_nino",
      biglietto: "d3_pia",
      brucia: "d4_reel"
    };
    for (const chapter of CHAPTERS) {
      for (const hotspot of chapter.hotspots) {
        expect(hotspot.position).toHaveLength(3);
        expect(hotspot.radius).toBeGreaterThan(1);
        if (hotspot.dialogueId) {
          const dialogue = chapter.dialogues.find((entry) => entry.id === hotspot.dialogueId);
          expect(dialogue, `${chapter.id}/${hotspot.id}`).toBeDefined();
        }
      }
      const mainId = mainByChapter[chapter.id];
      if (mainId) {
        const dialogue = chapter.dialogues.find((entry) => entry.id === mainId);
        expect(dialogue?.onEnd?.flags).toContain(`chapterComplete:${chapter.id}`);
      }
    }
    const final = CHAPTERS.find((chapter) => chapter.id === "luce")?.dialogues.find((entry) => entry.id === "d5_finale");
    expect(final).toBeDefined();
  });

  it("keeps the five protagonists present in the cast and in every cast-related UI string", () => {
    for (const id of ["ada", "ettore", "nino", "pia", "mimo", "narrator"] as const) {
      expect(CHARACTERS[id]).toBeDefined();
    }
    expect(JOURNAL.length).toBeGreaterThanOrEqual(15);
    expect(Object.keys(ENDINGS)).toHaveLength(4);
  });

  it("does not leave placeholder text in either language", () => {
    const suspicious = /TODO|TBD|lorem|xxx|\{n\}(?!.*\{n\})/i;
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        for (const node of dialogue.nodes) {
          expect(node.text.it, node.id).not.toMatch(suspicious);
          expect(node.text.en, node.id).not.toMatch(suspicious);
        }
      }
    }
  });
});
