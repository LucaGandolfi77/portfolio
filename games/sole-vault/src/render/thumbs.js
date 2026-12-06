/* Side-view renders of every shoe, for card art, binder tiles and the wall.
 * A small second renderer with a transparent background; results are cached as canvases and data URLs. */
import { T } from './stage.js';
import { disposeTree } from './stage.js';

export class Thumbs {
  constructor(assets, envMap) {
    this.assets = assets;
    this.w = 384;
    this.h = 256;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.AgXToneMapping;
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0, 0);
    this.scene = new T.Scene();
    this.scene.environment = envMap ?? null;
    this.scene.add(new T.HemisphereLight(0xffffff, 0x505060, 1.4));
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(0.6, 1.4, 1.6);
    this.scene.add(key);
    this.camera = new T.PerspectiveCamera(22, this.w / this.h, 0.05, 20);
    this.camera.position.set(0.05, 0.42, 2.7);
    this.camera.lookAt(0, 0.15, 0);
    this.cache = new Map();
    this.queue = Promise.resolve();
  }

  key(sku, flair = []) {
    return `${sku}|${[...flair].sort().join(',')}`;
  }

  /** Resolves to { canvas, url } for a SKU. Renders are serialised so they never fight. */
  get(sku, flair = []) {
    const k = this.key(sku, flair);
    if (!this.cache.has(k)) {
      const p = (this.queue = this.queue.then(() => this.render(sku, flair)).catch((e) => { console.warn(e); return null; }));
      this.cache.set(k, p);
    }
    return this.cache.get(k);
  }

  async render(sku, flair) {
    const shoe = await this.assets.shoe(sku, { flair });
    shoe.rotation.y = -0.38;
    shoe.position.x = 0.02;
    this.scene.add(shoe);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(shoe);
    disposeTree(shoe);
    const out = document.createElement('canvas');
    out.width = this.w;
    out.height = this.h;
    out.getContext('2d').drawImage(this.canvas, 0, 0);
    await new Promise((r) => setTimeout(r, 0));
    return { canvas: out, url: out.toDataURL('image/png') };
  }

  forget(sku) {
    for (const k of [...this.cache.keys()]) if (k.startsWith(`${sku}|`)) this.cache.delete(k);
  }
}
