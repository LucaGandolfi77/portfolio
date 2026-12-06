import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** The three hero props modelled in tools/blender/seta_e_silicio_assets.py. */
export type BlenderModelId = "loom" | "gate" | "tree";

const FILES: Record<BlenderModelId, string> = {
  loom: "silk_loom.glb",
  gate: "lantern_gate.glb",
  tree: "memory_tree.glb"
};

/**
 * Loads the Blender props once and hands out clones. A failed model is not
 * fatal: the procedural props in props.ts remain as the fallback.
 */
export class BlenderAssets {
  private readonly models = new Map<BlenderModelId, THREE.Group>();
  private loading: Promise<void> | null = null;
  private disposed = false;

  get ready(): boolean {
    return this.models.size === Object.keys(FILES).length;
  }

  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const loader = new GLTFLoader();
      const base = new URL("models/", document.baseURI).href;
      await Promise.all(
        (Object.entries(FILES) as Array<[BlenderModelId, string]>).map(async ([id, file]) => {
          try {
            const gltf = await loader.loadAsync(base + file);
            const model = gltf.scene;
            model.traverse((object) => {
              if (!(object instanceof THREE.Mesh)) return;
              object.castShadow = true;
              object.receiveShadow = true;
              const materials = Array.isArray(object.material) ? object.material : [object.material];
              for (const material of materials) {
                if (!material) continue;
                if (material instanceof THREE.MeshStandardMaterial) {
                  material.envMapIntensity = 1;
                  material.emissiveIntensity = Math.max(material.emissiveIntensity || 0, 1.1);
                }
                material.needsUpdate = true;
              }
            });
            if (!this.disposed) this.models.set(id, model);
          } catch (error) {
            console.warn(`[seta] Blender prop non caricato: ${file}`, error);
          }
        })
      );
    })();
    return this.loading;
  }

  get(id: BlenderModelId): THREE.Group | null {
    if (this.disposed) return null;
    const model = this.models.get(id);
    return model ? model.clone(true) : null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const model of this.models.values()) {
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material?.dispose();
      });
    }
    this.models.clear();
  }
}
