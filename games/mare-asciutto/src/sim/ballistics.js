/** How a bolt flies: drag, gravity, wind. Tuned to be read on a phone (0.3 to 1.8 s of flight), not to be a real rifle. */
import { hyp } from './math.js';
export const GUN = { v0: 560, k: .0009, g: 9.8, dt: 1 / 240 };
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }; };
export const anglesOf = (x, y, z) => ({ yaw: Math.atan2(x, -z), pitch: Math.atan2(y, hyp(x, z)) });
/** one small step of flight; b has x y z vx vy vz; wind {x, z} in m/s */
export function fly(b, dt, wind) { const rx = b.vx - wind.x, rz = b.vz - wind.z, s = hyp(rx, b.vy, rz) * GUN.k; b.vx -= rx * s * dt; b.vy -= (b.vy * s + GUN.g) * dt; b.vz -= rz * s * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
export const launch = (from, yaw, pitch) => { const d = dirOf(yaw, pitch); return { x: from.x, y: from.y, z: from.z, vx: d.x * GUN.v0, vy: d.y * GUN.v0, vz: d.z * GUN.v0, t: 0 }; };
const NONE = { x: 0, z: 0 };
/** where a bolt is after travelling `dist` along the ground: used by the sights and by the bots */
export function reach(from, yaw, pitch, dist, wind = NONE) { const b = launch(from, yaw, pitch), dt = 1 / 90; for (let i = 0; i < 400; i++) { const px = b.x, py = b.y, pz = b.z, d0 = hyp(px - from.x, pz - from.z); fly(b, dt, wind); const d1 = hyp(b.x - from.x, b.z - from.z); if (d1 >= dist) { const u = (dist - d0) / (d1 - d0 || 1); return { x: px + (b.x - px) * u, y: py + (b.y - py) * u, z: pz + (b.z - pz) * u, t: (i + u) * dt }; } b.t += dt; if (b.t > 4) break; } return { x: b.x, y: b.y, z: b.z, t: b.t }; }
export const flightTime = (d) => (Math.exp(GUN.k * d) - 1) / (GUN.k * GUN.v0);
/** the angles that hit a target, moving or not */
export function solve(from, to, { wind = NONE, vel = NONE } = {}) {
  let t = flightTime(hyp(to.x - from.x, to.z - from.z)), yaw = 0, pitch = 0, first = true, ex = 0, ey = 0;
  for (let i = 0; i < 6; i++) { const tx = to.x + vel.x * t, tz = to.z + vel.z * t, ty = to.y + (vel.y || 0) * t, dist = hyp(tx - from.x, tz - from.z), a = anglesOf(tx - from.x, ty - from.y, tz - from.z); if (first) { yaw = a.yaw; pitch = a.pitch; first = false; } const h = reach(from, yaw, pitch, dist, wind), g = anglesOf(h.x - from.x, h.y - from.y, h.z - from.z); ex = a.yaw - g.yaw; ey = a.pitch - g.pitch; yaw += ex; pitch += ey; t = h.t; if (Math.abs(ex) + Math.abs(ey) < 1e-6 && i > 1) break; }
  return { yaw, pitch, t };
}
/** how much the sight must be raised so that a bolt lands on the crosshair at this distance (level, no wind) */
const zeroes = new Map();
export function zeroAngle(dist) { const k = Math.round(dist / 5) * 5; if (!zeroes.has(k)) { const o = { x: 0, y: 0, z: 0 }; let p = 0; for (let i = 0; i < 5; i++) p -= Math.atan2(reach(o, 0, p, Math.max(20, k)).y, Math.max(20, k)); zeroes.set(k, p); } return zeroes.get(k); }
