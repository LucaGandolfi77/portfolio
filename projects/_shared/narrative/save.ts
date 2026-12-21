import type { QualityChoice } from "./quality";

/**
 * Salvataggi e impostazioni locali condivisi fra i giochi narrativi.
 *
 * Ogni gioco conserva il proprio prefisso (`aurora.*.v1`, `seta.*.v1`,
 * `carta.*.v1`): i dati restano nello stesso formato e non migrano. Qui vive
 * solo la logica comune — accesso sicuro a localStorage, validazione dello
 * stato di gioco, lingua, audio, finali, dimensione testo e profilo grafico.
 */

export type StoryLang = "it" | "en";
export type TextSize = "normal" | "large";

export interface StoredStoryState {
  version: 1;
  chapter: number;
  facts: string[];
  flags: string[];
  completed: string[];
  rewinds: number;
  dialogue: object | null;
  lastDialogue: object | null;
  finalChoice: string | null;
}

export interface SaveStoreOptions {
  /** Prefisso delle chiavi, es. "aurora" → `aurora.save.v1`, `aurora.lang.v1`… */
  prefix: string;
  /** Ultimo capitolo valido (default 5). */
  maxChapter?: number;
  /** Valori ammessi per `finalChoice`. */
  finalChoices: readonly string[];
}

export interface StateValidationOptions {
  maxChapter?: number;
  finalChoices: readonly string[];
}

/** localStorage se disponibile e accessibile (Safari privato, iframe… possono negarlo). */
export function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSetting(key: string): string | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(key, value);
  } catch {
    /* storage può essere pieno o negato */
  }
}

export function removeSetting(key: string): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    /* ignore */
  }
}

function readJson(key: string): unknown {
  const raw = readSetting(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  writeSetting(key, JSON.stringify(value));
}

/**
 * Guardia sullo stato salvato: versione, capitolo nell'intervallo, liste di
 * stringhe, giunte non negative, dialoghi nulli o oggetti e finale ammesso.
 */
export function validateNarrativeState(
  value: unknown,
  options: StateValidationOptions
): value is StoredStoryState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<StoredStoryState>;
  const maxChapter = options.maxChapter ?? 5;
  return (
    state.version === 1 &&
    typeof state.chapter === "number" &&
    Number.isInteger(state.chapter) &&
    state.chapter >= 1 &&
    state.chapter <= maxChapter &&
    Array.isArray(state.facts) &&
    state.facts.every((entry) => typeof entry === "string") &&
    Array.isArray(state.flags) &&
    state.flags.every((entry) => typeof entry === "string") &&
    Array.isArray(state.completed) &&
    state.completed.every((entry) => typeof entry === "string") &&
    typeof state.rewinds === "number" &&
    Number.isFinite(state.rewinds) &&
    state.rewinds >= 0 &&
    (state.dialogue === null || (typeof state.dialogue === "object" && state.dialogue !== null)) &&
    (state.lastDialogue === null || (typeof state.lastDialogue === "object" && state.lastDialogue !== null)) &&
    (state.finalChoice === null ||
      (typeof state.finalChoice === "string" && options.finalChoices.includes(state.finalChoice)))
  );
}

export interface SaveStore<TState extends StoredStoryState> {
  validateState(value: unknown): value is TState;
  loadState(): TState | null;
  saveState(state: TState): void;
  clearState(): void;
  loadLang(): StoryLang;
  saveLang(lang: StoryLang): void;
  loadSound(): boolean;
  saveSound(on: boolean): void;
  loadEndings(): string[];
  saveEndings(ids: string[]): void;
  loadTextSize(): TextSize;
  saveTextSize(size: TextSize): void;
  loadGraphics(): QualityChoice;
  saveGraphics(choice: QualityChoice): void;
}

/**
 * Crea le funzioni di salvataggio di un gioco con il suo prefisso di chiavi.
 * Il tipo `TState` è lo `StoryState` del progetto: la guardia lo riconosce
 * dopo aver verificato la forma comune.
 */
export function createSaveStore<TState extends StoredStoryState>(
  options: SaveStoreOptions
): SaveStore<TState> {
  const key = (name: string): string => `${options.prefix}.${name}.v1`;
  const saveKey = key("save");
  const langKey = key("lang");
  const soundKey = key("sound");
  const endingsKey = key("endings");
  const textSizeKey = key("textsize");
  const graphicsKey = key("graphics");

  function validateState(value: unknown): value is TState {
    return validateNarrativeState(value, options);
  }

  return {
    validateState,
    loadState() {
      const parsed = readJson(saveKey);
      return validateState(parsed) ? parsed : null;
    },
    saveState(state) {
      writeJson(saveKey, state);
    },
    clearState() {
      removeSetting(saveKey);
    },
    loadLang() {
      return readSetting(langKey) === "en" ? "en" : "it";
    },
    saveLang(lang) {
      writeSetting(langKey, lang);
    },
    loadSound() {
      return readSetting(soundKey) !== "off";
    },
    saveSound(on) {
      writeSetting(soundKey, on ? "on" : "off");
    },
    loadEndings() {
      const parsed = readJson(endingsKey);
      return Array.isArray(parsed)
        ? parsed.filter((entry): entry is string => typeof entry === "string")
        : [];
    },
    saveEndings(ids) {
      writeJson(endingsKey, [...new Set(ids)]);
    },
    loadTextSize() {
      return readSetting(textSizeKey) === "large" ? "large" : "normal";
    },
    saveTextSize(size) {
      writeSetting(textSizeKey, size);
    },
    loadGraphics() {
      const value = readSetting(graphicsKey);
      return value === "high" || value === "medium" || value === "low" ? value : "auto";
    },
    saveGraphics(choice) {
      writeSetting(graphicsKey, choice);
    }
  };
}
