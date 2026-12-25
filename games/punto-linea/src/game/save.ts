import type { PracticeState, SaveData, SaveProgress, Settings } from "../data/types";
import { LESSONS } from "../data/story";
import { POLAROIDS } from "../data/extras";

export const SAVE_KEY = "puntoLinea.save.v1";
export const SETTINGS_KEY = "puntoLinea.settings.v1";
export const PRACTICE_KEY = "puntoLinea.practice.v1";
export const SAVE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function emptyProgress(now: number = Date.now()): SaveProgress {
  return {
    version: SAVE_VERSION,
    startedAt: now,
    updatedAt: now,
    night: 1,
    blockIndex: 0,
    completedLessons: [],
    lessonScores: {},
    solvedContexts: [],
    notes: [],
    polaroids: [],
    activity: {},
    flags: { introSeen: false, endingSeen: false, storyDone: false },
    stats: { signalsHeard: 0, signalsSent: 0, correct: 0, mistakes: 0, keyPresses: 0, listeningMs: 0 }
  };
}

export function newSave(now: number = Date.now()): SaveData {
  return { progress: emptyProgress(now), mastery: {}, reviewQueue: [], bestSpeedWpm: 0 };
}

export function defaultSettings(): Settings {
  return {
    lang: "it",
    volume: 0.8,
    tone: 640,
    wpm: 8,
    farnsworth: 8,
    lightsOnly: false,
    largeText: false,
    leftHanded: false,
    reducedMotion: "auto"
  };
}

export function defaultPractice(day = ""): PracticeState {
  return { dailySeed: day, dailyDone: "", history: [] };
}

function clamp(value: number, lo: number, hi: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : fallback;
}

export function sanitizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  const base = defaultSettings();
  if (!raw || typeof raw !== "object") return base;
  return {
    lang: raw.lang === "en" ? "en" : "it",
    volume: clamp(Number(raw.volume), 0, 1, base.volume),
    tone: clamp(Number(raw.tone), 500, 800, base.tone),
    wpm: clamp(Number(raw.wpm), 5, 12, base.wpm),
    farnsworth: clamp(Number(raw.farnsworth), 5, 12, base.farnsworth),
    lightsOnly: Boolean(raw.lightsOnly),
    largeText: Boolean(raw.largeText),
    leftHanded: Boolean(raw.leftHanded),
    reducedMotion: raw.reducedMotion === true || raw.reducedMotion === false ? raw.reducedMotion : "auto"
  };
}

