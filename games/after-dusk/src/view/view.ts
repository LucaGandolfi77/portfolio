/** Turns a World into a picture: camera, hands, doors, curtains, glass, things and the unanswered. */
import * as THREE from 'three';
import { Stage, type Quality } from './stage';
import { Actor } from './actors';
import { Hands } from './hands';
import * as SH from './shaders';
import type { World } from '../sim/world';
import type { Place } from '../sim/place';
import type { ZoneId } from '../sim/types';

const clock = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export { clock };
interface Drape { id: string; l: THREE.Mesh; r: THREE.Mesh; w: number; k: number }
export class View {
  readonly stage: Stage; hands!: Hands; private actors = new Map<number, Actor>(); private things = new Map<string, { m: THREE.Mesh; model: string }>(); private doors: THREE.Mesh[] = []; private drapes: Drape[] = []; private glass: THREE.Mesh[] = []; private place: Place | null = null; private bob = 0; private tdir = new THREE.Vector3(0, 0, -1); private lids = 1; private lost = 0; private lag = { x: 0, y: 0, yaw: 0, pitch: 0 }; private near = 0; private down = 0; private jolt = 0; time = 0; shown: ZoneId | null = null; look = 0; names: (w: World) => { name: string; sub: string } = () => ({ name: '', sub: '' }); still = false;
  constructor(host: HTMLElement, tier: Quality) { this.stage = new Stage(host, tier); }
  async init(): Promise<void> { await this.stage.init(); this.hands = new Hands(this.stage); }
  async goto(id: ZoneId): Promise<void> { await this.stage.show(id); this.shown = id; }
  hit(v: number): void { this.jolt = Math.max(this.jolt, v); }
  private dress(w: World): void {
    const p = w.place, s = this.stage, D = Math.PI / 180; this.place = p; for (const m of [...this.doors, ...this.glass, ...this.drapes.flatMap((d) => [d.l, d.r])]) { s.dyn.remove(m); (m.material as THREE.Material).dispose(); } this.actors.forEach((a) => a.remove()); this.actors.clear(); this.things.forEach((t) => s.dyn.remove(t.m)); this.things.clear();
    this.doors = p.doors.map((d) => { const m = s.model(d.model, 'DYN', { side: THREE.DoubleSide }); m.position.set(d.x, 0, d.z); s.dyn.add(m); return m; });
    const cur = Object.keys(p.def.spots).filter((k) => k.startsWith('cur_')); this.drapes = []; this.glass = [];
    p.def.windows.forEach((v, i) => {
      const [x, y, z, rot, W, H] = v, side = rot ? Math.sign(-x) || 1 : -1; const g = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ vertexShader: SH.GLASS_VERT, fragmentShader: SH.GLASS_FRAG, uniforms: { ...s.u, uDrops: { value: w.rain } }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); g.position.set(x, y + H / 2, z); g.rotation.y = rot * D; g.renderOrder = 6; s.dyn.add(g); this.glass.push(g);
      const id = cur[i]; if (!id) return; const mk = (k: number) => { const m = s.model('curtain', 'DYN', { side: THREE.DoubleSide }); (m.material as THREE.ShaderMaterial).uniforms.uTintAll.value.set(.62, .5, .42); const o = rot ? [x + side * .22, z + k * (W / 2 + .1)] : [x + k * (W / 2 + .1), z - .22]; m.position.set(o[0], y + H + .12, o[1]); m.rotation.y = rot ? (k < 0 ? -90 * D : 90 * D) : (k < 0 ? 0 : 180 * D); s.dyn.add(m); return m; }; this.drapes.push({ id, l: mk(-1), r: mk(1), w: W / 2 + .13, k: w.curtains.has(id) ? 1 : 0 });
    });
  }
  /** a: how far between the last step and the next */
  frame(w: World, prev: { x: number; z: number }, a: number, dt: number): void {
    const s = this.stage, e = w.emma, h = s.hud, q = w.place; if (w.place !== this.place) this.dress(w); this.time += dt; h.time = this.time; const cam = s.cam, shake = s.looks.shake;
    const moved = e.speed * dt; this.bob += moved * (e.run ? 3.4 : 4.1); const amp = Math.min(1, e.speed / 2) * shake, pan = e.panic / 100; this.down += ((e.faint > .8 ? 1 : 0) - this.down) * Math.min(1, dt * 2.6); this.jolt = Math.max(0, this.jolt - dt * 2.4);
    const jx = Math.sin(this.time * 31) * this.jolt * .012 * shake, jy = Math.sin(this.time * 37 + 2) * this.jolt * .012 * shake; cam.position.set(prev.x + (e.x - prev.x) * a + Math.cos(e.yaw) * Math.sin(this.bob) * .012 * amp, e.eye + Math.abs(Math.cos(this.bob)) * .022 * amp - .011 * amp + Math.sin(this.time * (1.4 + pan * 2.4)) * .006 * (.6 + pan) - this.down * .55, prev.z + (e.z - prev.z) * a - Math.sin(e.yaw) * Math.sin(this.bob) * .012 * amp);
    const sway = shake * pan * pan; cam.rotation.set(e.pitch + jy + Math.sin(this.time * .83) * .012 * sway - this.down * .2, e.yaw + jx + Math.sin(this.time * .61) * .014 * sway, Math.sin(this.bob) * .003 * amp + Math.sin(this.time * .5) * .02 * sway + this.down * .22 * shake, 'YXZ'); cam.updateMatrixWorld();
    // hands
    const land = !!w.call?.land && w.phone.hold !== 'torch', using = !!w.using || this.look > 0; this.look = Math.max(0, this.look - dt); this.lag.x += ((e.yaw - this.lag.yaw) * .9 - this.lag.x) * Math.min(1, dt * 9); this.lag.y += ((this.lag.pitch - e.pitch) * .7 - this.lag.y) * Math.min(1, dt * 9); if (Math.abs(e.yaw - this.lag.yaw) > .5) this.lag.x = 0; this.lag.yaw += (e.yaw - this.lag.yaw) * Math.min(1, dt * 10); this.lag.pitch += (e.pitch - this.lag.pitch) * Math.min(1, dt * 10);
    const ph = w.phone, right = land ? 'land' : ph.ring && !ph.ring.land ? 'look' : ph.hold; this.hands.update(dt, { right: right === 'speaker' ? 'look' : right, left: using ? 'reach' : e.breathing ? 'chest' : 'away', land, bob: this.bob, bobAmp: amp, panic: pan, time: this.time, lagX: this.lag.x, lagY: this.lag.y, narrow: cam.aspect < 1 }); this.hands.group.visible = !e.hidden && !this.still;
    const who = this.names(w); this.hands.screen({ ...who, battery: Math.round(ph.battery), signal: Math.round(ph.signal * 4) / 4, clock: clock(w.clock), ringing: !!ph.ring && !ph.ring.land, talking: !!w.call && !w.call.land, torch: ph.hold === 'torch', secs: Math.floor(w.call ? w.beatTime : 0) });
    // the torch lags a little behind the eyes
    const d = cam.getWorldDirection(new THREE.Vector3()); this.tdir.lerp(d, Math.min(1, dt * 11)).normalize(); const tp = new THREE.Vector3(.1 * (this.hands.mirror ? -1 : 1), -.16, -.32).applyMatrix4(cam.matrixWorld); const weak = ph.battery < 8 ? .55 + .2 * Math.sin(this.time * 5) : 1; const on = w.lightOn && w.frozen <= 0 ? weak : 0;
    // doors, curtains, things
    q.doors.forEach((o, i) => { const base = o.axis === 'z' ? -Math.PI / 2 : 0; this.doors[i].rotation.y = base + o.angle * o.swing * 1.62; });
    for (const c of this.drapes) { c.k += ((w.curtains.has(c.id) ? 1 : 0) - c.k) * Math.min(1, dt * 3.4); const W = .2 + (c.w - .2) * c.k; for (const m of [c.l, c.r]) m.scale.set(W, 1.72, 1); }
    for (const g of this.glass) (g.material as THREE.ShaderMaterial).uniforms.uDrops.value = w.rain;
    for (const [k, t] of w.things) { let o = this.things.get(k); if (o && o.model !== t.model) { s.dyn.remove(o.m); this.things.delete(k); o = undefined; } if (!o) { if (!s.hasModel(t.model)) continue; o = { m: s.model(t.model), model: t.model }; this.things.set(k, o); s.dyn.add(o.m); } o.m.position.set(t.x, t.y, t.z); o.m.rotation.y = t.rot * Math.PI / 180; if (t.model === 'lever') o.m.rotation.x = t.v; o.m.visible = t.on; }
    for (const [k, o] of this.things) if (!w.things.has(k)) { s.dyn.remove(o.m); this.things.delete(k); }
    // the unanswered
    let near = 0; for (const o of w.shades) { let v = this.actors.get(o.id); if (!v) { v = new Actor(s, o.kind); this.actors.set(o.id, v); } near = Math.max(near, 1 - o.near / 5); v.update(o, this.time, dt, o.kind === 'spill' ? this.wall(q, o.x, o.z) : null, on > 0); }
    for (const [k, v] of this.actors) if (!w.shades.some((o) => o.id === k)) { v.update(null, this.time, dt); if (v.dead) { v.remove(); this.actors.delete(k); } }
    this.near += (Math.max(0, near) - this.near) * Math.min(1, dt * 3); h.near = this.near; h.panic = pan; this.lost = w.blackout > 0 ? Math.min(1, this.lost + dt * 3.2) : Math.max(0, this.lost - dt * 1.2); const fr = w.frozen > 0 ? 1 - Math.abs(w.frozen - .55) / .55 : 0; h.fade = Math.max(this.lost, Math.min(1, fr * 2.2), this.shown !== q.id ? 1 : 0); this.lids += ((e.breathing ? .52 + .1 * Math.sin(e.breath * 1.93) : e.faint > 0 ? .28 + .2 * Math.sin(this.time * 2) : e.hidden ? .42 : 1) - this.lids) * Math.min(1, dt * 2.4); h.lids = this.lids > .985 ? 1 : this.lids;
    if (this.shown === q.id) s.light(w, dt, { p: tp, d: this.tdir, on }); s.render(dt);
  }
  private wall(q: Place, x: number, z: number): { x: number; z: number; ax: 'x' | 'z'; s: number } | null { let b: { x: number; z: number; ax: 'x' | 'z'; s: number } | null = null, bd = 1.15; for (const c of q.def.boxes) { if (c[4] < 2.2) continue; if (x > c[0] && x < c[2]) { const lo = Math.abs(z - c[1]), hi = Math.abs(z - c[3]), d = Math.min(lo, hi); if (d < bd) { bd = d; b = { x, z: lo < hi ? c[1] - .02 : c[3] + .02, ax: 'x', s: 1 - d / 1.15 }; } } if (z > c[1] && z < c[3]) { const lo = Math.abs(x - c[0]), hi = Math.abs(x - c[2]), d = Math.min(lo, hi); if (d < bd) { bd = d; b = { x: lo < hi ? c[0] - .02 : c[2] + .02, z, ax: 'z', s: 1 - d / 1.15 }; } } } return b; }
}
