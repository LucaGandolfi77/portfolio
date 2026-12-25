import type { StoryState } from "../data/types";
import { createSaveStore } from "../../../_shared/narrative/save";

/**
 * Salvataggi di Seta e Silicio. Le chiavi restano `seta.*.v1`; la logica
 * comune (validazione, lingua, audio, finali, testo, grafica) è in
 * `projects/_shared/narrative/save.ts`.
 */
const store = createSaveStore<StoryState>({
  prefix: "seta",
  maxChapter: 5,
  finalChoices: ["archive", "release", "community"]
});

export const {
  validateState,
  loadState,
  saveState,
  clearState,
  loadLang,
  saveLang,
  loadSound,
  saveSound,
  loadEndings,
  saveEndings,
  loadTextSize,
  saveTextSize,
  loadGraphics,
  saveGraphics
} = store;
