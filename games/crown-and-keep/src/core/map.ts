import { GRID_SIZE } from './config';
import { Rng, clamp } from './math';
import type { MapType, ResourceNode, ResourceNodeKind, ResourceType, SkirmishMap, Vec2 } from './types';
import { findPath } from '../worker/pathfinder';

interface NodeSpec {
  kind: ResourceNodeKind;
  resource: ResourceType;
  amount: number;
  radius: number;
}

const NODE_SPECS: Record<ResourceNodeKind, NodeSpec> = {
  tree_pine: { kind: 'tree_pine', resource: 'wood', amount: 130, radius: 0.44 },
  tree_oak: { kind: 'tree_oak', resource: 'wood', amount: 145, radius: 0.5 },
  tree_birch: { kind: 'tree_birch', resource: 'wood', amount: 110, radius: 0.4 },
  berry: { kind: 'berry', resource: 'food', amount: 140, radius: 0.48 },
  gold: { kind: 'gold', resource: 'gold', amount: 380, radius: 0.55 },
  stone: { kind: 'stone', resource: 'stone', amount: 320, radius: 0.55 },
};

const TC_TX = 8;
const TC_TZ = 30;
const TC_SIZE = 4;

function hash2(x: number, z: number, seed: number): number {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}

function fbm(x: number, z: number, seed: number): number {
  let total = 0;
  let amp = 0.6;
  let freq = 1;
  for (let octave = 0; octave < 3; octave++) {
    total += valueNoise(x * freq, z * freq, seed + octave * 101) * amp;
    freq *= 2.03;
    amp *= 0.42;
  }
  return total;
}

export const MAP_TYPES: readonly MapType[] = ['meadow', 'river', 'highland', 'lakes', 'forest', 'classic'];

export function parseMapType(value: unknown): MapType {
  return MAP_TYPES.includes(value as MapType) ? (value as MapType) : 'classic';
}

/** Tiles along each edge. The smallest is that of the first releases and takes two sides, the others up to four. */
export type MapSize = 64 | 96 | 128;
export const MAP_SIZES: readonly MapSize[] = [64, 96, 128];
export const parseMapSize = (value: unknown): MapSize => (MAP_SIZES.includes(value as MapSize) ? (value as MapSize) : 64);

export function generateMap(seed: number, type: MapType = 'classic', size: MapSize = 64, players = 2): SkirmishMap {
  if (size > GRID_SIZE) return wideMap(seed, type, size, players);
  return type === 'classic' ? classicMap(seed) : wildMap(seed, type);
}

function makeNode(id: number, kind: ResourceNodeKind, tx: number, tz: number, variant: number): ResourceNode {
  const spec = NODE_SPECS[kind];
  return {
    id, kind, resource: spec.resource, x: tx + 0.5, z: tz + 0.5, amount: spec.amount, maxAmount: spec.amount, radius: spec.radius,
    tx, tz, variant, depleted: false, hitAt: -99, hitFrom: 0, depletedAt: -99,
  };
}

/**
 * The map of the first releases, kept unchanged so that old saves still fit.
 * Builds a fair, point-symmetric 64×64 skirmish map. Every gameplay-relevant
 * feature is generated once on the left half and mirrored across x = N-1-x.
 * A guaranteed central corridor plus two side lanes keeps A* routing healthy.
 */
