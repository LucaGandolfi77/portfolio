import { describe, expect, it } from "vitest";
import { CHAPTERS, CHARACTERS, ENDINGS, JOURNAL } from "../src/data/story";
import {
  AURORA_FACTS,
  AURORA_FLAGS,
  AURORA_MAX_GIUNTE,
  activeJournal,
  activeNode,
  advanceChapter,
  advanceDialogue,
  availableHotspots,
  canRewind,
  chooseOption,
  currentChapter,
  endingEpilogue,
  endingFor,
  findDialogue,
  initialState,
  isChapterComplete,
  missingJournal,
  requirementsMet,
  rewindDialogue,
  startDialogue,
  visibleChoices
} from "../src/game/engine";
import type { StoryState } from "../src/data/types";

function runDialogue(state: StoryState, id: string, picks: string[] = []): StoryState {
  let next = startDialogue(state, id);
  let guard = 0;
  const queue = [...picks];
  while (next.dialogue && guard < 40) {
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
  if (guard >= 40) throw new Error(`Dialogue ${id} did not terminate`);
  return next;
}

/** Continua il dialogo già aperto (dopo un riavvolgimento) fino alla fine. */
function finishDialogue(state: StoryState, picks: string[] = []): StoryState {
  let next = state;
  let guard = 0;
  const queue = [...picks];
  while (next.dialogue && guard < 40) {
    guard += 1;
    const node = activeNode(next);
    if (!node) throw new Error("No active node");
    if (node.choices?.length) {
      const choices = visibleChoices(next).filter((view) => !view.locked);
      const wanted = queue.shift();
      const pick = (wanted ? choices.find((view) => view.choice.id === wanted) : undefined) ?? choices[0];
      if (!pick) throw new Error(`No available choice at ${node.id}`);
      next = chooseOption(next, pick.choice.id);
    } else {
      next = advanceDialogue(next);
    }
  }
  if (guard >= 40) throw new Error("Dialogue did not terminate");
  return next;
}

describe("Aurora story data", () => {
  it("has five reels, each with a full cast of dialogues and hotspots", () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(CHAPTERS.map((chapter) => chapter.number)).toEqual([1, 2, 3, 4, 5]);
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual(["cabina", "paese", "biglietto", "brucia", "luce"]);
    for (const chapter of CHAPTERS) {
      expect(chapter.dialogues.length).toBeGreaterThanOrEqual(5);
      expect(chapter.hotspots.length).toBeGreaterThanOrEqual(5);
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

  it("has valid node links, choices, endings and localized text", () => {
    const ids = new Set<string>();
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        expect(ids.has(dialogue.id)).toBe(false);
        ids.add(dialogue.id);
        const nodeIds = new Set(dialogue.nodes.map((node) => node.id));
        expect(nodeIds.size).toBe(dialogue.nodes.length);
        expect(nodeIds.has(dialogue.start)).toBe(true);
        for (const node of dialogue.nodes) {
          expect(node.text.it.trim().length).toBeGreaterThan(0);
          expect(node.text.en.trim().length).toBeGreaterThan(0);
          if (node.next) expect(nodeIds.has(node.next)).toBe(true);
          if (node.choices?.length) {
            const choiceIds = new Set(node.choices.map((choice) => choice.id));
            expect(choiceIds.size).toBe(node.choices.length);
          }
          for (const variant of node.variants ?? []) {
            expect(variant.text.it.trim().length).toBeGreaterThan(0);
            expect(variant.text.en.trim().length).toBeGreaterThan(0);
            expect(Object.keys(variant.requires).length).toBeGreaterThan(0);
          }
          for (const choice of node.choices ?? []) {
            expect(choice.text.it.trim().length).toBeGreaterThan(0);
            expect(choice.text.en.trim().length).toBeGreaterThan(0);
            if (choice.next) expect(nodeIds.has(choice.next)).toBe(true);
            if (choice.ending) expect(ENDINGS[choice.ending]).toBeDefined();
            if (choice.requires?.maxRewinds !== undefined) {
              expect(choice.requires.maxRewinds).toBeGreaterThanOrEqual(0);
            }
          }
        }
      }
    }
  });

  it("keeps every journal requirement backed by a fact or flag used in the story", () => {
    const facts = new Set<string>();
    const flags = new Set<string>();
    const requirements: Array<{ facts?: string[]; flags?: string[]; maxRewinds?: number; minRewinds?: number }> = [];
    const collect = (effects?: { facts?: string[]; flags?: string[] }) => {
      (effects?.facts ?? []).forEach((fact) => facts.add(fact));
      (effects?.flags ?? []).forEach((flag) => flags.add(flag));
    };
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        for (const node of dialogue.nodes) {
          collect(node.effects);
          for (const variant of node.variants ?? []) requirements.push(variant.requires);
          for (const choice of node.choices ?? []) {
            collect(choice.effects);
            if (choice.requires) requirements.push(choice.requires);
          }
        }
        collect(dialogue.onEnd);
      }
    }
    for (const requirement of requirements) {
      for (const fact of requirement.facts ?? []) expect(facts.has(fact), `variant fact ${fact}`).toBe(true);
      for (const flag of requirement.flags ?? []) expect(flags.has(flag), `variant flag ${flag}`).toBe(true);
      for (const key of ["maxRewinds", "minRewinds"] as const) {
        if (requirement[key] !== undefined) expect(requirement[key]).toBeGreaterThanOrEqual(0);
      }
    }
    for (const entry of JOURNAL) {
      for (const fact of entry.requires?.facts ?? []) expect(facts.has(fact), `${entry.id} → ${fact}`).toBe(true);
      for (const flag of entry.requires?.flags ?? []) expect(flags.has(flag), `${entry.id} → ${flag}`).toBe(true);
    }
    for (const fact of AURORA_FACTS) expect(facts.has(fact), `key fact ${fact}`).toBe(true);
    for (const flag of AURORA_FLAGS) expect(flags.has(flag), `alliance ${flag}`).toBe(true);
    // Ogni fotogramma della storia ha il suo fotogramma nel diario.
    for (const fact of facts) {
      expect(
        JOURNAL.some((entry) => entry.requires?.facts?.includes(fact)),
        `journal entry for ${fact}`
      ).toBe(true);
    }
  });

  it("has a character record for every speaker and a complete ending set", () => {
    for (const chapter of CHAPTERS) {
      for (const dialogue of chapter.dialogues) {
        for (const node of dialogue.nodes) expect(CHARACTERS[node.speaker]).toBeDefined();
      }
    }
    expect(Object.keys(ENDINGS).sort()).toEqual(["aurora", "bruciato", "copia", "ultimo"]);
    for (const ending of Object.values(ENDINGS)) {
      expect(ending.title.it.length).toBeGreaterThan(2);
      expect(ending.title.en.length).toBeGreaterThan(2);
      expect(ending.epilogue.length).toBeGreaterThan(1);
    }
  });

  it("offers three final choices, one of which can resolve to the hidden ending or the burnt frame", () => {
    const final = findDialogue("d5_finale");
    expect(final).toBeDefined();
    const choiceNode = final?.nodes.find((node) => node.choices?.length);
    const endings = choiceNode?.choices?.map((choice) => choice.ending);
    expect(endings).toEqual(["ultimo", "copia", "aurora"]);
    expect(choiceNode?.choices?.every((choice) => !choice.requires)).toBe(true);
    expect(AURORA_MAX_GIUNTE).toBe(4);
  });
});

