// Particles (one draw call), ground telegraphs, brush trails.
import * as THREE from '../../vendor/three.js';
import { ELEMENTS } from '../data/species.js';

const MAX = 420, CELLS = 8;
const SH = { dot: 0, splat: 1, star: 2, heart: 3, note: 4, leaf: 5, shard: 6, puff: 7 };

function atlas() {
  const S = 64, c = document.createElement('canvas');
  c.width = S * CELLS; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const at = (i, f) => { g.save(); g.translate(i * S + S / 2, S / 2); f(); g.restore(); };
  at(0, () => { const r = g.createRadialGradient(0, 0, 2, 0, 0, 28); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  at(1, () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = 17 + 6 * Math.sin(a * 5) + 4 * Math.sin(a * 3 + 1); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); for (const [x, y, r] of [[22, -18, 4], [-24, 12, 3], [-14, -25, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  at(2, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = i % 2 ? 8 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  at(3, () => { g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-36, -4, -18, -30, 0, -12); g.bezierCurveTo(18, -30, 36, -4, 0, 22); g.fill(); });
  at(4, () => { g.lineWidth = 5; g.beginPath(); g.ellipse(-9, 17, 9, 7, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(-1, 15); g.lineTo(-1, -22); g.quadraticCurveTo(14, -18, 15, -4); g.stroke(); });
  at(5, () => { g.rotate(0.7); g.beginPath(); g.ellipse(0, 0, 9, 25, 0, 0, 7); g.fill(); });
  at(6, () => { g.beginPath(); g.moveTo(0, -26); g.lineTo(12, 4); g.lineTo(3, 24); g.lineTo(-12, 8); g.fill(); });
  at(7, () => { for (const [x, y, r] of [[0, 4, 17], [-14, 8, 11], [14, 8, 12], [-6, -10, 12], [9, -8, 11]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export const elColor = (el) => (el ? ELEMENTS[el].color : '#ff7d8f');

export class Fx {
  constructor(scene, world) {
    this.scene = scene; this.w = world;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.dat = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.par = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    for (const a of [this.pos, this.dat, this.par]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.pos); g.setAttribute('aCol', this.dat); g.setAttribute('aPar', this.par);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: atlas() } },
      vertexShader: 'attribute vec4 aPos, aCol; attribute vec2 aPar; varying vec2 vU; varying vec4 vC; void main(){ vC = aCol; float c = cos(aPar.y), s = sin(aPar.y); vec2 p = mat2(c, s, -s, c) * position.xy * aPos.w; vU = vec2((position.x + 0.5 + aPar.x) / 8.0, position.y + 0.5); vec4 m = viewMatrix * vec4(aPos.xyz, 1.0); m.xy += p; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform sampler2D uT; varying vec2 vU; varying vec4 vC; void main(){ float a = texture2D(uT, vU).a; if (a * vC.a < 0.02) discard; gl_FragColor = vec4(vC.rgb, a * vC.a);\n#include <colorspace_fragment>\n}'
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.list = [];
    this.c = new THREE.Color();
    this.zones = new Map();
    this.zoneGeo = new Map();
    this.trails = [];
  }

  add(o) { if (this.list.length >= MAX) this.list.shift(); this.list.push({ t: 0, life: 0.6, vx: 0, vy: 0, vz: 0, g: 0, s0: 0.2, s1: 0, a: 1, rot: Math.random() * 6.28, spin: 0, drag: 0, sh: 'dot', col: '#fff', ...o }); }

  burst(x, y, z, n, o = {}) {
    const { sp = 3, up = 2, cols = ['#fff'], spread = 0.2, ...r } = o;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.8); this.add({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * spread, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (0.5 + Math.random()), spin: (Math.random() - 0.5) * 8, col: cols[i % cols.length], ...r, life: (r.life || 0.6) * (0.7 + Math.random() * 0.6), s0: (r.s0 || 0.2) * (0.7 + Math.random() * 0.6) }); }
  }

  /** Ground-hugging warning shapes: a filling ink wash. */
  zone(z) {
    let e = this.zones.get(z.key);
    if (!e) {
      const R = 5, A = z.line ? 8 : z.arc ? 14 : 30, pos = [], uv = [], idx = [];
      for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) {
        const f = i / R, k = j / A; let x, zz;
        if (z.line) { const s = (k - 0.5) * 2 * z.line, l = f * z.r; x = z.x + Math.sin(z.yaw) * l + Math.cos(z.yaw) * s; zz = z.z + Math.cos(z.yaw) * l - Math.sin(z.yaw) * s; } else { const a = z.arc ? z.yaw + (k - 0.5) * 2 * z.arc : k * 6.283, r = Math.max(0.05, f) * z.r; x = z.x + Math.sin(a) * r; zz = z.z + Math.cos(a) * r; }
        pos.push(x, this.w.sample(x, zz) + 0.09, zz); uv.push(f, k);
      }
      for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j; idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const c = z.side === 'wild' ? new THREE.Color('#e0304e') : new THREE.Color(elColor(z.el));
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uC: { value: c }, uL: { value: z.line ? 1 : z.arc ? 0.5 : 0 }, uP: { value: z.side === 'wild' ? 1 : 0.5 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float uK, uL, uP; uniform vec3 uC; void main(){ float e = smoothstep(0.93, 0.97, v.x); if (uL > 0.2) e = max(e, max(smoothstep(0.06, 0.03, v.y), smoothstep(0.94, 0.97, v.y))); float f = step(v.x, uK); float h = step(0.5, fract((v.x * 7.0 + v.y * 9.0))); gl_FragColor = vec4(uC, (max(e * 0.95, 0.16 + f * (0.3 + 0.12 * h))) * uP);\n#include <colorspace_fragment>\n}' }));
      m.renderOrder = 3; m.frustumCulled = false;
      this.scene.add(m);
      e = { m };
      this.zones.set(z.key, e);
    }
    e.m.material.uniforms.uK.value = Math.min(1, z.t / z.delay);
    e.seen = true;
    if (z.t > z.delay) e.m.visible = false;
  }

  swing(x, y, z, yaw, k, color) {
    const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [], n = 14, dir = k === 2 ? -1 : 1, tilt = k === 3 ? 1 : 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = (t - 0.5) * 2.5 * dir;
      for (const r of [0.75, 2.05]) {
        if (tilt) { const b = -0.4 + t * 2.1; pos.push(x + Math.sin(yaw) * Math.sin(b) * r, y + 0.7 + Math.cos(b) * r, z + Math.cos(yaw) * Math.sin(b) * r); } else pos.push(x + Math.sin(yaw + a) * r, y + 0.85 + (t - 0.5) * 0.5 * (k === 2 ? 1 : -1), z + Math.cos(yaw + a) * r);
        uv.push(t, r > 1 ? 1 : 0);
      }
      if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float uT; uniform vec3 uC; void main(){ float head = uT * 1.9; float a = smoothstep(head, head - 0.08, v.x) * smoothstep(head - 1.15, head - 0.1, v.x); a *= smoothstep(0.0, 0.35, v.y + 0.25 * sin(v.x * 40.0) * (1.0 - v.y)) * smoothstep(1.02, 0.9, v.y + 0.05 * sin(v.x * 55.0)); gl_FragColor = vec4(mix(uC, vec3(1.0), smoothstep(0.7, 1.0, v.y) * 0.6), a * 0.85);\n#include <colorspace_fragment>\n}' }));
    m.renderOrder = 5; m.frustumCulled = false;
    this.scene.add(m);
    this.trails.push({ m, t: 0, d: 0.3 });
  }

  update(dt) {
    for (const [k, e] of this.zones) { if (!e.seen) { this.scene.remove(e.m); e.m.geometry.dispose(); e.m.material.dispose(); this.zones.delete(k); } e.seen = false; }
    for (const t of this.trails) { t.t += dt; t.m.material.uniforms.uT.value = t.t / t.d; if (t.t > t.d) { this.scene.remove(t.m); t.m.geometry.dispose(); t.m.material.dispose(); } }
    this.trails = this.trails.filter((t) => t.t <= t.d);
    let n = 0;
    for (const p of this.list) {
      p.t += dt;
      if (p.t >= p.life) continue;
      if (p.t < 0) { this.list[n++] = p; this.pos.array[(n - 1) * 4 + 3] = 0; continue; }
      p.vy -= p.g * dt;
      const d = 1 - p.drag * dt;
      p.vx *= d; p.vz *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vx = p.vz = 0; p.spin = 0; }
      const k = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * k, i = n * 4;
      this.pos.array[i] = p.x; this.pos.array[i + 1] = p.y; this.pos.array[i + 2] = p.z; this.pos.array[i + 3] = s;
      this.c.set(p.col);
      this.dat.array[i] = this.c.r; this.dat.array[i + 1] = this.c.g; this.dat.array[i + 2] = this.c.b; this.dat.array[i + 3] = p.a * Math.min(1, (1 - k) * 2.5);
      this.par.array[n * 2] = SH[p.sh]; this.par.array[n * 2 + 1] = p.rot;
      this.list[n++] = p;
    }
    this.list.length = n;
    this.mesh.geometry.instanceCount = n;
    this.pos.needsUpdate = this.dat.needsUpdate = this.par.needsUpdate = true;
  }
}
