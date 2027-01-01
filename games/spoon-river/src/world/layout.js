/* Expanded Oak Hill Cemetery terrain heightfield, winding gravel avenues,
 * 15 sculpted Blender landmarks, 8 sittable stone benches, and collision bounds
 * accommodating all 246 monuments of Edgar Lee Masters' Spoon River Anthology.
 */
import { BENCHES, LANDMARKS, MONUMENTS, PATHS } from '../data/anthology.js';

export { BENCHES, LANDMARKS, PATHS };

export const WORLD_BOUNDS = { minX: -65, maxX: 65, minZ: -52.5, maxZ: 51.5 };
export const SPAWN_POS = { x: 0, z: 48.6, rotY: Math.PI };

/**
 * Rolling Illinois hilltop rising gently from the south iron archway (+Z)
 * to the northern river crest (-Z), then sloping sharply down to the Spoon River (z < -54).
 */
export function terrainHeight(x, z) {
  const hill = Math.max(0, (46 - z) * 0.042);
  const crown = Math.exp(-((x * x) / 2400 + ((z + 24) * (z + 24)) / 1200)) * 1.45;
  const undulation = Math.sin(x * 0.075) * Math.cos(z * 0.085) * 0.28;
  const valleyDrop = z < -53 ? -Math.min(10.5, (-53 - z) * 0.48) : 0;
  return hill + crown + undulation + valleyDrop;
}

