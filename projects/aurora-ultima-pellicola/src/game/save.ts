import type { FinalChoice, Lang, StoryState } from "../data/types";
import type { QualityChoice } from "../world/quality";

const SAVE_KEY = "aurora.save.v1";
const LANG_KEY = "aurora.lang.v1";
const SOUND_KEY = "aurora.sound.v1";
const ENDINGS_KEY = "aurora.endings.v1";
const TEXT_SIZE_KEY = "aurora.textsize.v1";
const GRAPHICS_KEY = "aurora.graphics.v1";
const FLICKER_KEY = "aurora.flicker.v1";
const HINT_KEY = "aurora.hint.v1";

const FINAL_CHOICES: FinalChoice[] = ["ultimo", "copia", "proietta"];

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function validateState(value: unknown): value is StoryState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<StoryState>;
  return (
    state.version === 1 &&
    typeof state.chapter === "number" &&
    state.chapter >= 1 &&
    state.chapter <= 5 &&
    Array.isArray(state.facts) &&
    state.facts.every((entry) => typeof entry === "string") &&
    Array.isArray(state.flags) &&
    state.flags.every((entry) => typeof entry === "string") &&
    Array.isArray(state.completed) &&
    state.completed.every((entry) => typeof entry === "string") &&
    typeof state.rewinds === "number" &&
    state.rewinds >= 0 &&
    (state.dialogue === null || (typeof state.dialogue === "object" && state.dialogue !== null)) &&
    (state.lastDialogue === null || (typeof state.lastDialogue === "object" && state.lastDialogue !== null)) &&
    (state.finalChoice === null || FINAL_CHOICES.includes(state.finalChoice as FinalChoice))
  );
}

export function loadState(): StoryState | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return validateState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveState(state: StoryState): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage can be full or denied */
  }
}

export function clearState(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadLang(): Lang {
  const store = storage();
  if (!store) return "it";
  try {
    return store.getItem(LANG_KEY) === "en" ? "en" : "it";
  } catch {
    return "it";
  }
}

export function saveLang(lang: Lang): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
}

export function loadSound(): boolean {
  const store = storage();
  if (!store) return true;
  try {
    return store.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function saveSound(on: boolean): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
}

/** Finali già raggiunti (per la galleria dei fotogrammi nel titolo). */
export function loadEndings(): string[] {
  const store = storage();
  if (!store) return [];
  try {
    const parsed = JSON.parse(store.getItem(ENDINGS_KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function saveEndings(ids: string[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(ENDINGS_KEY, JSON.stringify([...new Set(ids)]));
  } catch {
    /* ignore */
  }
}

export function loadTextSize(): "normal" | "large" {
  const store = storage();
  if (!store) return "normal";
  try {
    return store.getItem(TEXT_SIZE_KEY) === "large" ? "large" : "normal";
  } catch {
    return "normal";
  }
}

export function saveTextSize(size: "normal" | "large"): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(TEXT_SIZE_KEY, size);
  } catch {
    /* ignore */
  }
}

export function loadGraphics(): QualityChoice {
  const store = storage();
  if (!store) return "auto";
  try {
    const value = store.getItem(GRAPHICS_KEY);
    return value === "high" || value === "medium" || value === "low" ? value : "auto";
  } catch {
    return "auto";
  }
}

export function saveGraphics(choice: QualityChoice): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(GRAPHICS_KEY, choice);
  } catch {
    /* ignore */
  }
}


export function loadFlickerReduced(): boolean {
  const store = storage();
  if (!store) return false;
  try {
    return store.getItem(FLICKER_KEY) === "on";
  } catch {
    return false;
  }
}

export function saveFlickerReduced(on: boolean): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(FLICKER_KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
}

export function loadHintSeen(): boolean {
  const store = storage();
  if (!store) return false;
  try {
    return store.getItem(HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveHintSeen(): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(HINT_KEY, "1");
  } catch {
    /* ignore */
  }
}
