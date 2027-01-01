import { SETTINGS_KEY, SAVE_KEY } from '../core/config';
import type { WorldSave } from '../sim/World';
import { parseCivChoice } from '../core/civs';
import type { CampaignLevel } from '../campaign/level';
import { parseDifficulty, parseTemper } from '../core/difficulty';
import { type Lang, preferredLanguage } from '../core/i18n';
import { parseMapSize, parseMapType } from '../core/map';
import { parseWeather } from '../core/weather';
import type { SkirmishSetup } from '../core/uiTypes';
import type { QualitySetting } from '../render/SceneRenderer';

export interface Settings {
  language: Lang;
  quality: QualitySetting;
  /** 0 to 1; 0 is silent. */
  sound: number;
  music: number;
  haptics: boolean;
  leftHanded: boolean;
  allBars: boolean;
  setup: SkirmishSetup;
  /** At which level missions are played. */
  campaignLevel: CampaignLevel;
  /** The cheats page is offered, and every mission is open. */
  cheats: boolean;
  allMissions: boolean;
}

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

/** Version 1 comes from releases up to 0.2: World.restore() brings it up to date. */
function isSave(value: WorldSave): boolean {
  return value.version === 1 || value.version === 2;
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
        if (value && isSave(value)) resolve(value);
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
    if (!isSave(parsed)) return null;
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

const share = (value: unknown, usual: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : usual);

/** Reads the settings of this and of earlier releases (which had `audio`, `volume` and `difficulty`). */
export function loadSettings(): Settings {
  let saved: Partial<Settings> & { audio?: boolean; volume?: number; difficulty?: unknown } = {};
  try {
    saved = (JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') ?? {}) as typeof saved;
  } catch {
    // Damaged or unavailable storage: start from the usual values.
  }
  const setup = (saved.setup ?? {}) as Partial<SkirmishSetup> & { rival?: unknown };
  // Up to 0.6 there was one rival and one size.
  const rivals = (Array.isArray(setup.rivals) && setup.rivals.length ? setup.rivals.slice(0, 3) : [{ civ: setup.rival, temper: 'warlike' }]).map((one) => ({ civ: parseCivChoice(one?.civ, 'random'), temper: parseTemper(one?.temper) }));
  const size = parseMapSize(setup.size);
  const old = saved.audio === false ? 0 : share(saved.volume, 0.75);
  return {
    language: saved.language === 'it' || saved.language === 'en' ? saved.language : preferredLanguage(),
    quality: saved.setup && (saved.quality === 'low' || saved.quality === 'medium' || saved.quality === 'high') ? saved.quality : 'auto',
    sound: share(saved.sound, old),
    music: share(saved.music, old * 0.7),
    haptics: saved.haptics !== false,
    leftHanded: saved.leftHanded === true,
    allBars: saved.allBars === true,
    campaignLevel: saved.campaignLevel && saved.campaignLevel !== 'story' && parseDifficulty(saved.campaignLevel) === saved.campaignLevel ? saved.campaignLevel : 'story',
    cheats: saved.cheats === true,
    allMissions: saved.cheats === true && saved.allMissions === true,
    setup: {
      map: setup.map === 'random' || !setup.map ? 'random' : parseMapType(setup.map),
      difficulty: parseDifficulty(setup.difficulty ?? saved.difficulty),
      wealth: setup.wealth === 0.6 || setup.wealth === 2 ? setup.wealth : 1,
      weather: parseWeather(setup.weather),
      civ: parseCivChoice(setup.civ, 'crown'),
      rivals,
      size: rivals.length > 1 && size === 64 ? 96 : size,
    },
  };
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
