/* The hangar as walls, boxes and square gates. Soft hits bounce, hard hits crash. */
import { SPEC } from './quad.js';
import { clamp, rotate, vec } from './math.js';

export const GATE = { half: 1.2, tube: 0.14 };      // matches fallback.makeGate
const UP = vec(0, 1, 0), up = vec();

const solid = (x, z, w, d, h, y = 0) => ({ min: vec(x - w / 2, y, z - d / 2), max: vec(x + w / 2, y + h, z + d / 2) });

export function buildColliders(level) {
  const { width, depth, height } = level.size;
  return {
    min: vec(-width / 2 + 0.3, 0, -depth / 2 + 0.3),
    max: vec(width / 2 - 0.3, height - 0.2, depth / 2 - 0.3),
    boxes: [
      ...level.crates.map(c => solid(c.x, c.z, c.s, c.s, c.s)),
      ...level.solids.map(s => solid(s.x, s.z, s.w, s.d, s.h)),
      ...(level.boxes ?? []).map(b => solid(b.x, b.z, b.w, b.d, b.h, b.y)),
      ...(level.bays ? Array.from({ length: 6 }, (_, i) => solid(level.bays.x, level.bays.z + i * level.bays.step, 0.84, 0.84, level.bays.h)) : [])
    ],
    gates: level.gates
  };
}

function bounce(quad, axis, sign, hit) {
  const speed = -quad.vel[axis] * sign;      // speed into the surface
  if (speed > 0) {
    hit.speed = Math.max(hit.speed, speed);
    quad.vel[axis] = speed > 1.2 ? speed * 0.3 * sign : 0;
  }
}

/* position in the gate's own frame: x across, y up, z through */
export function gateLocal(p, gate, out) {
  const dx = p.x - gate.x, dz = p.z - gate.z;
  const c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
  out.x = dx * c - dz * s;
  out.y = p.y - gate.y;
  out.z = dx * s + dz * c;
  return out;
}

const a = vec(), b = vec();

/* Returns { speed (worst impact), gate (index passed, or -1) }. */
export function collide(quad, world) {
  const hit = { speed: 0, gate: -1 };
  const r = SPEC.radius;
  const p = quad.pos;
  for (const axis of ['x', 'y', 'z']) {
    if (p[axis] < world.min[axis] + r) { p[axis] = world.min[axis] + r; bounce(quad, axis, 1, hit); }
    else if (p[axis] > world.max[axis] - r) { p[axis] = world.max[axis] - r; bounce(quad, axis, -1, hit); }
  }
  const onFloor = p.y <= r + 0.001;
  if (onFloor) {
    const grip = 0.985;
    quad.vel.x *= grip; quad.vel.z *= grip;
  }
  for (const box of world.boxes) {
    let best = null;
    for (const axis of ['x', 'y', 'z']) {
      const low = p[axis] - (box.min[axis] - r), high = box.max[axis] + r - p[axis];
      if (low <= 0 || high <= 0) { best = null; break; }
      const side = low < high ? { axis, depth: low, sign: -1 } : { axis, depth: high, sign: 1 };
      if (!best || side.depth < best.depth) best = side;
    }
    if (best) { p[best.axis] += best.depth * best.sign; bounce(quad, best.axis, best.sign, hit); }
  }
  for (const [i, gate] of world.gates.entries()) {
    gateLocal(quad.prev, gate, a);
    gateLocal(p, gate, b);
    const edge = Math.max(Math.abs(b.x), Math.abs(b.y));
    if (Math.abs(b.z) < r && Math.abs(edge - GATE.half) < GATE.tube + r * 0.5) {
      hit.speed = Math.max(hit.speed, Math.hypot(quad.vel.x, quad.vel.y, quad.vel.z));
      Object.assign(p, quad.prev);
      quad.vel.x *= -0.35; quad.vel.y *= -0.35; quad.vel.z *= -0.35;
    } else if (a.z * b.z < 0) {
      const k = clamp(a.z / (a.z - b.z), 0, 1);
      if (Math.max(Math.abs(a.x + (b.x - a.x) * k), Math.abs(a.y + (b.y - a.y) * k)) < GATE.half - GATE.tube) hit.gate = i;
    }
  }
  const tipped = onFloor && rotate(quad.q, UP, up).y < 0.3;
  if (quad.armed && (hit.speed > SPEC.crashSpeed || tipped)) {
    quad.crashed = true;
    quad.armed = false;
  }
  return hit;
}
