/* Shared bits for full-screen scene controllers. */
import { T, disposeTree } from './stage.js';

export class SceneBase {
  constructor({ background = null, fov = 35 } = {}) {
    this.scene = new T.Scene();
    if (background) this.scene.background = new T.Color(background);
    this.camera = new T.PerspectiveCamera(fov, 1, 0.02, 60);
    this.hemi = new T.HemisphereLight(0xffffff, 0x2a2a35, 1.1);
    this.key = new T.DirectionalLight(0xffffff, 2.4);
    this.key.position.set(1.2, 2.4, 3);
    this.scene.add(this.hemi, this.key);
    this.frame = { w: 1, h: 1.2, y: 0, z: 0 };
    this.handlers = [];
    this.disposables = [];
  }

  /** Keep a w × h box (world units, centred at y) in view, leaving room for UI at the bottom. */
  fit(w, h, y = 0, bottomPad = 0.18) {
    this.frame = { w, h, y };
    if (this.size) this.resize(this.size);
  }

  resize(size) {
    this.size = size;
    const { w, h, y } = this.frame;
    this.camera.aspect = size.aspect;
    const vfov = T.MathUtils.degToRad(this.camera.fov);
    const needH = Math.max(h, w / size.aspect);
    const d = needH / 2 / Math.tan(vfov / 2);
    this.camera.position.set(0, y, d);
    this.camera.lookAt(0, y, 0);
    this.camera.updateProjectionMatrix();
  }

  on(el, type, fn, opts) {
    el.addEventListener(type, fn, opts);
    this.handlers.push(() => el.removeEventListener(type, fn, opts));
  }

  /** Normalised device coords for a pointer event. */
  ndc(e) {
    return new T.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  }

  pick(e, objects) {
    const ray = new T.Raycaster();
    ray.setFromCamera(this.ndc(e), this.camera);
    return ray.intersectObjects(objects, true)[0] ?? null;
  }

  dispose() {
    for (const off of this.handlers) off();
    this.handlers = [];
    for (const d of this.disposables) d.dispose?.();
    disposeTree(this.scene);
  }
}

export const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
