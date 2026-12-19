import { describe, expect, it } from 'vitest';
import { EMILIA_REACH, PONTE_ROMANO, ROMAN_HALF, ROMAN_RIVER_X, emiliaFoot, emiliaPoint, fromRoman, onMappedEmilia, toRoman } from '../src/game/viaEmilia';
import { HistoricalWorld } from '../src/world/HistoricalWorld';
import { timeGates } from '../src/game/epochs';

describe('the two Via Emilia', () => {
  it('pins the Roman bridge to Via Ponte Romano', () => {
    const foot = emiliaFoot(PONTE_ROMANO);
    const p = toRoman({ x: PONTE_ROMANO.x, z: PONTE_ROMANO.z }, 0, 0);
    expect(foot.distance).toBeLessThan(40);
    // Via Ponte Romano is just off the road, so step onto it first.
    const onRoad = toRoman(emiliaPoint(foot.s), 0, 0)!;
    expect(onRoad).not.toBeNull();
    expect(onRoad.x).toBeCloseTo(ROMAN_RIVER_X, 3);
    expect(p === null || Math.abs(p.x) <= ROMAN_HALF).toBe(true);
  });
  it('goes there and back to the same spot', () => {
    for (const q of [{ x: -170, z: -51 }, { x: -100, z: -22 }, { x: -70, z: -11 }]) {
      const there = toRoman(q, 0.7, 1.1)!;
      expect(there).not.toBeNull();
      const back = fromRoman(there, there.facing, there.yaw)!;
      expect(Math.hypot(back.x - q.x, back.z - q.z)).toBeLessThan(0.5);
      expect(back.facing).toBeCloseTo(0.7, 5);
      expect(back.yaw).toBeCloseTo(1.1, 5);
    }
  });
  it('turns walking along today’s road into walking along +x', () => {
    const a = toRoman({ x: -135.2, z: -36.6 }, 0, 0)!, b = toRoman({ x: -100, z: -23.2 }, 0, 0)!;
    expect(b.x - a.x).toBeGreaterThan(30);
    expect(Math.abs(b.z - a.z)).toBeLessThan(1);
  });
  it('only works on the mapped stretch', () => {
    expect(onMappedEmilia({ x: -140, z: -38 + EMILIA_REACH + 5 })).toBe(false);
    expect(onMappedEmilia({ x: 200.5, z: 101.8 })).toBe(false);
    for (const gate of timeGates) expect(typeof onMappedEmilia(gate)).toBe('boolean');
    expect(fromRoman({ x: 0, z: 20 }, 0, 0)).toBeNull();
  });
});

describe('Roman Fidentia', () => {
  it('has a camp inside the walkable ground, clear of the road', () => {
    const world = new HistoricalWorld('roman');
    expect(world.camp).not.toBeNull();
    const c = world.camp!;
    expect(Math.abs(c.x) + c.half).toBeLessThan(76);
    expect(Math.abs(c.z) - c.half).toBeGreaterThan(8);
    world.dispose();
  });
});
