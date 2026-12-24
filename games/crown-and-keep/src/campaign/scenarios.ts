import type { PathingService } from '../sim/pathing';
import { World } from '../sim/World';
import { RECIPE } from './recipe';
import type { Scenario } from './types';

/** The lesson and the eight missions of the Azure Crown against the Iron Banner. */
export const TUTORIAL: Scenario = {
  id: 'tutorial',
  seed: 20261201,
  map: 'classic',
  difficulty: 'easy',
  aiGrace: 1e9,
  tutorial: true,
  par: 1e9,
  start: { resources: { food: 650, wood: 450, gold: 60, stone: 0 } },
  objectives: [
    { kind: 'selectKind', unit: 'villager', hint: 'hint.selectKind' },
    { kind: 'working', count: 3, hint: 'hint.working' },
    { kind: 'gather', resource: 'wood', amount: 40, hint: 'hint.gather' },
    { kind: 'units', unit: 'villager', count: 5, hint: 'hint.units' },
    { kind: 'buildings', building: 'house', count: 1, hint: 'hint.house' },
    { kind: 'buildings', building: 'barracks', count: 1, hint: 'hint.barracks' },
    { kind: 'army', count: 3, hint: 'hint.army' },
    { kind: 'groupAssigned', hint: 'hint.group' },
    { kind: 'age', age: 2, hint: 'hint.age' },
  ],
};

export const CAMPAIGN: Scenario[] = [
  {
    id: 'timber-and-toll',
    seed: 91011,
    map: 'meadow',
    difficulty: 'easy',
    aiGrace: 600,
    par: 480,
    start: { resources: { food: 300, wood: 300, gold: 100, stone: 100 } },
    objectives: [
      { kind: 'gather', resource: 'wood', amount: 500 },
      { kind: 'gather', resource: 'food', amount: 400 },
      { kind: 'buildings', building: 'house', count: 3 },
      { kind: 'population', count: 16 },
      { kind: 'age', age: 2, optional: true },
    ],
  },
  {
    id: 'border-watch',
    seed: 77213,
    map: 'classic',
    difficulty: 'normal',
    aiGrace: 160,
    keepVillagers: 2,
    par: 430,
    start: {
      age: 2,
      resources: { food: 350, wood: 350, gold: 150, stone: 50 },
      buildings: ['house', 'house', 'barracks', 'archery'],
      units: [
        { kind: 'militia', count: 3 },
        { kind: 'spearman', count: 3 },
        { kind: 'archer', count: 3 },
      ],
      enemyAge: 2,
      enemyBuildings: ['house', 'house', 'barracks'],
      enemyUnits: [{ kind: 'militia', count: 3 }, { kind: 'spearman', count: 2 }],
    },
    objectives: [
      { kind: 'survive', seconds: 420 },
      { kind: 'kills', count: 15, optional: true },
    ],
  },
  {
    id: 'quarry-road',
    seed: 3305,
    map: 'highland',
    difficulty: 'normal',
    aiGrace: 210,
    par: 660,
    start: { resources: { food: 350, wood: 350, gold: 100, stone: 0 }, buildings: ['house'], units: [{ kind: 'villager', count: 2 }] },
    objectives: [
      { kind: 'buildings', building: 'miningcamp', count: 1 },
      { kind: 'gather', resource: 'stone', amount: 700 },
      { kind: 'buildings', building: 'tower', count: 3 },
      { kind: 'kills', count: 6, optional: true },
    ],
  },
  {
    id: 'reed-ford',
    seed: 5150,
    map: 'river',
    difficulty: 'normal',
    aiGrace: 240,
    par: 840,
    start: {
      resources: { food: 450, wood: 400, gold: 150, stone: 50 },
      buildings: ['house', 'barracks'],
      units: [{ kind: 'spearman', count: 4 }, { kind: 'villager', count: 2 }],
      enemyAge: 2,
      enemyBuildings: ['stable'],
      enemyUnits: [{ kind: 'scout', count: 3 }],
    },
    objectives: [
      { kind: 'age', age: 2 },
      { kind: 'units', unit: 'spearman', count: 8 },
      { kind: 'kills', count: 15 },
      { kind: 'research', tech: 'bracing', optional: true },
    ],
  },
  {
    id: 'banner-raid',
    seed: 40507,
    map: 'meadow',
    difficulty: 'easy',
    aiGrace: 1e9,
    timeLimit: 1080,
    par: 540,
    start: {
      age: 2,
      resources: { food: 500, wood: 450, gold: 250, stone: 100 },
      buildings: ['house', 'house', 'house', 'house', 'house', 'barracks', 'archery', 'stable'],
      units: [
        { kind: 'militia', count: 7 },
        { kind: 'spearman', count: 5 },
        { kind: 'archer', count: 6 },
        { kind: 'scout', count: 3 },
        { kind: 'ram', count: 1 },
      ],
      enemyAge: 2,
      enemyBuildings: ['house', 'house', 'barracks', 'archery', 'tower'],
      enemyUnits: [{ kind: 'spearman', count: 5 }, { kind: 'archer', count: 4 }, { kind: 'militia', count: 3 }],
    },
    objectives: [{ kind: 'destroyTownCenter' }, { kind: 'kills', count: 12, optional: true }],
  },
  {
    id: 'queens-ransom',
    seed: 8128,
    map: 'lakes',
    difficulty: 'normal',
    aiGrace: 420,
    timeLimit: 1200,
    par: 840,
    keepVillagers: 3,
    start: { age: 2, resources: { food: 350, wood: 400, gold: 50, stone: 100 }, buildings: ['house', 'house', 'barracks'], units: [{ kind: 'villager', count: 5 }, { kind: 'militia', count: 3 }] },
    objectives: [
      { kind: 'buildings', building: 'market', count: 1 },
      { kind: 'bank', resource: 'gold', amount: 1700 },
      { kind: 'buildings', building: 'tower', count: 2, optional: true },
    ],
  },
  {
    id: 'ash-wood',
    seed: 1717,
    map: 'forest',
    difficulty: 'normal',
    aiGrace: 360,
    par: 900,
    start: {
      age: 2,
      resources: { food: 500, wood: 450, gold: 250, stone: 150 },
      buildings: ['house', 'house', 'house', 'barracks', 'archery', 'workshop'],
      units: [{ kind: 'militia', count: 5 }, { kind: 'archer', count: 5 }, { kind: 'villager', count: 3 }],
      enemyAge: 2,
      enemyBuildings: ['workshop', 'tower', 'tower', 'barracks'],
      enemyUnits: [{ kind: 'spearman', count: 4 }, { kind: 'archer', count: 3 }],
    },
    objectives: [
      { kind: 'raze', building: 'workshop', count: 1 },
      { kind: 'raze', building: 'tower', count: 2, optional: true },
    ],
  },
  {
    id: 'iron-banner',
    seed: 63125,
    map: 'highland',
    difficulty: 'hard',
    aiGrace: 270,
    par: 1500,
    start: { resources: { food: 450, wood: 450, gold: 200, stone: 150 }, buildings: ['house', 'house'], units: [{ kind: 'villager', count: 4 }, { kind: 'militia', count: 3 }, { kind: 'spearman', count: 3 }] },
    objectives: [{ kind: 'destroyTownCenter' }, { kind: 'age', age: 3, optional: true }],
  },
];

