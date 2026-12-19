export const CAMPAIGN_KEY = 'crown-and-keep/campaign/v1';

export interface MissionRecord {
  bestTime: number;
  completedAt: number;
}

export type CampaignProgress = Record<string, MissionRecord>;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadProgress(storage: StorageLike | null = defaultStorage()): CampaignProgress {
  if (!storage) return {};
  try {
    const raw = storage.getItem(CAMPAIGN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: CampaignProgress = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      const rec = value as Partial<MissionRecord> | null;
      if (rec && typeof rec.bestTime === 'number' && rec.bestTime > 0) {
        out[id] = { bestTime: rec.bestTime, completedAt: typeof rec.completedAt === 'number' ? rec.completedAt : 0 };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Record a win; keeps the faster time. Returns the updated progress. */
export function recordMissionWin(
  id: string,
  time: number,
  storage: StorageLike | null = defaultStorage(),
  now = Date.now(),
): CampaignProgress {
  const progress = loadProgress(storage);
  const previous = progress[id];
  progress[id] = { bestTime: previous ? Math.min(previous.bestTime, time) : time, completedAt: now };
  try {
    storage?.setItem(CAMPAIGN_KEY, JSON.stringify(progress));
  } catch {
    // Quota or private mode: progress simply is not kept.
  }
  return progress;
}
