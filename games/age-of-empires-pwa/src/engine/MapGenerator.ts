import { MAP_SIZE } from '../data/gameData';
import { MapData, ResourceNode, ResourceNodeKind, ResourceType } from '../types/rts';

/** Mulberry32 deterministic PRNG */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2D(xi, zi, seed);
  const b = hash2D(xi + 1, zi, seed);
  const c = hash2D(xi, zi + 1, seed);
  const d = hash2D(xi + 1, zi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export interface GeneratedSkirmishMap {
  map: MapData;
  resources: ResourceNode[];
  playerSpawn: { tileX: number; tileZ: number };
  aiSpawn: { tileX: number; tileZ: number };
}

export function generateSkirmishMap(seed: number, startEntityId = 1000): GeneratedSkirmishMap {
  const width = MAP_SIZE;
  const height = MAP_SIZE;
  const heights = new Float32Array(width * height);
  const biomes = new Uint8Array(width * height);
  const rng = createRng(seed);

  const playerSpawn = { tileX: 10, tileZ: 48 };
  const aiSpawn = { tileX: 50, tileZ: 12 };

  // Symmetric heightfield + biome variation
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      // Symmetrize noise across the map center so both players have fair terrain
      const sx = x < width / 2 ? x : width - 1 - x;
      const sz = x < width / 2 ? z : height - 1 - z;
      const n1 = smoothNoise(sx * 0.09, sz * 0.09, seed);
      const n2 = smoothNoise(sx * 0.22, sz * 0.22, seed + 17);
      let h = (n1 * 0.7 + n2 * 0.3) * 0.65;

      // Flatten around both Town Centers for clean base building
      const dPlayer = Math.hypot(x - (playerSpawn.tileX + 2), z - (playerSpawn.tileZ + 2));
      const dAi = Math.hypot(x - (aiSpawn.tileX + 2), z - (aiSpawn.tileZ + 2));
      const dCenter = Math.hypot(x - width / 2, z - height / 2);
      if (dPlayer < 9 || dAi < 9) {
        h *= 0.25;
      }

      const idx = z * width + x;
      heights[idx] = h;

      if (dPlayer < 5.5 || dAi < 5.5) {
        biomes[idx] = 2; // packed earth around starting TC
      } else if (dCenter < 7.5) {
        biomes[idx] = 3; // rocky contested plateau in center
      } else if (n1 > 0.57) {
        biomes[idx] = 1; // lush meadow
      } else {
        biomes[idx] = 0; // classic grass
      }
    }
  }

  const occupied = new Uint8Array(width * height);
  const resources: ResourceNode[] = [];
  let nextId = startEntityId;

  const markClearZone = (cx: number, cz: number, radius: number) => {
    for (let z = Math.max(0, Math.floor(cz - radius)); z <= Math.min(height - 1, Math.ceil(cz + radius)); z++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(width - 1, Math.ceil(cx + radius)); x++) {
        if (Math.hypot(x - cx, z - cz) <= radius) {
          occupied[z * width + x] = 2; // reserved clear
        }
      }
    }
  };

  // Keep spawn areas and diagonal rush corridor open
  markClearZone(playerSpawn.tileX + 2, playerSpawn.tileZ + 2, 7.5);
  markClearZone(aiSpawn.tileX + 2, aiSpawn.tileZ + 2, 7.5);

  const addResource = (tx: number, tz: number, kind: ResourceNodeKind, force = false): boolean => {
    if (tx < 2 || tz < 2 || tx >= width - 2 || tz >= height - 2) return false;
    const idx = tz * width + tx;
    if (!force && occupied[idx] !== 0) return false;
    if (force && occupied[idx] === 1) return false;

    occupied[idx] = 1;
    let resourceType: ResourceType = 'wood';
    let amount = 120;
    if (kind === 'berry_bush') {
      resourceType = 'food';
      amount = 150;
    } else if (kind === 'gold_mine') {
      resourceType = 'gold';
      amount = 750;
    } else if (kind === 'stone_quarry') {
      resourceType = 'stone';
      amount = 450;
    } else if (kind === 'oak_tree') {
      resourceType = 'wood';
      amount = 140;
    }

    resources.push({
      id: nextId++,
      kind,
      resourceType,
      tileX: tx,
      tileZ: tz,
      x: tx + 0.5,
      z: tz + 0.5,
      amount,
      maxAmount: amount,
      scale: 0.86 + rng() * 0.28,
      rotation: rng() * Math.PI * 2,
      depleted: false
    });
    return true;
  };

  const addSymmetricCluster = (
    baseX: number,
    baseZ: number,
    offsets: Array<[number, number]>,
    kind: ResourceNodeKind,
    force = true
  ) => {
    for (const [ox, oz] of offsets) {
      const px = baseX + ox;
      const pz = baseZ + oz;
      addResource(px, pz, kind, force);
      // Mirror across map center for fair skirmish symmetry
      const mx = width - 1 - px;
      const mz = height - 1 - pz;
      addResource(mx, mz, kind, force);
    }
  };

  // Starting Berry Bushes (5 each, close to TC)
  addSymmetricCluster(
    playerSpawn.tileX - 4,
    playerSpawn.tileZ - 2,
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1]
    ],
    'berry_bush'
  );

  // Starting Home Gold (5 nodes each)
  addSymmetricCluster(
    playerSpawn.tileX + 9,
    playerSpawn.tileZ + 5,
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 0]
    ],
    'gold_mine'
  );

  // Starting Home Stone (4 nodes each)
  addSymmetricCluster(
    playerSpawn.tileX - 3,
    playerSpawn.tileZ + 8,
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1]
    ],
    'stone_quarry'
  );

  // Secondary Expansion Gold (mid-flank)
  addSymmetricCluster(
    18,
    24,
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1]
    ],
    'gold_mine'
  );

  // Contested Central Rich Gold & Stone Mines
  const center = Math.floor(width / 2);
  const centralGold: Array<[number, number]> = [
    [-2, -1],
    [-1, -2],
    [1, 2],
    [2, 1],
    [0, 0],
    [-1, 1],
    [1, -1]
  ];
  for (const [ox, oz] of centralGold) {
    addResource(center + ox, center + oz, 'gold_mine', true);
  }
  const centralStone: Array<[number, number]> = [
    [-5, 4],
    [-4, 5],
    [5, -4],
    [4, -5]
  ];
  for (const [ox, oz] of centralStone) {
    addResource(center + ox, center + oz, 'stone_quarry', true);
  }

  // Clustered Symmetric Forests (~220+ trees for authentic AoE woodlines & instanced stress showcase)
  const forestCenters: Array<{ x: number; z: number; r: number; density: number }> = [
    { x: 5, z: 38, r: 4.5, density: 0.78 },  // Player safe back woodline
    { x: 18, z: 57, r: 4.8, density: 0.76 }, // Player south woodline
    { x: 6, z: 57, r: 4.5, density: 0.72 },  // SW corner forest
    { x: 9, z: 22, r: 5.0, density: 0.74 },  // West flank forest
    { x: 26, z: 46, r: 3.8, density: 0.65 }, // Mid-south grove
    { x: 6, z: 8, r: 5.5, density: 0.75 },   // NW corner forest
    { x: 25, z: 14, r: 4.2, density: 0.68 }  // North mid forest
  ];

  for (const grove of forestCenters) {
    for (let dz = -Math.ceil(grove.r); dz <= Math.ceil(grove.r); dz++) {
      for (let dx = -Math.ceil(grove.r); dx <= Math.ceil(grove.r); dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > grove.r) continue;
        const falloff = 1 - dist / (grove.r + 0.8);
        if (rng() < grove.density * (0.45 + falloff * 0.75)) {
          const tx = Math.floor(grove.x + dx);
          const tz = Math.floor(grove.z + dz);
          const kind: ResourceNodeKind = rng() > 0.42 ? 'pine_tree' : 'oak_tree';
          addResource(tx, tz, kind, false);
          // Mirror forest across map center
          const mx = width - 1 - tx;
          const mz = height - 1 - tz;
          addResource(mx, mz, kind, false);
        }
      }
    }
  }

  // Scatter a few straggler trees near each base (classic AoE opener!)
  addSymmetricCluster(
    playerSpawn.tileX + 5,
    playerSpawn.tileZ - 4,
    [
      [0, 0],
      [2, 1],
      [-2, -2],
      [5, -1]
    ],
    'oak_tree',
    true
  );

  return {
    map: { width, height, heights, biomes, seed },
    resources,
    playerSpawn,
    aiSpawn
  };
}
