/* From the board to the table: filling, closing, cooking, serving. */
import { DataTexture, Group, LinearFilter, geo, grid, light, plane, disc, put, raw, material } from './engine.js';
import { M, cloth, filling, liquid, plate, pot } from './kitchen.js';
import { Step, TOP, buzz } from './steps.js';
import * as snd from './audio.js';
import * as L from './logic.js';
const { sin, cos, PI, min, max, abs, hypot, exp, random, sqrt } = Math;
const clamp = (x, a, b) => max(a, min(b, x)), ease = (t) => t * t * (3 - 2 * t);
export const STOVE = 14, SUPPER = 28, SPOON = [1.95, 0.2, 0.45];
/* where each shape sits on the folded strip: filling, cutter, hole, finished piece */
const FORM = {
  anolino: { fz: 0.47, cut: 0.47, r: 0.415, hole: [0.47, 0.412, 1], at: 0.47, lump: [0.27, 0.27, 0.17] },
  mezzaluna: { fz: 0.27, cut: 0.10, r: 0.46, hole: [0.10, 0.455, 1], at: 0.24, lump: [0.27, 0.2, 0.17] },
  tortello: { fz: 0.48, cut: 0.48, r: 0.42, hole: [0, 0.4235, 3], at: 0.5, lump: [0.27, 0.36, 0.17] }
};
const X = (i) => (i - 2) * 0.845;

