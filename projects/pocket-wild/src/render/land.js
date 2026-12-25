// Terrain, water, grass, trees and landmarks.
import * as THREE from '../../vendor/three.js';
import { HALF, STEP, N } from '../sim/world.js';
import { hash2, noise, clamp, smoothstep } from '../sim/rng.js';
import { REGIONS } from '../data/regions.js';
import { paint, U } from './paint.js';

const col = (h) => new THREE.Color(h);
const PAL = REGIONS.map((r) => ({ g: r.ground.map(col), c: col(r.cliff) }));
const SAND = col('#f4e4b4'), ROAD = col('#ecd6a4'), BED = col('#8fc6c4'), SNOWROAD = col('#d9dfee'), DARKROAD = col('#9a8a92');
const MODEL = { ciuffo: 'canne' };
const tmp = new THREE.Color(), t2 = new THREE.Color();

export function groundColor(w, x, z, y, slope, out) {
  const ri = w.regionAt(x, z), p = PAL[ri];
  // soften region borders by sampling around
  out.setRGB(0, 0, 0);
  let n = 0;
  for (const [a, b] of [[0, 0], [5, 2], [-5, -2], [-2, 5], [2, -5]]) {
    const q = PAL[w.regionAt(x + a, z + b)].g, k = noise((x + a) * 0.045, (z + b) * 0.045, 3) * 0.5 + 0.5, m = noise(x * 0.17, z * 0.17, 8);
    tmp.copy(q[0]).lerp(q[1], smoothstep(0.35, 0.75, k)).lerp(q[2], smoothstep(0.35, 0.8, m) * 0.6);
    out.r += tmp.r; out.g += tmp.g; out.b += tmp.b; n++;
  }
  out.multiplyScalar(1 / n);
  if (y < 1.5) out.lerp(ri === 5 ? p.g[1] : SAND, smoothstep(1.5, 0.5, y));
  if (y < 0) out.lerp(BED, smoothstep(0, -2.2, y));
  out.lerp(p.c, smoothstep(0.62, 1.05, slope));
  const r = w.roadAt(x, z);
  if (r > 0) out.lerp(ri === 5 ? SNOWROAD : ri === 4 ? DARKROAD : ROAD, r * 0.85);
  return out;
}

const CH = 48, NC = (HALF * 2) / CH;

export class Land {
  constructor(scene, world, lib, q) {
    this.w = world; this.lib = lib; this.scene = scene; this.q = q;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.mat = paint('terrain');
    this.normals();
    this.chunks = new Map();
    this.far = new THREE.Mesh(this.grid(-HALF, -HALF, HALF * 2, 10, 0, 1.8), this.mat);
    this.far.receiveShadow = false;
    this.group.add(this.far);
    this.makeWater();
    this.trees = {};
    this.gone = new Set();
    this.treeMat = paint('tree', { wind: 0.012 });
    this.stoneMat = paint('tree');
    this.lastX = 1e9;
    this.landmarks();
    this.makeGrass();
  }

