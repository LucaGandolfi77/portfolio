import { describe, expect, it } from 'vitest';
import { makeWorld, run } from './helpers';

describe('skirmish AI', () => {
  it('builds an economy and infrastructure within five minutes', async () => {
    const w = makeWorld(3);
    await run(w, 300);
    expect(w.gameOver).toBe(false);
    expect(w.getVillagers(1).length).toBeGreaterThan(8);
    expect(w.countBuildings(1, 'house', true)).toBeGreaterThanOrEqual(1);
    expect(w.countBuildings(1, 'barracks', true)).toBe(1);
    expect(w.getMilitary(1).length).toBeGreaterThan(3);
    expect(w.stats[1].gathered.food + w.stats[1].gathered.wood).toBeGreaterThan(300);
  });

  it('never exceeds its population cap or spends into negative resources', async () => {
    const w = makeWorld(9);
    for (let i = 0; i < 6; i++) {
      await run(w, 50);
      expect(w.population(1)).toBeLessThanOrEqual(w.popCap(1));
      const bank = w.getBank(1);
      expect(Math.min(bank.food, bank.wood, bank.gold, bank.stone)).toBeGreaterThanOrEqual(0);
    }
  });

  it('is deterministic for a given seed', async () => {
    const a = makeWorld(15);
    const b = makeWorld(15);
    await run(a, 120);
    await run(b, 120);
    expect(JSON.stringify(a.serialize())).toBe(JSON.stringify(b.serialize()));
  });

  it('sends a warband at the player once its army is big enough', async () => {
    const w = makeWorld(4);
    await run(w, 420);
    expect(w.aiController.describe()).toMatch(/wave [2-9]/);
  });
});
