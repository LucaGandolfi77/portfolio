/** What a room's task looks like: music boxes, winches, levers, valves, the gantry over the train and the water where the ice was. */
import * as T from '../../vendor/three.js';
import { G } from './shading.js';
import { HUE } from './fx.js';
import { GOAL, goalNext } from '../sim/goals.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
/** body, moving piece, where it turns (above the floor, toward the viewer) */
const LOOK = { carillon: ['carillon', 'dama', .60, 0], argani: ['argano', 'tamburo', .70, 0], leve: ['leva', 'asta', .22, 0], valvole: ['valvola', 'ruota', .95, .44] };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'], GOLD = [1.25, .82, .30];
const WATER = `varying vec3 w; uniform float uEdge, uTime; float h(float x) { return .22 * sin(x * 2.1) + .13 * sin(x * 5.3 + 1.7) + .07 * sin(x * 13.1 + .6); }
void main() { float d = w.z - uEdge - .28 - h(w.x); if (d < -.5) discard; float wave = sin(w.x * 5. + uTime * 1.6 + sin(w.z * 4.)) * sin(w.z * 6. - uTime * 1.2); vec3 c = vec3(.006, .016, .035) + vec3(.05, .10, .17) * smoothstep(.55, 1., wave);
  float fx = fract(w.x * .23 + .5 * floor(w.z * .55)) - .5, fz = fract(w.z * .55) - .5, floe = smoothstep(.30, .26, length(vec2(fx * 1.5, fz * 1.1) + .05 * sin(vec2(w.z, w.x) * 6. + uTime * .4))); c = mix(c, vec3(.34, .48, .62) * (.8 + .2 * sin(w.x * 9.)), floe * step(.6, d)); float rim = smoothstep(.22, .0, d); c = mix(c, vec3(.55, .74, .92), rim);
  float crack = step(.90, sin(w.x * 7. + 3. * sin(w.z * 3.) + w.z * 2.)); gl_FragColor = vec4(c, d > 0. ? .98 : crack * .6 * smoothstep(-.5, 0., d)); }`;
