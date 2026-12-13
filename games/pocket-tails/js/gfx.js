/* Pocket Tails: rendering helpers. Soft pastel toon look: stepped lighting, coat shader driven by vertex-colour masks, inverted-hull outlines,
   blob shadows (no shadow maps: cheap on phones) and a pooled particle system (hearts, bubbles, sparkles...) with no per-frame allocation. */
import * as THREE from '../../_vendor/three.module.js';

export { THREE };

/* ---- renderer ---------------------------------------------------------------------------------------------------------------- */
export const QUALITY = { low: { dpr: 1, aa: false, particles: 96 }, medium: { dpr: 1.5, aa: false, particles: 160 }, high: { dpr: 2, aa: true, particles: 220 } };

export function createRenderer(canvas, qualityKey = 'high') {
  const q = QUALITY[qualityKey] || QUALITY.high;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  } catch (e) { return null; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xfde7d8, 1);
  renderer.shadowMap.enabled = false;
  return renderer;
}

/* ---- toon ramp --------------------------------------------------------------------------------------------------------------- */
let _ramp = null;
export function toonRamp() {
  if (_ramp) return _ramp;
  const data = new Uint8Array([150, 195, 232, 255]);               // 4 soft steps: never too dark, it should feel like a picture book
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  _ramp = t; return t;
}

const _mats = new Map();
export function toon(color, opts = {}) {
  const key = color + '|' + (opts.vc ? 1 : 0) + (opts.emissive || '') + (opts.opacity ?? '') + (opts.side || '');
  if (_mats.has(key)) return _mats.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: toonRamp(), vertexColors: !!opts.vc });
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.ei ?? 0.6; }
  if (opts.opacity !== undefined && opts.opacity < 1) { m.transparent = true; m.opacity = opts.opacity; m.depthWrite = false; }
  if (opts.side === 'double') m.side = THREE.DoubleSide;
  _mats.set(key, m);
  return m;
}

/* ---- the coat shader: base / pattern / cream colours mixed with vertex-colour masks --------------------------------------------- */
const NOISE = `
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i+vec3(0,0,0)),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export function coatMaterial(coat, pattern = 0) {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp(), vertexColors: true });
  const u = {
    uBase: { value: new THREE.Color(coat.base) }, uPatch: { value: new THREE.Color(coat.patch) }, uCream: { value: new THREE.Color(coat.cream || '#ffffff') },
    uPattern: { value: pattern }, uDirty: { value: 0 }, uGlow: { value: 0 },
  };
  m.userData.coat = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj; uniform vec3 uBase, uPatch, uCream; uniform float uPattern, uDirty, uGlow;\n${NOISE}`)
      .replace('#include <color_fragment>', `
        vec3 mk = vColor.rgb;
        #ifdef USE_COLOR_ALPHA
        float bakeAO = mix(0.58, 1.0, vColor.a);
        #else
        float bakeAO = 1.0;
        #endif
        vec3 p = vObj;
        vec3 col = uBase;
        float pat = 0.0;
        if (uPattern > 0.5 && uPattern < 1.5) { float s = sin(p.z * 38.0 + vn(p * 9.0) * 2.4) * 0.5 + 0.5; float legs = sin(p.y * 62.0 + vn(p * 7.0) * 1.5) * 0.5 + 0.5; pat = smoothstep(0.62, 0.7, mix(legs, s, smoothstep(0.26, 0.34, p.y))) * 0.9; }
        else if (uPattern > 1.5 && uPattern < 2.5) { float n = vn(p * 5.5 + 3.0); pat = smoothstep(0.5, 0.56, n); float n2 = vn(p * 7.0 + 11.0); col = mix(col, uPatch * 0.32, smoothstep(0.66, 0.72, n2) * 0.95); }
        else if (uPattern > 2.5 && uPattern < 3.5) { pat = smoothstep(0.35, 0.8, mk.r); }
        else if (uPattern > 3.5 && uPattern < 4.5) { pat = smoothstep(0.62, 0.66, vn(p * 8.0 + 1.7)); }
        else if (uPattern > 5.5 && uPattern < 6.5) { float n = vn(p * 4.0); pat = smoothstep(0.42 + n * 0.14, 0.5 + n * 0.14, mk.b) * 0.95; }
        else if (uPattern > 6.5) { float n = vn(vec3(p.x * 34.0, p.y * 12.0, p.z * 34.0)); pat = smoothstep(0.55, 0.7, n) * 0.55; }
        col = mix(col, uPatch, pat);
        float cr = (uPattern > 4.5 && uPattern < 5.5) ? smoothstep(0.08, 0.3, mk.g) : smoothstep(0.35, 0.7, mk.g);
        col = mix(col, uCream, cr);
        col = mix(col, col * vec3(0.78, 0.72, 0.66), uDirty);
        diffuseColor.rgb *= col * bakeAO;
      `)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * vec3(1.0, 0.55, 0.7);\ntotalEmissiveRadiance += vec3(1.0, 0.84, 0.72) * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0) * 0.14;      // a soft warm rim so the fur glows at its edges');
  };
  m.customProgramCacheKey = () => 'coat';
  return m;
}
export function setCoat(mat, coat, pattern) {
  const u = mat.userData.coat; if (!u) return;
  u.uBase.value.set(coat.base); u.uPatch.value.set(coat.patch); u.uCream.value.set(coat.cream || '#ffffff'); u.uPattern.value = pattern;
}