/** The two stories: the Azure Crown's own, and the one that travels from people to people. */
export const TALES = ['crown', 'recipe'] as const;
export type Tale = (typeof TALES)[number];
export const MISSIONS: Record<Tale, readonly Scenario[]> = { crown: CAMPAIGN, recipe: RECIPE };

export const ALL_SCENARIOS: Scenario[] = [TUTORIAL, ...CAMPAIGN, ...RECIPE];

/** The story a mission belongs to; none for the lesson. */
export function taleOf(id: string | null | undefined): Tale | null {
  return TALES.find((tale) => MISSIONS[tale].some((s) => s.id === id)) ?? null;
}

export function findScenario(id: string | null | undefined): Scenario | null {
  return ALL_SCENARIOS.find((s) => s.id === id) ?? null;
}

export function nextMission(id: string): Scenario | null {
  const tale = taleOf(id);
  return tale && (MISSIONS[tale][MISSIONS[tale].findIndex((s) => s.id === id) + 1] ?? null);
}

/** Build a ready-to-play world for a mission, including its starting conditions. */
export function createScenarioWorld(scenario: Scenario, pathing: PathingService): World {
  const world = new World(scenario.seed, pathing, {
    difficulty: scenario.difficulty,
    aiGrace: scenario.aiGrace,
    scenarioId: scenario.id,
    powers: !scenario.tutorial,
    mapType: scenario.map,
    ...(scenario.civs ? { civs: scenario.civs } : {}),
  });
  const { start } = scenario;
  if (start.age) world.setStartingAge(0, start.age);
  for (const [resource, amount] of Object.entries(start.resources ?? {})) {
    const bank = world.getBank(0);
    bank[resource as keyof typeof bank & 'food'] = amount as number;
  }
  for (const [resource, amount] of Object.entries(start.enemyResources ?? {})) {
    const bank = world.getBank(1);
    bank[resource as keyof typeof bank & 'food'] = amount as number;
  }
  if (start.enemyAge) world.setStartingAge(1, start.enemyAge);
  const tc = world.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
  // Units first, on the open ground in front of the keep; buildings then go behind it.
  let slot = 0;
  for (const group of start.units ?? []) {
    for (let i = 0; i < group.count; i++, slot++) {
      world.placeStartingUnit(0, group.kind, tc.x + 5 + (slot % 5) * 1.0, tc.z - 3 + Math.floor(slot / 5) * 1.0);
    }
  }
  for (const kind of start.buildings ?? []) world.placeStartingBuilding(0, kind);
  for (const kind of start.enemyBuildings ?? []) world.placeStartingBuilding(1, kind);
  const enemyTc = world.buildings.find((b) => b.owner === 1 && b.kind === 'towncenter')!;
  for (const group of start.enemyUnits ?? []) {
    for (let i = 0; i < group.count; i++) world.placeStartingUnit(1, group.kind, enemyTc.x - 3 - (i % 4) * 0.9, enemyTc.z + 2.5 + Math.floor(i / 4) * 0.9);
  }
  for (const tech of start.techs ?? []) world.getBank(0).techs.add(tech);
  // Everybody idles where they were put, soldiers around that spot.
  return world;
}