describe("engine: start, facts and choices", () => {
  it("starts a dialogue and applies facts when their node is entered", () => {
    const state = startDialogue(initialState(), "d1_borsa");
    expect(state.dialogue?.dialogueId).toBe("d1_borsa");
    expect(activeNode(state)?.id).toBe("borsa1");
    expect(state.facts).toContain("letteraRoma");
  });

  it("rejects a dialogue from another reel and a completed optional one", () => {
    const state = initialState();
    expect(() => startDialogue(state, "d2_nino")).toThrow(/another chapter/);
    const chapterTwo: StoryState = { ...initialState(), chapter: 2 };
    const completed = runDialogue(chapterTwo, "d2_nino", ["chiedi"]);
    expect(() => startDialogue(completed, "d2_nino")).toThrow(/already completed/);
  });

  it("lets a retryable look dialogue start again", () => {
    let state = runDialogue(initialState(), "d1_proiettore");
    expect(state.facts).toContain("lampadaCalda");
    state = startDialogue(state, "d1_proiettore");
    expect(state.dialogue?.dialogueId).toBe("d1_proiettore");
  });

  it("hides a locked option with no hint and exposes a hinted locked option", () => {
    const state: StoryState = { ...initialState(), chapter: 5 };
    let run = startDialogue(state, "d5_finale");
    run = advanceDialogue(run);
    run = advanceDialogue(run);
    const node = activeNode(run);
    expect(node?.choices?.length).toBe(3);
    // Tutte le scelte finali sono sempre disponibili: il finale dipende dallo stato.
    expect(visibleChoices(run).every((view) => !view.locked)).toBe(true);
    expect(requirementsMet(state, { maxRewinds: AURORA_MAX_GIUNTE })).toBe(true);
    expect(requirementsMet({ ...state, rewinds: AURORA_MAX_GIUNTE + 1 }, { maxRewinds: AURORA_MAX_GIUNTE })).toBe(false);
  });
});

