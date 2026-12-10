import type {
  Age,
  BuildingType,
  NodeType,
  Resource,
  TechId,
  UnitType,
} from './types';

export const MAP_SIZE = 96;
export const TILE = 1;
export const SIM_HZ = 20;
export const SIM_DT = 1 / SIM_HZ;
export const MAX_FRAME_DT = 0.25;

export const AGES: readonly string[] = ['Dark Age', 'Feudal Age', 'Castle Age'];

export const RESOURCES: readonly Resource[] = ['food', 'wood', 'gold', 'stone'];

export const RESOURCE_LABEL: Record<Resource, string> = {
  food: 'Food',
  wood: 'Wood',
  gold: 'Gold',
  stone: 'Stone',
};

/** Resources carried per trip before a villager walks home. */
export const CARRY_CAP = 10;
export const BUILD_TIME_SECONDS = 12;
export const TRAIN_SECONDS: Record<UnitType, number> = {
  villager: 9,
  militia: 11,
  spearman: 12,
  archer: 13,
  scout: 14,
};

export const UNIT_COST: Record<UnitType, Partial<Record<Resource, number>>> = {
  villager: { food: 50 },
  militia: { food: 60, gold: 20 },
  spearman: { food: 35, wood: 25 },
  archer: { food: 25, wood: 45 },
  scout: { food: 80 },
};

export const BUILDING_COST: Record<BuildingType, Partial<Record<Resource, number>>> = {
  townCenter: { wood: 275, stone: 100 },
  house: { wood: 30 },
  barracks: { wood: 175 },
  archeryRange: { wood: 175 },
  lumberCamp: { wood: 100 },
  miningCamp: { wood: 100 },
  farm: { wood: 60 },
};

export const AGE_COST: Record<number, Partial<Record<Resource, number>>> = {
  1: { food: 500 },
  2: { food: 800, gold: 200 },
};

export const UNIT_STATS: Record<
  UnitType,
  {
    hp: number;
    speed: number;
    attack: number;
    range: number;
    cooldown: number;
    sight: number;
    radius: number;
    minAge: Age;
    requiredBuilding?: BuildingType;
  }
> = {
  villager: {
    hp: 25,
    speed: 2.9,
    attack: 3,
    range: 0.9,
    cooldown: 1.4,
    sight: 7,
    radius: 0.32,
    minAge: 0,
  },
  militia: {
    hp: 40,
    speed: 2.8,
    attack: 6,
    range: 1.0,
    cooldown: 1.2,
    sight: 8,
    radius: 0.34,
    minAge: 0,
    requiredBuilding: 'barracks',
  },
  spearman: {
    hp: 35,
    speed: 3.0,
    attack: 4,
    range: 1.1,
    cooldown: 1.2,
    sight: 8,
    radius: 0.34,
    minAge: 0,
    requiredBuilding: 'barracks',
  },
  archer: {
    hp: 30,
    speed: 2.9,
    attack: 5,
    range: 7.5,
    cooldown: 1.6,
    sight: 10,
    radius: 0.32,
    minAge: 1,
    requiredBuilding: 'archeryRange',
  },
  scout: {
    hp: 55,
    speed: 4.8,
    attack: 7,
    range: 1.2,
    cooldown: 1.1,
    sight: 11,
    radius: 0.42,
    minAge: 0,
  },
};

/** Bonus multiplier attacker -> defender (classic AoE counter web). */
export const COUNTERS: Record<UnitType, Partial<Record<UnitType | 'building', number>>> = {
  villager: { building: 0.5 },
  militia: { spearman: 1.5, building: 1.6, villager: 1.2 },
  spearman: { scout: 2.5, building: 0.6 },
  archer: { militia: 1.6, spearman: 1.3, scout: 0.6, building: 0.4 },
  scout: { archer: 2.0, villager: 1.8, spearman: 0.4, building: 0.35 },
};

export const BUILDING_STATS: Record<
  BuildingType,
  { hp: number; footprint: number; sight: number; pop: number; minAge: Age }
> = {
  townCenter: { hp: 900, footprint: 5, sight: 14, pop: 5, minAge: 0 },
  house: { hp: 350, footprint: 2, sight: 5, pop: 5, minAge: 0 },
  barracks: { hp: 550, footprint: 3, sight: 6, pop: 0, minAge: 0 },
  archeryRange: { hp: 500, footprint: 3, sight: 6, pop: 0, minAge: 1 },
  lumberCamp: { hp: 400, footprint: 3, sight: 5, pop: 0, minAge: 0 },
  miningCamp: { hp: 400, footprint: 3, sight: 5, pop: 0, minAge: 0 },
  farm: { hp: 200, footprint: 3, sight: 3, pop: 0, minAge: 0 },
};

export const NODE_STATS: Record<
  NodeType,
  { hp: number; amount: number; resource: Resource; radius: number }
> = {
  tree: { hp: 100, amount: 100, resource: 'wood', radius: 0.45 },
  berry: { hp: 30, amount: 125, resource: 'food', radius: 0.45 },
  gold: { hp: 200, amount: 350, resource: 'gold', radius: 0.55 },
  stone: { hp: 200, amount: 350, resource: 'stone', radius: 0.55 },
};

export const DROP_OFF: Record<Resource, readonly BuildingType[]> = {
  food: ['townCenter', 'farm'],
  wood: ['townCenter', 'lumberCamp'],
  gold: ['townCenter', 'miningCamp'],
  stone: ['townCenter', 'miningCamp'],
};

export const TECHS: Record<
  TechId,
  { name: string; age: Age; cost: Partial<Record<Resource, number>>; building: BuildingType }
> = {
  loom: { name: 'Loom', age: 0, cost: { food: 150 }, building: 'townCenter' },
  doubleBitAxe: { name: 'Double-Bit Axe', age: 1, cost: { food: 200, wood: 100 }, building: 'townCenter' },
  wheelbarrow: { name: 'Wheelbarrow', age: 1, cost: { food: 175, wood: 125 }, building: 'townCenter' },
  forging: { name: 'Forging', age: 1, cost: { food: 150, gold: 100 }, building: 'barracks' },
  scaleMail: { name: 'Scale Mail Armor', age: 2, cost: { food: 200, gold: 150 }, building: 'barracks' },
  ballistics: { name: 'Ballistics', age: 2, cost: { wood: 200, gold: 150 }, building: 'archeryRange' },
};

export const RESEARCH_SECONDS = 18;
export const GARRISON_CAP = 10;
export const TOWN_CENTER_ARROW_DAMAGE = 5;
export const MAX_POP = 200;
export const START_RESOURCES: Record<Resource, number> = {
  food: 200,
  wood: 200,
  gold: 100,
  stone: 200,
};

export const TEAM_COLOR: Record<number, number> = {
  0: 0x2f7fe0, // player blue
  1: 0xd8453b, // AI red
  2: 0xa8a598, // neutral stone
};

export const VISIBILITY = { HIDDEN: 0, SHROUDED: 1, VISIBLE: 2 } as const;

export const QUALITY_SETTINGS = {
  low: { pixelRatio: 1, shadows: false, treeDensity: 1, maxUnits: 90 },
  medium: { pixelRatio: 1.25, shadows: false, treeDensity: 1, maxUnits: 120 },
  high: { pixelRatio: 1.5, shadows: true, treeDensity: 1, maxUnits: 160 },
} as const;
