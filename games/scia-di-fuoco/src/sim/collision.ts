import { ARENA_RADIUS, ISLANDS } from './data.ts';
import type { Ship } from './ship.ts';

const HULL_POINTS = [-0.36, -0.12, 0.12, 0.36];
const COAST = 0.98; // collision radius relative to the island scale

/**
 * Keeps a ship out of the islands and inside the arena. The hull is a row of circles.
 * Returns the impact speed (0 = no contact).
 */
export function resolveTerrain(s: Ship): number {
  let impact = 0;
  const radius = s.cls.beam * 0.55;
  for (const island of ISLANDS) {
    const reach = island.r * COAST + radius;
    if (Math.abs(s.x - island.x) > reach + s.cls.length || Math.abs(s.z - island.z) > reach + s.cls.length) continue;
    for (const k of HULL_POINTS) {
      const px = s.x + Math.sin(s.heading) * s.cls.length * k;
      const pz = s.z + Math.cos(s.heading) * s.cls.length * k;
      const dx = px - island.x;
      const dz = pz - island.z;
      const d = Math.hypot(dx, dz);
      if (d >= reach || d < 1e-3) continue;
      const push = reach - d;
      s.x += (dx / d) * push;
      s.z += (dz / d) * push;
      // Only the speed component that drives into the rock is lost.
      const into = -((Math.sin(s.heading) * dx + Math.cos(s.heading) * dz) / d) * Math.sign(s.speed || 1);
      if (into > 0.15) {
        impact = Math.max(impact, Math.abs(s.speed) * into);
        s.speed *= 1 - Math.min(0.9, into);
      }
    }
  }
  const fromCentre = Math.hypot(s.x, s.z);
  if (fromCentre > ARENA_RADIUS) {
    s.x *= ARENA_RADIUS / fromCentre;
    s.z *= ARENA_RADIUS / fromCentre;
    s.speed *= 0.97;
  }
  return impact;
}

/** Pushes two overlapping hulls apart. Returns the closing speed on contact. */
export function resolveShips(a: Ship, b: Ship): number {
  const reach = (a.cls.beam + b.cls.beam) * 0.55;
  const far = (a.cls.length + b.cls.length) / 2;
  if (Math.abs(a.x - b.x) > far || Math.abs(a.z - b.z) > far) return 0;
  let impact = 0;
  for (const i of HULL_POINTS) {
    for (const j of HULL_POINTS) {
      const dx = (b.x + Math.sin(b.heading) * b.cls.length * j) - (a.x + Math.sin(a.heading) * a.cls.length * i);
      const dz = (b.z + Math.cos(b.heading) * b.cls.length * j) - (a.z + Math.cos(a.heading) * a.cls.length * i);
      const d = Math.hypot(dx, dz);
      if (d >= reach || d < 1e-3) continue;
      const push = (reach - d) / 2;
      a.x -= (dx / d) * push;
      a.z -= (dz / d) * push;
      b.x += (dx / d) * push;
      b.z += (dz / d) * push;
      impact = Math.max(impact, Math.abs(a.speed) + Math.abs(b.speed));
      a.speed *= 0.9;
      b.speed *= 0.9;
    }
  }
  return impact;
}

/** Rough rock height at a point, 0 over open water. Used to stop shells and missiles. */
export function terrainHeight(x: number, z: number): number {
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    const d2 = dx * dx + dz * dz;
    const r = island.r * 0.82;
    if (d2 >= r * r) continue;
    const t = Math.sqrt(d2) / r;
    return island.h * 0.85 * (1 - t * t) + 2;
  }
  return 0;
}

/** False when an island's rock stands between the two points. */
export function lineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  for (const island of ISLANDS) {
    let t = ((island.x - ax) * dx + (island.z - az) * dz) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + dx * t - island.x;
    const ez = az + dz * t - island.z;
    const r = island.r * 0.6;
    if (ex * ex + ez * ez < r * r) return false;
  }
  return true;
}
