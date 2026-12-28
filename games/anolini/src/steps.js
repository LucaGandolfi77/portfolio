/* Each step is one gesture. A step answers to down/move/up in table units, knows how to show itself (demo) and how to be driven by keys. */
import { Group, Vector4, geo, light, plane, put } from './engine.js';
import { Dough, Flour } from './dough.js';
import { M, cloth } from './kitchen.js';
import * as snd from './audio.js';
import * as L from './logic.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, exp } = Math;
const clamp = (x, a, b) => max(a, min(b, x)), ease = (t) => t * t * (3 - 2 * t);
export const TOP = 0.25;                      /* height of the board */
export const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not there */ } };

/* the table of the first four steps */
export class Bench {
  constructor(stage, game) {
    this.stage = stage; this.game = game; const g = this.g = new Group(); stage.scene.add(g);
    this.floor = put(g, plane(120, 60), M.table(), { cast: false });
    this.cloth = put(g, geo.cloth, cloth(game.s.cloth), { at: [1.25, 0, 2.35], ry: 0.36 });
    this.board = put(g, geo.board, M.board(), { at: [0, 0.01, 0] });
    this.pin = put(g, geo.pin, M.pin(), { at: [0.2, 0.19, -2.35], ry: 0.1 });
    this.bowl = put(g, geo.bowl, M.bowl(), { at: [-1.35, 0, -3.7] });
    this.eggs = [[-1.55, -3.62, 0.4], [-1.12, -3.8, 2.1], [-1.27, -3.38, 3.7]].map(([x, z, r]) => put(g, geo.egg, M.egg(), { at: [x, 0.21, z], ry: r }));
    this.bay = put(g, geo.bay, M.bay(), { at: [1.55, 0, -3.55], ry: -0.5, k: 1.2 });
    this.shells = [put(g, geo.shell, M.shell(), { at: [1.86, TOP, -1.2], ry: 0.5 }), put(g, geo.shell, M.shell(), { at: [1.72, TOP, -0.72], ry: 2.4 })];
    this.shells[1].rotation.z = 0.5; this.shells[1].position.y += 0.05;
    this.flour = new Flour(); this.fm = put(g, this.flour.m.g, M.flour(), { at: [0, TOP - 0.005, 0] });
    this.yolks = [[-0.23, 0.1], [0.26, 0.14], [0.02, -0.25]].map(([x, z]) => put(g, geo.yolk, M.yolk(), { at: [x, TOP + 0.17, z] })); this.yolks.forEach((y) => { y.home = y.position.clone(); });
    this.dough = new Dough(); this.dm = put(g, this.dough.m.g, M.dough(), { at: [0, TOP, 0] });
    light.uOcc.value[0].set(0, 0.3, 0, 0); stage.depthMat.uniforms.uHole = this.dm.material.uniforms.uHole;
  }
  /* puts everything where a saved evening left it */
  pose(s) {
    const d = this.dough, k = L.STEPS[s.step]; this.flour.reset(); d.reset(); this.mode = null;
    this.yolks.forEach((y) => { y.position.copy(y.home); y.scale.setScalar(1); y.broken = 0; y.visible = true; });
    if (k === 'knead' && s.work < 0.5) { this.fm.visible = true; this.dm.visible = false; if (s.work > 0.04) for (let i = 0, n = s.work * 260; i < n; i++) this.stir(0.55 * cos(i * 0.16) * (0.5 + i % 40 / 40), 0.55 * sin(i * 0.16) * (0.5 + i % 40 / 40), -0.09 * sin(i * 0.16), 0.09 * cos(i * 0.16)); }
    else { this.fm.visible = false; this.dm.visible = true; this.yolks.forEach((y) => { y.visible = false; }); d.rough = k === 'knead' ? 2 - 2 * s.work : 0; }
    if (k === 'roll' && s.work > 0) for (let i = 0; i < 400 && this.rolled() < s.work; i++) d.roll(0.8 * sin(i), 0.8 * cos(i), i % 5 ? PI / 2 : 0.2, 0.2, 0.05);
    d.dent.fill(0); d.dv.fill(0); d.awake = 0.1; d.update(0.016);
    this.shells.forEach((q) => { q.visible = k === 'knead'; }); this.dm.material.uniforms.uKnead.value = 1 - d.rough;
  }
  /* away from the board only the table top stays */
  props(on) { for (const o of [this.board, this.cloth, this.pin, this.bowl, this.bay, ...this.eggs]) o.visible = on; if (!on) { this.fm.visible = this.dm.visible = false; } }
  stir(x, z, vx, vz) {
    this.flour.stir(x, z, vx, vz);
    for (const y of this.yolks) {
      const r = hypot(y.position.x - x, y.position.z - z); if (r > 0.5) continue; const g = 1 - r / 0.5;
      y.position.x += vx * g * 0.8; y.position.z += vz * g * 0.8; y.broken = min(1, (y.broken || 0) + hypot(vx, vz) * g * 0.8);
      const b = y.broken; y.scale.set(1 + b * 0.7, max(0.02, 1 - b * 1.05), 1 + b * 0.7); y.visible = b < 0.97; if (y.visible === false) { const k = this.flour.at(y.position.x, y.position.z); this.flour.e[k] = 1; }
    }
  }
  rolled() { return clamp((this.dough.area - 2.3) / (8.6 - 2.3), 0, 1); }
  dustOn(v) { M.board().uniforms.uDust.value = v; }
}

