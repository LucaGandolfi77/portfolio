import { MAP_SIZE, NODE_DEFS } from '../data/constants';
import type { NodeKind, ResourceNode } from '../data/types';
import { mulberry32 } from '../lib/math';

export interface World {
  size: number;
  blocked: Uint8Array;
  terrain: Uint8Array;
  heights: Float32Array;
  nodes: ResourceNode[];
  nodeAt: Int32Array;
  buildingAt: Int32Array;
  nextId: number;
}

export interface SpawnPoint { tx: number; tz: number; }

const TC_SIZE = 4;

export function tileIndex(size: number, tx: number, tz: number): number {
  return tz * size + tx;
}

export function heightAt(world: World, x: number, z: number): number {
  const s = world.size;
  const fx = Math.max(0, Math.min(s - 1.001, x));
  const fz = Math.max(0, Math.min(s - 1.001, z));
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const h00 = world.heights[z0 * s + x0] ?? 0;
  const h10 = world.heights[z0 * s + x0 + 1] ?? h00;
  const h01 = world.heights[(z0 + 1) * s + x0] ?? h00;
  const h11 = world.heights[(z0 + 1) * s + x0 + 1] ?? h10;
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

export function isWalkable(world: World, tx: number, tz: number): boolean {
  if (tx < 0 || tz < 0 || tx >= world.size || tz >= world.size) return false;
  return world.blocked[tz * world.size + tx] === 0;
}

export function nodeAtTile(world: World, tx: number, tz: number): ResourceNode | null {
  if (tx < 0 || tz < 0 || tx >= world.size || tz >= world.size) return null;
  const id = world.nodeAt[tz * world.size + tx] ?? -1;
  return id >= 0 ? world.nodes.find((n) => n.id === id) ?? null : null;
}

export function canPlaceBuilding(world: World, tx: number, tz: number, w: number, h: number): boolean {
  for (let z = tz; z < tz + h; z++) {
    for (let x = tx; x < tx + w; x++) {
      if (!isWalkable(world, x, z)) return false;
      if ((world.nodeAt[z * world.size + x] ?? -1) >= 0) return false;
    }
  }
  return true;
}

export function occupy(world: World, tx: number, tz: number, w: number, h: number, id: number): void {
  for (let z = tz; z < tz + h; z++) {
    for (let x = tx; x < tx + w; x++) {
      if (x < 0 || z < 0 || x >= world.size || z >= world.size) continue;
      world.blocked[z * world.size + x] = 1;
      world.buildingAt[z * world.size + x] = id;
    }
  }
}

export function vacate(world: World, tx: number, tz: number, w: number, h: number): void {
  for (let z = tz; z < tz + h; z++) {
    for (let x = tx; x < tx + w; x++) {
      if (x < 0 || z < 0 || x >= world.size || z >= world.size) continue;
      world.blocked[z * world.size + x] = 0;
      world.buildingAt[z * world.size + x] = -1;
    }
  }
}

function addNode(world: World, kind: NodeKind, tx: number, tz: number, rng: () => number): void {
  if (tx < 0 || tz < 0 || tx >= world.size || tz >= world.size) return;
  const idx = tz * world.size + tx;
  if (world.blocked[idx]) return;
  const def = NODE_DEFS[kind];
  const node: ResourceNode = {
    id: world.nextId++,
    kind,
    tx, tz,
    x: tx + 0.5,
    z: tz + 0.5,
    amount: def.amount,
    maxAmount: def.amount,
    variant: Math.floor(rng() * 4),
    rot: rng() * Math.PI * 2,
    dead: false
  };
  world.nodes.push(node);
  world.nodeAt[idx] = node.id;
  world.blocked[idx] = 1;
}

function clearNode(world: World, node: ResourceNode): void {
  node.dead = true;
  const idx = node.tz * world.size + node.tx;
  if (world.nodeAt[idx] === node.id) world.nodeAt[idx] = -1;
  if (world.buildingAt[idx] === -1) world.blocked[idx] = 0;
}

export function depleteNode(world: World, node: ResourceNode, amount: number): boolean {
  node.amount -= amount;
  if (node.amount <= 0) {
    node.amount = 0;
    clearNode(world, node);
    return true;
  }
  return false;
}

export function findNearestNode(world: World, kind: NodeKind, x: number, z: number, maxDist = 24): ResourceNode | null {
  let best: ResourceNode | null = null;
  let bestD = maxDist * maxDist;
  for (const n of world.nodes) {
    if (n.dead || n.kind !== kind) continue;
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function generateWorld(seed: number): { world: World; spawns: [SpawnPoint, SpawnPoint] } {
  const size = MAP_SIZE;
  const world: World = {
    size,
    blocked: new Uint8Array(size * size),
    terrain: new Uint8Array(size * size),
    heights: new Float32Array(size * size),
    nodes: [],
    nodeAt: new Int32Array(size * size).fill(-1),
    buildingAt: new Int32Array(size * size).fill(-1),
    nextId: 1
  };
  const rng = mulberry32(seed);
  const spawns: [SpawnPoint, SpawnPoint] = [
    { tx: 8, tz: size - 8 - TC_SIZE },
    { tx: size - 8 - TC_SIZE, tz: 8 }
  ];
  const centers = spawns.map((s) => ({ x: s.tx + TC_SIZE / 2, z: s.tz + TC_SIZE / 2 }));
  const mid = { x: size / 2, z: size / 2 };

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const h = 0.22 + Math.sin(x * 0.21) * 0.1 + Math.cos(z * 0.17) * 0.1 + Math.sin((x + z) * 0.08) * 0.12;
      world.heights[z * size + x] = Math.max(0, h);
      world.terrain[z * size + x] = 0;
    }
  }

  const farFromSpawns = (x: number, z: number, d: number): boolean =>
    centers.every((c) => Math.hypot(c.x - x, c.z - z) > d);

  // forest clusters, mirrored for fairness
  const clusters = 20;
  for (let i = 0; i < clusters; i++) {
    const cx = 4 + rng() * (size - 8);
    const cz = 4 + rng() * (size - 8);
    if (!farFromSpawns(cx, cz, 8)) continue;
    const radius = 1.4 + rng() * 2.4;
    const count = 5 + Math.floor(rng() * 11);
    for (let k = 0; k < count; k++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * radius;
      const x = Math.round(cx + Math.cos(a) * r);
      const z = Math.round(cz + Math.sin(a) * r);
      if (x < 1 || z < 1 || x >= size - 1 || z >= size - 1) continue;
      if (!farFromSpawns(x, z, 7)) continue;
      addNode(world, 'tree', x, z, rng);
      addNode(world, 'tree', size - 1 - x, size - 1 - z, rng);
    }
  }

  // starting resources: berries + gold + stone near each base, mirrored
  for (const [ox, oz] of [[-3, 4], [4, -3], [-2, -4]] as Array<[number, number]>) {
    const bx = Math.round(centers[0]!.x + ox);
    const bz = Math.round(centers[0]!.z + oz);
    addNode(world, 'berry', bx, bz, rng);
    addNode(world, 'berry', size - 1 - bx, size - 1 - bz, rng);
  }
  for (const [kind, dist] of [['gold', 9], ['stone', 11]] as Array<[NodeKind, number]>) {
    const a = rng() * Math.PI * 2;
    const bx = Math.round(centers[0]!.x + Math.cos(a) * dist);
    const bz = Math.round(centers[0]!.z + Math.sin(a) * dist);
    addNode(world, kind, bx, bz, rng);
    addNode(world, kind, size - 1 - bx, size - 1 - bz, rng);
  }

  // contested centre
  addNode(world, 'gold', Math.round(mid.x) - 2, Math.round(mid.z), rng);
  addNode(world, 'gold', Math.round(mid.x) + 2, Math.round(mid.z), rng);
  addNode(world, 'gold', Math.round(mid.x), Math.round(mid.z) - 2, rng);
  addNode(world, 'stone', Math.round(mid.x), Math.round(mid.z) + 3, rng);
  addNode(world, 'berry', Math.round(mid.x) - 3, Math.round(mid.z) + 3, rng);
  addNode(world, 'berry', Math.round(mid.x) + 3, Math.round(mid.z) - 3, rng);

  // clear the town-centre footprints
  for (const s of spawns) {
    for (let z = s.tz - 1; z <= s.tz + TC_SIZE; z++) {
      for (let x = s.tx - 1; x <= s.tx + TC_SIZE; x++) {
        if (x < 0 || z < 0 || x >= size || z >= size) continue;
        const idx = z * size + x;
        const nodeId = world.nodeAt[idx] ?? -1;
        if (nodeId >= 0) {
          const node = world.nodes.find((n) => n.id === nodeId);
          if (node) clearNode(world, node);
        }
        world.blocked[idx] = 0;
      }
    }
  }
  world.nodes = world.nodes.filter((n) => !n.dead);
  return { world, spawns };
}