export function sanitizeSave(raw: unknown, now: number = Date.now()): SaveData {
  const fresh = newSave(now);
  if (!raw || typeof raw !== "object") return fresh;
  const data = raw as Partial<SaveData>;
  const p = (data.progress ?? {}) as Partial<SaveProgress>;
  const baseP = fresh.progress;
  const validLessons = new Set(LESSONS.map((l) => l.id));
  const progress: SaveProgress = {
    version: SAVE_VERSION,
    startedAt: clamp(Number(p.startedAt), 0, Number.MAX_SAFE_INTEGER, baseP.startedAt),
    updatedAt: clamp(Number(p.updatedAt), 0, Number.MAX_SAFE_INTEGER, now),
    night: clamp(Math.round(Number(p.night)), 1, 5, 1),
    blockIndex: Math.max(0, Math.round(Number(p.blockIndex) || 0)),
    completedLessons: Array.isArray(p.completedLessons)
      ? [...new Set(p.completedLessons.filter((id): id is string => typeof id === "string" && validLessons.has(id)))]
      : [],
    lessonScores: p.lessonScores && typeof p.lessonScores === "object" ? { ...p.lessonScores } : {},
    solvedContexts: Array.isArray(p.solvedContexts) ? [...new Set(p.solvedContexts.filter((x): x is string => typeof x === "string"))] : [],
    notes: Array.isArray(p.notes) ? [...new Set(p.notes.filter((x): x is string => typeof x === "string"))] : [],
    polaroids: Array.isArray(p.polaroids)
      ? [...new Set(p.polaroids.filter((x): x is string => typeof x === "string" && POLAROIDS.some((pol) => pol.id === x)))]
      : [],
    activity: {},
    flags: {
      introSeen: Boolean(p.flags?.introSeen),
      endingSeen: Boolean(p.flags?.endingSeen),
      storyDone: Boolean(p.flags?.storyDone),
      ...(typeof p.flags?.lastCode === "string" ? { lastCode: p.flags.lastCode } : {})
    },
    stats: {
      signalsHeard: Math.max(0, Math.round(Number(p.stats?.signalsHeard) || 0)),
      signalsSent: Math.max(0, Math.round(Number(p.stats?.signalsSent) || 0)),
      correct: Math.max(0, Math.round(Number(p.stats?.correct) || 0)),
      mistakes: Math.max(0, Math.round(Number(p.stats?.mistakes) || 0)),
      keyPresses: Math.max(0, Math.round(Number(p.stats?.keyPresses) || 0)),
      listeningMs: Math.max(0, Math.round(Number(p.stats?.listeningMs) || 0))
    }
  };
  if (p.activity && typeof p.activity === "object") {
    for (const [day, ms] of Object.entries(p.activity)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Number(ms)) && Number(ms) > 0) {
        progress.activity[day] = Math.min(86_400_000, Math.round(Number(ms)));
      }
    }
  }
  const mastery: SaveData["mastery"] = {};
  if (data.mastery && typeof data.mastery === "object") {
    for (const [sym, entry] of Object.entries(data.mastery)) {
      if (!entry || typeof entry !== "object") continue;
      mastery[sym] = {
        level: clamp(Math.round(Number(entry.level) || 0), 0, 5, 0),
        attempts: Math.max(0, Math.round(Number(entry.attempts) || 0)),
        correct: Math.max(0, Math.round(Number(entry.correct) || 0)),
        streak: Math.max(0, Math.round(Number(entry.streak) || 0)),
        lastSeen: Math.max(0, Number(entry.lastSeen) || 0),
        due: Math.max(0, Math.round(Number(entry.due) || 0))
      };
    }
  }
  return {
    progress,
    mastery,
    reviewQueue: Array.isArray(data.reviewQueue) ? data.reviewQueue.filter((x): x is string => typeof x === "string") : [],
    bestSpeedWpm: clamp(Number(data.bestSpeedWpm), 0, 99, 0)
  };
}

export function loadSave(storage: StorageLike | null = defaultStorage(), now = Date.now()): SaveData {
  if (!storage) return newSave(now);
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return newSave(now);
    return sanitizeSave(JSON.parse(text), now);
  } catch {
    return newSave(now);
  }
}

export function writeSave(save: SaveData, storage: StorageLike | null = defaultStorage(), now = Date.now()): void {
  if (!storage) return;
  save.progress.updatedAt = now;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage full or blocked: the run continues in memory */
  }
}

export function clearSave(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(SAVE_KEY);
    storage?.removeItem(PRACTICE_KEY);
    storage?.removeItem(SETTINGS_KEY);
  } catch {
    /* ignore */
  }
}

export function loadSettings(storage: StorageLike | null = defaultStorage()): Settings {
  if (!storage) return defaultSettings();
  try {
    return sanitizeSettings(JSON.parse(storage.getItem(SETTINGS_KEY) || "null"));
  } catch {
    return defaultSettings();
  }
}

export function writeSettings(settings: Settings, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    /* ignore */
  }
}

export function loadPractice(storage: StorageLike | null = defaultStorage()): PracticeState {
  if (!storage) return defaultPractice();
  try {
    const raw = JSON.parse(storage.getItem(PRACTICE_KEY) || "null") as Partial<PracticeState> | null;
    if (!raw || typeof raw !== "object") return defaultPractice();
    return {
      dailySeed: typeof raw.dailySeed === "string" ? raw.dailySeed : "",
      dailyDone: typeof raw.dailyDone === "string" ? raw.dailyDone : "",
      history: Array.isArray(raw.history) ? raw.history.slice(-60) : []
    };
  } catch {
    return defaultPractice();
  }
}

export function writePractice(practice: PracticeState, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(PRACTICE_KEY, JSON.stringify(practice));
  } catch {
    /* ignore */
  }
}
