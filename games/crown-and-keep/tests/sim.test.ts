import { describe, expect, it } from 'vitest';
import { START_RESOURCES } from '../src/core/config';
import { makeWorld, run } from './helpers';

describe('world setup', () => {
  it('starts both sides with a Town Center, 3 villagers and a scout', () => {
    const w = makeWorld();
    for (const owner of [0, 1] as const) {
      expect(w.countBuildings(owner, 'towncenter', true)).toBe(1);
      expect(w.getVillagers(owner)).toHaveLength(3);
      expect(w.getMilitary(owner)).toHaveLength(1);
      expect(w.getBank(owner).food).toBe(START_RESOURCES.food);
      expect(w.getBank(owner).age).toBe(1);
    }
    expect(w.gameOver).toBe(false);
  });
});

describe('economy', () => {
  it('villagers gather wood, carry and deposit it at the Town Center', async () => {
    const w = makeWorld();
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    const tree = w.findNearestResource(0, 'wood', tc.x, tc.z, 30)!;
    expect(tree).toBeTruthy();
    const before = w.getBank(0).wood;
    w.orderGather(w.getVillagers(0).map((v) => v.id), tree.id);
    await run(w, 90);
    expect(w.getBank(0).wood).toBeGreaterThan(before);
    expect(w.stats[0].gathered.wood).toBeGreaterThan(0);
  });

  it('training a villager spends food, takes time and respects the population cap', async () => {
    const w = makeWorld();
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    const food = w.getBank(0).food;
    expect(w.queueUnit(tc.id, 'villager')).toBe(true);
    expect(w.getBank(0).food).toBeLessThan(food);
    await run(w, 40);
    expect(w.getVillagers(0).length).toBe(4);
    // Fill the queue up to the population cap: further requests must fail.
    w.addResource(0, 'food', 5000);
    let accepted = 0;
    for (let i = 0; i < 30; i++) if (w.queueUnit(tc.id, 'villager')) accepted++;
    expect(w.population(0) + w.queuedPopulation(0)).toBeLessThanOrEqual(w.popCap(0));
    expect(accepted).toBeLessThanOrEqual(5);
  });

  it('refuses to train when resources are missing', () => {
    const w = makeWorld();
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    w.spend(0, { food: w.getBank(0).food });
    expect(w.queueUnit(tc.id, 'villager')).toBe(false);
  });
});

describe('construction', () => {
  it('a house is paid for, built by a villager and raises the population cap', async () => {
    const w = makeWorld();
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    const spot = w.findBuildSpot(0, 'house', tc.x, tc.z, 10)!;
    expect(spot).toBeTruthy();
    const cap = w.popCap(0);
    const wood = w.getBank(0).wood;
    const house = w.placeBuilding(0, 'house', spot.tx, spot.tz, [w.getVillagers(0)[0]!.id], false)!;
    expect(house).toBeTruthy();
    expect(w.getBank(0).wood).toBeLessThan(wood);
    expect(house.complete).toBe(false);
    await run(w, 60);
    expect(w.getBuilding(house.id)!.complete).toBe(true);
    expect(w.popCap(0)).toBe(cap + 5);
  });

  it('rejects placement on top of an existing building', () => {
    const w = makeWorld();
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    expect(w.placeBuilding(0, 'house', tc.tx, tc.tz, [], false)).toBeNull();
  });
});

describe('combat and victory', () => {
  it('soldiers kill an enemy villager and the kill is recorded', async () => {
    const w = makeWorld();
    const victim = w.debugSpawn(1, 'villager', 20, 32);
    const knights = [0, 1, 2].map((i) => w.debugSpawn(0, 'militia', 18, 31 + i));
    w.orderMove(knights.map((k) => k.id), victim.x, victim.z, true);
    await run(w, 30);
    expect(w.isUnitAlive(w.getUnit(victim.id))).toBe(false);
    expect(w.stats[0].unitsKilled).toBeGreaterThan(0);
  });

  it('surrender ends the match with the other side as winner', () => {
    const w = makeWorld();
    w.surrender(0);
    expect(w.gameOver).toBe(true);
    expect(w.winner).toBe(1);
    expect(w.gameOverReason).toBe('surrender');
    expect(w.summary).not.toBeNull();
  });
});

describe('determinism', () => {
  it('same seed and inputs give identical serialized state', async () => {
    const a = makeWorld(21);
    const b = makeWorld(21);
    for (const w of [a, b]) {
      const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
      const tree = w.findNearestResource(0, 'wood', tc.x, tc.z, 30)!;
      w.orderGather(w.getVillagers(0).map((v) => v.id), tree.id);
      await run(w, 45);
    }
    expect(JSON.stringify(a.serialize())).toBe(JSON.stringify(b.serialize()));
  });
});

describe('nobody is left without a way on', () => {
  it('a field sown without wood still gives a thin crop', async () => {
    const w = makeWorld();
    w.silenceAi();
    const farm = w.placeStartingBuilding(0, 'farm')!;
    const node = w.nodes.get(-farm.id)!;
    node.amount = farm.farmAmount = 2;
    w.getBank(0).wood = 0;
    w.orderGather([w.getVillagers(0)[0]!.id], node.id);
    await run(w, 40);
    expect(node.depleted).toBe(false);
    expect(farm.farmMax).toBeGreaterThan(50);
    expect(farm.farmMax).toBeLessThan(150);
  });

  it('a player without a Great Hall loses after the grace, unless it is raised again', async () => {
    const w = makeWorld();
    w.silenceAi();
    const hall = w.buildings.find((b) => b.owner === 0 && b.kind === 'towncenter')!;
    (w as unknown as { destroyBuilding(b: typeof hall, by: number): void }).destroyBuilding(hall, 1);
    await run(w, 60);
    expect(w.gameOver).toBe(false);
    await run(w, 40);
    expect(w.gameOver).toBe(true);
    expect(w.winner).toBe(1);
  });
});