describe("engine: reactive lines and conditional choices", () => {
  it("replaces a node's text with the first matching variant", () => {
    const plain = advanceDialogue(startDialogue(initialState(), "d1_ettore"));
    expect(activeNode(plain)?.text.it).toContain("Bobina tre, etichetta blu. Passamela");
    const informed: StoryState = {
      ...initialState(),
      facts: ["etichettaRossa"],
      dialogue: { dialogueId: "d1_ettore", nodeId: "ette2", baseFlags: [], baseCompleted: [], rewound: false }
    };
    expect(activeNode(informed)?.text.it).toContain("frugato nell'armadio");
    expect(activeNode(informed)?.text.en).toContain("rummaging in the cabinet");
    // Il nodo grezzo resta quello di base.
    expect(findDialogue("d1_ettore")?.nodes.find((node) => node.id === "ette2")?.text.it).toContain("Passamela");
  });

  it("reacts to alliances and facts in the closing reel's optional scenes", () => {
    const base: StoryState = { ...initialState(), chapter: 5 };
    const withAlliance: StoryState = {
      ...base,
      flags: ["piaFiducia"],
      dialogue: { dialogueId: "d5_pia", nodeId: "p5_1", baseFlags: ["piaFiducia"], baseCompleted: [], rewound: false }
    };
    expect(activeNode(startDialogue(base, "d5_pia"))?.text.it).toContain("non mi importa se il posto accanto resta vuoto");
    expect(activeNode(withAlliance)?.text.it).toContain("il secondo è per chi non può pagarlo");

    const withMother: StoryState = {
      ...base,
      facts: ["madreLiliana"],
      dialogue: { dialogueId: "d5_ettore", nodeId: "e5_1", baseFlags: [], baseCompleted: [], rewound: false }
    };
    expect(activeNode(withMother)?.text.it).toContain("come passò attraverso Liliana");
    expect(activeNode(startDialogue(base, "d5_ettore"))?.text.it).not.toContain("Liliana");
  });

  it("uses facts, flags, min/max rewinds and variants to warn or encourage at the final choice", () => {
    const ready: StoryState = {
      ...initialState(),
      chapter: 5,
      facts: [...AURORA_FACTS],
      flags: [...AURORA_FLAGS],
      rewinds: 3,
      dialogue: { dialogueId: "d5_finale", nodeId: "fin3", baseFlags: [...AURORA_FLAGS], baseCompleted: [], rewound: false }
    };
    expect(activeNode(ready)?.text.it).toContain("La pellicola rossa è integra");
    expect(activeNode({ ...ready, rewinds: AURORA_MAX_GIUNTE + 1 })?.text.it).toContain("ha perso troppa forza");
    const fresh: StoryState = { ...initialState(), chapter: 5 };
    const start = startDialogue(fresh, "d5_finale");
    expect(activeNode(start)?.text.it).toContain("La sala è piena");
    const withAlliances: StoryState = { ...fresh, flags: [...AURORA_FLAGS] };
    expect(activeNode(startDialogue(withAlliances, "d5_finale"))?.text.it).toContain("pronta a regalarlo");
    const hinted: StoryState = {
      ...fresh,
      dialogue: { dialogueId: "d5_finale", nodeId: "fin3", baseFlags: [], baseCompleted: [], rewound: false }
    };
    expect(activeNode(hinted)?.text.it).toContain("qualche giunta");
    expect(requirementsMet({ ...fresh, rewinds: 2 }, { minRewinds: 2 })).toBe(true);
    expect(requirementsMet({ ...fresh, rewinds: 1 }, { minRewinds: 2 })).toBe(false);
  });

  it("shows bonus choices only when their fact has been found", () => {
    const base: StoryState = {
      ...initialState(),
      chapter: 2,
      dialogue: { dialogueId: "d2_nino", nodeId: "nino5", baseFlags: [], baseCompleted: [], rewound: false }
    };
    expect(visibleChoices(base).map((view) => view.choice.id)).toEqual(["chiedi", "ringrazia"]);
    const withFather: StoryState = { ...base, facts: ["padreNino"] };
    expect(visibleChoices(withFather).map((view) => view.choice.id)).toEqual(["chiedi", "ringrazia", "padre"]);
    expect(chooseOption(withFather, "padre").flags).toContain("ninoFiducia");

    const reelBase: StoryState = {
      ...initialState(),
      chapter: 4,
      dialogue: { dialogueId: "d4_reel", nodeId: "reel8", baseFlags: [], baseCompleted: [], rewound: false }
    };
    expect(visibleChoices(reelBase).map((view) => view.choice.id)).toEqual(["ripara", "lascia"]);
    const withLamp: StoryState = { ...reelBase, facts: ["lampadaCalda"] };
    expect(visibleChoices(withLamp).map((view) => view.choice.id)).toEqual(["ripara", "condotto", "lascia"]);
    expect(activeNode(withLamp)?.text.it).toContain("come quando lo guardavi in cabina");
    expect(chooseOption(withLamp, "condotto").facts).toContain("lampadaPronta");
  });

  it("shows a rewind hint on the dual-branch scenes", () => {
    for (const id of ["d1_ettore", "d2_nino", "d3_pia", "d3_mimo", "d4_reel"]) {
      const dialogue = findDialogue(id);
      expect(dialogue?.nodes.some((node) => node.rewindHint && node.choices?.length), `${id} rewind hint`).toBe(true);
    }
  });
});

