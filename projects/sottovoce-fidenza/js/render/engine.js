/** Renderer, sky, near shadow, and the dial that keeps the picture smooth on a phone. */
import * as T from '../../vendor/three.js';
import { U, SKY_FRAG, SKY_VERT } from './shade.js';
import { daylight, shadeRaster, lampRaster } from './light.js';
import { REGION as R } from '../data/region.js';
const raster = (data, w, h, fmt, filter) => { const t = new T.DataTexture(data, w, h, fmt, T.UnsignedByteType); t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export class Engine {
  constructor(canvas, world, { tier = 1 } = {}) {
    this.world = world; this.tier = tier; this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.toneMapping = T.NoToneMapping; this.r.info.autoReset = false; this.r.sortObjects = true;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 1, 0.08, 2600); this.cam.rotation.order = 'YXZ'; this.casters = []; this.aniso = Math.min(tier ? 8 : 4, this.r.capabilities.getMaxAnisotropy());
    const w = world.kw, h = world.kh, n = w * h, g = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { g[i * 2] = world.sky[i]; g[i * 2 + 1] = Math.min(255, world.sky[n + i] * 255 / 248); }
    U.uGrid.value = raster(g, w, h, T.RGFormat, T.LinearFilter); this.shade = new Uint8Array(n); U.uShade.value = raster(this.shade, w, h, T.RedFormat, T.LinearFilter); U.uLamp.value = raster(new Uint8Array(4), 1, 1, T.RGBAFormat, T.LinearFilter);
    const s = U.uSurf.value = raster(world.surface, world.gw, world.gh, 1029, T.NearestFilter); s.internalFormat = 'R8UI';   // 1029: RedIntegerFormat
    this.skyU = { ...U, uCloud: { value: 0.3 }, uDisc: { value: 1 } }; this.sky = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: this.skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: T.BackSide, depthWrite: false })); this.sky.frustumCulled = false; this.sky.renderOrder = 5; this.scene.add(this.sky);
    this.shSize = tier > 1 ? 2048 : tier ? 1536 : 1024; const rt = this.shRT = new T.WebGLRenderTarget(this.shSize, this.shSize, { depthBuffer: true }); rt.depthTexture = new T.DepthTexture(this.shSize, this.shSize, T.UnsignedIntType); rt.depthTexture.compareFunction = T.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.LinearFilter; U.uShMap.value = rt.depthTexture; U.uShTex.value.set(1.3 / this.shSize, 1.3 / this.shSize); this.shCam = new T.OrthographicCamera(-40, 40, 40, -40, 1, 260); this.shR = tier ? 36 : 28; U.uShR.value = this.shR;
    this.r.setRenderTarget(rt); this.r.clear(); this.r.setRenderTarget(null);   // at night and in the rain nothing is drawn in it, but the walls still need a valid, empty map
    this.scale = Math.min(devicePixelRatio || 1, tier > 1 ? 2 : tier ? 1.75 : 1.35); this.max = this.scale; this.min = tier ? 0.8 : 0.62; this.ms = 16; this.resize();
  }
  resize(w = innerWidth, h = innerHeight) { this.w = w; this.h = h; this.r.setPixelRatio(this.scale); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  setLamps(l) { U.uLamp.value.dispose(); U.uLamp.value = raster(lampRaster(l), this.world.kw, this.world.kh, T.RGBAFormat, T.LinearFilter); }
  setDay(season, hour, weather) {
    const d = this.day = daylight(season, hour, weather), v = (u, a) => U[u].value.set(...a); v('uSun', d.dir); v('uSunCol', d.sun); v('uZen', d.zen); v('uHor', d.hor); v('uBounce', d.bounce); v('uFog', d.fog); U.uFogD.value = d.fogD; U.uFogH.value = d.fogH; U.uWet.value = d.wet; U.uNight.value = d.night; U.uExp.value = d.exp; U.uSat.value = d.sat; U.uFrost.value = d.frost; U.uGreen.value = d.green; this.skyU.uCloud.value = d.cloud; this.skyU.uDisc.value = d.disc;
    shadeRaster(this.world.sky, d.dir, this.shade); U.uShade.value.needsUpdate = true; this.mirror?.stale(); this.sunny = d.deg > 0.5 && (d.sun[0] > 0.25); return d;
  }
  #shadow(x, y, z, hx, hz) {
    if (!this.sunny) { U.uShOn.value = 0; return; } U.uShOn.value = 1; const c = this.shCam, R = this.shR, cx = x + hx * R * 0.55, cz = z + hz * R * 0.55, s = U.uSun.value; c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix();
    c.position.set(cx + s.x * 130, s.y * 130, cz + s.z * 130); c.up.set(0, 1, 0); if (Math.abs(s.y) > 0.98) c.up.set(0, 0, 1); c.lookAt(cx, 0, cz); c.updateMatrixWorld(true);
    const q = new T.Vector3(0, 0, 0).applyMatrix4(c.matrixWorldInverse), t = 2 * R / this.shSize, ox = q.x - Math.round(q.x / t) * t, oy = q.y - Math.round(q.y / t) * t; c.position.addScaledVector(new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0), ox).addScaledVector(new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1), oy); c.updateMatrixWorld(true);
    U.uShC.value.set(cx, 0, cz); U.uShMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const swap = [], hide = []; this.scene.traverse((o) => { if (!o.isMesh || !o.visible) return; const m = o.userData.depth || this.depthFor?.(o); if (m) { swap.push([o, o.material]); o.material = m; } else { hide.push(o); o.visible = false; } });
    const keep = U.uShMap.value; U.uShMap.value = null; this.r.setRenderTarget(this.shRT); this.r.clear(); this.r.render(this.scene, c); this.r.setRenderTarget(null); U.uShMap.value = keep; for (const [o, m] of swap) o.material = m; for (const o of hide) o.visible = true;
  }
  render(x, z, h) { this.r.info.reset(); U.uRich.value = this.tier ? 1 : 0; this.#shadow(x, 0, z, Math.sin(h), -Math.cos(h)); this.mirror?.update(x, z); this.r.render(this.scene, this.cam); }
  /** Keeps the frame time in check by changing the resolution, never the town. If a smaller picture does not help
   *  (a phone saving battery holds everything at 30), the sharp one comes back and we stop trying for a while. */
  pace(dt) {
    if (dt > 0.25) return; this.ms += (dt * 1000 - this.ms) * 0.04; this.since = (this.since || 0) + dt; if (this.since < 1.6) return; this.since = 0; if (this.hold > 0) { this.hold--; return; }
    let to = this.scale; if (this.ms > 21) {
      const d = this.drop ||= { ms: this.ms, scale: this.scale, n: 0 }; if (d.n && this.ms < d.ms * 0.94) { d.ms = this.ms; d.n = 0; }
      if (d.n >= 3) { to = d.scale; this.drop = null; this.capped = true; this.hold = 40; } else { d.n++; to = Math.max(this.min, this.scale * 0.88); }
    } else { this.drop = null; this.capped = false; if (this.ms < 17.3) to = Math.min(this.max, this.scale * 1.06); }
    if (Math.abs(to - this.scale) > 0.02) { this.scale = to; this.resize(this.w, this.h); }
  }
  dispose() { this.r.dispose(); }
}
void R;
