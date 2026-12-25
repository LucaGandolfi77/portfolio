/** Large lands, three or four sides, and rivals that never leave home. */
import { describe, expect, it } from 'vitest';
import { CASUAL } from '../dev/bot';
import { AIController, BOUNDS } from '../src/ai/AIController';
import { TICK_DT } from '../src/core/config';
import { MAP_TYPES, generateMap } from '../src/core/map';
import { findSites } from '../src/core/sites';
import type { Owner } from '../src/core/types';
import { World } from '../src/sim/World';
import { findPath } from '../src/worker/pathfinder';
import { TestPathing, run } from './helpers';

const wide = (seed: number, options: ConstructorParameters<typeof World>[2] = {}) => new World(seed, new TestPathing(), { size: 128, players: 4, mapType: 'meadow', ...options });

describe('large lands', () => {
  for (const type of MAP_TYPES)
    it(`${type}: four equal corners, joined by roads, with places to hold`, () => {
      for (const size of [96, 128] as const)
        for (const seed of [1, 2, 3]) {
          const map = generateMap(seed, type, size, 4);
          expect(map.tiles.length).toBe(size * size);
          for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) expect(map.tiles[z * size + x]).toBe(map.tiles[x * size + size - 1 - z]);
          const near = (i: number, kind: string) => map.nodes.filter((n) => n.resource === kind && Math.hypot(n.x - map.starts[i]!.x, n.z - map.starts[i]!.z) < 15).length;
          for (const kind of ['food', 'wood', 'gold', 'stone']) {
            expect(near(0, kind)).toBeGreaterThanOrEqual(kind === 'wood' ? 20 : 3);
            for (const i of [1, 2, 3]) expect(near(i, kind)).toBe(near(0, kind));
          }
          const sites = findSites(map);
          expect([4, 5]).toContain(sites.length);
          expect([2, 3]).toContain(findSites(generateMap(seed, type, size, 2)).length);
          const world = new World(seed, new TestPathing(), { size, players: 4, mapType: type, sites: true });
          const grid = world.walkBlocked.map((v) => (v ? 1 : 0));
          const from = world.getUnits(0)[0]!;
          for (const to of [...sites.map((s) => ({ x: s.x + 1.5, z: s.z + 1.5 })), ...([1, 2, 3] as Owner[]).map((o) => world.getUnits(o)[0]!)]) expect(findPath(grid, size, from.x, from.z, to.x, to.z).length).toBeGreaterThan(0);
        }
    });

  it('the smallest land still takes two sides only', () => {
    expect(new World(1, new TestPathing(), { players: 4 }).sides).toEqual([0, 1]);
  });
});

describe('several sides', () => {
  it('a beaten rival leaves the field and the others go on', async () => {
    const w = wide(5, { sites: true });
    w.silenceAi();
    const fell = (owner: Owner) => {
      for (const u of w.getUnits(owner)) w.damageUnit(u, 9999, 0, null);
      for (const b of w.getCompletedBuildings(owner, 'towncenter')) w.damageBuilding(b, 9999, 0, null);
    };
    w.placeStartingBuilding(2, 'house');
    fell(2);
    await run(w, 1);
    expect(w.gameOver).toBe(false);
    expect(w.standing).toEqual([0, 1, 3]);
    expect(w.buildings.some((b) => b.owner === 2)).toBe(false);
    const again = wide(5, { sites: true });
    again.restore(JSON.parse(JSON.stringify(w.serialize())));
    expect(again.standing).toEqual([0, 1, 3]);
    expect(again.mindOf(2)).toBeUndefined();
    expect(again.mindOf(3)).toBeDefined();
    expect(JSON.stringify(again.serialize())).toBe(JSON.stringify(w.serialize()));
    fell(1);
    await run(w, 1);
    expect(w.gameOver).toBe(false);
    fell(3);
    await run(w, 1);
    expect(w.gameOver).toBe(true);
    expect(w.winner).toBe(0);
    expect(w.summary!.sides).toEqual([0, 1, 2, 3]);
  });

  it('when the player falls the match is over', async () => {
    const w = wide(6);
    w.silenceAi();
    for (const u of w.getUnits(0)) w.damageUnit(u, 9999, 3, null);
    for (const b of w.getCompletedBuildings(0)) w.damageBuilding(b, 9999, 3, null);
    await run(w, 1);
    expect(w.gameOver).toBe(true);
    expect(w.winner).not.toBe(0);
  });

  it('no side walks through trees: the gates of every side differ from deposits', async () => {
    const w = wide(7);
    const tree = w.map.nodes.find((n) => n.resource === 'wood')!;
    for (const owner of w.sides) expect(w.standable(tree.x, tree.z, 0.2, owner)).toBe(false);
    const { x, z } = w.getStart(2);
    const spot = w.findBuildSpot(2, 'gate', x, z + 6)!;
    const gate = w.createBuilding(2, 'gate', spot.tx, spot.tz, true);
    await run(w, 0.1);
    for (const owner of w.sides) expect(w.standable(gate.x, gate.z, 0.2, owner)).toBe(owner === 2);
  });

  it('a place passes from one side to another through nobody', async () => {
    const w = wide(8, { sites: true });
    w.silenceAi();
    const site = w.sites[0]!;
    const guard = [0, 1, 2].map((i) => w.debugSpawn(2, 'militia', site.x + 1.6, site.z + i * 0.7 - 0.7));
    await run(w, 12);
    expect(site.holder).toBe(2);
    for (const u of guard) w.damageUnit(u, 999, 3, null);
    for (let i = 0; i < 3; i++) w.debugSpawn(3, 'militia', site.x + 1.6, site.z + i * 0.7 - 0.7);
    await run(w, 12);
    expect(site.holder).toBe(-1);
    await run(w, 12);
    expect(site.holder).toBe(3);
  });
});

