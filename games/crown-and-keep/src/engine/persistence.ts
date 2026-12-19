import { SETTINGS_KEY, SAVE_KEY } from '../core/config';
import type { MatchSummary } from '../core/types';
import type { WorldSave } from '../sim/World';
import { parseDifficulty, type AIDifficulty } from '../core/difficulty';

export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  quality: Quality;
  audio: boolean;
  haptics: boolean;
  volume: number;
  difficulty: AIDifficulty;
}

const DEFAULT_SETTINGS: Settings = {
  quality: 'medium',
  audio: true,
  haptics: true,
  volume: 0.75,
  difficulty: 'normal',
};

const DB_NAME = 'crown-and-keep';
const DB_VERSION = 1;
const STORE = 'skirmish';

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSave(): Promise<WorldSave | null> {
  try {
    const db = await openDb();
    if (!db) return loadSaveLocal();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get('current');
      request.onsuccess = () => {
        const value = request.result as WorldSave | undefined;
        db.close();
        if (value && value.version === 1) resolve(value);
        else resolve(loadSaveLocal());
      };
      request.onerror = () => {
        db.close();
        resolve(loadSaveLocal());
      };
    });
  } catch {
    return loadSaveLocal();
  }
}

function loadSaveLocal(): WorldSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorldSave;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveGame(save: WorldSave): Promise<boolean> {
  try {
    const db = await openDb();
    if (!db) {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      return true;
    }
    const ok = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(save, 'current');
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
    if (ok) return true;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      return true;
    } catch {
      return false;
    }
  }
}

export async function clearSave(): Promise<void> {
  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete('current');
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      });
    }
  } catch {
    // Ignore storage errors.
  }
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore.
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      quality: parsed.quality === 'low' || parsed.quality === 'high' ? parsed.quality : 'medium',
      audio: parsed.audio !== false,
      haptics: parsed.haptics !== false,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.75,
      difficulty: parseDifficulty(parsed.difficulty),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors.
  }
}

export function haptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Haptics are best-effort.
  }
}

const MATCH_HISTORY_KEY = 'crown-and-keep/matches/v1';

export function recordMatch(summary: MatchSummary): void {
  try {
    const raw = localStorage.getItem(MATCH_HISTORY_KEY);
    const history = raw ? (JSON.parse(raw) as MatchSummary[]) : [];
    history.unshift({
      ...summary,
      stats: [
        { ...summary.stats[0], gathered: { ...summary.stats[0].gathered }, ageTimes: { ...summary.stats[0].ageTimes } },
        { ...summary.stats[1], gathered: { ...summary.stats[1].gathered }, ageTimes: { ...summary.stats[1].ageTimes } },
      ],
    });
    localStorage.setItem(MATCH_HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
  } catch {
    // Storage is optional.
  }
}

export function loadMatchHistory(): MatchSummary[] {
  try {
    const raw = localStorage.getItem(MATCH_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as MatchSummary[]) : [];
  } catch {
    return [];
  }
}
