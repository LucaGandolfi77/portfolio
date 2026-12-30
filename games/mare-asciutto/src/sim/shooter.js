/** Nives and her long gun: aim, breath, sway, recoil, bolt and magazine. */
import { clamp, hyp, lerp, smooth } from './math.js';
import { launch, zeroAngle } from './ballistics.js';
export const ZOOMS = [9, 5.5, 3.4, 2.1];   // field of view, degrees, top to bottom
export const EYE = { hip: 46, glass: 13 };
export const AMMO = ['sale', 'punta', 'fischio'];
export const BREATH = { hold: 4.6, back: 2.6, min: .5 };
export class Shooter {
  constructor(S, post) { this.S = S; this.yaw = 0; this.pitch = -.04; this.mode = 'hip'; this.zoom = 1; this.ammo = 'sale'; this.mag = 5; this.bolt = 0; this.reload = 0; this.air = 1; this.tired = 0; this.held = 0; this.steady = 0; this.kick = 0; this.kickV = 0; this.sx = 0; this.sy = 0; this.zero = 300; this.moving = 0; this.shots = 0; this.phase = S.rng.range(0, 50); this.post = post; this.jolt = 0; }
  get eye() { return this.S.map.posts[this.post]; }
  get fov() { return this.mode === 'scope' ? ZOOMS[this.zoom] : this.mode === 'glass' ? EYE.glass : EYE.hip; }
  get ready() { return this.bolt <= 0 && this.reload <= 0 && this.moving <= 0; }
  look(dx, dy) { this.yaw = clamp(this.yaw + dx, -1.15, 1.15); this.pitch = clamp(this.pitch + dy, -.42, .5); }
  step(dt, inp) {
    const S = this.S; this.look(inp.dx || 0, inp.dy || 0); this.bolt = Math.max(0, this.bolt - dt);
    if (this.reload > 0 && (this.reload -= dt) <= 0) { this.mag = 5; S.emit('loaded'); } if (this.moving > 0 && (this.moving -= dt) <= 0) { const gift = S.pouch(this.post); S.emit('arrived', { post: this.post, gift }); }
    const hold = !!inp.breath && this.tired <= 0 && this.air > 0 && this.mode === 'scope'; if (hold) { this.air = Math.max(0, this.air - dt / BREATH.hold); this.held += dt; if (this.air <= 0) { this.tired = 1.6; S.emit('gasp'); } } else { this.held = 0; this.tired = Math.max(0, this.tired - dt); this.air = Math.min(1, this.air + dt / BREATH.back * (this.tired > 0 ? .5 : 1)); }
    this.steady += ((hold ? 1 : 0) - this.steady) * Math.min(1, dt * (hold ? 7 : 4)); this.holding = hold; this.jolt = Math.max(0, this.jolt - dt * 1.4);
    // sway: slow breathing up and down, a small wander; radians
    this.phase += dt; const p = this.phase, wide = lerp(1.35, .16, this.steady) * (this.tired > 0 ? 1.9 : 1) * (S.sway ?? 1) + this.jolt * 5; this.sy = (Math.sin(p * 1.55) * .75 + Math.sin(p * .73 + 1) * .35 + Math.sin(p * 3.1) * .08) * wide * 1e-3; this.sx = (Math.sin(p * .91 + 2) * .62 + Math.sin(p * 1.87) * .28 + Math.sin(p * 4.3) * .06) * wide * 1e-3;
    this.kickV += (-this.kick * 90 - this.kickV * 13) * dt; this.kick += this.kickV * dt;
    if (inp.zero != null) this.zero = clamp(inp.zero, 50, 1000);
  }
  /** where the crosshair points right now */
  get line() { return { yaw: this.yaw + this.sx, pitch: this.pitch + this.sy + this.kick }; }
  /** where the barrel points: the sight is raised for the chosen distance */
  get barrel() { const l = this.line; return { yaw: l.yaw, pitch: l.pitch + zeroAngle(this.zero) }; }
  fire() {
    const S = this.S; if (!this.ready || this.mode === 'glass') return null; if (this.mag <= 0) { this.startReload(); return null; } if (S.stock[this.ammo] <= 0) { S.emit('empty', { ammo: this.ammo }); return null; }
    const a = this.barrel, spread = this.mode === 'hip' ? .006 : 0, b = launch(this.eye, a.yaw + S.rng.range(-spread, spread), a.pitch + S.rng.range(-spread, spread)); b.ammo = this.ammo; b.from = { ...this.eye }; b.mine = true; b.id = ++this.shots; if (Number.isFinite(S.stock[this.ammo])) S.stock[this.ammo]--; this.mag--; this.bolt = 1.15; this.kickV += .26; this.air = Math.max(0, this.air - .06); S.bolts.push(b); S.emit('shot', { ammo: b.ammo, id: b.id }); S.noise(b); if (this.mag <= 0) this.startReload(1.0); return b;
  }
  startReload(wait = 0) { if (this.reload > 0 || this.mag >= 5) return; this.reload = 2.1 + wait; this.S.emit('reload'); }
  move(post) { if (this.moving > 0 || post === this.post || !this.S.map.posts[post]) return false; this.post = post; this.moving = 3.2; this.mode = 'hip'; this.S.emit('move', { post }); return true; }
}
/** the size of a thing on the screen, in points, for a given field of view */
export const points = (size, dist, fov, height = 390) => height * size / (2 * dist * Math.tan(fov * Math.PI / 360));
export const gap = (a, b) => hyp(a.x - b.x, a.y - b.y, a.z - b.z);
export { smooth };
