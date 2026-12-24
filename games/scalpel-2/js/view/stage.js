/* Renderer, camera, light and quality control. Knows nothing about surgery. */
import * as T from '../../vendor/three.js';
import { clamp } from '../sim/geom.js';

const TILT = .30; // camera leans back: depth is visible, distances stay readable

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.0;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x06171c);
    this.cam = new T.PerspectiveCamera(26, 1, .5, 30);
    this.focus = { x: 0, y: 0, zoom: 1 }; this.goal = { x: 0, y: 0, zoom: 1 }; this.sway = { x: 0, y: 0, r: 0 };
    this.ins = { top: 96, bottom: 190, left: 0, right: 0 };
    this.quality = 1; this.maxDpr = 2; this.times = []; this.ray = new T.Raycaster(); this.v = new T.Vector3(); this.v2 = new T.Vector2();
    this.lights(); this.environment(); this.resize();
  }
  lights() {
    const s = this.scene;
    this.key = new T.SpotLight(0xfff0dc, 95, 14, .42, .55, 1.7);
    this.key.position.set(-1.7, 2.1, 5.2); this.key.target.position.set(0, 0, 0); this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.camera.near = 3; this.key.shadow.camera.far = 9; this.key.shadow.bias = -.0012; this.key.shadow.normalBias = .012; this.key.shadow.radius = 3;
    this.fill = new T.HemisphereLight(0xbfe6ee, 0x9a5a44, 1.15); this.fill.position.set(0, 0, 1);
    this.rim = new T.DirectionalLight(0xe6dccb, .8); this.rim.position.set(2.5, -1.5, 2.2);
    this.lamp = new T.SpotLight(0xffe2b8, 0, 9, .17, .75, 1.4); this.lamp.position.set(0, -.6, 4.2);
    s.add(this.key, this.key.target, this.fill, this.rim, this.lamp, this.lamp.target);
    this.base = { key: 95, fill: 1.05, rim: .75, env: .55 };
  }
  /** Small studio for wet highlights: two soft lamps in a dark teal room. */
  environment() {
    const s = new T.Scene(); s.background = new T.Color(0x3a5a60);
    const card = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    card(0xfff1dd, 9, -2, 2.4, 5, 1.6, 1.6); card(0xfff1dd, 5, 1.6, 3.4, 4.4, .9, .9); card(0x5fc4d8, 1.6, 5, -1, 2, 2, 5); card(0x2f6f7c, 1.2, -5, -1, 1, 3, 6); card(0x27545c, .8, 0, -6, 1, 9, 3); card(0xe8f4f2, 1.5, 0, -3.4, 5, 5, 2.4); card(0x9fc6cc, .7, 0, 0, -5, 9, 9);
    const p = new T.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, .03).texture; this.scene.environmentIntensity = .55; p.dispose();
  }
  /** k: 0 full theatre light … 1 blackout with a hand lamp */
  darkness(k, x, y, lamp = 1) {
    this.key.intensity = this.base.key * (1 - k * .985); this.fill.intensity = this.base.fill * (1 - k * .93); this.rim.intensity = this.base.rim * (1 - k * .85); this.scene.environmentIntensity = this.base.env * (1 - k * .9);
    this.lamp.intensity = 60 * k * lamp; this.lamp.target.position.set(x, y, -.2); this.lamp.position.set(x * .5, y * .5 - .7, 4.2);
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.maxDpr) * this.quality); this.r.setSize(w, h, false); this.frame(0, true);
  }
  setInsets(o) { Object.assign(this.ins, o); this.frame(0, true); }
  frame(dt, snap) {
    const f = this.focus, g = this.goal, k = snap ? 1 : 1 - Math.exp(-dt * 3.2);
    for (const q of ['x', 'y', 'zoom']) f[q] += (g[q] - f[q]) * k;
    const { w, h, ins } = this, pw = w - ins.left - ins.right, ph = h - ins.top - ins.bottom;
    // the play area must hold 1.96 × 1.9 field units
    const upp = Math.max(1.96 / pw, 1.92 / ph) / f.zoom; // units per css pixel at z=0
    const half = Math.tan(this.cam.fov * Math.PI / 360), D = upp * h / 2 / half;
    this.upp = upp; this.cam.aspect = w / h;
    const ox = (ins.left - ins.right) / 2, oy = (ins.top - ins.bottom) / 2;
    this.cam.setViewOffset(w, h, -ox, -oy, w, h);
    const s = this.sway;
    this.cam.position.set(f.x + s.x, f.y - Math.sin(TILT) * D + s.y, Math.cos(TILT) * D);
    this.cam.up.set(Math.sin(s.r), Math.cos(s.r), 0); this.cam.lookAt(f.x + s.x * .55, f.y + s.y * .55, 0);
    this.cam.near = D * .4; this.cam.far = D * 2.2; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  /** Screen pixels → field coordinates on the plane z. */
  toField(px, py, z = 0) {
    this.v2.set(px / this.w * 2 - 1, -(py / this.h) * 2 + 1); this.ray.setFromCamera(this.v2, this.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (z - o.z) / d.z; return { x: o.x + d.x * t, y: o.y + d.y * t };
  }
  toScreen(x, y, z = 0) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h }; }
  render() { this.r.render(this.scene, this.cam); }
  /** Adaptive resolution: drop when frames are late, recover slowly. */
  measure(ms) {
    this.times.push(ms); if (this.times.length < 50) return;
    const a = this.times.sort((x, y) => x - y), p = a[Math.floor(a.length * .7)]; this.times = []; this.p70 = p;
    let q = this.quality; if (p > 21) q -= .12; else if (p < 17.4 && q < 1) { this.good = (this.good || 0) + 1; if (this.good > 6) { this.good = 0; q += .08; } }
    q = clamp(q, .5, 1); if (Math.abs(q - this.quality) > .01) { this.quality = q; if (q < .7 && this.key.shadow.mapSize.x > 512) { this.key.shadow.mapSize.set(512, 512); this.key.shadow.map?.dispose(); this.key.shadow.map = null; } this.resize(); }
  }
}
