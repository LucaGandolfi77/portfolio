/** Dust, smoke, fire, sparks, splinters: one drawing for all the puffs, one for all the pieces. */
import * as T from '../../vendor/three.js';
import { mat, solid, depthOf, COMMON } from './shaders.js';
const MAX = 420;
export class Puffs {
  constructor(cap = 1) {
    this.cap = Math.round(MAX * cap); const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); this.a = ['aPos', 'aCol', 'aMore'].map((n) => { const b = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }); g.instanceCount = 0; this.g = g; this.list = [];
    this.m = mat({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uFlip: { value: null }, uHasFlip: { value: 0 } }, vertexShader: `attribute vec4 aPos, aCol, aMore; varying vec2 vQ; varying vec4 vC; varying vec4 vM; varying vec3 vW, vR, vU; void main() { vQ = position.xy * 2.; vC = aCol; vM = aMore; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float c = cos(aMore.x), s = sin(aMore.x); vec2 p = mat2(c, s, -s, c) * position.xy * aPos.w; vR = r * c + u * s; vU = u * c - r * s; vW = aPos.xyz + r * p.x + u * p.y; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `${COMMON} varying vec2 vQ; varying vec4 vC, vM; varying vec3 vW, vR, vU; uniform sampler2D uFlip; uniform float uHasFlip;
void main() { float t = vM.z, k = vM.y, d2 = dot(vQ, vQ); vec3 c; float a;
  if (k > 1.5) { a = smoothstep(1., 0., sqrt(d2)); a = a * a * vC.a; c = vC.rgb * a; if (k > 2.5) { a *= .0; } gl_FragColor = vec4(c, a * .0); return; }
  if (d2 > 1.) discard; vec4 f = vec4(0.);
  if (uHasFlip > .5 && k > .5) { float fr = clamp(t, 0., .999) * 63., i = floor(fr); vec2 q = vQ * vec2(.5, -.5) + .5, o0 = vec2(mod(i, 8.), floor(i / 8.)), j = min(i + 1., 63.), o1 = vec2(mod(j, 8.), floor(j / 8.)); f = mix(texture2D(uFlip, (q + o0) / 8.), texture2D(uFlip, (q + o1) / 8.), fract(fr)); a = f.b * vC.a; vec3 N = normalize(vR * (f.r - .5) + vU * (f.g - .5) + .4 * normalize(cameraPosition - vW)); }
  float n = texture2D(uNoise, vQ * .21 + vM.w).r * .62 + texture2D(uNoise, vQ * .55 - vM.w + t * .1).g * .38; a = smoothstep(.0, .55, (1. - d2) * (1.15 - t * .55) + (n - .5) * 1.5 - .16 - t * .16) * vC.a;
  vec3 N = normalize(vR * (vQ.x + (n - .5) * .9) + vU * (vQ.y + (n - .5) * .7) + normalize(cameraPosition - vW) * sqrt(max(0., 1. - d2))); float l = dot(N, uSun) * .5 + .5, back = pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 6.); vec3 light = uSunC * .3183 * (l * l * 1.15 + back * .5 * (1. - a)) + uAmb * (.75 + .25 * N.y) + lamps(vW, N); c = vC.rgb * light * (.82 + .3 * n); c = haze(c, vW); c *= a;
  if (k > .5) { float hot = clamp(1. - t * 3.1, 0., 1.), core = smoothstep(.25, .9, (1. - d2) * .75 + n * .55 - (1. - hot) * .7); c += vec3(7., 2.1, .35) * core * hot * a + vec3(5., 3.6, 1.8) * smoothstep(.65, 1.15, (1. - d2) + n * .4) * hot * hot * a; }
  gl_FragColor = vec4(c, a); }` }); this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** k 0 dust or smoke, 1 fire turning to smoke, 2 light */
  add(o) { if (this.list.length >= this.cap) { const i = this.list.findIndex((p) => !p.keep); if (i < 0) return; this.list.splice(i, 1); } this.list.push({ vx: 0, vy: 0, vz: 0, s0: .5, s1: 2, life: 1, t: 0, a: .7, c: [.62, .42, .25], k: 0, rot: Math.random() * 6.3, spin: (Math.random() - .5) * .5, drag: 1.4, wind: .5, seed: Math.random() * 9, rise: 0, ...o }); }
  update(dt, wind, eye, dir) {
    const L = this.list; let n = 0; for (const p of L) { p.t += dt / p.life; if (p.t >= 1 || p.t < 0) { if (p.t < 0) L[n++] = p; continue; } const d = Math.exp(-p.drag * dt); p.vx = (p.vx - wind.x * p.wind) * d + wind.x * p.wind; p.vz = (p.vz - wind.z * p.wind) * d + wind.z * p.wind; p.vy = p.vy * d + p.rise * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; L[n++] = p; } L.length = n; for (const p of L) p.d = (p.x - eye.x) * dir.x + (p.y - eye.y) * dir.y + (p.z - eye.z) * dir.z; L.sort((a, b) => b.d - a.d);
    const [A, B, C] = this.a.map((x) => x.array); let i = 0; for (const p of L) { if (p.d < 1 || p.t < 0) continue; const t = p.t, e = 1 - (1 - t) * (1 - t) * (1 - t); A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = p.s0 + (p.s1 - p.s0) * e; B[i] = p.c[0]; B[i + 1] = p.c[1]; B[i + 2] = p.c[2]; B[i + 3] = p.a * Math.min(1, t * (p.in ?? 14)) * (1 - t * t); C[i] = p.rot; C[i + 1] = p.k; C[i + 2] = t; C[i + 3] = p.seed; i += 4; } this.g.instanceCount = i / 4; for (const x of this.a) { x.clearUpdateRanges(); x.addUpdateRange(0, i); x.needsUpdate = true; }
  }
  dispose() { this.g.dispose(); this.m.dispose(); this.mesh.removeFromParent(); }
}
/** pieces that fly, bounce and lie still */
export class Pieces {
  constructor(lib, n = 110) { this.n = n; this.mat = solid({ dirt: 0, side: T.DoubleSide }); this.mesh = new T.InstancedMesh(lib.things.scheggia.geo, this.mat, n); this.mesh.setColorAt(0, new T.Color(1, 1, 1)); this.mesh.userData.depth = depthOf(this.mat); this.mesh.layers.enable(1); this.mesh.frustumCulled = false; this.mesh.count = 0; this.list = []; }
  add(o) { if (this.list.length >= this.n) this.list.shift(); this.list.push({ t: 0, life: 7, s: .3, ax: Math.random() * 6, ay: Math.random() * 6, w: 6 + Math.random() * 9, c: [1, 1, 1], ...o }); }
  update(dt, map) { let i = 0; this.list = this.list.filter((p) => (p.t += dt) < p.life); for (const p of this.list) { if (!p.still) { p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = map.height(p.x, p.z) + p.s * .15; if (p.y < g) { p.y = g; p.vy *= -.34; p.vx *= .55; p.vz *= .55; p.w *= .5; if (Math.abs(p.vy) < .6) p.still = true; } p.ax += p.w * dt; p.ay += p.w * .7 * dt; } const s = p.s * Math.min(1, (p.life - p.t) * 1.5); this.mesh.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.ax, p.ay, 0)), S.set(s, s, s))); this.mesh.setColorAt(i, C.setRGB(...p.c)); i++; } this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  dispose() { this.mesh.userData.depth.dispose(); this.mat.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(), C = new T.Color();
