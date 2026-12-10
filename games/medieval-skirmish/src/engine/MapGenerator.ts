import type { GridMap, NodeType, Vec2 } from '../core/types';
import { MAP_SIZE, TILE } from '../core/constants';
import type { RNG } from '../core/rng';

export interface GeneratedMap {
  grid: GridMap;
  treeSpots: Vec2[];
  berrySpots: Vec2[];
  goldSpots: Vec2[];
  stoneSpots: Vec2[];
  spawns: [Vec2, Vec2];
}

const TAU = Math.PI * 2;

/**
 * Deterministic, fair map. Features are generated with 180-degree rotational
 * symmetry (point reflection through the map centre) so both bases get the
 * same resources at the same distances. The map is pure data: no DOM, no
 * renderer concerns.
 */
export function generateMap(size: number, rng: RNG): GeneratedMap {
  const n = size > 0 ? Math.floor(size) : MAP_SIZE;
  const total = n * n;

  const blocked = new Uint8Array(total);
  const terrain = new Uint8Array(total);
  const heights = new Float32Array(total);
  const grid: GridMap = { size: n, blocked, terrain, heights };

  // Smooth, layered height variation with seeded phases (value-noise like).
  const p1 = rng.float(0, TAU);
  const p2 = rng.float(0, TAU);
  const p3 = rng.float(0, TAU);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const i = z * n + x;
      const h =
        Math.sin(x * 0.085 + p1) * Math.cos(z * 0.072 + p2) * 1.35 +
        Math.sin((x + z) * 0.043 + p3) * 0.65 +
        Math.cos((x - z) * 0.031 + p2) * 0.35;
      heights[i] = h;
      terrain[i] = h < -1.35 ? 3 : h > 0.55 ? 2 : (x * 7 + z * 13) % 19 < 3 ? 1 : 0;
      if (terrain[i] === 3) blocked[i] = 1;
    }
  }

  // Diagonally opposite spawns: point-symmetric and therefore fair.
  const s0x = Math.floor(n * 0.16);
  const s0z = Math.floor(n * 0.16);
  const s1x = n - 1 - s0x;
  const s1z = n - 1 - s0z;
  const spawns: [Vec2, Vec2] = [
    { x: (s0x + 0.5) * TILE, z: (s0z + 0.5) * TILE },
    { x: (s1x + 0.5) * TILE, z: (s1z + 0.5) * TILE },
  ];

  const occupied = new Uint8Array(total);
  const inBounds = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < n && z < n;
  const nearSpawn = (x: number, z: number, r: number): boolean => {
    const r2 = r * r;
    const d0 = (x - s0x) * (x - s0x) + (z - s0z) * (z - s0z);
    const d1 = (x - s1x) * (x - s1x) + (z - s1z) * (z - s1z);
    return d0 <= r2 || d1 <= r2;
  };

  // Guarantee a clean buildable area around each town centre.
  const clearAround = (cx: number, cz: number, r: number): void => {
    const r2 = r * r;
    for (let z = Math.max(0, cz - r); z <= Math.min(n - 1, cz + r); z++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(n - 1, cx + r); x++) {
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) > r2) continue;
        const i = z * n + x;
        blocked[i] = 0;
        occupied[i] = 0;
        if (terrain[i] === 3) terrain[i] = 0;
      }
    }
  };
  clearAround(s0x, s0z, 6);
  clearAround(s1x, s1z, 6);

  const treeSpots: Vec2[] = [];
  const berrySpots: Vec2[] = [];
  const goldSpots: Vec2[] = [];
  const stoneSpots: Vec2[] = [];

  const add = (x: number, z: number, type: NodeType, out: Vec2[]): boolean => {
    if (!inBounds(x, z) || nearSpawn(x, z, 4)) return false;
    const i = z * n + x;
    if (blocked[i] || occupied[i]) return false;
    occupied[i] = 1;
    // Trees and rocks are permanent obstacles; berries/gold remain walkable.
    if (type === 'tree' || type === 'stone') blocked[i] = 1;
    out.push({ x: (x + 0.5) * TILE, z: (z + 0.5) * TILE });
    return true;
  };

  const cluster = (
    cx: number,
    cz: number,
    count: number,
    radius: number,
    type: NodeType,
    out: Vec2[],
  ): void => {
    for (let k = 0; k < count; k++) {
      const a = rng.float(0, TAU);
      const r = radius * Math.sqrt(rng.next());
      add(Math.round(cx + Math.cos(a) * r), Math.round(cz + Math.sin(a) * r), type, out);
    }
  };

  // Mirror a feature through the map centre to keep the sides equal.
  const mirrorPair = (
    cx: number,
    cz: number,
    count: number,
    radius: number,
    type: NodeType,
    out: Vec2[],
  ): void => {
    cluster(cx, cz, count, radius, type, out);
    cluster(n - 1 - cx, n - 1 - cz, count, radius, type, out);
  };

  // Guaranteed starting wood: one mirrored forest ~10 tiles from each base,
  // so the opening build order never stalls on a long walk to the treeline.
  {
    const angle = rng.float(0, TAU);
    const dx = Math.round(Math.cos(angle) * 10);
    const dz = Math.round(Math.sin(angle) * 10);
    cluster(s0x + dx, s0z + dz, 18, 2.6, 'tree', treeSpots);
    cluster(s1x - dx, s1z - dz, 18, 2.6, 'tree', treeSpots);
  }

  // Clustered forests, mirrored.
  for (let c = 0; c < 9; c++) {
    let cx = 0;
    let cz = 0;
    let tries = 0;
    do {
      cx = rng.int(6, n - 7);
      cz = rng.int(6, n - 7);
      tries++;
    } while ((cx + cz >= n - 4 || nearSpawn(cx, cz, 12)) && tries < 24);
    if (cx + cz >= n - 4) continue;
    mirrorPair(cx, cz, rng.int(16, 28), rng.float(2.5, 5), 'tree', treeSpots);
  }

  // Starting berries close to each base.
  const nearBase = (sx: number, sz: number, type: NodeType, out: Vec2[], count: number): void => {
    for (let k = 0; k < count; k++) {
      const a = rng.float(0, TAU);
      const r = rng.float(4.5, 8);
      add(Math.round(sx + Math.cos(a) * r), Math.round(sz + Math.sin(a) * r), type, out);
    }
  };
  nearBase(s0x, s0z, 'berry', berrySpots, 8);
  nearBase(s1x, s1z, 'berry', berrySpots, 8);

  // Nearby gold and stone for each side.
  const nearBasesEach = (type: NodeType, out: Vec2[], count: number): void => {
    for (const s of [
      [s0x, s0z],
      [s1x, s1z],
    ]) {
      for (let k = 0; k < count; k++) {
        const a = rng.float(0, TAU);
        const r = rng.float(9, 15);
        add(Math.round(s[0]! + Math.cos(a) * r), Math.round(s[1]! + Math.sin(a) * r), type, out);
      }
    }
  };
  nearBasesEach('gold', goldSpots, 6);
  nearBasesEach('stone', stoneSpots, 6);

  // Contested central gold, plus a mirrored pair just off centre.
  const mid = Math.floor(n / 2);
  cluster(mid, mid, 14, 3.5, 'gold', goldSpots);
  mirrorPair(mid + 7, mid - 7, 6, 2.5, 'gold', goldSpots);

  return { grid, treeSpots, berrySpots, goldSpots, stoneSpots, spawns };
}
