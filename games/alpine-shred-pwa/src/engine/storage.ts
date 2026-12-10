import { MedalTier, RIDER_SKINS, SaveData } from '../types';

const STORAGE_KEY = 'alpine_shred_pwa_save_v1';

const MEDAL_RANK: Record<MedalTier, number> = {
  NONE: 0,
  BRONZE: 1,
  SILVER: 2,
  GOLD: 3
};

export const MEDAL_THRESHOLDS = {
  BRONZE: 8000,
  SILVER: 18000,
  GOLD: 32000
} as const;

export function computeMedal(score: number): MedalTier {
  if (score >= MEDAL_THRESHOLDS.GOLD) return 'GOLD';
  if (score >= MEDAL_THRESHOLDS.SILVER) return 'SILVER';
  if (score >= MEDAL_THRESHOLDS.BRONZE) return 'BRONZE';
  return 'NONE';
}

export function defaultSaveData(): SaveData {
  return {
    bestScoreSlopestyle: 0,
    bestScoreEndless: 0,
    bestCombo: 0,
    bestMedal: 'NONE',
    unlockedSkins: ['alpine-pro'],
    selectedSkin: 'alpine-pro',
    selectedGear: 'snowboard',
    selectedMode: 'slopestyle',
    lighting: 'noon',
    graphics: 'medium',
    muted: false
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = defaultSaveData();
    const merged: SaveData = {
      ...base,
      ...parsed,
      unlockedSkins: Array.isArray(parsed.unlockedSkins)
        ? Array.from(new Set(['alpine-pro', ...parsed.unlockedSkins]))
        : ['alpine-pro']
    };
    if (!merged.unlockedSkins.includes(merged.selectedSkin)) {
      merged.selectedSkin = 'alpine-pro';
    }
    return merged;
  } catch {
    return defaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}

export function recordRunResults(
  data: SaveData,
  score: number,
  bestCombo: number,
  isSlopestyle: boolean
): { newlyUnlocked: string[]; medal: MedalTier } {
  const newlyUnlocked: string[] = [];
  if (isSlopestyle) {
    if (score > data.bestScoreSlopestyle) data.bestScoreSlopestyle = score;
  } else {
    if (score > data.bestScoreEndless) data.bestScoreEndless = score;
  }
  if (bestCombo > data.bestCombo) data.bestCombo = bestCombo;

  const medal = isSlopestyle ? computeMedal(score) : 'NONE';
  if (MEDAL_RANK[medal] > MEDAL_RANK[data.bestMedal]) {
    data.bestMedal = medal;
  }

  const peakScore = Math.max(data.bestScoreSlopestyle, data.bestScoreEndless, score);
  for (const skin of RIDER_SKINS) {
    if (peakScore >= skin.unlockScore && !data.unlockedSkins.includes(skin.id)) {
      data.unlockedSkins.push(skin.id);
      newlyUnlocked.push(skin.name);
    }
  }

  persistSaveData(data);
  return { newlyUnlocked, medal };
}