function classicMap(seed: number): SkirmishMap {
  const rng = new Rng(seed);
  const size = GRID_SIZE;
  const tiles = new Uint8Array(size * size);
  const heights = new Float32Array(size * size);
  const terrain = new Uint8Array(size * size);
  const nodes: ResourceNode[] = [];
  const occupied = new Set<number>();

  const key = (x: number, z: number) => z * size + x;
  const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < size && z < size;
  const isClear = (x: number, z: number) => inside(x, z) && !tiles[key(x, z)] && !occupied.has(key(x, z));

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const index = key(x, z);
      const n = fbm(x * 0.085, z * 0.085, seed);
      const detail = valueNoise(x * 0.32, z * 0.32, seed + 77);
      heights[index] = clamp((n - 0.46) * 0.34 + (detail - 0.5) * 0.035, -0.1, 0.26);
      const moisture = fbm(x * 0.055 + 20, z * 0.055 - 11, seed + 211);
      terrain[index] = moisture > 0.68 ? 1 : 0;
    }
  }

  const clearCircle = (cx: number, cz: number, radius: number) => {
    // Clear a modest dirt courtyard rather than painting the entire clearing.
    const courtyard = Math.min(radius * 0.38, 4.6);
    for (let z = Math.floor(cz - radius); z <= Math.ceil(cz + radius); z++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (!inside(x, z)) continue;
        if ((x - cx) ** 2 + (z - cz) ** 2 <= courtyard * courtyard) {
          terrain[key(x, z)] = 2;
        }
      }
    }
    // Worn footpaths radiating from the keep.
    for (let step = 0; step < 10; step++) {
      const x = Math.round(cx - 3 + step * 0.8);
      const z = Math.round(cz + Math.sin(step * 0.7) * 1.5);
      if (inside(x, z)) terrain[key(x, z)] = 2;
      if (inside(x, z + 1)) terrain[key(x, z + 1)] = 2;
    }
  };

  // Base clearings and guaranteed movement lanes.
  clearCircle(10, 32, 11.5);
  clearCircle(54, 32, 11.5);
  for (let x = 0; x < size; x++) {
    for (let z = 30; z <= 33; z++) terrain[key(x, z)] = z === 31 || z === 32 ? 2 : terrain[key(x, z)];
  }
  for (let z = 17; z < 47; z++) {
    const x = Math.round(16 + Math.sin(z * 0.28) * 4 + (z - 32) * 0.34);
    if (inside(x, z)) terrain[key(x, z)] = 2;
    if (inside(x + 1, z)) terrain[key(x + 1, z)] = 2;
  }
  for (let z = 17; z < 47; z++) {
    const x = Math.round(47 - Math.sin(z * 0.3) * 4 - (z - 32) * 0.3);
    if (inside(x, z)) terrain[key(x, z)] = 2;
    if (inside(x - 1, z)) terrain[key(x - 1, z)] = 2;
  }

  // Keep the 4×4 footprints of both starting Town Centers clear.
  for (const tx0 of [TC_TX, size - TC_TX - TC_SIZE]) {
    for (let z = TC_TZ; z < TC_TZ + TC_SIZE; z++) {
      for (let x = tx0; x < tx0 + TC_SIZE; x++) {
        occupied.add(key(x, z));
        terrain[key(x, z)] = 2;
      }
    }
  }

  const addNode = (kind: ResourceNodeKind, tx: number, tz: number, mirrored: boolean) => {
    if (!inside(tx, tz) || !isClear(tx, tz)) return false;
    const spec = NODE_SPECS[kind];
    const place = (x: number, z: number) => {
      const id = nodes.length + 1;
      nodes.push(makeNode(id, kind, x, z, Math.floor(rng.next() * 3)));
      occupied.add(key(x, z));
      if (spec.kind !== 'berry') tiles[key(x, z)] = 1;
    };
    place(tx, tz);
    if (mirrored) {
      const mx = size - 1 - tx;
      if (mx !== tx && isClear(mx, tz)) place(mx, tz);
    }
    return true;
  };

  // Starting berry patches — close, safe and mirrored.
  const berryOffsets: Vec2[] = [
    { x: 4, z: 27 },
    { x: 6, z: 25 },
    { x: 15, z: 27 },
    { x: 16, z: 36 },
    { x: 7, z: 39 },
    { x: 5, z: 35 },
    { x: 13, z: 40 },
  ];
  for (const point of berryOffsets) addNode('berry', point.x, point.z, true);
  // A second, smaller patch near each expansion lane.
  for (const point of [
    { x: 20, z: 21 },
    { x: 21, z: 22 },
    { x: 22, z: 21 },
  ]) {
    addNode('berry', point.x, point.z, true);
  }

  // Safe gold and stone near both bases.
  for (const point of [
    { x: 16, z: 33 },
    { x: 4, z: 24 },
  ]) {
    addNode('gold', point.x, point.z, true);
  }
  for (const point of [
    { x: 16, z: 38 },
    { x: 3, z: 37 },
  ]) {
    addNode('stone', point.x, point.z, true);
  }

  // Contested center deposits.
  for (const point of [
    { x: 28, z: 23 },
    { x: 29, z: 24 },
    { x: 31, z: 41 },
    { x: 34, z: 40 },
  ]) {
    addNode('gold', point.x, point.z, true);
  }
  for (const point of [
    { x: 30, z: 19 },
    { x: 33, z: 20 },
    { x: 30, z: 44 },
  ]) {
    addNode('stone', point.x, point.z, true);
  }

  // Expand safe lumber pockets near both starting positions.
  const forceGrove = (cx: number, cz: number, count: number, oakChance = 0.28) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 30) {
      const angle = rng.next() * Math.PI * 2;
      const radius = Math.sqrt(rng.next()) * 4.5;
      const tx = Math.round(cx + Math.cos(angle) * radius);
      const tz = Math.round(cz + Math.sin(angle) * radius);
      if (isClear(tx, tz)) {
        addNode(rng.chance(oakChance) ? 'tree_oak' : 'tree_pine', tx, tz, true);
        placed++;
      }
    }
  };
  forceGrove(18, 22, 16);
  forceGrove(18, 43, 15);
  forceGrove(24, 32, 12);
  forceGrove(8, 49, 12);

  // Ambient forests on the left half (mirrored to the right).
  let clusterAttempts = 0;
  while (nodes.filter((n) => n.kind.startsWith('tree')).length < 250 && clusterAttempts < 120) {
    clusterAttempts++;
    const cx = rng.range(2, 30);
    const cz = rng.range(2, 61);
    if (Math.hypot(cx - 10, cz - 32) < 13 || Math.hypot(cx - 54, cz - 32) < 13) continue;
    if (Math.abs(cz - 32) < 4 && cx > 13 && cx < 30) continue;
    if (cx > 25 && cx < 32 && cz > 15 && cz < 48) continue;
    const count = rng.int(9, 20);
    for (let i = 0; i < count; i++) {
      const angle = rng.next() * Math.PI * 2;
      const radius = Math.pow(rng.next(), 0.7) * rng.range(2.4, 5);
      const tx = Math.round(cx + Math.cos(angle) * radius);
      const tz = Math.round(cz + Math.sin(angle) * radius);
      if (isClear(tx, tz)) {
        addNode(rng.chance(0.24) ? 'tree_oak' : 'tree_pine', tx, tz, true);
      }
    }
  }

  // A few decorative edge rocks, also mirrored.
  for (const point of [
    { x: 3, z: 12 },
    { x: 27, z: 9 },
    { x: 9, z: 58 },
    { x: 23, z: 55 },
  ]) {
    addNode('stone', point.x, point.z, true);
  }

  return {
    type: 'classic',
    seed,
    size,
    tiles,
    heights,
    terrain,
    nodes,
    starts: [{ x: 10, z: 32 }, { x: 54, z: 32 }],
    halls: [{ tx: TC_TX, tz: TC_TZ }, { tx: size - TC_TX - TC_SIZE, tz: TC_TZ }],
  };
}

