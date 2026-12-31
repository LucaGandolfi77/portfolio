import { describe, expect, it } from 'vitest';
import { CARD_BY_ID } from '../src/data/units.ts';
import { interpolatePose } from '../src/render/interpolate.ts';
import { aiWorld } from './support-ai-match.ts';

function marchingUnit() {
  const world = aiWorld(1, ['coalition', 'cadet'], ['martians', 'cadet']);
  world.spawnCardEffect('player', CARD_BY_ID['mark4_landship'], 4.5, 8);
  const unit = world.entities.at(-1)!;
  return { world, unit };
}

describe('Render interpolation', () => {
  it('draws a freshly spawned unit at its real position', () => {
    const { unit } = marchingUnit();
    expect(interpolatePose(unit, 0.3)).toEqual({ x: unit.x, y: unit.y, facing: unit.facing });
  });

  it('moves continuously across tick boundaries', () => {
    const { world, unit } = marchingUnit();
    for (let i = 0; i < 40; i++) {
      const endOfTick = interpolatePose(unit, 1);
      const before = unit.y;
      world.step({ runEnemyAi: false, runPlayerAi: false });
      const start = interpolatePose(unit, 0);
      expect(start.y).toBeCloseTo(endOfTick.y, 10);
      expect(interpolatePose(unit, 0.5).y).toBeCloseTo((before + unit.y) / 2, 10);
    }
    expect(unit.y).toBeGreaterThan(8.5);
  });

  it('turns through the shorter arc and never overshoots', () => {
    const { unit } = marchingUnit();
    Object.assign(unit, { prevX: 1, prevY: 1, x: 2, y: 2, prevFacing: Math.PI - 0.1, facing: -Math.PI + 0.1 });
    expect(interpolatePose(unit, 0.5).facing).toBeCloseTo(Math.PI, 10);
    expect(interpolatePose(unit, 5)).toMatchObject({ x: 2, y: 2 });
  });
});
