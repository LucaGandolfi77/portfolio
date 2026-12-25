import { detectLanguage } from '../i18n';
import { isPreviousDay, isValidDateKey, localDateKey } from './daily';
import {
  GameMode,
  GearType,
  GraphicsPreset,
  Language,
  LightingPreset,
  MedalTier,
  RIDER_SKINS,
  SaveData
} from '../types';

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
const MODES: readonly GameMode[] = ['slopestyle', 'endless', 'daily'];
const GEARS: readonly GearType[] = ['snowboard', 'skis'];
const LIGHTING: readonly LightingPreset[] = ['noon', 'sunset', 'night'];
const GRAPHICS: readonly GraphicsPreset[] = ['low', 'medium', 'high'];
const LANGUAGES: readonly Language[] = ['en', 'it'];
const SKIN_IDS = new Set(RIDER_SKINS.map((s) => s.id));

export type BankMode = 'slopestyle' | 'endless';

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

export function defaultSaveData(language: Language = 'en'): SaveData {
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
    tutorialSeen: false,
    language,
    dailyDate: '',
    dailyBestScore: 0,
    dailyBestCombo: 0,
    dailyStreak: 0
  };
}

function unlockSkins(data: SaveData): string[] {
  const newlyUnlocked: string[] = [];
  const peakScore = Math.max(data.bestScoreSlopestyle, data.bestScoreEndless, data.dailyBestScore);
  for (const skin of RIDER_SKINS) {
    if (peakScore >= skin.unlockScore && !data.unlockedSkins.includes(skin.id)) {
      data.unlockedSkins.push(skin.id);
      newlyUnlocked.push(skin.name);
    }
  }
  return newlyUnlocked;
}

/**
 * Loads and sanitises the saved profile; corrupted or partial data falls back safely.
 * `today` and `browserLanguage` are injectable for deterministic tests. Daily
 * records belong to a single calendar day: yesterday's best is cleared, the
 * streak survives only while it is still alive (today or yesterday).
 */
export function loadSaveData(
  today: string = localDateKey(),
  browserLanguage?: string
): SaveData {
  const fallbackLanguage = detectLanguage(browserLanguage);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSaveData(fallbackLanguage);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return defaultSaveData(fallbackLanguage);
    }
    const data = parsed as Record<string, unknown>;
    const base = defaultSaveData(fallbackLanguage);

    const savedSkins = Array.isArray(data.unlockedSkins)
      ? data.unlockedSkins.filter((id): id is string => typeof id === 'string' && SKIN_IDS.has(id))
      : [];
    const unlockedSkins = Array.from(new Set(['alpine-pro', ...savedSkins]));
    let selectedSkin = typeof data.selectedSkin === 'string' && SKIN_IDS.has(data.selectedSkin)
      ? data.selectedSkin
      : base.selectedSkin;
    if (!unlockedSkins.includes(selectedSkin)) selectedSkin = 'alpine-pro';

    const dailyDate = isValidDateKey(data.dailyDate) ? data.dailyDate : '';
    let dailyBestScore = nonNegativeInt(data.dailyBestScore);
    let dailyBestCombo = nonNegativeInt(data.dailyBestCombo);
    let dailyStreak = nonNegativeInt(data.dailyStreak);

    if (dailyDate === today) {
      if (dailyBestScore > 0 || dailyBestCombo > 0) dailyStreak = Math.max(1, dailyStreak);
    } else if (dailyDate && isPreviousDay(dailyDate, today)) {
      // Streak still alive: yesterday's score is not today's best, though.
      dailyBestScore = 0;
      dailyBestCombo = 0;
    } else {
      dailyBestScore = 0;
      dailyBestCombo = 0;
      dailyStreak = 0;
    }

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
      tutorialSeen: typeof data.tutorialSeen === 'boolean' ? data.tutorialSeen : base.tutorialSeen,
      language: oneOf(data.language, LANGUAGES, fallbackLanguage),
      dailyDate,
      dailyBestScore,
      dailyBestCombo,
      dailyStreak
    };
  } catch {
    return defaultSaveData(fallbackLanguage);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}

/** Clears scores, medals, combo, daily records and unlocked kits while keeping preferences. */
export function resetSaveData(data: SaveData): SaveData {
  const fresh = defaultSaveData(data.language);
  Object.assign(data, {
    ...fresh,
    selectedGear: data.selectedGear,
    selectedMode: data.selectedMode,
    lighting: data.lighting,
    graphics: data.graphics,
    muted: data.muted,
    tutorialSeen: data.tutorialSeen,
    language: data.language
  });
  persistSaveData(data);
  return data;
}

/**
 * Records a completed standard run. Slopestyle only records when the finish line
 * is reached (medals count there); Endless banks the score when the run is paused
 * or left. Position, medal and unlocked kits follow the run's actual mode.
 */
export function recordRunResults(
  data: SaveData,
  score: number,
  bestCombo: number,
  mode: BankMode
): { newlyUnlocked: string[]; medal: MedalTier } {
  const cleanScore = nonNegativeInt(score);
  const cleanCombo = nonNegativeInt(bestCombo);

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

  const newlyUnlocked = unlockSkins(data);
  persistSaveData(data);
  return { newlyUnlocked, medal };
}

export interface DailyRecordOutcome {
  isNewBest: boolean;
  dailyBest: number;
  dailyBestCombo: number;
  streak: number;
  newlyUnlocked: string[];
}

/**
 * Records a completed Daily Descent (only when the finish line is reached).
 * The first completed run of a new day resets the daily best, keeps the streak
 * alive when yesterday was played and increments it. Replaying the same day
 * only improves the daily best. Medals stay a Slopestyle-only affair.
 */
export function recordDailyResult(
  data: SaveData,
  dateKey: string,
  score: number,
  bestCombo: number
): DailyRecordOutcome {
  const cleanScore = nonNegativeInt(score);
  const cleanCombo = nonNegativeInt(bestCombo);
  let isNewBest = false;

  if (data.dailyDate !== dateKey) {
    const continuesStreak = data.dailyDate !== '' && isPreviousDay(data.dailyDate, dateKey);
    data.dailyStreak = continuesStreak ? Math.max(1, data.dailyStreak) + 1 : 1;
    data.dailyDate = dateKey;
    data.dailyBestScore = cleanScore;
    data.dailyBestCombo = cleanCombo;
    isNewBest = cleanScore > 0;
  } else {
    if (cleanScore > data.dailyBestScore) {
      data.dailyBestScore = cleanScore;
      isNewBest = true;
    }
    if (cleanCombo > data.dailyBestCombo) data.dailyBestCombo = cleanCombo;
    if (data.dailyStreak < 1) data.dailyStreak = 1;
  }

  if (cleanCombo > data.bestCombo) data.bestCombo = cleanCombo;

  const newlyUnlocked = unlockSkins(data);
  persistSaveData(data);
  return {
    isNewBest,
    dailyBest: data.dailyBestScore,
    dailyBestCombo: data.dailyBestCombo,
    streak: data.dailyStreak,
    newlyUnlocked
  };
}