export function mapTileIndex(map: SkirmishMap, tx: number, tz: number): number {
  return tz * map.size + tx;
}

export function mapTileAt(map: SkirmishMap, tx: number, tz: number): number {
  if (tx < 0 || tz < 0 || tx >= map.size || tz >= map.size) return 1;
  return map.tiles[mapTileIndex(map, tx, tz)] ?? 0;
}

export function treeCount(map: SkirmishMap): number {
  return map.nodes.filter((node) => node.resource === 'wood').length;
}

const PLATEAU = 2.6;
export const WATER_LEVEL = -0.42;

/** River, highland, lakes, forest and meadow: every feature is mirrored through the centre, so both sides get the same land. */
function wildMap(seed: number, type: MapType): SkirmishMap {
  for (let attempt = 0; ; attempt++) {
    const map = tryWildMap(seed, type, seed + attempt * 7919);
    const grid = map.tiles.map((value) => (value ? 1 : 0));
    const path = findPath(grid, GRID_SIZE, map.starts[0]!.x + 4, map.starts[0]!.z, map.starts[1]!.x - 4, map.starts[1]!.z);
    if (path.length > 0 || attempt > 12) return map;
  }
}

function tryWildMap(seed: number, type: MapType, roll: number): SkirmishMap {
  const rng = new Rng(roll ^ 0x5bd1e995);
  const N = GRID_SIZE;
  const tiles = new Uint8Array(N * N);
  const heights = new Float32Array(N * N);
  const terrain = new Uint8Array(N * N);
  const nodes: ResourceNode[] = [];
  const reserved = new Uint8Array(N * N);
  const at = (x: number, z: number) => z * N + x;
  const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N;
  const both = (x: number, z: number, fn: (index: number, x: number, z: number) => void) => {
    if (inside(x, z)) fn(at(x, z), x, z);
    if (inside(N - 1 - x, N - 1 - z)) fn(at(N - 1 - x, N - 1 - z), N - 1 - x, N - 1 - z);
  };
  const base = { x: 10, z: 32 };
  const baseDistance = (x: number, z: number) =>
    Math.min(Math.hypot(x + 0.5 - base.x, z + 0.5 - base.z), Math.hypot(x + 0.5 - (N - base.x), z + 0.5 - (N - base.z)));
  /** Noise with the same value on the mirrored tile. */
  const even = (x: number, z: number, f: number, k: number) =>
    (fbm(x * f, z * f, roll + k) + fbm((N - 1 - x) * f, (N - 1 - z) * f, roll + k)) / 2;

  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const calm = clamp((baseDistance(x, z) - 5) / 7, 0, 1);
      heights[at(x, z)] = (even(x, z, 0.07, 1) - 0.5) * (type === 'highland' ? 1.8 : 1.3) * calm;
      terrain[at(x, z)] = even(x, z, 0.09, 211) > 0.55 ? 1 : 0;
    }
  }

  const water = (x: number, z: number) => {
    const i = at(x, z);
    terrain[i] = 3;
    tiles[i] = 2;
    heights[i] = -1.15;
  };
  if (type === 'river') {
    const phase = rng.range(0, 6.28);
    const swing = rng.range(3.5, 6);
    // An odd function of the distance from the middle keeps the two banks alike.
    const centre = (z: number) => {
      const t = z - 31.5;
      return 31.5 + Math.sin(t * 0.13) * swing + Math.sin(t * 0.31) * 1.3 * Math.cos(phase);
    };
    const fords = [31.5 - rng.range(15, 19), 31.5];
    for (let z = 0; z < N; z++) {
      const half = 2.1 + Math.abs(Math.sin((z - 31.5) * 0.21)) * 0.9;
      const ford = fords.some((f) => Math.abs(z - f) < 2.1 || Math.abs(N - 1 - z - f) < 2.1);
      for (let x = 0; x < N; x++) {
        if (Math.abs(x - centre(z)) >= half) continue;
        if (ford) {
          terrain[at(x, z)] = 4;
          heights[at(x, z)] = -0.58;
        } else water(x, z);
      }
    }
  }
  if (type === 'lakes' || type === 'meadow') {
    const lakes = type === 'lakes'
      ? [{ x: 31.5, z: 31.5, r: rng.range(5.5, 7) }, { x: rng.range(20, 26), z: rng.range(9, 14), r: rng.range(4, 5.5) }, { x: rng.range(6, 12), z: rng.range(53, 57), r: rng.range(3, 4.5) }]
      : [{ x: rng.range(24, 30), z: rng.range(10, 16), r: rng.range(2.6, 3.8) }];
    for (const lake of lakes) {
      for (let z = 0; z < N; z++) {
        for (let x = 0; x < N; x++) {
          const dx = x - lake.x;
          const dz = z - lake.z;
          const wobble = 1 + (even(x, z, 0.16, 31) - 0.5) * 0.9;
          if (Math.hypot(dx, dz * 1.15) < lake.r * wobble && baseDistance(x, z) > 11) both(x, z, (_, px, pz) => water(px, pz));
        }
      }
    }
  }
  if (type === 'highland') {
    const hills = [
      { x: rng.range(22, 26), z: rng.range(12, 16), r: rng.range(7, 8.5) },
      { x: rng.range(24, 28), z: rng.range(43, 47), r: rng.range(5, 6) },
    ];
    const level = new Uint8Array(N * N);
    for (const hill of hills)
      for (let z = 1; z < N - 1; z++)
        for (let x = 1; x < N - 1; x++) {
          const angle = Math.atan2(z - hill.z, x - hill.x);
          const edge = hill.r * (1 + 0.16 * Math.sin(angle * 3 + hill.x) + 0.1 * Math.sin(angle * 5 + hill.z));
          if (Math.hypot(x - hill.x, z - hill.z) < edge && baseDistance(x, z) > 11.5) both(x, z, (i) => (level[i] = 1));
        }
    const ramp = new Float32Array(N * N).fill(-1);
    for (const hill of hills)
      for (const aim of [Math.atan2(base.z - hill.z, base.x - hill.x), Math.atan2(31.5 - hill.z, 31.5 - hill.x + 3), Math.atan2(base.z - hill.z, base.x - hill.x) + 2.6]) {
        const dx = Math.cos(aim);
        const dz = Math.sin(aim);
        let edge = 0;
        while (edge < 14 && inside(Math.round(hill.x + dx * edge), Math.round(hill.z + dz * edge)) && level[at(Math.round(hill.x + dx * edge), Math.round(hill.z + dz * edge))]) edge += 0.25;
        for (let z = 0; z < N; z++)
          for (let x = 0; x < N; x++) {
            const along = (x - hill.x) * dx + (z - hill.z) * dz;
            const across = Math.abs(-(x - hill.x) * dz + (z - hill.z) * dx);
            if (across < 1.9 && along > edge - 2.6 && along < edge + 3.2) both(x, z, (i) => (ramp[i] = Math.max(ramp[i]!, clamp((edge + 2.4 - along) / 4.6, 0, 1))));
          }
      }
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = at(x, z);
        if (ramp[i]! >= 0) {
          heights[i] = PLATEAU * ramp[i]!;
          terrain[i] = 6;
        } else if (level[i]) heights[i] = PLATEAU + heights[i]! * 0.15;
        else {
          let foot = false;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (inside(x + dx, z + dz) && level[at(x + dx, z + dz)] && ramp[at(x + dx, z + dz)]! < 0) foot = true;
          if (foot) {
            terrain[i] = 5;
            tiles[i] = 2;
          }
          heights[i]! *= 0.4;
        }
      }
  }

  // Worn paths: from each keep to the middle and around the clearing.
  const dirt = (x: number, z: number, radius: number) => {
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        if (Math.hypot(dx, dz) <= radius) both(Math.round(x) + dx, Math.round(z) + dz, (i) => {
          if (terrain[i]! < 3) terrain[i] = 2;
          reserved[i] = 1;
        });
  };
  for (let t = 0; t <= 1; t += 0.02) dirt(base.x + 3 + (31.5 - base.x - 3) * t, base.z + Math.sin(t * 5 + roll) * 1.6 * (1 - t), 1.1);
  for (let a = 0; a < 6.28; a += 0.2) dirt(base.x + Math.cos(a) * 3.1, base.z + Math.sin(a) * 3.1, 1);

  for (const tx0 of [TC_TX, N - TC_TX - TC_SIZE])
    for (let z = TC_TZ - 1; z < TC_TZ + TC_SIZE + 1; z++) for (let x = tx0 - 1; x < tx0 + TC_SIZE + 1; x++) reserved[at(x, z)] = 1;

  const free = (x: number, z: number) => inside(x, z) && !tiles[at(x, z)] && !reserved[at(x, z)] && terrain[at(x, z)]! < 3;
  const add = (kind: ResourceNodeKind, x: number, z: number): boolean => {
    x = Math.round(x);
    z = Math.round(z);
    if (!free(x, z) || !free(N - 1 - x, N - 1 - z) || (x === N - 1 - x && z === N - 1 - z)) return false;
    const variant = rng.int(0, 2);
    both(x, z, (i, px, pz) => {
      nodes.push(makeNode(nodes.length + 1, kind, px, pz, variant));
      tiles[i] = 1;
    });
    return true;
  };
  const patch = (kind: ResourceNodeKind, x: number, z: number, count: number, spread: number) => {
    for (let placed = 0, guard = 0; placed < count && guard < count * 40; guard++) {
      const a = rng.range(0, 6.28);
      const r = Math.sqrt(rng.next()) * (spread + guard * 0.02);
      if (add(kind, x + Math.cos(a) * r, z + Math.sin(a) * r)) placed++;
    }
  };
  const around = (angle: number, radius: number) => ({ x: base.x + Math.cos(angle) * radius, z: base.z + Math.sin(angle) * radius });
  // Near each keep: berries, gold, stone, two woods. Directions vary, distances do not.
  const turn = rng.pick([0, 1]) ? 1 : -1;
  let spot = around(turn * rng.range(0.9, 1.2), 7);
  patch('berry', spot.x, spot.z, 6, 1.7);
  spot = around(-turn * rng.range(0.75, 1.0), 7.5);
  patch('gold', spot.x, spot.z, 3, 1.3);
  spot = around(-turn * rng.range(1.75, 2.1), 7.5);
  patch('stone', spot.x, spot.z, 3, 1.3);
  const trees = (x: number, z: number, count: number, spread: number) => {
    for (let placed = 0, guard = 0; placed < count && guard < count * 12; guard++) {
      const a = rng.range(0, 6.28);
      const r = Math.pow(rng.next(), 0.7) * spread;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const cold = fbm(px * 0.05, pz * 0.05, roll + 91);
      const kind: ResourceNodeKind = rng.chance(0.16) ? 'tree_birch' : cold > 0.5 !== rng.chance(0.14) ? 'tree_pine' : 'tree_oak';
      if (add(kind, px, pz)) placed++;
    }
  };
  spot = around(turn * rng.range(1.9, 2.4), 9);
  trees(spot.x, spot.z, 18, 3.6);
  spot = around(-turn * rng.range(0.05, 0.25), 13);
  trees(spot.x, spot.z + turn * 4, 14, 3.2);
  // Farther out: second berries and richer deposits worth fighting for.
  patch('berry', 21 + rng.range(-2, 2), turn > 0 ? 52 : 11, 4, 1.6);
  patch('gold', 27 + rng.range(-2, 2), 31.5 + turn * rng.range(9, 12), 3, 1.5);
  patch('stone', 25 + rng.range(-2, 2), 31.5 - turn * rng.range(10, 13), 3, 1.5);
  patch('gold', 12 + rng.range(-3, 3), 31.5 - turn * rng.range(20, 23), 2, 1.4);
  patch('stone', 9 + rng.range(-3, 3), 31.5 + turn * rng.range(20, 23), 2, 1.4);

  const wanted = type === 'forest' ? 400 : type === 'meadow' ? 190 : 230;
  for (let guard = 0; guard < 160 && nodes.length < wanted; guard++) {
    const x = rng.range(1, N - 2);
    const z = rng.range(1, N - 2);
    if (baseDistance(x, z) < (type === 'forest' ? 11 : 13)) continue;
    trees(x, z, rng.int(6, type === 'forest' ? 20 : 14), rng.range(2.2, type === 'forest' ? 5 : 4));
  }

  return {
    type, seed, size: N, tiles, heights, terrain, nodes,
    starts: [{ ...base }, { x: N - base.x, z: N - base.z }],
    halls: [{ tx: TC_TX, tz: TC_TZ }, { tx: N - TC_TX - TC_SIZE, tz: TC_TZ }],
  };
}

