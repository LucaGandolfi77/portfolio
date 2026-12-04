import { describe, expect, it } from 'vitest';
import type { AiDifficulty } from '../src/data/campaign-1899.ts';
import { getDefaultDeck } from '../src/data/units.ts';
import { SimWorld } from '../src/sim/sim-world.ts';

describe('AI vs. AI Full Match Stability', () => {
  it('completes 10 full AI vs. AI matches without NaN coordinates or deadlocks', () => {
    const difficulties: AiDifficulty[] = ['cadet', 'colonel', 'warmaster'];

    for (let i = 0; i < 10; i++) {
      const playerFaction = i % 2 === 0 ? 'coalition' : 'martians';
      const enemyFaction = playerFaction === 'coalition' ? 'martians' : 'coalition';
      const world = new SimWorld({
        seed: 2000 + i * 37,
        mode: 'skirmish',
        playerFaction,
        enemyFaction,
        playerDeck: getDefaultDeck(playerFaction),
        enemyDeck: getDefaultDeck(enemyFaction),
        aiDifficulty: difficulties[i % difficulties.length],
        weather: 'noon',
      });

      let safetyTicks = 0;
      while (!world.finished && safetyTicks < 5000) {
        world.step({ runEnemyAi: true, runPlayerAi: true });
        safetyTicks++;
      }

      expect(world.finished).toBe(true);
      expect(world.result).not.toBeNull();
      for (const e of world.entities) {
        expect(Number.isNaN(e.x)).toBe(false);
        expect(Number.isNaN(e.y)).toBe(false);
        expect(Number.isNaN(e.hp)).toBe(false);
      }
    }
  });
});