describe('a guardian', () => {
  it('grows, never marches and never leaves its bounds, not even when provoked', async () => {
    const w = wide(9, { players: 2, tempers: ['warlike', 'guardian'], sites: true, powers: true });
    const { x, z } = w.getStart(1);
    const f = w.front(1);
    let farthest = 0;
    for (let i = 0; i < 1200 / TICK_DT; i++) {
      w.update(TICK_DT);
      await Promise.resolve();
      await Promise.resolve();
      // Archers come and go at the edge of its land.
      if (i % 2400 === 0 && i) for (let n = 0; n < 3; n++) w.debugSpawn(0, 'archer', x + f.x * (BOUNDS + 3), z + f.z * (BOUNDS + 3) + n * 0.7).stance = 'standground';
      if (i % 20 === 0) for (const u of w.getUnits(1)) farthest = Math.max(farthest, Math.hypot(u.x - x, u.z - z));
      w.events.length = 0;
    }
    expect(w.gameOver).toBe(false);
    expect(farthest).toBeLessThan(BOUNDS + 6);
    expect(w.aiController.wavesSent).toBe(0);
    expect(w.getMilitary(1).length).toBeGreaterThan(8);
    expect(w.countBuildings(1, 'tower')).toBeGreaterThan(1);
    expect(w.sites.every((s) => s.holder !== 1)).toBe(true);
  }, 60_000);

  it('holding every place wins against marching rivals only', async () => {
    for (const temper of ['guardian', 'warlike'] as const) {
      const w = wide(10, { players: 2, tempers: ['warlike', temper], sites: true });
      w.silenceAi();
      for (const s of w.sites) for (let i = 0; i < 4; i++) w.debugSpawn(0, 'militia', s.x + 1.6, s.z + i * 0.6 - 1);
      await run(w, 20);
      expect(w.sites.every((s) => s.holder === 0)).toBe(true);
      expect(!!w.dominion).toBe(temper === 'warlike');
    }
  });
});

describe('a long war', () => {
  it('never waits for a warband larger than the army it can have', async () => {
    const w = new World(5, new TestPathing(), { mapType: 'meadow', difficulty: 'normal' });
    const { x, z } = w.getStart(1);
    const mind = new AIController(w, 1, CASUAL);
    // Six attacks done: the next one asks for 31 soldiers, and no more than 32 can ever be had.
    Object.assign(mind, { wave: 6 });
    w.time = 3000;
    for (let i = 0; i < 20; i++) w.debugSpawn(1, 'villager', x + (i % 5) - 2, z + 4 + Math.floor(i / 5));
    for (let i = 0; i < 28; i++) w.debugSpawn(1, 'militia', x + (i % 7) - 3, z - 4 - Math.floor(i / 7));
    for (let i = 0; i < 5; i++) mind.update(5);
    expect(mind.wavesSent).toBe(7);
  });
});
