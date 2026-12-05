/* Oak Hill Cemetery terrain heightfield, winding gravel paths, literary landmarks,
 * and collision boundaries overlooking the Spoon River valley.
 */
import { MONUMENTS } from '../data/anthology.js';

export const WORLD_BOUNDS = { minX: -29, maxX: 28, minZ: -26.5, maxZ: 29.5 };
export const SPAWN_POS = { x: 0, z: 27.2, rotY: Math.PI };

/**
 * Gentle Illinois hillside elevation:
 * rises smoothly from the southern entrance (+Z) toward the northern crest (-Z),
 * then slopes down beyond the cemetery fence toward the Spoon River valley (z < -30).
 */
export function terrainHeight(x, z) {
  const hill = Math.max(0, (24 - z) * 0.068);
  const crown = Math.exp(-((x * x) / 620 + ((z + 16) * (z + 16)) / 360)) * 1.15;
  const undulation = Math.sin(x * 0.11) * Math.cos(z * 0.13) * 0.22;
  // Valley drop-off north of the crest fence toward Spoon River
  const valleyDrop = z < -28 ? -Math.min(7.5, (-28 - z) * 0.42) : 0;
  return hill + crown + undulation + valleyDrop;
}

/**
 * Gravel path polylines connecting the Oak Hill arch to every district & crest overlook.
 */
export const PATHS = [
  // Main central avenue from entrance through the center to George Gray's overlook
  [[0, 29], [0, 22], [0, 14], [0, 5], [-1, -4], [-1.5, -13], [-1, -21], [-3.8, -21.2]],
  // West loop through Lovers' & Dreamers' Grove
  [[0, 14], [-6.5, 13.5], [-10.5, 7], [-13.5, 0], [-14.5, -7.5], [-16.5, -13.5], [-10, -16], [-1.5, -13]],
  // Spur to Petit, the Poet under the pines
  [[-16.5, -13.5], [-21, -13.8]],
  // East loop through The Marble Terrace
  [[0, 14], [6.5, 13.5], [10.5, 7], [13.2, -1], [16.5, -6.5], [13.5, -13.5], [5.5, -16], [-1.5, -13]],
  // Spur to Knowlt Hoheimer's winged monument
  [[-1, -21], [5.4, -20.5]],
];

