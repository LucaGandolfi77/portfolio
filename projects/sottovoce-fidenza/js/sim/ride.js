/**
 * The traveller: on a bicycle, on foot, on a kick scooter, on a moped or with a jetpack. Fixed 120 Hz steps, no graphics, testable in Node.
 * Heading 0 looks north (-z) and grows clockwise. Units: metres, seconds, radians.
 */
import { SURF, FEEL } from './world.js';
import { MODES } from './modes.js';
import { drive, SPEC } from './drive.js';
const G = 9.81, STEP = 1 / 120;
export const CRUISE = MODES.bike.cruise, FAST = MODES.bike.fast, MAX_LEAN = MODES.bike.lean;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

export class Ride {
  constructor(world, at = { x: -300, z: 0, h: 1.4 }, mode = 'bike') { this.world = world; this.mode = mode; this.k = MODES[mode]; this.place(at); }
  /** Changes vehicle on the spot. From the air you come down first. */
  ride(mode) { if (!MODES[mode] || this.alt > 1.5 && mode !== 'jet') return false; this.mode = mode; this.k = MODES[mode]; const { x, z, h, dist } = this; this.place({ x, z, h }); this.dist = dist; return true; }
  /** Takes the wheel of a car of this shape and colour (see Garage in drive.js). */
  board(kind, at, paint) { const { dist } = this; this.mode = 'car'; this.kind = kind; this.paint = paint; this.k = SPEC[kind]; this.place(at); this.dist = dist; }
  place({ x, z, h = 0 }) {
    Object.assign(this, { x, z, h, v: 0, steer: 0, lean: 0, crank: 0, wheel: 0, dist: 0, y: 0, vy: 0, pitch: 0, shake: 0, bump: 0, brake: 0, pedal: 0, coasting: false, yawRate: 0, acc: 0, foot: true, squeal: 0, alt: 0, air: false, thrust: 0, engine: 0, idle: 0, slip: 0, skid: 0, load: 0, jolt: 0, scrape: 0, sore: 0, tilt: 0, tiltV: 0, nose: 0, noseV: 0, push: 0 });
    this.surf = this.world.surfaceAt(x, z); this.y = this.world.groundY(x, z); this.events = [];
  }
  /** input: steer -1..1, pedal 0..1 (over 1 = hurry), brake 0..1, back: bool */
  update(dt, input) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= STEP) { this.acc -= STEP; if (this.k.car) drive(this, STEP, input); else if (this.k.wheels) this.#step(STEP, input); else if (this.mode === 'jet' && (this.air || input.up > 0)) this.#fly(STEP, input); else this.#walk(STEP, input); }
  }
  #step(dt, inp) {
    const s = clamp(inp.steer || 0, -1, 1), pedal = clamp(inp.pedal || 0, 0, 1.3), brake = clamp(inp.brake || 0, 0, 1);
    this.surf = this.world.surfaceAt(this.x, this.z);
    const f = FEEL[this.surf], K = this.k, WB = K.wb, MAX_LEAN = K.lean;
    /* speed: a relaxed rider, a heavy bicycle; motors slow down by themselves behind people */
    let want = pedal <= 1 ? pedal * K.cruise : K.cruise + (pedal - 1) / 0.3 * (K.fast - K.cruise); if (K.motor) { const c = this.#ahead(); if (c < want) { want = c; if (this.v > c + 0.3) this.v -= Math.min(this.v - c, K.stop * 0.9 * dt); } this.idle = Math.abs(this.v) < 0.3 && pedal < 0.02 ? this.idle + dt : 0; this.engine += ((this.idle > 1.4 ? 0 : 0.35 + 0.65 * Math.min(1, this.v / K.fast + (pedal > 0.02 && this.v < want ? 0.25 : 0))) - this.engine) * Math.min(1, dt * 4); }
    const push = pedal > 0.02 ? clamp((want / Math.sqrt(f.drag) - this.v) * 0.9, 0, K.acc) : 0;
    const roll = this.v > 0.02 ? (0.035 + 0.05 * (f.drag - 1)) + 0.0075 * this.v * this.v * f.drag : 0;
    this.pedal += ((push > 0.01 || (pedal > 0.02 && this.v < want + 0.3) ? 1 : 0) - this.pedal) * Math.min(1, dt * 5);
    this.coasting = this.pedal < 0.3 && this.v > 0.6;
    this.brake += (brake - this.brake) * Math.min(1, dt * 9);
    if (this.v > -0.01) this.v = Math.max(0, this.v + (push - roll - this.brake * K.stop) * dt);
    if (inp.back && this.v < 0.05) this.v = -0.7; else if (this.v < 0) this.v = Math.min(0, this.v + 2.5 * dt);
    if (this.v < 0.12 && this.v >= 0 && pedal < 0.02) this.v = 0;
    this.foot = Math.abs(this.v) < 0.75;
    /* steering: the faster you go the smaller the angle, limited by a comfortable lean */
    const va = Math.max(Math.abs(this.v), 0.9), lim = Math.min(0.85, Math.atan(WB * G * Math.tan(MAX_LEAN) * 0.8 / (va * va)));
    const target = s * lim * (0.72 + 0.28 * Math.abs(s));
    this.steer += (target - this.steer) * Math.min(1, dt * (this.v < 1.5 ? 6.5 : 5));
    this.yawRate = this.v * Math.tan(this.steer) / WB;
    if (Math.abs(this.v) < 0.6 && Math.abs(s) > 0.1) this.yawRate += s * 0.95 * (1 - Math.abs(this.v) / 0.6); // foot down, turning the bike round
    this.h = wrap(this.h + this.yawRate * dt);
    const lean = clamp(Math.atan(this.v * this.yawRate / G), -MAX_LEAN, MAX_LEAN);
    this.lean += (lean - this.lean) * Math.min(1, dt * 7);
    /* move */
    const fx = Math.sin(this.h), fz = -Math.cos(this.h), d = this.v * dt;
    this.x += fx * d; this.z += fz * d; this.dist += Math.abs(d); this.wheel += d / K.r;
    if (this.pedal > 0.3 && !K.motor) this.crank += d / 0.35 * 0.46;
    /* touching things: slide along, never punish */
    const nose = { x: this.x + fx * K.nose, z: this.z + fz * K.nose }, ox = nose.x, oz = nose.z;
    let hit = this.world.push(nose, 0.3); this.x += nose.x - ox; this.z += nose.z - oz;
    const hit2 = this.world.push(this, 0.32); hit ||= hit2;
    if (hit) {
      const into = -(fx * hit.x + fz * hit.z);           // 1 = head-on
      if (into > 0.05 && this.v > 0) {
        if (into * this.v > 0.7) this.events.push({ t: 'touch', k: hit.kind, f: into * this.v });
        const side = Math.sign(fx * hit.z - fz * hit.x) || 1;
        this.h = wrap(this.h + side * into * Math.min(1.2, this.v) * 1.9 * dt * (into < 0.93 ? 1 : 0.2));
        this.v *= Math.max(0, 1 - into * into * 9 * dt);
        if (into > 0.8) this.v = Math.min(this.v, 0.5);
      }
    }
    /* ground: kerbs, bridges, the rattle of stones */
    const gy = this.world.groundY(this.x, this.z), step = gy - this.y;
    if (Math.abs(step) > 0.05 && Math.abs(step) < 0.3 && this.v > 0.8 && !this.kerb) { this.events.push({ t: 'kerb', f: this.v, up: step > 0 }); this.bump += (step > 0 ? 1 : -0.7) * Math.min(1, this.v / 5); if (step > 0) this.v *= 0.93; }
    this.kerb = Math.abs(step) > 0.05;
    this.vy += (step * 260 - this.vy * 26) * dt; this.y += this.vy * dt;
    this.bump *= Math.exp(-dt * 7);
    this.shake += (f.r * clamp(this.v / 3.4, 0, 1.25) - this.shake) * Math.min(1, dt * 6);
    this.squeal = this.brake > 0.75 && this.v > 1.2 ? this.brake : 0;
  }
  /** The speed that still leaves room to stop behind whoever is in front. */
  #ahead() { const fx = Math.sin(this.h), fz = -Math.cos(this.h); let c = 99; for (const o of this.world.obstacles) { const dx = o.x - this.x, dz = o.z - this.z, f = dx * fx + dz * fz - o.r - 1.5; if (f > -1 && f < 14 && Math.abs(-dx * fz + dz * fx) < o.r + 0.55) c = Math.min(c, Math.max(0.5, f * 0.8)); } return c; }
  /* ---- on foot */
  #walk(dt, inp) {
    const K = MODES.foot, s = clamp(inp.steer || 0, -1, 1), p = inp.brake > 0.1 && !inp.back ? 0 : clamp(inp.pedal || 0, 0, 1.3); this.surf = this.world.surfaceAt(this.x, this.z); const f = FEEL[this.surf];
    const want = inp.back && !p ? -0.9 : (p <= 1 ? p * K.cruise : K.cruise + (p - 1) / 0.3 * (K.fast - K.cruise)) / Math.sqrt(Math.sqrt(f.drag)); this.v += clamp((want - this.v) * 7, -K.stop, K.acc) * dt; if (Math.abs(this.v) < 0.02 && !want) this.v = 0;
    this.yawRate += (s * (2.3 - 0.2 * Math.abs(this.v)) - this.yawRate) * Math.min(1, dt * 12); this.h = wrap(this.h + this.yawRate * dt); this.lean += (0 - this.lean) * Math.min(1, dt * 6); this.steer = 0; this.brake = 0; this.coasting = false; this.foot = true; this.pedal = Math.abs(this.v) > 0.2 ? 1 : 0; this.thrust += (0 - this.thrust) * Math.min(1, dt * 3); this.engine += (0 - this.engine) * Math.min(1, dt * 2);
    const d = this.v * dt, was = Math.floor(this.crank / Math.PI); this.x += Math.sin(this.h) * d; this.z -= Math.cos(this.h) * d; this.dist += Math.abs(d); this.crank += d * 4.3 / (1 + Math.max(0, Math.abs(this.v) - 1.4) * 0.28); if (Math.floor(this.crank / Math.PI) !== was) this.events.push({ t: 'step', f: Math.abs(this.v) });
    const hit = this.world.push(this, 0.3); if (hit) { const into = -(Math.sin(this.h) * hit.x - Math.cos(this.h) * hit.z); if (into > 0.6 && this.v > 0) this.v *= Math.max(0, 1 - into * 5 * dt); } const g = this.world.groundY(this.x, this.z); this.y += (g - this.y) * Math.min(1, dt * 14); this.alt = 0; this.air = false; this.vy = 0; this.bump = 0; this.shake = 0;
  }
  /* ---- in the air */
  #fly(dt, inp) {
    const W = this.world, K = this.k, s = clamp(inp.steer || 0, -1, 1), p = clamp(inp.pedal || 0, 0, 1.3), up = clamp(inp.up || 0, -1, 1), brake = clamp(inp.brake || 0, 0, 1); this.surf = W.surfaceAt(this.x, this.z);
    const want = inp.back && !p ? -1.6 : p <= 1 ? p * K.cruise : K.cruise + (p - 1) / 0.3 * (K.fast - K.cruise); this.v += clamp((want - this.v) * 1.6, -(brake ? K.stop : 2.2), K.acc) * dt; if (Math.abs(this.v) < 0.03 && !want) this.v = 0;
    this.yawRate += (s * 1.5 - this.yawRate) * Math.min(1, dt * 5); this.h = wrap(this.h + this.yawRate * dt); this.lean += (clamp(this.v * this.yawRate / G, -0.5, 0.5) - this.lean) * Math.min(1, dt * 4); const fx = Math.sin(this.h), fz = -Math.cos(this.h);
    /* high up, roofs in the way are climbed; low down, the walls simply hold you in the street */
    let climb = up * (up > 0 ? 5 : 4.2); if (this.y > 6 && this.v > 0.5) { let top = 0; for (let d = 1.5; d < 4 + this.v * 1.4; d += 1.5) top = Math.max(top, W.topAt(this.x + fx * d, this.z + fz * d)); if (top > 0 && this.y < top + 2.4 && top - this.y < 14) { climb = Math.max(climb, 5); this.v = Math.max(1.2, this.v - 5 * dt); } }
    const roof = W.topAt(this.x, this.z), over = roof > 0 && this.y > roof - 0.5, wet = W.riverDist(this.x, this.z) < 1.2, ground = W.groundY(this.x, this.z), floor = over ? roof + 1.7 : wet ? ground + 1.6 : ground; if (climb < 0) climb = -Math.min(-climb, Math.max(0.7, (this.y - floor) * 1.4)); if (climb > 0) climb = Math.min(climb, K.top - this.y); if (roof > 0 && !over && this.y > 2.2) climb = Math.min(climb, 0);
    this.vy += (climb - this.vy) * Math.min(1, dt * 3); this.y += this.vy * dt; if (this.y < floor) { this.y += over || wet ? Math.min(6 * dt, floor - this.y) : floor - this.y; if (this.vy < 0) this.vy = 0; }
    const x0 = this.x, z0 = this.z, d = this.v * dt; this.x += fx * d; this.z += fz * d; this.dist += Math.abs(d); let near = 0; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) near = Math.max(near, W.topAt(this.x + a, this.z + b)); let hit = null;
    if (this.y - ground < 2.2) hit = W.push(this, 0.45); else { if (near > 0 && this.y < near + 1.5) hit = W.pushWalls(this, 0.6); W.keepIn(this); const t = W.topAt(this.x, this.z); if (t > 0 && this.y < t + 0.8 && this.y > 3) { if (this.y > t - 1.2) this.y += Math.min(6 * dt, t + 0.8 - this.y); else { this.x = x0; this.z = z0; hit = { kind: 0 }; } } } if (hit) { if (this.v > 3) this.events.push({ t: 'touch', k: hit.kind, f: Math.min(2, this.v * 0.3) }); this.v *= Math.max(0, 1 - 4 * dt); }
    this.alt = this.y - ground; this.air = this.alt > 0.03 || up > 0; this.foot = !this.air; this.thrust += ((this.air ? 0.45 + Math.max(0, this.vy) * 0.09 + Math.abs(this.v) * 0.02 : 0) - this.thrust) * Math.min(1, dt * 5); this.engine = this.thrust; this.pedal = 0; this.steer = 0; this.brake = 0; this.coasting = false; this.shake = 0; this.bump = 0; this.pitch += (clamp(this.v / K.fast, -0.3, 1) * 0.42 - this.pitch) * Math.min(1, dt * 3); if (!this.air) { this.pitch = 0; this.vy = 0; }
  }
}
export { wrap };
