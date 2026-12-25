/** Steam, sparks, halos, beams, marks on the ground. Three draw calls; premultiplied colours, so alpha 0 adds light and alpha 1 covers. */
import { ShaderMaterial, Mesh, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, Sphere, Vector3, DynamicDrawUsage, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, DoubleSide } from '../../vendor/three.js';
import { G, COMMON, LIGHT } from './shading.js';
import { clamp, lerp } from '../core/math.js';
import { ESSENCES } from '../data/tools.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), hex = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map((c) => c * c);
const blend = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide };
export const VOICE_COL = [[1.0, 0.36, 0.07], [1.0, 0.86, 0.55], [0.16, 0.56, 1.0]];

class Quads {
  constructor(max, attrs, vert, frag, scene) {
    const g = this.g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.max = max; this.n = 0; this.a = {};
    for (const k of attrs) { const b = new InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(DynamicDrawUsage); g.setAttribute(k, b); this.a[k] = b; } g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: G, vertexShader: vert, fragmentShader: frag, ...blend })); this.mesh.frustumCulled = false; scene.add(this.mesh); this.keys = attrs;
  }
  begin() { this.n = 0; }
  put(...rows) { if (this.n >= this.max) return; const o = this.n * 4; for (let i = 0; i < rows.length; i++) { const d = this.a[this.keys[i]].array, r = rows[i]; d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = r[3]; } this.n++; }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const k of this.keys) { const b = this.a[k]; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
}

const PUFF_V = `${COMMON}${LIGHT} attribute vec4 iP, iC, iV; varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vF;
void main(){ vec3 c = iP.xyz, f = normalize(uCam - c), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r); vec2 q = position.xy; vK = vec2(iV.w, iC.a);
  vec3 p; if (iV.w > 1.0) { vec3 d = normalize(iV.xyz), s = normalize(cross(d, f)); p = c + d * q.y * iP.w * iV.w + s * q.x * iP.w; } else { float a = iV.x, cs = cos(a), sn = sin(a); vec2 k = mat2(cs, sn, -sn, cs) * q; p = c + (r * k.x + u * k.y) * iP.w; }
  vec3 col = iC.rgb; if (iC.a > 0.001) { vec4 l = lampAt(c.xz); float dy = c.y - l.a * 32.0; col *= uSkyCol * 2.2 + uSunCol * 0.42 + l.rgb * l.rgb * (dy > 0.0 ? exp(-dy * dy * 0.3) : 1.0) * 1.3 + vec3(0.03) + flashLight(c, f) * 0.5; }
  vC = vec4(col, iC.a); vU = q; float d = distance(uCam, c); vF = smoothstep(0.4, 1.8, d) * exp(-d * uFog.x * 0.5); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const PUFF_F = `${COMMON} varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vF;
