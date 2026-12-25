/** One thing every people can do when told to, and then has to wait before doing it again. */
import type { CivId } from './civs';
import type { UnitKind } from './types';

/** What the touched soldiers of one's own side get while it lasts. */
export interface Boon {
  attack?: number;
  pace?: number;
  /** Share of every blow, or of arrows only, that is warded off. */
  ward?: number;
  arrows?: number;
  dodge?: number;
  /** Multiplies what villagers bring in. */
  labour?: number;
}

export interface Power {
  /** `place`: where the player points; `all`: everywhere at once. */
  aim: 'place' | 'all';
  /** Tiles around the place. */
  reach: number;
  /** Seconds before it can be used again. */
  rest: number;
  /** Seconds the boon, the cloud or the summoned stay. */
  lasts?: number;
  boon?: Boon;
  /** Done at once to enemies there. */
  hurt?: number;
  slow?: number;
  /** Seconds they stand still; `light`: a blow wakes them. */
  hold?: number;
  light?: boolean;
  /** Seconds they run away. */
  flee?: number;
  /** Hit points given back at once to one's own. */
  heal?: number;
  /** What a cloud does every second to whoever is in it. */
  cloud?: { heal?: number; hurt?: number };
  /** Soldiers who come to help and leave again. */
  call?: { kind: UnitKind; count: number };
  /** How many of those who have just fallen there, on either side, get up as ours. */
  raise?: number;
  /** Seconds that everybody in training jumps ahead. */
  train?: number;
  /** Share of every building site done at once, and share of the damage of the others put right. */
  build?: number;
  mend?: number;
  /** Seconds in which the enemy neither trains nor studies. */
  stall?: number;
  /** When the computer thinks of it. */
  use: 'fight' | 'mend' | 'work';
}

export const POWERS: Record<CivId, Power> = {
  crown: { aim: 'place', reach: 5, rest: 90, lasts: 16, boon: { attack: 1.35, pace: 1.15, ward: 0.18 }, use: 'fight' },
  elves: { aim: 'place', reach: 3.4, rest: 110, hurt: 22, use: 'fight' },
  dwarves: { aim: 'place', reach: 5, rest: 105, lasts: 13, boon: { ward: 0.4 }, use: 'fight' },
  orcs: { aim: 'place', reach: 5, rest: 110, lasts: 11, boon: { attack: 1.4 }, slow: 5, use: 'fight' },
  fungi: { aim: 'place', reach: 3.6, rest: 110, lasts: 9, cloud: { hurt: 2.6 }, slow: 4, use: 'fight' },
  salso: { aim: 'place', reach: 4, rest: 105, lasts: 12, cloud: { heal: 4 }, boon: { arrows: 0.7 }, use: 'fight' },
  fidenza: { aim: 'place', reach: 2.5, rest: 130, lasts: 32, call: { kind: 'spearman', count: 3 }, use: 'fight' },
  cats: { aim: 'place', reach: 3.6, rest: 110, hold: 7, light: true, use: 'fight' },
  geese: { aim: 'place', reach: 4, rest: 105, flee: 4, hurt: 6, use: 'fight' },
  nonne: { aim: 'place', reach: 3.2, rest: 105, hurt: 16, slow: 5, use: 'fight' },
  anolini: { aim: 'place', reach: 5, rest: 105, heal: 34, use: 'mend' },
  bureau: { aim: 'place', reach: 3.6, rest: 125, hold: 4, stall: 18, use: 'fight' },
  rome: { aim: 'place', reach: 5, rest: 105, lasts: 14, boon: { ward: 0.3, pace: 1.2, attack: 1.12 }, use: 'fight' },
  vikings: { aim: 'place', reach: 5, rest: 105, lasts: 13, boon: { attack: 1.22, pace: 1.25 }, use: 'fight' },
  danse: { aim: 'place', reach: 4, rest: 120, lasts: 45, raise: 5, use: 'fight' },
  automata: { aim: 'all', reach: 0, rest: 100, lasts: 30, train: 15, boon: { labour: 1.6, attack: 1.25, pace: 1.15 }, use: 'work' },
  parma: { aim: 'place', reach: 5, rest: 110, lasts: 11, heal: 16, boon: { attack: 1.14 }, use: 'fight' },
  umarells: { aim: 'all', reach: 0, rest: 95, lasts: 30, build: 0.5, mend: 0.35, boon: { labour: 1.5, attack: 1.2, ward: 0.25 }, use: 'work' },
  snails: { aim: 'place', reach: 5, rest: 105, lasts: 12, boon: { ward: 0.6, pace: 0.6 }, use: 'fight' },
  emus: { aim: 'place', reach: 5, rest: 105, lasts: 9, boon: { dodge: 0.55, pace: 1.35 }, use: 'fight' },
};

/** Seconds into a match before the first use. */
export const FIRST_USE = 75;
/** In a mission the rival waits longer: newcomers meet its first warbands without it. */
export const MISSION_FIRST_USE = 360;
