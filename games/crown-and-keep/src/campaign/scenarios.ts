import type { PathingService } from '../sim/pathing';
import { World } from '../sim/World';
import type { Scenario } from './types';

/**
 * Original missions for the Azure Crown against the Iron Banner.
 * Every objective is derived from world state, so missions survive save/restore.
 */
export const TUTORIAL: Scenario = {
  id: 'tutorial',
  title: 'The Steward’s Lesson',
  tagline: 'A guided first hour in the keep, with no enemy to fear.',
  brief: [
    'Steward Maren walks you through the keep: villagers, houses, soldiers and the climb to the Feudal Age.',
    'The Iron Banner will not march while you learn. Follow the highlighted step in the mission card.',
  ],
  seed: 20261201,
  difficulty: 'easy',
  aiGrace: 1e9,
  tutorial: true,
  start: { resources: { food: 650, wood: 450, gold: 60, stone: 0 } },
  objectives: [
    {
      kind: 'selectKind',
      unit: 'villager',
      text: 'Select a villager',
      hint: 'Tap a villager. On a keyboard press Q to jump to an idle one.',
    },
    {
      kind: 'working',
      count: 3,
      text: 'Put 3 villagers to work',
      hint: 'With villagers selected, tap berries, a tree or a mine. Tap a foundation to build.',
    },
    {
      kind: 'gather',
      resource: 'wood',
      amount: 40,
      text: 'Gather 40 wood',
      hint: 'Send villagers to trees. They carry 10 at a time and walk back to the Town Center.',
    },
    {
      kind: 'units',
      unit: 'villager',
      count: 5,
      text: 'Grow to 5 villagers',
      hint: 'Tap the Town Center, then a villager card. Food pays for them and each needs house room.',
    },
    {
      kind: 'buildings',
      building: 'house',
      count: 1,
      text: 'Raise a house',
      hint: 'Select villagers → Build → House → tap open ground → Place. Houses add +5 population.',
    },
    {
      kind: 'buildings',
      building: 'barracks',
      count: 1,
      text: 'Raise a barracks',
      hint: 'Build → Military tab → Barracks. Soldiers are trained there.',
    },
    {
      kind: 'army',
      count: 3,
      text: 'Field 3 soldiers (your scout counts)',
      hint: 'Select the barracks and train militia or spearmen.',
    },
    {
      kind: 'groupAssigned',
      text: 'Save your soldiers as a control group',
      hint: 'Select the soldiers (E or the Army button), then hold a number chip for half a second, or press Shift+1.',
    },
    {
      kind: 'age',
      age: 2,
      text: 'Advance to the Feudal Age',
      hint: 'Needs 500 food and two other buildings. Select the Town Center and choose Advance.',
    },
  ],
};

