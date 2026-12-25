/* Builds the operating field of one operation and keeps it in step with the simulation. */
import * as T from '../../vendor/three.js';
import { texture, heightmap, model } from './assets.js';
import { Sheet, tissueMaterial } from './sheet.js';
import { slitToField, slitGape, slitPush, slitToLocal, clamp, lerp } from '../sim/geom.js';
import { grip, stitchDot } from '../sim/goals.js';
import { FN } from '../sim/fluid.js';

const Y = new T.Vector3(), Z = new T.Vector3(), X = new T.Vector3(), M4 = new T.Matrix4();
const FLAT = { n: 2, at: () => 0 };
const TOOL_SCALE = { scalpel: .82, forceps: .8, clamp: .66, needle: .64, suction: .85, cautery: .8, syringe: .85, retractor: .8, probe: .9, gauze: 1, fingers: .92 };

export class Field {
  constructor(stage) { this.st = stage; this.root = new T.Group(); stage.scene.add(this.root); this.tools = {}; this.toolK = 0; this.dark = 0; }
  async init() {
    const [tools, drape] = await Promise.all([model('tools'), model('drape')]);
    this.mats = this.hardMats();
    for (const t of [...tools.children]) { const g = t.clone(true); this.dress(g); g.visible = false; g.scale.setScalar(TOOL_SCALE[t.name] || .8); this.tools[t.name] = g; this.st.scene.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
    this.drape = drape.clone(true); this.dress(this.drape); this.drape.traverse((o) => { o.receiveShadow = true; }); this.st.scene.add(this.drape);
    this.dashGeo = new T.PlaneGeometry(.030, .0085); this.stGeo = new T.TorusGeometry(.5, .040, 6, 14, Math.PI); this.stGeo.rotateX(Math.PI / 2);
    this.thread = new T.MeshStandardMaterial({ color: 0x23356b, roughness: .45 });
    this.blob = new T.SphereGeometry(1, 14, 10);
    this.redMat = new T.MeshStandardMaterial({ color: 0x8f0c14, roughness: .08 }); this.sealMat = new T.MeshStandardMaterial({ color: 0xcdb49a, roughness: .7 });
  }
  hardMats() {
    const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
    return {
      steel: S({ color: 0xc9d2d8, metalness: .82, roughness: .28, envMapIntensity: 1.7 }), dark: S({ color: 0x1a222b, roughness: .5 }), grip: S({ color: 0x12707c, roughness: .42 }), brass: S({ color: 0xd9a24a, metalness: .7, roughness: .34, envMapIntensity: 1.7 }),
      ivory: S({ color: 0xe9e4d4, roughness: .4 }), body: S({ color: 0xefe8d8, roughness: .35 }), amber: S({ color: 0xf0932a, roughness: .35 }), glass: new T.MeshStandardMaterial({ color: 0xcfeaf0, roughness: .05, transparent: true, opacity: .34, envMapIntensity: 2 }), liquid: S({ color: 0x58c3da, roughness: .1 }),
      lens: S({ color: 0x1d3346, roughness: .2 }), glove: S({ color: 0x79b6c9, roughness: .4 }), gown: S({ color: 0x17626b, roughness: .85 }), gauze: S({ color: 0xf2efe6, roughness: .95 }), drape: S({ color: 0x1b7480, roughness: .9, side: T.DoubleSide }), thread: new T.MeshStandardMaterial({ color: 0x23356b, roughness: .5 }),
      shard: new T.MeshStandardMaterial({ color: 0x74e6cc, emissive: 0x1f7a68, emissiveIntensity: .32, roughness: .03, transparent: true, opacity: .46, envMapIntensity: 2.6, side: T.DoubleSide }), gold: S({ color: 0xf0b84a, metalness: 1, roughness: .18, envMapIntensity: 1.7 }), bone: S({ color: 0xe9dcc0, roughness: .5 }), fur: S({ color: 0x5d5148, roughness: .95 }), oldwood: S({ color: 0x5b3d28, roughness: .72, envMapIntensity: .5 }), wood: S({ color: 0x8a5a33, roughness: .8 }), iron: S({ color: 0x6b6f76, metalness: .9, roughness: .4 }), coral: S({ color: 0xd9765a, roughness: .6 }),
    };
  }
  dress(g) { g.traverse((o) => { if (o.isMesh) { const n = o.material.name; o.material = this.soft?.[n] || this.mats[n] || o.material; } }); return g; }
  clear() {
    this.root.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.dispose(); } }); this.root.clear(); this.pool = null;
    if (this.bt) this.bt.dispose(); for (const t of Object.values(this.tools)) t.visible = false;
  }

  async load(op, { pale = false } = {}) {
    const def = op.def; this.clear(); this.op = op; this.def = def; this.pale = pale; this.dark = op.dark ? 1 : 0;
    // blood map
    this.bd = new Uint16Array(FN * FN); this.bt = new T.DataTexture(this.bd, FN, FN, T.RedFormat, T.HalfFloatType); this.bt.minFilter = this.bt.magFilter = T.LinearFilter; this.bt.needsUpdate = true;
    const tm = async (name, o = {}) => { const [map, normalMap] = await Promise.all([texture(name, 'c'), texture(name, 'n')]); return tissueMaterial({ map, normalMap, blood: this.bt, ...o }); };
    this.blood = new T.Color(pale ? 0x31506e : 0x7a0710);
    const need = [def.organTex || 'stomach', 'fat'];
    const [org, fat] = await Promise.all(need.map((n) => tm(n, { planar: true, vertexColors: true, rough: .32, wet: .5 })));
    const sick = org.clone(); // clones lose the shader hook: rebuild instead
    const [gm, gn] = await Promise.all([texture(need[0], 'c'), texture(need[0], 'n')]); sick.dispose();
    const mk = (tint, o = {}) => tissueMaterial({ map: gm, normalMap: gn, blood: this.bt, planar: true, vertexColors: true, tint, rough: .3, wet: .5, ...o });
    const [vm, vn] = await Promise.all([texture('stomach', 'c'), texture('stomach', 'n')]), ves = (tint, rough) => tissueMaterial({ map: vm, normalMap: vn, blood: this.bt, planar: true, vertexColors: true, tint, rough, wet: .5 });
    this.soft = { gut: org, fat, sick: mk(0xff9480), pale: mk(0xffd9c8), artery: ves(0xe0352c, .24), vein: ves(0x7a6cb8, .26), nerve: new T.MeshStandardMaterial({ color: 0xf4e3a1, roughness: .35 }), mass: ves(0xc9a0c0), lungm: ves(0xffb8b0), liver: ves(0xa04438), heartm: ves(0xe0584a) };
    this.all = Object.values(this.soft).filter((m) => m.userData.u);
    // layers
    this.sheets = {}; const wallMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: T.DoubleSide, envMapIntensity: .25 });
    for (const s of def.sheets) {
      const [mat, h] = await Promise.all([tm(s.tex, { rough: s.rough ?? (s.id === 'skin' ? .52 : .3), wet: s.id === 'skin' ? .1 : .5, scale: s.nk ?? 1, tint: s.tint ?? 0xffffff }), s.flat ? FLAT : heightmap(s.tex)]);
      this.all.push(mat); const sh = new Sheet(s, op.slits[s.id], h, mat, wallMat); sh.mat = mat; this.sheets[s.id] = sh; this.root.add(sh.g); sh.g.userData.sheet = s.id;
      if (sh.s) { sh.marks = new T.InstancedMesh(this.dashGeo, new T.MeshBasicMaterial({ color: s.id === 'skin' ? 0x3c1a63 : 0xfff3df, transparent: true, opacity: s.id === 'skin' ? .82 : .75, depthWrite: false }), 24); sh.marks.frustumCulled = false; this.root.add(sh.marks); sh.st = []; }
    }
    for (const m of this.all) m.userData.u.uBC.value.copy(this.blood);
    // anatomy
    this.parts = []; const lib = {}; for (const n of def.models || []) for (const c of (await model(n)).children) lib[c.name] = c; this.lib = lib;
    const inst = (n) => { if (!lib[n]) throw new Error(`no model ${n}`); const g = new T.Group(), c = lib[n].clone(true); c.position.set(0, 0, 0); g.add(c); this.dress(g); g.traverse((o) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); this.root.add(g); return g; };
    for (const p of def.parts || []) { const g = inst(p.model); g.rotation.z = p.rot || 0; g.scale.setScalar(p.scale || 1); this.parts.push({ p, g }); }
    this.objs = {}; this.inst = inst;
    for (const o of Object.values(op.objs)) this.addObj(o);
    this.clamps = {}; this.ties = {}; this.gauze = new Map(); this.bl = new Map(); this.holders = {};
    this.addPool(); this.time = 0; this.toolId = null;
  }
  /** The wound moved before being cut: rebuild that layer around its new line. */
  resheet(id) { const o = this.sheets[id], s = o.def, sh = new Sheet(s, this.op.slits[id], o.h, o.mat, o.wall.material); sh.mat = o.mat; sh.marks = o.marks; sh.st = o.st; sh.g.userData.sheet = id; this.root.remove(o.g); o.geo.dispose(); o.wgeo.dispose(); this.root.add(sh.g); this.sheets[id] = sh; }
  addObj(o) { const g = this.inst(o.model); g.rotation.z = o.rot || 0; g.scale.setScalar(o.scale || 1); this.objs[o.id] = g; }
  addPool() {
    const g = new T.PlaneGeometry(2.5, 2.5, FN - 1, FN - 1);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { b: { value: this.bt }, c: { value: this.blood }, clear: { value: 0 }, L: { value: new T.Vector3(-.3, .36, .88) }, dim: { value: 1 }, t: { value: 0 } },
      vertexShader: 'uniform sampler2D b;varying vec2 v;varying vec3 p;varying vec3 w;void main(){v=uv;float h=texture2D(b,uv).r;vec4 q=modelMatrix*vec4(position.xy,min(h,2.)*.045,1.);w=q.xyz;vec4 e=viewMatrix*q;p=e.xyz;gl_Position=projectionMatrix*e;}',
      fragmentShader: `uniform sampler2D b;uniform vec3 c;uniform float clear;uniform vec3 L;uniform float dim;uniform float t;varying vec2 v;varying vec3 p;varying vec3 w;
        void main(){float e=1./48.;float h=texture2D(b,v).r;float a=smoothstep(.05,.22,h);if(a<.01)discard;
        vec2 g=vec2(texture2D(b,v+vec2(e,0.)).r-texture2D(b,v-vec2(e,0.)).r,texture2D(b,v+vec2(0.,e)).r-texture2D(b,v-vec2(0.,e)).r);
        g+=.05*vec2(sin(w.x*31.+t*2.)+sin(w.y*23.-t*1.6),cos(w.y*29.+t*1.8));vec3 n=normalize(vec3(-g*.9,1.));
        vec3 V=normalize(cameraPosition-w);vec3 H=normalize(L+V);float s=pow(max(dot(n,H),0.),90.)*1.6+pow(max(dot(n,H),0.),18.)*.16;float f=pow(1.-max(dot(n,V),0.),3.);
        vec3 base=mix(c,vec3(.62,.80,.80),clear*.96);vec3 col=base*(.55+.6*max(dot(n,L),0.))*mix(1.25,.72,clamp(h*.5,0.,1.))+f*vec3(.10,.2,.24);
        gl_FragColor=vec4((col+s*vec3(1.,.93,.85))*dim,a*mix(.93,.5,clear));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.pool = new T.Mesh(g, m); this.pool.userData.own = true; this.pool.frustumCulled = false; this.pool.renderOrder = 3; this.root.add(this.pool);
  }
  /** Height of the plane the finger works on. */
  get workZ() { const on = this.op?.on; if (on === 'skin') return -.01; if (on === 'floor' || !this.sheets[on]) return this.def?.workZ ?? -.2; return this.sheets[on].def.z + .01; }

  sync(dt, ui) {
    const op = this.op, def = this.def, m = op.m, on = op.on, t = this.time += dt; if (!op) return;
    // blood map upload
    const a = op.fluid.a; for (let i = 0; i < a.length; i++) this.bd[i] = T.DataUtils.toHalfFloat(a[i]); this.bt.needsUpdate = true;
    this.dark += ((op.dark ? 1 : 0) - this.dark) * Math.min(1, dt * (op.flicker ? (ui?.calm ? 1.6 : 4.5) : 3)); this.lampK = (this.lampK ?? 1) + ((op.flicker ? .09 : 1) - (this.lampK ?? 1)) * Math.min(1, dt * 5);
    this.st.darkness(this.dark, op.tip.x, op.tip.y, this.lampK);
    // tissue
    const tip = op.tip, sheetOn = this.sheets[on];
    for (const [id, s] of Object.entries(this.sheets)) {
      s.mat.userData.u.uBK.value = (id === on ? 1 : id === 'floor' ? .3 : 0) * (1 - op.fluid.clear * .92);
      s.dimples.length = 0;
      if (id === on && tip.down && op.mode === 'work') s.dimples.push({ x: tip.x - m.x, y: tip.y - m.y, k: { fingers: .05, probe: .06, gauze: .035, scalpel: .022, needle: .012 }[op.tool] || .014, r: { probe: .03, fingers: .012, gauze: .02 }[op.tool] || .003 });
      const under = def.sheets.findIndex((q) => q.id === id), top = def.sheets.findIndex((q) => q.id === on);
      s.g.visible = !(op.hidden[id]) && !(under > top + (s.s ? 1 : 2) && on === 'skin' && !this.anyOpen());
      s.update(m, m.z);
      if (s.marks) this.marks(s, id === on); if (s.st) this.stitches(s, id);
    }
    for (const q of this.all) if (!Object.values(this.sheets).some((s) => s.mat === q)) q.userData.u.uBK.value = on === 'floor' ? .55 * (1 - op.fluid.clear * .92) : 0;
    this.drape.position.set(m.x * .5, m.y * .5, m.z * .45);
    // anatomy
    const lz = m.z * .55, deep = this.def.sheets.filter((s) => s.slit && !s.slit.late).every((s) => op.slits[s.id].open > .02 || op.slits[s.id].stitches.length) || def.shallow;
    for (const { p, g } of this.parts) { g.visible = !!deep && !(p.until && op.flags[p.until]) && !(p.from && !op.flags[p.from]); const k = p.pulse ? 1 + p.pulse * .06 * Math.exp(-op.beatPh * 5) : 1; g.position.set(p.x + m.x, p.y + m.y, p.z + lz); if (p.pulse) g.scale.setScalar((p.scale || 1) * k); if (p.spin) g.rotation.z += dt * p.spin; if (p.breathe) g.scale.setScalar((p.scale || 1) * (1 + p.breathe * op.breath.v)); }
    for (const o of Object.values(op.objs)) {
      let g = this.objs[o.id]; if (!g) { this.addObj(o); g = this.objs[o.id]; }
      g.visible = !!((deep || o.surface) && !o.hidden && (!o.gone || o.park) && !op.hidden[o.id]); if (!g.visible) continue;
      if (o.free && !o.park && !o.gone) { const q0 = o.gx != null ? { x: o.gx, y: o.gy } : { x: grip(o).x - o.x - Math.cos(o.ang) * o.out * o.len, y: grip(o).y - o.y - Math.sin(o.ang) * o.out * o.len }; g.position.set(tip.x - q0.x, tip.y - q0.y, (this.workZ + .22)); }
      else { const L = o.out * o.len, lean = (o.lean || 0) * .05; g.position.set(o.x + m.x + Math.cos(o.ang) * L - Math.sin(o.ang) * lean, o.y + m.y + Math.sin(o.ang) * L + Math.cos(o.ang) * lean, o.z + lz + (o.park ? -o.out * .10 : o.out * (o.rise ?? .18))); }
      g.rotation.z = (o.rot || 0) + (o.lean || 0) * .18 + (o.gripped ? Math.sin(t * 34) * .004 : 0); if (o.tilt) g.rotation.x = o.tilt * (1 - o.out * .6);
      if (o.pulse) g.scale.setScalar((o.scale || 1) * (1 + .04 * Math.exp(-op.beatPh * 5)));
    }
    this.syncClamps(op, m, lz); this.syncTies(op, m, lz); this.syncGauze(op, m); this.syncBleeders(op, m, lz); this.syncHolders(op, m);
    const pu = this.pool.material.uniforms; this.pool.visible = on === (def.poolOn || 'floor') && op.fluid.total > .001; this.pool.position.set(0, 0, (def.poolZ ?? this.workZ - .09) + lz + Math.min(.07, op.fluid.total * .05)); pu.clear.value = op.fluid.clear; pu.t.value = t; pu.dim.value = 1 - this.dark * .8;
    this.syncTool(op, dt, ui);
  }
  anyOpen() { return Object.values(this.op.slits).some((s) => s.open > .02); }
  onZ(x, y) { const s = this.sheets[this.op.on]; return s && this.op.on !== 'floor' ? s.zAt(x, y) : this.workZ + this.op.m.z * .5; }

  marks(s, active) {
    const op = this.op, g = op.goal, M = s.marks; M.visible = active && g?.type === 'cut' && g.slit === s.def.id; if (!M.visible) return;
    const o = { x: 0, y: 0, l: 0 }, n = 24, mt = M4, sl = s.s; let i = 0;
    for (; i < n; i++) { const u = ((i + .5) / n * 2 - 1) * sl.half, k = Math.min(32, Math.round((u / sl.half * .5 + .5) * 32)), done = sl.depth[k] >= .6, p = slitToField(sl, u, 0), q = slitToField(sl, u + .01, 0), a = Math.atan2(q.y - p.y, q.x - p.x); s.point(p.x, p.y, u, 1e-5, o); const c = done ? 0 : 1; mt.makeRotationZ(a).scale(X.set(c, c, c)); mt.setPosition(o.x + op.m.x, o.y + op.m.y, s.zAt(p.x, p.y) + .006); M.setMatrixAt(i, mt); }
    M.instanceMatrix.needsUpdate = true;
  }
  stitches(s) {
    const op = this.op, sl = s.s;
    while (s.st.length < sl.stitches.length) { const g = new T.Group(), a = new T.Mesh(this.stGeo, this.thread), k = new T.Mesh(this.blob, this.thread); a.castShadow = true; k.scale.set(.013, .010, .009); g.add(a, k); g.a = a; g.k = k; this.root.add(g); s.st.push(g); }
    s.st.forEach((g, i) => { const q = sl.stitches[i]; g.visible = !!q && s.g.visible; if (!q) return; const p = stitchDot(sl, q.u, 1), r = stitchDot(sl, q.u, -1), L = Math.hypot(p.x - r.x, p.y - r.y); g.position.set((p.x + r.x) / 2 + op.m.x, (p.y + r.y) / 2 + op.m.y, s.zAt((p.x + r.x) / 2, (p.y + r.y) / 2) + .004); g.rotation.z = Math.atan2(p.y - r.y, p.x - r.x) + (q.slant || 0); g.a.scale.set(L, .16, .10 + .10 * (1 - q.pull)); g.k.position.set(-L * .42 * q.side, 0, .014); });
  }
  syncClamps(op, m, lz) {
    for (const c of Object.values(op.clamps)) { let g = this.clamps[c.id]; if (!c.on || c.gone) { if (g) g.visible = false; continue; }
      const held = op.goal?.c === c; if (!g) { g = this.clamps[c.id] = this.tools.clamp.clone(true); g.scale.setScalar(.6); this.root.add(g); } g.visible = !held; this.jaw(g, 'clamp', c.set ? .02 : .2); this.pose(g, c.x + m.x, c.y + m.y, (c.z ?? this.workZ) + lz + .02, Math.sin(c.rot || .6), -Math.cos(c.rot || .6), .28); }
  }
  syncTies(op, m, lz) {
    for (const k of Object.values(op.ties)) { let g = this.ties[k.id]; if (!k.loop) { if (g) g.visible = false; continue; }
      if (!g) { g = this.ties[k.id] = new T.Group(); const a = new T.Mesh(new T.TorusGeometry(1, .11, 8, 26), this.thread), b = new T.Mesh(this.blob, this.thread), c = new T.Mesh(new T.CapsuleGeometry(.07, .9, 3, 6), this.thread), d = c.clone(); b.scale.setScalar(.24); b.position.set(.9, -.35, .1); c.position.set(1.3, -.7, .1); c.rotation.z = .9; d.position.set(1.35, -.2, .1); d.rotation.z = 1.7; g.add(a, b, c, d); this.root.add(g); g.traverse((o) => { o.castShadow = true; }); }
      g.visible = true; const r = k.done ? (k.r || .062) : lerp(.15, k.r || .062, clamp(k.ten)); g.scale.set(r, r * .8, r * .8); g.position.set(k.x + m.x, k.y + m.y, (k.z ?? this.workZ) + lz + .035); g.rotation.set(-.45, 0, k.rot || .4); }
  }
  syncGauze(op, m) {
    const seen = new Set(); for (const q of op.gauzes) { seen.add(q.id); let g = this.gauze.get(q.id); if (!g) { g = this.tools.gauze.clone(true); g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.receiveShadow = true; } }); g.rotation.z = q.id * 1.3; g.scale.setScalar(1.05); this.root.add(g); this.gauze.set(q.id, g); g.visible = true; } g.position.set(q.x + m.x, q.y + m.y, this.onZ(q.x, q.y) + .01); g.traverse((o) => { if (o.isMesh) o.material.color.setRGB(.93, .91, .86).lerp(this.blood, clamp(q.wet / 16) * .88); }); }
    for (const [id, g] of this.gauze) if (!seen.has(id)) { this.root.remove(g); this.gauze.delete(id); }
  }
  syncBleeders(op, m, lz) {
    for (const b of op.bleeders) { let g = this.bl.get(b.id); if (!g) { g = new T.Mesh(this.blob, this.redMat); this.root.add(g); this.bl.set(b.id, g); }
      const live = !b.sealed && !b.dry, p = Math.exp(-op.beatPh * 4), k = live ? .014 + b.rate * .010 + p * .008 : .017; g.visible = !(b.dry && !b.sealed) && (op.on !== 'skin' || live); g.material = b.sealed ? this.sealMat : this.redMat; g.scale.set(k, k, live ? k * .7 : .004); g.position.set(b.x + m.x, b.y + m.y, this.onZ(b.x, b.y) + (op.on === 'floor' ? (b.z || 0) : .003)); if (this.pale && live) g.material = this.paleMat ||= new T.MeshStandardMaterial({ color: 0x3c678c, roughness: .1 }); }
  }
  /** Passive blades that keep the wound open after you let go. */
  syncHolders(op, m) {
    for (const [id, s] of Object.entries(this.sheets)) { if (!s.s || id !== 'skin') continue; let h = this.holders[id]; if (!h) { h = this.holders[id] = [1, -1].map(() => { const g = this.tools.retractor.clone(true); g.scale.setScalar(.66); this.root.add(g); return g; }); }
      const sl = s.s, w = slitGape(sl, 0), on = sl.open > .2 && !sl.stitches.length && op.goal?.type !== 'retract' && !(op.goal?.type === 'suture' && op.goal.slit === id) && !(op.goal?.type === 'cut' && op.goal.slit === id);
      h.forEach((g, i) => { g.visible = on; if (!on) return; const sd = i ? -1 : 1, d = sd * .012, p = slitToField(sl, 0, d + slitPush(d, w)), nx = -Math.sin(sl.rot) * sd, ny = Math.cos(sl.rot) * sd; this.pose(g, p.x + m.x, p.y + m.y, s.zAt(p.x, p.y) + .05, nx, ny, .10); }); }
  }
  /** Tip at (x,y,z), handle along (dx,dy) with a rise. */
  pose(g, x, y, z, dx, dy, rise, roll = 0) {
    Y.set(dx, dy, 0).normalize().setZ(rise).normalize(); Z.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); g.quaternion.setFromRotationMatrix(M4); if (roll) g.rotateY(roll); g.position.set(x, y, z);
  }
  jaw(g, id, a) { const p = g.getObjectByName(`${id}_a`), q = g.getObjectByName(`${id}_b`); if (p) p.rotation.z = a; if (q) q.rotation.z = -a; }
  syncTool(op, dt, ui) {
    const id = op.tool, tip = op.tip, g = this.tools[id]; for (const [k, o] of Object.entries(this.tools)) o.visible = k === id && (tip.down || this.hover > .01) && op.mode !== 'choice' && !op.crisis && !op.over;
    this.hover = tip.down ? 1 : Math.max(0, (this.hover || 0) - dt * 3.2); if (!g?.visible) return;
    const side = ui?.left ? -1 : 1, lx = tip.x - op.m.x, ly = tip.y - op.m.y; let z = this.onZ(lx, ly) + (op.on === 'floor' ? .02 : 0), dx = .46 * side, dy = -1, rise = .95, roll = 0;
    const lift = (1 - this.hover) * .35; const gl = op.goal;
    if (id === 'retractor') { const s = gl?.type === 'retract' ? gl.s : null; if (s && gl.start) { const q = slitToLocal(s, lx, ly), sd = q.d >= 0 ? 1 : -1; dx = lx - gl.start.x + -Math.sin(s.rot) * sd * .2; dy = ly - gl.start.y + Math.cos(s.rot) * sd * .2; rise = .35; const u = clamp(q.u, -s.half * .7, s.half * .7), e = slitToField(s, u, sd * (.02 + slitGape(s, u))); g.userData.at = { x: e.x + op.m.x, y: e.y + op.m.y }; } else g.userData.at = null; z += .03; }
    else if (id === 'probe') { rise = 1.7; z += .02; } else if (id === 'fingers') { rise = .42; z += .02; dx = .25 * side; } else if (id === 'scalpel') { rise = .8; roll = -.5 * side; } else if (id === 'gauze') { g.position.set(tip.x, tip.y, z + .02 + lift); g.rotation.set(0, 0, .3); return; } else if (id === 'syringe') rise = 1.15;
    const press = gl?.press ? gl.press * .06 : 0; const at = id === 'retractor' && g.userData.at || (id === 'clamp' && gl?.c ? { x: gl.c.x + op.m.x, y: gl.c.y + op.m.y } : tip); if (id === 'clamp' && gl?.c) { dx = Math.sin(gl.c.rot || .6); dy = -Math.cos(gl.c.rot || .6); rise = .5; } this.pose(g, at.x, at.y, z + lift - press, dx, dy, rise, roll);
    if (id === 'forceps') this.jaw(g, id, gl?.o ? -.026 : tip.down ? .0 : .022); if (id === 'clamp') this.jaw(g, id, gl?.c ? lerp(.22, .0, Math.min(1, gl.c.clicks / 4)) : .26); if (id === 'needle') this.jaw(g, id, .03);
    if (id === 'syringe') { const d = clamp((gl?.dose || 0) / (gl?.want || 1), 0, 1.15); const p = g.getObjectByName('syringe_p'), q = g.getObjectByName('syringe_q'); if (p) p.position.y = .02 - d * .29; if (q) q.scale.y = Math.max(.05, 1 - d * .8); }
  }
}
