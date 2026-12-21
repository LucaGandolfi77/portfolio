import type { StoryState } from "../data/types";
import { createSaveStore, readSetting, writeSetting } from "../../../_shared/narrative/save";

/** Edizione del gioco: mondo 3D (WebGL) o modalità manga 2D a inchiostro. */
export type StoryMode = "3d" | "manga";

/**
 * Salvataggi di Carta e Sale. Le chiavi restano `carta.*.v1`; la logica
 * comune (validazione, lingua, audio, finali, testo, grafica) è in
 * `projects/_shared/narrative/save.ts`.
 */
const store = createSaveStore<StoryState>({
  prefix: "carta",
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

const MODE_KEY = "carta.mode.v1";

export function loadMode(): StoryMode {
  return readSetting(MODE_KEY) === "manga" ? "manga" : "3d";
}

export function saveMode(mode: StoryMode): void {
  writeSetting(MODE_KEY, mode === "manga" ? "manga" : "3d");
}
