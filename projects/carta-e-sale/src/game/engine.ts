import { CHAPTERS, ENDINGS, JOURNAL, chapterById, chapterByNumber } from "../data/story";
import type { Ending, StoryState } from "../data/types";
import { createNarrativeEngine } from "../../../_shared/narrative/engine";

/**
 * Motore di Carta e Sale: dati dell'isola qui, logica comune (stato, scelte,
 * riavvolgimenti, lingua dei lampi, diario, finali estesi) in
 * `projects/_shared/narrative/engine.ts`.
 */
export const START_CHAPTER = 1;

const engine = createNarrativeEngine({
  chapters: CHAPTERS,
  journal: JOURNAL,
  chapterById,
  chapterByNumber,
  mapChoiceEnding: (ending) => ending,
  endingFor: (state: StoryState): Ending | null =>
    state.finalChoice ? ENDINGS[state.finalChoice] ?? null : null,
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
