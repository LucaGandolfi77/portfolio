import { type AIDifficulty, DIFFICULTIES, rankOf } from '../core/difficulty';

export const CAMPAIGN_KEY = 'crown-and-keep/campaign/v1';

export interface MissionRecord {
  bestTime: number;
  completedAt: number;
  /** 1 to 3; campaigns won before 0.3 count one. */
  stars: number;
  /** The hardest level it was won at; absent in campaigns won before levels could be chosen: the level it was written for. */
  level?: AIDifficulty;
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
        out[id] = { bestTime: rec.bestTime, completedAt: typeof rec.completedAt === 'number' ? rec.completedAt : 0, stars: Math.min(3, Math.max(1, Number(rec.stars) || 1)), ...(DIFFICULTIES.includes(rec.level as AIDifficulty) ? { level: rec.level } : {}) };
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
  stars = 1,
  /** The level it was won at, and the one it was written for. */
  level?: AIDifficulty,
  written?: AIDifficulty,
): CampaignProgress {
  const progress = loadProgress(storage);
  const previous = progress[id];
  const before = previous && (previous.level ?? written);
  const best = level && before && rankOf(before) > rankOf(level) ? before : level;
  progress[id] = { ...(best ? { level: best } : {}), bestTime: previous ? Math.min(previous.bestTime, time) : time, completedAt: now, stars: Math.max(previous?.stars ?? 1, stars) };
  try {
    storage?.setItem(CAMPAIGN_KEY, JSON.stringify(progress));
  } catch {
    // Quota or private mode: progress simply is not kept.
  }
  return progress;
}
