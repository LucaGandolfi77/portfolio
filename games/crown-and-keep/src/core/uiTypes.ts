import type { CivChoice } from './civs';
import type { AIDifficulty, Temper } from './difficulty';
import type { MapSize } from './map';
import type { Weather } from './weather';
import type { Age, BuildingKind, MapType } from './types';

export type GameState = 'loading' | 'menu' | 'playing' | 'paused' | 'ending' | 'matchover';
export type CommandMode = 'none' | 'attackMove' | 'garrison' | 'rally' | 'box' | 'power';

export interface PlacementInfo {
  kind: BuildingKind;
  /** One tile, or a whole line for a palisade. */
  tiles: Array<{ tx: number; tz: number }>;
  valid: boolean;
  /** A palisade has been traced and waits for confirmation. */
  traced: boolean;
}

export interface SaveInfo {
  time: number;
  age: Age;
  scenarioId: string | null;
  cheated: boolean;
}

export interface SkirmishSetup {
  map: MapType | 'random';
  difficulty: AIDifficulty;
  /** Multiplies the starting stores of both sides. */
  wealth: number;
  /** Our people; the Azure Crown when absent. */
  civ?: CivChoice;
  /** From one to three; more than one need a land larger than the smallest. */
  rivals: Array<{ civ: CivChoice; temper: Temper }>;
  size: MapSize;
  /** Drawn by lot when absent. */
  weather?: Weather | 'random';
}

/** What is being looked at without being ours to command. */
export type Inspected = { type: 'unit' | 'building' | 'node' | 'site'; id: number } | null;
