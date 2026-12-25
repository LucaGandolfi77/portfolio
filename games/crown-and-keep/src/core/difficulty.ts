/**
 * AI difficulty. The rival always plays by the player's own rules: same prices, same gathering, no
 * extra resources. Its one advantage at every level is that it knows where your village stands. Levels only change how fast it decides, how large it grows and how it fights.
 */
export type AIDifficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTIES: readonly AIDifficulty[] = ['easy', 'normal', 'hard'];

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

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  easy: {
    thinkInterval: 1.3,
    trainDelay: 1.6,
    villagers: 0.75,
    armyCap: 0.6,
    waveDelay: 1.7,
    waveSize: 0.7,
    towers: 0,
    research: 40,
    retreats: false,
    power: 70,
    sites: 420,
  },
  normal: {
    thinkInterval: 0.65,
    trainDelay: 1,
    villagers: 1,
    armyCap: 1,
    waveDelay: 1,
    waveSize: 1,
    towers: 1,
    research: 16,
    retreats: true,
    power: 18,
    sites: 200,
  },
  hard: {
    thinkInterval: 0.4,
    trainDelay: 0.6,
    villagers: 1.3,
    armyCap: 1.35,
    waveDelay: 0.9,
    waveSize: 1.5,
    towers: 2,
    research: 8,
    retreats: true,
    power: 4,
    sites: 150,
  },
};

export function parseDifficulty(value: unknown): AIDifficulty {
  return value === 'easy' || value === 'hard' ? value : 'normal';
}
