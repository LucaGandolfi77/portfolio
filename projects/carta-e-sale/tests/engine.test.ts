import { describe, expect, it } from "vitest";
import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../src/data/story";
import type { StoryState } from "../src/data/types";
import {
  activeJournal,
  activeNode,
  advanceChapter,
  advanceDialogue,
  availableHotspots,
  canRewind,
  chooseOption,
  currentChapter,
  endingFor,
  findDialogue,
  initialState,
  isChapterComplete,
  rewindDialogue,
  startDialogue,
  visibleChoices
} from "../src/game/engine";

function runDialogue(state: StoryState, id: string, picks: string[] = []): StoryState {
  let next = startDialogue(state, id);
  let guard = 0;
  const queue = [...picks];
  while (next.dialogue && guard < 60) {
    guard += 1;
    const node = activeNode(next);
    if (!node) throw new Error(`No active node in ${id}`);
    if (node.choices?.length) {
      const choices = visibleChoices(next).filter((view) => !view.locked);
      const wanted = queue.shift();
      const pick = (wanted ? choices.find((view) => view.choice.id === wanted) : undefined) ?? choices[0];
      if (!pick) throw new Error(`No available choice in ${id} at ${node.id}`);
      next = chooseOption(next, pick.choice.id);
    } else {
      next = advanceDialogue(next);
    }
  }
  if (guard >= 60) throw new Error(`Dialogue ${id} did not terminate`);
  return next;
}

describe("story data", () => {
  it("has five chapters, each with a complete cast of dialogues and hotspots", () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(CHAPTERS.map((chapter) => chapter.number)).toEqual([1, 2, 3, 4, 5]);
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual([
      "bassaMarea",
      "paese",
      "temporale",
      "tavola",
      "ultimaGuardia"
    ]);
    for (const chapter of CHAPTERS) {
      expect(chapter.dialogues.length).toBeGreaterThan(3);
      expect(chapter.hotspots.length).toBeGreaterThan(3);
      for (const dialogue of chapter.dialogues) {
        expect(dialogue.chapter).toBe(chapter.id);
        expect(findDialogue(dialogue.id)).toBe(dialogue);
      }
      for (const hotspot of chapter.hotspots) {
        expect(hotspot.chapter).toBe(chapter.id);
        if (hotspot.dialogueId) expect(findDialogue(hotspot.dialogueId)?.chapter).toBe(chapter.id);
      }
    }
  });

  it("has valid node links, choices and localized text", () => {
    const ids = new Set<string>();
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        expect(ids.has(dialogue.id)).toBe(false);
        ids.add(dialogue.id);
        const nodeIds = new Set(dialogue.nodes.map((node) => node.id));
        expect(nodeIds.size).toBe(dialogue.nodes.length);
        expect(nodeIds.has(dialogue.start)).toBe(true);
        for (const node of dialogue.nodes) {
          expect(node.text.it.length).toBeGreaterThan(0);
          expect(node.text.en.length).toBeGreaterThan(0);
          if (node.next) expect(nodeIds.has(node.next)).toBe(true);
          for (const choice of node.choices ?? []) {
            expect(choice.text.it.length).toBeGreaterThan(0);
            expect(choice.text.en.length).toBeGreaterThan(0);
            if (choice.next) expect(nodeIds.has(choice.next)).toBe(true);
            if (choice.ending) expect(ENDINGS[choice.ending]).toBeDefined();
          }
        }
      }
    }
  });

  it("keeps every journal requirement backed by a fact or flag used in the story", () => {
    const facts = new Set<string>();
    const flags = new Set<string>();
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        for (const node of dialogue.nodes) {
          (node.effects?.facts ?? []).forEach((fact) => facts.add(fact));
          (node.effects?.flags ?? []).forEach((flag) => flags.add(flag));
          for (const choice of node.choices ?? []) {
            (choice.effects?.facts ?? []).forEach((fact) => facts.add(fact));
            (choice.effects?.flags ?? []).forEach((flag) => flags.add(flag));
          }
        }
        (dialogue.onEnd?.facts ?? []).forEach((fact) => facts.add(fact));
        (dialogue.onEnd?.flags ?? []).forEach((flag) => flags.add(flag));
      }
    }
    for (const entry of JOURNAL) {
      for (const fact of entry.requires?.facts ?? []) expect(facts.has(fact)).toBe(true);
      for (const flag of entry.requires?.flags ?? []) expect(flags.has(flag)).toBe(true);
    }
  });

  it("has a character record for every speaker and a complete ending set", () => {
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        for (const node of dialogue.nodes) expect(CHARACTERS[node.speaker]).toBeDefined();
      }
    }
    expect(Object.keys(ENDINGS).sort()).toEqual(["archive", "community", "release"]);
    for (const ending of Object.values(ENDINGS)) {
      expect(ending.title.it.length).toBeGreaterThan(2);
      expect(ending.title.en.length).toBeGreaterThan(2);
      expect(ending.epilogue.length).toBe(3);
    }
  });
});

