import { describe, expect, it } from 'vitest';
import { AI_PROFILES, parseDifficulty } from '../src/core/difficulty';
import { World } from '../src/sim/World';
import { TestPathing, makeWorld, run } from './helpers';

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

describe('AI difficulty', () => {
  it('defaults to normal and round-trips through the save', async () => {
    const w = makeWorld(6);
    expect(w.difficulty).toBe('normal');
    const hard = new World(6, new TestPathing(), { difficulty: 'hard' });
    expect(hard.serialize().difficulty).toBe('hard');
    const restored = makeWorld(6);
    restored.restore(hard.serialize());
    expect(restored.difficulty).toBe('hard');
    // An old save without the field plays on normal.
    const legacy = hard.serialize();
    delete legacy.difficulty;
    restored.restore(legacy);
    expect(restored.difficulty).toBe('normal');
  });

  it('rejects unknown difficulty values', () => {
    expect(parseDifficulty('nightmare')).toBe('normal');
    expect(parseDifficulty('easy')).toBe('easy');
  });

  it('profiles are monotonic: hard is sharper and more aggressive than easy', () => {
    const { easy, normal, hard } = AI_PROFILES;
    expect(hard.thinkInterval).toBeLessThan(normal.thinkInterval);
    expect(normal.thinkInterval).toBeLessThan(easy.thinkInterval);
    expect(hard.waveDelay).toBeLessThan(easy.waveDelay);
    expect(hard.armyCap).toBeGreaterThan(easy.armyCap);
  });

  it('soldiers left far from home by a chase join the next warband', async () => {
    const w = new World(1, new TestPathing(), { difficulty: 'normal', mapType: 'meadow' });
    const hall = w.buildings.find((b) => b.owner === 1 && b.kind === 'towncenter')!;
    for (let i = 0; i < 10; i++) w.placeStartingUnit(1, 'militia', hall.x - 19, hall.z + 4);
    w.time = 600;
    await run(w, 3);
    expect(w.aiController.wavesSent).toBe(1);
  });

  it('harder levels train more units and never attack less often (summed over three seeds, 9 min)', async () => {
    const totals = { easy: { trained: 0, waves: 0 }, normal: { trained: 0, waves: 0 }, hard: { trained: 0, waves: 0 } };
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (const seed of [1, 2, 3]) {
        const w = new World(seed, new TestPathing(), { difficulty: level });
        await run(w, 540);
        totals[level].trained += w.stats[1].unitsTrained;
        totals[level].waves += w.aiController.wavesSent;
      }
    }
    expect(totals.easy.trained).toBeLessThan(totals.normal.trained);
    expect(totals.normal.trained).toBeLessThan(totals.hard.trained);
    expect(totals.easy.waves).toBeLessThanOrEqual(totals.hard.waves);
  }, 60_000);
});
