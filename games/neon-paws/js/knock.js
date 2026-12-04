/* A knocked-off object: a tiny ballistic fall that rolls to rest on the ground or a box top. Pure. */
import { groundAt } from './move.js';
const G = 14;

export function knockObject(obj, dir, power = 1.6) {
  return { id: obj.id, x: obj.x, y: obj.y, z: obj.z, vx: dir[0] * power, vz: dir[1] * power, vy: 1.4, spin: 0, base: obj.y, done: false, bounces: 0, rest: 0 };
}

export function stepKnock(k, dt, boxes) {
  if (k.done) return k;
  k.vy -= G * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.y += k.vy * dt; k.spin += (Math.abs(k.vx) + Math.abs(k.vz)) * dt * 3;
  const floor = groundAt(boxes, k.x, k.z, 0, k.y + 0.4) + 0.18;     // objects are about 0.36 tall, their origin is the middle
  if (k.y <= floor) {
    k.y = floor;
    if (k.vy < -1.2 && k.bounces < 2) { k.vy *= -0.32; k.vx *= 0.6; k.vz *= 0.6; k.bounces++; k.hit = true; }
    else { k.vy = 0; k.vx *= 0.8; k.vz *= 0.8; if (Math.hypot(k.vx, k.vz) < 0.05) { k.done = true; k.hit = true; } }
  }
  return k;
}
