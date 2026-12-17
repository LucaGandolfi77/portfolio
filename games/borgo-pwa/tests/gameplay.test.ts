import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { BAR_TASTING_IDS, INTERIOR_ACTIVITIES, INTERIOR_BY_ID } from '../src/data/interiors';
import {
  cancelRace,
  createRaceState,
  currentCheckpoint,
  formatLapTime,
  RACE_CHECKPOINTS,
  RACE_START,
  startRace,
  stepRace
} from '../src/game/race';
import {
  createInitialState,
  hospitality,
  recordActivity,
  recordBestLap,
  recordTasting,
  sanitizeState
} from '../src/game/state';
import { MODEL_FILES } from '../src/world/models';

const root = new URL('..', import.meta.url).pathname;
const city = new CollisionWorld(buildCityColliders());

describe('interior activities and bar tastings', () => {
  it('places every interior activity inside its room with bilingual text', () => {
    expect(INTERIOR_ACTIVITIES.length).toBe(63);
    expect(BAR_TASTING_IDS.length).toBe(16);
    expect(new Set(INTERIOR_ACTIVITIES.map((a) => a.id)).size).toBe(INTERIOR_ACTIVITIES.length);

    for (const act of INTERIOR_ACTIVITIES) {
      const room = INTERIOR_BY_ID.get(act.interiorId)?.room;
      expect(room, act.id).toBeDefined();
      const margin = 0.55;
      expect(act.x, `${act.id} x`).toBeGreaterThanOrEqual(room!.x - room!.w / 2 + margin);
      expect(act.x, `${act.id} x`).toBeLessThanOrEqual(room!.x + room!.w / 2 - margin);
      expect(act.z, `${act.id} z`).toBeGreaterThanOrEqual(room!.z - room!.d / 2 + margin);
      expect(act.z, `${act.id} z`).toBeLessThanOrEqual(room!.z + room!.d / 2 - margin);
      expect(act.prompt.it.trim().length, `${act.id} prompt.it`).toBeGreaterThan(0);
      expect(act.prompt.en.trim().length, `${act.id} prompt.en`).toBeGreaterThan(0);
      expect(act.feedback.it.trim().length, `${act.id} feedback.it`).toBeGreaterThan(0);
      expect(act.feedback.en.trim().length, `${act.id} feedback.en`).toBeGreaterThan(0);
    }
  });

  it('tracks tastings, monument activities, best lap and preserves them on save sanitize', () => {
    const state = createInitialState();
    expect(hospitality(state)).toBe(0);
    expect(recordTasting(state, 'tasting-caffenuovo')).toBe(true);
    expect(recordTasting(state, 'tasting-caffenuovo')).toBe(false);
    expect(recordTasting(state, 'unknown-drink')).toBe(false);
    expect(hospitality(state)).toBe(1);

    expect(recordActivity(state, 'duomo-organ')).toBe(true);
    expect(recordActivity(state, 'duomo-organ')).toBe(false);
    expect(recordActivity(state, 'tasting-caffenuovo')).toBe(false);

    expect(recordBestLap(state, 54.34)).toBe(true);
    expect(state.bestLapSec).toBe(54.3);
    expect(recordBestLap(state, 60.0)).toBe(false);
    expect(recordBestLap(state, 49.18)).toBe(true);
    expect(state.bestLapSec).toBe(49.2);

    const restored = sanitizeState(JSON.parse(JSON.stringify(state)));
    expect(restored).not.toBeNull();
    expect(restored!.tastings).toEqual(['tasting-caffenuovo']);
    expect(restored!.activities).toEqual(['duomo-organ']);
    expect(restored!.bestLapSec).toBe(49.2);
  });
});

describe('Giro del Centro circuit race', () => {
  it('places the start post and every checkpoint on free historic centre ground', () => {
    expect(city.isFree(RACE_START.x, RACE_START.z, 0.34)).toBe(true);
    expect(RACE_CHECKPOINTS).toHaveLength(6);
    for (const cp of RACE_CHECKPOINTS) {
      expect(city.isFree(cp.x, cp.z, 0.34), cp.id).toBe(true);
    }
  });

  it('advances through every checkpoint and finishes with formatted lap time', () => {
    const race = createRaceState();
    expect(currentCheckpoint(race)).toBeNull();
    startRace(race);
    expect(race.active).toBe(true);

    for (let i = 0; i < RACE_CHECKPOINTS.length; i++) {
      const cp = RACE_CHECKPOINTS[i];
      expect(currentCheckpoint(race)?.id).toBe(cp.id);
      const res = stepRace(race, 12.5, cp.x, cp.z);
      if (i < RACE_CHECKPOINTS.length - 1) {
        expect(res.event).toBe('checkpoint');
      } else {
        expect(res.event).toBe('finish');
        if (res.event === 'finish') {
          expect(res.elapsed).toBeCloseTo(75.0, 5);
          expect(formatLapTime(res.elapsed)).toBe('1:15.0');
        }
      }
    }
    expect(race.active).toBe(false);
    startRace(race);
    cancelRace(race);
    expect(race.active).toBe(false);
  });
});

describe('Blender 3D asset bundle', () => {
  it('contains every referenced glb file in public/models', () => {
    expect(MODEL_FILES).toHaveLength(13);
    for (const rel of MODEL_FILES) {
      const clean = rel.replace(/^\.\//, '');
      expect(existsSync(join(root, 'public', clean)), `missing public/${clean}`).toBe(true);
    }
  });
});

it('preserves piano timing and safely loads older or malformed scores', () => {
  const state = createInitialState();
  state.life.melody = [[0, 0], [4, 240], [12, 30000]];
  expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.melody).toEqual(state.life.melody);
  expect(sanitizeState({ ...state, life: {} })?.life.melody).toEqual([]);
  const life = { melody: [[0, 0], [13, 20], [3, 500], [5, 400], [2, 31000]] };
  expect(sanitizeState({ ...state, life })?.life.melody).toEqual([[0, 0], [3, 500]]);
});
