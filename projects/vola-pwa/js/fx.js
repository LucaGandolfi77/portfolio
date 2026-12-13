/* Pooled particles: one Points object, fixed typed arrays, nothing allocated per frame. Additive, so fading = fading to black. */
import * as THREE from './three.js';

function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Particles {
  constructor(scene, max = 320) {
    this.max = max; this.n = 0; this.head = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.rgb = new Float32Array(max * 3); this.drag = new Float32Array(max); this.grav = new Float32Array(max);
    this.life.fill(0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({ size: 1.3, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.scale = 1;            // lowered for reduced motion
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, drag = 1.2, grav = 0) {
    const i = this.head; this.head = (this.head + 1) % this.max;
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.rgb[k] = r; this.rgb[k + 1] = g; this.rgb[k + 2] = b;
    this.life[i] = this.maxLife[i] = life; this.drag[i] = drag; this.grav[i] = grav;
  }
  /** Golden burst when a ring is collected. */
  ring(x, y, z, strength = 1) {
    const n = Math.round(26 * strength * this.scale);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), sp = 8 + Math.random() * 16;
      this.emit(x, y, z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, 1, 0.8 + Math.random() * 0.15, 0.3, 0.6 + Math.random() * 0.4, 2.2, 0);
    }
  }
  /** A soft feather-coloured puff behind the bird. */
  trail(x, y, z, dive) {
    if (this.scale < 1 && Math.random() > this.scale) return;
    this.emit(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.4, z + (Math.random() - 0.5) * 0.6, 0, dive ? 0 : 0.4, 0, dive ? 0.22 : 0.2, dive ? 0.3 : 0.17, dive ? 0.42 : 0.12, dive ? 0.4 : 0.55, 1.8, 0);
  }
  /** Warm sparkles rising inside a thermal. */
  thermal(cx, cy, cz, r) {
    if (this.scale < 1 && Math.random() > this.scale) return;
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    this.emit(cx + Math.cos(a) * d, cy, cz + Math.sin(a) * d, 0, 7 + Math.random() * 6, 0, 1, 0.75, 0.35, 1.6, 0.2, 0);
  }
  /** Dusty burst on the ground. */
  crash(x, y, z) {
    const n = Math.round(30 * this.scale);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 14;
      this.emit(x, y + 0.5, z, Math.cos(a) * sp, 3 + Math.random() * 9, Math.sin(a) * sp, 0.22, 0.17, 0.12, 0.8 + Math.random() * 0.8, 1.6, 14);
    }
  }
  update(dt) {
    let live = false;
    for (let i = 0; i < this.max; i++) {
      const k = i * 3;
      if (this.life[i] <= 0) { this.col[k] = this.col[k + 1] = this.col[k + 2] = 0; continue; }
      live = true;
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.maxLife[i]), dr = Math.exp(-this.drag[i] * dt);
      this.vel[k] *= dr; this.vel[k + 1] = this.vel[k + 1] * dr - this.grav[i] * dt; this.vel[k + 2] *= dr;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.col[k] = this.rgb[k] * f; this.col[k + 1] = this.rgb[k + 1] * f; this.col[k + 2] = this.rgb[k + 2] * f;
    }
    if (live || this._dirty) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; }
    this._dirty = live;
  }
}
