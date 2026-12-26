/**
 * AI difficulty. The rival always plays by the player's own rules: same prices, same gathering, no
 * extra resources. Its one advantage at every level is that it knows where your village stands. Levels only change how fast it decides, how large it grows and how it fights.
 */
export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'brutal';

export const DIFFICULTIES: readonly AIDifficulty[] = ['easy', 'normal', 'hard', 'brutal'];

export interface AIProfile {
  /** Seconds between AI decision passes (lower = sharper). */
  thinkInterval: number;
  /** Multiplier on how long the AI waits between train orders. */
  trainDelay: number;
  /** Multiplier on villager targets per Age. */
  villagers: number;
  /** Multiplier on the standing-army cap. */
  armyCap: number;
  /** Multiplier on the delay before / between attack waves (lower = earlier). */
  waveDelay: number;
  /** Multiplier on how many soldiers a wave needs before it marches. */
  waveSize: number;
  /** Seconds between one foundation and the next, and how many it keeps open at once. */
  buildEvery: number;
  crews: number;
  /** Watchtowers it raises at home. */
  towers: number;
  /** Seconds between optional technologies. */
  research: number;
  /** Saves a beaten warband instead of losing it. */
  retreats: boolean;
  /** Seconds it lets its power lie once it could use it, and seconds before it sends people to the places in the middle. */
  power: number;
  sites: number;
}

/** Somebody playing on a phone gives an order every few seconds: only the last level never gets distracted. */
export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  easy: {
    thinkInterval: 2,
    trainDelay: 3,
    villagers: 0.6,
    armyCap: 0.45,
    waveDelay: 2.2,
    waveSize: 0.6,
    buildEvery: 16,
    crews: 1,
    towers: 0,
    research: 60,
    retreats: false,
    power: 90,
    sites: 600,
  },
  normal: {
    thinkInterval: 1.2,
    trainDelay: 1.7,
    villagers: 0.8,
    armyCap: 0.7,
    waveDelay: 1.4,
    waveSize: 0.85,
    buildEvery: 9,
    crews: 1,
    towers: 1,
    research: 30,
    retreats: true,
    power: 40,
    sites: 330,
  },
  hard: {
    thinkInterval: 0.8,
    trainDelay: 1.35,
    villagers: 0.92,
    armyCap: 0.88,
    waveDelay: 1.2,
    waveSize: 0.95,
    buildEvery: 5,
    crews: 2,
    towers: 1,
    research: 20,
    retreats: true,
    power: 25,
    sites: 240,
  },
  brutal: {
    thinkInterval: 0.4,
    trainDelay: 0.6,
    villagers: 1.3,
    armyCap: 1.35,
    waveDelay: 0.9,
    waveSize: 1.5,
    buildEvery: 2.2,
    crews: 3,
    towers: 2,
    research: 8,
    retreats: true,
    power: 4,
    sites: 150,
  },
};

export function parseDifficulty(value: unknown): AIDifficulty {
  return value === 'easy' || value === 'hard' || value === 'brutal' ? value : 'normal';
}

/** What a rival is after. A guardian never marches: it lives, builds and fights inside its own bounds. */
export type Temper = 'warlike' | 'guardian';
export const TEMPERS: readonly Temper[] = ['warlike', 'guardian'];
export const parseTemper = (value: unknown): Temper => (value === 'guardian' ? value : 'warlike');
