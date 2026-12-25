/** Places in the middle of the land that neither side owns: whoever keeps soldiers there gets something out of them. */
import { GRID_SIZE } from './config';
import { groundHeight } from './map';
import type { SkirmishMap, Vec2 } from './types';
import { findPath } from '../worker/pathfinder';

export type SiteKind = 'bell' | 'mill' | 'toll';

export interface Site {
  kind: SiteKind;
  /** Corner between the four tiles it stands on. */
  x: number;
  z: number;
  /** -1: nobody's. */
  holder: -1 | 0 | 1;
  /** From 1, ours, to -1, theirs. */
  sway: number;
}

/** Tiles from which soldiers count, tiles where nobody may build, seconds one side must hold everything to win. */
export const SITE_REACH = 3.6;
export const SITE_YARD = 4;
export const DOMINION = 180;

/** Seconds needed by whoever takes the last place at `since`: the longer the war has gone on, the sooner it ends. */
export const dominionLasts = (since: number): number => Math.round(DOMINION - 105 * Math.min(1, Math.max(0, (since - 720) / 780)));
/** Trees and deposits closer than this are gone. */
export const SITE_CLEARING = 2.6;

export const SITE_GIFTS: Record<SiteKind, { food?: number; gold?: number; rest?: number }> = {
  bell: { rest: 1.6 },
  mill: { food: 0.9 },
  toll: { gold: 0.5 },
};

/**
 * One in the very middle if the land allows it, and a pair mirrored like the rest of the map.
 * Trees and deposits in the way are cleared later; water, cliffs and ramps are not.
 */
export function findSites(map: SkirmishMap): Site[] {
  const N = GRID_SIZE;
  const half = N / 2;
  const mirror = (at: Vec2): Vec2 => ({ x: N - at.x, z: map.type === 'classic' ? at.z : N - at.z });
  const flat = (at: Vec2): boolean => {
    let low = Infinity;
    let high = -Infinity;
    for (let z = at.z - 3; z < at.z + 3; z++)
      for (let x = at.x - 3; x < at.x + 3; x++) {
        if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1) return false;
        if (map.tiles[z * N + x] === 2 || map.terrain[z * N + x]! > 2) return false;
        const h = groundHeight(map, x + 0.5, z + 0.5);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    return high - low < 0.9;
  };
  /** Can both sides walk there once the yard has been cleared? */
  const near = (at: Vec2) => {
    const grid = map.tiles.map((value, i) => (value === 2 || (value && Math.hypot((i % N) + 0.5 - at.x, Math.floor(i / N) + 0.5 - at.z) > SITE_CLEARING) ? 1 : 0));
    const path = findPath(grid, N, map.playerStart.x + 4, map.playerStart.z, at.x + 2, at.z);
    const back = findPath(grid, N, map.aiStart.x - 4, map.aiStart.z, at.x - 2, at.z);
    return path.length > 0 && back.length > 0;
  };
  const sites: Site[] = [];
  const add = (kind: SiteKind, at: Vec2) => sites.push({ kind, x: at.x, z: at.z, holder: -1, sway: 0 });
  const middle = { x: half, z: half };
  if (flat(middle) && near(middle)) add('bell', middle);
  // As close as can be to the line where both sides have the same way to go, neither at the edge nor at the centre.
  let best: [Vec2, Vec2] | null = null;
  let least = Infinity;
  for (let dz = 11; dz <= 25; dz++)
    for (let dx = -12; dx <= 12; dx++)
      for (const side of [-1, 1]) {
        const one = { x: half + dx, z: half + dz * side };
        // On the first maps, mirrored left to right, the pair lies on the axis itself.
        const two = map.type === 'classic' ? { x: half, z: half - dz * side } : mirror(one);
        if (map.type === 'classic' && dx) continue;
        let score = Math.abs(dx) * 2 + Math.abs(dz - 17);
        // Better a grove in the way than a vein of gold.
        for (const node of map.nodes) if (node.resource !== 'wood') for (const at of [one, two]) if (Math.hypot(node.x - at.x, node.z - at.z) < SITE_CLEARING + 0.5) score += 3;
        if (score >= least || !flat(one) || !flat(two) || !near(one) || !near(two)) continue;
        [best, least] = [[one, two], score];
      }
  if (best) {
    // Which is which changes from land to land.
    const turn = map.seed % 2;
    add('mill', best[turn]!);
    add('toll', best[1 - turn]!);
  }
  return sites;
}
