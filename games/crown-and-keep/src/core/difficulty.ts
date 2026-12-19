/**
 * AI difficulty. The AI always plays by the same economy and population rules as
 * the player: levels only change how fast it thinks and how much it commits.
 */
export type AIDifficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTIES: readonly AIDifficulty[] = ['easy', 'normal', 'hard'];

export interface AIProfile {
  label: string;
  blurb: string;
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
}

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  easy: {
    label: 'Squire',
    blurb: 'A slow, forgiving rival. Late and small warbands.',
    thinkInterval: 1.3,
    trainDelay: 1.6,
    villagers: 0.75,
    armyCap: 0.6,
    waveDelay: 1.7,
    waveSize: 0.7,
  },
  normal: {
    label: 'Knight',
    blurb: 'The classic Iron Banner skirmish.',
    thinkInterval: 0.65,
    trainDelay: 1,
    villagers: 1,
    armyCap: 1,
    waveDelay: 1,
    waveSize: 1,
  },
  hard: {
    label: 'Marshal',
    blurb: 'Quick decisions, bigger economy, early and large warbands.',
    thinkInterval: 0.4,
    trainDelay: 0.75,
    villagers: 1.25,
    armyCap: 1.35,
    waveDelay: 0.7,
    waveSize: 1.15,
  },
};

export function parseDifficulty(value: unknown): AIDifficulty {
  return value === 'easy' || value === 'hard' ? value : 'normal';
}
