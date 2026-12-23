import { describe, expect, it } from 'vitest';
import { generateMap } from '../src/core/map';

describe('map generation', () => {
  it('is deterministic per seed and differs between seeds', () => {
    const a = generateMap(11);
    const b = generateMap(11);
    const c = generateMap(12);
    expect(a.nodes.map((n) => [n.x, n.z, n.resource])).toEqual(b.nodes.map((n) => [n.x, n.z, n.resource]));
    expect(a.nodes.length).toBeGreaterThan(30);
    expect(c.nodes.map((n) => n.x).join()).not.toBe(a.nodes.map((n) => n.x).join());
  });

  it('offers both players every resource type', () => {
    const map = generateMap(5);
    const kinds = new Set(map.nodes.map((n) => n.resource));
    for (const r of ['food', 'wood', 'gold', 'stone']) expect(kinds.has(r as never)).toBe(true);
  });
});