/* inverted-hull outline: the mesh drawn again, slightly fattened along its normals, in a warm dark colour */
export function outlineMaterial(color = '#6b4a4a', width = 0.0075) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'outline' + width;
  return m;
}

/* ---- blob shadow ------------------------------------------------------------------------------------------------------------- */
let _blobTex = null;
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(70,40,50,0.55)'); grd.addColorStop(0.6, 'rgba(70,40,50,0.25)'); grd.addColorStop(1, 'rgba(70,40,50,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c); _blobTex.colorSpace = THREE.SRGBColorSpace;
  return _blobTex;
}
export function blobShadow(w = 0.8, d = 1.0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1; m.matrixAutoUpdate = true;
  return m;
}

/* ---- particles --------------------------------------------------------------------------------------------------------------- */
export const PT = { heart: 0, bubble: 1, spark: 2, drop: 3, foam: 4, note: 5, star: 6, leaf: 7 };
let _atlas = null;
function particleAtlas() {
  if (_atlas) return _atlas;
  const S = 64, N = 8, c = document.createElement('canvas'); c.width = S * N; c.height = S;
  const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round';
  const at = (i) => { g.save(); g.translate(i * S + S / 2, S / 2); };
  // heart
  at(0); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-34, -2, -18, -26, 0, -10); g.bezierCurveTo(18, -26, 34, -2, 0, 22); g.fill(); g.restore();
  // bubble
  at(1); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-9, -9, 5, 0, 7); g.fill(); g.restore();
  // sparkle (4-point star)
  at(2); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
  // droplet
  at(3); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(22, 2, 18, 22, 0, 22); g.bezierCurveTo(-18, 22, -22, 2, 0, -24); g.fill(); g.restore();
  // foam (soft blob)
  at(4); { const gr = g.createRadialGradient(0, 0, 4, 0, 0, 28); gr.addColorStop(0, '#fff'); gr.addColorStop(0.75, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); } g.restore();
  // note
  at(5); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-6, 14, 11, 8, -0.4, 0, 7); g.fill(); g.fillRect(2, -24, 5, 38); g.beginPath(); g.moveTo(7, -24); g.quadraticCurveTo(24, -16, 20, 0); g.quadraticCurveTo(16, -10, 7, -10); g.fill(); g.restore();
  // star (5 point)
  at(6); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
  // leaf
  at(7); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-22, 14); g.quadraticCurveTo(-18, -22, 22, -22); g.quadraticCurveTo(24, 16, -22, 14); g.fill(); g.restore();
  _atlas = new THREE.CanvasTexture(c); _atlas.colorSpace = THREE.SRGBColorSpace; _atlas.minFilter = THREE.LinearFilter; _atlas.generateMipmaps = false;
  return _atlas;
}

