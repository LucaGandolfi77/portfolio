import type {
  Age,
  BuildingDef,
  BuildingKind,
  ResourceType,
  TechDef,
  TechId,
  UnitDef,
  UnitKind,
} from './types';

export const GAME_NAME = 'Crown & Keep';
export const GRID_SIZE = 64;
export const TILE_SIZE = 2;
export const WORLD_SIZE = GRID_SIZE * TILE_SIZE;
export const PLAYER_START = { x: 10, z: 32 };
export const AI_START = { x: GRID_SIZE - 10, z: 32 };
export const START_RESOURCES: Record<ResourceType, number> = {
  food: 250,
  wood: 250,
  gold: 100,
  stone: 100,
};
export const TICK_RATE = 20;
export const TICK_DT = 1 / TICK_RATE;
export const FOG_RATE = 0.2;
export const SAVE_VERSION = 1;
export const SAVE_KEY = 'crown-and-keep/save/v1';
export const SETTINGS_KEY = 'crown-and-keep/settings/v1';
export const MAX_QUEUE = 5;
export const CARRY_CAPACITY = 10;
export const AGE_RESEARCH_TIME: Record<Age, number> = { 1: 0, 2: 42, 3: 58 };
export const VILLAGER_BUILD_RATE = 0.052;
export const VILLAGER_REPAIR_RATE = 0.028;
export const POP_CAP_HARD = 100;

export const UNIT_DEFS: Record<UnitKind, UnitDef> = {
  villager: {
    kind: 'villager',
    name: 'Villager',
    role: 'Economy',
    hp: 25,
    attack: 3,
    armor: 0,
    range: 0.75,
    speed: 2.5,
    los: 6,
    radius: 0.34,
    pop: 1,
    cost: { food: 50 },
    trainTime: 13,
    projectile: false,
    bonuses: { building: 0.6 },
    ageUnlock: 1,
    description: 'Gathers resources, raises buildings and repairs. Weak in a fight, but the backbone of every realm.',
  },
  militia: {
    kind: 'militia',
    name: 'Militia',
    role: 'Infantry',
    hp: 55,
    attack: 8,
    armor: 1,
    range: 0.85,
    speed: 2.7,
    los: 7,
    radius: 0.38,
    pop: 1,
    cost: { food: 60, gold: 20 },
    trainTime: 16,
    projectile: false,
    bonuses: { spearman: 1.25, building: 1.5, villager: 1.15 },
    ageUnlock: 1,
    description: 'Balanced heavy infantry. Breaks spears and punishes buildings.',
  },
  spearman: {
    kind: 'spearman',
    name: 'Spearman',
    role: 'Anti-Cavalry',
    hp: 45,
    attack: 7,
    armor: 0,
    range: 1.15,
    speed: 2.5,
    los: 7,
    radius: 0.37,
    pop: 1,
    cost: { food: 45, wood: 25 },
    trainTime: 14,
    projectile: false,
    bonuses: { scout: 2.6, building: 0.7 },
    ageUnlock: 1,
    description: 'A wall of braced points. Devastating against cavalry, fragile against archers.',
  },
  archer: {
    kind: 'archer',
    name: 'Archer',
    role: 'Ranged',
    hp: 32,
    attack: 6,
    armor: 0,
    range: 6,
    speed: 2.45,
    los: 9,
    radius: 0.35,
    pop: 1,
    cost: { wood: 50, gold: 30 },
    trainTime: 18,
    projectile: true,
    bonuses: { militia: 1.45, spearman: 1.45, villager: 1.2, scout: 0.6, building: 0.35 },
    ageUnlock: 2,
    description: 'Long-range support. Rains arrows on infantry but melts to fast cavalry.',
  },
  scout: {
    kind: 'scout',
    name: 'Scout',
    role: 'Cavalry',
    hp: 78,
    attack: 10,
    armor: 1,
    range: 0.95,
    speed: 4.25,
    los: 9,
    radius: 0.48,
    pop: 1,
    cost: { food: 80 },
    trainTime: 20,
    projectile: false,
    bonuses: { archer: 1.75, villager: 1.5, spearman: 0.85, building: 0.8 },
    ageUnlock: 2,
    description: 'Fast raider and scout. Hunts archers and villagers; avoids braced spears.',
  },
};

