import type { StoryState } from "../data/types";
import { createSaveStore, readSetting, writeSetting } from "../../../_shared/narrative/save";

/**
 * Salvataggi di Aurora. Le chiavi restano `aurora.*.v1`; la logica comune
 * (validazione, lingua, audio, finali, testo, grafica) è in
 * `projects/_shared/narrative/save.ts`.
 */
const store = createSaveStore<StoryState>({
  prefix: "aurora",
  maxChapter: 5,
  finalChoices: ["ultimo", "copia", "proietta"]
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

const FLICKER_KEY = "aurora.flicker.v1";
const HINT_KEY = "aurora.hint.v1";

/** Preferenza «Riduci lampeggii» (accessibilità fotosensibilità). */
export function loadFlickerReduced(): boolean {
  return readSetting(FLICKER_KEY) === "on";
}

export function saveFlickerReduced(on: boolean): void {
  writeSetting(FLICKER_KEY, on ? "on" : "off");
}

export function loadHintSeen(): boolean {
  return readSetting(HINT_KEY) === "1";
}

export function saveHintSeen(): void {
  writeSetting(HINT_KEY, "1");
}
