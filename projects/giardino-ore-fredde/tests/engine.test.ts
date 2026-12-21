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
  endingBonusLines,
  endingFor,
  endingPeople,
  findDialogue,
  initialState,
  isChapterComplete,
  rewindDialogue,
  startDialogue,
  visibleChoices
} from "../src/game/engine";

const FIVE_SEEDS = ["semeNella", "semeSami", "semeRosa", "semeMira", "semeTeo"];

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
      "ultimaEstate",
      "vendemmiaApi",
      "oraFredda",
      "primaGelata",
      "disgelo"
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
    expect(Object.keys(ENDINGS).sort()).toEqual(["open", "rest", "sown"]);
    for (const ending of Object.values(ENDINGS)) {
      expect(ending.title.it.length).toBeGreaterThan(2);
      expect(ending.title.en.length).toBeGreaterThan(2);
      expect(ending.epilogue.length).toBe(3);
      expect(ending.bonusEpilogue?.length).toBeGreaterThan(0);
      expect(ending.peopleEpilogue?.length).toBe(4);
    }
  });
});

describe("engine: care, seeds and Ripiantare", () => {
  it("opens the chapter with a seed and a chapter flag", () => {
    let state = startDialogue(initialState(), "g1_serra");
    expect(activeNode(state)?.id).toBe("s1");
    state = advanceDialogue(state);
    state = advanceDialogue(state);
    state = advanceDialogue(state);
    expect(state.dialogue).toBeNull();
    expect(state.facts).toEqual(expect.arrayContaining(["serraAperta", "semeNella"]));
    expect(state.flags).toContain("chapterComplete:ultimaEstate");
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
  });

  it("replants a finished conversation keeping the seeds and restoring the flags", () => {
    let state = runDialogue(initialState(), "g1_mira");
    expect(state.facts).toEqual(expect.arrayContaining(["taccuinoMira", "semeMira"]));
    expect(canRewind(state)).toBe(true);
    state = rewindDialogue(state);
    expect(state.dialogue?.dialogueId).toBe("g1_mira");
    expect(state.dialogue?.rewound).toBe(true);
    expect(activeNode(state)?.id).toBe("m1");
    expect(state.facts).toEqual(expect.arrayContaining(["taccuinoMira", "semeMira"]));
    expect(state.rewinds).toBe(1);
    expect(state.lastDialogue).toBeNull();
  });

  it("offers two gentle branches in G1 Sami's hives and records the facts", () => {
    let state = startDialogue(initialState(), "g1_sami");
    state = advanceDialogue(state);
    state = advanceDialogue(state);
    state = chooseOption(state, "listen");
    state = advanceDialogue(state);
    expect(state.dialogue).toBeNull();
    expect(state.flags).toContain("samiAscoltato");
    expect(state.facts).toContain("arnieVuote");
  });

  it("exposes only available hotspots once a dialogue is completed", () => {
    let state = runDialogue({ ...initialState(), chapter: 2 }, "g2_cassetta");
    expect(availableHotspots(state, currentChapter(state)).some((hotspot) => hotspot.id === "cassetta")).toBe(false);
    expect(availableHotspots(state, currentChapter(state)).some((hotspot) => hotspot.id === "arnie")).toBe(true);
  });
});