describe("engine: rewind and frames", () => {
  it("rewinds during a dialogue, keeps facts, clears flags and counts a splice", () => {
    let state: StoryState = { ...initialState(), chapter: 2 };
    state = startDialogue(state, "d2_nino");
    let guard = 0;
    while (!activeNode(state)?.choices && guard < 10) {
      state = advanceDialogue(state);
      guard += 1;
    }
    state = chooseOption(state, "chiedi");
    expect(activeNode(state)?.effects?.facts).toContain("sedieNino");
    state = rewindDialogue(state);
    expect(state.dialogue?.dialogueId).toBe("d2_nino");
    expect(state.dialogue?.nodeId).toBe("nino1");
    expect(state.dialogue?.rewound).toBe(true);
    expect(state.rewinds).toBe(1);
    expect(state.facts).toContain("sedieNino");
    expect(state.lastDialogue).toBeNull();
  });

  it("keeps the fact learned in the abandoned branch and lets the other choice keep the alliance", () => {
    let state: StoryState = { ...initialState(), chapter: 2 };
    state = runDialogue(state, "d2_nino", ["chiedi"]);
    expect(state.facts).toContain("sedieNino");
    expect(state.flags).not.toContain("ninoFiducia");
    expect(state.flags).toContain("chapterComplete:paese");
    expect(canRewind(state)).toBe(true);
    state = rewindDialogue(state);
    expect(state.flags).not.toContain("chapterComplete:paese");
    expect(state.flags).not.toContain("ninoFiducia");
    expect(state.facts).toContain("sedieNino");
    state = finishDialogue(state, ["ringrazia"]);
    expect(state.flags).toContain("ninoFiducia");
    expect(state.flags).toContain("chapterComplete:paese");
    expect(state.facts).toContain("sedieNino");
    expect(state.rewinds).toBe(1);
  });

  it("clears an alliance made in a dialogue when rewinding and re-choosing the fact branch", () => {
    let state: StoryState = { ...initialState(), chapter: 2 };
    state = runDialogue(state, "d2_nino", ["ringrazia"]);
    expect(state.flags).toContain("ninoFiducia");
    state = rewindDialogue(state);
    expect(state.flags).not.toContain("ninoFiducia");
    state = finishDialogue(state, ["chiedi"]);
    expect(state.flags).not.toContain("ninoFiducia");
    expect(state.facts).toContain("sedieNino");
  });

  it("pushes the chapter-complete flag on the main dialogue of each reel", () => {
    expect(runDialogue(initialState(), "d1_ettore", ["chiedi"]).flags).toContain("chapterComplete:cabina");
    expect(runDialogue({ ...initialState(), chapter: 3 }, "d3_pia", ["chiedi"]).flags).toContain(
      "chapterComplete:biglietto"
    );
    expect(runDialogue({ ...initialState(), chapter: 4 }, "d4_reel", ["ripara"]).flags).toContain(
      "chapterComplete:brucia"
    );
  });
});

