/* What a world does to the craft: wind, thermals and moving things. A pure function of time. */
import { createQuad, SPEC } from './quad.js';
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
  if (a.drop) {
    // debris and meteors: fall from `top` to the ground, then again
    const { top, speed } = a.drop;
    out.x = a.x;
    out.y = top - ((t * speed + a.phase) % top);
    out.z = a.z;
    out.yaw = 0;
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

/* a craft on the pad, with this world's gravity and air */
export function spawnQuad(level) {
  const quad = createQuad(vec(level.spawn.x, SPEC.radius, level.spawn.z));
  quad.gravity = level.gravity;
  quad.drag = level.drag;
  return quad;
}

function wreck(quad) {
  quad.crashed = true;
  quad.armed = false;
}

/* call after collide(); adds hazard bumps to its `hit` */
export function environment(quad, level, t, dt, hit) {
  // a paper world breaks the craft on much softer knocks
  if (level.fragile && quad.armed && hit.speed > level.fragile) wreck(quad);
  if (quad.pos.y <= SPEC.radius + 0.05) {
    // over the void only the pad holds
    if (level.void && quad.armed && Math.hypot(quad.pos.x - level.spawn.x, quad.pos.z - level.spawn.z) > 4) wreck(quad);
    return hit;
  }
  for (const z of level.jam ?? []) {
    if (Math.hypot(quad.pos.x - z.x, quad.pos.z - z.z) > z.r) continue;
    // signal interference: the craft twitches, the same way every time
    quad.omega.x += Math.sin(t * 37) * z.shake * dt;
    quad.omega.z += Math.sin(t * 29 + 1) * z.shake * dt;
  }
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
