/** The traveller: vehicle and hands seen from the saddle, or the whole figure seen from behind. */
import * as T from '../../vendor/three.js';
import { geometry, wallMat, depthMat } from './city.js';
import { U } from './shade.js';
import { body } from './body.js';
import { loadModel } from './models.js';
export const COATS = { spring: 0x5d6f5a, summer: 0x9fb0bd, autumn: 0x6b4a34, winter: 0x2f3a4a };
/* eyes: height and distance behind the middle; camera behind: distance and height */
const EYE = { foot: [1.63, -0.02], bike: [1.60, 0.58], kick: [1.60, 0.42], moped: [1.50, 0.54], jet: [1.55, 0.34] }, FAR = { foot: [3.1, 1.95], bike: [3.8, 2.05], kick: [3.5, 2.05], moped: [4.2, 2.0], jet: [5.2, 2.5] };
const LAMP = { foot: [0, 1.0, 0.30, 0.45], bike: [0.75, 0.82, 0.30, 1], kick: [0.5, 0.9, 0.85, 0.85], moped: [0.6, 0.9, 1.15, 1.35], jet: [0.3, 1.0, 1.1, 1.1] };
const FLAME_V = `in vec2 aK; uniform float uTime,uPow; out vec2 q; out float k; void main(){ q=vec2(uv.x*2.-1.,uv.y); k=aK.x; float l=.16+uPow*.62*(.86+.14*sin(uTime*41.+aK.x*9.)); vec3 p=position; p.y-=uv.y*l; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, FLAME_F = `precision highp float; in vec2 q; in float k; uniform float uTime,uPow; out vec4 o; void main(){ float w=mix(.62,.10,q.y); float a=smoothstep(w,w*.25,abs(q.x))*(1.-smoothstep(.35,1.,q.y))*min(1.,uPow*2.2); vec3 c=mix(vec3(.72,.86,1.),vec3(1.,.66,.28),smoothstep(.05,.55,q.y)); o=vec4(c,a*.85); }`;
export class Rider {
  constructor(eng) { this.eng = eng; this.root = new T.Group(); this.root.rotation.order = 'YXZ'; eng.scene.add(this.root); this.sway = 0; this.mode = 'bike'; this.stand = 1; }
  async load(base) {
    const [m, z] = await Promise.all([loadModel(base + 'models/bike.svm'), loadModel(base + 'models/mezzi.svm')]), mat = wallMat(), dep = depthMat(); this.x = m.extra; this.zx = z.extra;
    const mesh = (g, parent, M = mat, d = dep) => { const o = new T.Mesh(g.isBufferGeometry ? g : geometry(g), M); o.userData.depth = d; o.frustumCulled = false; o.renderOrder = -2; parent.add(o); return o; }, hands = [geometry(m.hand_l), geometry(m.hand_r)], sleeve = geometry(m.sleeve); this.kits = {}; this.hands = [];
    const kit = (k, x, frame, front, wheel, grip) => { const g = new T.Group(), K = this.kits[k] = { g }; this.root.add(g); mesh(frame, g); const wg = geometry(wheel); K.rear = mesh(wg, g); K.rear.position.set(...x.rear); K.fork = new T.Group(); K.fork.position.set(...x.pivot); g.add(K.fork); K.in = new T.Group(); K.in.position.set(-x.pivot[0], -x.pivot[1], -x.pivot[2]); K.fork.add(K.in); K.axis = new T.Vector3(...x.axis); mesh(front, K.in); K.front = mesh(wg, K.in); K.front.position.set(...x.front); K.grip = grip; K.hold = new T.Group(); K.hold.position.set(...grip); K.in.add(K.hold); return K; };
    const B = kit('bike', m.extra, m.frame, m.front, m.wheel, [0, 0, 0]); this.crank = mesh(m.crank, B.g); this.crank.position.set(...m.extra.bb); this.loads = {}; for (const k of ['spring', 'summer', 'autumn', 'winter']) this.loads[k] = mesh(m['load_' + k], B.in);
    for (const k of ['moped', 'kick']) kit(k, z.extra[k], z[k + '_frame'], z[k + '_front'], z[k + '_wheel'], z.extra[k].grip);
    const J = this.kits.jet = { g: new T.Group(), hold: new T.Group() }; this.root.add(J.g); J.in = J.g; J.hold.position.set(...z.extra.jet.grip); J.g.add(J.hold); mesh(z.jet_sticks, J.g); this.kits.foot = { g: new T.Group() };
    for (const k in this.kits) { const K = this.kits[k]; if (K.hold) for (const h of hands) this.hands.push(mesh(h, K.hold)); }
    this.sleeves = [-1, 1].map((s) => { const o = mesh(sleeve, this.root); o.userData.s = s; return o; });
    const D = { HERO: 1 }, hm = wallMat({ defines: D }), hd = depthMat(D); this.hero = new T.Group(); this.root.add(this.hero); this.man = mesh(z.hero, this.hero, hm, hd); this.helmet = mesh(z.helmet, this.hero, hm, hd); this.pack = mesh(z.jet_pack, this.hero, hm, hd);
    this.paint = [sleeve, this.man.geometry].map((g) => ({ g, base: Uint8Array.from(g.attributes.aCol.array), all: g === sleeve })); this.#flames(z.extra.jet.nozzles); return this;
  }
  #flames(N) { const p = [], u = [], k = [], ix = []; for (const [x, y, z] of N) for (const [a, b] of [[1, 0], [0, 1], [0.7, 0.7]]) { const n = p.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x + a * s * 0.06, y + 0.02, z + b * s * 0.06); u.push((s + 1) / 2, t); k.push(x * 10, 0); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(u), 2)); g.setAttribute('aK', new T.BufferAttribute(new Float32Array(k), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(ix), 1)); this.fire = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uTime: U.uTime, uPow: this.pow = { value: 0 } }, vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, side: T.DoubleSide })); this.fire.frustumCulled = false; this.fire.renderOrder = 8; this.hero.add(this.fire); }
  dress(season) {
    for (const k in this.loads) this.loads[k].visible = k === season; const c = COATS[season], a = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    for (const { g, base, all } of this.paint) { const q = g.attributes.aCol, d = g.attributes.aDat.array; for (let i = 0; i < q.count; i++) if (all || d[i * 4 + 2] === 255) for (let k = 0; k < 3; k++) q.array[i * 4 + k] = Math.min(255, base[i * 4 + k] / 128 * a[k]); q.needsUpdate = true; }
  }
  /** After a jump the camera behind must not fly across town. */
  snap() { this.cy = null; }
  /** b: the simulation. o: { third, calm, bob, back, yaw, pitch } */
  update(b, dt, o = {}) {
    const calm = o.calm ? 0.25 : 1, t = this.t = (this.t || 0) + dt, r = this.root, K = this.kits[b.mode], fly = b.mode === 'jet', third = !!o.third; for (const k in this.kits) this.kits[k].g.visible = k === b.mode; this.hero.visible = third; for (const h of this.hands) h.visible = !third; for (const s of this.sleeves) s.visible = !third && !!K.hold; this.helmet.visible = b.mode === 'moped' || fly; this.pack.visible = this.fire.visible = fly;
    this.stand += ((b.k.wheels && Math.abs(b.v) < 0.45 && b.pedal < 0.3 ? 1 : 0) - this.stand) * Math.min(1, dt * 5); const hover = fly && b.air ? Math.sin(t * 1.9) * 0.05 * calm : 0;
    r.position.set(b.x, b.y + hover, b.z); r.rotation.set(fly ? -b.pitch * (third ? 1 : 0.35) : 0, -b.h, -b.lean * (o.calm && !third ? 0.6 : 1)); r.updateMatrixWorld();
    const shake = b.shake * calm, rat = (f, p) => Math.sin(t * f + p) * Math.sin(t * f * 0.37 + p * 2), buzz = b.mode === 'moped' ? b.engine * 0.5 * calm : 0; r.position.y += (rat(71, 0) * 0.0022 + rat(103, 1) * 0.0014) * (shake + buzz * 0.4) + b.bump * 0.02 * calm; r.rotation.z += rat(83, 2) * 0.0022 * shake;
    if (K.fork) { K.fork.quaternion.setFromAxisAngle(K.axis, -b.steer * 0.9 + rat(67, 3) * 0.004 * shake); K.rear.rotation.x = K.front.rotation.x = -b.wheel; } this.crank.rotation.x = -b.crank; r.updateMatrixWorld(true);
    if (third) { const p = body(b, this.x, t, this.stand); U.uPL.value.set(...p.l); U.uPR.value.set(...p.r); U.uPB.value.set(p.lean, p.dy, p.dz, p.w); U.uPF.value = p.k; this.pow.value = b.thrust; }
    else if (K.hold) for (const s of this.sleeves) { const k = s.userData.s, w = this.wrist ||= new T.Vector3(); w.set(this.x.wrist[0] * k, this.x.wrist[1], this.x.wrist[2]); K.hold.updateMatrixWorld(true); K.hold.localToWorld(w); r.worldToLocal(w); s.position.copy(w); const e = new T.Vector3(k * 0.37, 1.09, 0.62).sub(w).normalize(); s.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), e); }
    { const [f, h, lo, hi] = LAMP[b.mode], w = (b.mode === 'bike' ? lo + (hi - lo) * Math.min(1, Math.abs(b.v) / 2.2) : hi), L = this.lamp = (this.lamp || 0) + (w - (this.lamp || 0)) * Math.min(1, dt * 3), a = b.h + b.steer * 0.6, fl = b.mode === 'bike' ? 1 + 0.05 * Math.sin(t * 31) * (1 - Math.min(1, b.v / 3)) : 1; U.uBeam.value.set(b.x + Math.sin(a) * f, b.y + h, b.z - Math.cos(a) * f, L * fl * (1 + Math.min(3, (b.alt || 0) * 0.12))); U.uBeamD.value.set(Math.sin(a), b.alt > 1 ? -0.45 : -0.13, -Math.cos(a)).normalize(); } // the dynamo, the headlamp, a pocket torch
    this.lead = (this.lead || 0) + (Math.max(-0.42, Math.min(0.42, b.k.wheels ? b.yawRate * 0.42 : 0)) - (this.lead || 0)) * Math.min(1, dt * 2.6); if (third) this.#behind(b, dt, o); else this.#eyes(b, dt, o, calm, shake, rat, hover);
  }
  /* eyes: they lead into the bend and stay level while the bicycle leans */
  #eyes(b, dt, o, calm, shake, rat, hover) {
    this.cy = null; const [ey, ez] = EYE[b.mode], still = o.bob === false || o.calm, bob = still ? 0 : 1, walk = b.k.wheels || b.air ? 0 : 1, ped = b.pedal > 0.3 ? 1 : 0; this.sway += (ped - this.sway) * Math.min(1, dt * 3); this.nod = (this.nod || 0) + (b.brake * Math.min(b.v, 3) * 0.012 - (this.nod || 0)) * Math.min(1, dt * 4);
    const c = this.eng.cam, amp = walk ? Math.min(1.5, Math.abs(b.v) / 1.5) * 1.6 : 1, side = Math.sin(b.crank) * 0.010 * this.sway * bob * amp, px = side - b.lean * 0.16, py = ey + hover + (walk ? Math.abs(Math.cos(b.crank)) * 0.028 * amp / 1.6 : Math.sin(b.crank * 2) * 0.006) * this.sway * bob + b.bump * 0.012 * calm + (rat(47, 5) * 0.0015) * shake, pz = ez + (walk && b.mode === 'foot' ? 0 : (o.back || 0)); const sn = Math.sin(b.h), cs = Math.cos(b.h);
    c.position.set(b.x + px * cs - pz * sn, b.y + py, b.z + px * sn + pz * cs); c.rotation.set((b.mode === 'foot' ? -0.05 : -0.115) - (b.air ? 0.07 : 0) - this.nod * calm + (o.pitch || 0) + rat(59, 4) * 0.0011 * shake, -b.h - this.lead * (o.calm ? 0.5 : 1) - (o.yaw || 0), -b.lean * 0.30 * (o.calm ? 0 : 1) + side * 0.12);
  }
  /* from behind: follows without hurry, comes closer rather than going through a wall */
  #behind(b, dt, o) {
    const w = this.eng.world, c = this.eng.cam, [D, H] = FAR[b.mode], turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)); if (this.cy == null || Math.hypot(b.x - this.lx, b.z - this.lz) > 6) { this.cy = b.h; this.ck = 1; this.ch = b.y; } this.lx = b.x; this.lz = b.z; this.cy += turn(b.h - this.cy) * Math.min(1, dt * (o.calm ? 1.8 : 3.4)); this.ch += (b.y - this.ch) * Math.min(1, dt * 9);
    const a = this.cy + (o.yaw || 0), el = Math.max(-0.12, Math.min(1.25, Math.asin((H - 1.4) / D) + (b.air ? 0.10 : 0) - (o.pitch || 0) * 0.9)), ty = this.ch + 1.4, dx = Math.sin(a), dz = -Math.cos(a), far = D + (o.back ? 0.35 : 0) + Math.min(1.2, Math.abs(b.v) * 0.06), hz = Math.cos(el) * far; let k = 1; const top = ty + Math.sin(el) * far;
    for (const s of [-0.22, 0, 0.22]) { const x = b.x - dz * s, z = b.z + dx * s, h = w.hit(x, z, x - dx * (hz + 0.4), z - dz * (hz + 0.4)); if (h && (w.topAt(h.x - h.nx, h.z - h.nz) || 9) > top - 0.6) k = Math.min(k, Math.max(0.22, (h.d - 0.35) / hz)); }
    if (!w.tallAt(b.x, b.z)) for (let d = 0.8; d < hz * k; d += 0.4) if (w.tallAt(b.x - dx * d, b.z - dz * d) > ty + Math.sin(el) * d) { k = Math.max(0.22, (d - 0.5) / hz); break; }   // porches and columns of the landmarks
    this.ck = k < this.ck ? k : this.ck + (k - this.ck) * Math.min(1, dt * 1.6); const R = hz * this.ck, up = Math.sin(el) * far * (0.55 + 0.45 * this.ck) + (1 - this.ck) * 0.35, x = b.x - dx * R, z = b.z - dz * R; let y = Math.max(ty + up, w.groundY(x, z) + 0.35); const roof = w.topAt(x, z); if (b.alt > 5 && roof > 0 && y < roof + 0.8) y = roof + 0.8;
    c.position.set(x, y, z); c.rotation.set(-Math.atan2(y - ty - 0.12, R), -a, 0);
  }
}
