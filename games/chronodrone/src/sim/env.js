/* What a world does to the craft: wind, thermals and moving things. A pure function of time. */
import { SPEC } from './quad.js';
import { vec } from './math.js';

/* where an actor is at `t` seconds; `yaw` points its nose along the path (nose = -Z) */
export function actorAt(a, t, out = vec()) {
  if (a.fall) {
    // a jumper: free fall, then the canopy, then another jump
    const { top, open, low, speed, slow } = a.fall;
    const fast = (top - open) / speed, long = fast + (open - low) / slow;
    const s = t % long;
    out.x = a.x + Math.sin(s * 0.5) * 1.5;
    out.y = s < fast ? top - s * speed : open - (s - fast) * slow;
    out.z = a.z;
    out.yaw = 0;
    out.open = s >= fast;
    return out;
  }
  const k = a.phase + t * 2 * Math.PI / a.period;
  out.x = a.x + Math.cos(k) * a.rx;
  out.y = a.y + Math.sin(k * 3) * 0.3;
  out.z = a.z + Math.sin(k) * a.rz;
  out.yaw = Math.atan2(Math.sin(k) * a.rx, -Math.cos(k) * a.rz);
  return out;
}

const at = vec();

/* call after collide(); adds hazard bumps to its `hit` */
export function environment(quad, level, t, dt, hit) {
  if (quad.pos.y <= SPEC.radius + 0.05) return hit;
  for (const w of level.wind ?? []) {
    if (Math.hypot(quad.pos.x - w.x, quad.pos.z - w.z) > w.r) continue;
    const k = (w.gust ? 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / w.gust) : 1) * dt;
    quad.vel.x += w.ax * k;
    quad.vel.y += w.ay * k;
    quad.vel.z += w.az * k;
  }
  for (const a of level.actors ?? []) {
    if (!a.hit) continue;
    actorAt(a, t, at);
    const dx = quad.pos.x - at.x, dy = quad.pos.y - at.y, dz = quad.pos.z - at.z;
    const d = Math.hypot(dx, dy, dz), min = a.hit + SPEC.radius;
    if (d >= min || d === 0) continue;
    const nx = dx / d, ny = dy / d, nz = dz / d;
    quad.pos.x = at.x + nx * min; quad.pos.y = at.y + ny * min; quad.pos.z = at.z + nz * min;
    quad.vel.x += nx * 2; quad.vel.y += ny * 2; quad.vel.z += nz * 2;
    hit.speed = Math.max(hit.speed, 2);       // a bump, never a crash
  }
  return hit;
}