describe("engine: silence, facts and Reflection", () => {
  it("rewards waiting in silence with a fact and a flag", () => {
    let state = startDialogue(initialState(), "c1_ada");
    expect(activeNode(state)?.id).toBe("a1");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("a2");
    state = chooseOption(state, "wait");
    expect(activeNode(state)?.id).toBe("a3");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("a5");
    state = advanceDialogue(state);
    expect(state.dialogue).toBeNull();
    expect(state.facts).toContain("adaSguardo");
    expect(state.flags).toContain("ascolto");
    expect(state.flags).not.toContain("paroleVuote");
  });

  it("lets you retry the silence after a wrong answer, removing the hurt flag", () => {
    let state = startDialogue(initialState(), "c1_ada");
    state = advanceDialogue(state);
    state = chooseOption(state, "fill");
    expect(state.flags).toContain("paroleVuote");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("a4b");
    state = chooseOption(state, "waitAgain");
    expect(state.flags).not.toContain("paroleVuote");
    expect(state.flags).toContain("ascolto");
    expect(state.facts).toContain("adaSguardo");
    expect(activeNode(state)?.id).toBe("a3");
  });

  it("rewinds a finished dialogue keeping the words and restoring the flags", () => {
    let state = initialState();
    state = advanceDialogue(startDialogue(state, "c1_faro"));
    state = chooseOption(state, "lookLamp");
    state = advanceDialogue(state);
    expect(state.dialogue).toBeNull();
    expect(state.facts).toEqual(expect.arrayContaining(["faroScade", "faroVivo"]));
    expect(canRewind(state)).toBe(true);
    state = rewindDialogue(state);
    expect(state.dialogue?.dialogueId).toBe("c1_faro");
    expect(state.dialogue?.rewound).toBe(true);
    expect(activeNode(state)?.id).toBe("f1");
    expect(state.facts).toEqual(expect.arrayContaining(["faroScade", "faroVivo"]));
    expect(state.rewinds).toBe(1);
    expect(state.lastDialogue).toBeNull();
  });

  it("hides-locks the permission option with a hint until Ada's silence is learned", () => {
    let state = startDialogue(initialState(), "c1_casa");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("h2");
    const ask = visibleChoices(state).find((view) => view.choice.id === "askAda");
    expect(ask).toBeDefined();
    expect(ask?.locked).toBe(true);
    expect(() => chooseOption(state, "askAda")).toThrow(/locked/);
    const open = visibleChoices(state).find((view) => view.choice.id === "openJar");
    expect(open?.locked).toBe(false);
  });
});