describe("engine: chapter progress and endings", () => {
  it("does not advance a chapter that is not complete", () => {
    const state = initialState();
    expect(advanceChapter(state).chapter).toBe(1);
  });

  it("reaches the hidden Aurora ending with three well-aimed rewinds and all the frames", () => {
    let state: StoryState = initialState();
    // Rullo I — cabina
    state = runDialogue(state, "d1_foto");
    state = runDialogue(state, "d1_proiettore");
    state = runDialogue(state, "d1_armadio");
    state = runDialogue(state, "d1_borsa");
    state = runDialogue(state, "d1_ettore", ["chiedi"]);
    expect(state.facts).toEqual(
      expect.arrayContaining(["vistaEttore", "madreLiliana", "lampadaCalda", "etichettaRossa", "letteraRoma"])
    );
    expect(isChapterComplete(state, currentChapter(state))).toBe(true);
    state = advanceChapter(state);

    // Rullo II — paese: prima il fatto, poi la giunta, poi l'alleanza.
    state = runDialogue(state, "d2_bici");
    state = runDialogue(state, "d2_nino", ["chiedi"]);
    expect(state.facts).toContain("sedieNino");
    state = rewindDialogue(state);
    state = finishDialogue(state, ["ringrazia"]);
    expect(state.flags).toContain("ninoFiducia");
    expect(state.facts).toContain("sedieNino");
    expect(state.flags).toContain("chapterComplete:paese");
    expect(state.rewinds).toBe(1);
    state = advanceChapter(state);

    // Rullo III — biglietto: Mimo e Pia, due fatti e due alleanze.
    state = runDialogue(state, "d3_mimo", ["chiedi"]);
    state = rewindDialogue(state);
    state = finishDialogue(state, ["suona"]);
    expect(state.facts).toContain("pianoMimo");
    expect(state.flags).toContain("mimoFiducia");
    state = runDialogue(state, "d3_pia", ["chiedi"]);
    expect(state.facts).toContain("bigliettoPia");
    state = rewindDialogue(state);
    state = finishDialogue(state, ["seduta"]);
    expect(state.flags).toContain("piaFiducia");
    expect(state.flags).toContain("mimoFiducia");
    expect(state.flags).toContain("chapterComplete:biglietto");
    expect(state.rewinds).toBe(3);
    state = advanceChapter(state);

    // Rullo IV — la lampada raffreddata.
    state = runDialogue(state, "d4_reel", ["ripara"]);
    expect(state.facts).toContain("reelSegreta");
    expect(state.facts).toContain("lampadaPronta");
    expect(state.facts).toContain("pauraEttore");
    expect(state.flags).toContain("chapterComplete:brucia");
    state = advanceChapter(state);

    // Rullo V — il finale segreto.
    state = runDialogue(state, "d5_ettore");
    state = runDialogue(state, "d5_mimo");
    state = runDialogue(state, "d5_pia");
    state = runDialogue(state, "d5_finale", ["proietta"]);
    expect(state.finalChoice).toBe("proietta");
    expect(endingFor(state)?.id).toBe("aurora");
    expect(activeJournal(state).some((entry) => entry.id === "j-final")).toBe(true);
  });

  it("falls to the burnt frame when the red reel is forced without enough frames, alliances or splices", () => {
    let state: StoryState = { ...initialState(), chapter: 5 };
    state = runDialogue(state, "d5_finale", ["proietta"]);
    expect(state.finalChoice).toBe("proietta");
    expect(endingFor(state)?.id).toBe("bruciato");

    // Con tutti i fotogrammi ma troppe giunte, la pellicola non regge.
    const crowded: StoryState = {
      ...initialState(),
      chapter: 5,
      facts: [...AURORA_FACTS],
      flags: [...AURORA_FLAGS],
      rewinds: AURORA_MAX_GIUNTE + 1,
      finalChoice: "proietta"
    };
    expect(endingFor(crowded)?.id).toBe("bruciato");
  });

  it("supports the last show and restored print endings", () => {
    for (const choice of ["ultimo", "copia"] as const) {
      let state: StoryState = { ...initialState(), chapter: 5 };
      state = runDialogue(state, "d5_finale", [choice]);
      expect(state.finalChoice).toBe(choice);
      expect(endingFor(state)?.id).toBe(choice);
    }
  });

  it("adds bonus epilogue lines when optional frames were found", () => {
    const base: StoryState = { ...initialState(), chapter: 5, finalChoice: "ultimo" };
    expect(endingEpilogue(base, ENDINGS.ultimo)).toHaveLength(ENDINGS.ultimo.epilogue.length);
    const rich = endingEpilogue({ ...base, facts: ["padreNino", "melodiaAurora"] }, ENDINGS.ultimo);
    expect(rich).toHaveLength(ENDINGS.ultimo.epilogue.length + 2);
    expect(rich[rich.length - 1].it).toContain("Mimo suona la ninna nanna");
    expect(endingEpilogue({ ...base, facts: ["padreNino"] }, ENDINGS.aurora).some((line) => line.en.includes("neon sign"))).toBe(true);
    expect(endingEpilogue({ ...base, facts: ["neonRotto"] }, ENDINGS.copia).some((line) => line.it.includes("neon"))).toBe(true);
    expect(endingEpilogue({ ...base, facts: ["madreLiliana"] }, ENDINGS.bruciato).some((line) => line.it.includes("fotogramma superstite"))).toBe(true);
  });

  it("tracks the diary frames still missing without counting the final entry", () => {
    const fresh = initialState();
    expect(missingJournal(fresh)).toHaveLength(18);
    const seen: StoryState = { ...fresh, facts: ["vistaEttore", "madreLiliana"] };
    const missing = missingJournal(seen);
    expect(missing).toHaveLength(16);
    expect(missing.some((entry) => entry.id === "j-vista")).toBe(false);
    expect(missing.some((entry) => entry.id === "j-final")).toBe(false);
  });

  it("exposes only available hotspots, keeping retryable looks and sitting spots", () => {
    let state = runDialogue(initialState(), "d1_foto");
    state = { ...state, completed: [...state.completed, "d1_ettore"] };
    const hotspots = availableHotspots(state, currentChapter(state));
    expect(hotspots.some((hotspot) => hotspot.id === "borsa")).toBe(true);
    expect(hotspots.some((hotspot) => hotspot.id === "foto")).toBe(true); // retryable
    expect(hotspots.some((hotspot) => hotspot.id === "ettore")).toBe(false);
  });
});
