/* AssetManager: hot-swappable .glb models with procedural fallbacks.
 *   assets/models/airships/{skiff_corsair,frigate_gale,cruiser_tesla,battlecruiser_tempest,dreadnought_sovereign,monitor_bastion,carrier_halcyon,leviathan_colossus}.glb
 *   assets/models/airships/{destroyer_kestrel,lcruiser_marlin,hcruiser_warden,battleship_monarch}.glb   (Naval Command)
 *   assets/models/turrets/{turret_flak,turret_twin,turret_triple,turret_quad,tesla_coil,gatling,turret_n1,turret_n2,turret_n3,turret_n4}.glb
 *   assets/models/islands/{island_a,island_b,island_c}.glb
 * Drop a new file over an old one and call assets.reload() (or press F9 in game): ships are rebuilt in place.
 * Hardpoint nodes: mount_turret_N, mount_tesla_1, mount_gatling_N, chimney_N, figurehead_1, propeller_left, propeller_right. */
import * as T from '../../vendor/three.js';
import { fallbackShip, fallbackTurret, fallbackIsland } from './fallback.js';
import { MATS } from './materials.js';

const BASE = new URL('../../assets/models/', import.meta.url).href;
export const MANIFEST = {
  ship: { skiff: 'airships/skiff_corsair', frigate: 'airships/frigate_gale', cruiser: 'airships/cruiser_tesla', battlecruiser: 'airships/battlecruiser_tempest', dread: 'airships/dreadnought_sovereign', monitor: 'airships/monitor_bastion', colossus: 'airships/leviathan_colossus', carrier: 'airships/carrier_halcyon', destroyer: 'airships/destroyer_kestrel', lcruiser: 'airships/lcruiser_marlin', hcruiser: 'airships/hcruiser_warden', battleship: 'airships/battleship_monarch', zeppelin: 'airships/dreadnought_sovereign' },
  turret: { turret_flak: 'turrets/turret_flak', turret_twin: 'turrets/turret_twin', turret_triple: 'turrets/turret_triple', turret_quad: 'turrets/turret_quad', tesla_coil: 'turrets/tesla_coil', gatling: 'turrets/gatling', turret_n1: 'turrets/turret_n1', turret_n2: 'turrets/turret_n2', turret_n3: 'turrets/turret_n3', turret_n4: 'turrets/turret_n4' },
  island: { 0: 'islands/island_a', 1: 'islands/island_b', 2: 'islands/island_c' }
};
export const TURRET_FOR = { skiff: 'turret_flak', frigate: 'turret_flak', cruiser: 'turret_twin', battlecruiser: 'turret_twin', dread: 'turret_triple', monitor: 'turret_quad', colossus: 'turret_triple', carrier: 'turret_twin', destroyer: 'turret_n1', lcruiser: 'turret_n2', hcruiser: 'turret_n3', battleship: 'turret_n4', zeppelin: 'turret_flak' };

export class AssetManager {
  constructor() {
    this.loader = new T.GLTFLoader();
    this.models = new Map();          // path -> root Object3D from a glb
    this.version = 0;                 // bumps on every (re)load so views know to rebuild
    this.status = {};                 // path -> 'glb' | 'fallback'
    this.listeners = new Set();
  }

  paths() { return [...Object.values(MANIFEST.ship), ...Object.values(MANIFEST.turret), ...Object.values(MANIFEST.island)].filter((p, i, a) => a.indexOf(p) === i); }

  async loadOne(path, bust) {
    try {
      const gltf = await this.loader.loadAsync(`${BASE}${path}.glb${bust ? '?v=' + Date.now() : ''}`);
      const root = gltf.scene.children[0] || gltf.scene;
      root.traverse(o => { if (o.isMesh) { o.frustumCulled = true; if (o.material) o.material.side = T.DoubleSide; } });
      this.models.set(path, root);
      this.status[path] = 'glb';
    } catch (e) { this.models.delete(path); this.status[path] = 'fallback'; }
  }

  async load() { await Promise.all(this.paths().map(p => this.loadOne(p, false))); this.version++; this.emit(); }
  async reload() { await Promise.all(this.paths().map(p => this.loadOne(p, true))); this.version++; this.emit(); }
  emit() { for (const f of this.listeners) f(this.version); }
  glbCount() { return Object.values(this.status).filter(s => s === 'glb').length; }

  _clone(path, fb) {
    const m = this.models.get(path);
    if (!m) return fb();
    return m.clone(true);
  }
  ship(cls) { return this._clone(MANIFEST.ship[cls], () => fallbackShip(cls)); }
  turret(name) { return this._clone(MANIFEST.turret[name], () => fallbackTurret(name)); }
  island(kind) { return this._clone(MANIFEST.island[kind % 3], () => fallbackIsland(kind % 3)); }
}

/* Find a named node anywhere in a model. */
export function node(root, name) { let f = null; root.traverse(o => { if (!f && o.name === name) f = o; }); return f; }
export function nodes(root, prefix) { const out = []; root.traverse(o => { if (o.name.startsWith(prefix)) out.push(o); }); return out.sort((a, b) => a.name.localeCompare(b.name)); }
export { MATS };
