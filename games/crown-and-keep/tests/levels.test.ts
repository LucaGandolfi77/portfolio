import { describe, expect, it } from 'vitest';
import { atLevel, mostStars } from '../src/campaign/level';
import { loadProgress, recordMissionWin, CAMPAIGN_KEY } from '../src/campaign/progress';
import { ALL_SCENARIOS, CAMPAIGN, TUTORIAL, createScenarioWorld, findScenario } from '../src/campaign/scenarios';
import { AI_PROFILES, DIFFICULTIES, parseDifficulty, rankOf } from '../src/core/difficulty';
import { Feats } from '../src/core/feats';
import { hasKey } from '../src/core/i18n';
import { World } from '../src/sim/World';
import { TestPathing } from './helpers';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('the ladder of levels', () => {
  it('keeps the four levels of earlier saves, in order, with words for every step', () => {
    expect(DIFFICULTIES).toHaveLength(10);
    expect(['easy', 'normal', 'hard', 'brutal'].map((id) => rankOf(parseDifficulty(id)))).toEqual([2, 3, 5, 6]);
    for (const id of DIFFICULTIES) expect(hasKey(`m.${id}`) && hasKey(`m.${id}d`), id).toBe(true);
  });

  it('never steps back from one level to the next', () => {
    for (let i = 1; i < DIFFICULTIES.length; i++) {
      const [below, above] = [AI_PROFILES[DIFFICULTIES[i - 1]!], AI_PROFILES[DIFFICULTIES[i]!]];
      for (const key of ['thinkInterval', 'trainDelay', 'waveDelay', 'buildEvery', 'research', 'power', 'sites', 'spares'] as const) expect(above[key], `${DIFFICULTIES[i]} ${key}`).toBeLessThanOrEqual(below[key]);
      for (const key of ['villagers', 'armyCap', 'waveSize', 'crews', 'towers'] as const) expect(above[key], `${DIFFICULTIES[i]} ${key}`).toBeGreaterThanOrEqual(below[key]);
      expect(above.edge ?? 1).toBeGreaterThanOrEqual(below.edge ?? 1);
    }
  });

  it('plays fair up to Relentless; the advantage above it is the rival’s only and is exactly what the menu says', () => {
    for (const id of DIFFICULTIES) {
      const w = new World(3, new TestPathing(), { difficulty: id });
      const edge = AI_PROFILES[id].edge ?? 1;
      expect(edge > 1).toBe(rankOf(id) > rankOf('brutal'));
      expect(w.getGatherMultiplier(0, 'wood')).toBe(1);
      expect(w.getGatherMultiplier(1, 'wood')).toBeCloseTo(edge);
      expect(w.getTrainTime('militia', 0) / w.getTrainTime('militia', 1)).toBeCloseTo(edge);
      expect(w.getTrainCost('militia', 1)).toEqual(w.getTrainCost('militia', 0));
    }
  });
});

describe('missions at a chosen level', () => {
  it('are untouched at their own level, and the lesson always is', () => {
    for (const s of ALL_SCENARIOS) {
      expect(atLevel(s, 'story')).toBe(s);
      expect(atLevel(s, s.difficulty)).toBe(s);
    }
    expect(atLevel(TUTORIAL, 'legend')).toBe(TUTORIAL);
  });

  it('give more time below, less grace above, and never change the aims', () => {
    for (const s of ALL_SCENARIOS.filter((m) => !m.tutorial)) {
      const low = atLevel(s, 'sleepy');
      const high = atLevel(s, 'legend');
      for (const m of [low, high]) {
        expect(m.objectives).toBe(s.objectives);
        const w = createScenarioWorld(m, new TestPathing());
        expect(w.difficulty).toBe(m.difficulty);
      }
      expect(low.aiGrace).toBeGreaterThanOrEqual(s.aiGrace);
      expect(high.aiGrace).toBeLessThanOrEqual(s.aiGrace);
      if (s.timeLimit) expect([low.timeLimit! > s.timeLimit, high.timeLimit]).toEqual([true, s.timeLimit]);
      const host = (m: typeof s) => (m.start.enemyUnits ?? []).reduce((sum, u) => sum + u.count, 0);
      expect(host(low)).toBeLessThanOrEqual(host(s));
      expect(host(high)).toBeGreaterThanOrEqual(host(s));
    }
    const raid = findScenario('banner-raid')!;
    expect(atLevel(raid, 'legend').aiGrace).toBe(raid.aiGrace);
  });

  it('give three stars only at the level they were written for, or above', () => {
    const last = CAMPAIGN.at(-1)!;
    expect([mostStars(last, 'sleepy'), mostStars(last, 'keen'), mostStars(last, 'hard'), mostStars(last, 'legend')]).toEqual([2, 2, 3, 3]);
  });

  it('old records load as they were, and a later easier win does not lower them', () => {
    const storage = memory();
    storage.setItem(CAMPAIGN_KEY, JSON.stringify({ 'iron-banner': { bestTime: 900, completedAt: 5, stars: 3 } }));
    expect(loadProgress(storage)['iron-banner']).toEqual({ bestTime: 900, completedAt: 5, stars: 3 });
    recordMissionWin('iron-banner', 1200, storage, 6, 2, 'sleepy', 'hard');
    expect(loadProgress(storage)['iron-banner']).toMatchObject({ bestTime: 900, stars: 3, level: 'hard' });
    recordMissionWin('iron-banner', 1200, storage, 7, 2, 'legend', 'hard');
    expect(loadProgress(storage)['iron-banner']).toMatchObject({ stars: 3, level: 'legend' });
  });

  it('feats about levels ask for that level or a harder one', () => {
    const earned = (difficulty: (typeof DIFFICULTIES)[number]) => new Feats(null).after(new World(3, new TestPathing(), { difficulty }), { won: true, scenario: null, difficulty, tales: [] });
    expect(earned('keen')).not.toContain('fierce');
    for (const id of ['hard', 'brutal', 'legend'] as const) expect(earned(id)).toContain('fierce');
    expect(earned('tyrant')).not.toContain('legend');
    expect(earned('legend')).toContain('legend');
  });
});
