/* One WebGL renderer for every 3D moment. A "controller" owns a scene + camera while it is active. */
import * as T from '../../vendor/three.js';
import { TIERS, AutoQuality, initialTier } from './quality.js';

export { T };

export class Stage {
  constructor(canvas, { tier = 'auto' } = {}) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);
    const mobile = matchMedia('(pointer: coarse)').matches;
    const start = tier === 'auto' ? initialTier({ cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, width: innerWidth, mobile }) : tier;
    this.auto = new AutoQuality(start);
    this.auto.locked = tier !== 'auto';
    this.quality = TIERS[start];
    this.ctrl = null;
    this.running = false;
    this.last = 0;
    this.fps = 60;
    this.listeners = new Set();
    this.envMap = makeEnv(this.renderer);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.loop = this.loop.bind(this);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.last = performance.now(); });
  }

  setTier(name) {
    if (name === 'auto') { this.auto.locked = false; return; }
    this.auto.locked = true;
    this.auto.set(name);
    this.applyTier(name);
  }

  applyTier(name) {
    this.quality = TIERS[name];
    this.resize();
    for (const fn of this.listeners) fn(this.quality);
  }

  onQuality(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality.dpr));
    this.renderer.setSize(w, h, false);
    this.size = { w, h, aspect: w / h };
    this.ctrl?.resize?.(this.size);
  }

  /** Activates a controller: { scene, camera, update(dt, t), resize(size), dispose() } */
  use(ctrl) {
    if (this.ctrl && this.ctrl !== ctrl) this.ctrl.dispose?.();
    this.ctrl = ctrl;
    if (ctrl) {
      ctrl.scene.environment ??= this.envMap;
      ctrl.resize?.(this.size);
      this.start();
    } else {
      this.stop();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    this.renderer.clear();
  }

  loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const ms = now - this.last;
    this.last = now;
    if (document.hidden || !this.ctrl) return;
    const dt = Math.min(0.05, ms / 1000);
    this.fps += (1000 / Math.max(1, ms) - this.fps) * 0.05;
    const changed = this.auto.sample(ms);
    if (changed) this.applyTier(changed);
    this.ctrl.update?.(dt, now / 1000);
    this.renderer.render(this.ctrl.scene, this.ctrl.camera);
  }
}

/** A small studio for reflections: soft boxes on a dark room, prefiltered once. */
function makeEnv(renderer) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x1a1a1f);
  const room = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x2a2a30, side: T.BackSide }));
  scene.add(room);
  const panel = (w, h, pos, rot, c, k = 1) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(...pos);
    m.rotation.set(...rot);
    scene.add(m);
  };
  panel(8, 3, [0, 5.8, 0], [Math.PI / 2, 0, 0], 0xffffff, 3.2);
  panel(3, 6, [-9.8, 1, 2], [0, Math.PI / 2, 0], 0xfff1dc, 2.2);
  panel(3, 6, [9.8, 1, -2], [0, -Math.PI / 2, 0], 0xdfefff, 1.8);
  panel(10, 1.2, [0, 0, -9.8], [0, 0, 0], 0xffffff, 1.2);
  panel(20, 20, [0, -5.9, 0], [-Math.PI / 2, 0, 0], 0x0c0c0e, 1);
  const pm = new T.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.04);
  pm.dispose();
  return rt.texture;
}

/** Utility: perspective camera that keeps a target width/height in view on any aspect. */
export function fitCamera(camera, size, { width = 1, height = 1, distance = null } = {}) {
  camera.aspect = size.aspect;
  const vfov = T.MathUtils.degToRad(camera.fov);
  const needH = Math.max(height, width / size.aspect);
  const d = distance ?? needH / 2 / Math.tan(vfov / 2);
  camera.updateProjectionMatrix();
  return d;
}

export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) if (!m.userData?.shared) m.dispose();
  });
}
