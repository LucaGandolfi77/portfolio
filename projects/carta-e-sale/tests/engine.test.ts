import { describe, expect, it } from "vitest";
import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../src/data/story";
import type { StoryState } from "../src/data/types";
import {
  activeJournal,
  activeNode,
  activeScene,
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
  resolveSignal,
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
    if (node.signal) {
      next = resolveSignal(next, node.signal.expect).state;
    } else if (node.choices?.length) {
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
    expect(activeNode(state)?.id).toBe("f_lamp");
    state = resolveSignal(state, "three").state;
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
    unlocked = resolveSignal(unlocked, "three").state;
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

describe("engine: language of flashes (signals)", () => {
  function atLamp(state: StoryState): StoryState {
    let next = startDialogue(state, "c1_lia");
    next = advanceDialogue(next);
    next = advanceDialogue(next);
    next = chooseOption(next, "mother");
    next = advanceDialogue(next);
    next = advanceDialogue(next);
    return next;
  }

  it("keeps the node open on a wrong signal and advances on the right one", () => {
    let state = atLamp(initialState());
    expect(activeNode(state)?.id).toBe("l_lamp");
    const wrong = resolveSignal(state, "two");
    expect(wrong.correct).toBe(false);
    expect(wrong.state).toBe(state);
    expect(activeNode(wrong.state)?.id).toBe("l_lamp");
    expect(wrong.state.facts).not.toContain("primoLampo");
    expect(canRewind(wrong.state)).toBe(true);
    expect(() => advanceDialogue(wrong.state)).toThrow(/signal/);
    const right = resolveSignal(state, "three");
    expect(right.correct).toBe(true);
    expect(activeNode(right.state)?.id).toBe("l_fine");
    expect(right.state.facts).toContain("primoLampo");
    const done = advanceDialogue(right.state);
    expect(done.dialogue).toBeNull();
    expect(done.completed).toContain("c1_lia");
  });

  it("threads the signal through chapters 3, 4 and 5 with the right codes", () => {
    const codes: Array<["c3_lanterna" | "c4_tavola" | "c5_finale", number, "one" | "two" | "three"]> = [
      ["c3_lanterna", 3, "two"],
      ["c4_tavola", 4, "one"],
      ["c5_finale", 5, "three"]
    ];
    for (const [id, chapter, expectCode] of codes) {
      let state: StoryState = { ...initialState(), chapter };
      state = startDialogue(state, id);
      let found = false;
      let guard = 0;
      while (state.dialogue && guard < 30) {
        guard += 1;
        const node = activeNode(state);
        if (!node) throw new Error("missing node");
        if (node.signal) {
          expect(node.signal.expect).toBe(expectCode);
          expect(resolveSignal(state, expectCode).correct).toBe(true);
          found = true;
          break;
        }
        state = node.choices?.length ? chooseOption(state, node.choices[0].id) : advanceDialogue(state);
      }
      expect(found, `${id} has a signal challenge`).toBe(true);
    }
  });

  it("exposes the lamp room scene only for the dialogues that use it", () => {
    expect(activeScene(initialState())).toBe("exterior");
    let state = startDialogue(initialState(), "c1_lia");
    expect(activeScene(state)).toBe("exterior");
    state = startDialogue({ ...initialState(), chapter: 3 }, "c3_lanterna");
    expect(activeScene(state)).toBe("lampRoom");
    state = startDialogue({ ...initialState(), chapter: 5 }, "c5_finale");
    expect(activeScene(state)).toBe("lampRoom");
  });
});

describe("engine: missing jars, bonus epilogue and people", () => {
  it("unlocks 2021-2017 jars through the optional dialogues and journal entries", () => {
    let state = runDialogue({ ...initialState(), chapter: 2 }, "c2_barattoli");
    expect(state.facts).toEqual(expect.arrayContaining(["lettera5", "lettera6"]));
    state = runDialogue({ ...state, chapter: 3 }, "c3_giornale");
    expect(state.facts).toContain("lettera7");
    state = runDialogue({ ...state, chapter: 4 }, "c4_barattoli");
    expect(state.facts).toEqual(expect.arrayContaining(["lettera8", "lettera9"]));
    const entries = activeJournal(state).map((entry) => entry.id);
    expect(entries).toEqual(expect.arrayContaining(["j-2021", "j-2020", "j-2019", "j-2018", "j-2017"]));
  });

  it("keeps the ninth-jar bonus hidden until every letter is found", () => {
    const partial: StoryState = { ...initialState(), chapter: 5, finalChoice: "archive", facts: ["lettera1", "lettera2"] };
    expect(activeJournal(partial).some((entry) => entry.id === "j-tutti")).toBe(false);
    expect(endingBonusLines(partial, endingFor(partial)!)).toEqual([]);
    const allFacts = ["lettera1", "lettera2", "lettera3", "lettera4", "lettera5", "lettera6", "lettera7", "lettera8", "lettera9"];
    const complete: StoryState = { ...partial, facts: allFacts };
    expect(activeJournal(complete).some((entry) => entry.id === "j-tutti")).toBe(true);
    for (const endingId of ["archive", "release", "community"] as const) {
      const ending = ENDINGS[endingId];
      const lines = endingBonusLines({ ...complete, finalChoice: endingId }, ending);
      expect(lines.length, `${endingId} bonus lines`).toBe(2);
      for (const line of lines) {
        expect(line.it.length).toBeGreaterThan(10);
        expect(line.en.length).toBeGreaterThan(10);
      }
    }
  });

  it("shows people epilogues only for the characters you actually listened to", () => {
    const ending = ENDINGS.community;
    const none: StoryState = { ...initialState(), chapter: 5, finalChoice: "community" };
    expect(endingPeople(none, ending)).toEqual([]);
    const heard: StoryState = {
      ...none,
      facts: ["postoElia", "linguaLuce", "lettera2", "nottePadre"]
    };
    const people = endingPeople(heard, ending);
    expect(people.map((entry) => entry.character).sort()).toEqual(["elia", "lia", "nino", "rina"]);
    for (const entry of people) {
      expect(entry.text.it.length).toBeGreaterThan(20);
      expect(entry.text.en.length).toBeGreaterThan(20);
    }
  });
});
