import { describe, it, expect } from 'vitest';
import { GameEngine } from '../src/core/GameEngine';
import { GameLoop } from '../src/core/GameLoop';
import { createInitialState, cloneState, sanitizeState } from '../src/game/state';
import { bundled, parsePack, emptyPack, additions, combine } from '../src/content/catalog';
import { nearestEntity, catalog, trackedStory } from '../src/gameplay/QuestSystem';
import { readDraft, blockedRoute } from '../src/tools/SceneEditor';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { stepPlayer } from '../src/entities/Player';
import { pose } from '../src/entities/Actor';
const station = { x: 230, z: -150 };
const story = 'ultimo-treno';
const quest = bundled.quests.find((q) => q.id === story)!;
const fixture = parsePack({
  version: 1,
  quests: [quest],
  entities: bundled.entities.filter(e => ['capostazione', 'vecchio-biglietto', 'binario-2'].includes(e.id))
});
describe('independent simulation', () => {
  it('loads content from JSON on walkable ground', () => {
    expect(quest.title).toContain('treno');
    const world = new CollisionWorld(buildCityColliders());
    for (const p of [
      station,
      ...bundled.entities.filter((e) =>
        ['capostazione', 'vecchio-biglietto', 'binario-2'].includes(e.id)
      )
    ]) {
      expect(world.isFree(p.x, p.z, 0.35), JSON.stringify(p)).toBe(true);
    }
  });
  it('advances only on foot at the right minute, location and weather, then resumes after save', () => {
    const s = createInitialState(),
      e = new GameEngine();
    const events: string[] = [];
    e.preview(s, fixture);
    e.events.on('quest', (v) => events.push(v.phase));
    s.elapsed = 102;
    e.day(s, station, true);
    s.life.offset = 3 * 1440;
    e.day(s, { x: 0, z: 0 }, true);
    e.day(s, station, false);
    s.elapsed--;
    e.day(s, station, true);
    expect(events).toEqual([]);
    e.advance(s, 1, 'walk');
    e.day(s, station, true);
    e.day(s, station, true);
    const npc = nearestEntity(s, { x: 218, z: -144 })!;
    e.interact(s, npc);
    expect(trackedStory(s)?.objective.type).toBe('find');
    const item = nearestEntity(s, { x: 224, z: -142 })!;
    e.interact(s, item);
    expect(nearestEntity(s, item)).toBeUndefined();
    const resumed = sanitizeState(JSON.parse(JSON.stringify(s)))!;
    e.preview(resumed, fixture);
    expect(trackedStory(resumed)?.objective.type).toBe('talk');
    e.interact(resumed, npc);
    e.quests.photograph(resumed, station, () => false);
    e.quests.photograph(resumed, { x: 0, z: 0 }, () => true);
    expect(resumed.life.adventure.completed).toEqual([]);
    for (let i = 0; i < 2; i++) e.quests.photograph(resumed, station, () => true);
    expect(events).toEqual(['start', 'step', 'step', 'complete']);
    expect(resumed.life.adventure.items).toEqual(['vecchio-biglietto', 'orologio-da-tasca']);
    expect(resumed.life.adventure.unlocked).toEqual(['memoria-stazione']);
    expect(resumed.life.tracked).toBeNull();
  });
  it('isolates preview and accepts standalone missions', () => {
    const s = createInitialState(),
      e = new GameEngine(),
      p = cloneState(s);
    const draft = readDraft(
      JSON.stringify({ ...quest, id: 'extra', start: { location: 'stazione' } }),
      fixture
    );
    e.preview(p, draft);
    e.day(p, station, true);
    expect(catalog(s)).toBe(bundled);
    expect(s.life.adventure.steps).toEqual({});
    expect(p.life.adventure.steps.extra).toBe(0);
    expect(readDraft(JSON.stringify(draft), emptyPack())).toEqual(draft);
    expect(combine([fixture, additions(fixture, draft)])).toEqual(draft);
  });
  it('rejects broken references, invalid times, duplicate ids and invalid collisions', () => {
    for (const part of [
      { quests: [quest, quest] },
      { entities: [] },
      { quests: [{ ...quest, start: { ...quest.start, time: '30:90' } }] },
      { collisions: [{ ...station, id: 'wall', radius: -1 }] }
    ]) {
      expect(() => parsePack({ ...fixture, ...part })).toThrow();
    }
  });
  it('keeps actors and the game clock deterministic during frame drops and pauses', () => {
    const loop = new GameLoop(),
      s = createInitialState(),
      engine = new GameEngine();
    expect(loop.sample(100, true)).toBe(0);
    expect(loop.sample(110, true)).toBeNull();
    expect(loop.sample(5000, true)).toBe(0.05);
    loop.reset();
    expect(loop.sample(6100, false)).toBe(0);
    engine.advance(s, 55, 'pause');
    expect(s.elapsed).toBe(0);
    const npc = {
      ...station,
      id: 'npc',
      kind: 'npc' as const,
      name: 'Ada',
      route: [{ x: 240, z: -150 }]
    };
    expect(pose(npc, 1).x).toBeGreaterThan(station.x);
    expect(pose(npc, 1)).toEqual(pose(npc, 1));
  });
});

it('checks route segments and the station pack against obstacles', () => {
  const pack = emptyPack();
  pack.entities.push({ ...station, id: 'ada2', name: 'Ada', kind: 'npc', route: [{ x: 240, z: -150 }] });
  pack.collisions.push({ id: 'arco', x: 235, z: -150, radius: 0.4 });
  expect(blockedRoute(pack, () => true)).toBe('ada2');
});
it('moves a player without a canvas and respects the custom obstacles', () => {
  const e = new GameEngine(),
    s = createInitialState(),
    pack = emptyPack();
  pack.collisions.push({ id: 'muro', x: 232, z: -150, radius: 0.5 });
  e.preview(s, pack);
  const world = new CollisionWorld([]);
  world.setDynamic(e.collisions(s));
  const body = {
    position: { ...station, y: 0 },
    velocity: { x: 0, z: 0 },
    speed: 0,
    verticalVelocity: 0,
    radius: 0.34,
    grounded: true,
    facing: 0
  };
  for (let i = 0; i < 60; i++) stepPlayer(body, 1 / 60, { x: 1, z: 0 }, false, 0, world);
  expect(body.position.x).toBeGreaterThan(231);
  expect(body.position.x).toBeLessThan(231.17);
});
it('emits periodic saves and supports unsubscribing', () => {
  const e = new GameEngine(),
    s = createInitialState();
  let saves = 0;
  const off = e.events.on('save', () => saves++);
  e.advance(s, 17, 'walk');
  e.advance(s, 18, 'pause');
  expect(saves).toBe(0);
  e.advance(s, 1, 'ride');
  off();
  e.advance(s, 18, 'walk');
  expect(saves).toBe(1);
});