  normals() {
    const { h } = this.w, nn = (this.nrm = new Float32Array(N * N * 2));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = h[j * N + Math.max(0, i - 1)], b = h[j * N + Math.min(N - 1, i + 1)], c = h[Math.max(0, j - 1) * N + i], d = h[Math.min(N - 1, j + 1) * N + i];
      nn[(j * N + i) * 2] = (a - b) / (2 * STEP); nn[(j * N + i) * 2 + 1] = (c - d) / (2 * STEP);
    }
  }

  grid(x0, z0, size, step, skirt, sink = 0) {
    const n = Math.round(size / step), pos = [], nor = [], cc = [], idx = [], c = new THREE.Color(), S = n + 1;
    const put = (x, z, dy) => {
      const xx = clamp(x, -HALF, HALF), zz = clamp(z, -HALF, HALF), i = Math.round((xx + HALF) / STEP), j = Math.round((zz + HALF) / STEP), k = j * N + i;
      let y = this.w.h[k];
      if (sink) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) y = Math.min(y, this.w.h[clamp(j + b, 0, N - 1) * N + clamp(i + a, 0, N - 1)]);
      const a = this.nrm[k * 2], b = this.nrm[k * 2 + 1], l = 1 / Math.hypot(a, 1, b);
      pos.push(xx, y - dy - sink, zz); nor.push(a * l, l, b * l);
      groundColor(this.w, xx, zz, y, Math.hypot(a, b), c);
      cc.push(c.r, c.g, c.b);
    };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(x0 + i * step, z0 + j * step, 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * S + i; idx.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); }
    if (skirt) {
      const side = (f, flip) => { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const [x, z] = f(i); put(x, z, 0); put(x, z, skirt); } for (let i = 0; i < n; i++) { const a = b + i * 2; if (flip) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
      side((i) => [x0 + i * step, z0], true); side((i) => [x0 + i * step, z0 + size]); side((i) => [x0, z0 + i * step]); side((i) => [x0 + size, z0 + i * step], true);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  makeWater() {
    const d = new Uint8Array(N * N);
    for (let i = 0; i < d.length; i++) d[i] = clamp((this.w.h[i] + 8) * 20, 0, 255);
    const t = new THREE.DataTexture(d, N, N, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uH: { value: t }, uGrain: U.uGrain, uColor: U.uColor, uNight: U.uNight, uSun: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `varying vec3 vW; uniform float uTime, uNight; uniform sampler2D uH, uGrain, uColor; uniform vec3 uSun;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec2 uv = vW.xz / ${(HALF * 2).toFixed(1)} + 0.5;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float depth = mix(8.0, 8.0 - texture2D(uH, clamp(uv, 0.0, 1.0) * ${((N - 1) / N).toFixed(5)} + ${(0.5 / N).toFixed(5)}).r * 12.75, inside);
  float g1 = texture2D(uGrain, vW.xz * 0.03 + vec2(uTime * 0.008, uTime * 0.005)).r, g2 = texture2D(uGrain, vW.xz * 0.075 - vec2(uTime * 0.012, 0.0)).r;
  float w = g1 * 0.6 + g2 * 0.4;
  vec3 c = mix(vec3(0.33, 0.78, 0.78), vec3(0.10, 0.38, 0.66), smoothstep(0.1, 4.5, depth + (w - 0.5) * 3.0));
  c = mix(c, vec3(0.55, 0.88, 0.9), smoothstep(0.56, 0.62, w) * 0.35);
  float ring = sin(depth * 7.0 - uTime * 1.5 + w * 9.0);
  float foam = smoothstep(0.75, 0.95, ring) * smoothstep(1.1, 0.1, depth) + smoothstep(0.16, 0.05, depth + (w - 0.5) * 0.3);
  c = mix(c, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.85);
  float k = texture2D(uColor, uv).r; k = mix(0.5, k, inside);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(mix(vec3(0.55, 0.58, 0.68), vec3(0.97), smoothstep(0.15, 0.75, l)), c, k);
  c *= mix(vec3(1.0), vec3(0.20, 0.26, 0.46), uNight);
  gl_FragColor = vec4(c, mix(0.62, 0.95, smoothstep(0.0, 2.6, depth)));
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), m);
    this.water.renderOrder = 2;
    this.group.add(this.water);
  }

  landmarks() {
    const by = {};
    for (const p of this.w.props) if (p.model) (by[p.model] ||= []).push(p);
    this.big = new THREE.Group();
    this.group.add(this.big);
    const mat = this.stoneMat;
    this.marks = {};
    for (const [k, ps] of Object.entries(by)) {
      const g = this.lib.geo[k];
      if (!g) continue;
      const im = new THREE.InstancedMesh(g, mat, ps.length), o = new THREE.Object3D();
      ps.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.rot; o.scale.setScalar(p.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      this.big.add(im);
      this.marks[k] = im;
    }
  }

  // ------------------------------------------------------------ grass and flowers follow the player on a wrapping grid
  makeGrass() {
    const n = this.q.grass, sp = this.q.grassStep;
    this.gn = n; this.gs = sp;
    this.grass = null;
    if (!n) return;
    const g = this.lib.geo.erba.clone();
    // the blades take the ground's colour, so they need a white base and ink-free shading
    this.grassMat = paint('grass', { wind: 0.3, side: THREE.DoubleSide });
    this.grass = new THREE.InstancedMesh(g, this.grassMat, n * n);
    this.grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * n * 3), 3);
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.group.add(this.grass);
    this.flowers = ['fiore1', 'fiore2', 'fiore3'].map((k) => {
      const m = new THREE.InstancedMesh(this.lib.lo[k], this.treeMat, 90);
      m.frustumCulled = false; m.count = 0;
      this.group.add(m);
      return m;
    });
    this.gc = new Int32Array(n * n * 2).fill(1e8);
    this.fx = 1e9;
  }

  updateGrass(x, z) {
    if (!this.grass) return;
    const n = this.gn, s = this.gs, w = this.w, M = this.mtx || (this.mtx = new THREE.Matrix4()), O = this.obj || (this.obj = new THREE.Object3D());
    const ci = Math.floor(x / s), cj = Math.floor(z / s), h = n >> 1;
    let ch = false;
    for (let j = cj - h; j < cj + h; j++) for (let i = ci - h; i < ci + h; i++) {
      const a = ((i % n) + n) % n, b = ((j % n) + n) % n, k = b * n + a;
      if (this.gc[k * 2] === i && this.gc[k * 2 + 1] === j) continue;
      this.gc[k * 2] = i; this.gc[k * 2 + 1] = j; ch = true;
      const px = (i + hash2(i, j, 1)) * s, pz = (j + hash2(i, j, 2)) * s, y = w.sample(px, pz), ri = w.regionAt(px, pz);
      const dens = [0.95, 0.75, 0.55, 0.16, 0.12, 0.05][ri], lush = noise(px * 0.06, pz * 0.06, 5);
      const ok = hash2(i, j, 3) < dens + lush * 0.4 && y > 0.7 && w.roadAt(px, pz) < 0.15 && w.slope(px, pz) < 0.8 && !this.block?.(px, pz);
      if (!ok) { M.makeScale(0, 0, 0); this.grass.setMatrixAt(k, M); continue; }
      O.position.set(px, y - 0.03, pz); O.rotation.y = hash2(i, j, 4) * 6.28; O.scale.setScalar(0.75 + 0.75 * hash2(i, j, 5) + lush * 0.4); O.scale.y *= 0.85 + 0.4 * hash2(i, j, 6);
      O.updateMatrix(); this.grass.setMatrixAt(k, O.matrix);
      groundColor(w, px, pz, y, 0, t2); t2.multiplyScalar(1.12 + 0.22 * hash2(i, j, 7));
      this.grass.setColorAt(k, t2);
    }
    if (ch) { this.grass.instanceMatrix.needsUpdate = true; this.grass.instanceColor.needsUpdate = true; }
    if (Math.hypot(x - this.fx, z - this.fz) > 5) {
      this.fx = x; this.fz = z;
      const cnt = [0, 0, 0], F = 2.6, R = 17, fi = Math.floor(x / F), fj = Math.floor(z / F);
      for (let j = fj - R; j <= fj + R; j++) for (let i = fi - R; i <= fi + R; i++) {
        const px = (i + hash2(i, j, 11)) * F, pz = (j + hash2(i, j, 12)) * F, patch = noise(px * 0.05, pz * 0.05, 30);
        const ri = w.regionAt(px, pz);
        if (ri > 2 || patch < 0.12 || hash2(i, j, 13) > 0.4) continue;
        const y = w.sample(px, pz);
        if (y < 1 || w.roadAt(px, pz) > 0.1 || w.slope(px, pz) > 0.7) continue;
        const t = Math.floor((noise(px * 0.03, pz * 0.03, 33) * 0.5 + 0.5) * 2.99);
        if (cnt[t] >= 90) continue;
        O.position.set(px, y, pz); O.rotation.y = i * 2.1 + j; O.scale.setScalar(0.9 + 0.6 * hash2(i, j, 14)); O.updateMatrix();
        this.flowers[t].setMatrixAt(cnt[t]++, O.matrix);
      }
      this.flowers.forEach((f, i) => { f.count = cnt[i]; f.instanceMatrix.needsUpdate = true; });
    }
  }

  // ------------------------------------------------------------ trees and rocks
  updateTrees(x, z, force) {
    if (!force && Math.hypot(x - this.lastX, z - this.lastZ) < 7) return;
    this.lastX = x; this.lastZ = z;
    const hi = {}, lo = {}, R = this.q.trees, NEAR = this.q.near;
    this.w.near(x, z, R, (o, d) => {
      if (o.type === undefined || this.gone.has(o.id)) return;
      const m = MODEL[o.type] || o.type;
      ((d < NEAR ? hi : lo)[m] ||= []).push(o);
      if (o.type === 'cespuglio' && d < 60) (hi.bacche ||= []).push(o);
    });
    const O = this.obj || (this.obj = new THREE.Object3D());
    for (const t of Object.values(this.trees)) t.count = 0;
    for (const [tag, set] of [['h', hi], ['l', lo]]) for (const [k, list] of Object.entries(set)) {
      const key = tag + k;
      let im = this.trees[key];
      if (!im || im.instanceMatrix.count < list.length) {
        if (im) { this.group.remove(im); im.dispose(); }
        const soft = /albero|pino|betulla|palma|salice|canne|cespuglio|bacche|abete/.test(k);
        im = this.trees[key] = new THREE.InstancedMesh((tag === 'h' ? this.lib.geo : this.lib.lo)[k], soft ? this.treeMat : this.stoneMat, Math.ceil(list.length * 1.4) + 6);
        im.frustumCulled = false;
        im.castShadow = tag === 'h'; im.receiveShadow = tag === 'h';
        this.group.add(im);
      }
      list.forEach((o, i) => { O.position.set(o.x, o.y - 0.02, o.z); O.rotation.set(0, o.rot, 0); O.scale.setScalar(o.s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
      im.count = list.length;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  updateChunks(x, z) {
    const ci = Math.floor((x + HALF) / CH), cj = Math.floor((z + HALF) / CH), R = this.q.chunks, need = new Set();
    let made = 0;
    for (let r = 0; r <= R; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= NC || j >= NC) continue;
      const lod = r <= 1 ? 0 : 1, key = j * NC + i, cur = this.chunks.get(key);
      need.add(key);
      if (cur && cur.lod === lod) continue;
      if (made >= (this.warm ? 1 : 99)) continue;
      made++;
      if (cur) { this.group.remove(cur.mesh); cur.mesh.geometry.dispose(); }
      const m = new THREE.Mesh(this.grid(i * CH - HALF, j * CH - HALF, CH, lod ? 4 : 2, 2.2), this.mat);
      m.receiveShadow = !lod;
      this.group.add(m);
      this.chunks.set(key, { mesh: m, lod });
    }
    for (const [k, c] of this.chunks) if (!need.has(k)) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.delete(k); }
    this.warm = true;
  }

  update(x, z) { this.updateChunks(x, z); this.updateTrees(x, z); this.updateGrass(x, z); this.water.position.set(x, 0, z); }
}
