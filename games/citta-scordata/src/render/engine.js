/** Renderer, sky, light of the hour, lamp map, shadow pass, adaptive resolution. */
import { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, DataTexture, WebGLRenderTarget, DepthTexture, Vector3, Vector4, Matrix4, Frustum, NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, HalfFloatType, UnsignedByteType, UnsignedIntType, LessEqualCompare, NoToneMapping, LinearSRGBColorSpace, BackSide } from '../../vendor/three.js';
import { G, COMMON, LIGHT } from './shading.js';
import { clamp, lerp, smooth, Rng } from '../core/math.js';

export const QUALITY = { alta: { px: 2, shadow: 2048, near: 50, fx: 1 }, media: { px: 1.6, shadow: 1024, near: 34, fx: 0.7 }, bassa: { px: 1.15, shadow: 0, near: 22, fx: 0.4 } };

export class Engine {
  constructor(canvas, opt) {
    this.canvas = canvas; this.opt = opt;
    const r = this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false;
    this.scene = new Scene(); this.fx = new Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new PerspectiveCamera(58, 1, 0.12, 420); this.sunCam = new OrthographicCamera(-34, 34, 34, -34, 1, 160); this.casters = new Scene(); this.frustum = new Frustum(); this.pv = new Matrix4();
    G.uDetail.value = detailTexture(); this.makeSky(); this.scale = 1; this.ms = 16; this.setQuality(opt.quality || 'media');
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.lampDirty = true; });
  }

  setQuality(q) {
    this.qName = q; this.q = QUALITY[q]; const s = this.q.shadow; this.shadowRT?.dispose(); this.shadowRT = null;
    if (s) { const d = new DepthTexture(s, s, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; this.shadowRT = new WebGLRenderTarget(s, s, { depthTexture: d, minFilter: NearestFilter, magFilter: NearestFilter }); G.uShadow.value = d; G.uShadowPx.value = 1 / s; } else { const d = new DepthTexture(1, 1, UnsignedIntType); d.compareFunction = LessEqualCompare; const rt = new WebGLRenderTarget(1, 1, { depthTexture: d }); this.r.setRenderTarget(rt); this.r.clear(); this.r.setRenderTarget(null); this.dummyRT = rt; G.uShadow.value = d; }
    G.uShadowOn.value = s ? 1 : 0; this.scale = 1; this.resize();
  }

  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.px) * this.scale); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  /** Keeps the frame rate by giving up pixels first. Returns true when even that is not enough. */
  adapt(ms) { if (this.opt.fixed) return false; this.ms += (Math.min(ms, 80) - this.ms) * 0.04; this.adT = (this.adT || 0) + ms; if (this.adT < 1600) return false; this.adT = 0; if (this.ms > 21 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.1); this.resize(); } else if (this.ms < 17.4 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.05); this.resize(); } return this.ms > 24 && this.scale <= 0.6; }

  makeSky() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    this.sky = new Mesh(g, new ShaderMaterial({ uniforms: { ...G, uInv: { value: new Matrix4() }, uStars: { value: 1 }, uCloud: { value: 0.4 } }, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `${COMMON}${LIGHT} varying vec2 vU; uniform mat4 uInv; uniform float uStars, uCloud;
      void main(){ vec4 q = uInv * vec4(vU, 1.0, 1.0); vec3 d = normalize(q.xyz / q.w - uCam); vec3 c = sky(d);
        float s = dot(d, uSunDir); c += uSunCol * smoothstep(0.9994, 0.9998, s) * 5.0;
        if (d.y > 0.0) { vec2 p = d.xz / (d.y + 0.16); vec2 w = vec2(uTime * 0.004, uTime * 0.0017);
          float n = texture(uDetail, p * 0.045 + w).r * 0.6 + texture(uDetail, p * 0.13 - w * 1.7).r * 0.4; float k = smoothstep(0.62 - uCloud * 0.35, 0.86 - uCloud * 0.2, n) * smoothstep(0.0, 0.16, d.y);
          vec3 cc = mix(uHorizon * 1.15, uSkyCol * 1.4 + uSunCol * 0.18, 0.5) + uSunCol * pow(max(s, 0.0), 6.0) * 0.35;
          vec3 cell = floor(d * 90.0); vec3 fc = fract(d * 90.0) - 0.5; float st = step(0.994, fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 43758.5)) * smoothstep(0.16, 0.0, length(fc)) * smoothstep(0.1, 0.5, d.y); c += st * uStars * uNight * vec3(0.9, 1.0, 1.15) * (1.0 - k) * (0.6 + 0.4 * sin(uTime * 2.0 + cell.x));
          c = mix(c, cc, k * 0.8); }
        c = mix(c, uHorizon, exp(-max(d.y, 0.0) * 9.0) * 0.75) ; c *= uExposure; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(0.4545)) + (hash2(gl_FragCoord.xy) - 0.5) / 200.0, 1.0); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.skyScene = new Scene(); this.skyScene.add(this.sky);
  }

  /** Colours of the hour. Dusk and dawn are the best light, so they last. */
  setHour(h, w) {
    const k = KEYS_OF_DAY; let i = 0; while (i < k.length - 2 && k[i + 1][0] <= h) i++; const a = k[i], b = k[i + 1], t = smooth((h - a[0]) / (b[0] - a[0])), g = w.fog, rain = w.rain;
    const mix = (n, u, s = 1) => { u.value.set(lerp(a[n][0], b[n][0], t) * s, lerp(a[n][1], b[n][1], t) * s, lerp(a[n][2], b[n][2], t) * s); };
    const dull = 1 - rain * 0.65 - g * 0.35; mix(1, G.uSunCol, dull); mix(2, G.uSkyCol, 1 - rain * 0.15); mix(3, G.uGroundCol); mix(4, G.uHorizon, 1 - rain * 0.2); mix(5, G.uZenith, 1 - rain * 0.25);
    const day = h > 6 && h < 19.4, u = day ? (h - 6) / 13.4 : ((h + 24 - 19.4) % 24) / 10.6, el = Math.sin(u * Math.PI) * (day ? 1.05 : 0.85) + 0.16, az = lerp(-1.9, 1.5, u); G.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.8 + 0.12).normalize();
    if (w.under) { G.uSunCol.value.set(0.10, 0.085, 0.06); G.uSkyCol.value.set(0.11, 0.105, 0.10); G.uGroundCol.value.set(0.10, 0.06, 0.03); G.uHorizon.value.set(0.05, 0.036, 0.024); G.uZenith.value.set(0.01, 0.009, 0.008); G.uSunDir.value.set(0.2, 0.95, 0.15).normalize(); G.uNight.value = 1; G.uFog.value.set(0.011, 0.05, 0, 0); G.uWet.value = 0.35; G.uExposure.value = 1.45; return; }
    G.uNight.value = w.night; G.uFog.value.set((lerp(0.0055, 0.034, g) + rain * 0.004) * lerp(0.5, 1, w.night), 0.07, 0, 0); G.uWet.value = w.wet; G.uExposure.value = lerp(a[6], b[6], t); this.sky.material.uniforms.uCloud.value = clamp(0.35 + rain * 0.6 + g * 0.3);
  }

  /** Paints the lamps, seen from above, into one small texture. */
  paintLamps(lamps, bounds) {
    const S = 2, W = Math.ceil((bounds.x1 - bounds.x0) * S), H = Math.ceil((bounds.z1 - bounds.z0) * S);
    if (!this.lampTex || this.lampW !== W) { this.lampW = W; this.lampH = H; this.lampAcc = new Float32Array(W * H * 4); this.lampTex = new DataTexture(new Uint8Array(W * H * 4), W, H, RGBAFormat, UnsignedByteType); this.lampTex.minFilter = this.lampTex.magFilter = LinearFilter; G.uLamps.value = this.lampTex; G.uLampBox.value.set(bounds.x0, bounds.z0, 1 / (W / S), 1 / (H / S)); }
    const A = this.lampAcc; A.fill(0); const B = this.lampTex.image.data, R = 15;
    for (const l of lamps) { const on = l.lit ? 1 : 0, cx = (l.x - bounds.x0) * S, cz = (l.z - bounds.z0) * S, r = R * S, h = l.y + l.h; for (let j = Math.max(0, Math.floor(cz - r)); j < Math.min(H, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(W, cx + r); i++) { const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / S; if (d > R) continue; const f = (1 / (1 + d * d * 0.16)) * (1 - (d / R) ** 2) ** 2, k = (j * W + i) * 4; const c = l.color || WARM; A[k] += f * c[0] * on; A[k + 1] += f * c[1] * on; A[k + 2] += f * c[2] * on; const wgt = f; if (wgt > (this.best?.[k >> 2] || 0)) { (this.best ??= new Float32Array(W * H))[k >> 2] = wgt; A[k + 3] = h; } } }
    this.best?.fill(0); const n = G.uNight.value > 0 ? 1 : 1; for (let k = 0; k < A.length; k += 4) { B[k] = Math.min(255, Math.sqrt(A[k] * n) * 235); B[k + 1] = Math.min(255, Math.sqrt(A[k + 1] * n) * 235); B[k + 2] = Math.min(255, Math.sqrt(A[k + 2] * n) * 235); B[k + 3] = Math.min(255, (A[k + 3] || 4) * 8); }
    this.lampTex.needsUpdate = true;
  }

  render(focus, dt) {
    if (this.lost) return; const r = this.r, cam = this.cam; r.info.reset(); G.uTime.value += dt; cam.updateMatrixWorld(); G.uCam.value.setFromMatrixPosition(cam.matrixWorld); this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pv);
    if (this.shadowRT) {
      const s = this.sunCam, R = this.q === QUALITY.alta ? 40 : 32, d = G.uSunDir.value, px = (R * 2) / this.q.shadow; s.left = s.bottom = -R; s.right = s.top = R; s.updateProjectionMatrix();
      // centre a little ahead of the camera, moving in whole texels so that edges do not crawl
      const f = V.set(0, 0, -1).transformDirection(cam.matrixWorld); const cx = focus.x + f.x * R * 0.45, cz = focus.z + f.z * R * 0.45; s.position.set(cx + d.x * 80, focus.y + d.y * 80, cz + d.z * 80); s.up.set(0, 1, 0); s.lookAt(cx, focus.y, cz); s.updateMatrixWorld();
      const o = V.set(0, 0, 0).applyMatrix4(s.matrixWorldInverse); const ox = o.x - Math.round(o.x / px) * px, oy = o.y - Math.round(o.y / px) * px; s.translateX(ox); s.translateY(oy); s.updateMatrixWorld();
      G.uShadowM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse); r.setRenderTarget(this.shadowRT); r.clear(); r.render(this.casters, s); r.setRenderTarget(null);
    }
    this.sky.material.uniforms.uInv.value.copy(this.pv).invert(); r.clear(); r.render(this.skyScene, cam); r.render(this.scene, cam); r.render(this.fx, cam);
  }
}
const V = new Vector3(), WARM = [1.0, 0.62, 0.27];
// hour, sun, sky light, ground light, horizon, zenith, exposure
const KEYS_OF_DAY = [
  [0, [0.10, 0.15, 0.26], [0.030, 0.044, 0.075], [0.014, 0.018, 0.028], [0.030, 0.042, 0.062], [0.006, 0.011, 0.028], 1.5],
  [5, [0.10, 0.15, 0.26], [0.034, 0.05, 0.082], [0.016, 0.02, 0.03], [0.045, 0.055, 0.075], [0.008, 0.014, 0.035], 1.5],
  [6.6, [1.5, 0.78, 0.42], [0.20, 0.20, 0.26], [0.09, 0.075, 0.07], [0.72, 0.46, 0.34], [0.12, 0.17, 0.30], 1.12],
  [9, [2.1, 1.7, 1.25], [0.36, 0.42, 0.52], [0.17, 0.15, 0.13], [0.66, 0.66, 0.66], [0.16, 0.26, 0.44], 0.95],
  [15, [2.2, 1.85, 1.4], [0.38, 0.44, 0.54], [0.18, 0.16, 0.14], [0.68, 0.68, 0.66], [0.17, 0.28, 0.46], 0.92],
  [18.2, [2.0, 0.95, 0.42], [0.26, 0.23, 0.29], [0.12, 0.09, 0.08], [0.86, 0.48, 0.26], [0.15, 0.17, 0.32], 1.02],
  [19.6, [0.5, 0.24, 0.2], [0.10, 0.10, 0.17], [0.045, 0.04, 0.055], [0.30, 0.18, 0.20], [0.035, 0.045, 0.11], 1.3],
  [21, [0.10, 0.15, 0.26], [0.034, 0.05, 0.085], [0.016, 0.02, 0.032], [0.036, 0.047, 0.072], [0.007, 0.013, 0.034], 1.5],
  [24, [0.10, 0.15, 0.26], [0.030, 0.044, 0.075], [0.014, 0.018, 0.028], [0.030, 0.042, 0.062], [0.006, 0.011, 0.028], 1.5],
];

/** Four tiling noises: soft clouds, blotches, streaks and grain. */
function detailTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), r = new Rng(5), layer = (cells) => { const g = Array.from({ length: cells * cells }, () => r.next()); return (x, y) => { const u = x / N * cells, v = y / N * cells, i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j), q = (p, s) => g[((s + cells) % cells) * cells + (p + cells) % cells]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); }; };
  const A = [4, 8, 16, 32].map(layer), B = [8, 16, 32, 64].map(layer), C = [16, 32, 64, 128].map(layer), sum = (L, x, y) => (L[0](x, y) * 8 + L[1](x, y) * 4 + L[2](x, y) * 2 + L[3](x, y)) / 15, st = (v) => clamp((v - 0.5) * 1.9 + 0.5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; d[k] = st(sum(A, x, y)) * 255; d[k + 1] = st(sum(B, x, y)) * 255; d[k + 2] = st(sum(C, x, y)) * 255; d[k + 3] = r.next() * 255; }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
export { BackSide, Vector4 };
