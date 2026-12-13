import { describe, expect, it } from 'vitest';
import { createArcade, maze } from '../src/game/arcade';
import { readLife } from '../src/game/life';

describe('arcade cabinets', () => {
  it('distinguishes a pickup from a log collision', () => {
    const values = [0.5, 0.1, 0.5, 0.9];
    const game = createArcade('stirone', () => values.shift() ?? 0);
    for (let frame = 0; frame < 250; frame++) game.tick(0.016);
    expect(game.state.score).toBe(25);
    expect(game.state.lives).toBe(2);
  });

  it('scores one hit per signal and ends after three missed passes', () => {
    const game = createArcade('segnali', () => 0.8);
    while (game.state.signal < 0.65) game.tick(0.01);
    game.press('fire');
    const score = game.state.score;
    expect(score).toBeGreaterThan(100);
    game.press('fire');
    expect(game.state.score).toBe(score);
    for (let frame = 0; frame < 900; frame++) game.tick(0.01);
    expect(game.state.finished).toBe(true);
    expect(game.state.lives).toBe(0);
  });

  it('allows the player to reach every coin and finish the maze', () => {
    const game = createArcade('portici');
    const directions = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]] as const;
    for (const target of [...game.state.coins, 20]) {
      const queue = [{ x: game.state.x, y: game.state.y, steps: [] as (typeof directions)[number][0][] }];
      const seen = new Set<number>();
      for (let index = 0; index < queue.length; index++) {
        const entry = queue[index];
        if (entry.x + entry.y * 11 === target) {
          for (const step of entry.steps) game.press(step);
          break;
        }
        for (const [key, dx, dy] of directions) {
          const x = entry.x + dx, y = entry.y + dy, cell = x + y * 11;
          if (!maze[y]?.[x] || maze[y][x] === '#' || seen.has(cell)) continue;
          seen.add(cell);
          queue.push({ x, y, steps: [...entry.steps, key] });
        }
      }
    }
    expect(game.state.coins.size).toBe(0);
    expect(game.state.finished).toBe(true);
    expect(game.state.score).toBeGreaterThan(500);
  });

  it('loads records and defaults old saves to an empty score table', () => {
    expect(readLife().arcadeBest).toEqual({});
    expect(readLife({ arcadeBest: { stirone: 321, segnali: -10, portici: Infinity } }).arcadeBest)
      .toEqual({ stirone: 321 });
  });
});
