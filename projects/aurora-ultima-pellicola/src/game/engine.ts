import { CHAPTERS, ENDINGS, JOURNAL, chapterById, chapterByNumber } from "../data/story";
import type { Ending, EndingId, FinalChoice, StoryState } from "../data/types";
import { createNarrativeEngine } from "../../../_shared/narrative/engine";

/**
 * Motore di Aurora — L'ultima pellicola.
 *
 * Fotogrammi, flag, giunte e dialoghi sono gestiti dal motore condiviso
 * (`projects/_shared/narrative/engine.ts`); qui restano le regole della
 * pellicola segreta: quali fotogrammi e alleanze servono per il finale
 * nascosto e come le scelte finali si mappano sui quattro finali.
 */
export const START_CHAPTER = 1;

/** Fotogrammi indispensabili per far reggere la pellicola segreta. */
export const AURORA_FACTS = [
  "vistaEttore",
  "madreLiliana",
  "sedieNino",
  "bigliettoPia",
  "pianoMimo",
  "reelSegreta",
  "lampadaPronta"
] as const;

/** Alleanze senza le quali la sala non resta ad ascoltare fino in fondo. */
export const AURORA_FLAGS = ["ninoFiducia", "piaFiducia", "mimoFiducia"] as const;

/** Oltre questo numero di giunte la pellicola non regge la proiezione. */
export const AURORA_MAX_GIUNTE = 4;

/** True quando la pellicola segreta può reggere la proiezione (finale nascosto). */
export function auroraReady(state: StoryState): boolean {
  return (
    state.rewinds <= AURORA_MAX_GIUNTE &&
    AURORA_FACTS.every((fact) => state.facts.includes(fact)) &&
    AURORA_FLAGS.every((flag) => state.flags.includes(flag))
  );
}

const engine = createNarrativeEngine({
  chapters: CHAPTERS,
  journal: JOURNAL,
  chapterById,
  chapterByNumber,
  mapChoiceEnding: (ending: EndingId): FinalChoice =>
    ending === "aurora" || ending === "bruciato"
      ? "proietta"
      : ending === "copia"
        ? "copia"
        : "ultimo",
  endingFor: (state: StoryState): Ending | null => {
    if (!state.finalChoice) return null;
    if (state.finalChoice === "ultimo") return ENDINGS.ultimo;
    if (state.finalChoice === "copia") return ENDINGS.copia;
    return auroraReady(state) ? ENDINGS.aurora : ENDINGS.bruciato;
  },
  startChapter: START_CHAPTER
});

export const {
  initialState,
  resetState,
  currentChapter,
  findDialogue,
  requireDialogue,
  findNode,
  resolveNode,
  requirementsMet,
  startDialogue,
  activeDialogue,
  activeNode,
  activeScene,
  choicesView,
  visibleChoices,
  canAdvance,
  canRewind,
  advanceDialogue,
  resolveSignal,
  chooseOption,
  endDialogue,
  rewindDialogue,
  isChapterComplete,
  advanceChapter,
  activeJournal,
  missingJournal,
  endingFor,
  endingBonusLines,
  endingEpilogue,
  endingPeople,
  availableHotspots,
  factsCount
} = engine;
