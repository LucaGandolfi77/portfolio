/* AssetManager: Blender .glb drop-in with procedural fallbacks.
 * assets/manifest.json says which files exist, so a missing model never costs a 404.
 *   shoes:  assets/models/shoes/{sku}.glb   (zones by material name: upper, overlay, midsole, outsole, lining, laces, accent)
 *   crates: assets/models/crates/{id}.glb   (animated nodes: lid, front, dial_0..2, latch_l, latch_r, door, wheel)
 * Anything that fails to load falls back to the procedural builder, and the game keeps going. */
import { T } from './stage.js';
import { buildShoe, dressGlb } from './shoe.js';

const BASE = new URL('../../assets/', import.meta.url);

export class AssetManager {
  constructor({ catalog, silhouettes, tier }) {
    this.cat = catalog;
    this.sil = silhouettes;
    this.tier = tier;
    this.manifest = { shoes: {}, crates: {}, textures: {} };
    this.gltf = new Map();       // url -> Promise<gltf>
    this.loader = null;
    this.ready = this.loadManifest();
    this.stats = { glb: 0, procedural: 0, failed: 0 };
  }

  async loadManifest() {
    try {
      const res = await fetch(new URL('manifest.json', BASE));
      if (res.ok) this.manifest = { shoes: {}, crates: {}, textures: {}, ...(await res.json()) };
    } catch { /* offline without cache, or no manifest: procedural only */ }
    return this.manifest;
  }

  hasShoe(sku) { return !!this.manifest.shoes?.[sku]; }
  hasCrate(id) { return !!this.manifest.crates?.[id]; }

  load(file) {
    const url = new URL(file, BASE).href;
    if (!this.gltf.has(url)) {
      this.loader ??= new T.GLTFLoader();
      this.gltf.set(url, this.loader.loadAsync(url));
    }
    return this.gltf.get(url);
  }

  /** A fresh shoe group (clone) for a SKU, wearing its colourway and flair. Always resolves. */
  async shoe(sku, { flair = [] } = {}) {
    await this.ready;
    const sneaker = this.cat.get(sku);
    const entry = this.manifest.shoes?.[sku];
    if (entry) {
      try {
        const gltf = await this.load(entry.file);
        const root = gltf.scene.clone(true);
        dressGlb(root, sneaker, flair, this.tier);
        normaliseShoe(root);
        root.userData = { sku, procedural: false };
        if (flair.includes('deadstock')) {
          const proc = buildShoe(sneaker, this.sil.types[sneaker.silhouette], { flair, tier: this.tier });
          const tag = proc.getObjectByName('deadstock-tag');
          if (tag) root.add(tag);
        }
        this.stats.glb++;
        return root;
      } catch (err) {
        this.stats.failed++;
        console.warn(`[assets] ${sku}: ${err?.message ?? err}; using the procedural shoe`);
      }
    }
    this.stats.procedural++;
    return buildShoe(sneaker, this.sil.types[sneaker.silhouette], { flair, tier: this.tier, brandMark: this.cat.brands[sneaker.brand]?.mark });
  }

  /** A crate model, or null when there is no glb (the caller then builds the procedural crate). */
  async crate(id) {
    await this.ready;
    const entry = this.manifest.crates?.[id];
    if (!entry) return null;
    try {
      const gltf = await this.load(entry.file);
      return gltf.scene.clone(true);
    } catch (err) {
      this.stats.failed++;
      console.warn(`[assets] crate ${id}: ${err?.message ?? err}; using the procedural crate`);
      return null;
    }
  }
}

/** Blender shoes are authored at length 1 along +X with the sole on the ground, but be forgiving. */
function normaliseShoe(root) {
  const box = new T.Box3().setFromObject(root);
  const size = box.getSize(new T.Vector3());
  const len = Math.max(size.x, size.z);
  if (len > 0 && Math.abs(len - 1) > 0.05) root.scale.multiplyScalar(1 / len);
  box.setFromObject(root);
  root.position.y -= box.min.y;
  root.traverse((o) => { if (o.isMesh) o.material.side = T.DoubleSide; });
}
