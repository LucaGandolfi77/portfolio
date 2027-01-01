import { AI_PROFILES, type AIDifficulty, rankOf } from '../core/difficulty';
import type { Scenario } from './types';

/** `story`: every mission at the level it was written for. */
export type CampaignLevel = AIDifficulty | 'story';

const clampRatio = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * A mission played at a level other than its own. At its own level it is returned untouched, so its curve, its par time and the
 * stars already earned keep their meaning. Otherwise the rival thinks at the chosen level, its first attack comes later or
 * sooner, and the soldiers it begins with are fewer or more; easier levels also allow more time. Aims never change.
 */
export function atLevel(scenario: Scenario, level: CampaignLevel): Scenario {
  if (level === 'story' || scenario.tutorial || level === scenario.difficulty) return scenario;
  const [to, from] = [AI_PROFILES[level], AI_PROFILES[scenario.difficulty]];
  const pace = clampRatio(to.waveDelay / from.waveDelay, 0.6, 3);
  // A rival that only defends, against the clock, keeps the garrison the mission was drawn with: storming it at once stays possible.
  const storm = scenario.timeLimit !== undefined && scenario.aiGrace >= 1e8;
  const host = clampRatio(to.armyCap / from.armyCap, 0.3, storm ? 1 : 2);
  const { enemyUnits } = scenario.start;
  return {
    ...scenario,
    difficulty: level,
    // Where the rival was never meant to march, it still does not.
    aiGrace: scenario.aiGrace >= 1e8 ? scenario.aiGrace : Math.round(scenario.aiGrace * pace),
    ...(scenario.timeLimit && { timeLimit: Math.round(scenario.timeLimit * clampRatio(pace, 1, 2)) }),
    start: { ...scenario.start, ...(enemyUnits && { enemyUnits: enemyUnits.map(({ kind, count }) => ({ kind, count: Math.max(1, Math.round(count * host)) })) }) },
  };
}

/** Below the level a mission was written for, the third star stays out of reach. */
export const mostStars = (scenario: Scenario, level: AIDifficulty): number => (rankOf(level) < rankOf(scenario.difficulty) ? 2 : 3);