export const CAMPAIGN: Scenario[] = [
  {
    id: 'timber-and-toll',
    title: 'Timber and Toll',
    tagline: 'Build a thriving village before the banners gather.',
    brief: [
      'The border farms are bare and the granaries thin. Grow the settlement into a proper village.',
      'The Iron Banner is slow to stir: you have time, but not forever.',
    ],
    seed: 91011,
    difficulty: 'easy',
    aiGrace: 600,
    start: { resources: { food: 300, wood: 300, gold: 100, stone: 100 } },
    objectives: [
      { kind: 'gather', resource: 'wood', amount: 500, text: 'Gather 500 wood' },
      { kind: 'gather', resource: 'food', amount: 400, text: 'Gather 400 food' },
      { kind: 'buildings', building: 'house', count: 3, text: 'Raise 3 houses' },
      { kind: 'population', count: 16, text: 'Reach a population of 16' },
      { kind: 'age', age: 2, text: 'Reach the Feudal Age', optional: true },
    ],
  },
  {
    id: 'border-watch',
    title: 'The Border Watch',
    tagline: 'Hold the keep while the first warbands crash against it.',
    brief: [
      'Scouts report torches on the eastern ridge. A small garrison has been left to you.',
      'Survive seven minutes. Fallen raiders are a bonus; losing every soldier and the keep ends it early.',
    ],
    seed: 77213,
    difficulty: 'normal',
    aiGrace: 100,
    start: {
      age: 2,
      resources: { food: 350, wood: 350, gold: 150, stone: 50 },
      buildings: ['house', 'house', 'barracks', 'archery'],
      units: [
        { kind: 'militia', count: 3 },
        { kind: 'spearman', count: 3 },
        { kind: 'archer', count: 3 },
      ],
    },
    objectives: [
      { kind: 'survive', seconds: 420, text: 'Survive until the relief arrives (7:00)' },
      { kind: 'kills', count: 10, text: 'Fell 10 raiders', optional: true },
    ],
  },
  {
    id: 'banner-raid',
    title: 'Banner Raid',
    tagline: 'Strike the Iron Banner’s keep before it can arm.',
    brief: [
      'Your host is mustered in the Feudal Age. The enemy is caught half-built and the hour is short.',
      'Break their Town Center within fifteen minutes. Their keep fires arrows: send reinforcements in waves rather than all at once.',
    ],
    seed: 40507,
    difficulty: 'easy',
    aiGrace: 1e9,
    timeLimit: 900,
    start: {
      age: 2,
      resources: { food: 500, wood: 450, gold: 250, stone: 100 },
      buildings: ['house', 'house', 'house', 'house', 'house', 'barracks', 'archery', 'stable'],
      units: [
        { kind: 'militia', count: 7 },
        { kind: 'spearman', count: 5 },
        { kind: 'archer', count: 6 },
        { kind: 'scout', count: 3 },
      ],
    },
    objectives: [
      { kind: 'destroyTownCenter', text: 'Destroy the Iron Banner Town Center' },
      { kind: 'kills', count: 12, text: 'Fell 12 enemy units', optional: true },
    ],
  },
  {
    id: 'iron-banner',
    title: 'The Iron Banner',
    tagline: 'A full skirmish against the Marshal. One keep will stand.',
    brief: [
      'The Marshal of the Iron Banner has taken the field with a full treasury.',
      'Rise through the Ages and end the war. There is no relief column this time.',
    ],
    seed: 63125,
    difficulty: 'hard',
    aiGrace: 240,
    start: { resources: { food: 350, wood: 350, gold: 100, stone: 100 } },
    objectives: [
      { kind: 'age', age: 3, text: 'Reach the Castle Age', optional: true },
      { kind: 'destroyTownCenter', text: 'Destroy the Iron Banner Town Center' },
    ],
  },
];

export const ALL_SCENARIOS: Scenario[] = [TUTORIAL, ...CAMPAIGN];

export function findScenario(id: string | null | undefined): Scenario | null {
  return ALL_SCENARIOS.find((s) => s.id === id) ?? null;
}

export function nextMission(id: string): Scenario | null {
  const index = CAMPAIGN.findIndex((s) => s.id === id);
  return index >= 0 ? (CAMPAIGN[index + 1] ?? null) : null;
}

/** Build a ready-to-play world for a mission, including its starting conditions. */
export function createScenarioWorld(scenario: Scenario, pathing: PathingService): World {
  const world = new World(scenario.seed, pathing, {
    difficulty: scenario.difficulty,
    aiGrace: scenario.aiGrace,
    scenarioId: scenario.id,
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
  const tc = world.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
  // Units first, on the open ground in front of the keep; buildings then go behind it.
  let slot = 0;
  for (const group of start.units ?? []) {
    for (let i = 0; i < group.count; i++, slot++) {
      world.placeStartingUnit(0, group.kind, tc.x + 5 + (slot % 5) * 1.0, tc.z - 3 + Math.floor(slot / 5) * 1.0);
    }
  }
  for (const kind of start.buildings ?? []) world.placeStartingBuilding(0, kind);
  const enemyTc = world.buildings.find((b) => b.owner === 1 && b.kind === 'towncenter')!;
  for (const group of start.enemyUnits ?? []) {
    for (let i = 0; i < group.count; i++) world.placeStartingUnit(1, group.kind, enemyTc.x - 3 - (i % 4) * 0.9, enemyTc.z + 2.5 + Math.floor(i / 4) * 0.9);
  }
  for (const tech of start.techs ?? []) world.getBank(0).techs.add(tech);
  return world;
}