export class Particles {
  constructor(max = 200) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.type = new Float32Array(max); this.alpha = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.grav = new Float32Array(max); this.grow = new Float32Array(max); this.baseSize = new Float32Array(max); this.drag = new Float32Array(max);
    this.alive = new Uint8Array(max); this.cursor = 0;
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.aType = new THREE.BufferAttribute(this.type, 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aSize', this.aSize); g.setAttribute('aType', this.aType); g.setAttribute('aAlpha', this.aAlpha);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: particleAtlas() }, uScale: { value: 600 } },
      vertexShader: `attribute vec3 aCol; attribute float aSize; attribute float aType; attribute float aAlpha; varying vec3 vC; varying float vA; varying float vT; uniform float uScale;
        void main(){ vC = aCol; vA = aAlpha; vT = aType; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(0.2, -mv.z); }`,
      fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying float vA; varying float vT;
        void main(){ vec2 uv = vec2((gl_PointCoord.x + vT) / 8.0, 1.0 - gl_PointCoord.y); vec4 t = texture2D(uMap, uv); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * (vT < 1.5 && vT > 0.5 ? 1.0 : 1.0), a); }`,
    });
    this.points = new THREE.Points(g, this.material); this.points.frustumCulled = false; this.points.renderOrder = 10;
    g.setDrawRange(0, 0);
  }
  setViewport(h, fov) { this.material.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)); }
  /** Emits one particle. color is a THREE.Color or hex number. */
  emit(type, x, y, z, vx, vy, vz, color, size, life, grav = 0, grow = 0, drag = 0) {
    let i = -1;
    for (let k = 0; k < this.max; k++) { const j = (this.cursor + k) % this.max; if (!this.alive[j]) { i = j; break; } }
    if (i < 0) i = this.cursor; this.cursor = (i + 1) % this.max;
    const o = i * 3; this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z; this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    _c.set(color); this.col[o] = _c.r; this.col[o + 1] = _c.g; this.col[o + 2] = _c.b;
    this.type[i] = type; this.baseSize[i] = size; this.size[i] = size; this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav; this.grow[i] = grow; this.drag[i] = drag; this.alpha[i] = 1; this.alive[i] = 1;
  }
  burst(type, x, y, z, n, color, size = 0.14, spread = 1, life = 1.1, up = 1.2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = (0.3 + Math.random() * 0.7) * spread;
      this.emit(type, x, y, z, Math.cos(a) * s * 0.6, up * (0.6 + Math.random() * 0.8), Math.sin(a) * s * 0.6, color, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6), -0.2, 0.0, 0.3);
    }
  }
  update(dt) {
    let hi = -1;
    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alive[i] = 0; this.alpha[i] = 0; this.size[i] = 0; continue; }
      const o = i * 3, k = 1 - Math.min(1, this.drag[i] * dt);
      this.vel[o] *= k; this.vel[o + 2] *= k; this.vel[o + 1] = this.vel[o + 1] * k + this.grav[i] * dt;
      this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
      const t = 1 - this.life[i] / this.maxLife[i];
      this.alpha[i] = t < 0.12 ? t / 0.12 : Math.min(1, (1 - t) * 3);
      this.size[i] = this.baseSize[i] * (1 + this.grow[i] * t) * (t < 0.1 ? 0.4 + t * 6 : 1);
      hi = i;
    }
    this.points.geometry.setDrawRange(0, hi + 1);
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = this.aType.needsUpdate = this.aAlpha.needsUpdate = true;
  }
  clear() { this.alive.fill(0); }
}
const _c = new THREE.Color();

/* ---- misc helpers ------------------------------------------------------------------------------------------------------------ */
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * (1 - Math.exp(-k * dt)); }
/** Frees what a removed pet holds on the GPU: every skinned mesh keeps a bone texture, and materials are per pet. Geometry is shared with the loaded model, so it stays. */
export function disposePet(root) {
  root.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.userData.shared) m.dispose();
  });
}
export function disposeTree(o) { o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); }
