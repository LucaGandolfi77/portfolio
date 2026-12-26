/**
 * Pooled effect batch: every beam, trail, spark, ring and bolt of a frame is
 * written into one preallocated buffer and drawn with a single draw call.
 * Nothing is allocated per frame, so combat never triggers GC or GPU churn.
 */
import * as THREE from '../../_vendor/three.module.js';

const MAX_QUADS = 6000;
const rgbCache = new Map();

/** '#rrggbb' or 0xrrggbb -> cached [r, g, b] in 0..1 (display space). */
export function rgb(color) {
  let c = rgbCache.get(color);
  if (c) return c;
  const n = typeof color === 'number' ? color : parseInt(String(color).replace('#', ''), 16) || 0xffffff;
  c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  rgbCache.set(color, c);
  return c;
}

const WHITE = [1, 1, 1];

export class FxBatch {
  constructor(scene, scale) {
    this.k = scale;
    this.n = 0;
    this.pos = new Float32Array(MAX_QUADS * 12);
    this.col = new Float32Array(MAX_QUADS * 12);
    this.uvs = new Float32Array(MAX_QUADS * 8);
    const idx = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) {
      const v = i * 4;
      idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aUv = new THREE.BufferAttribute(this.uvs, 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aCol', this.aCol);
    geo.setAttribute('aUv', this.aUv);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aCol; attribute vec2 aUv;
        varying vec3 vCol; varying vec2 vUv2;
        void main() {
          vCol = aCol; vUv2 = aUv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vCol; varying vec2 vUv2;
        void main() {
          float a = clamp(1.0 - length(vUv2), 0.0, 1.0);
          gl_FragColor = vec4(vCol * a * (0.55 + a * 1.1), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);

    // Particles live in parallel arrays used as a ring buffer
    this.pMax = 900;
    this.p = new Float32Array(this.pMax * 9); // x y vx vy life maxLife size r|g|b packed below
    this.pc = new Float32Array(this.pMax * 3);
    this.pHead = 0;
    this.rings = [];
  }

  begin() { this.n = 0; }

  _v(o, i, x, h, y, c, a, u, v) {
    const p = (o + i) * 3;
    this.pos[p] = x * this.k; this.pos[p + 1] = h; this.pos[p + 2] = y * this.k;
    this.col[p] = c[0] * a; this.col[p + 1] = c[1] * a; this.col[p + 2] = c[2] * a;
    const q = (o + i) * 2;
    this.uvs[q] = u; this.uvs[q + 1] = v;
  }

  /** Soft-edged strip between two world points; widths and alphas may taper. */
  beam(x0, y0, x1, y1, w0, w1, c, a0 = 1, a1 = a0, h = 0.3) {
    if (this.n >= MAX_QUADS) return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.hypot(dx, dy) || 1;
    const px = -dy / d;
    const py = dx / d;
    const o = this.n++ * 4;
    this._v(o, 0, x0 + px * w0, h, y0 + py * w0, c, a0, 0, 1);
    this._v(o, 1, x0 - px * w0, h, y0 - py * w0, c, a0, 0, -1);
    this._v(o, 2, x1 + px * w1, h, y1 + py * w1, c, a1, 0, 1);
    this._v(o, 3, x1 - px * w1, h, y1 - py * w1, c, a1, 0, -1);
  }

  /** Coloured glow with a white-hot core. */
  laser(x0, y0, x1, y1, width, c, a = 1, h = 0.35) {
    this.beam(x0, y0, x1, y1, width * 2.6, width * 2.6, c, a * 0.75, a * 0.75, h);
    this.beam(x0, y0, x1, y1, width * 0.8, width * 0.8, WHITE, a * 0.9, a * 0.9, h);
  }

  dot(x, y, r, c, a = 1, h = 0.35) {
    if (this.n >= MAX_QUADS) return;
    const o = this.n++ * 4;
    this._v(o, 0, x - r, h, y - r, c, a, -1, -1);
    this._v(o, 1, x + r, h, y - r, c, a, 1, -1);
    this._v(o, 2, x - r, h, y + r, c, a, -1, 1);
    this._v(o, 3, x + r, h, y + r, c, a, 1, 1);
  }

  ring(x, y, r, width, c, a = 1, segs = 40, h = 0.12, from = 0, to = Math.PI * 2) {
    let px = x + Math.cos(from) * r;
    let py = y + Math.sin(from) * r;
    for (let i = 1; i <= segs; i++) {
      const t = from + ((to - from) * i) / segs;
      const nx = x + Math.cos(t) * r;
      const ny = y + Math.sin(t) * r;
      this.beam(px, py, nx, ny, width, width, c, a, a, h);
      px = nx; py = ny;
    }
  }

  burst(x, y, color, count, speed = 190, size = 5, life = 0.6) {
    const c = rgb(color);
    for (let i = 0; i < count; i++) {
      const k = this.pHead;
      this.pHead = (k + 1) % this.pMax;
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.25 + Math.random());
      const lf = life * (0.55 + Math.random() * 0.7);
      this.p.set([x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, lf, lf, size * (0.6 + Math.random() * 0.8)], k * 9);
      this.pc.set(c, k * 3);
    }
  }

  shock(x, y, color, radius, life = 0.8) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, c: rgb(color), radius, life, max: life });
  }

  explosion(x, y, size) {
    this.burst(x, y, 0xfff1c2, 14, size * 5, size * 0.22, 0.45);
    this.burst(x, y, 0xf97316, 26, size * 7, size * 0.18, 0.8);
    this.burst(x, y, 0x64748b, 8, size * 3, size * 0.3, 1.1);
    this.shock(x, y, 0xfb923c, size * 4, 0.6);
    this.flash(x, y, size * 3.4, 0xffd9a0, 0.28);
  }

  flash(x, y, radius, color, life) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, c: rgb(color), radius, life, max: life, solid: true });
  }

  update(dt) {
    const drag = Math.exp(-2.2 * dt);
    for (let i = 0; i < this.pMax; i++) {
      const o = i * 9;
      if (this.p[o + 4] <= 0) continue;
      this.p[o + 4] -= dt;
      if (this.p[o + 4] <= 0) continue;
      this.p[o + 2] *= drag; this.p[o + 3] *= drag;
      const x0 = this.p[o];
      const y0 = this.p[o + 1];
      const x = this.p[o] += this.p[o + 2] * dt;
      const y = this.p[o + 1] += this.p[o + 3] * dt;
      const t = this.p[o + 4] / this.p[o + 5];
      const c = this.pc.subarray(i * 3, i * 3 + 3);
      const s = this.p[o + 6];
      // Sparks stretch along their motion
      this.beam(x0 - this.p[o + 2] * 0.04, y0 - this.p[o + 3] * 0.04, x, y, s * 0.4, s, c, 0, t, 0.4);
      this.dot(x, y, s * 1.6, c, t * 0.8, 0.4);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const t = 1 - r.life / r.max;
      if (r.solid) this.dot(r.x, r.y, r.radius * (0.7 + t * 0.6), r.c, (1 - t) * 1.4, 0.5);
      else this.ring(r.x, r.y, r.radius * (1 - (1 - t) ** 3), 9 * (1 - t) + 3, r.c, (1 - t) * 1.1, 44);
    }
  }

  end() {
    this.geo.setDrawRange(0, this.n * 6);
    this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, this.n * 12); this.aPos.needsUpdate = true;
    this.aCol.clearUpdateRanges(); this.aCol.addUpdateRange(0, this.n * 12); this.aCol.needsUpdate = true;
    this.aUv.clearUpdateRanges(); this.aUv.addUpdateRange(0, this.n * 8); this.aUv.needsUpdate = true;
  }
}
