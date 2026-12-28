// Drawing less without showing it: light twins for shadows and distance, and one draw per kind of plant or post.
import * as THREE from '../../vendor/three.js';

const raw = (a, i, k) => (a.isInterleavedBufferAttribute ? a.data.array[a.offset + i * a.data.stride + k] : a.array[i * a.itemSize + k]);
/** One geometry holding the full model and, after it in the index, its light twin. */
export function twin(hi, lo) {
  if (hi === lo) return hi;
  const g = new THREE.BufferGeometry(), n = hi.attributes.position.count, m = lo.attributes.position.count;
  for (const k of Object.keys(hi.attributes)) {
    const a = hi.attributes[k], b = lo.attributes[k], s = a.itemSize, T = (a.isInterleavedBufferAttribute ? a.data.array : a.array).constructor, out = new T((n + m) * s);
    for (let i = 0; i < n; i++) for (let q = 0; q < s; q++) out[i * s + q] = raw(a, i, q);
    for (let i = 0; i < m; i++) for (let q = 0; q < s; q++) out[(n + i) * s + q] = raw(b, i, q);
    g.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized));
  }
  const idx = new (n + m > 65535 ? Uint32Array : Uint16Array)(hi.index.count + lo.index.count);
  idx.set(hi.index.array.subarray(0, hi.index.count)); for (let i = 0; i < lo.index.count; i++) idx[hi.index.count + i] = lo.index.array[i] + n;
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, hi.index.count); g.userData = { hi: hi.index.count, lo: lo.index.count };
  hi.computeBoundingBox(); hi.computeBoundingSphere(); g.boundingBox = hi.boundingBox.clone(); g.boundingSphere = hi.boundingSphere.clone();
  return g;
}
const light = (g) => { if (g.userData.lo) g.setDrawRange(g.userData.hi, g.userData.lo); }, full = (g) => { if (g.userData.lo) g.setDrawRange(0, g.userData.hi); };
/** Shadows always use the light twin; the picture uses it when mesh.low is set. */
export function lighten(m) {
  if (!m.geometry.userData.lo) return m;
  m.onBeforeShadow = (r, o, c, sc, g) => light(g); m.onAfterShadow = (r, o, c, sc, g) => full(g);
  m.onBeforeRender = (r, s, c, g) => { if (m.low) light(g); }; m.onAfterRender = (r, s, c, g) => { if (m.low) full(g); };
  return m;
}

const M = new THREE.Matrix4(), F = new THREE.Frustum(), B = new THREE.Sphere();
/** Every copy of one model. Each frame that matters it keeps only the copies in view: near ones in full, the others light. */
export class Crowd {
  constructor(geo, mat, list, { cast = true, far = 110, near = 24 } = {}) {
    this.geo = geo; this.far = far; this.near = near; this.cast = cast; this.density = 1; this.none = false; this.group = new THREE.Group();
    const o = new THREE.Object3D(), n = this.n = list.length; this.mats = new Float32Array(n * 16); this.at = new Float32Array(n * 4); this.lot = new Float32Array(n); this.low = new Uint8Array(n);
    list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); o.scale.setScalar(p[4] || 1); o.updateMatrix(); o.matrix.toArray(this.mats, i * 16); B.copy(geo.boundingSphere).applyMatrix4(o.matrix); this.at.set([B.center.x, B.center.y, B.center.z, B.radius], i * 4); this.lot[i] = (i * 0.61803) % 1; });
    const make = (low) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.visible = false; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lighten(m); m.low = low; this.group.add(m); return m; };
    this.a = make(false); this.b = geo.userData.lo ? make(true) : null;
  }
  /** cam: the camera, at: what it looks at, k: how much farther than usual to draw. */
  update(cam, frustum, at, k) {
    let na = 0, nb = 0; const A = this.a.instanceMatrix.array, L = this.b?.instanceMatrix.array, P = this.at, far = this.far * k, pad = this.cast ? 5 : 2;
    if (!this.none) for (let i = 0; i < this.n; i++) {
      if (this.lot[i] >= this.density) continue; const q = i * 4, x = P[q], y = P[q + 1], z = P[q + 2], d = Math.hypot(x - at.x, z - at.z); if (d > far) continue;
      B.center.set(x, y, z); B.radius = P[q + 3] + pad; if (!frustum.intersectsSphere(B)) continue;
      const s = Math.min(1, (far - d) / 5), dc = Math.hypot(x - cam.x, y - cam.y, z - cam.z) - P[q + 3]; this.low[i] = this.b && dc > (this.low[i] ? this.near - 1.5 : this.near) ? 1 : 0;
      const T = this.low[i] ? L : A, o = (this.low[i] ? nb++ : na++) * 16, e = i * 16; for (let j = 0; j < 16; j++) T[o + j] = this.mats[e + j];
      if (s < 1) for (let j = 0; j < 12; j++) T[o + j] *= s; // the last ones grow in place instead of popping
    }
    for (const [m, n] of [[this.a, na], [this.b, nb]]) if (m) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; } }
  }
}
/** All the crowds, plus the single buildings, which only choose between full and light. */
export class Scenery {
  constructor() { this.crowds = []; this.singles = []; this.last = new Float32Array(16); }
  crowd(...a) { const c = new Crowd(...a); this.crowds.push(c); return c; }
  single(m, near = 34) { lighten(m); if (m.geometry.userData.lo) this.singles.push([m, near]); return m; }
  update(camera, at, wide, force) {
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); let moved = 0; for (let i = 0; i < 16; i++) moved += Math.abs(M.elements[i] - this.last[i]);
    if (!force && moved < 0.12) return; M.toArray(this.last); F.setFromProjectionMatrix(M); const p = camera.position;
    for (const c of this.crowds) c.update(p, F, at, wide);
    for (const [m, near] of this.singles) { const S = m.geometry.boundingSphere, d = Math.hypot(m.position.x - p.x, m.position.y - p.y, m.position.z - p.z) - S.radius; m.low = d > (m.low ? near - 2 : near); }
  }
}
