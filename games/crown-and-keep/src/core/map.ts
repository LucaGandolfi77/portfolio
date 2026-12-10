import { GRID_SIZE } from './config';
import { Rng, clamp } from './math';
import type { ResourceNode, ResourceNodeKind, ResourceType, SkirmishMap, Vec2 } from './types';

interface NodeSpec {
  kind: ResourceNodeKind;
  resource: ResourceType;
  amount: number;
  radius: number;
}

const NODE_SPECS: Record<ResourceNodeKind, NodeSpec> = {
  tree_pine: { kind: 'tree_pine', resource: 'wood', amount: 100, radius: 0.44 },
  tree_oak: { kind: 'tree_oak', resource: 'wood', amount: 110, radius: 0.5 },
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

/**
 * Builds a fair, point-symmetric 64×64 skirmish map. Every gameplay-relevant
 * feature is generated once on the left half and mirrored across x = N-1-x.
 * A guaranteed central corridor plus two side lanes keeps A* routing healthy.
 */
export function generateMap(seed: number): SkirmishMap {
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
      nodes.push({
        id,
        kind,
        resource: spec.resource,
        x: x + 0.5,
        z: z + 0.5,
        amount: spec.amount,
        maxAmount: spec.amount,
        radius: spec.radius,
        tx: x,
        tz: z,
        variant: Math.floor(rng.next() * 3),
        depleted: false,
        reservedBy: -1,
      });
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
    seed,
    size,
    tiles,
    heights,
    terrain,
    nodes,
    playerStart: { x: 10, z: 32 },
    aiStart: { x: 54, z: 32 },
    playerTownCenter: { tx: TC_TX, tz: TC_TZ },
    aiTownCenter: { tx: size - TC_TX - TC_SIZE, tz: TC_TZ },
  };
}

export function mapTileIndex(tx: number, tz: number): number {
  return tz * GRID_SIZE + tx;
}

export function mapTileAt(map: SkirmishMap, tx: number, tz: number): number {
  if (tx < 0 || tz < 0 || tx >= map.size || tz >= map.size) return 1;
  return map.tiles[mapTileIndex(tx, tz)] ?? 0;
}

export function treeCount(map: SkirmishMap): number {
  return map.nodes.filter((node) => node.resource === 'wood').length;
}
