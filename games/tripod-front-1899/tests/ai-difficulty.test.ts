import { describe, expect, it } from 'vitest';
import { playerWinRate } from './support-ai-match.ts';

// Mirror matches: same faction and deck on both sides, so only AI skill differs.
describe('AI difficulty ladder', () => {
  it('makes each level clearly beat the one below', () => {
    for (const faction of ['coalition', 'martians'] as const) {
      expect(playerWinRate(30, [faction, 'colonel'], [faction, 'cadet'])).toBeGreaterThan(0.65);
      expect(playerWinRate(30, [faction, 'warmaster'], [faction, 'cadet'])).toBeGreaterThan(0.75);
      expect(playerWinRate(60, [faction, 'warmaster'], [faction, 'colonel'])).toBeGreaterThan(0.55);
    }
  }, 60_000);
});
