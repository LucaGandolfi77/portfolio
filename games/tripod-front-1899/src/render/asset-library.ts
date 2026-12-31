import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { markShared } from './dispose.ts';
import { flattenToMesh } from './flatten.ts';

export type AssetName =
  | 'Tripod_Apex_Hood'
  | 'Tripod_Scout_Hood'
  | 'Tripod_Harvester_Hood'
  | 'Tripod_Leg_Upper'
  | 'Tripod_Leg_Lower'
  | 'Martian_Mite'
  | 'Martian_Skimmer'
  | 'Martian_Monolith'
  | 'Martian_RedWeed'
  | 'Martian_PrismPylon'
  | 'Bastion_Martian'
  | 'Citadel_Martian'
  | 'Coalition_Fusilier'
  | 'Coalition_Hound'
  | 'Coalition_Lancer'
  | 'Landship_Mk4'
  | 'Zeppelin_Gunboat'
  | 'Coalition_Valkyrie'
  | 'Coalition_TeslaTower'
  | 'Coalition_Mortar'
  | 'Bastion_Coalition'
  | 'Citadel_Coalition'
  | 'HMS_ThunderChild'
  | 'Bridge_Span'
  | 'Bridge_Rubble'
  | 'Relay_Tower'
  | 'Prop_VictorianHouse'
  | 'Prop_PineTree'
  | 'Prop_CornerPlaque';

/**
 * Loads and caches the Blender-authored `tripod_kit.glb` miniature library.
 * Clones individual named miniatures cleanly with shadow flags enabled.
 */
export class AssetLibrary {
  private readonly prototypes = new Map<string, THREE.Object3D>();
  private readonly listeners = new Set<() => void>();
  private loaded = false;

  get isReady(): boolean {
    return this.loaded;
  }

  load(url = './models/tripod_kit.glb'): void {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        for (const child of [...gltf.scene.children]) {
          child.position.set(0, 0, 0);
          child.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              markShared(obj.geometry); // every clone reuses the prototype's buffers
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.frustumCulled = true;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m instanceof THREE.MeshStandardMaterial) {
                  m.envMapIntensity = m.metalness > 0.45 ? 1.15 : 0.32;
                  if (m.emissiveIntensity > 0) {
                    m.emissiveIntensity = Math.min(2.4, m.emissiveIntensity);
                  }
                }
              }
            }
          });
          child.removeFromParent();
          const flat = flattenToMesh(child);
          if (flat) markShared(flat.geometry);
          this.prototypes.set(child.name, flat ?? child);
        }
        this.loaded = true;
        for (const cb of this.listeners) cb();
      },
      undefined,
      () => {
        // Optional fallback if GLB fails to load in headless/unit environments
      },
    );
  }

  onLoaded(cb: () => void): () => void {
    if (this.loaded) {
      cb();
      return () => {};
    }
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  has(name: AssetName): boolean {
    return this.prototypes.has(name);
  }

  clone(name: AssetName): THREE.Object3D | null {
    const proto = this.prototypes.get(name);
    if (!proto) return null;
    const cloned = proto.clone(true);
    cloned.position.set(0, 0, 0);
    return cloned;
  }
}
