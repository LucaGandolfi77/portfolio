import { ThirdPersonCamera } from '../src/player/camera';
import { CollisionWorld } from '../src/data/colliders';
import { PerspectiveCamera, Vector3 } from 'three';
import { railwayTime, trainStatus } from '../src/game/train';
import { applyDialogue, indicator } from '../src/game/errands';
import { findInteraction } from '../src/game/interactions';
import { INTERIOR_BY_ID } from '../src/data/interiors';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  activeQuest,
  acceptQuest,
  createInitialState,
  cloneState,
  sanitizeState
} from '../src/game/state';
import { objectiveTarget, festivalGoal } from '../src/game/objectives';
import { calendar, ghostAt, visit, schedule } from '../src/game/life';
import { alignment, storyStep } from '../src/game/stories';
import { BACKUP_KEY, LEGACY_SAVE_KEY, SAVE_KEY, loadGame, saveGame } from '../src/game/save';
import { DELIVERIES, NPCS, SPAWN, LETTERS, TILES, TRAIN_PLATFORM } from '../src/data/town';
import { PHOTO_SPOTS } from '../src/data/photo';
import { FESTIVAL_LANTERNS, FESTIVAL_MUSICIANS, FESTIVAL_STAGE } from '../src/data/festival';
import { welcomeGuest, finishProcession, lightLantern, startProcession } from '../src/game/festival';
import { raceCourse, createRaceState, flightHeight, RACE_CHECKPOINTS, startRace, stepRace } from '../src/game/race';

describe('Life in Fidenza', () => {
  it('uses the same selected errand for the HUD and marker', () => {
    const s = createInitialState();
    acceptQuest(s, 'bread');
    acceptQuest(s, 'letters');
    expect(activeQuest(s)).toBe('bread');
    expect(objectiveTarget(s, SPAWN, NPCS)).toEqual(DELIVERIES[0]);
    s.life.tracked = 'letters';
    expect(activeQuest(s)).toBe('letters');
    expect(objectiveTarget(s, SPAWN, NPCS)).toMatchObject({ x: LETTERS[0].x, z: LETTERS[0].z });
    s.quests.letters = 'objective';
    expect(objectiveTarget(s, SPAWN, NPCS)).toMatchObject({ id: 'elio' });
    s.quests.letters = 'done';
    expect(activeQuest(s)).toBe('bread');
  });
  it('points to the stage after three tasks even with the guest missing', () => {
    const s = createInitialState(),
      f = s.festival;
    f.phase = 'active';
    f.garland = true;
    f.lanterns = FESTIVAL_LANTERNS.map(x => x.id);
    f.musicians = FESTIVAL_MUSICIANS.map(x => x.id);
    expect(festivalGoal(f)).toBe('stage');
    expect(festivalGoal(f, 'guest')).toBe('guest');
    expect(objectiveTarget(s, SPAWN, NPCS)).toEqual({ x: FESTIVAL_STAGE.x, z: FESTIVAL_STAGE.z - 2.8 });
  });
  it('allows the last lantern after the finale without repeating it', () => {
    const f = createInitialState().festival;
    f.phase = 'active';
    f.garland = f.guest = true;
    f.musicians = FESTIVAL_MUSICIANS.map(x => x.id);
    expect(startProcession(f)).toBe(true);
    expect(finishProcession(f)).toBe(true);
    expect(lightLantern(f, FESTIVAL_LANTERNS[0].id)).toBe(true);
    expect(startProcession(f)).toBe(false);
    f.guest = false;
    expect(welcomeGuest(f)).toBe(true);
  });
  it('recovers the previous valid save and falls back to legacy saves', () => {
    const m = new Map<string, string>();
    const storage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
      removeItem: (k: string) => m.delete(k)
    };
    const s = createInitialState();
    s.elapsed = 60;
    saveGame(s, storage);
    s.elapsed = 120;
    saveGame(s, storage);
    m.set(SAVE_KEY, '{');
    expect(loadGame(storage)?.elapsed).toBe(60);
    m.set(SAVE_KEY, '{');
    m.set(BACKUP_KEY, '{');
    m.set(LEGACY_SAVE_KEY, JSON.stringify({ ...s, v: 3 }));
    expect(loadGame(storage)?.elapsed).toBe(120);
  });
  it('preserves independent lap paths and rejects malformed samples', () => {
    const s = createInitialState();
    s.life.races.bike = {
      time: 30,
      path: [
        [0, 1, 2, 3],
        [2, 3, 4, 5]
      ]
    };
    const copy = cloneState(s);
    copy.life.races.bike!.path[0][1] = 100;
    expect(ghostAt(s.life.races.bike!.path, 1)).toEqual({ x: 2, y: 3, z: 4 });
    s.life.races.bike!.path.push([NaN, 0, 0, 0]);
    expect(sanitizeState(s)?.life.races.bike?.path.length).toBe(2);
  });
  it('requires altitude on the airborne course', () => {
    const r = createRaceState();
    startRace(r, 'fly');
    const cp = RACE_CHECKPOINTS[0];
    expect(stepRace(r, 0.2, cp.x, cp.z, 0).event).toBe('none');
    expect(stepRace(r, 0.2, cp.x, cp.z, flightHeight(0)).event).toBe('checkpoint');
  });
  it('switches days and keeps the seven residents in distinct places', () => {
    expect(calendar(0).time).toBe('17:00');
    expect(calendar(420).day).toBe(1);
    expect(calendar(420).dusk).toBe(1);
    for (const hour of [6, 9, 13, 17, 21])
      expect(new Set(NPCS.map(n => schedule(n, hour))).size).toBe(7);
    const l = createInitialState().life;
    expect(visit(l, 'ada', 0)).toBe(true);
    expect(visit(l, 'ada', 0)).toBe(false);
    expect(visit(l, 'ada', 1)).toBe(true);
  });
  it('checks composition and unlocks the mosaic clues only at twelve', () => {
    const s = createInitialState();
    expect(alignment(PHOTO_SPOTS[0], 0)?.aligned).toBe(false);
    expect(alignment(PHOTO_SPOTS[0], 1.3)?.aligned).toBe(true);
    expect(storyStep(s, PHOTO_SPOTS[0], false)).toBeNull();
    s.tiles = TILES.map(t => t.id);
    expect(storyStep(s, PHOTO_SPOTS[0], false)).toBeTruthy();
    expect(s.life.mystery).toBe(1);
  });
  it('receives and helps the first passenger', () => {
    const s = createInitialState();
    storyStep(s, TRAIN_PLATFORM, true);
    expect(s.life.visitor).toBe(1);
    storyStep(s, PHOTO_SPOTS[1], false);
    expect(s.life.helped).toBe(1);
    expect(s.life.visitor).toBe(0);
  });
});