/* dotted circle: "here" */
const ringMat = (() => { let m; return () => (m ||= raw('out vec2 vUv; out vec3 vP,vN,vL; out float vAo; flat out int vPaint; void main(){ vUv=uv; vP=position; vN=normal; vL=position; vAo=1.; vPaint=0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  'void main(){ vec2 d=vUv-.5; float r=length(d)*2., a=atan(d.y,d.x)+uTime*.12; float w=fwidth(r)*1.2; float ring=smoothstep(w,0.,abs(r-.86)-.045)*smoothstep(.1,.2,abs(fract(a*14./6.2832)-.5)*2.-.25); outColor=vec4(.64,.27,.22,ring*.85); }', {}, { transparent: true, depthWrite: false })); })();
export function rings(parent) { const g = plane(1, 1, 0); return Array.from({ length: L.PIECES }, () => { const m = put(parent, g, ringMat(), { cast: false }); m.visible = false; m.renderOrder = 3; return m; }); }

/* wisps of steam that rise and thin out */
const steamMat = () => raw('uniform float uSeed; out vec2 vUv; out vec3 vP,vN,vL; out float vAo; flat out int vPaint; void main(){ vUv=uv; vN=vec3(0.); vL=position; vAo=1.; vPaint=0; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 s=(uv-.5)*vec2(1.,-1.); p.xy+=s*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); vP=p.xyz; gl_Position=projectionMatrix*p; }',
  'uniform float uSeed, uAmt; void main(){ vec2 u=vec2(vUv.x-.5,1.-vUv.y); float t=uTime*.22+uSeed; vec3 q=vec3(u.x*3.+sin(u.y*4.+t*3.)*.5,u.y*2.2-t*2.,t*.7+uSeed*9.); float n=fbm(q)*.75+fbm(q*2.3)*.4; float w=.12+u.y*.42; float a=smoothstep(.40,.95,n)*smoothstep(w,.0,abs(u.x))*smoothstep(0.,.18,u.y)*smoothstep(1.,.35,u.y); outColor=vec4(mix(vec3(1.),vec3(1.,.9,.78),uEve),a*uAmt); }',
  { uSeed: { value: random() * 9 }, uAmt: { value: 0.0 } }, { transparent: true, depthWrite: false });
export function steam(parent, at, w, h) { const g = plane(1, 1); const m = put(parent, g, steamMat(), { at, cast: false }); m.scale.set(w, h, 1); m.renderOrder = 6; return m; }
let rip = 0, calm = false; /* with less motion steam, boiling and snow hold still */
const flow = (game, dt) => { calm = game.still; if (!calm) light.uTime.value += dt; };
export function ripple(x, z, amp) { if (!calm) light.uRip.value[rip++ % 8].set(x, z, light.uTime.value, amp); }

export class Supper {
  constructor(bench, game) {
    this.b = bench; this.game = game; const s = game.s, g = bench.g, scene = this.scene = bench.stage.scene, R = L.RECIPES[s.recipe];
    /* on the board */
    this.fbowl = put(g, geo.bowl, M.bowl(), { at: [1.45, 0, 2.95] }); this.heap = put(g, geo.heap, filling(s.recipe), { at: [1.45, 0.12, 2.95] }); this.spoon = put(g, geo.spoon, M.spoon(), { at: [1.35, 0.72, 2.95], ry: -0.7 }); this.spoon.rotation.x = 0.35;
    this.rings = rings(g); this.dollops = []; this.pieces = []; this.stamp = put(g, geo.stamp, M.brass(), { at: [-1.6, 0, 2.6] }); this.wheel = put(g, geo.wheel, M.brass(), { at: [-1.6, 0.3, 2.6] });
    for (let i = 0; i < L.PIECES; i++) { this.dollops.push(put(g, geo.dollop, filling(s.recipe), { at: [X(i), TOP, 0.5], ry: i * 1.7 })); const p = put(g, geo.anolino, M.pasta(), { at: [X(i), TOP, 0.5] }); p.t = 0; this.pieces.push(p); }
    /* on the stove */
    const st = this.stove = new Group(); st.position.x = STOVE; scene.add(st);
    put(st, geo.hob, M.iron(), { at: [0, 0.0, -0.3], k: 1 }); this.pot = put(st, geo.pot, pot(s.pot), { at: [0, 0.14, -0.3] });
    this.broth = put(st, disc(1.475), liquid(R.liquid), { at: [0, 1.02, -0.3], cast: false }); this.broth.renderOrder = 2;
    this.tray = new Group(); st.add(this.tray); const w = put(this.tray, geo.board, M.board()); w.scale.set(0.52, 0.4, 0.5);
    this.swim = Array.from({ length: 9 }, (_, i) => { const m = put(st, geo.anolino, M.pasta(), { k: 0.72 }); m.i = i; return m; });
    this.skim = put(st, geo.skimmer, M.steel(), { at: [2.0, 0.2, 2.3] }); put(st, geo.bay, M.bay(), { at: [-2.0, 0, 2.5], ry: 0.8, k: 1.1 });
    this.steam = [[-0.5, 1.7, -0.5, 1.9, 2.6], [0.45, 1.8, -0.2, 2.1, 3.0], [0, 1.9, -0.8, 2.4, 3.4]].map(([x, y, z, a, h]) => steam(st, [x, y + 0.6, z], a, h));
    /* on the table */
    const t = this.table = new Group(); t.position.x = SUPPER; scene.add(t);
    this.tcloth = put(t, geo.cloth, cloth(s.cloth), { at: [0, 0.045, 0.2], cast: false }); this.tcloth.scale.set(3.1, 0.9, 2.45);
    this.dish = put(t, geo.soup, plate(s.plate), { at: [0, 0.06, 0.4] }); this.dbroth = put(t, disc(1.16, 8), liquid('broth'), { at: [0, 0.44, 0.4], cast: false }); this.dbroth.renderOrder = 2;
    this.served = Array.from({ length: L.PORTION }, () => put(t, geo.anolino, M.pasta(), { k: 0.72 }));
    put(t, geo.bread, M.bread(), { at: [-1.75, 0.02, -2.0], ry: 0.5, k: 0.98 }); put(t, geo.jug, M.jug(), { at: [1.95, 0.03, -2.35], ry: 2.6, k: 1.05 }); this.scoop = put(t, geo.spoon, M.steel(), { at: SPOON, ry: 0.06, k: 1.15 });
    this.lamp = put(t, geo.lamp, M.lamp(), { at: [0.25, 0.03, -2.9], k: 1.0 }); this.grater = put(t, geo.grater, M.steel(), { at: [-0.9, 0.12, 3.0], ry: 0.3 }); this.cheese = put(t, geo.cheese, M.cheese(), { at: [0.9, 0.05, 3.0], ry: -0.5, k: 0.72 });
    this.dsteam = [steam(t, [-0.3, 1.35, 0.1], 1.5, 2.3), steam(t, [0.35, 1.5, 0.3], 1.3, 2.6)];
    this.halo = put(t, plane(1, 1), raw('out vec2 vUv; out vec3 vP,vN,vL; out float vAo; flat out int vPaint; void main(){ vUv=uv-.5; vP=vN=vL=vec3(0.); vAo=1.; vPaint=0; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=vUv*5.; p.z+=.4; gl_Position=projectionMatrix*p; }', 'void main(){ float r=length(vUv)*2.; float f=.93+.07*sin(uTime*7.+sin(uTime*3.1)*2.); outColor=vec4(1.,.80,.50,(pow(max(0.,1.-r),2.6)*.75+exp(-r*r*90.)*.9)*uEve*f); }', {}, { transparent: true, depthWrite: false }), { at: [0.25, 1.35, -2.9], cast: false }); this.halo.renderOrder = 5;
    this.flakes = new Flakes(t, (x, z) => { let y = this.dbroth.position.y + 0.015; this.served.forEach((p, i) => { if (this.game.s.eaten[i]) return; const d = ((x - p.position.x) ** 2 + (z - p.position.z) ** 2) / 0.075; if (d < 1) y = max(y, p.position.y + 0.02 + 0.13 * sqrt(1 - d)); }); return y; }); this.glass = new Glass(t);
    this.dress();
  }
  /* applies the choices: cloth, plate, pot, recipe */
  dress() {
    const s = this.game.s, R = L.RECIPES[s.recipe], shape = geo[R.shape], f = this.form = FORM[R.shape];
    for (const c of [this.tcloth, this.b.cloth]) c.material = cloth(s.cloth); this.tcloth.material.uniforms.uPat.value.y = { quadri: 18, righe: 4, pois: 14 }[s.cloth]; this.pot.material = pot(s.pot); this.dish.geometry = geo[R.dish]; this.dish.material = plate(s.plate);
    this.broth.material = liquid(R.liquid); const soup = R.dish === 'soup'; this.dbroth.material = liquid(soup ? 'broth' : 'butter'); this.dbroth.scale.setScalar(soup ? 1 : 0.82); this.heap.material = filling(s.recipe); this.dollops.forEach((d, i) => { d.material = filling(s.recipe); d.position.z = f.fz; });
    for (const p of [...this.pieces, ...this.swim, ...this.served]) p.geometry = shape;
    this.portion();
  }
  /* the pieces still on the plate; the broth goes down with them */
  portion() {
    const s = this.game.s, R = L.RECIPES[s.recipe]; this.level(s.eaten.filter(Boolean).length);
    this.served.forEach((p, i) => { p.visible = !s.eaten[i]; p.scale.setScalar(0.72); const r = i ? 0.74 : 0, a = i * PI / 4 + 0.3, flat = R.dish === 'flat'; p.position.set(r * cos(a), (flat ? 0.2 : 0.37) + (i ? 0 : 0.03) + 0.02 * (i % 2), 0.4 + r * sin(a)); p.rotation.set(0.12 * sin(i * 3), i * 2.2, 0.12 * cos(i * 5)); });
  }
  pose(s) {
    const k = L.STEPS[s.step], d = this.b.dough, f = this.form, on = k === 'fill' || k === 'close';
    this.stamp.visible = k === 'close' && L.RECIPES[s.recipe].cut === 'stamp'; this.wheel.visible = k === 'close' && !this.stamp.visible; this.fbowl.visible = this.heap.visible = this.spoon.visible = k !== 'close'; this.stamp.position.set(-1.6, 0, 2.7); this.wheel.position.set(-1.5, 0.3, 2.5); this.wheel.rotation.y = 0.6;
    this.rings.forEach((r) => { r.visible = false; });
    this.dollops.forEach((q, i) => { q.g = s.filled[i] ? 1 : 0; q.v = 0; q.sq = 0; q.visible = on && !s.folded && s.filled[i]; q.scale.setScalar(1); });
    this.pieces.forEach((q, i) => { q.t = s.cut[i] ? 1 : 0; q.visible = k === 'close' && s.cut[i]; this.settle(q, i, 1); });
    const H = this.b.dm.material.uniforms.uHole.value; H.forEach((h) => h.set(0, 0, 0, 0)); d.lumps = []; d.fold = 0; d.foldAt = null;
    if (on) { d.flat = 1; d.rough = 0; d.vol = 0.45; d.spin = 0; d.dent.fill(0); d.trim(1, 2.18, 1.02); d.foldAt = 0; if (k === 'close') { this.lumps(); if (s.folded) d.fold = 1; s.cut.forEach((c, i) => c && this.hole(i)); } d.awake = 0.2; d.update(0.016); }
    this.portion(); this.flakes.clear(); if (k === 'serve' && !L.empty(s)) { for (let i = 0; i < s.cheese * 90; i++) this.flakes.add(0, 0.4, true); s.eaten.forEach((e, i) => e && this.flakes.take(this.served[i].position)); }
    this.b.dm.visible = this.b.dm.visible && s.step < 4;
  }
  level(n) { const soup = L.RECIPES[this.game.s.recipe].dish === 'soup'; this.dbroth.position.y = soup ? 0.44 - 0.026 * n : 0.2 - 0.004 * n; if (soup) { const l = this.dbroth.position.y - 0.06; this.dbroth.scale.setScalar((l < 0.2 ? 0.72 + 1.94 * (l - 0.03) : 1.05 + 0.65 * (l - 0.2)) / 1.18); } this.flakes.dirty = true; }
  lumps() { const [r, dd, h] = this.form.lump; this.b.dough.lumps = this.dollops.map((_, i) => ({ x: X(i), z: this.form.fz, r, d: dd, h })); }
  hole(i) { const [z, r, w] = this.form.hole; this.b.dm.material.uniforms.uHole.value[i].set(X(i), z, r, w); }
  settle(q, i, t) { const e = ease(t), f = this.form; q.position.set(X(i) * (1 - e) + (i - 2) * 0.9 * e, TOP + 0.06 + 0.7 * sin(PI * e), f.at * (1 - e) - 0.98 * e); q.rotation.y = e * (0.5 + i * 0.9) * (this.form === FORM.tortello ? 0.12 : 1); q.scale.setScalar(0.97 - 0.1 * e); }
}

/* ------------------------------------------------------------------ steps */
export class Fill extends Step {
  get text() { return 'fill'; }
  enter() { this.k = this.s.filled.some(Boolean) ? 1 : 0; this.u = this.game.supper; this.b.stage.look({ x: 0, y: 0.1, z: 0.5, w: 4.85, d: 4.6, el: 58 }); this.aim = 0; }
  height() { return TOP + 0.05; }
  near(p) { let best = -1, d = 0.62; for (let i = 0; i < L.PIECES; i++) { const q = hypot(p.x - X(i), (p.z - this.u.form.fz) * 0.8); if (q < d && !this.s.filled[i]) { d = q; best = i; } } return best; }
  down(p) { this.held = true; this.i = this.k >= 1 ? this.near(p) : -1; }
  move(p) { if (this.held && this.k >= 1) this.i = this.near(p); }
  up() { this.held = false; this.i = -1; snd.hush(); }
  update(dt) {
    const u = this.u, d = this.b.dough, s = this.s; let live = false;
    if (this.k < 1) { this.k = min(1, this.k + dt / 0.9); d.flat = 1; d.trim(this.game.still ? 1 : 1 - exp(-dt * 7), 2.18, 1.02); if (this.k >= 1) { d.trim(1, 2.18, 1.02); d.foldAt = 0; } live = true; }
    if (this.held && this.i >= 0) {
      const q = u.dollops[this.i]; q.g = min(1, q.g + dt / 0.62); q.visible = true; snd.rub(340, 0.05); live = true;
      if (q.g >= 1 && L.fill(s, this.i)) { q.v = -5; snd.drop(); snd.step(); buzz(10); this.i = -1; snd.hush(); if (L.complete(s)) { this.held = false; this.game.done(); } }
    }
    u.dollops.forEach((q, i) => { if (!q.visible) return; q.v = (q.v || 0) + (-(q.sq || 0) * 150 - (q.v || 0) * 11) * dt; q.sq = clamp((q.sq || 0) + q.v * dt, -0.35, 0.35); const g = 0.25 + 0.75 * ease(q.g); q.scale.set(g * (1 - q.sq * 0.5), g * (1 + q.sq), g * (1 - q.sq * 0.5)); q.position.y = TOP + d.H * 0.7; if (abs(q.v) > 0.02) live = true; });
    u.rings.forEach((r, i) => { r.visible = this.k >= 1 && !s.filled[i]; r.position.set(X(i), TOP + d.H + 0.035, u.form.fz); r.scale.setScalar(this.i === i ? 0.62 : 0.7); });
    if (this.held && this.i >= 0) { u.spoon.position.set(X(this.i) + 0.05, TOP + 0.75, u.form.fz + 0.15); } else u.spoon.position.lerp(this.home ||= u.spoon.position.clone().set(1.35, 0.72, 2.95), 1 - exp(-dt * 7));
    if (u.spoon.position.distanceTo(this.home ||= u.spoon.position.clone()) > 0.01) live = true;
    return d.update(dt) || live;
  }
  demo() { const i = this.s.filled.indexOf(false); return i < 0 ? [] : [{ pts: [[X(i), this.u.form.fz], [X(i), this.u.form.fz + 0.02]], ms: 800 }]; }
  snap(dir, p) { const free = this.s.filled.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0); if (!free.length) return p; const c = free.reduce((a, i) => (abs(X(i) - p.x) < abs(X(a) - p.x) ? i : a), free[0]), k = clamp(free.indexOf(c) + dir, 0, free.length - 1); return { x: X(free[k]), z: this.u.form.fz }; }
}

export class Close extends Step {
  get text() { return !this.s.folded ? 'fold' : L.RECIPES[this.s.recipe].cut === 'stamp' ? 'stamp' : 'wheel'; }
  enter() {
    this.u = this.game.supper; this.wheelCut = L.RECIPES[this.s.recipe].cut === 'wheel'; this.tool = this.wheelCut ? this.u.wheel : this.u.stamp; this.rest = this.tool.position.clone(); this.b.dough.foldAt = 0; this.u.lumps(); this.press = 0; this.goal = this.b.dough.fold; this.look();
    this.tool.visible = true; this.u.fbowl.visible = this.u.heap.visible = this.u.spoon.visible = false; this.u.rings.forEach((r) => { r.visible = false; });
  }
  look() { this.b.stage.look({ x: 0, y: 0.1, z: this.s.folded ? 0.45 : 0.2, w: 4.85, d: 4.9, el: 57 }); }
  height() { return TOP + 0.1; }
  near(p) { let best = -1, d = 0.7; for (let i = 0; i < L.PIECES; i++) { const q = this.wheelCut ? abs(p.x - X(i) - 0.42) : hypot(p.x - X(i), (p.z - this.u.form.at) * 0.8); if (q < d && !this.s.cut[i]) { d = q; best = i; } } return best; }
  down(p) {
    this.held = true; this.from = p; this.i = -1; this.grab = !this.s.folded && p.z < 0.35; this.base = this.goal;
    if (this.s.folded) { this.i = this.near(p); this.z0 = this.z1 = p.z; this.at = p; }
  }
  move(p) {
    this.at = p;
    if (!this.s.folded) { if (!this.grab) return; const k = clamp(this.base + (p.z - this.from.z) / 1.75, 0, 1); snd.rub(420, abs(k - this.goal) * 3); this.goal = max(this.goal * 0.98, k); if (this.goal > 0.72) { this.goal = 1; this.grab = false; snd.hush(); } return; }
    if (this.wheelCut) { if (this.i < 0) { this.i = this.near(p); this.z0 = this.z1 = p.z; } this.z0 = min(this.z0, p.z); this.z1 = max(this.z1, p.z); snd.rub(1300, 0.06); if (this.i >= 0 && min(this.z1, 1.05) - max(this.z0, -0.1) > 0.72) this.cut(this.i); }
    else if (this.i >= 0 && this.near(p) !== this.i) this.i = this.near(p);
  }
  up() { snd.hush(); if (!this.held) return; this.held = false; if (!this.s.folded) { if (this.goal < 1) this.goal = 0; } else if (!this.wheelCut && this.i >= 0) this.cut(this.i); this.i = -1; }
  cut(i) { if (!L.cut(this.s, i)) return; this.press = 1; this.pi = i; this.i = -1; snd.tock(); snd.step(); buzz(14); setTimeout(() => { this.u.hole(i); this.u.pieces[i].visible = true; this.u.pieces[i].t = 0.001; }, this.game.still ? 0 : 90); if (L.complete(this.s)) { this.held = false; this.game.done(700); } }
  update(dt) {
    const u = this.u, d = this.b.dough, s = this.s, T = this.tool; let live = false;
    if (!s.folded) {
      const k = this.game.still ? 1 : 1 - exp(-dt * (this.goal === 1 ? 5 : 12)); const n = d.fold + (this.goal - d.fold) * k; if (abs(n - d.fold) > 1e-4) { d.fold = n; d.awake = 0.2; live = true; }
      u.dollops.forEach((q) => { q.visible = d.fold < 0.86; }); if (d.fold > 0.985) { d.fold = 1; d.awake = 0.3; s.folded = true; snd.soft(); snd.step(); buzz(12); this.look(); this.game.say(); this.held = false; }
    }
    u.pieces.forEach((q, i) => { if (q.t > 0 && q.t < 1) { q.t = min(1, q.t + dt / (this.game.still ? 0.05 : 0.75)); u.settle(q, i, q.t); live = true; } });
    this.press = max(0, this.press - dt * 4.2);
    let g = this.rest, yaw = 0.6;
    if (s.folded && this.press > 0) g = this.wheelCut ? { x: X(this.pi) + 0.42, y: TOP + 0.36, z: 1.0 } : { x: X(this.pi), y: TOP + 0.02 + 0.3 * (1 - sin(PI * min(1, this.press))), z: u.form.cut };
    else if (s.folded && this.held && this.i >= 0) g = this.wheelCut ? { x: X(this.i) + 0.42, y: TOP + 0.36, z: clamp(this.at.z, -0.1, 1.1) } : { x: X(this.i), y: TOP + 0.42, z: u.form.cut };
    if (this.wheelCut) { const t = g === this.rest ? 0.6 : 0; T.rotation.order = 'YXZ'; T.rotation.y += (t - T.rotation.y) * (1 - exp(-dt * 14)); }
    const k = 1 - exp(-dt * (this.press > 0 ? 34 : 14)), mv = hypot(g.x - T.position.x, g.y - T.position.y, g.z - T.position.z); T.position.x += (g.x - T.position.x) * k; T.position.y += (g.y - T.position.y) * k; T.position.z += (g.z - T.position.z) * k; if (mv > 0.004) live = true;
    u.rings.forEach((r, i) => { r.visible = s.folded && !s.cut[i] && !this.wheelCut; r.position.set(X(i), TOP + 0.3, u.form.at); r.scale.setScalar(0.8); });
    if (this.wheelCut) { const i = s.cut.indexOf(false), r = u.rings[0]; if (s.folded && i >= 0) { r.visible = true; r.position.set(X(i) + 0.42, TOP + 0.12, 0.0); r.scale.setScalar(0.34); } }
    return d.update(dt) || live || this.press > 0;
  }
  demo() {
    if (!this.s.folded) return [{ pts: [[0, -0.95], [0, -0.4], [0, 0.3], [0, 0.75]], ms: 1300 }];
    const i = this.s.cut.indexOf(false); if (i < 0) return []; if (this.wheelCut) return [{ pts: [[X(i) + 0.42, 0], [X(i) + 0.42, 0.5], [X(i) + 0.42, 1.05]], ms: 800 }];
    return [{ pts: [[X(i), this.u.form.at], [X(i), this.u.form.at + 0.02]], ms: 420 }];
  }
  snap(dir, p) { if (!this.s.folded) return null; const free = this.s.cut.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0); if (!free.length) return p; const o = this.wheelCut ? 0.42 : 0, c = free.reduce((a, i) => (abs(X(i) + o - p.x) < abs(X(a) + o - p.x) ? i : a), free[0]), k = clamp(free.indexOf(c) + dir, 0, free.length - 1); return { x: X(free[k]) + o, z: this.wheelCut ? 0 : this.u.form.at }; }
}

const CZ = -0.3, SURF = 1.02;
export class Cook extends Step {
  get rest() { return 4; } /* seconds the keyboard hand keeps the tray or the ladle between two presses */
  get text() { return this.phase === 'tray' ? 'pour' : this.afloat ? 'float' : this.early ? 'early' : 'sink'; }
  enter() {
    this.u = this.game.supper; this.phase = 'tray'; this.t = 0; this.floatT = 0; this.afloat = false; this.swirl = 0; this.tp = { x: 0, z: 2.75 }; this.s.work = 0; this.early = false; this.u.tray.visible = true; this.u.tray.rotation.x = 0;
    this.b.stage.look({ x: STOVE, y: 0.5, z: 0.75, w: 4.5, d: 5.4, el: 55 }); this.u.tray.position.set(0, 0.02, 2.75); this.u.skim.position.set(3.4, 0.35, 2.3); this.u.skim.rotation.set(0, 0, 0); this.sk = { x: 3.4, z: 2.3 };
    this.u.swim.forEach((m, i) => { m.state = 'tray'; m.visible = true; m.vx = m.vz = m.vy = 0; m.rotation.set(0, i * 2.1, 0); m.scale.setScalar(0.66); }); this.onTray(); this.u.steam.forEach((q) => { q.material.uniforms.uAmt.value = 0.5; }); light.uBoil.value = 0.5; snd.simmer(0.35);
  }
  height() { return 1.0; }
  onTray() { const T = this.u.tray.position; this.u.swim.forEach((m, i) => { if (m.state === 'tray') m.position.set(T.x + (i % 3 - 1) * 0.62, T.y + 0.12, T.z + (((i / 3) | 0) - 1) * 0.52); }); }
  l(p) { return { x: p.x - STOVE, z: p.z }; }
  down(p) { p = this.l(p); this.held = true; this.last = p; this.mode = 'none'; if (this.phase === 'tray') { if (p.z > 1.0 && abs(p.x) < 1.7) this.mode = 'tray'; } else if (hypot(p.x - this.sk.x, p.z - this.sk.z + 0.3) < 1.1) this.mode = 'skim'; else if (hypot(p.x, p.z - CZ) < 1.6) { this.mode = 'stir'; ripple(p.x + STOVE, p.z, 0.5); snd.bubble(); } }
  move(p) {
    p = this.l(p); const vx = p.x - this.last.x, vz = p.z - this.last.z, m = hypot(vx, vz); if (m < 0.002) return; this.last = p;
    if (this.mode === 'tray') { this.tp.x = clamp(this.tp.x + vx, -1.5, 1.5); this.tp.z = clamp(this.tp.z + vz, 0.6, 3); if (this.tp.z < 1.35) this.pour(); }
    if (this.mode === 'stir') { this.ra = (this.ra || 0) + m; if (this.ra > 0.22) { this.ra = 0; ripple(p.x + STOVE, p.z, 0.45); } snd.rub(520, m * 1.8); this.swirl = clamp(this.swirl + (p.x * vz - (p.z - CZ) * vx) * 0.35, -1.3, 1.3); for (const q of this.u.swim) { const g = exp(-((q.position.x - p.x) ** 2 + (q.position.z - p.z) ** 2) / 0.3); q.vx += vx * g * 5; q.vz += vz * g * 5; } }
    if (this.mode === 'skim') { this.sk = { x: p.x, z: p.z }; if (hypot(p.x, p.z - CZ) < 1.35) this.scoop(); }
  }
  scoop() {
    if (!this.afloat) { if (!this.early) { this.early = true; this.game.say(); snd.bubble(); setTimeout(() => { if (this.early) { this.early = false; if (this.game.current === this) this.game.say(); } }, 3500); } return; }
    let left = 0; this.u.swim.forEach((q) => { if (q.state === 'swim') { if (hypot(q.position.x - this.sk.x, q.position.z - this.sk.z) < 0.62) { q.state = 'cup'; snd.drop(); buzz(8); ripple(q.position.x + STOVE, q.position.z, 0.4); } else left++; } }); if (!left) this.lift();
  }
  up() { snd.hush(); if (!this.held) return; this.held = false; const some = this.u.swim.some((q) => q.state === 'cup'); if (this.mode === 'skim') { if (some) this.lift(); else this.sk = { x: 1.45, z: 2.3 }; } if (this.mode === 'tray' && this.phase === 'tray') this.tp = { x: 0, z: 2.75 }; this.mode = 'none'; }
  pour() { this.phase = 'boil'; this.mode = 'none'; this.held = false; snd.hush(); this.t = 0; this.u.swim.forEach((q, i) => { q.state = 'fly'; q.f = -i * 0.07; q.a = q.position.clone(); const a = i * 2.4, r = 0.32 + 0.1 * i; q.to = [r * cos(a), CZ + r * sin(a) * 0.9]; q.rise = 5 + (i * 0.7) % 3.4; }); this.sk = { x: 1.45, z: 2.3 }; this.game.say(); }
  lift() { if (this.phase === 'done') return; this.phase = 'done'; this.held = false; this.mode = 'none'; this.s.cooked = L.drain(this.afloat, this.floatT) || 'firm'; this.u.swim.forEach((q) => { q.state = 'cup'; }); this.liftT = 0; snd.splash(); buzz(18); this.game.done(1100); }
  update(dt) {
    const u = this.u, T = u.tray; flow(this.game, dt); this.t += dt; const goal = this.phase === 'tray' ? 0.5 : 0.85; light.uBoil.value += (goal - light.uBoil.value) * dt; if (random() < dt * 2.2) snd.bubble();
    if (this.phase === 'tray') { const up = this.mode === 'tray' ? 1 : 0, k = 1 - exp(-dt * 14); T.position.x += (this.tp.x - T.position.x) * k; T.position.z += (this.tp.z - T.position.z) * k; T.position.y += (0.02 + up * (0.3 + 1.4 * clamp((2.75 - this.tp.z) / 0.5, 0, 1)) - T.position.y) * k; this.onTray(); }
    else if (T.visible) { T.rotation.x += (-0.7 - T.rotation.x) * min(1, dt * 7); if (this.t > 0.7) { T.position.z += dt * 7; T.position.y += dt; if (T.position.z > 7) T.visible = false; } }
    let all = true; const N = u.swim;
    N.forEach((q, i) => {
      if (q.state === 'fly') { q.f += dt / 0.55; const f = clamp(q.f, 0, 1); q.position.set(q.a.x + (q.to[0] - q.a.x) * f, q.a.y + (SURF - q.a.y) * f + 0.9 * sin(PI * f), q.a.z + (q.to[1] - q.a.z) * f); q.rotation.x = f * 3; q.rotation.z = f * 2; if (f >= 1) { q.state = 'swim'; q.vy = -2; q.age = 0; q.rx = 0.3 * sin(i * 7); q.rz = 0.3 * cos(i * 3); snd.splash(); ripple(q.position.x + STOVE, q.position.z, 1); } }
      if (q.state === 'swim') {
        q.age += dt; const up = q.age > q.rise, y = up ? SURF - 0.02 + 0.015 * sin(light.uTime.value * 2.1 + i) : 0.5; q.vy += ((y - q.position.y) * (up ? 9 : 5) - q.vy * 4.5) * dt; const was = q.position.y; q.position.y += q.vy * dt; if (up && was < SURF - 0.1 && q.position.y >= SURF - 0.1) { ripple(q.position.x + STOVE, q.position.z, 0.6); snd.bubble(); }
        const x = q.position.x, z = q.position.z - CZ, r = hypot(x, z) || 0.01; q.vx += (-z * this.swirl * 0.9 - q.vx) * min(1, dt * 1.6) + (random() - 0.5) * dt * 0.5; q.vz += (x * this.swirl * 0.9 - q.vz) * min(1, dt * 1.6) + (random() - 0.5) * dt * 0.5; if (r > 1.08) { q.vx -= x / r * (r - 1.08) * 9 * dt * 6; q.vz -= z / r * (r - 1.08) * 9 * dt * 6; }
        for (const o of N) if (o !== q && o.state === 'swim') { const dx = q.position.x - o.position.x, dz = q.position.z - o.position.z, d = hypot(dx, dz) || 0.01; if (d < 0.6) { q.vx += dx / d * (0.6 - d) * dt * 14; q.vz += dz / d * (0.6 - d) * dt * 14; } }
        q.position.x += q.vx * dt; q.position.z += q.vz * dt; q.rotation.x += (q.rx - q.rotation.x) * dt * 3; q.rotation.z += (q.rz - q.rotation.z) * dt * 3; q.rotation.y += (this.swirl * 0.6 + 0.05) * dt; if (!up || q.position.y < SURF - 0.12) all = false;
      } else if (q.state !== 'cup') all = false;
    });
    this.swirl *= exp(-dt * 0.55);
    if (this.phase === 'boil') { if (all && !this.afloat) { this.afloat = true; this.early = false; snd.chime(); this.game.say(); } if (this.afloat) this.floatT += dt; this.s.work = this.afloat ? 1 : clamp(this.t / 10, 0, 0.95); }
    const S = u.skim, over = hypot(this.sk.x, this.sk.z - CZ) < 1.7; let gy = over ? SURF - 0.05 : 0.35, gx = this.sk.x, gz = this.sk.z; if (this.phase === 'tray') gx = 3.6; if (this.phase === 'done') { this.liftT += dt; gy = SURF + min(1.6, this.liftT * 1.9); gx *= 0.4; gz = CZ + (gz - CZ) * 0.4; }
    const k = 1 - exp(-dt * 13); S.position.x += (gx - S.position.x) * k; S.position.y += (gy - S.position.y) * k; S.position.z += (gz - S.position.z) * k; S.rotation.y = -0.55; S.rotation.x = -0.12;
    let n = 0; for (const q of N) if (q.state === 'cup') { const a = n * 2.4, r = n ? 0.17 + 0.03 * n : 0; const kk = 1 - exp(-dt * 12); q.position.x += (S.position.x + r * cos(a) - q.position.x) * kk; q.position.z += (S.position.z + r * sin(a) * 0.8 - q.position.z) * kk; q.position.y += (S.position.y + 0.02 + 0.065 * (n / 1.5 | 0) - q.position.y) * kk; n++; }
    return true;
  }
  demo() {
    const at = (a) => a.map(([x, z]) => [x + STOVE, z]);
    if (this.phase === 'tray') return [{ pts: at([[0, 2.7], [0, 2.2], [0, 1.6], [0, 0.9]]), ms: 1300 }];
    if (this.afloat) { const p = [[this.sk.x, this.sk.z], [1, 0.4]]; for (let i = 0; i < 26; i++) p.push([0.85 * cos(i * 0.5) * (1 - i / 40), CZ + 0.85 * sin(i * 0.5) * (1 - i / 40)]); return [{ pts: at(p), ms: 2300 }]; }
    return [{ pts: at(Array.from({ length: 30 }, (_, i) => [0.8 * cos(i * 0.35), CZ + 0.8 * sin(i * 0.35)])), ms: 2400 }];
  }
  start() { return this.phase === 'tray' ? { x: STOVE + this.tp.x, z: this.tp.z } : this.afloat ? { x: STOVE + this.sk.x, z: this.sk.z } : { x: STOVE + 0.6, z: CZ }; }
}

export class Serve extends Step {
  get text() { return L.empty(this.s) ? 'empty' : this.s.served ? 'supper' : 'grate'; }
  enter() {
    const u = this.u = this.game.supper; this.eve = this.s.served ? 1 : 0; this.gp = { x: 0.2, z: 0.5 }; this.mouth = null; u.scoop.position.set(...SPOON); u.scoop.rotation.set(0, 0.06, 0); this.on = 0; u.dsteam.forEach((q) => { q.material.uniforms.uAmt.value = 0.42; }); light.uLamp.value.set(SUPPER + 0.25, 1.9, -2.6); light.uBoil.value = 0; snd.simmer(0); this.s.served ? this.window(true) : this.b.stage.look({ x: SUPPER, y: 0.1, z: 0.35, w: 4.9, d: 6.2, el: 60 });
  }
  height() { return this.eve ? 0 : 0.9; }
  /* on the window the finger speaks in glass coordinates */
  pane(p) { return this.b.stage.wall(p.px, p.py, this.u.glass.z); }
  down(p) { this.held = true; if (this.s.served) { if (this.onPlate(p)) { this.held = false; this.bite(p); return; } this.u.glass.last = null; this.u.glass.wipe(this.pane(p)); return; } this.last = p; }
  move(p) {
    if (this.s.served) { if (this.held) { this.u.glass.wipe(this.pane(p)); snd.rub(1500, 0.05); } return; }
    if (!this.held) return; const m = hypot(p.x - this.last.x, p.z - this.last.z); if (m < 0.004) return; this.last = p; this.gp = { x: clamp(p.x - SUPPER, -0.75, 0.75), z: clamp(p.z, -0.4, 1.3) }; this.slide = (this.slide || 0) + m;
    snd.rub(2300, m * 2.4); this.note(m / 16); this.s.cheese = min(1, this.s.cheese + min(m, 0.4) / 11); this.acc2 = (this.acc2 || 0) + m * 9; while (this.acc2 > 1) { this.acc2--; this.u.flakes.add(this.gp.x, this.gp.z); }
    if (this.s.cheese >= 1) { this.held = false; snd.hush(); this.game.served(); }
  }
  up() { this.held = false; snd.hush(); this.u.glass.last = null; }
  /* the plate as it is drawn, a little larger for the finger */
  onPlate(p) { const S = this.b.stage, c = S.screen(SUPPER, 0.4, 0.4), w = S.screen(SUPPER + 1.65, 0.4, 0.4).x - c.x, h = abs(S.screen(SUPPER, 0.4, 2.05).y - S.screen(SUPPER, 0.4, -1.25).y) / 2; return ((p.px - c.x) / (w * 1.08)) ** 2 + ((p.py - c.y) / max(h * 1.2, 30)) ** 2 < 1; }
  /* the spoon takes the piece nearest to the finger, brings it to whoever is sitting here, and goes back */
  bite(p) {
    const u = this.u, s = this.s; if (!s.served || L.empty(s)) return; let best = -1, d = 1e9;
    u.served.forEach((q, i) => { if (s.eaten[i]) return; let k = i; if (p) { const c = this.b.stage.screen(SUPPER + q.position.x, q.position.y, q.position.z); k = hypot(c.x - p.px, c.y - p.py); } if (k < d) { d = k; best = i; } });
    if (this.mouth) u.served[this.mouth.i].visible = false; L.eat(s, best); const q = u.served[best]; this.mouth = { i: best, t: 0, a: u.scoop.position.clone(), q: q.position.clone(), took: false }; snd.soft();
  }
  chew(dt) {
    const m = this.mouth; if (!m) return; const u = this.u, F = u.scoop, q = u.served[m.i], n = this.s.eaten.filter(Boolean).length; m.t += dt / (this.game.still ? 0.25 : 1.5);
    /* the bowl of the spoon is at its near end */
    const at = [m.q.x, m.q.y + 0.03, m.q.z], up = [0.15, 1.9, 4.2], go = (a, b, t) => { const e = ease(clamp(t, 0, 1)); F.position.set(...a.map((v, i) => v + (b[i] - v) * e)); return e; };
    if (m.t < 0.3) { const e = go(m.a.toArray(), at, m.t / 0.3); F.position.y += 0.5 * sin(PI * e); F.rotation.x = 0.35 * e; }
    else if (m.t < 0.72) {
      if (!m.took) { m.took = true; u.flakes.take(m.q); u.level(n); snd.clink(); snd.step(); buzz(8); }
      const e = go(at, up, (m.t - 0.3) / 0.42); q.position.set(F.position.x, F.position.y + 0.07, F.position.z); q.rotation.x *= 0.9; q.rotation.z *= 0.9; q.scale.setScalar(0.72 * (1 - 0.35 * e));
    } else {
      if (q.visible) { q.visible = false; if (L.empty(this.s)) { u.flakes.clear(); snd.chime(); this.game.say(); } this.game.save(); }
      const e = go(up, SPOON, (m.t - 0.72) / 0.28); F.rotation.x = 0.35 * (1 - e); if (m.t >= 1) this.mouth = null;
    }
  }
  window(now) { this.b.stage.look({ x: SUPPER, y: 1.75, z: -2.3, w: 6.2, d: 0.1, h: 7.6, el: 13 }, now); }
  update(dt) {
    flow(this.game, dt); const u = this.u, k = this.game.still ? 1 : 1 - exp(-dt * 1.4); this.eve += ((this.s.served ? 1 : 0) - this.eve) * k; light.uEve.value = this.eve; M.lamp().uniforms.uGlow.value = 0.1 + this.eve * 2.4; if (this.s.served) { u.glass.update(dt); this.chew(dt); const hot = 0.42 * (1 - 0.75 * this.s.eaten.filter(Boolean).length / L.PORTION); u.dsteam.forEach((q) => { const a = q.material.uniforms.uAmt; a.value += (hot - a.value) * min(1, dt); }); }
    this.on += ((this.held && !this.s.served ? 1 : 0) - this.on) * (1 - exp(-dt * 10)); const o = this.on, G = u.grater, C = u.cheese, sl = sin((this.slide || 0) * 7) * 0.28;
    G.position.set(-0.95 * (1 - o) + (this.gp.x) * o, 0.12 + 1.0 * o, 3.0 * (1 - o) + (this.gp.z + 0.1) * o); G.rotation.set(0.35 * o, 0.3 + 0.5 * o, 0); C.position.set(0.9 * (1 - o) + (this.gp.x + sl * 0.6) * o, 0.05 + 1.3 * o, 3.0 * (1 - o) + (this.gp.z - sl) * o); C.rotation.y = -0.5 + o * 0.9;
    u.flakes.update(dt); return true;
  }
  demo() { if (this.s.served) return [{ screen: true, pts: this.u.glass.heart(this.b.stage), ms: 2600 }]; return [{ pts: Array.from({ length: 15 }, (_, i) => [SUPPER + (i % 2 ? 0.45 : -0.35) + 0.05 * sin(i), 0.1 + i * 0.05]), ms: 2000 }]; }
  start() { return { x: SUPPER, z: 0.4 }; }
}

/* grated cheese: little curls that fall on the plate and stay there */
class Flakes {
  constructor(parent, floor) {
    this.floor = floor; this.n = 130; const ix = []; for (let i = 0; i < this.n; i++) { const k = i * 4; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    this.m = grid(this.n, 4, ix); this.p = []; this.mesh = put(parent, this.m.g, M.flake()); this.m.ao.fill(1); this.clear();
  }
  clear() { this.p = []; this.m.pos.fill(0); this.dirty = true; this.write(); }
  add(x, z, down) { const a = random() * 6.28, r = (down ? 0.95 : 0.4) * Math.sqrt(random()); const f = { x: x + r * cos(a), z: z + r * sin(a), y: down ? 0 : 1.0 + random() * 0.15, v: 0, a: random() * 6, s: 0.7 + random() * 0.7, t: random() * 3, d: down }; if (this.p.length >= this.n) this.p.shift(); this.p.push(f); this.dirty = true; }
  /* the cheese goes with the piece it fell on */
  take(q) { this.p = this.p.filter((f) => hypot(f.x - q.x, f.z - q.z) > 0.3); this.m.pos.fill(0); this.dirty = true; }
  update(dt) { for (const f of this.p) { if (f.d) continue; f.v += 5 * dt; f.y -= f.v * dt * 0.6; f.a += dt * 4; f.t += dt * 6; if (f.y < this.floor(f.x, f.z)) f.d = true; this.dirty = true; } if (this.dirty) this.write(); }
  write() {
    const { pos, nor } = this.m; this.p.forEach((f, i) => { const y = f.d ? this.floor(f.x, f.z) : f.y, c = cos(f.a), s = sin(f.a), t = f.d ? 0.25 : sin(f.t), l = 0.066 * f.s, w = 0.019 * f.s; [[-l, 0], [0, -w], [0, w], [l, 0]].forEach(([a, b], j) => { const k = (i * 4 + j) * 3; pos[k] = f.x + a * c - b * s; pos[k + 1] = y + (j % 3 ? 0.024 : 0.004) + (j - 1.5) * t * 0.012; pos[k + 2] = f.z + a * s + b * c; nor[k] = 0.2 * s; nor[k + 1] = 0.95; nor[k + 2] = 0.2 * c; }); });
    this.m.touch(); this.dirty = false;
  }
}

/* the kitchen window at dusk: poplars, snow, one lit house, and breath on the panes to draw in */
class Glass {
  constructor(t) {
    this.z = -5.4; const W = this.w = 6.4, H = this.hh = 5.0, y0 = this.y0 = 1.5; const n = this.n = [128, 100]; this.data = new Uint8Array(n[0] * n[1] * 4); this.f = new Float32Array(n[0] * n[1]).fill(1);
    this.tex = new DataTexture(this.data, n[0], n[1]); this.tex.minFilter = this.tex.magFilter = LinearFilter; this.write();
    const q = plane(W, H); const mat = raw('out vec2 vUv; out vec3 vP,vN,vL; out float vAo; flat out int vPaint; void main(){ vUv=vec2(uv.x,1.-uv.y); vP=(modelMatrix*vec4(position,1.)).xyz; vN=vec3(0.,0.,1.); vL=position; vAo=1.; vPaint=0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      `uniform sampler2D uFog; float tree(vec2 p,float x,float h,float w){ p.x-=x; float k=p.y/h; if(k<0.||k>1.) return 0.; float r=w*(sin(3.14*pow(k,.62))*.9+.05)*(1.+.35*(vnoise(vec3(p*38.,x*9.))-.5)); return smoothstep(.006,-.004,abs(p.x)-r)*(.55+.35*vnoise(vec3(p*70.,3.))); }
      void main(){ vec2 u=vUv; vec3 sky=mix(vec3(.98,.68,.50),vec3(.45,.50,.68),smoothstep(.30,.95,u.y)); sky=mix(sky,vec3(1.,.80,.58),exp(-pow((u.y-.36)*9.,2.))*.6); float hill=.30+.012*sin(u.x*9.)+.006*sin(u.x*31.); vec3 snow=mix(vec3(.80,.80,.90),vec3(.62,.66,.82),smoothstep(.3,.0,u.y)); snow*=1.-.10*smoothstep(.45,.5,fract((u.x-.5)/(.34-u.y+.02)*.55))*smoothstep(.3,.1,u.y);
      vec3 c=mix(snow,sky,smoothstep(hill-.004,hill+.004,u.y)); float far=smoothstep(.004,-.004,u.y-hill-.02-.018*vnoise(vec3(u.x*40.,1.,1.)))*step(hill,u.y); c=mix(c,vec3(.58,.52,.62),far*.7);
      float tr=0.; for(int i=0;i<7;i++){ float f=float(i); tr=max(tr,tree(u-vec2(0.,.285),.07+f*.075+.01*sin(f*5.),.36+.05*sin(f*3.)-.025*f,.030)); } c=mix(c,vec3(.27,.25,.33),tr);
      vec2 h=u-vec2(.76,.285); float wall=step(abs(h.x),.075)*step(0.,h.y)*step(h.y,.075), roof=step(h.y,.075+.055*(1.-abs(h.x)/.09))*step(.075,h.y)*step(abs(h.x),.09); c=mix(c,vec3(.52,.42,.44),wall); c=mix(c,vec3(.86,.86,.95),roof); vec2 l=abs(vec2(abs(h.x)-.035,h.y-.038)); c=mix(c,vec3(1.,.80,.42)*1.15,step(l.x,.012)*step(l.y,.014)); c+=vec3(1.,.6,.25)*.35*exp(-dot(h-vec2(0.,.038),h-vec2(0.,.038))*160.);
      for(int k=0;k<3;k++){ float s=14.+8.*float(k); vec2 q=u*vec2(1.28,1.)*s+vec2(sin(uTime*.3+float(k))*.4,uTime*(.55-.1*float(k))); vec2 id=floor(q); vec2 o=vec2(hash(id+float(k)*9.),hash(id+4.)); float d=length(fract(q)-.2-.6*o); c=mix(c,vec3(1.),smoothstep(.09,.03,d)*step(.55,o.x)*.75); }
      float f=texture(uFog,u).r, e=texture(uFog,u+vec2(.0,.012)).r; float grain=.5+.25*sin(u.x*8.+2.*sin(u.y*5.))+.25*sin(u.y*9.+2.*sin(u.x*6.+1.)); vec3 fog=mix(vec3(.86,.80,.78),vec3(.72,.74,.84),u.y)*(.90+.18*grain); float edge=.35+.65*smoothstep(0.,.5,1.-min(min(u.x,1.-u.x),min(u.y,1.-u.y))*2.2);
      float a=f*(.50+.30*edge+.16*grain); c=mix(c,fog,a); c+=max(0.,f-e)*.35; outColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.); }`, { uFog: { value: this.tex } });
    const m = put(t, q, mat, { at: [0, y0 + H / 2, this.z], cast: false }); m.rotation.x = PI / 2;
    const bar = (x, y, w, h, d = 0.3) => { const o = put(t, geo.box, M.frame(), { at: [x, y, this.z + 0.12] }); o.scale.set(w, h, d); return o; };
    for (const s of [-1, 1]) { bar(s * W / 2, y0 + H / 2, 0.34, H + 0.34); bar(0, y0 + H / 2 + s * H / 2, W + 0.3, 0.34); } bar(0, y0 + H / 2, 0.22, H, 0.24); bar(0, y0 + H * 0.66, W, 0.16, 0.2); bar(0, y0 - 0.26, W + 1.0, 0.16, 0.9);
    const wall = (x, y, w, h) => { const o = put(t, geo.box, M.plaster(), { at: [x, y, this.z - 0.1], cast: false }); o.scale.set(w, h, 0.2); }; wall(-W / 2 - 6, 5, 12, 14); wall(W / 2 + 6, 5, 12, 14); wall(0, y0 - 2.5, W, 5); wall(0, y0 + H + 3, W, 6);
  }
  write() { const f = this.f, d = this.data; for (let i = 0; i < f.length; i++) { d[i * 4] = f[i] * 255; d[i * 4 + 3] = 255; } this.tex.needsUpdate = true; }
  wipe(p) {
    const q = { x: ((p.x - SUPPER) / this.w + 0.5) * this.n[0], y: ((p.y - this.y0) / this.hh) * this.n[1] }, a = this.last || q, n = max(1, Math.ceil(hypot(q.x - a.x, q.y - a.y))); this.last = q;
    for (let i = 1; i <= n; i++) { const x = a.x + (q.x - a.x) * i / n, y = a.y + (q.y - a.y) * i / n; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const X_ = Math.round(x) + u, Y = Math.round(y) + v; if (X_ < 0 || Y < 0 || X_ >= this.n[0] || Y >= this.n[1]) continue; const k = Y * this.n[0] + X_; this.f[k] = min(this.f[k], clamp((hypot(X_ - x, Y - y) - 1.7) / 1.6, 0, 1)); } } this.dirty = true;
  }
  update(dt) { this.tm = (this.tm || 0) + dt; if (this.dirty || this.tm > 0.5) { if (this.tm > 0.5) { for (let i = 0; i < this.f.length; i++) this.f[i] = min(1, this.f[i] + this.tm * 0.012); this.tm = 0; } this.write(); this.dirty = false; } }
  heart(stage) { return Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 2 * PI, x = 16 * sin(a) ** 3, y = 13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a), q = stage.screen(SUPPER - 1.6 + x * 0.05, this.y0 + 2.0 + y * 0.05, this.z); return [q.x, q.y]; }); }
}
/* a plain block, for the window */
export function makeBox() {
  const f = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ix = []; const q = (() => { for (let i = 0; i < 6; i++) { const k = i * 4; ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } return grid(6, 4, ix); })();
  f.forEach((n, i) => { const u = [n[1], n[2], n[0]], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => { const k = i * 4 + j; for (let c = 0; c < 3; c++) { q.pos[k * 3 + c] = (n[c] + a * u[c] + b * v[c]) / 2; q.nor[k * 3 + c] = n[c]; } q.ao[k] = 1; }); }); return q.g;
}
export { material };
