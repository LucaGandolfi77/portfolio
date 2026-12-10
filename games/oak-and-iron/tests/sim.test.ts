import { describe, expect, it } from 'vitest';
import { FIXED_DT, START_RESOURCES } from '../src/data/constants';
import { DirectPathService } from '../src/engine/pathService';
import { findPath } from '../src/engine/pathfinding';
import { Sim } from '../src/engine/sim';
import { SpatialHash } from '../src/engine/spatial';
import { canPlaceBuilding, generateWorld } from '../src/engine/world';

function makeSim(seed = 7): Sim {
  return new Sim({ path: new DirectPathService(), seed });
}

function ticks(sim: Sim, seconds: number): void {
  const n = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < n; i++) sim.tick(FIXED_DT);
}

describe('pathfinding', () => {
  it('walks around a wall and refuses unreachable goals', () => {
    const size = 16;
    const blocked = new Uint8Array(size * size);
    for (let z = 0; z < size - 2; z++) blocked[z * size + 8] = 1;
    const path = findPath(blocked, size, 2, 2, 13, 2);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(10);
    for (const p of path!) expect(blocked[Math.floor(p.z) * size + Math.floor(p.x)]).toBe(0);

    const sealed = new Uint8Array(size * size);
    for (let i = 0; i < size; i++) { sealed[8 * size + i] = 1; sealed[i * size + 8] = 1; }
    // goal enclosed in the top-left quadrant by a full cross
    expect(findPath(sealed, size, 2, 2, 12, 12)).toBeNull();
  });

  it('returns an empty path when already there', () => {
    const blocked = new Uint8Array(8 * 8);
    expect(findPath(blocked, 8, 3, 3, 3, 3)).toEqual([]);
  });
});

describe('spatial hash', () => {
  it('queries only the neighbourhood', () => {
    const hash = new SpatialHash<{ x: number; z: number; id: number }>(2);
    hash.rebuild([{ x: 1, z: 1, id: 1 }, { x: 1.5, z: 1.2, id: 2 }, { x: 20, z: 20, id: 3 }]);
    const out = hash.query(1, 1, 2);
    expect(out.map((o) => o.id).sort()).toEqual([1, 2]);
  });
});

describe('world', () => {
  it('generates a symmetric, walkable start', () => {
    const { world, spawns } = generateWorld(9);
    expect(world.size).toBe(64);
    expect(canPlaceBuilding(world, spawns[0].tx, spawns[0].tz, 4, 4)).toBe(true);
    expect(canPlaceBuilding(world, spawns[1].tx, spawns[1].tz, 4, 4)).toBe(true);
    expect(world.nodes.length).toBeGreaterThan(40);
  });
});

describe('simulation', () => {
  it('starts with two bases', () => {
    const sim = makeSim();
    expect(sim.buildings.filter((b) => b.kind === 'towncenter')).toHaveLength(2);
    expect(sim.units.filter((u) => u.owner === 0 && u.kind === 'villager')).toHaveLength(3);
    expect(sim.units.filter((u) => u.owner === 0 && u.kind === 'scout')).toHaveLength(1);
    expect(sim.popUsed(0)).toBe(4);
    expect(sim.popCap(0)).toBe(15);
    expect(sim.player(0).resources).toEqual(START_RESOURCES);
  });

  it('villagers gather wood and deposit it', () => {
    const sim = makeSim();
    const tc = sim.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
    const tree = sim.world.nodes
      .filter((n) => n.kind === 'tree' && !n.dead)
      .sort((a, b) => Math.hypot(a.x - tc.x, a.z - tc.z) - Math.hypot(b.x - tc.x, b.z - tc.z))[0]!;
    const villager = sim.units.find((u) => u.owner === 0 && u.kind === 'villager')!;
    villager.x = tree.x + 1.2;
    villager.z = tree.z;
    const before = sim.player(0).resources.wood;
    sim.command({ type: 'gather', unitIds: [villager.id], nodeId: tree.id }, 0);
    ticks(sim, 40);
    expect(sim.player(0).resources.wood).toBeGreaterThan(before);
    expect(tree.amount).toBeLessThan(tree.maxAmount);
  });

  it('trains a villager from the town centre', () => {
    const sim = makeSim();
    const tc = sim.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
    sim.player(0).resources.food = 500;
    const before = sim.units.filter((u) => u.owner === 0 && u.kind === 'villager').length;
    sim.command({ type: 'train', buildingId: tc.id, item: 'unit', id: 'villager' }, 0);
    ticks(sim, 13);
    expect(sim.units.filter((u) => u.owner === 0 && u.kind === 'villager').length).toBe(before + 1);
    expect(sim.player(0).resources.food).toBe(450);
  });

  it('militia damages an enemy unit', () => {
    const sim = makeSim();
    const enemy = sim.spawnUnit(1, 'militia', 10, 10);
    const militia = sim.spawnUnit(0, 'militia', 8.6, 10);
    const hp = enemy.hp;
    sim.command({ type: 'attack', unitIds: [militia.id], targetId: enemy.id }, 0);
    ticks(sim, 4);
    expect(enemy.hp).toBeLessThan(hp);
  });

  it('researching an age requires buildings and updates the age', () => {
    const sim = makeSim();
    const tc = sim.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
    sim.player(0).resources.food = 1000;
    let placed = 0;
    for (let r = 4; r < 12 && placed < 2; r++) {
      const tx = tc.tx + r, tz = tc.tz;
      if (canPlaceBuilding(sim.world, tx, tz, 2, 2) && sim.placeBuilding(0, 'house', tx, tz, true)) placed++;
    }
    expect(placed).toBe(2);
    expect(sim.agePrereq(0, 2)).toBe(true);
    sim.command({ type: 'train', buildingId: tc.id, item: 'age', id: 'age2' }, 0);
    ticks(sim, 24);
    expect(sim.player(0).age).toBe(2);
  });

  it('houses raise the population cap', () => {
    const sim = makeSim();
    const tc = sim.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
    const cap = sim.popCap(0);
    expect(sim.placeBuilding(0, 'house', tc.tx + 5, tc.tz, true)).not.toBeNull();
    expect(sim.popCap(0)).toBe(cap + 5);
  });

  it('saves and restores a skirmish', () => {
    const sim = makeSim();
    sim.player(0).resources.gold = 321;
    sim.units[0]!.x = 12.5;
    const data = JSON.parse(JSON.stringify(sim.serialize()));
    const loaded = Sim.deserialize(data, new DirectPathService());
    expect(loaded.player(0).resources.gold).toBe(321);
    expect(loaded.units.length).toBe(sim.units.length);
    expect(loaded.buildings.length).toBe(sim.buildings.length);
    expect(loaded.units[0]!.x).toBe(12.5);
  });
});