it('aligns the daily train with 18:42', () => {
  for (const day of [0, 1, 10]) {
    expect(trainStatus(railwayTime(day * 1440 + 101, 0)).phase).toBe('arriving');
    expect(trainStatus(railwayTime(day * 1440 + 102, 0)).phase).toBe('dwell');
  }
});
it('tracks the latest acceptance without resetting the bread clock', () => {
  const s = createInitialState();
  s.elapsed = 15;
  expect(indicator(s, 'ada')).toBe('quest');
  applyDialogue(s, 'accept-bread');
  s.elapsed = 42;
  expect(applyDialogue(s, 'accept-bread')).toBeNull();
  expect(s.life.breadAt).toBe(15);
  applyDialogue(s, 'accept-letters');
  expect(activeQuest(s)).toBe('letters');
  expect(indicator(s, 'ada')).toBe('none');
});
it('finishes every route in its own category', () => {
  for (const mode of ['walk', 'bike', 'car', 'fly'] as const) {
    const r = createRaceState();
    startRace(r, mode);
    const route = raceCourse(mode);
    for (const [index, cp] of route.entries()) {
      const result = stepRace(r, 10, cp.x, cp.z, mode === 'fly' ? flightHeight(index) : 0);
      expect(result.event).toBe(index === route.length - 1 ? 'finish' : 'checkpoint');
    }
    expect(r.active).toBe(false);
  }
});
it('can start a swim at the pool edge', () => {
  const pool = INTERIOR_BY_ID.get('piscina')!;
  expect(
    findInteraction(pool.spawn, createInitialState(), pool, false, [], { items: [], npcs: [] })?.activity
      ?.kind
  ).toBe('swim');
});
it('binds each menu id once', () => {
  const ids = [...readFileSync('index.html', 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
});

it('keeps indoor zoom and high camera pitch below the ceiling', () => {
  const view = new PerspectiveCamera();
  const collision = new CollisionWorld([]);
  const rig = new ThirdPersonCamera(view,collision);
  rig.setColliders(collision,3.8);
  rig.zoom(900);
  expect(rig.distance).toBeLessThanOrEqual(2.8);
  rig.reset(0,0.95);
  rig.snapTo(new Vector3(1,0,1));
  expect(view.position.y).toBeLessThan(3.8);
});
