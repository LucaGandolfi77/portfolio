import { describe, expect, it } from 'vitest';
import { computeFlowField, findPath } from '../src/worker/pathfinder';

const N = 16;

describe('pathfinder', () => {
  it('routes around a wall and never steps on blocked tiles', () => {
    const grid = new Uint8Array(N * N);
    for (let z = 0; z < N - 2; z++) grid[z * N + 8] = 1;
    const path = findPath(grid, N, 2, 2, 13, 2);
    expect(path.length).toBeGreaterThan(0);
    for (const p of path) expect(grid[Math.floor(p.z) * N + Math.floor(p.x)]).toBe(0);
  });

  it('returns no path to an enclosed goal', () => {
    const grid = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) {
      grid[8 * N + i] = 1;
      grid[i * N + 8] = 1;
    }
    expect(findPath(grid, N, 2, 2, 12, 12)).toEqual([]);
  });

  it('flow field has zero distance at the goal and grows away from it', () => {
    const grid = new Uint8Array(N * N);
    const field = computeFlowField(grid, N, 4, 4);
    expect(field.distance[4 * N + 4]).toBe(0);
    expect(field.distance[4 * N + 9]!).toBeGreaterThan(field.distance[4 * N + 6]!);
  });
});
