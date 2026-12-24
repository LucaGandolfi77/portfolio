/** Everything that does not move: merged chunks and instanced props share one shader and one 16-byte vertex. */
import { ShaderMaterial, Mesh, BufferGeometry, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Sphere, Vector3, DoubleSide } from '../../vendor/three.js';
import { G, COMMON, LIGHT, SURFACE } from './shading.js';

const VERT = (inst) => `${COMMON}
attribute vec4 aPos, aNor, aCol; ${inst ? 'attribute vec4 iPos, iVar;' : ''}
uniform float uScale; uniform vec3 uOrigin; varying vec3 vP, vN, vL; varying vec4 vC; varying vec3 vM;
void main(){
  vec3 p = aPos.xyz / 32767.0 * uScale, n = aNor.xyz; float mat = aPos.w, seed = aNor.w * 127.0; vL = p;
  ${inst ? `float c = cos(iPos.w), s = sin(iPos.w); mat3 r = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  #ifdef SWAY
  if (mat > 11.5 && mat < 12.5) { float w = sin(uTime * 1.3 + iPos.x + p.y * 1.7) * 0.05 + sin(uTime * 2.7 + iPos.z + p.x * 2.0) * 0.025; p.x += w * max(p.y - 1.5, 0.0) * 0.35; p.z += w * 0.6 * max(p.y - 1.5, 0.0) * 0.3; }
  #endif
  p = r * (p * iVar.x) + iPos.xyz; n = r * n;` : 'p += uOrigin;'}
  vP = p; vN = n; vec3 col = toLin(aCol.rgb); float glow = 0.0;
  if (mat > 3.5 && mat < 4.5) glow = step(hash1(seed + floor(${inst ? 'iPos.x' : 'uOrigin.x'}) ), 0.42) * uNight * (0.55 + 0.6 * hash1(seed * 3.1));
  ${inst ? 'if (mat > 4.5 && mat < 5.5) col *= iVar.y; col = mix(col, col * vec3(iVar.z), step(0.001, iVar.z));' : ''}
  vC = vec4(col, aCol.a); vM = vec3(mat, glow, seed);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = `${COMMON}${LIGHT}${SURFACE}
