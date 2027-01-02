/**
 * Driving: the cars parked in town can be taken and left. Same fixed steps as ride.js, no graphics, testable in Node.
 * The body has a forward speed (v) and a sideways one (slip); tyres eat the second, the handbrake lets it live.
 * Nobody gets hurt: the car always brakes in time for people.
 */
import { SURF, FEEL } from './world.js';
import { CARS } from './life.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/* cruise and fast m/s, acc and stop m/s², grip m/s², wb wheelbase, r wheel, len and wide of the body (as models/traffic.svm) */
const car = (cruise, fast, acc, grip, wb, r, len, wide, soft = 1) => ({ car: true, wheels: true, motor: true, cruise, fast, acc, grip, wb, r, len, wide, soft, stop: 9, rad: wide / 2, arm: len / 2 - wide / 2 });
export const SPEC = { city: car(12, 21, 4.6, 8.8, 2.36, 0.285, 3.56, 1.62), small: car(13, 24, 5.0, 9.0, 2.56, 0.31, 4.0, 1.75), saloon: car(14, 28, 5.6, 8.7, 2.80, 0.325, 4.58, 1.81), wagon: car(13, 26, 5.0, 8.5, 2.79, 0.32, 4.56, 1.80), suv: car(13, 25, 5.0, 7.9, 2.64, 0.345, 4.28, 1.82, 1.35), van: car(11, 20, 3.8, 7.2, 2.73, 0.315, 4.46, 1.83, 1.45) };
const LOOSE = new Set([SURF.lot, SURF.gravel, SURF.field, SURF.grass]), GEARS = [0, 5.5, 10, 15.5, 22, 40];