export class GoalView {
  constructor(view) { this.v = view; this.m = new Map(); this.marks = []; }
  mesh(name, extra = {}) { const { hero, lib, e } = this.v, g = lib.gear[name], u = hero.mat.uniforms, mat = hero.mat.clone(); mat.uniforms = { ...u, uAmb: { value: V(.46, .40, .38) }, uKeyC: { value: V(.85, .68, .50) }, uRimC: { value: V(.5, .36, .16) }, uTint: { value: V(1, 1, 1) }, uFlash: { value: 0 }, uMelt: { value: 0 }, uHeat: { value: .7 }, ...extra }; const m = new T.Mesh(g, mat); e.casters.add(m); return m; }
  numeral(n) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '700 84px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#000'; g.strokeText(ROMAN[n], 64, 68); g.fillStyle = '#fff'; g.fillText(ROMAN[n], 64, 68); const t = new T.CanvasTexture(c); const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { map: { value: t }, col: { value: V(...GOLD) } }, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D map; uniform vec3 col; void main() { vec4 t = texture2D(map, q); if (t.a < .02) discard; gl_FragColor = vec4(col * t.r, t.a); }' })); m.renderOrder = 4; return m; }
  build(q) {
    const [a, b, y, z] = LOOK[q.kind], root = new T.Group(), body = this.mesh(a), move = this.mesh(b, { uAmb: body.material.uniforms.uAmb, uFlash: body.material.uniforms.uFlash, uHeat: body.material.uniforms.uHeat }); move.position.set(0, y, z); root.add(body, move); root.position.set(q.x, 0, q.z); const o = { root, body, move, turn: 0, was: 0, pop: 0 };
    if (q.kind === 'leve') { o.num = this.numeral(q.n); o.num.position.set(0, 2.0, 0); root.add(o.num); } this.v.e.scene.add(root); return o;
  }
  frame(S, dt) {
    const g = S.goal, f = this.v.fx, seen = new Set(); this.marks = []; if (this.of !== S) { this.clear(); this.of = S; }
    if (g) {
      const next = goalNext(S), cam = this.v.e.cam;
      for (const q of g.things) {
        seen.add(q.id); let o = this.m.get(q.id); if (!o) this.m.set(q.id, o = this.build(q)); const u = o.body.material.uniforms; u.uFlash.value = q.full && q.hot > 0 ? .16 : 0; const live = !q.done; if (q.done && q.full) { o.gone = Math.min(1, (o.gone || 0) + dt / 1.1); for (const m of [o.body, o.move]) { m.material.uniforms.uMelt.value = o.gone; m.visible = o.gone < 1; } }
        if (g.kind === 'carillon') { o.move.rotation.y += dt * (live ? 2.6 : 0); o.move.position.y = .60 + (live ? .02 * Math.sin(S.t * 5) : -.14); o.move.rotation.z = live ? 0 : .5; u.uHeat.value = live ? .7 : 0; if (live && Math.random() < dt * 5) f.motes(q.x, 1.2, q.z, 1, GOLD, { r: .3, up: 1.2 }); }
        if (g.kind === 'argani') { const k = live ? 1 - q.hp / q.full : 1; o.turn += dt * (live ? 0 : 7); o.move.rotation.x = k * 1.2 + (live ? 0 : Math.min(o.turn, 14)); if (live && k > .5 && Math.random() < dt * 8) f.sparks(q.x, .9, q.z, 1, HUE.gun, 3); }
        if (g.kind === 'leve') { o.move.rotation.z = .75 - 1.5 * q.p; const c = q.done ? [.35, 1.1, .75] : q === next ? GOLD : [.42, .38, .36]; o.num.material.uniforms.col.value.set(...c); o.num.quaternion.copy(cam.quaternion); o.num.scale.setScalar(q === next ? 1.25 + .1 * Math.sin(S.t * 5) : .85); u.uHeat.value = q === next ? 1 : .2; }
        if (g.kind === 'valvole') { o.turn += (q.p * 7 - o.turn) * Math.min(1, dt * 4); o.move.rotation.z = o.turn; u.uHeat.value = live ? 1 : .1; if (live && Math.random() < dt * 9) f.puff(q.x, 1.75, q.z, 1, { s: .26, up: 2.2, a: .4 }); }
        if (live && !S.done && (g.kind === 'valvole' || (g.kind === 'leve' && q === next))) this.marks.push({ shape: 'circle', x: q.x, z: q.z, reach: GOAL[g.kind].reach, t: Math.max(.12, q.p), time: 1, a: 0, alpha: .62, col: g.kind === 'leve' ? GOLD : [.62, .30, 1.15] });
      }
      if (g.beam) { const z = S.zone; this.beam ||= (() => { const m = this.mesh('portale'); this.v.e.scene.add(m); return m; })(); this.beam.visible = true; this.beam.position.set((z.x0 + z.x1) / 2, 0, g.beam.z); const u = 1 - (S.p.z - g.beam.z) / (g.beam.v * 1.15); if (u > 0 && u <= 1) this.marks.push({ shape: 'line', x: z.x0, z: S.p.z, a: Math.PI / 2, reach: z.x1 - z.x0, wide: .55, t: Math.max(.11, u), time: 1 }); /* where and when it will pass over you */ } else if (this.beam) this.beam.visible = false;
    }
    for (const [id, o] of this.m) if (!seen.has(id)) { this.drop(o); this.m.delete(id); }
    if (S.ice) { const z = S.place.zones[S.ice.zi]; if (!this.sea) { const w = z.x1 - z.x0, d = z.z1 - z.z0 + 1; const geo = new T.PlaneGeometry(w, d); geo.rotateX(-Math.PI / 2); this.sea = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uEdge: { value: z.z1 + 2 }, uTime: G.uTime }, vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: WATER })); this.sea.position.set((z.x0 + z.x1) / 2, .024, (z.z0 + z.z1 + 1) / 2); this.sea.renderOrder = 1; this.v.e.scene.add(this.sea); } const u = this.sea.material.uniforms.uEdge, to = S.ice.z < z.z1 ? S.ice.z : z.z1 + 2; u.value += (to - u.value) * Math.min(1, dt * 9); this.sea.visible = S.zi === S.ice.zi; }
  }
  drop(o) { for (const m of [o.body, o.move]) { this.v.e.casters.delete(m); m.material.dispose(); } if (o.num) { o.num.material.uniforms.map.value.dispose(); o.num.material.dispose(); o.num.geometry.dispose(); } o.root.removeFromParent(); }
  clear() { for (const o of this.m.values()) this.drop(o); this.m.clear(); this.marks = []; if (this.beam) { this.v.e.casters.delete(this.beam); this.beam.removeFromParent(); this.beam.material.dispose(); this.beam = null; } if (this.sea) { this.sea.removeFromParent(); this.sea.geometry.dispose(); this.sea.material.dispose(); this.sea = null; } this.of = null; }
  on(e, S) {
    const f = this.v.fx;
    if (e.type === 'goalpart') { const broken = e.kind === 'carillon' || e.kind === 'argani', c = e.kind === 'valvole' ? HUE.sguardo : GOLD; f.ring(e.x, e.z, 3, c, .6, { w: 1.1 }); f.flash(e.x, 1.2, e.z, c, 2.6, 8, .5); f.motes(e.x, .4, e.z, 20, c, { r: .8, up: 2 }); if (broken) { f.debris(e.x, .9, e.z, 12); f.sparks(e.x, 1, e.z, 24, HUE.gun, 8); f.puff(e.x, .6, e.z, 8, { s: .5, a: .45, v: 2 }); } else f.puff(e.x, 1.6, e.z, 6, { s: .4, up: 2 }); this.v.push(.3); }
    if (e.type === 'goalturn') { f.sparks(e.x, 1, e.z, 8, GOLD, 4); f.ring(e.x, e.z, 1.6, HUE.sguardo, .4); }
    if (e.type === 'goalwrong') { f.puff(e.x, .6, e.z, 8, { s: .4, up: 1.8 }); f.sparks(e.x, .8, e.z, 8, [1, .35, .2], 5); }
    if (e.type === 'floe') { const n = f.amount(26); for (let i = 0; i < n; i++) { const x = e.x0 + (e.x1 - e.x0) * (i + Math.random()) / n; f.motes(x, .1, e.z + 1, 1, [.6, .85, 1.1], { r: .8, up: 3, v: 1.5 }); if (i % 2) f.puff(x, .1, e.z + 1, 1, { c: [.65, .8, .95], s: .5, a: .4, up: 1.6, v: 1.6 }); } this.v.push(.45); }
    if (e.type === 'under') { f.puff(e.x, 1.4, e.z, 5, { s: .3, v: 2, a: .35 }); f.sparks(e.x, 1.5, e.z, 6, GOLD, 5); }
    if (e.type === 'goaldone') { if (e.kind === 'portali') this.v.world.dim = 2.6; f.motes(S.p.x, .3, S.p.z, 30, GOLD, { r: 2.5, up: 2.2 }); }
  }
}