/** Distance from point (x, z) to nearest gravel path segment */
export function distanceToPath(x, z) {
  let best = Infinity;
  for (const poly of PATHS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[i + 1];
      const dx = bx - ax, dz = bz - az;
      const lenSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
      const px = ax + dx * t, pz = az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * Curated literary-coherent placement of Blender-sculpted trees, lantern posts,
 * stone benches, Richard Bone's chisel bench, Anne Rutledge's weeds, and ravens.
 */
export const PROP_PLACEMENTS = [
  // Doc Hill's oak tree ("When I saw Em Stanton behind the oak tree / At the grave")
  { type: 'autumn_oak', x: 13.2, z: 11.4, rotY: 0.6, scale: 1.28, radius: 0.75 },
  // Autumn oaks framing the hill & Hare Drummer's walnut/oak grove
  { type: 'autumn_oak', x: -16.0, z: 18.0, rotY: 1.4, scale: 1.15, radius: 0.7 },
  { type: 'autumn_oak', x: 17.5, z: 16.5, rotY: 2.2, scale: 1.1, radius: 0.7 },
  { type: 'autumn_oak', x: -11.5, z: -18.5, rotY: 0.9, scale: 1.25, radius: 0.75 },
  { type: 'autumn_oak', x: 19.0, z: -17.5, rotY: 3.1, scale: 1.15, radius: 0.7 },
  { type: 'autumn_oak', x: -25.5, z: 4.5, rotY: 1.8, scale: 1.2, radius: 0.7 },

  // Petit the Poet's whispering pines ("While Homer and Whitman roared in the pines?")
  { type: 'pine_tree', x: -25.0, z: -15.8, rotY: 0.3, scale: 1.25, radius: 0.65 },
  { type: 'pine_tree', x: -21.8, z: -18.2, rotY: 1.9, scale: 1.35, radius: 0.65 },
  { type: 'pine_tree', x: -26.2, z: -11.2, rotY: 2.7, scale: 1.15, radius: 0.65 },
  { type: 'pine_tree', x: -19.0, z: -20.5, rotY: 0.8, scale: 1.2, radius: 0.65 },
  { type: 'pine_tree', x: 24.0, z: -11.0, rotY: 1.1, scale: 1.2, radius: 0.65 },
  { type: 'pine_tree', x: 23.5, z: 4.0, rotY: 2.4, scale: 1.15, radius: 0.65 },

  // Weeping willows in Lovers' Grove (beside Anne Rutledge & Lucinda Matlock)
  { type: 'weeping_willow', x: -19.6, z: 3.2, rotY: 0.5, scale: 1.18, radius: 0.65 },
  { type: 'weeping_willow', x: -22.2, z: -5.5, rotY: 2.1, scale: 1.12, radius: 0.65 },
  { type: 'weeping_willow', x: 23.8, z: -1.8, rotY: 1.3, scale: 1.05, radius: 0.65 },

  // Slender cemetery cypresses framing avenues and obelisks
  { type: 'cypress', x: -5.2, z: 22.0, rotY: 0.2, scale: 1.05, radius: 0.45 },
  { type: 'cypress', x: 5.2, z: 22.0, rotY: 1.5, scale: 1.05, radius: 0.45 },
  { type: 'cypress', x: 7.4, z: -12.0, rotY: 2.0, scale: 1.1, radius: 0.45 },
  { type: 'cypress', x: 11.8, z: -22.8, rotY: 0.7, scale: 1.05, radius: 0.45 },
  { type: 'cypress', x: -9.8, z: -24.0, rotY: 2.6, scale: 1.1, radius: 0.45 },

  // Vintage glowing 1915 lantern posts lighting the winding paths
  { type: 'lantern_post', x: -2.4, z: 14.2, rotY: 0, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 2.4, z: 4.8, rotY: Math.PI, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -12.8, z: -1.0, rotY: 0.4, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 12.2, z: -3.2, rotY: -2.6, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: -3.8, z: -14.8, rotY: 0.2, scale: 1.0, radius: 0.3, light: true },
  { type: 'lantern_post', x: 1.6, z: -22.6, rotY: Math.PI, scale: 1.0, radius: 0.3, light: true },

  // Stone benches for quiet contemplation along the paths
  { type: 'stone_bench', x: 3.2, z: 11.2, rotY: -Math.PI * 0.5, scale: 1.0, radius: 0.7 },
  { type: 'stone_bench', x: -6.2, z: -5.5, rotY: 0.6, scale: 1.0, radius: 0.7 },
  { type: 'stone_bench', x: 0.8, z: -24.8, rotY: 0, scale: 1.0, radius: 0.7 },

  // Richard Bone's stonecutter workbench right beside his grave
  { type: 'chisel_bench', x: 10.4, z: 16.8, rotY: -0.65, scale: 1.0, radius: 0.65 },

  // Anne Rutledge's wild prairie weeds ("who sleep beneath these weeds") + meadow tufts
  { type: 'wild_weeds', x: -15.6, z: 2.1, rotY: 0.4, scale: 1.15, radius: 0 },
  { type: 'wild_weeds', x: -17.6, z: 0.6, rotY: 2.1, scale: 1.05, radius: 0 },
  { type: 'wild_weeds', x: -16.4, z: 2.5, rotY: 1.2, scale: 0.95, radius: 0 },
  { type: 'wild_weeds', x: 15.8, z: 2.6, rotY: 0.9, scale: 1.0, radius: 0 },
  { type: 'wild_weeds', x: -10.8, z: -1.8, rotY: 1.7, scale: 1.05, radius: 0 },
  { type: 'wild_weeds', x: -4.8, z: -23.9, rotY: 2.5, scale: 1.0, radius: 0 },
];

/** Wrought-iron perimeter fencing along the south entrance flanking the Oak Hill arch */
export function buildFencePlacements() {
  const list = [];
  for (let i = 1; i <= 7; i++) {
    const x = 1.95 + i * 3.0;
    list.push({ type: 'iron_fence', x, z: 22.5, rotY: 0 });
    list.push({ type: 'iron_fence', x: -x, z: 22.5, rotY: 0 });
  }
  return list;
}

/** Perched animated Blender ravens */
export const RAVEN_PLACEMENTS = [
  { x: -1.95, z: 22.5, yOffset: 3.16, rotY: 0.4 },   // atop left entrance pillar of The Hill
  { x: -4.8, z: -23.0, yOffset: 0.0, rotY: 0.9, onMonument: 'george-gray', localPos: [0.55, 1.24, 0] },
  { x: 10.4, z: 16.8, yOffset: 0.78, rotY: -1.2 },   // on Richard Bone's chisel bench
];

/** Static collision circles (monuments + trees + benches) */
export function buildColliders() {
  const cols = [];
  for (const m of MONUMENTS) {
    if (m.id === 'the-hill') {
      // Two archway pillars leave the center open to walk through!
      cols.push({ x: m.x - 1.95, z: m.z, r: 0.65 });
      cols.push({ x: m.x + 1.95, z: m.z, r: 0.65 });
    } else {
      cols.push({ x: m.x, z: m.z, r: m.radius * 0.72 });
    }
  }
  for (const p of PROP_PLACEMENTS) {
    if (p.radius > 0) cols.push({ x: p.x, z: p.z, r: p.radius });
  }
  return cols;
}

/** Resolve player movement against cemetery bounds and static colliders */
export function resolveMovement(x, z, colliders, playerRadius = 0.42) {
  let nx = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, x));
  let nz = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, z));
  // Keep south fence solid outside the archway opening (-1.5 to +1.5)
  if (Math.abs(nx) > 1.55 && Math.abs(nz - 22.5) < 0.65) {
    nz = nz > 22.5 ? 23.15 : 21.85;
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