/** The fastest you may go along (ux, uz) and still stop before whoever is on the way. */
export function room(b, ux, uz) {
  const K = b.k, fx = Math.sin(b.h), fz = -Math.cos(b.h), c = Math.abs(ux * fx + uz * fz), s = Math.sqrt(Math.max(0, 1 - c * c)), long = K.arm * c + K.rad, half = K.arm * s + K.rad; let m = 99;
  for (const o of b.world.obstacles) { if (!o.who) continue; const dx = o.x - b.x, dz = o.z - b.z, f = dx * ux + dz * uz - long - o.r; if (f < -0.9 || f > 45 || Math.abs(dz * ux - dx * uz) > half + o.r + 0.2) continue; m = Math.min(m, f < 0.5 ? 0 : Math.sqrt(15 * (f - 0.5))); }
  return m;
}
/** One step. input adds hand (handbrake) to the usual steer, pedal, brake, back. */
export function drive(b, dt, inp) {
  const K = b.k, W = b.world, s = clamp(inp.steer || 0, -1, 1), pedal = clamp(inp.pedal || 0, 0, 1.3), brake = clamp(inp.brake || 0, 0, 1), hand = !!inp.hand; b.surf = W.surfaceAt(b.x, b.z); const f = FEEL[b.surf], loose = LOOSE.has(b.surf), mu = K.grip * (loose ? 0.62 : 1) * (b.wet ? 0.82 : 1);
  const v0 = b.v; let u = b.v, w = b.slip, fx = Math.sin(b.h), fz = -Math.cos(b.h);
  /* engine, brakes, reverse */
  const want = (pedal <= 1 ? pedal * K.cruise : K.cruise + (pedal - 1) / 0.3 * (K.fast - K.cruise)) / Math.sqrt(f.drag), back = inp.back && pedal < 0.02 && u < 0.4; b.brake += ((back ? 0 : brake) - b.brake) * Math.min(1, dt * 12);
  let a = pedal > 0.02 ? clamp((want - u) * 1.6, 0, K.acc * (1 - 0.5 * clamp(u / K.fast, 0, 1)) * (loose ? 0.75 : 1)) : 0; if (u < 0 && pedal > 0.02) a = K.stop; if (back) a = u > -5 ? -3.2 : 0;
  u += a * dt; const slow = (pedal > 0.02 && u < want || back ? 0 : 0.9 + 0.03 * Math.abs(u)) + (f.drag - 1) * 0.5 * Math.min(1, Math.abs(u) / 4) + b.brake * K.stop * (loose ? 0.7 : 1) + (hand ? 4.2 : 0) + Math.abs(w) * 0.35; u -= Math.sign(u) * Math.min(Math.abs(u), slow * dt);
  /* steering: what the tyres can hold, and a good deal more with the handbrake */
  const lim = Math.min(0.58, Math.atan(K.wb * mu * 0.95 / Math.max(1, u * u))); b.steer += (s * lim * (0.7 + 0.3 * Math.abs(s)) - b.steer) * Math.min(1, dt * (Math.abs(u) < 5 ? 8 : 6));
  const bite = u * Math.tan(b.steer) / K.wb, turn = bite + (hand ? s * 1.25 * clamp(u / 7, -1, 1) : 0); b.yawRate += (turn - b.yawRate) * Math.min(1, dt * (hand ? 4.5 : Math.abs(w) > 2 ? 4 : 10));
  let vx = fx * u - fz * w, vz = fz * u + fx * w; b.h = wrap(b.h + b.yawRate * dt); fx = Math.sin(b.h); fz = -Math.cos(b.h); u = vx * fx + vz * fz; w = -vx * fz + vz * fx;
  const hold = mu * (hand ? 0.34 : Math.abs(w) > 2.5 ? 0.72 : 1.15) * dt; w -= clamp(w, -hold, hold); if (Math.abs(u) < 0.06 && !a) u = 0;
  /* people first */
  vx = fx * u - fz * w; vz = fz * u + fx * w; let sp = Math.hypot(vx, vz); if (sp > 0.05) { const m = room(b, vx / sp, vz / sp); if (sp > m) { const k = Math.max(m, m > 0.5 ? sp - 13 * dt : 0) / sp; vx *= k; vz *= k; if (sp > 2) b.brake = Math.max(b.brake, 0.6); } }
  const x0 = b.x, z0 = b.z; b.x += vx * dt; b.z += vz * dt;
  /* three circles along the body: walls and other cars push it and turn it */
  const all = W.obstacles; W.obstacles = all.filter((o) => !o.who); b.sore = Math.max(0, (b.sore || 0) - dt); b.scrape = 0;
  for (const d of [K.arm, -K.arm, 0]) {
    const p = { x: b.x + fx * d, z: b.z + fz * d }, px = p.x, pz = p.z, hit = W.push(p, K.rad); if (!hit) continue; const mx = p.x - px, mz = p.z - pz; b.x += mx; b.z += mz; if (d) b.h = wrap(b.h + clamp((-mx * fz + mz * fx) / d * 0.6, -0.05, 0.05));
    const into = -(vx * hit.x + vz * hit.z); if (into <= 0) continue; if (hit.kind === 4) for (const o of W.obstacles) if (o.a && Math.hypot(o.x - px, o.z - pz) < K.rad + o.r + 0.1) { const q = Math.hypot(o.a.kx || 0, o.a.kz || 0) < Math.max(1.5, into * 0.5) ? 0.35 : 0; o.a.kx = (o.a.kx || 0) + vx * q; o.a.kz = (o.a.kz || 0) + vz * q; if (into > 2) o.a.stun = 2.2; break; }
    const g = into * (into > 2 ? 1.22 : 1); vx += hit.x * g; vz += hit.z * g; const rub = Math.min(0.25, into * 0.03); vx *= 1 - rub; vz *= 1 - rub; b.scrape = Math.min(1, Math.hypot(vx, vz) / 8);
    if (into > 1.3 && !b.sore) { b.events.push({ t: 'crash', k: hit.kind, f: into }); b.sore = 0.3; b.jolt = Math.min(1, into / 12); }
  }
  W.obstacles = all; fx = Math.sin(b.h); fz = -Math.cos(b.h); b.v = vx * fx + vz * fz; b.slip = -vx * fz + vz * fx; const go = (b.x - x0) * fx + (b.z - z0) * fz; b.dist += Math.hypot(b.x - x0, b.z - z0); b.wheel += (hand ? 0.15 : 1) * go / K.r;
  /* what eyes and ears need */
  const v = Math.abs(b.v); sp = Math.hypot(b.v, b.slip); let n = 0; while (v > GEARS[n + 1]) n++; const rev = clamp(0.18 + 0.72 * (n ? 0.35 + 0.65 * (v - GEARS[n]) / (GEARS[n + 1] - GEARS[n]) : v / GEARS[1]) + (pedal > 0.02 ? 0.10 : 0), 0.18, 1); b.engine += (rev - b.engine) * Math.min(1, dt * 7); b.load = (b.load || 0) + ((pedal > 0.02 || back ? 1 : 0) - (b.load || 0)) * Math.min(1, dt * 6);
  b.skid = loose ? 0 : clamp(Math.max((Math.abs(b.slip) - 1.2) / 4, hand && v > 2 ? 0.4 : 0, b.brake > 0.85 && v > 7 ? 0.45 : 0), 0, 1); b.jolt = (b.jolt || 0) * Math.exp(-dt * 6); b.foot = false; b.pedal = 0; b.coasting = false; b.lean = 0; b.squeal = 0; b.alt = 0; b.air = false;
  /* the body on its springs: out of the bend, down at the front when braking, up when pulling away */
  const pull = clamp((b.v - v0) / dt, -12, 9), side = clamp(b.v * b.yawRate, -9, 9) * (hand ? 0.7 : 1); b.push += (pull - b.push) * Math.min(1, dt * 12); const spring = (x, q, to) => { q += ((to - x) * 95 - q * 11) * dt; return [x + q * dt, q]; };
  [b.tilt, b.tiltV] = spring(b.tilt, b.tiltV, side * 0.0052 * K.soft); [b.nose, b.noseV] = spring(b.nose, b.noseV, b.push * 0.0042 * K.soft);
  const gy = W.groundY(b.x, b.z), step = gy - b.y; if (Math.abs(step) > 0.05 && Math.abs(step) < 0.3 && v > 1.5 && !b.kerb) { b.events.push({ t: 'kerb', f: Math.min(5, v), up: step > 0 }); b.bump += Math.min(1, v / 8); } b.kerb = Math.abs(step) > 0.05; b.y += step * Math.min(1, dt * 14); b.vy = 0; b.bump *= Math.exp(-dt * 7); b.shake += (f.r * clamp(v / 9, 0, 1) - b.shake) * Math.min(1, dt * 6);
}
/** The cars standing in town: which one is within reach, taking it, leaving it. */
export class Garage {
  constructor(world, things) { this.w = world; this.things = things; this.left = []; }
  /** The nearest parked car whose side is within arm's reach: { k, o, d } or null. */
  near(x, z, reach = 1.5) { let best = null; for (const k of CARS) for (const o of this.things[k] || []) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const K = SPEC[k], a = clamp(dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw), -K.arm, K.arm), d = Math.hypot(dx - Math.sin(o.yaw) * a, dz - Math.cos(o.yaw) * a) - K.rad; if (d < reach && (!best || d < best.d)) best = { k, o, d }; } return best; }
  /** Get in: the car leaves its place and becomes the ride. */
  take(b, { k, o }) { const l = this.things[k]; l.splice(l.indexOf(o), 1); for (const c of o.solid || []) this.w.dropCircle(c); const i = this.left.indexOf(o); if (i >= 0) this.left.splice(i, 1); b.board(k, { x: o.x, z: o.z, h: wrap(Math.PI - o.yaw) }, o.c); b.factory = o.own || o.c; }
  /** Get out: the car stays here, you stand beside it, on the driver's side if there is room. */
  leave(b, mode = 'foot') {
    const { x, z, h, kind, paint } = b, K = SPEC[kind], yaw = Math.PI - h, fx = Math.sin(h), fz = -Math.cos(h), o = { x, z, y: this.w.groundY(x, z), yaw, s: 1, c: paint, own: b.factory, r: 1.2 }; o.solid = [-K.arm, 0, K.arm].map((d) => this.w.addCircle(x + fx * d, z + fz * d, K.rad)); (this.things[kind] ||= []).push(o); this.left.push(o);
    let best = null; const D = K.rad + 0.45, E = K.arm + K.rad + 0.45; for (const [f, r] of [[0.2, -D], [0.2, D], [-1, -D], [-1, D], [-E, 0], [E, 0]]) { const p = { x: x + fx * f - fz * r, z: z + fz * f + fx * r }, q = { ...p }; this.w.push(q, 0.34); const far = Math.hypot(q.x - p.x, q.z - p.z) + (this.w.clear(x, z, q.x, q.z) ? 0 : 50); if (!best || far < best.far - 0.05) best = { far, ...q }; if (far < 0.02) break; }
    b.ride(mode); b.place({ x: best.x, z: best.z, h }); return o;
  }
}