describe("engine: chapters and endings", () => {
  it("completes chapter one through the first jar and opens chapter two", () => {
    let state = initialState();
    state = runDialogue(state, "c1_ada");
    state = runDialogue(state, "c1_casa");
    expect(state.flags).toContain("chapterComplete:bassaMarea");
    expect(state.facts).toEqual(expect.arrayContaining(["lettera1", "primoBarattolo"]));
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    expect(advanceChapter(state).chapter).toBe(2);
  });

  it("does not advance a chapter that is not complete", () => {
    expect(advanceChapter(initialState()).chapter).toBe(1);
  });

  it("reaches the community ending through a coherent five-episode path", () => {
    let state: StoryState = initialState();
    // Episode 1: ascolto + adaSguardo + first jar
    state = runDialogue(state, "c1_ada");
    state = runDialogue(state, "c1_lia");
    state = runDialogue(state, "c1_casa");
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);
    // Episode 2
    state = runDialogue(state, "c2_rina");
    state = runDialogue(state, "c2_nino");
    state = runDialogue(state, "c2_elia");
    state = runDialogue(state, "c2_lia");
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);
    // Episode 3
    state = runDialogue(state, "c3_ada");
    state = runDialogue(state, "c3_lia");
    state = runDialogue(state, "c3_nino");
    state = runDialogue(state, "c3_lanterna");
    expect(state.facts).toEqual(expect.arrayContaining(["lucePerVittoria", "diarioFaro", "lettera3"]));
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);
    // Episode 4
    state = runDialogue(state, "c4_ada");
    state = runDialogue(state, "c4_lia");
    state = runDialogue(state, "c4_elia");
    state = runDialogue(state, "c4_tavola");
    expect(state.facts).toEqual(expect.arrayContaining(["tavolaLuce", "primaConversazione", "lettera4"]));
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);
    // Episode 5
    state = runDialogue(state, "c5_ada");
    state = runDialogue(state, "c5_lia");
    state = runDialogue(state, "c5_elia");
    state = runDialogue(state, "c5_finale", ["community"]);
    expect(state.finalChoice).toBe("community");
    expect(endingFor(state)?.id).toBe("community");
    expect(activeJournal(state).some((entry) => entry.id === "j-final")).toBe(true);
    expect(activeJournal(state).some((entry) => entry.id === "j-primo")).toBe(true);
  });

  it("supports the archive and release endings directly", () => {
    for (const choice of ["archive", "release"] as const) {
      let state: StoryState = { ...initialState(), chapter: 5 };
      state = runDialogue(state, "c5_finale", [choice]);
      expect(state.finalChoice).toBe(choice);
      expect(endingFor(state)?.id).toBe(choice);
      expect(state.facts).toContain("finaleScelto");
    }
  });

  it("locks the community ending until the light table, flashes and patience are found", () => {
    let state: StoryState = { ...initialState(), chapter: 5 };
    state = startDialogue(state, "c5_finale");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("f2");
    const community = visibleChoices(state).find((view) => view.choice.id === "community");
    expect(community).toBeDefined();
    expect(community?.locked).toBe(true);
    expect(community?.choice.lockedHint).toBeDefined();
    expect(() => chooseOption(state, "community")).toThrow(/locked/);

    const ready: StoryState = {
      ...initialState(),
      chapter: 5,
      facts: ["tavolaLuce", "primaConversazione", "linguaLuce"],
      flags: ["ascolto"]
    };
    let unlocked = startDialogue(ready, "c5_finale");
    unlocked = advanceDialogue(unlocked);
    const view = visibleChoices(unlocked).find((entry) => entry.choice.id === "community");
    expect(view?.locked).toBe(false);
    unlocked = chooseOption(unlocked, "community");
    expect(unlocked.finalChoice).toBe("community");
  });

  it("exposes only available hotspots and keeps the retryable silence scene", () => {
    let state = runDialogue(initialState(), "c1_casa");
    expect(availableHotspots(state, currentChapter(state)).some((hotspot) => hotspot.id === "casa")).toBe(false);
    state = runDialogue(state, "c1_ada", ["fill", "leaveQuiet"]);
    expect(availableHotspots(state, currentChapter(state)).some((hotspot) => hotspot.id === "ada")).toBe(true);
  });
});
