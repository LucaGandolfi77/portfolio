import { describe, expect, it } from 'vitest';
import { playerWinRate } from './support-ai-match.ts';

describe('Faction balance', () => {
  // Wide band: 80 matches carry about ±11 points of sampling noise
  it('keeps Coalition vs. Martians competitive at every difficulty', () => {
    for (const level of ['cadet', 'colonel', 'warmaster'] as const) {
      const rate = playerWinRate(80, ['coalition', level], ['martians', level]);
      expect(rate, level).toBeGreaterThan(0.28);
      expect(rate, level).toBeLessThan(0.72);
    }
  }, 60_000);
});
