import { ENDING_IDS } from "../data/types";
import type { EndingId, Lang, StoryState } from "../data/types";

const SAVE_KEY = "seta.save.v1";
const LANG_KEY = "seta.lang.v1";
const SOUND_KEY = "seta.sound.v1";
const ENDINGS_KEY = "seta.endings.v1";
const ENDING_SET = new Set<string>(ENDING_IDS);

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
    Array.isArray(state.flags) &&
    Array.isArray(state.completed) &&
    typeof state.rewinds === "number" &&
    (state.dialogue === null || (typeof state.dialogue === "object" && state.dialogue !== null)) &&
    (state.lastDialogue === null || (typeof state.lastDialogue === "object" && state.lastDialogue !== null)) &&
    (state.finalChoice === null ||
      (typeof state.finalChoice === "string" && ENDING_SET.has(state.finalChoice)))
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

export function loadUnlockedEndings(): EndingId[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(ENDINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((value): value is EndingId => typeof value === "string" && ENDING_SET.has(value)))];
  } catch {
    return [];
  }
}

export function unlockEnding(id: EndingId): EndingId[] {
  const current = loadUnlockedEndings();
  if (!current.includes(id)) current.push(id);
  const store = storage();
  if (store) {
    try {
      store.setItem(ENDINGS_KEY, JSON.stringify(current));
    } catch {
      /* ignore */
    }
  }
  return current;
}

export function clearUnlockedEndings(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(ENDINGS_KEY);
  } catch {
    /* ignore */
  }
}
