/** Where the front doors are. The drawing side and the people both read them from here. */
import { Rng } from '../core/math.js';

/** Which bay of the front has the carriage door: the seventh throw of the house's own dice (six go into its colours, see cityview.js). */
export function doorBay(b) { const r = new Rng(b.seed); for (let i = 0; i < 6; i++) r.next(); return r.int(Math.max(1, Math.round(b.w / 3))); }

/** Doors somebody can walk out of: not swallowed by the house next door, on a street, with some way to go. */
export function frontDoors(layout, world) {
  const houses = layout.solids.filter((s) => s.kind === 'house'), out = [];
  for (const b of layout.buildings) {
    if (b.style === 'works') continue; const n = Math.max(1, Math.round(b.w / 3)), i = doorBay(b), lx = (i + 0.5) * b.w / n - b.w / 2, c = Math.cos(b.yaw), s = Math.sin(b.yaw), at = (d) => ({ x: b.x + lx * c + (b.d / 2 + d) * s, z: b.z - lx * s + (b.d / 2 + d) * c });
    const q = at(0.7); if (q.z > 236 || houses.some((h) => { const k = Math.cos(h.yaw), m = Math.sin(h.yaw), dx = q.x - h.x, dz = q.z - h.z; return Math.abs(dx * k - dz * m) < h.hx - 0.05 && Math.abs(dx * m + dz * k) < h.hz - 0.05 && b.y + 2 < h.y1 - 0.5; })) continue;
    const o = at(1.3), k = world.navSnap(o.x, o.z, 1); if (k < 0) continue; const p = world.navPoint(k); if (Math.hypot(p.x - o.x, p.z - o.z) > 2.6 || Math.abs(p.y - b.y) > 0.6) continue;
    const t = { x: o.x, y: b.y + 0.3, z: o.z }; world.resolve(t, 0.3, 1.7); if (Math.hypot(t.x - o.x, t.z - o.z) > 0.3 || !world.sees({ x: o.x, y: b.y + 1, z: o.z }, { x: p.x, y: b.y + 1, z: p.z })) continue;
    out.push({ ...at(0.05), y: b.y, yaw: b.yaw, ox: o.x, oz: o.z, d: b.district, brick: b.style === 'brick' });
  }
  return out;
}
