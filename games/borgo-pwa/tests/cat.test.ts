import { expect, it } from 'vitest';
import { CatWalk } from '../src/game/cat';

it('follows footsteps, stops at walls and resets on fast travel', () => {
  const cat = new CatWalk();
  const player = { x: -297, z: 7 };
  cat.pet(player);
  const world = { isFree: (x: number) => x < -293 };
  for (let frame = 0; frame < 140; frame++) {
    player.x += 0.05;
    cat.step(player, 0.05, world);
  }
  expect(cat.position.x).toBeGreaterThan(-294);
  expect(cat.position.x).toBeLessThan(-293);
  cat.step({ x: 100, z: 9 }, 0.05, world);
  expect(cat.following).toBe(false);
  expect(cat.position).toEqual({ x: -297, z: 7 });
});

it('ends a walk after three minutes of active play', () => {
  const cat = new CatWalk();
  cat.pet({ ...cat.position });
  cat.step(cat.position, 180, { isFree: () => true });
  expect(cat.following).toBe(false);
});
