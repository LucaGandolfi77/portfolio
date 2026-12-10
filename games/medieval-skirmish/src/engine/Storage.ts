import type { SaveData } from '../core/types';

const SAVE_VERSION = 3;
const SAVE_KEY = 'medieval-skirmish:save';
const SETTINGS_PREFIX = 'medieval-skirmish:settings:';

export function loadSettings<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(SETTINGS_PREFIX + key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw) as T;
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveSettings<T>(key: string, value: T): void {
  try {
    localStorage.setItem(SETTINGS_PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage disabled or full: settings are non-critical */
  }
}

export function saveGame(save: SaveData): void {
  if (save.version !== SAVE_VERSION) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage disabled or full */
  }
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (!data || data.version !== SAVE_VERSION) {
      clearGame();
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage disabled */
  }
}
