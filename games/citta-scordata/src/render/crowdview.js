/** The people of the street on screen: five light bodies, dyed clothes, doors that open, fires. */
import { ShaderMaterial, Mesh, BufferGeometry, BufferAttribute, Sphere, Vector3, Vector4 } from '../../vendor/three.js';
import { Person, preparePeople } from './actors.js';
import { PropBatch } from './static.js';
import { qaxis, qmul } from './rig.js';
import { G, COMMON, LIGHT, SURFACE } from './shading.js';
import { angDiff, clamp, damp } from '../core/math.js';
import { CROWD } from '../sim/crowd.js';

const NAMES = ['worker', 'woman', 'old', 'girl', 'child'], SP = new Sphere(new Vector3(), 1.2), Q = new Float32Array(4);

class FolkView extends Person {
  constructor(engine, rig, lods, body) { super(engine, rig, lods); this.body = body; this.t = 0; this.turn = 0; this.n = 0; this.acc = 0; }
  wear(q) { this.id = q.id; this.key = ''; this.fade = 1; this.px = q.x; this.pz = q.z; this.phase = Math.random(); this.t = Math.random() * 3; this.shown = false; const u = this.skin.u; u.uSize.value = q.size; q.tint.forEach((c, i) => u.uPal.value[i].set(...c)); }
  update(q, dt, cam, frustum) {
    const d = Math.hypot(q.x - cam.x, q.z - cam.z); SP.center.set(q.x, q.y + 0.9, q.z); const seen = d < 70 && (d < 4 || frustum.intersectsSphere(SP)); this.skin.show(seen); this.skin.shadow.visible = seen && d < 18; this.acc += dt;
    // feet follow the ground covered, not the clock: nobody skates, nobody walks on the spot
    const C = this.pk.clips, c = C[q.clip] ? q.clip : 'stand', w = c === 'walk' || c === 'run', gone = Math.hypot(q.x - this.px, q.z - this.pz); this.px = q.x; this.pz = q.z; this.t += dt; if (w && gone < 1) this.phase += gone / (C[c].stride * q.size); if (!seen) return;
    this.skin.lod(d > 9 ? 1 : 0); const every = d > 35 ? 4 : d > 16 ? 2 : 1; if (this.shown && ++this.n % every && c === this.key) { this.place(q); return; } this.shown = true;
    if (this.base(c, 0.18)) { this.t0 = this.t; if (!w && !C[c].loop) this.phase = 0; } const el = (this.t - this.t0) / C[c].dur; this.sample(this.pose, c, w ? this.phase % 1 : C[c].loop ? el : Math.min(1, el)); this.settle(this.acc);
    const L = q.look ? clamp(angDiff(Math.atan2(q.look.x - q.x, q.look.z - q.z), q.yaw), -1, 1) : 0; this.turn = damp(this.turn, L, 5, this.acc); this.acc = 0; if (Math.abs(this.turn) > 0.02) { const h = this.pose.q[this.sk.at.head]; qaxis(Q, 0, 1, 0, this.turn); qmul(h, Q, h); }
    this.sk.solve(this.pose); this.put(q.x, q.y, q.z, q.yaw);
  }
  place(q) { const u = this.skin.u; u.uRQ.value.set(0, Math.sin(q.yaw / 2), 0, Math.cos(q.yaw / 2)); u.uRP.value.set(q.x, q.y, q.z); }
}

/** The dark of a hallway, with a lamp somewhere at the back: people step out from behind it. */
const DOOR_V = `${COMMON} attribute vec3 aP; uniform vec4 uAt; uniform vec4 uDim; varying vec3 vP; varying vec2 vU; void main(){ float s = sin(uAt.w), c = cos(uAt.w); vec2 q = vec2(aP.x * uDim.x * uDim.z, uDim.w); vU = aP.xy; vP = uAt.xyz + vec3(q.x * c + q.y * s, aP.y * uDim.y, -q.x * s + q.y * c); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const DOOR_F = `${COMMON}${LIGHT}${SURFACE} varying vec3 vP; varying vec2 vU; void main(){ float r = length((vU - vec2(0.0, 0.62)) * vec2(1.1, 0.9)); vec3 c = vec3(0.010, 0.008, 0.007) + vec3(0.42, 0.20, 0.07) * exp(-r * r * 5.0) * (0.10 + 0.90 * uNight) * (0.4 + 0.6 * vU.y); gl_FragColor = vec4(finish(c, vP), 1.0); }`;

export class CrowdView {
  constructor(engine, city) { this.engine = engine; this.city = city; this.views = new Map(); this.idle = [[], [], [], [], []]; this.doors = []; this.fires = null; }
  body(q, packs) {
    if (!this.rig) { const p = preparePeople(packs.crowd); this.rig = { ...packs.hero, clips: { ...packs.hero.clips, ...p.clips } }; }
    const v = this.idle[q.body].pop() || new FolkView(this.engine, this.rig, packs.crowd.who[NAMES[q.body]], q.body); v.wear(q); return v;
  }
  update(sim, dt, cam, packs) {
    const C = sim.crowd, E = this.engine; if (!C || !packs.crowd || !packs.hero) return; C.max = CROWD[E.qName] ?? CROWD.media; const out = C.list.filter((q) => q.st !== 'in'), live = new Set(out.map((q) => q.id)); dt *= sim.timeScale;
    for (const [k, v] of this.views) if (!live.has(k) || this.sim !== sim) { v.skin.show(false); this.idle[v.body].push(v); this.views.delete(k); } this.sim = sim;
    for (const q of out) { let v = this.views.get(q.id); if (!v) this.views.set(q.id, v = this.body(q, packs)); v.update(q, sim.dialog ? Math.min(dt, 0.05) : dt, cam, E.frustum); }
    let n = 0; for (const [d, t] of C.opened) { const m = this.doors[n] || (this.doors[n] = this.leaf()); n++; m.k = m.d === d ? damp(m.k, clamp(t * 3), 9, dt) : 0.02; m.d = d; m.visible = true; const u = m.material.uniforms; u.uAt.value.set(d.x, d.y + (d.brick ? 0.16 : 0), d.z, d.yaw); u.uDim.value.set(d.brick ? 1.15 : 1.86, d.brick ? 1.98 : 2.42, m.k, d.brick ? -0.25 : -0.33); } for (; n < this.doors.length; n++) { this.doors[n].visible = false; this.doors[n].d = null; }
    // fires in the squares
    const F = C.fires; if (F.length && !this.fires) { this.fires = new PropBatch(this.city.props.barrel[0], F.map((f) => ({ ...f, yaw: 0, s: 0.8 })), {}); E.scene.add(this.fires.mesh); E.casters.add(this.fires.shadow); } if (this.fires) { this.fires.mesh.visible = this.fires.shadow.visible = !!F.length; if (F.length) this.fires.pick(cam, 60, E.frustum); }
  }
  leaf() { const g = new BufferGeometry(); g.setAttribute('aP', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...G, uAt: { value: new Vector4() }, uDim: { value: new Vector4() } }, vertexShader: DOOR_V, fragmentShader: DOOR_F })); m.frustumCulled = false; m.matrixAutoUpdate = false; this.engine.scene.add(m); return m; }
}