void main(){ float r = length(vU), a; if (vK.x > 1.0) a = smoothstep(1.0, 0.0, abs(vU.x)) * smoothstep(1.0, 0.2, abs(vU.y)); else if (vK.y > 0.001) { float n = texture2D(uDetail, vU * 0.22 + vC.a).r; a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9); } else if (vK.x < -0.5) a = smoothstep(0.12, 0.0, abs(r - 0.86)); else { a = max(0.0, 1.0 - r); a = a * a * (0.35 + 0.65 * a) + smoothstep(0.16, 0.0, r) * 0.6; }
  a *= vF; if (a < 0.003) discard; vec3 c = vC.rgb * uExposure; c = c / (1.0 + c * 0.6); gl_FragColor = vec4(pow(c, vec3(0.6)) * a * (vC.a > 0.001 ? vC.a : 1.0), a * vC.a); }`;
const BEAM_V = `${COMMON} attribute vec4 iA, iB, iC; varying vec4 vC; varying vec2 vU; varying float vF;
void main(){ vec3 a = iA.xyz, b = iB.xyz, d = b - a, m = mix(a, b, position.y * 0.5 + 0.5), v = uCam - m, s = normalize(cross(d, v)); float w = max(iA.w, length(v) * 0.0011); vec3 p = m + s * position.x * w; vC = iC; vC.a = iB.w; vU = position.xy; float l = length(v); vF = exp(-l * uFog.x) * min(1.0, iA.w / (length(v) * 0.0011) + 0.35); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const BEAM_F = `varying vec4 vC; varying vec2 vU; varying float vF; void main(){ float e = vC.a > 0.5 ? 1.0 : smoothstep(1.0, 0.0, abs(vU.x)); float t = vC.w; gl_FragColor = vec4(vC.rgb * e * vF, vC.a * vF); }`;
/** Marks: iP centre and radius, iC colour and strength, iV kind (0 ring filling up, 1 cone, 2 lane, 3 puddle), progress, yaw, half angle or half width. */
const MARK_V = `${COMMON} attribute vec4 iP, iC, iV; varying vec2 vU; varying vec4 vC, vV; void main(){ float s = sin(iV.z), c = cos(iV.z); vec2 q = position.xy * iP.w; vec3 p = iP.xyz + vec3(q.x * c + q.y * s, 0.05, -q.x * s + q.y * c); vU = position.xy; vC = iC; vV = iV; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.0006 * gl_Position.w; }`;
const MARK_F = `${COMMON}${LIGHT} varying vec2 vU; varying vec4 vC, vV; void main(){ float r = length(vU), a = 0.0, alpha = 0.0; float ang = abs(atan(vU.x, vU.y));
  if (vV.x < 0.5) { a = smoothstep(0.05, 0.0, abs(r - 0.95)) + smoothstep(vV.y, vV.y - 0.12, r) * 0.16 * step(r, 0.95); }
  else if (vV.x < 1.5) { float in_ = step(ang, vV.w) * step(r, 0.98); a = in_ * (0.03 + 0.13 * smoothstep(vV.y, vV.y - 0.12, r) * (0.4 + 0.6 * r)) + 0.55 * in_ * (smoothstep(0.035, 0.0, abs(ang - vV.w) * r) + smoothstep(0.03, 0.0, abs(r - 0.96))); }
  else if (vV.x < 2.5) { float in_ = step(abs(vU.x), vV.w) * step(0.0, vU.y); float y = fract(vU.y * 5.0 - uTime * 2.0 - abs(vU.x) / vV.w * 0.3); a = in_ * (0.05 + 0.16 * smoothstep(0.5, 0.6, y) * smoothstep(1.0, 0.7, vU.y)) + in_ * smoothstep(0.012, 0.0, abs(abs(vU.x) - vV.w)); }
  else { float n = texture(uDetail, vU * 0.3 + vV.z).r; a = smoothstep(1.0, 0.6, r + (n - 0.5) * 0.8); alpha = a * vC.a; gl_FragColor = vec4(vC.rgb * alpha, alpha); return; }
  gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a * 0.25); }`;

export class Fx {
  constructor(engine, opt) { this.engine = engine; this.opt = opt; const s = engine.fx; this.marks = new Quads(48, ['iP', 'iC', 'iV'], MARK_V, MARK_F, s); this.beams = new Quads(420, ['iA', 'iB', 'iC'], BEAM_V, BEAM_F, s); this.puffs = new Quads(700, ['iP', 'iC', 'iV'], PUFF_V, PUFF_F, s); this.puffs.mesh.renderOrder = 3; this.beams.mesh.renderOrder = 2; this.marks.mesh.renderOrder = 1; this.P = []; this.M = []; this.trails = []; this.shake = 0; this.flash = 0; this.t = 0; this.rainK = 0; }
  get k() { return this.engine.q.fx; }
  /** One particle. o: v velocity, g gravity, drag, s0/s1 size, a alpha (0 = light), c colour, d life, st stretch along the motion. */
  p(x, y, z, o) { if (this.P.length > 560 * this.k + 120) this.P.shift(); this.P.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.2, s1: 0.5, a: 0, c: [1, 1, 1], d: 1, t: 0, st: 0, r: rnd(6.28), w: rnd(-0.6, 0.6), ...o }); }
  steam(x, y, z, n = 6, r = 0.4, o = {}) { n = Math.ceil(n * this.k); for (let i = 0; i < n; i++) this.p(x + rnd(-r, r), y + rnd(-r, r) * 0.4, z + rnd(-r, r), { vx: rnd(-0.6, 0.6), vy: rnd(0.5, 1.7), vz: rnd(-0.6, 0.6), drag: 0.8, s0: 0.25, s1: rnd(0.9, 1.7), a: 0.34, c: [0.86, 0.9, 0.94], d: rnd(1.1, 2.4), ...o }); }
  sparks(x, y, z, n = 10, o = {}) { n = Math.ceil(n * this.k); const sp = o.sp ?? 6; for (let i = 0; i < n; i++) { const a = rnd(6.28), e = rnd(-0.3, 1.2); this.p(x, y, z, { vx: Math.cos(a) * sp * rnd(0.3, 1), vy: e * sp * 0.7, vz: Math.sin(a) * sp * rnd(0.3, 1), g: 11, drag: 0.6, s0: 0.022, s1: 0.012, c: o.c || [3, 1.5, 0.5], d: rnd(0.25, 0.7), st: 5, ...o.o }); } }
  glow(x, y, z, s, c, d = 0.2, o = {}) { if (s > 2) { const k = 0.5 * 2 / s; c = c.map((v) => v * k); s *= 0.7; } this.p(x, y, z, { s0: s, s1: s * 1.35, c, d, w: 0, ...o }); }
  ring(x, y, z, s, c, d = 0.5) { if (s > 2.5) { const k = Math.min(0.5, 1.3 / s); c = c.map((v) => v * k); } this.p(x, y, z, { s0: s * 0.15, s1: s, c, d, st: -1, w: 0 }); }
  light(x, y, z, c, k) { G.uFlash.value.set(x, y, z, Math.max(k, G.uFlash.value.w)); G.uFlashCol.value.set(...c); }
  kick(k) { this.shake = Math.min(1, this.shake + k); }

  event(e, sim) {
    const { x, y, z } = e, V = VOICE_COL;
    switch (e.t) {
      case 'shoot': { const c = e.note >= 0 && e.tool === 'cannetta' ? V[e.note] : [1.4, 1.2, 0.9]; this.glow(x, y, z, 0.5, c.map((v) => v * 1.6), 0.1); this.steam(x, y, z, 4, 0.08, { s0: 0.08, s1: 0.5, d: 0.6, a: 0.3 }); this.light(x, y, z, c, 1.1); break; }
      case 'hit': if (e.part && e.tuned) { const c = V[e.voice]; this.glow(x, y, z, 1.1, c.map((v) => v * 2.2), 0.22); this.ring(x, y, z, 1.7, c.map((v) => v * 1.5), 0.4); this.ring(x, y, z, 1.0, c.map((v) => v * 1.2), 0.3); this.sparks(x, y, z, 14, { c: c.map((v) => v * 3), sp: 7 }); this.light(x, y, z, c, 2); this.kick(0.16); } else { this.sparks(x, y, z, 6); this.glow(x, y, z, 0.3, [2, 1.3, 0.7], 0.08); if (!e.part) this.steam(x, y, z, 2, 0.1); } break;
      case 'break': this.glow(x, y, z, 1.6, [3, 2.2, 1.3], 0.18); this.sparks(x, y, z, 26, { sp: 9 }); this.steam(x, y, z, 14, 0.3, { vy: 1.6, s1: 2 }); this.light(x, y, z, [1, 0.7, 0.4], 4); this.kick(0.4); break;
      case 'vent': this.steam(x, y, z, 26, 0.6, { s1: 2.6, d: 2.2 }); for (let i = 0; i < 14 * this.k; i++) { const a = rnd(6.28); this.p(x, y - 0.4, z, { vx: Math.cos(a) * 6, vz: Math.sin(a) * 6, vy: 0.4, drag: 2.4, s0: 0.3, s1: 1.8, a: 0.4, c: [0.9, 0.92, 0.95], d: 1.1 }); } break;
      case 'cloud': if (e.r > 1.5) this.steam(x, y + 0.6, z, 5 + e.r * 2, e.r * 0.6, { s1: 2.4, d: Math.min(3.5, e.dur), vy: 0.3 }); break;
      case 'explode': this.glow(x, y, z, 5, [5, 3, 1.6], 0.28); this.ring(x, y, z, e.r * 1.4, [2, 1.2, 0.6], 0.5); this.sparks(x, y, z, 46, { sp: 14 }); this.steam(x, y, z, 34, 1.4, { s1: 4, d: 3.2, vy: 2 }); for (let i = 0; i < 10; i++) this.p(x + rnd(-1, 1), y, z + rnd(-1, 1), { vy: rnd(1, 3), vx: rnd(-2, 2), vz: rnd(-2, 2), drag: 1, s0: 0.6, s1: 2.6, a: 0.6, c: [0.10, 0.09, 0.09], d: rnd(1.6, 3) }); this.light(x, y, z, [1, 0.6, 0.3], 14); this.kick(0.9); this.M.push({ x, y: y - 1, z, r: 2.6, c: [0.02, 0.018, 0.016], a: 0.75, k: 3, t: 0, d: 22, yaw: rnd(6) }); break;
      case 'boom': this.glow(x, y, z, 2.6, [3.4, 2, 1.2], 0.2); this.sparks(x, y, z, 18, { sp: 8 }); this.steam(x, y, z, 12, 0.6, { s1: 2.2 }); this.light(x, y, z, [1, 0.7, 0.4], 6); this.kick(0.35); break;
      case 'stall': this.steam(x, y + 0.6, z, 18, 0.8, { s1: 2.2, d: 2.6 }); this.kick(0.25); this.dust(x, y, z, 10); break;
      case 'whistle': this.steam(x, y + 0.6, z, 12, 0.3, { vy: 4, s1: 1.6 }); break;
      case 'dismantled': this.sparks(x, y + 0.6, z, 12, { sp: 4 }); this.steam(x, y + 0.5, z, 10, 0.6); break;
      case 'chip': this.sparks(x, y, z, 5, { c: e.kind === 'wood' ? [0.6, 0.4, 0.2] : [2, 1.4, 0.8], sp: 4 }); this.dust(x, y, z, 2, 0.4); break;
      case 'lamp': if (e.smash) { this.glow(x, y, z, 1.6, [3, 2, 1], 0.16); this.sparks(x, y, z, 14, { c: [1.6, 1.5, 1.3], sp: 4 }); } break;
      case 'hydrant': this.kick(0.15); this.splash(x, y + 0.6, z, 22); break;
      case 'splash': this.splash(x, y, z, 26); break;
      case 'land': if (e.drop > 1.2) this.dust(x, y, z, 6); break;
      case 'dodge': this.dust(x, sim.player.y, z, 4); break;
      case 'step': if (e.run) this.dust(x, y, z, 1, 0.35); break;
      case 'crash': this.sparks(x, y, z, 24, { sp: 9 }); this.dust(x, y - 0.6, z, 12); this.kick(0.5); break;
      case 'frozen': this.glow(x, y, z, 1.8, [0.7, 1.2, 1.8], 0.35); for (let i = 0; i < 14; i++) this.p(x + rnd(-1, 1), y + rnd(-0.6, 1), z + rnd(-1, 1), { vy: rnd(-0.2, 0.6), s0: 0.05, s1: 0.02, c: [1, 1.8, 2.6], d: rnd(0.5, 1.2) }); break;
      case 'ignite': this.glow(x, y, z, 2.4, [4, 1.8, 0.6], 0.3); this.light(x, y, z, [1, 0.5, 0.2], 5); break;
      case 'zap': this.glow(x, y, z, 1.4, [1.6, 1.4, 3], 0.14); this.light(x, y, z, [0.7, 0.6, 1], 3); if (e.x2 !== undefined) this.trails.push({ a: [x, y, z], b: [e.x2, y, e.z2], w: 0.05, c: [1.2, 1, 2.4], t: 0, d: 0.2, al: 0 }); break;
      case 'shock': this.glow(x, y, z, 2.4, [1.8, 1.5, 3.4], 0.25); this.light(x, y, z, [0.7, 0.6, 1], 5); this.sparks(x, y, z, 20, { c: [1.6, 1.4, 3.4], sp: 7 }); break;
      case 'tuned': this.ring(x, y + 1, z, 5, [2, 1.7, 1], 0.9); this.ring(x, y + 1, z, 3, [1, 1.3, 2], 0.7); this.glow(x, y + 1, z, 3, [1.6, 1.3, 0.8], 0.6); break;
      case 'listen': this.M.push({ x, y: y - 1.25, z, r: e.r, c: [0.5, 0.6, 0.7], a: 0.5, k: 0, t: 0, d: 0.9, grow: true, yaw: 0 }); break;
      case 'sour': this.glow(x, y, z, 0.6, [0.7, 0.7, 0.7], 0.12); break;
      case 'golden': this.ring(x, y, z, 2.4, [2.4, 1.8, 0.8], 0.5); break;
      case 'hurt': this.kick(clamp(e.dmg / 40, 0.15, 0.6)); this.sparks(x, y, z, 8, { sp: 4 }); break;
      case 'mark': this.M.push({ x, y, z, r: e.r, c: [1.5, 0.35, 0.12], a: 0.8, k: 0, t: 0, d: e.dur, yaw: 0 }); break;
      case 'enemyShot': this.glow(x, y, z, 0.9, [2.4, 1.4, 0.7], 0.12); this.steam(x, y, z, 3, 0.1); break;
      case 'strike': if (e.elem === 'fire') this.jet = { ...e, t: 0 }; else if (e.shape === 'cone') this.jet = { ...e, t: 0, wet: 1 }; else if (e.shape === 'circle' || e.shape === 'spot') { this.dust(e.ax, e.y, e.az, 12); this.ring(e.ax, e.y + 0.2, e.az, 2.6, [1, 0.8, 0.6], 0.3); this.kick(0.3); } break;
      case 'open': this.glow(x, y, z, 1.8, [3, 1.8, 0.8], 0.4); this.ring(x, y, z, 3, [2, 1.4, 0.7], 0.6); this.steam(x, y, z, 12, 0.4); break;
      case 'bossPhase': this.glow(x, y, z, 5, [3, 2.4, 1.6], 0.35); this.ring(x, y, z, 9, [2, 1.6, 1], 0.9); this.steam(x, y, z, 30, 2, { s1: 3.5, d: 3 }); this.kick(0.9); this.light(x, y, z, [1, 0.8, 0.5], 9); break;
      case 'bossDown': for (let i = 0; i < 4; i++) this.ring(x, y, z, 6 + i * 4, [1.6, 1.4, 1], 0.8 + i * 0.4); this.steam(x, y, z, 40, 2.4, { s1: 4, d: 4 }); this.kick(1); break;
      case 'heartVoice': { const c = V[e.v]; this.ring(x, y, z, 3.4, c.map((v) => v * 1.6), 0.6); this.glow(x, y, z, 1.6, c.map((v) => v * 1.5), 0.4); break; }
      case 'pickup': case 'grabbed': this.glow(x, y, z, 0.4, [2, 1.6, 0.8], 0.2); break;
    }
  }
  dust(x, y, z, n, s = 1) { n = Math.ceil(n * this.k); for (let i = 0; i < n; i++) { const a = rnd(6.28); this.p(x, y + 0.08, z, { vx: Math.cos(a) * 1.8 * s, vz: Math.sin(a) * 1.8 * s, vy: rnd(0.2, 0.7), drag: 2.5, s0: 0.12, s1: 0.75 * s, a: 0.2, c: [0.62, 0.57, 0.5], d: rnd(0.5, 1) }); } }
  splash(x, y, z, n) { n = Math.ceil(n * this.k); for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(1, 3); this.p(x, y, z, { vx: Math.cos(a) * v, vy: rnd(2, 5.5), vz: Math.sin(a) * v, g: 11, s0: 0.05, s1: 0.03, st: 2.5, a: 0.5, c: [0.8, 0.95, 1], d: rnd(0.4, 0.9) }); } this.steam(x, y, z, 4, 0.4); }

  update(sim, dt, cam, actors) {
    const real = dt; dt *= sim.timeScale; this.t += dt; const { puffs, beams, marks } = this, q = this.k; puffs.begin(); beams.begin(); marks.begin(); G.uFlash.value.w *= Math.exp(-real * 13) * (this.opt.calmFlash ? 0.6 : 1); if (G.uFlash.value.w < 0.02) G.uFlash.value.w = 0; this.shake = Math.max(0, this.shake - real * 2.6);
    this.emitters(sim, dt, cam);
    // halos of the lamps, in the fog
    if (sim.night > 0.05) { const f = 0.30 + sim.fog * 1.4 + sim.rain * 0.3; for (const l of sim.lamps) { if (!l.lit || l.broken) continue; const d = Math.hypot(l.x - cam.x, l.z - cam.z); if (d > 100) continue; const y = l.wall ? l.y + l.h - 0.4 : l.y + (l.h / 4.3) * 3.95, k = f * sim.night * clamp((100 - d) / 40) * (0.94 + 0.06 * Math.sin(this.t * 9 + l.i * 3)); puffs.put([l.x, y, l.z, 1.5 + sim.fog * 1.6], [0.9 * k, 0.50 * k, 0.19 * k, 0], [0, 0, 0, 0]); } }
    // particles
    let w = 0; for (let i = 0; i < this.P.length; i++) { const p = this.P[i]; p.t += dt; if (p.t >= p.d) continue; const k = p.t / p.d; p.vy -= p.g * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k)), f = p.a ? Math.min(1, k * 7) * (1 - k) : 1 - k * k; this.P[w++] = p;
      if (p.st > 1) puffs.put([p.x, p.y, p.z, s], [p.c[0] * f, p.c[1] * f, p.c[2] * f, p.a * f], [p.vx, p.vy, p.vz, p.st]); else puffs.put([p.x, p.y, p.z, s], p.a ? [p.c[0], p.c[1], p.c[2], Math.max(0.002, p.a * f)] : [p.c[0] * f, p.c[1] * f, p.c[2] * f, 0], [p.r, 0, 0, p.st < 0 ? -1 : 0]); }
    this.P.length = w;
    // bolts in flight and their trails
    for (const b of sim.bolts) { const c = b.kind === 'cannetta' ? (b.note >= 0 ? VOICE_COL[b.note] : [0.8, 0.75, 0.65]) : [0.7, 0.65, 0.5], l = Math.hypot(b.vx, b.vy, b.vz), n = Math.min(b.t * l, b.kind === 'cannetta' ? 5 : 1.4); beams.put([b.x, b.y, b.z, 0.035], [b.x - b.vx / l * n, b.y - b.vy / l * n, b.z - b.vz / l * n, 0], [c[0] * 1.4, c[1] * 1.4, c[2] * 1.4, 0]); puffs.put([b.x, b.y, b.z, 0.28], [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, 0], [0, 0, 0, 0]); if (b.kind === 'argano') this.rope(actors.hero.tip, b, 0.012); }
    for (const b of sim.shots) { const c = SHOTS[b.kind] || SHOTS.spark; puffs.put([b.x, b.y, b.z, 0.55], [c[0], c[1], c[2], 0], [0, 0, 0, 0]); puffs.put([b.x, b.y, b.z, 0.22], [2, 1.8, 1.4, 0], [0, 0, 0, 0]); if (rnd() < 0.6 * q) this.p(b.x, b.y, b.z, { s0: 0.12, s1: 0.3, a: 0.25, d: 0.4, c: [0.7, 0.7, 0.7] }); }
    // lines
    for (const l of sim.lines) { const a = sim.endPos(l.a), b = sim.endPos(l.b); this.rope(a, b, 0.018, l.taut ? 0 : 0.04, l.essence ? hex(ESSENCES[l.essence].color) : null); }
    if (sim.player.lineA) { const a = sim.endPos(sim.player.lineA); this.rope(actors.hero.tip, a, 0.014, 0.05); }
    for (const z of sim.layout.zips) if (Math.hypot(z.a.x - cam.x, z.a.z - cam.z) < 130 || Math.hypot(z.b.x - cam.x, z.b.z - cam.z) < 130) this.rope(z.a, z.b, 0.022, 0.035, null, 12);
    for (const l of sim.layout.ropes || []) this.rope(l.a, l.b, 0.03, l.sag ?? 0.04, null, 8);
    for (const t of this.trails) { t.t += dt; const k = 1 - t.t / t.d; if (k > 0) for (let i = 0; i < 5; i++) { const a = i / 5, b = (i + 1) / 5, m = (s, j) => t.a.map((v, n) => lerp(v, t.b[n], s) + (j > 0 && j < 5 ? rnd(-0.25, 0.25) : 0)); beams.put([...(this.lp && i ? this.lp : m(a, i)), t.w], [...(this.lp = m(b, i + 1)), 0], [...t.c.map((v) => v * k), 0]); } } this.trails = this.trails.filter((t) => t.t < t.d);
    // marks: attacks being prepared
    for (const m of sim.machines) { if (m.gone || m.tuned) continue; const a = m.atk; if (a && a.phase !== 'rec') this.telegraph(sim, m, a); this.eye(sim, m, actors.machines.get(m.uid)); if (m.burn > 0 && rnd() < 0.7 * q) this.p(m.x + rnd(-0.5, 0.5), m.y + rnd(0.3, m.def.height * 0.6), m.z + rnd(-0.5, 0.5), { vy: rnd(1, 2.2), s0: 0.3, s1: 0.08, c: [2.2, 0.9, 0.25], d: rnd(0.3, 0.6) }); if (m.gauge > 76 && rnd() < 0.3) this.steam(m.x, m.y + m.def.height * 0.6, m.z, 1, 0.3, { vy: 2.4 }); }
    for (const m of this.M) { m.t += dt; const k = m.t / m.d; if (k >= 1) continue; const a = m.k === 3 ? m.a * Math.min(1, (1 - k) * 4) : m.grow ? m.a * (1 - k) : m.a; marks.put([m.x, m.y, m.z, m.grow ? m.r * k : m.r], [...m.c, a], [m.k, m.grow ? 0 : k, m.yaw, 0]); } this.M = this.M.filter((m) => m.t < m.d);
    if (sim.rain > 0.02) this.weather(sim, cam);
    puffs.end(); beams.end(); marks.end();
  }

  rope(a, b, w, sag = 0.03, glow = null, n = 5) { if (!a || !b) return; const l = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= n; i++) { const t = i / n, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag * l, z = lerp(a.z, b.z, t); this.beams.put([px, py, pz, w], [x, y, z, 1], [0.10, 0.09, 0.08, 0]); if (glow) this.beams.put([px, py, pz, w * 3.5], [x, y, z, 0], [glow[0] * 0.7, glow[1] * 0.7, glow[2] * 0.7, 0]); px = x; py = y; pz = z; } }

  telegraph(sim, m, a) { const d = a.def, k = a.phase === 'wind' ? clamp(a.t / a.wind) : 1, c = [1.1, 0.24, 0.07], al = 0.35 + 0.5 * k; if (d.shape === 'cone') this.marks.put([m.x, m.y, m.z, d.len], [...c, al], [1, k, m.yaw, d.half]); else if (d.shape === 'charge') this.marks.put([m.x, m.y, m.z, d.speed * d.act], [...c, al], [2, k, m.yaw, (m.def.radius + 0.35) / (d.speed * d.act)]); else if (d.shape === 'wave') { if (a.phase === 'wind') this.marks.put([m.x, m.y, m.z, 2.5 + d.rad * 0.25], [...c, al], [0, k, 0, 0]); else for (let i = 0; i < 3; i++) this.marks.put([m.x, m.y + 0.02, m.z, Math.max(0.5, (a.r || 0) - i * 0.7)], [1.6 - i * 0.4, 0.6 - i * 0.15, 0.2, 0.9 - i * 0.25], [0, 0, 0, 0]); } else if (d.shape === 'dive') { if (a.x !== undefined) this.marks.put([a.x, a.y ?? sim.world.ground(a.x, a.z, m.y, 0), a.z, d.rad], [...c, al], [0, k, 0, 0]); } else if (d.shape === 'circle') this.marks.put([m.x, m.y, m.z, d.rad], [...c, al], [0, k, 0, 0]); else if (d.shape === 'spot') { const q = { x: a.x ?? m.x + Math.sin(m.yaw) * d.at, z: a.z ?? m.z + Math.cos(m.yaw) * d.at }; this.marks.put([q.x, m.y, q.z, d.rad], [...c, al], [0, k, 0, 0]); } }

  /** The beam of a lamp-eyed machine: what it lights, it sees. */
  eye(sim, m, v) { const e = m.def.eye; if (!e?.cone || !v || v.d > 70 || m.state === 'stall' || m.state === 'burst' || m.off.sight) return; const P = m.parts.lente || m.parts.fanale; if (!P) return; const yaw = m.yaw + m.look, len = e.range * 0.62, al = m.aware, c = m.state === 'fight' ? [1, 0.22, 0.08] : al > 0.35 ? [1, 0.62, 0.12] : [0.95, 0.72, 0.4], k = (0.05 + 0.05 * sim.night + sim.fog * 0.10) * (0.35 + 0.65 * sim.night), n = 9; for (let i = 0; i < n; i++) { const t = (i + 0.6) / n, r = t * len; this.puffs.put([P.x + Math.sin(yaw) * r, P.y - (P.y - m.y - 0.3) * t * 0.92, P.z + Math.cos(yaw) * r, 0.35 + r * Math.tan(e.half) * 0.9], [c[0] * k * (1.5 - t), c[1] * k * (1.5 - t), c[2] * k * (1.5 - t), 0], [0, 0, 0, 0]); } this.puffs.put([P.x, P.y, P.z, 0.8], [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9, 0], [0, 0, 0, 0]); this.marks.put([m.x, m.y, m.z, len], [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.16 + 0.2 * sim.night], [1, 0, yaw, e.half * 0.95]); }

  emitters(sim, dt, cam) {
    const q = this.k, near = (x, z, r) => Math.abs(x - cam.x) < r && Math.abs(z - cam.z) < r;
    for (const g of sim.layout.grates) if (near(g.x, g.z, 48) && sim.grateOn(g) && rnd() < dt * 7 * q) this.p(g.x + rnd(-0.4, 0.4), g.y + 0.1, g.z + rnd(-0.4, 0.4), { vy: rnd(0.7, 1.4), vx: rnd(-0.12, 0.25), vz: rnd(-0.15, 0.15), drag: 0.25, s0: 0.35, s1: rnd(1.4, 2.3), a: 0.26, c: [0.82, 0.86, 0.9], d: rnd(2.2, 3.6) });
    for (const h of sim.hydrants) if (h.open > 0 && near(h.x, h.z, 45)) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); for (let i = 0; i < 3 * q; i++) this.p(h.x + s * 0.3, h.y + 0.62, h.z + c * 0.3, { vx: s * 5 + rnd(-0.8, 0.8), vz: c * 5 + rnd(-0.8, 0.8), vy: rnd(1, 3), g: 9, s0: 0.10, s1: 0.22, a: 0.4, c: [0.75, 0.9, 1], d: 0.8, st: 2 }); if (rnd() < dt * 10) this.steam(h.x + s * 3, h.y + 0.2, h.z + c * 3, 1, 1.4, { s1: 2.4, d: 3 }); }
    if (rnd() < dt * 5 * q) { const L = sim.layout.buildings, b = L[Math.floor(rnd(L.length))]; for (const c of b.chimneys || []) if (near(c.x, c.z, 75)) this.p(c.x, c.y + 2.5, c.z, { vy: rnd(0.8, 1.4), vx: rnd(0.3, 0.7), drag: 0.1, s0: 0.35, s1: rnd(2, 3.4), a: 0.22, c: [0.42, 0.42, 0.46], d: rnd(4, 7) }); }
    const J = this.jet; if (J) { J.t += dt; const m = sim.machines.find((v) => v.uid === J.m); if (J.t > J.dur || !m) this.jet = null; else { const P = m.parts[m.atk?.def.part] || { x: m.x, y: m.y + 1.4, z: m.z }, o = P.on === false ? { x: m.x, y: m.y + 1.4, z: m.z } : P; for (let i = 0; i < 5 * q; i++) { const a = m.yaw + rnd(-J.half, J.half) * 0.8, v = J.len * rnd(1.3, 2); this.p(o.x + Math.sin(a) * 0.4, o.y, o.z + Math.cos(a) * 0.4, J.wet ? { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(-0.5, 1.4), g: 6, drag: 0.6, s0: 0.10, s1: 0.5, a: 0.42, c: [0.75, 0.9, 1], d: rnd(0.4, 0.75) } : { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(-3.4, -1), drag: 0.8, s0: 0.22, s1: rnd(0.7, 1.2), c: i % 3 ? [0.6, 0.2, 0.04] : [0.75, 0.36, 0.1], d: rnd(0.3, 0.6) }); } if (!J.wet) this.light(m.x + Math.sin(m.yaw) * 4, m.y + 1.4, m.z + Math.cos(m.yaw) * 4, [1, 0.5, 0.2], 0.9); } }
    const p = sim.player; if (p.spray > 0 || p.tool === 'mantice' && p.held > 0 && sim.ammo[p.essence] > 0) { const h = this.heroTip || { x: p.x, y: p.y + 1.2, z: p.z }, e = ESSENCES[p.essence], c = hex(e.color), lit = p.essence !== 'olio'; for (let i = 0; i < 4 * q; i++) { const a = p.aimYaw + rnd(-0.22, 0.22), el = p.aimPitch + rnd(-0.16, 0.16), v = rnd(11, 16); this.p(h.x, h.y, h.z, { vx: Math.sin(a) * Math.cos(el) * v, vy: Math.sin(el) * v, vz: Math.cos(a) * Math.cos(el) * v, drag: 1.9, s0: 0.07, s1: rnd(0.5, 1), a: lit ? 0 : 0.6, c: lit ? c.map((k) => k * (p.essence === 'gelo' ? 0.8 : 1.7)) : [0.12, 0.09, 0.04], d: rnd(0.35, 0.6), st: p.essence === 'scintilla' ? 3 : 0 }); } if (p.essence === 'gelo') this.p(h.x, h.y, h.z, { vx: Math.sin(p.aimYaw) * 9, vy: Math.sin(p.aimPitch) * 9, vz: Math.cos(p.aimYaw) * 9, drag: 1.6, s0: 0.1, s1: 1, a: 0.3, c: [0.8, 0.92, 1], d: 0.7 }); }
    for (const f of sim.crowd?.fires || []) { const l = Math.hypot(f.x - cam.x, f.z - cam.z); if (l > 55) continue; const r = Math.random; if (r() < dt * 16 * q) this.p(f.x + (r() - 0.5) * 0.3, f.y + 0.78, f.z + (r() - 0.5) * 0.3, { vy: 0.9 + r() * 0.8, drag: 0.4, s0: 0.26, s1: 0.05, c: [1.5, 0.55 + r() * 0.25, 0.12], d: 0.45 + r() * 0.35 }); if (r() < dt * 1.6 * q) this.p(f.x, f.y + 1.3, f.z, { vy: 0.9, vx: 0.15, drag: 0.1, s0: 0.2, s1: 1, a: 0.16, c: [0.3, 0.3, 0.32], d: 2.4 }); this.puffs.put([f.x, f.y + 0.9, f.z, 1.1 + 0.08 * Math.sin(this.t * 11 + f.x)], [0.5, 0.24, 0.07, 0], [0, 0, 0, 0]); }
    for (const b of sim.pickups) if (near(b.x, b.z, 30)) this.puffs.put([b.x, b.y + 0.12, b.z, 0.42 + 0.06 * Math.sin(this.t * 4 + b.x)], [0.8, 0.6, 0.25, 0], [0, 0, 0, 0]);
    for (const l of sim.lures) if (rnd() < dt * 5) this.ring(l.x, l.y + 0.25, l.z, 1.6, [1.4, 1.1, 0.5], 0.7);
  }
  weather(sim, cam) { const n = Math.floor(170 * this.k * sim.rain), t = this.t; for (let i = 0; i < n; i++) { const a = (i * 0.618) % 1, b = (i * 0.755 + 0.31) % 1, h = ((i * 0.377 + t * (1.5 + a * 0.4)) % 1), x = cam.x + (a - 0.5) * 26, z = cam.z + (b - 0.5) * 26, y = cam.y + 7 - h * 12; this.beams.put([x, y, z, 0.006], [x + 0.06, y + 0.55, z, 0.0], [0.16, 0.19, 0.23, 0]); } }
}
const SHOTS = { spark: [2, 0.9, 0.3], capsule: [1.2, 0.9, 0.5], glass: [0.7, 1.3, 1.2], note: [1.2, 0.8, 1.8], steam: [1, 1, 1], coal: [2.4, 0.8, 0.2], paper: [1.2, 1.1, 0.9], mud: [0.35, 0.25, 0.12] };
