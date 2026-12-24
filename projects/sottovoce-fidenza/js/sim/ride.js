/**
 * The bicycle. Fixed 120 Hz steps, no graphics, testable in Node.
 * Heading 0 looks north (-z) and grows clockwise. Units: metres, seconds, radians.
 */
import { SURF, FEEL } from './world.js';
const G = 9.81, WB = 1.08, STEP = 1 / 120;
export const CRUISE = 4.4, FAST = 6.6, MAX_LEAN = 0.42;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

export class Ride {
  constructor(world, at = { x: -300, z: 0, h: 1.4 }) { this.world = world; this.place(at); }
  place({ x, z, h = 0 }) {
    Object.assign(this, { x, z, h, v: 0, steer: 0, lean: 0, crank: 0, wheel: 0, dist: 0, y: 0, vy: 0, pitch: 0, shake: 0, bump: 0, brake: 0, pedal: 0, coasting: false, yawRate: 0, acc: 0, foot: true, squeal: 0 });
    this.surf = this.world.surfaceAt(x, z); this.y = this.world.groundY(x, z); this.events = [];
  }
  /** input: steer -1..1, pedal 0..1 (over 1 = hurry), brake 0..1, back: bool */
  update(dt, input) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= STEP) { this.acc -= STEP; this.#step(STEP, input); }
  }
  #step(dt, inp) {
    const s = clamp(inp.steer || 0, -1, 1), pedal = clamp(inp.pedal || 0, 0, 1.3), brake = clamp(inp.brake || 0, 0, 1);
    this.surf = this.world.surfaceAt(this.x, this.z);
    const f = FEEL[this.surf];
    /* speed: a relaxed rider, a heavy bicycle */
    const want = pedal <= 1 ? pedal * CRUISE : CRUISE + (pedal - 1) / 0.3 * (FAST - CRUISE);
    const push = pedal > 0.02 ? clamp((want / Math.sqrt(f.drag) - this.v) * 0.9, 0, 0.95) : 0;
    const roll = this.v > 0.02 ? (0.035 + 0.05 * (f.drag - 1)) + 0.0075 * this.v * this.v * f.drag : 0;
    this.pedal += ((push > 0.01 || (pedal > 0.02 && this.v < want + 0.3) ? 1 : 0) - this.pedal) * Math.min(1, dt * 5);
    this.coasting = this.pedal < 0.3 && this.v > 0.6;
    this.brake += (brake - this.brake) * Math.min(1, dt * 9);
    if (this.v > -0.01) this.v = Math.max(0, this.v + (push - roll - this.brake * 3.1) * dt);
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
    this.x += fx * d; this.z += fz * d; this.dist += Math.abs(d); this.wheel += d / 0.35;
    if (this.pedal > 0.3) this.crank += d / 0.35 * 0.46;
    /* touching things: slide along, never punish */
    const nose = { x: this.x + fx * 0.55, z: this.z + fz * 0.55 }, ox = nose.x, oz = nose.z;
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
}
export { wrap };
