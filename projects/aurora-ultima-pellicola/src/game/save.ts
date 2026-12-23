import type { StoryState } from "../data/types";
import type { AudioVolumes } from "../world/audio";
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
const AUDIO_KEY = "aurora.audio.v1";
const CAPTIONS_KEY = "aurora.captions.v1";
const AUTO_ADVANCE_KEY = "aurora.auto.v1";

export const DEFAULT_AUDIO_VOLUMES: AudioVolumes = { master: 1, music: 1, ambience: 1, sfx: 1 };

function clampVolume(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

/** Normalizza un oggetto di volumi (0..1) con valori di riserva. */
export function normalizeAudioVolumes(value: unknown): AudioVolumes {
  const raw = value && typeof value === "object" ? (value as Partial<AudioVolumes>) : {};
  return {
    master: clampVolume(raw.master, DEFAULT_AUDIO_VOLUMES.master),
    music: clampVolume(raw.music, DEFAULT_AUDIO_VOLUMES.music),
    ambience: clampVolume(raw.ambience, DEFAULT_AUDIO_VOLUMES.ambience),
    sfx: clampVolume(raw.sfx, DEFAULT_AUDIO_VOLUMES.sfx)
  };
}

export function loadAudioVolumes(): AudioVolumes {
  const raw = readSetting(AUDIO_KEY);
  if (!raw) return { ...DEFAULT_AUDIO_VOLUMES };
  try {
    return normalizeAudioVolumes(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_AUDIO_VOLUMES };
  }
}

export function saveAudioVolumes(volumes: AudioVolumes): void {
  writeSetting(AUDIO_KEY, JSON.stringify(normalizeAudioVolumes(volumes)));
}

/** Didascalie dei suoni della sala (accessibilità). */
export function loadCaptions(): boolean {
  return readSetting(CAPTIONS_KEY) === "on";
}

export function saveCaptions(on: boolean): void {
  writeSetting(CAPTIONS_KEY, on ? "on" : "off");
}

/** Avanzamento automatico delle battute senza scelta. */
export function loadAutoAdvance(): boolean {
  return readSetting(AUTO_ADVANCE_KEY) === "on";
}

export function saveAutoAdvance(on: boolean): void {
  writeSetting(AUTO_ADVANCE_KEY, on ? "on" : "off");
}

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
