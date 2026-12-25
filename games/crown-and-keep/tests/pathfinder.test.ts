import { describe, expect, it } from 'vitest';
import { findPath } from '../src/worker/pathfinder';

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

  it('leads to the closest point of a walled goal when asked', () => {
    const grid = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) grid[i * N + 8] = 1;
    const path = findPath(grid, N, 2, 5, 13, 5, { partial: true });
    expect(path.at(-1)).toEqual({ x: 7.5, z: 5.5 });
  });

  it('lets only the owner through a gate', () => {
    const grid = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) grid[i * N + 8] = i === 3 ? 2 : 1;
    expect(findPath(grid, N, 2, 9, 13, 9, { owner: 0 }).length).toBeGreaterThan(0);
    expect(findPath(grid, N, 2, 9, 13, 9, { owner: 1 })).toEqual([]);
  });
});
