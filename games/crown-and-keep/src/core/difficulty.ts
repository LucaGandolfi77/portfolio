/**
 * How strong the rival is, from Sleepy to Legendary. Up to Relentless it plays by the player's own rules: same prices, same
 * gathering, no extra resources; levels only change how fast it decides, how large it grows and how it fights. Measured
 * by scripts, no honest profile beats Relentless: the last three are openly unfair, its people work and train faster (`edge`),
 * and the menu says by how much.
 * At every level it knows where your village stands.
 */
export const DIFFICULTIES = ['sleepy', 'gentle', 'easy', 'normal', 'keen', 'hard', 'brutal', 'savage', 'tyrant', 'legend'] as const;
export type AIDifficulty = (typeof DIFFICULTIES)[number];

/** 0 for the easiest level. */
export const rankOf = (level: AIDifficulty): number => DIFFICULTIES.indexOf(level);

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
  /** How many of those places it goes for at most: in a duel, and among several rivals. */
  patrols: readonly [number, number];
  /** Among several rivals: how much rather they fight one another than the player. */
  spares: number;
  /** An open advantage in work and training; 1 is none. Only the last three levels have one. */
  edge?: number;
}

/** Somebody playing on a phone gives an order every few seconds: only from Relentless up does it never get distracted. */
export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  sleepy: {
    thinkInterval: 4,
    trainDelay: 6,
    villagers: 0.4,
    armyCap: 0.2,
    waveDelay: 4.5,
    waveSize: 0.35,
    buildEvery: 34,
    crews: 1,
    towers: 0,
    research: 150,
    retreats: false,
    power: 240,
    sites: Infinity,
    patrols: [0, 0],
    spares: 90,
  },
  gentle: {
    thinkInterval: 3,
    trainDelay: 4.2,
    villagers: 0.5,
    armyCap: 0.32,
    waveDelay: 3,
    waveSize: 0.45,
    buildEvery: 24,
    crews: 1,
    towers: 0,
    research: 90,
    retreats: false,
    power: 150,
    sites: Infinity,
    patrols: [0, 0],
    spares: 60,
  },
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
    patrols: [1, 1],
    spares: 45,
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
    patrols: [3, 2],
    spares: 45,
  },
  keen: {
    thinkInterval: 1,
    trainDelay: 1.5,
    villagers: 0.86,
    armyCap: 0.79,
    waveDelay: 1.3,
    waveSize: 0.9,
    buildEvery: 7,
    crews: 1,
    towers: 1,
    research: 25,
    retreats: true,
    power: 32,
    sites: 285,
    patrols: [3, 3],
    spares: 30,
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
    patrols: [3, 3],
    spares: 15,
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
    patrols: [3, 3],
    spares: 0,
  },
  savage: {
    thinkInterval: 0.3,
    trainDelay: 0.5,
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
    patrols: [3, 3],
    spares: 0,
    edge: 1.15,
  },
  tyrant: {
    thinkInterval: 0.3,
    trainDelay: 0.4,
    villagers: 1.3,
    armyCap: 1.45,
    waveDelay: 0.9,
    waveSize: 1.5,
    buildEvery: 2.2,
    crews: 3,
    towers: 2,
    research: 8,
    retreats: true,
    power: 2,
    sites: 130,
    patrols: [3, 3],
    spares: 0,
    edge: 1.3,
  },
  legend: {
    thinkInterval: 0.25,
    trainDelay: 0.3,
    villagers: 1.3,
    armyCap: 1.6,
    waveDelay: 0.8,
    waveSize: 1.5,
    buildEvery: 1.5,
    crews: 4,
    towers: 2,
    research: 8,
    retreats: true,
    power: 1,
    sites: 110,
    patrols: [3, 3],
    spares: 0,
    edge: 1.6,
  },
};

export function parseDifficulty(value: unknown): AIDifficulty {
  return DIFFICULTIES.includes(value as AIDifficulty) ? (value as AIDifficulty) : 'normal';
}

/** What a rival is after. A guardian never marches: it lives, builds and fights inside its own bounds. */
export type Temper = 'warlike' | 'guardian';
export const TEMPERS: readonly Temper[] = ['warlike', 'guardian'];
export const parseTemper = (value: unknown): Temper => (value === 'guardian' ? value : 'warlike');