varying vec3 vP, vN, vL; varying vec4 vC; varying vec3 vM;
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float mat = vM.x;
  if (mat > 2.5 && mat < 3.5 && vC.a < 0.02) { // wrought iron panels: bars and scrolls cut out of a flat strip
    vec2 u = vec2(abs(N.x) > abs(N.z) ? vL.z : vL.x, vL.y); vec2 q = vec2(fract(u.x * 7.0) - 0.5, fract(u.y * 1.35)); float far = smoothstep(16.0, 40.0, distance(vP, uCam));
    float bar = step(abs(q.x), 0.11), ring = step(abs(length(vec2(fract(u.x * 3.5) - 0.5, (fract(u.y * 1.0) - 0.42) * 0.9)) - 0.27), 0.055); if (max(bar, ring) < 0.5 && hash2(gl_FragCoord.xy) > far * 0.45) discard; }
  vec3 c = surface(vC.rgb, mat, N, vP, vC.a < 0.02 ? 0.8 : vC.a, mat > 3.5 && mat < 4.5 ? 0.0 : vM.y, vL);
  if (mat > 3.5 && mat < 4.5 && vM.y > 0.0) { float cur = 0.65 + 0.35 * smoothstep(0.2, 0.8, texture(uDetail, vP.xy * 0.4 + vP.zz * 0.4).b); c += vec3(1.0, 0.56, 0.22) * vM.y * cur * 0.85; }
  gl_FragColor = vec4(finish(c, vP), 1.0);
}`;
const SHADOW = (inst) => `attribute vec4 aPos; ${inst ? 'attribute vec4 iPos, iVar;' : ''} uniform float uScale; uniform vec3 uOrigin;
void main(){ vec3 p = aPos.xyz / 32767.0 * uScale; ${inst ? 'float c = cos(iPos.w), s = sin(iPos.w); p = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * (p * iVar.x) + iPos.xyz;' : 'p += uOrigin;'} gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;

export function staticMaterial(inst, scale, origin = new Vector3(), defines = {}) {
  const u = { ...G, uScale: { value: scale }, uOrigin: { value: origin } };
  return { main: new ShaderMaterial({ uniforms: u, vertexShader: VERT(inst), fragmentShader: FRAG, defines, side: DoubleSide }), shadow: new ShaderMaterial({ uniforms: { uScale: u.uScale, uOrigin: u.uOrigin }, vertexShader: SHADOW(inst), fragmentShader: 'void main(){}', colorWrite: false, side: DoubleSide }) };
}

export function staticGeometry(d) {
  const g = new BufferGeometry(); g.setAttribute('aPos', new BufferAttribute(d.pos, 4, false)); g.setAttribute('aNor', new BufferAttribute(d.nor, 4, true)); g.setAttribute('aCol', new BufferAttribute(d.col, 4, true)); g.setIndex(new BufferAttribute(d.idx, 1)); return g;
}

/** Grows typed arrays while modules are appended to a chunk. */
export class Merge {
  constructor(scale, ox = 0, oz = 0, cap = 4096) { this.scale = scale; this.ox = ox; this.oz = oz; this.n = 0; this.m = 0; this.pos = new Int16Array(cap * 4); this.nor = new Int8Array(cap * 4); this.col = new Uint8Array(cap * 4); this.idx = new Uint32Array(cap * 2); this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  room(v, i) { if ((this.n + v) * 4 > this.pos.length) { const c = Math.max(this.pos.length * 2, (this.n + v) * 4); for (const k of ['pos', 'nor', 'col']) { const a = new this[k].constructor(c); a.set(this[k]); this[k] = a; } } if (this.m + i > this.idx.length) { const a = new Uint32Array(Math.max(this.idx.length * 2, this.m + i)); a.set(this.idx); this.idx = a; } }
  /** mod: {pos(i16x4), nor, col, idx, scale}; placed at x,y,z with yaw and per-axis scale; tint multiplies colours of the materials in `tints`. */
  add(mod, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, tint = null, seed = 0) {
    const nv = mod.pos.length / 4; this.room(nv, mod.idx.length); const c = Math.cos(yaw), s = Math.sin(yaw), k = mod.scale / 32767, K = 32767 / this.scale, { pos, nor, col } = this, b = this.n, lo = this.lo, hi = this.hi; x -= this.ox; z -= this.oz;
    for (let i = 0; i < nv; i++) {
      const j = i * 4, o = (b + i) * 4, px = mod.pos[j] * k * sx, py = mod.pos[j + 1] * k * sy, pz = mod.pos[j + 2] * k * sz, wx = px * c + pz * s + x, wy = py + y, wz = -px * s + pz * c + z, mat = mod.pos[j + 3];
      pos[o] = wx * K; pos[o + 1] = wy * K; pos[o + 2] = wz * K; pos[o + 3] = mat; if (wx < lo[0]) lo[0] = wx; if (wx > hi[0]) hi[0] = wx; if (wy < lo[1]) lo[1] = wy; if (wy > hi[1]) hi[1] = wy; if (wz < lo[2]) lo[2] = wz; if (wz > hi[2]) hi[2] = wz;
      const nx = mod.nor[j], nz = mod.nor[j + 2]; nor[o] = nx * c + nz * s; nor[o + 1] = mod.nor[j + 1]; nor[o + 2] = -nx * s + nz * c; nor[o + 3] = mat === 4 ? (seed * 31 + mod.nor[j + 3] * 7) % 127 : mod.nor[j + 3];
      const t = tint && tint[mat]; col[o] = t ? Math.min(255, mod.col[j] * t[0]) : mod.col[j]; col[o + 1] = t ? Math.min(255, mod.col[j + 1] * t[1]) : mod.col[j + 1]; col[o + 2] = t ? Math.min(255, mod.col[j + 2] * t[2]) : mod.col[j + 2]; col[o + 3] = mod.col[j + 3];
    }
    for (let i = 0; i < mod.idx.length; i++) this.idx[this.m + i] = mod.idx[i] + b; this.n += nv; this.m += mod.idx.length;
  }
  mesh(cache) {
    if (!this.n) return null; const g = staticGeometry({ pos: this.pos.slice(0, this.n * 4), nor: this.nor.slice(0, this.n * 4), col: this.col.slice(0, this.n * 4), idx: this.n < 65536 ? new Uint16Array(this.idx.subarray(0, this.m)) : this.idx.slice(0, this.m) });
    const c = new Vector3((this.lo[0] + this.hi[0]) / 2 + this.ox, (this.lo[1] + this.hi[1]) / 2, (this.lo[2] + this.hi[2]) / 2 + this.oz), r = Math.hypot(this.hi[0] - this.lo[0], this.hi[1] - this.lo[1], this.hi[2] - this.lo[2]) / 2; g.boundingSphere = new Sphere(c, r);
    const o = new Vector3(this.ox, 0, this.oz), M = staticMaterial(false, this.scale, o), m = new Mesh(g, M.main), s = new Mesh(g, M.shadow); m.matrixAutoUpdate = s.matrixAutoUpdate = false; void cache; return { mesh: m, shadow: s, tris: this.m / 3, dispose() { g.dispose(); M.main.dispose(); M.shadow.dispose(); } };
  }
}

/** Many copies of one prop, one draw call. list: [{x,y,z,yaw,s,glow,tint}] */
export class PropBatch {
  constructor(mod, list, defines) {
    const g = new InstancedBufferGeometry(), b = staticGeometry(mod); for (const k of ['aPos', 'aNor', 'aCol']) g.setAttribute(k, b.getAttribute(k)); g.setIndex(b.getIndex());
    this.pos = new Float32Array(Math.max(1, list.length) * 4); this.var = new Float32Array(Math.max(1, list.length) * 4); this.all = list; this.g = g; g.setAttribute('iPos', this.a = new InstancedBufferAttribute(this.pos, 4)); g.setAttribute('iVar', this.v = new InstancedBufferAttribute(this.var, 4)); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    const M = staticMaterial(true, mod.scale, undefined, defines); this.mesh = new Mesh(g, M.main); this.shadow = new Mesh(g, M.shadow); this.mesh.frustumCulled = this.shadow.frustumCulled = false; this.tris = mod.idx.length / 3; this.pick(null, 1e9);
  }
  /** Keeps only the copies near the camera and in view. */
  pick(cam, far, frustum) { let n = 0; for (const q of this.all) { if (q.gone) continue; if (cam) { if ((q.z > 236) !== !!this.under) continue; const d = Math.hypot(q.x - cam.x, q.z - cam.z); if (d > far || q.min && d < q.min) continue; if (frustum) { SP.center.set(q.x, q.y + 2, q.z); SP.radius = q.rad || 5; if (d > 12 && !frustum.intersectsSphere(SP)) continue; } } const o = n * 4; this.pos[o] = q.x; this.pos[o + 1] = q.y; this.pos[o + 2] = q.z; this.pos[o + 3] = q.yaw || 0; this.var[o] = q.s || 1; this.var[o + 1] = q.glow ?? 1; this.var[o + 2] = q.tint || 0; n++; } this.g.instanceCount = n; this.mesh.visible = this.shadow.visible = n > 0; if (n) { this.a.needsUpdate = this.v.needsUpdate = true; } this.count = n; }
}
const SP = new Sphere();

/** A plain box as a module, for greyboxing and simple walls. */
export function boxModule(color, mat, faces = 0x3f) {
  const P = [], N = [], C = [], I = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  F.forEach((n, f) => { if (!(faces >> f & 1)) return; const u = [n[1], n[2], n[0]], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], b = P.length / 4; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...[0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * c) * 0.5 * 32767 / 0.5 * 0.5), mat); N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); C.push(color >> 16 & 255, color >> 8 & 255, color & 255, 255); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  return { pos: new Int16Array(P), nor: new Int8Array(N), col: new Uint8Array(C), idx: new Uint16Array(I), scale: 1 };
}