export class Step { constructor(b, game) { this.b = b; this.game = game; this.s = game.s; this.held = false; } enter() {} down() {} move() {} up() {} update() { return false; } height() { return TOP + 0.2; } demo() { return []; } note(k) { this.acc = (this.acc || 0) + k; if (this.acc > 0.09) { this.acc = 0; snd.step(); } } }

export class Knead extends Step {
  enter() { this.b.stage.look({ x: 0, y: 0.1, z: 0.05, w: 5.0, d: 5.6, el: 62 }); this.turn = 0; this.gather = this.s.work >= 0.5 ? 1 : 0; }
  get text() { return this.s.work < 0.5 ? 'stir' : 'knead'; }
  height() { return this.gather >= 1 ? TOP + this.b.dough.H * 0.75 : TOP + 0.25; }
  down(p) { this.held = true; this.last = p; if (this.gather >= 1 && this.b.dough.inside(p.x, p.z, 0.15)) { this.b.dough.push(p.x, p.z, 0, 0, 0.8); snd.soft(); } }
  move(p) {
    const vx = p.x - this.last.x, vz = p.z - this.last.z, m = hypot(vx, vz); if (m < 0.003) return; this.last = p;
    if (this.gather === 0) {
      if (hypot(p.x, p.z) > 1.75) return; const n = Math.ceil(m / 0.12); for (let i = 0; i < n; i++) this.b.stir(p.x - vx * (1 - (i + 1) / n), p.z - vz * (1 - (i + 1) / n), vx / n, vz / n);
      snd.rub(900, m * 2.2); this.note(m / 26); L.work(this.s, min(m, 0.4) / 26); if (this.s.work >= 0.5) { this.s.work = 0.5; this.gather = 0.001; snd.hush(); this.game.say(); buzz(12); }
    } else if (this.gather >= 1) {
      if (!this.b.dough.inside(p.x, p.z, 0.3)) return; this.b.dough.push(p.x, p.z, vx, vz); snd.rub(260, m * 2.6); this.note(m / 18); this.turn += m * 0.12;
      if (L.work(this.s, min(m, 0.4) / 18)) { this.up(); this.game.done(); }
    }
  }
  up() { this.held = false; snd.hush(); }
  update(dt) {
    const b = this.b; let live = b.flour.settle(dt); b.dough.held = this.held;
    if (this.gather > 0 && this.gather < 1) {
      const g = this.gather = min(1, this.gather + dt / (this.game.still ? 0.25 : 1.1)), e = ease(g), d = b.dough; live = true; b.flour.gather = e; b.flour.dirty = true; b.fm.scale.y = 1 - e * e * 0.9; b.yolks.forEach((y) => { y.visible = false; });
      if (!b.dm.visible) { b.dm.visible = true; d.rough = 1; } b.dm.scale.set(0.45 + 0.55 * e, max(0.02, e), 0.45 + 0.55 * e); d.awake = 0.5; if (g >= 1) { b.fm.visible = false; b.fm.scale.y = 1; snd.soft(); }
    }
    if (this.gather >= 1) {
      const d = b.dough, goal = clamp(2 - 2 * this.s.work, 0, 1); d.rough += (goal - d.rough) * (1 - exp(-dt * 4)); b.dm.material.uniforms.uKnead.value = 1 - d.rough;
      if (this.turn > 0.001 && !this.held) { const t = this.turn * (1 - exp(-dt * 4)); this.turn -= t; d.spin += t; d.awake = max(d.awake, 0.2); }
    }
    return b.dough.update(dt) || live;
  }
  demo() {
    if (this.s.work < 0.5) { const p = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 4 * PI - 1, r = 0.45 + 0.35 * sin(i / 60 * PI); p.push([r * cos(a), r * sin(a)]); } return [{ pts: p, ms: 2200 }]; }
    return [-0.5, 0.5, 0].map((x) => ({ pts: [[x * 0.6, 0.45], [x * 0.3, 0.1], [x * 0.1, -0.35], [0, -0.55]], ms: 520 }));
  }
}

