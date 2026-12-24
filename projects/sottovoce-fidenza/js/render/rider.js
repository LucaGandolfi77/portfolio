/** The bicycle and the rider's hands, seen from the saddle. */
import * as T from '../../vendor/three.js';
import { geometry, wallMat, depthMat } from './city.js';
import { U } from './shade.js';
import { loadModel } from './models.js';
export const COATS = { spring: 0x5d6f5a, summer: 0x9fb0bd, autumn: 0x6b4a34, winter: 0x2f3a4a };
export class Rider {
  constructor(eng) { this.eng = eng; this.root = new T.Group(); this.root.rotation.order = 'YXZ'; eng.scene.add(this.root); this.kick = 0; this.sway = 0; this.look = { yaw: 0, pitch: 0 }; }
  async load(base) {
    const m = await loadModel(base + 'models/bike.svm'), x = this.x = m.extra, mat = this.mat = wallMat(), dep = depthMat(); this.sleeveTint = { value: new T.Vector3(0.4, 0.3, 0.2) };
    const mesh = (n, parent) => { const g = geometry(m[n]), o = new T.Mesh(g, mat); o.userData.depth = dep; o.frustumCulled = false; o.renderOrder = -2; parent.add(o); return o; };
    this.frame = mesh('frame', this.root); this.rear = mesh('wheel', this.root); this.rear.position.set(...x.rear); this.crank = mesh('crank', this.root); this.crank.position.set(...x.bb);
    const f = this.fork = new T.Group(); f.position.set(...x.pivot); this.root.add(f); const g = this.forkIn = new T.Group(); g.position.set(-x.pivot[0], -x.pivot[1], -x.pivot[2]); f.add(g); this.axis = new T.Vector3(...x.axis);
    mesh('front', g); this.frontW = mesh('wheel', g); this.frontW.position.set(...x.front); this.loads = {}; for (const k of ['spring', 'summer', 'autumn', 'winter']) this.loads[k] = mesh('load_' + k, g);
    this.hands = [mesh('hand_l', g), mesh('hand_r', g)]; const cols = m.sleeve.col; this.sleeves = [-1, 1].map((s) => { const o = mesh('sleeve', this.root); o.userData.s = s; return o; }); this.sleeveCol = cols; this.sleeveBase = Uint8Array.from(cols); return this;
  }
  dress(season, hand = null) {
    for (const k in this.loads) this.loads[k].visible = k === season; const c = COATS[season], a = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    for (const s of this.sleeves) { const q = s.geometry.attributes.aCol; for (let i = 0; i < q.count; i++) for (let k = 0; k < 3; k++) q.array[i * 4 + k] = Math.min(255, this.sleeveBase[i * 4 + k] / 128 * a[k]); q.needsUpdate = true; } void hand;
  }
  /** bike: the simulation. o: { calm, bob, fov, yaw, pitch } */
  update(b, dt, o = {}) {
    const calm = o.calm ? 0.25 : 1, t = this.t = (this.t || 0) + dt, r = this.root; r.position.set(b.x, b.y, b.z); r.rotation.set(0, -b.h, -b.lean * (o.calm ? 0.6 : 1)); r.updateMatrixWorld();
    const shake = b.shake * calm, rat = (f, p) => Math.sin(t * f + p) * Math.sin(t * f * 0.37 + p * 2); r.position.y += (rat(71, 0) * 0.0022 + rat(103, 1) * 0.0014) * shake + b.bump * 0.02 * calm; r.rotation.z += rat(83, 2) * 0.0022 * shake;
    this.fork.quaternion.setFromAxisAngle(this.axis, -b.steer * 0.9 + rat(67, 3) * 0.004 * shake); this.rear.rotation.x = -b.wheel; this.frontW.rotation.x = -b.wheel; this.crank.rotation.x = -b.crank; r.updateMatrixWorld(true);
    for (const s of this.sleeves) { const k = s.userData.s, w = this.wrist ||= new T.Vector3(); w.set(this.x.wrist[0] * k, this.x.wrist[1], this.x.wrist[2]); this.fork.updateMatrixWorld(true); this.forkIn.localToWorld(w); r.worldToLocal(w); s.position.copy(w); const e = new T.Vector3(k * 0.37, 1.09, 0.62).sub(w).normalize(); s.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), e); }
    { const L = this.lamp = (this.lamp || 0) + (0.30 + 0.70 * Math.min(1, Math.abs(b.v) / 2.2) - (this.lamp || 0)) * Math.min(1, dt * 3), a = b.h + b.steer * 0.6, fl = 1 + 0.05 * Math.sin(t * 31) * (1 - Math.min(1, b.v / 3)); U.uBeam.value.set(b.x + Math.sin(a) * 0.75, b.y + 0.82, b.z - Math.cos(a) * 0.75, L * fl); U.uBeamD.value.set(Math.sin(a), -0.13, -Math.cos(a)).normalize(); } // the dynamo
    /* eyes: they lead into the bend and stay level while the bicycle leans */
    const bob = o.bob === false || o.calm ? 0 : 1, ph = b.crank * 2, ped = b.pedal > 0.3 ? 1 : 0; this.sway += (ped - this.sway) * Math.min(1, dt * 3); this.lead = (this.lead || 0) + (Math.max(-0.42, Math.min(0.42, b.yawRate * 0.42)) - (this.lead || 0)) * Math.min(1, dt * 2.6); this.nod = (this.nod || 0) + (b.brake * Math.min(b.v, 3) * 0.012 - (this.nod || 0)) * Math.min(1, dt * 4);
    const c = this.eng.cam, side = Math.sin(b.crank) * 0.010 * this.sway * bob, px = side - b.lean * 0.16, py = 1.60 + Math.sin(ph) * 0.006 * this.sway * bob + b.bump * 0.012 * calm + (rat(47, 5) * 0.0015) * shake, pz = 0.58 + (o.back || 0); const sn = Math.sin(b.h), cs = Math.cos(b.h);
    c.position.set(b.x + px * cs - pz * sn, b.y + py, b.z + px * sn + pz * cs); c.rotation.set(-0.115 - this.nod * calm + (o.pitch || 0) + rat(59, 4) * 0.0011 * shake, -b.h - this.lead * (o.calm ? 0.5 : 1) - (o.yaw || 0), -b.lean * 0.30 * (o.calm ? 0 : 1) + side * 0.12);
  }
}
