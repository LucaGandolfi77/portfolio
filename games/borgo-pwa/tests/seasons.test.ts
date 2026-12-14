import { describe, it, expect } from 'vitest';
import { createInitialState, cloneState, sanitizeState } from '../src/core/GameState';
import { GameEngine } from '../src/core/GameEngine';
import {
  closedAt,
  grip,
  localTime,
  nightAt,
  nuts,
  previewMinutes,
  readKeepsakes,
  seasonalAction,
  snowSite,
  stalls
} from '../src/simulation/Seasons';
import { INTERIORS } from '../src/data/interiors';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { createVehicleMotion, stepVehicle } from '../src/entities/Vehicle';

describe('the seasons in Piazza Duomo', () => {
  it('starts on the next occurrence of the chosen season, including midnight', () => {
    expect(previewMinutes(0, 1020, 1020, 2)).toBe(6 * 1440);
    expect(previewMinutes(8, 1439, 0, 3)).toBe(1);
    expect(previewMinutes(11, 1439, 0, 0)).toBe(1);
    expect(previewMinutes(11, 1439, 0, 3)).toBe(9 * 1440 + 1);
    expect(previewMinutes(1, 1020, 1021)).toBe(1);
  });
  it('keeps the collection across seasons and saves, resetting only next spring', () => {
    const engine = new GameEngine(),
      s = createInitialState();
    s.life.offset = 6 * 1440;
    engine.day(s, nuts[0], true);
    for (const p of nuts.slice(0, 3)) {
      seasonalAction(s, p)!.run();
      expect(seasonalAction(s, p)).toBeUndefined();
    }
    expect(s.life.keepsakes.nuts).toEqual([0, 1, 2]);
    const t = sanitizeState(JSON.parse(JSON.stringify(s)))!;
    t.life.offset = 9 * 1440;
    engine.day(t, stalls[0], true);
    expect(localTime(t).snow).toBe(true);
    seasonalAction(t, stalls[0])!.run();
    expect(t.life.keepsakes.scarf).toBe(true);
    for (let i = 0; i < 3; i++) seasonalAction(t, snowSite)!.run();
    expect(t.life.keepsakes.layers).toBe(3);
    expect(seasonalAction(t, snowSite)).toBeUndefined();
    expect(cloneState(t).life.keepsakes).toEqual(t.life.keepsakes);
    t.life.offset = 12 * 1440;
    engine.day(t, snowSite, true);
    expect(t.life.keepsakes).toEqual({ ...readKeepsakes(), year: 1 });
  });
  it('refuses duplicate and impossible pickups from save data', () => {
    expect(readKeepsakes({ nuts: [-1, 2, 2, 7], layers: 23 })).toEqual({
      nuts: [2],
      layers: 0,
      scarf: false,
      year: -1
    });
  });
  it('keeps every interaction accessible and the stalls out of the walking path', () => {
    const world = new CollisionWorld(buildCityColliders());
    for (const p of [...stalls, ...nuts, snowSite]) expect(world.isFree(p.x, p.z, 0.4)).toBe(true);
    for (const stall of stalls) expect(world.isFree(stall.x, stall.z + 1.5, 0.4)).toBe(true);
  });
  it('shows opening hours at the doors and leaves the station and home open', () => {
    const door = (id: string) => INTERIORS.find((i) => i.id === id)!;
    expect(closedAt(door('scarlet'), 22)).toBe('07:00–22:00');
    expect(closedAt(door('scarlet'), 7)).toBe('');
    expect(closedAt(door('giacomazzi'), 20)).toBe('08:00–20:00');
    for (const id of ['casa', 'stazione', 'duomo']) expect(closedAt(door(id), 2)).toBe('');
    expect([nightAt(0), nightAt(6), nightAt(21)]).toEqual([true, false, true]);
  });
  it('requires an open stall and three chestnuts for the scarf', () => {
    const s = createInitialState();
    s.life.offset = 9 * 1440;
    seasonalAction(s, stalls[1])!.run();
    expect(s.life.keepsakes.scarf).toBe(false);
    s.life.keepsakes.nuts = [0, 1, 2];
    s.elapsed = 300;
    seasonalAction(s, stalls[1])!.run();
    expect(s.life.keepsakes.scarf).toBe(false);
  });
  it('increases braking distance in snow', () => {
    const world = new CollisionWorld([]);
    function stop(snow: boolean) {
      const m = createVehicleMotion(0, 0, 0);
      m.speed = 10;
      for (let i = 0; i < 180; i++)
        stepVehicle(m, 'car', { brake: true, steer: 0, throttle: 0 }, 1 / 60, world, grip(snow));
      expect(m.speed).toBe(0);
      return m.z;
    }
    expect(stop(true)).toBeGreaterThan(stop(false));
  });
});
