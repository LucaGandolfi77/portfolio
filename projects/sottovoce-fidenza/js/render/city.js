/** The town in 80 m squares: near ones with every shutter, far ones as silhouettes. Built by workers while you ride. */
import * as T from '../../vendor/three.js';
import { WALL, GROUND } from '../data/layers.js';
import { REGION as R } from '../data/region.js';
import { U, WALL_VERT, WALL_FRAG, GROUND_VERT, GROUND_FRAG, DEPTH_VERT, DEPTH_FRAG } from './shade.js';
const S = 80, NEVER = 9;
export const wallMat = (o = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: WALL_VERT, fragmentShader: o.frag || WALL_FRAG, defines: o.defines || {}, side: o.side ?? T.FrontSide });
export const depthMat = (defines = {}, side = T.DoubleSide, uniforms = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, defines, side });
export function geometry(m) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(m.nor, 4, true)); g.setAttribute('uv', new T.BufferAttribute(m.uv, 2)); g.setAttribute('aCol', new T.BufferAttribute(m.col, 4, true)); g.setAttribute('aDat', new T.BufferAttribute(m.dat, 4, true)); g.setIndex(new T.BufferAttribute(m.idx, 1));
  if (m.box) { const [a, b, c, d, e, f] = m.box; g.boundingSphere = new T.Sphere(new T.Vector3((a + d) / 2, (b + e) / 2, (c + f) / 2), Math.hypot(d - a, e - b, f - c) / 2); } return g;
}
export class City {
  constructor(scene, base, { ground = 512, workers = 2 } = {}) {
    this.scene = scene; this.base = base; this.tiles = new Map(); this.busy = 0; this.far = [80, 250, 900]; this.mats = { wall: wallMat(), ground: new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG }), depth: depthMat() }; this.errors = []; this.onSigns = null; this.groundSize = ground;
    this.pool = Array.from({ length: workers }, () => { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = (e) => this.#got(w, e.data); w.onerror = (e) => { this.errors.push(e.message || 'worker'); this.fail?.(new Error(e.message || 'worker')); }; w.postMessage({ t: 'init', base }); return w; }); this.wait = new Map(); this.id = 0; this.readyCount = 0;
    this.ready = new Promise((ok, no) => { this.ok = ok; this.fail = no; });
  }
  #got(w, m) {
    if (m.t === 'ready') { this.keys = m.keys; if (!this.readyCount++) this.#prepare(); return; }
    if (m.t === 'tex') { w.load--; this.wait.get(m.id)?.(m.o); this.wait.delete(m.id); return; }
    if (m.t === 'error') { this.errors.push(m.m); console.error(m.m); if (m.id) { w.load--; this.wait.delete(m.id); } else if (m.k) { w.load--; this.busy--; const t = this.tiles.get(m.k); if (t) { t.level = t.asked; t.asked = -1; } } return; }
    w.load--; this.busy--; const t = this.tiles.get(m.k); t.asked = -1; if (t.want === NEVER) return; this.#drop(t); t.level = m.lod;
    if (m.walls) { t.walls = new T.Mesh(geometry(m.walls), this.mats.wall); this.#add(t.walls); t.tris = m.walls.idx.length / 3; }
    if (m.ground) { t.ground = new T.Mesh(geometry(m.ground), this.mats.ground); t.ground.renderOrder = 1; this.#add(t.ground); }
    if (!!t.ground !== !!t.hole) { t.hole = !!t.ground; this.#plain(); } t.signs = m.signs; this.onSigns?.();
  }
  #add(m) { m.matrixAutoUpdate = false; this.scene.add(m); }
  #drop(t) { for (const k of ['walls', 'ground']) if (t[k]) { this.scene.remove(t[k]); t[k].geometry.dispose(); t[k] = null; } t.signs = null; }
  #prepare() {
    const keys = new Set(this.keys); for (let j = Math.floor(R.z0 / S); j < R.z1 / S; j++) for (let i = Math.floor(R.x0 / S); i < R.x1 / S; i++) keys.add(`${i},${j}`);
    for (const k of keys) { const [i, j] = k.split(',').map(Number), x = i * S, z = j * S; this.tiles.set(k, { k, x, z, inside: x < R.x1 && x + S > R.x0 && z < R.z1 && z + S > R.z0, level: NEVER, want: NEVER, asked: -1 }); }
    const E = 2600, g = this.plain = new T.BufferGeometry(), p = [], order = []; const quad = (x0, z0, x1, z1, u) => { const n = p.length / 3; p.push(x0, -0.03, z0, x1, -0.03, z0, x1, -0.03, z1, x0, -0.03, z1); order.push([n, u]); };
    for (const t of this.tiles.values()) if (t.inside) { t.quad = order.length; quad(t.x, t.z, t.x + S, t.z + S, 1); }
    const a = Math.floor(R.x0 / S) * S, b = Math.ceil(R.x1 / S) * S, c = Math.floor(R.z0 / S) * S, d = Math.ceil(R.z1 / S) * S; for (const q of [[-E * 1.6, -E, a, E], [b, -E, E * 1.3, E], [a, -E, b, c], [a, d, b, E]]) quad(...q, -1);
    const n = p.length / 3, nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4).fill(128), dat = new Uint8Array(n * 4).fill(100); order.forEach(([q, u]) => { for (let i = q; i < q + 4; i++) { nor[i * 4 + 1] = 127; uv[i * 2] = u; col[i * 4 + 3] = 255; } });
    Object.entries({ position: [new Float32Array(p), 3], normal: [nor, 4, true], uv: [uv, 2], aCol: [col, 4, true], aDat: [dat, 4, true] }).forEach(([k, v]) => g.setAttribute(k, new T.BufferAttribute(...v))); this.order = order; g.setIndex(new T.BufferAttribute(new Uint16Array(order.length * 6), 1)); this.plainMesh = new T.Mesh(g, this.mats.ground); this.plainMesh.frustumCulled = false; this.plainMesh.renderOrder = 2; this.#add(this.plainMesh); this.#plain(); this.ok();
  }
  #plain() { const I = this.plain.index.array; let n = 0; const hole = new Set(); for (const t of this.tiles.values()) if (t.hole) hole.add(t.quad); this.order.forEach(([q], i) => { if (!hole.has(i)) { I.set([q, q + 2, q + 1, q, q + 3, q + 2], n); n += 6; } }); this.plain.setDrawRange(0, n); this.plain.index.needsUpdate = true; }
  /** Unpacks all the surfaces. progress(0..1) */
  async textures(progress) {
    const load = async (L, n) => { const keys = Object.keys(L), a = new Uint8Array(n * n * 4 * keys.length); await Promise.all(keys.map((k) => new Promise((ok) => { const w = this.pool.reduce((p, q) => q.load < p.load ? q : p), id = ++this.id; w.load++; this.wait.set(id, (o) => { a.set(o, n * n * 4 * L[k].i); done++; progress?.(done / total); ok(); }); w.postMessage({ t: 'tex', id, url: `${this.base}tex/${k}.webp`, size: n, bump: L[k].b }); }))); const t = new T.DataArrayTexture(a, n, n, keys.length); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = this.aniso || 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.source.data.data = null; }; return t; };
    let done = 0; const total = Object.keys(WALL).length + Object.keys(GROUND).length; const [w, g] = await Promise.all([load(WALL, 512), load(GROUND, this.groundSize)]); U.uWall.value = w; U.uGround.value = g;
  }
  /** Asks a worker for a computed sound. */
  sound(k) { return new Promise((ok) => { const w = this.pool.reduce((p, q) => q.load < p.load ? q : p), id = ++this.id; w.load++; this.wait.set(id, ok); w.postMessage({ t: 'snd', id, k }); }); }
  /** Chooses what to build next around the rider. Returns how much of the near town is ready, 0..1. */
  update(x, z, hx = 0, hz = 0) {
    let best = null, bs = Infinity, need = 0, have = 0;
    for (const t of this.tiles.values()) {
      const dx = Math.max(t.x - x, 0, x - t.x - S), dz = Math.max(t.z - z, 0, z - t.z - S), d = Math.hypot(dx, dz), up = (l) => this.far[l] * (t.level <= l ? 1.18 : 1), w = d < up(0) ? 0 : d < up(1) ? 1 : d < up(2) ? 2 : NEVER; t.want = w === 0 && !t.inside ? 1 : w;
      if (w === NEVER) { if (t.level !== NEVER && t.asked < 0) { this.#drop(t); t.level = NEVER; if (t.hole) { t.hole = false; this.#plain(); } } continue; }
      if (d < this.far[1]) { need++; if (t.level <= Math.max(w, 1) && t.level <= w) have++; }
      if (t.level !== t.want && t.asked < 0) { const ahead = ((t.x + S / 2 - x) * hx + (t.z + S / 2 - z) * hz) > 0 ? 0.7 : 1, s = d * ahead + (t.level === NEVER ? 0 : t.level < t.want ? 900 : 60) + (w === 0 ? -40 : 0); if (s < bs) { bs = s; best = t; } }
    }
    if (best && this.busy < this.pool.length + 1) { const w = this.pool.reduce((p, q) => q.load < p.load ? q : p); best.asked = best.want; w.load++; this.busy++; w.postMessage({ t: 'tile', k: best.k, lod: best.want, inside: best.inside }); }
    return need ? have / need : 1;
  }
}