export const BUILDING_DEFS: Record<BuildingKind, BuildingDef> = {
  towncenter: {
    kind: 'towncenter',
    name: 'Town Center',
    size: 4,
    hp: 2400,
    armor: 3,
    cost: { wood: 275, stone: 100 },
    buildTime: 80,
    popProvided: 10,
    ageUnlock: 1,
    blocksPath: true,
    dropoff: 'all',
    description:
      'Heart of your settlement. Trains villagers, accepts all resources, researches the Ages and shoots arrows when garrisoned.',
    trains: ['villager'],
    researches: ['loom', 'wheelbarrow'],
    canAdvanceAge: true,
  },
  house: {
    kind: 'house',
    name: 'House',
    size: 2,
    hp: 550,
    armor: 2,
    cost: { wood: 25 },
    buildTime: 11,
    popProvided: 5,
    ageUnlock: 1,
    blocksPath: true,
    dropoff: null,
    description: 'Adds +5 population space. Build early and often.',
    trains: [],
    researches: [],
    canAdvanceAge: false,
  },
  barracks: {
    kind: 'barracks',
    name: 'Barracks',
    size: 3,
    hp: 1200,
    armor: 3,
    cost: { wood: 150 },
    buildTime: 20,
    popProvided: 0,
    ageUnlock: 1,
    blocksPath: true,
    dropoff: null,
    description: 'Trains infantry. Unlocks Forging and Chain Hauberk in the Banner Age.',
    trains: ['militia', 'spearman'],
    researches: ['forging', 'scalemail'],
    canAdvanceAge: false,
  },
  archery: {
    kind: 'archery',
    name: 'Archery Range',
    size: 3,
    hp: 1200,
    armor: 3,
    cost: { wood: 175 },
    buildTime: 20,
    popProvided: 0,
    ageUnlock: 2,
    blocksPath: true,
    dropoff: null,
    description: 'Trains archers and researches Feathered Shafts. Requires the Banner Age.',
    trains: ['archer'],
    researches: ['fletching'],
    canAdvanceAge: false,
  },
  stable: {
    kind: 'stable',
    name: 'Stable',
    size: 3,
    hp: 1200,
    armor: 3,
    cost: { wood: 175, stone: 25 },
    buildTime: 22,
    popProvided: 0,
    ageUnlock: 2,
    blocksPath: true,
    dropoff: null,
    description: 'Raises fast cavalry. Requires the Banner Age.',
    trains: ['scout'],
    researches: [],
    canAdvanceAge: false,
  },
  lumbercamp: {
    kind: 'lumbercamp',
    name: 'Lumber Camp',
    size: 2,
    hp: 600,
    armor: 2,
    cost: { wood: 100 },
    buildTime: 15,
    popProvided: 0,
    ageUnlock: 1,
    blocksPath: true,
    dropoff: ['wood'],
    description: 'Wood drop-off point. Research Broad Axe here for faster felling.',
    trains: [],
    researches: ['doublebit'],
    canAdvanceAge: false,
  },
  miningcamp: {
    kind: 'miningcamp',
    name: 'Mining Camp',
    size: 2,
    hp: 600,
    armor: 2,
    cost: { wood: 75 },
    buildTime: 15,
    popProvided: 0,
    ageUnlock: 1,
    blocksPath: true,
    dropoff: ['gold', 'stone'],
    description: 'Gold and stone drop-off point. Place it beside a deposit.',
    trains: [],
    researches: [],
    canAdvanceAge: false,
  },
  farm: {
    kind: 'farm',
    name: 'Farm',
    size: 2,
    hp: 300,
    armor: 1,
    cost: { wood: 60 },
    buildTime: 9,
    popProvided: 0,
    ageUnlock: 1,
    blocksPath: false,
    dropoff: null,
    description: 'A renewable source of 300 food. Villagers walk onto the field to harvest it.',
    trains: [],
    researches: [],
    canAdvanceAge: false,
  },
};