export function distanceToPath(x, z) {
  let best = Infinity;
  for (const poly of PATHS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[i + 1];
      const dx = bx - ax, dz = bz - az;
      const lenSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * Curated placement of all named landmarks (excluding hill_arch which is Monument #1)
 * plus framing autumn oaks, whispering pines, weeping willows, cypress avenues, lamp posts,
 * and prairie weeds.
 */
export const PROP_PLACEMENTS = [
  // --- Major Named Landmarks ---
  { type: 'stone_fountain', x: 0.0, z: 14.0, rotY: 0, scale: 1.0, radius: 2.55, light: true, lightColor: 0x9cd0ff, lightY: 2.4 },
  { type: 'hillside_chapel', x: 40.0, z: 16.0, rotY: -Math.PI * 0.5, scale: 1.0, radius: 3.9, light: true, lightColor: 0xffc66e, lightY: 3.0 },
  { type: 'sundial', x: -28.0, z: 22.0, rotY: 0.2, scale: 1.0, radius: 0.9 },
  { type: 'weeping_angel_statue', x: 22.0, z: 5.0, rotY: -0.4, scale: 1.0, radius: 1.5 },
  { type: 'mausoleum', x: 40.0, z: -18.0, rotY: -Math.PI * 0.5, scale: 1.0, radius: 3.4 },
  { type: 'celtic_cross_landmark', x: -46.0, z: -22.0, rotY: 0.35, scale: 1.0, radius: 1.2 },
  { type: 'gazebo', x: 0.0, z: -44.0, rotY: 0, scale: 1.0, radius: 0.0, light: true, lightColor: 0xffcf78, lightY: 2.7 }, // walkable open pavilion!
  { type: 'stone_bridge', x: -48.0, z: 10.0, rotY: Math.PI * 0.48, scale: 1.0, radius: 0.0 },
  { type: 'chisel_bench', x: 16.5, z: 36.5, rotY: -0.65, scale: 1.0, radius: 0.7 },

  // --- Doc Hill's Great Oak & Autumn Oaks ---
  { type: 'autumn_oak', x: 19.5, z: 25.5, rotY: 0.6, scale: 1.35, radius: 0.85 },
  { type: 'autumn_oak', x: -21.0, z: 40.0, rotY: 1.4, scale: 1.22, radius: 0.75 },
  { type: 'autumn_oak', x: 26.0, z: 38.5, rotY: 2.1, scale: 1.2, radius: 0.75 },
  { type: 'autumn_oak', x: -16.5, z: -34.0, rotY: 0.9, scale: 1.28, radius: 0.8 },
  { type: 'autumn_oak', x: 52.0, z: 28.0, rotY: 2.8, scale: 1.25, radius: 0.8 },
  { type: 'autumn_oak', x: -56.0, z: 24.0, rotY: 1.8, scale: 1.25, radius: 0.8 },
  { type: 'autumn_oak', x: 52.0, z: -34.0, rotY: 0.4, scale: 1.2, radius: 0.75 },
  { type: 'autumn_oak', x: -54.0, z: -36.0, rotY: 2.5, scale: 1.2, radius: 0.75 },

  // --- Petit the Poet's Whispering Pine Grove ---
  { type: 'pine_tree', x: -34.0, z: -38.0, rotY: 0.3, scale: 1.38, radius: 0.75 },
  { type: 'pine_tree', x: -38.5, z: -41.5, rotY: 1.7, scale: 1.32, radius: 0.75 },
  { type: 'pine_tree', x: -29.5, z: -42.0, rotY: 2.6, scale: 1.28, radius: 0.7 },
  { type: 'pine_tree', x: -42.5, z: -35.0, rotY: 0.8, scale: 1.22, radius: 0.7 },
  { type: 'pine_tree', x: 55.0, z: -4.0, rotY: 1.1, scale: 1.25, radius: 0.7 },
  { type: 'pine_tree', x: 55.0, z: 4.0, rotY: 2.2, scale: 1.18, radius: 0.7 },
  { type: 'pine_tree', x: -57.0, z: -4.0, rotY: 0.5, scale: 1.22, radius: 0.7 },

  // --- Weeping Willow Hollow (Anne Rutledge & Lovers' Grove) ---
  { type: 'weeping_willow', x: -30.0, z: -8.0, rotY: 0.5, scale: 1.28, radius: 0.75 },
  { type: 'weeping_willow', x: -36.5, z: -12.5, rotY: 2.1, scale: 1.15, radius: 0.7 },
  { type: 'weeping_willow', x: -49.5, z: 16.0, rotY: 1.3, scale: 1.12, radius: 0.7 },
  { type: 'weeping_willow', x: 48.0, z: 6.0, rotY: 2.9, scale: 1.1, radius: 0.7 },

  // --- Cypress Avenue & Scenic Framing Cypresses ---
  { type: 'cypress', x: -7.5, z: 34.0, rotY: 0.2, scale: 1.2, radius: 0.5 },
  { type: 'cypress', x: 7.5, z: 34.0, rotY: 1.5, scale: 1.2, radius: 0.5 },
  { type: 'cypress', x: -7.5, z: 26.5, rotY: 2.3, scale: 1.15, radius: 0.5 },
  { type: 'cypress', x: 7.5, z: 26.5, rotY: 0.8, scale: 1.15, radius: 0.5 },
  { type: 'cypress', x: -6.5, z: 43.2, rotY: 1.1, scale: 1.1, radius: 0.5 },
  { type: 'cypress', x: 6.5, z: 43.2, rotY: 2.8, scale: 1.1, radius: 0.5 },
  { type: 'cypress', x: 32.0, z: 10.0, rotY: 0.6, scale: 1.15, radius: 0.5 },
  { type: 'cypress', x: 32.0, z: -24.0, rotY: 1.9, scale: 1.15, radius: 0.5 },
  { type: 'cypress', x: -16.0, z: -45.5, rotY: 2.4, scale: 1.12, radius: 0.5 },
  { type: 'cypress', x: 16.0, z: -45.5, rotY: 0.9, scale: 1.12, radius: 0.5 },

  // --- Vintage 1915 Wrought-Iron Lantern Posts Along the Avenues ---
  { type: 'lantern_post', x: -2.6, z: 36.0, rotY: 0, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 2.6, z: 24.0, rotY: Math.PI, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -6.5, z: 14.0, rotY: 0, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 6.5, z: 14.0, rotY: Math.PI, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -25.0, z: 19.0, rotY: 0.4, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 26.5, z: 12.5, rotY: -2.4, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 2.6, z: -6.0, rotY: Math.PI, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -28.0, z: -10.5, rotY: 0.3, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 31.5, z: -18.5, rotY: -2.8, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -2.6, z: -26.0, rotY: 0, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -7.5, z: -41.5, rotY: 0.4, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 7.5, z: -41.5, rotY: 2.7, scale: 1.0, radius: 0.3, light: true },

  // --- Prairie Weeds & Wildflowers (Anne Rutledge, Judge Somers, Meadow Edges) ---
  { type: 'wild_weeds', x: -26.5, z: -10.8, rotY: 0.4, scale: 1.2, radius: 0 },
  { type: 'wild_weeds', x: -28.4, z: -12.3, rotY: 2.0, scale: 1.1, radius: 0 },
  { type: 'wild_weeds', x: -27.2, z: -12.7, rotY: 1.1, scale: 1.0, radius: 0 },
  { type: 'wild_weeds', x: 22.8, z: -11.4, rotY: 0.9, scale: 1.0, radius: 0 },
  { type: 'wild_weeds', x: -19.6, z: -14.3, rotY: 1.7, scale: 1.05, radius: 0 },
  { type: 'wild_weeds', x: -11.4, z: -40.4, rotY: 2.5, scale: 1.05, radius: 0 },
  { type: 'wild_weeds', x: 3.5, z: 16.5, rotY: 0.7, scale: 1.0, radius: 0 },
  { type: 'wild_weeds', x: -45.5, z: 12.2, rotY: 1.4, scale: 1.1, radius: 0 },
];

/** Wrought-iron perimeter fencing along the south entrance flanking the Oak Hill arch */
export function buildFencePlacements() {
  const list = [];
  for (let i = 1; i <= 18; i++) {
    const x = 1.95 + i * 3.0;
    list.push({ type: 'iron_fence', x, z: 44.0, rotY: 0 });
    list.push({ type: 'iron_fence', x: -x, z: 44.0, rotY: 0 });
  }
  return list;
}

/** Perched animated Blender ravens at key iconic landmarks */
export const RAVEN_PLACEMENTS = [
  { x: -1.95, z: 44.0, yOffset: 3.16, rotY: 0.4 },
  { x: 16.46, z: 36.32, yOffset: 1.08, rotY: -1.2 }, // on top of the half-lettered slab
  { x: 0.0, z: 14.0, yOffset: 2.84, rotY: 0.7 },
  { x: -10.5, z: -39.5, yOffset: 0.0, rotY: 0.9, onMonument: 'george-gray', localPos: [0.46, 0.925, 0.22] }, // on the marble, beside the bow
];

/** Static collision circles (all 246 monuments + landmarks + benches + trees) */
export function buildColliders() {
  const cols = [];
  for (const m of MONUMENTS) {
    if (m.id === 'the-hill') {
      cols.push({ x: m.x - 1.95, z: m.z, r: 0.65 });
      cols.push({ x: m.x + 1.95, z: m.z, r: 0.65 });
    } else {
      cols.push({ x: m.x, z: m.z, r: m.radius * 0.62 });
    }
  }
  for (const p of PROP_PLACEMENTS) {
    if (p.radius > 0) cols.push({ x: p.x, z: p.z, r: p.radius });
  }
  for (const b of BENCHES) {
    cols.push({ x: b.x, z: b.z, r: 0.68 });
  }
  return cols;
}

/** Resolve player movement against cemetery bounds, entrance fence, and colliders */
export function resolveMovement(x, z, colliders, playerRadius = 0.42) {
  let nx = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, x));
  let nz = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, z));
  if (Math.abs(nx) > 2.45 && Math.abs(nz - 44.0) < 0.65) {
    nz = nz > 44.0 ? 44.65 : 43.35;
  }
  for (const c of colliders) {
    const dx = nx - c.x;
    const dz = nz - c.z;
    const minD = c.r + playerRadius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minD * minD && dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      const push = minD - d;
      nx += (dx / d) * push;
      nz += (dz / d) * push;
    }
  }
  return { x: nx, z: nz };
}
