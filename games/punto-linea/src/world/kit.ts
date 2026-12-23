import * as THREE from "three";

/**
 * Loads the Blender diorama kit (blender/build_kit.py →
 * public/models/kit-punto-linea.glb, meshopt-compressed). If the GLB is
 * missing or fails, World builds its procedural fallback and the game
 * keeps working offline.
 */
let template: THREE.Object3D | null = null;
let loading: Promise<boolean> | null = null;
let disabled = false;

export type KitState = "loading" | "loaded" | "fallback";

function setDataset(state: KitState): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.puntoLineaKit = state;
  }
}

export function isKitLoaded(): boolean {
  return template !== null;
}

export function getKitTemplate(): THREE.Object3D | null {
  return template;
}

export function cloneKit(): THREE.Group | null {
  if (!template) return null;
  const clone = template.clone(true);
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry = child.geometry.clone();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      child.material = materials.length === 1 ? materials[0] : materials.map((m) => m);
      child.castShadow = true;
      child.receiveShadow = true;
      // Enable baked AO vertex colours when present.
      if (child.geometry.getAttribute("color")) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.vertexColors = true;
            mat.needsUpdate = true;
          }
        }
      }
    }
  });
  return clone as THREE.Group;
}

export function lockKitFallback(): void {
  disabled = true;
  setDataset("fallback");
}

export function preloadKit(timeoutMs = 8000): Promise<boolean> {
  if (disabled) return Promise.resolve(false);
  if (template) return Promise.resolve(true);
  if (loading) return loading;
  setDataset("loading");
  loading = (async () => {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/libs/meshopt_decoder.module.js")
      ]);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const url = `${import.meta.env.BASE_URL}models/kit-punto-linea.glb`;
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("kit timeout")), timeoutMs);
      });
      const gltf = await Promise.race([loader.loadAsync(url), timeout]);
      template = gltf.scene;
      template.updateMatrixWorld(true);
      setDataset("loaded");
      return true;
    } catch (error) {
      console.warn("[punto-linea-kit] kit non caricato, uso il diorama procedurale:", error);
      setDataset("fallback");
      loading = null;
      return false;
    }
  })();
  return loading;
}

/** Helpers for material lookup across kit meshes (materials are shared by name). */
export function collectMaterials(root: THREE.Object3D): Map<string, THREE.MeshStandardMaterial> {
  const out = new Map<string, THREE.MeshStandardMaterial>();
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial && mat.name && !out.has(mat.name)) {
        // Clone so runtime emissive tuning does not leak into the template.
        const copy = mat.clone();
        copy.vertexColors = Boolean(child.geometry.getAttribute("color"));
        out.set(mat.name, copy);
      }
    }
  });
  return out;
}