export const TECH_DEFS: Record<TechId, TechDef> = {
  loom: {
    id: 'loom',
    name: "Weaver's Loom",
    description: '+15 villager hit points.',
    cost: { food: 50 },
    researchTime: 20,
    age: 1,
    building: ['towncenter'],
  },
  wheelbarrow: {
    id: 'wheelbarrow',
    name: 'Hand Cart',
    description: 'Villagers move 12% faster and gather 12% faster.',
    cost: { food: 100, wood: 50 },
    researchTime: 25,
    age: 2,
    building: ['towncenter'],
  },
  doublebit: {
    id: 'doublebit',
    name: 'Broad Axe',
    description: 'Villagers gather wood 25% faster.',
    cost: { food: 100, wood: 50 },
    researchTime: 22,
    age: 2,
    building: ['lumbercamp'],
  },
  forging: {
    id: 'forging',
    name: 'Forging',
    description: 'Infantry and cavalry gain +1 melee attack.',
    cost: { food: 150 },
    researchTime: 28,
    age: 2,
    building: ['barracks'],
  },
  scalemail: {
    id: 'scalemail',
    name: 'Chain Hauberk',
    description: 'Infantry and cavalry gain +1 armor.',
    cost: { food: 100, gold: 100 },
    researchTime: 28,
    age: 2,
    building: ['barracks'],
  },
  fletching: {
    id: 'fletching',
    name: 'Feathered Shafts',
    description: 'Archers gain +1 attack and +0.5 range.',
    cost: { food: 100, gold: 50 },
    researchTime: 25,
    age: 2,
    building: ['archery'],
  },
};

export const BUILDING_AGE: Record<BuildingKind, Age> = Object.fromEntries(
  Object.values(BUILDING_DEFS).map((def) => [def.kind, def.ageUnlock]),
) as Record<BuildingKind, Age>;

export const AGES_UI = [
  { age: 1 as Age, name: 'Hamlet Age', subtitle: 'A foothold in the wilds' },
  { age: 2 as Age, name: 'Banner Age', subtitle: 'Archers, markets and ambition' },
  { age: 3 as Age, name: 'Keep Age', subtitle: 'Knights and stone keeps' },
];

export const AGE_COST: Record<Age, { food: number; gold: number; buildings: number }> = {
  1: { food: 0, gold: 0, buildings: 0 },
  2: { food: 500, gold: 0, buildings: 2 },
  3: { food: 800, gold: 200, buildings: 2 },
};

export const PLAYER_NAMES: [string, string] = ['You', 'Iron Banner'];
export const PLAYER_TEAM_NAMES: [string, string] = ['Azure Crown', 'Iron Banner'];
export const PLAYER_COLORS_HEX: [number, number] = [0x4f9cf5, 0xe35d4f];
export const PLAYER_TINTS_HEX: [number, number] = [0x1d4d8c, 0x7d2a22];
export const NEUTRAL_TEAM = 0xb9b3a5;

export const FOG_RADIUS: Record<UnitKind, number> = {
  villager: 6,
  militia: 6.5,
  spearman: 6.5,
  archer: 8,
  scout: 9,
};

export const UNIT_RENDER_HEIGHT: Record<UnitKind, number> = {
  villager: 1.3,
  militia: 1.45,
  spearman: 1.55,
  archer: 1.45,
  scout: 1.7,
};

export const BUILDING_RENDER_HEIGHT: Record<BuildingKind, number> = {
  towncenter: 10,
  house: 5.3,
  barracks: 6.4,
  archery: 6,
  stable: 6.2,
  lumbercamp: 4.4,
  miningcamp: 4.2,
  farm: 0.6,
};

export const AGE_UP_TRIGGER_TEXT: Record<Age, string> = {
  1: '',
  2: 'The Banner Age beckons. Build 2 structures and gather 500 food at the Town Center.',
  3: 'To reach the Keep Age: Barracks + Archery Range, 800 food and 200 gold.',
};
