import { GraphicsQuality, SerializedGameState } from '../types/rts';

export interface UserSettings {
  quality: GraphicsQuality;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface CareerStats {
  matchesPlayed: number;
  victories: number;
  bestScore: number;
  fastestFeudalSec: number | null;
}

const SETTINGS_KEY = 'aoe_pwa_settings_v1';
const CAREER_KEY = 'aoe_pwa_career_v1';
const FALLBACK_SAVE_KEY = 'aoe_pwa_autosave_v1';
const IDB_NAME = 'chronicles_of_empires_db';
const IDB_STORE = 'saves';
const IDB_SAVE_KEY = 'current_skirmish';

const DEFAULT_SETTINGS: UserSettings = {
  quality: 'medium',
  soundEnabled: true,
  hapticsEnabled: true
};

const DEFAULT_CAREER: CareerStats = {
  matchesPlayed: 0,
  victories: 0,
  bestScore: 0,
  fastestFeudalSec: null
};

export class StorageManager {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }
    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  public loadSettings(): UserSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  public saveSettings(settings: UserSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadCareerStats(): CareerStats {
    try {
      const raw = localStorage.getItem(CAREER_KEY);
      if (!raw) return { ...DEFAULT_CAREER };
      return { ...DEFAULT_CAREER, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_CAREER };
    }
  }

  public recordMatchResult(won: boolean, score: number, feudalTime: number | null): CareerStats {
    const cur = this.loadCareerStats();
    cur.matchesPlayed++;
    if (won) cur.victories++;
    if (score > cur.bestScore) cur.bestScore = score;
    if (feudalTime !== null && (cur.fastestFeudalSec === null || feudalTime < cur.fastestFeudalSec)) {
      cur.fastestFeudalSec = Math.round(feudalTime);
    }
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify(cur));
    } catch {
      // Ignore
    }
    return cur;
  }

  public async saveGame(state: SerializedGameState): Promise<void> {
    const db = await this.openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(state, IDB_SAVE_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      return;
    }
    try {
      localStorage.setItem(FALLBACK_SAVE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  public async loadSavedGame(): Promise<SerializedGameState | null> {
    const db = await this.openDb();
    if (db) {
      const result = await new Promise<SerializedGameState | null>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(IDB_SAVE_KEY);
          req.onsuccess = () => resolve((req.result as SerializedGameState) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (result) return result;
    }
    try {
      const raw = localStorage.getItem(FALLBACK_SAVE_KEY);
      return raw ? (JSON.parse(raw) as SerializedGameState) : null;
    } catch {
      return null;
    }
  }

  public async clearSavedGame(): Promise<void> {
    const db = await this.openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).delete(IDB_SAVE_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    try {
      localStorage.removeItem(FALLBACK_SAVE_KEY);
    } catch {
      // Ignore
    }
  }
}
