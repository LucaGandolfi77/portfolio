import { GameMode, GearType, GraphicsPreset, LightingPreset, MedalTier, RIDER_SKINS, SaveData } from '../types';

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

const MEDAL_TIERS: readonly MedalTier[] = ['NONE', 'BRONZE', 'SILVER', 'GOLD'];
const MODES: readonly GameMode[] = ['slopestyle', 'endless'];
const GEARS: readonly GearType[] = ['snowboard', 'skis'];
const LIGHTING: readonly LightingPreset[] = ['noon', 'sunset', 'night'];
const GRAPHICS: readonly GraphicsPreset[] = ['low', 'medium', 'high'];
const SKIN_IDS = new Set(RIDER_SKINS.map((s) => s.id));

function nonNegativeInt(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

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
    muted: false,
    tutorialSeen: false
  };
}

/** Loads and sanitises the saved profile; corrupted or partial data falls back safely. */
export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSaveData();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultSaveData();
    const data = parsed as Record<string, unknown>;
    const base = defaultSaveData();

    const savedSkins = Array.isArray(data.unlockedSkins)
      ? data.unlockedSkins.filter((id): id is string => typeof id === 'string' && SKIN_IDS.has(id))
      : [];
    const unlockedSkins = Array.from(new Set(['alpine-pro', ...savedSkins]));
    let selectedSkin = typeof data.selectedSkin === 'string' && SKIN_IDS.has(data.selectedSkin)
      ? data.selectedSkin
      : base.selectedSkin;
    if (!unlockedSkins.includes(selectedSkin)) selectedSkin = 'alpine-pro';

    return {
      bestScoreSlopestyle: nonNegativeInt(data.bestScoreSlopestyle),
      bestScoreEndless: nonNegativeInt(data.bestScoreEndless),
      bestCombo: nonNegativeInt(data.bestCombo),
      bestMedal: oneOf(data.bestMedal, MEDAL_TIERS, base.bestMedal),
      unlockedSkins,
      selectedSkin,
      selectedGear: oneOf(data.selectedGear, GEARS, base.selectedGear),
      selectedMode: oneOf(data.selectedMode, MODES, base.selectedMode),
      lighting: oneOf(data.lighting, LIGHTING, base.lighting),
      graphics: oneOf(data.graphics, GRAPHICS, base.graphics),
      muted: typeof data.muted === 'boolean' ? data.muted : base.muted,
      tutorialSeen: typeof data.tutorialSeen === 'boolean' ? data.tutorialSeen : base.tutorialSeen
    };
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

/** Clears scores, medals, combo and unlocked kits while keeping user preferences. */
export function resetSaveData(data: SaveData): SaveData {
  const fresh = defaultSaveData();
  Object.assign(data, {
    ...fresh,
    selectedGear: data.selectedGear,
    selectedMode: data.selectedMode,
    lighting: data.lighting,
    graphics: data.graphics,
    muted: data.muted,
    tutorialSeen: data.tutorialSeen
  });
  persistSaveData(data);
  return data;
}

/**
 * Records a completed run. Slopestyle only records when the finish line is
 * reached (medals count there); Endless banks the score when the run is paused
 * or left. Position, medal and unlocked kits follow the run's actual mode.
 */
export function recordRunResults(
  data: SaveData,
  score: number,
  bestCombo: number,
  mode: GameMode
): { newlyUnlocked: string[]; medal: MedalTier } {
  const cleanScore = nonNegativeInt(score);
  const cleanCombo = nonNegativeInt(bestCombo);
  const newlyUnlocked: string[] = [];

  if (mode === 'slopestyle') {
    if (cleanScore > data.bestScoreSlopestyle) data.bestScoreSlopestyle = cleanScore;
  } else if (cleanScore > data.bestScoreEndless) {
    data.bestScoreEndless = cleanScore;
  }
  if (cleanCombo > data.bestCombo) data.bestCombo = cleanCombo;

  const medal: MedalTier = mode === 'slopestyle' ? computeMedal(cleanScore) : 'NONE';
  if (MEDAL_RANK[medal] > MEDAL_RANK[data.bestMedal]) {
    data.bestMedal = medal;
  }

  const peakScore = Math.max(data.bestScoreSlopestyle, data.bestScoreEndless);
  for (const skin of RIDER_SKINS) {
    if (peakScore >= skin.unlockScore && !data.unlockedSkins.includes(skin.id)) {
      data.unlockedSkins.push(skin.id);
      newlyUnlocked.push(skin.name);
    }
  }

  persistSaveData(data);
  return { newlyUnlocked, medal };
}