export class Roll extends Step {
  get text() { return 'roll'; }
  enter() { this.b.stage.look({ x: 0, y: 0.05, z: 0, w: 5.0, d: 5.4, el: 60 }); this.a = PI / 2; this.on = 0; this.rolling = 0; this.home = { x: 0.2, y: 0.19, z: -2.35, r: 0.1 }; this.p = { x: 0, z: -0.9 }; this.b.dough.rough = 0; }
  height() { return TOP + 0.15; }
  down(p) { this.held = true; this.last = p; this.p = { ...p }; }
  move(p) {
    const vx = p.x - this.last.x, vz = p.z - this.last.z, m = hypot(vx, vz); if (m < 0.004) return; this.last = p; const d = this.b.dough;
    let da = atan2(vz, vx) - this.a; da -= PI * Math.round(da / PI); this.a += da * min(0.5, m * 2.2); this.p = { x: clamp(p.x, -2, 2), z: clamp(p.z, -1.7, 1.7) };
    const along = vx * cos(this.a) + vz * sin(this.a); this.rolling += along / 0.17;
    if (d.inside(this.p.x, this.p.z, 0.25)) { const n = Math.ceil(m / 0.1); for (let i = 0; i < n; i++) d.roll(p.x - vx * (1 - (i + 1) / n), p.z - vz * (1 - (i + 1) / n), this.a, along / n, 0.046); snd.rub(170, m * 3); this.note(m / 22); }
    this.s.work = max(this.s.work, this.b.rolled()); if (this.s.work >= 0.995) { this.s.work = 1; this.up(); this.game.done(); }
  }
  up() { this.held = false; snd.hush(); }
  update(dt) {
    const b = this.b, pin = b.pin, t = this.held ? 1 : 0, k = this.game.still ? 1 : 1 - exp(-dt * 11), d = b.dough; const was = this.on; this.on += (t - this.on) * k;
    d.held = false; const over = d.inside(this.p.x, this.p.z, 0.1) ? d.H * 0.62 : 0, h = this.home, goal = this.held ? { x: this.p.x * 0.35, y: TOP + over + 0.18, z: this.p.z, r: PI / 2 - this.a } : h;
    const gx = this.held ? this.p.x * (0.25 + 0.75 * cos(this.a) ** 2) : h.x, gz = this.held ? this.p.z : h.z; const kk = this.held ? 1 - exp(-dt * 22) : k * 0.6;
    pin.position.x += (gx - pin.position.x) * kk; pin.position.z += (gz - pin.position.z) * kk; pin.position.y += (goal.y + (this.held ? 0 : 0.5 * abs(pin.position.z - h.z) / 2.4 * this.on) - pin.position.y) * kk;
    pin.rotation.order = 'YXZ'; let dr = goal.r - pin.rotation.y; dr -= PI * Math.round(dr / PI); pin.rotation.y += dr * kk; pin.rotation.x = this.rolling;
    return d.update(dt) || this.held || abs(this.on - was) > 1e-4 || abs(pin.position.z - gz) > 0.003;
  }
  demo() { return [{ pts: [[0, -0.9], [0, 1.1], [0, -1.1], [0, 1.1]], ms: 1700 }, { pts: [[-1.1, 0.1], [1.2, 0], [-1.2, 0]], ms: 1200 }]; }
}
export { Vector4 };