/** The four places a tile falls on when the land is turned by quarters. */
function* turns(N: number, x: number, z: number): Generator<[number, number]> {
  for (let i = 0; i < 4; i++) {
    yield [x, z];
    [x, z] = [N - 1 - z, x];
  }
}

/** Large lands: four equal corners, each a quarter turn from the next. */
function wideMap(seed: number, type: MapType, size: MapSize, players: number): SkirmishMap {
  for (let attempt = 0; ; attempt++) {
    const map = tryWideMap(seed, type, size, players, seed + attempt * 7919);
    if (attempt > 12) return map;
    const grid = map.tiles.map((value) => (value ? 1 : 0));
    const [from, ...others] = map.starts;
    const door = (at: Vec2) => ({ x: at.x + Math.sign(size / 2 - at.x) * 4, z: at.z + Math.sign(size / 2 - at.z) * 4 });
    const a = door(from!);
    if (others.map(door).every((b) => findPath(grid, size, a.x, a.z, b.x, b.z).length > 0)) return map;
  }
}

function tryWideMap(seed: number, type: MapType, N: MapSize, players: number, roll: number): SkirmishMap {
  const rng = new Rng(roll ^ 0x3c6ef372);
  const tiles = new Uint8Array(N * N);
  const heights = new Float32Array(N * N);
  const terrain = new Uint8Array(N * N);
  const nodes: ResourceNode[] = [];
  const reserved = new Uint8Array(N * N);
  const half = N / 2;
  const at = (x: number, z: number) => z * N + x;
  const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N;
  const each = (x: number, z: number, fn: (index: number, x: number, z: number) => void) => {
    if (inside(x, z)) for (const [px, pz] of turns(N, x, z)) fn(at(px, pz), px, pz);
  };
  const corner = Math.round(N * 0.17);
  const base = { x: corner, z: corner };
  const bases = [base, { x: N - corner, z: corner }, { x: N - corner, z: N - corner }, { x: corner, z: N - corner }];
  const baseDistance = (x: number, z: number) => Math.min(...bases.map((b) => Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z)));
  /** Noise with the same value on the four tiles that correspond; the mean of four is flatter, so it is stretched. */
  const even = (x: number, z: number, f: number, k: number) => {
    let sum = 0;
    for (const [px, pz] of turns(N, x, z)) sum += fbm(px * f, pz * f, roll + k);
    return (sum / 4 - 0.48) * 1.5 + 0.48;
  };

  for (let z = 0; z < half; z++)
    for (let x = 0; x < half; x++) {
      const height = (even(x, z, 0.07, 1) - 0.5) * (type === 'highland' ? 1.8 : 1.4) * clamp((baseDistance(x, z) - 5) / 7, 0, 1);
      const lush = even(x, z, 0.09, 211) > 0.55 ? 1 : 0;
      each(x, z, (i) => {
        heights[i] = height;
        terrain[i] = lush;
      });
    }

  const water = (i: number) => {
    terrain[i] = 3;
    tiles[i] = 2;
    heights[i] = -1.15;
  };
  /** Where the roads between neighbours cross the axes, measured from the middle. */
  const crossing = N * 0.265;
  if (type === 'river') {
    const swing = rng.range(3.5, 6);
    const ripple = rng.range(-1.3, 1.3);
    const fords: number[] = [];
    for (let z = 0; z < N; z++) {
      const t = z - half + 0.5;
      const centre = half - 0.5 + Math.sin(t * 0.13) * swing + Math.sin(t * 0.31) * ripple;
      const width = 2.2 + Math.abs(Math.sin(t * 0.21)) * 1.1;
      const ford = Math.abs(t) < 4.5 || Math.abs(Math.abs(t) - crossing) < 2.6;
      for (let x = 0; x < N; x++) if (Math.abs(x - centre) < width) each(x, z, (i) => (ford ? fords.push(i) : water(i)));
    }
    for (const i of fords) {
      terrain[i] = 4;
      tiles[i] = 0;
      heights[i] = -0.58;
    }
  }
  if (type === 'lakes' || type === 'meadow') {
    const lakes = type === 'lakes'
      ? [{ x: half - 0.5, z: half - 0.5, r: rng.range(6, 8) }, { x: half + rng.range(-3, 3), z: N * 0.09, r: rng.range(5, 7) }, { x: N * rng.range(0.38, 0.42), z: N * rng.range(0.33, 0.37), r: rng.range(3.6, 4.8) }]
      : [{ x: N * rng.range(0.36, 0.44), z: N * rng.range(0.08, 0.14), r: rng.range(3, 4.4) }];
    for (const lake of lakes)
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++)
          if (Math.hypot(x - lake.x, (z - lake.z) * 1.1) < lake.r * (1 + (even(x, z, 0.16, 31) - 0.5) * 0.9) && baseDistance(x, z) > 11.5) each(x, z, water);
  }
  if (type === 'highland') {
    const hills = [
      { x: half + rng.range(-2, 2), z: N * 0.15, r: rng.range(7, 8.5) },
      { x: N * rng.range(0.35, 0.37), z: N * rng.range(0.41, 0.43), r: rng.range(5.2, 6.2) },
    ];
    const level = new Uint8Array(N * N);
    const ramp = new Float32Array(N * N).fill(-1);
    for (const hill of hills)
      for (let z = 1; z < N - 1; z++)
        for (let x = 1; x < N - 1; x++) {
          const angle = Math.atan2(z - hill.z, x - hill.x);
          const edge = hill.r * (1 + 0.16 * Math.sin(angle * 3 + hill.x) + 0.1 * Math.sin(angle * 5 + hill.z));
          if (Math.hypot(x - hill.x, z - hill.z) < edge && baseDistance(x, z) > 11.5) each(x, z, (i) => (level[i] = 1));
        }
    for (const hill of hills)
      for (const goal of [base, bases[1]!, { x: half, z: half }]) {
        const aim = Math.atan2(goal.z - hill.z, goal.x - hill.x);
        const dx = Math.cos(aim);
        const dz = Math.sin(aim);
        let edge = 0;
        while (edge < 16 && inside(Math.round(hill.x + dx * edge), Math.round(hill.z + dz * edge)) && level[at(Math.round(hill.x + dx * edge), Math.round(hill.z + dz * edge))]) edge += 0.25;
        for (let z = 0; z < N; z++)
          for (let x = 0; x < N; x++) {
            const along = (x - hill.x) * dx + (z - hill.z) * dz;
            const across = Math.abs(-(x - hill.x) * dz + (z - hill.z) * dx);
            if (across < 1.9 && along > edge - 2.6 && along < edge + 3.2) each(x, z, (i) => (ramp[i] = Math.max(ramp[i]!, clamp((edge + 2.4 - along) / 4.6, 0, 1))));
          }
      }
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = at(x, z);
        if (ramp[i]! >= 0) {
          heights[i] = PLATEAU * ramp[i]!;
          terrain[i] = 6;
        } else if (level[i]) heights[i] = PLATEAU + heights[i]! * 0.15;
        else {
          let foot = false;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (inside(x + dx, z + dz) && level[at(x + dx, z + dz)] && ramp[at(x + dx, z + dz)]! < 0) foot = true;
          if (foot) {
            terrain[i] = 5;
            tiles[i] = 2;
          }
          heights[i]! *= 0.4;
        }
      }
  }

  // Worn paths: from each keep to the middle, to its neighbours and around the clearing.
  const dirt = (x: number, z: number, radius: number) => {
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        if (Math.hypot(dx, dz) <= radius) each(Math.round(x) + dx, Math.round(z) + dz, (i) => {
          if (terrain[i]! < 3) terrain[i] = 2;
          reserved[i] = 1;
        });
  };
  const steps = N * 1.5;
  for (let n = 0; n <= steps; n++) {
    const t = n / steps;
    const sway = Math.sin(t * 7 + roll) * 2.2 * Math.sin(t * Math.PI);
    dirt(base.x + 2 + (half - base.x - 2) * t + sway, base.z + 2 + (half - base.z - 2) * t - sway, 1.1);
    const u = 1 - t;
    dirt(u * u * base.x + 2 * u * t * half + t * t * (N - base.x), (u * u + t * t) * base.z + 2 * u * t * (N - 2 * crossing - base.z), 1.1);
  }
  for (let a = 0; a < 6.28; a += 0.2) dirt(base.x + Math.cos(a) * 3.1, base.z + Math.sin(a) * 3.1, 1);
  for (let z = base.z - 3; z < base.z + 3; z++) for (let x = base.x - 3; x < base.x + 3; x++) each(x, z, (i) => (reserved[i] = 1));

  const free = (i: number) => !tiles[i] && !reserved[i] && terrain[i]! < 3;
  const add = (kind: ResourceNodeKind, x: number, z: number): boolean => {
    x = Math.round(x);
    z = Math.round(z);
    if (!inside(x, z)) return false;
    // The four corresponding tiles are always different: the land has an even side.
    let good = true;
    each(x, z, (i) => (good &&= free(i)));
    if (!good) return false;
    const variant = rng.int(0, 2);
    each(x, z, (i, px, pz) => {
      nodes.push(makeNode(nodes.length + 1, kind, px, pz, variant));
      tiles[i] = 1;
    });
    return true;
  };
  const patch = (kind: ResourceNodeKind, spot: Vec2, count: number, spread: number) => {
    for (let placed = 0, guard = 0; placed < count && guard < count * 60; guard++) {
      const a = rng.range(0, 6.28);
      const r = Math.sqrt(rng.next()) * (spread + guard * 0.03);
      if (add(kind, spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r)) placed++;
    }
  };
  const trees = (x: number, z: number, count: number, spread: number) => {
    for (let placed = 0, guard = 0; placed < count && guard < count * 12; guard++) {
      const a = rng.range(0, 6.28);
      const r = Math.pow(rng.next(), 0.7) * spread;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const cold = fbm(px * 0.05, pz * 0.05, roll + 91);
      const kind: ResourceNodeKind = rng.chance(0.16) ? 'tree_birch' : cold > 0.5 !== rng.chance(0.14) ? 'tree_pine' : 'tree_oak';
      if (add(kind, px, pz)) placed++;
    }
  };
  /** From the keep; angle 0 looks at the middle. */
  const around = (angle: number, radius: number): Vec2 => ({ x: base.x + Math.cos(angle + Math.PI / 4) * radius, z: base.z + Math.sin(angle + Math.PI / 4) * radius });
  const turn = rng.pick([0, 1]) ? 1 : -1;
  patch('berry', around(turn * rng.range(0.9, 1.2), 7), 6, 1.7);
  patch('gold', around(-turn * rng.range(0.75, 1.0), 7.5), 3, 1.3);
  patch('stone', around(-turn * rng.range(1.75, 2.1), 7.5), 3, 1.3);
  let spot = around(turn * rng.range(1.9, 2.4), 9);
  trees(spot.x, spot.z, 18, 3.6);
  spot = around(-turn * rng.range(0.25, 0.4), 13);
  trees(spot.x, spot.z, 16, 3.2);
  // Farther out, for whoever opens a second front: in reach of one keep first, then on disputed ground.
  const far = N / 128;
  patch('berry', around(turn * rng.range(0.55, 0.8), 19 * far + 3), 5, 1.6);
  patch('gold', around(-turn * rng.range(0.5, 0.7), 20 * far + 3), 4, 1.5);
  patch('stone', around(turn * rng.range(0.2, 0.35), 21 * far + 3), 3, 1.5);
  patch('gold', around(turn * rng.range(0.1, 0.2), 38 * far), 4, 1.6);
  patch('stone', around(-turn * rng.range(0.15, 0.3), 36 * far), 3, 1.6);
  patch('berry', { x: half + turn * rng.range(5, 8), z: N * 0.3 }, 4, 1.6);
  patch('gold', { x: half - turn * rng.range(5, 8), z: N * 0.06 + 2 }, 3, 1.5);

  const wanted = (type === 'forest' ? 400 : type === 'meadow' || type === 'classic' ? 200 : 240) * (N / 64) ** 2 * 0.85;
  for (let guard = 0; guard < 500 && nodes.length < wanted; guard++) {
    const x = rng.range(1, N - 2);
    const z = rng.range(1, N - 2);
    if (baseDistance(x, z) < (type === 'forest' ? 11 : 13)) continue;
    trees(x, z, rng.int(6, type === 'forest' ? 20 : 14), rng.range(2.2, type === 'forest' ? 5 : 4));
  }

  // Two begin at opposite corners, three leave one corner empty and the player never sits between the two rivals, where nobody lasts; which corner is ours changes from land to land.
  const order = players === 2 ? [0, 2] : players === 3 ? [[0, 1, 2], [0, 2, 3]][(seed >>> 3) % 2]! : [0, 1, 2, 3];
  const starts = order.map((i) => ({ ...bases[(i + seed) % 4]! }));
  return { type, seed, size: N, tiles, heights, terrain, nodes, starts, halls: starts.map((b) => ({ tx: b.x - TC_SIZE / 2, tz: b.z - TC_SIZE / 2 })) };
}

/** Ground height in metres at a point given in tiles; steep steps stay steep instead of becoming slopes. */
export function groundHeight(map: SkirmishMap, x: number, z: number): number {
  const N = map.size;
  const fx = clamp(x - 0.5, 0, N - 1.001);
  const fz = clamp(z - 0.5, 0, N - 1.001);
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const i = z0 * N + x0;
  const a = map.heights[i]!;
  const b = map.heights[i + 1]!;
  const c = map.heights[i + N]!;
  const d = map.heights[i + N + 1]!;
  let u = fx - x0;
  let v = fz - z0;
  if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.5) {
    u = clamp((u - 0.28) / 0.44, 0, 1);
    v = clamp((v - 0.28) / 0.44, 0, 1);
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
  }
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