describe("engine: chapters and endings", () => {
  it("advances chapter one through opening the greenhouse", () => {
    let state = runDialogue(initialState(), "g1_serra");
    expect(state.flags).toContain("chapterComplete:ultimaEstate");
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    expect(advanceChapter(state).chapter).toBe(2);
  });

  it("does not advance a chapter that is not complete", () => {
    expect(advanceChapter(initialState()).chapter).toBe(1);
  });

  it("reaches the sown ending through a coherent five-episode path", () => {
    let state: StoryState = initialState();
    state = runDialogue(state, "g1_serra");
    state = advanceChapter(state);
    state = runDialogue(state, "g2_api");
    state = runDialogue(state, "g2_rosa");
    state = runDialogue(state, "g2_teo");
    state = runDialogue(state, "g2_cassetta");
    expect(state.facts).toEqual(expect.arrayContaining(["semeSami", "semeRosa", "semeTeo", "cassettaSemi"]));
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);
    state = runDialogue(state, "g3_oraFredda");
    state = runDialogue(state, "g3_rosa");
    state = runDialogue(state, "g3_mira");
    state = runDialogue(state, "g3_teo");
    expect(state.facts).toEqual(expect.arrayContaining(["oraFredda", "nebbiaValle"]));
    state = advanceChapter(state);
    state = runDialogue(state, "g4_gelata");
    state = runDialogue(state, "g4_sami");
    state = runDialogue(state, "g4_rosa");
    state = runDialogue(state, "g4_mira");
    expect(state.facts).toEqual(expect.arrayContaining(["primaGelata", "mieleInverno"]));
    state = advanceChapter(state);
    state = runDialogue(state, "g5_sami");
    state = runDialogue(state, "g5_rosa");
    state = runDialogue(state, "g5_mira");
    state = runDialogue(state, "g5_teo");
    state = runDialogue(state, "g5_finale", ["sown"]);
    expect(state.finalChoice).toBe("sown");
    expect(endingFor(state)?.id).toBe("sown");
    for (const fact of FIVE_SEEDS) expect(state.facts).toContain(fact);
    expect(activeJournal(state).some((entry) => entry.id === "j-final")).toBe(true);
    expect(activeJournal(state).some((entry) => entry.id === "j-cinqueSemi")).toBe(true);
  });

  it("supports the open and rest endings directly", () => {
    for (const choice of ["open", "rest"] as const) {
      let state: StoryState = { ...initialState(), chapter: 5 };
      state = runDialogue(state, "g5_finale", [choice]);
      expect(state.finalChoice).toBe(choice);
      expect(endingFor(state)?.id).toBe(choice);
      expect(state.facts).toContain("finaleScelto");
    }
  });

  it("locks the sown ending until all five seeds and listening are found", () => {
    let state: StoryState = { ...initialState(), chapter: 5 };
    state = startDialogue(state, "g5_finale");
    state = advanceDialogue(state);
    expect(activeNode(state)?.id).toBe("f2");
    const sown = visibleChoices(state).find((view) => view.choice.id === "sown");
    expect(sown).toBeDefined();
    expect(sown?.locked).toBe(true);
    expect(sown?.choice.lockedHint).toBeDefined();
    expect(() => chooseOption(state, "sown")).toThrow(/locked/);

    const ready: StoryState = {
      ...initialState(),
      chapter: 5,
      facts: [...FIVE_SEEDS],
      flags: ["ascolto"]
    };
    let unlocked = startDialogue(ready, "g5_finale");
    unlocked = advanceDialogue(unlocked);
    const view = visibleChoices(unlocked).find((entry) => entry.choice.id === "sown");
    expect(view?.locked).toBe(false);
    unlocked = chooseOption(unlocked, "sown");
    expect(unlocked.finalChoice).toBe("sown");
  });
});

describe("engine: bonus epilogues and people", () => {
  it("keeps the five-seed journal entry and bonus epilogues hidden until every seed is found", () => {
    const partial: StoryState = { ...initialState(), chapter: 5, finalChoice: "open", facts: ["lettera1", "lettera2"] };
    expect(activeJournal(partial).some((entry) => entry.id === "j-cinqueSemi")).toBe(false);
    expect(endingBonusLines(partial, endingFor(partial)!)).toEqual([]);
    const complete: StoryState = { ...partial, facts: [...FIVE_SEEDS] };
    expect(activeJournal(complete).some((entry) => entry.id === "j-cinqueSemi")).toBe(true);
    for (const endingId of ["open", "rest", "sown"] as const) {
      const lines = endingBonusLines({ ...complete, finalChoice: endingId }, ENDINGS[endingId]);
      expect(lines.length, `${endingId} bonus lines`).toBe(2);
      for (const line of lines) {
        expect(line.it.length).toBeGreaterThan(10);
        expect(line.en.length).toBeGreaterThan(10);
      }
    }
  });

  it("shows people epilogues only for the characters whose seeds you carry", () => {
    const ending = ENDINGS.open;
    const none: StoryState = { ...initialState(), chapter: 5, finalChoice: "open" };
    expect(endingPeople(none, ending)).toEqual([]);
    const heard: StoryState = { ...none, facts: [...FIVE_SEEDS] };
    const people = endingPeople(heard, ending);
    expect(people.map((entry) => entry.character).sort()).toEqual(["mira", "rosa", "sami", "teo"]);
    for (const entry of people) {
      expect(entry.text.it.length).toBeGreaterThan(20);
      expect(entry.text.en.length).toBeGreaterThan(20);
    }
  });

  it("exposes a bonus fifth seed in the seed box vignette", () => {
    let state = runDialogue({ ...initialState(), chapter: 2 }, "g2_cassetta");
    expect(state.facts).toEqual(expect.arrayContaining(["cassettaSemi", "semiRaccolti"]));
    state = runDialogue({ ...state, chapter: 3 }, "g3_mira");
    expect(state.facts).toEqual(expect.arrayContaining(["taccuinoOre", "semeMira"]));
  });
});
