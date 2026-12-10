import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type BlenderModelName =
  // Props & nature
  | 'lamp'
  | 'fountain'
  | 'bench'
  | 'vespa'
  | 'bistro_set'
  | 'cinema_camera'
  | 'telescope'
  | 'gnarled_tree'
  | 'cypress'
  | 'stray_cat'
  // Characters & animals
  | 'char_head'
  | 'char_hair_short'
  | 'char_hair_bun'
  | 'char_hair_long'
  | 'char_torso_jacket'
  | 'char_torso_coat'
  | 'char_torso_dress'
  | 'char_hat_fedora'
  | 'char_hat_cap'
  | 'char_hat_beret'
  | 'char_shoe'
  | 'sheep_body'
  | 'dog_body'
  // Architecture & urban/rural elements
  | 'bar_facade'
  | 'palazzo'
  | 'bus_stop'
  | 'dumpster'
  | 'shepherd_tent'
  | 'campfire'
  | 'bicycle'
  | 'bollard'
  | 'milestone'
  // Scene-by-scene full Blender dioramas
  | 'scene_piazza'
  | 'scene_alley'
  | 'scene_park'
  | 'scene_road'
  | 'scene_countryside'
  | 'scene_hill'
  | 'scene_hill_dawn';

const MODEL_NAMES: BlenderModelName[] = [
  'lamp',
  'fountain',
  'bench',
  'vespa',
  'bistro_set',
  'cinema_camera',
  'telescope',
  'gnarled_tree',
  'cypress',
  'stray_cat',
  'char_head',
  'char_hair_short',
  'char_hair_bun',
  'char_hair_long',
  'char_torso_jacket',
  'char_torso_coat',
  'char_torso_dress',
  'char_hat_fedora',
  'char_hat_cap',
  'char_hat_beret',
  'char_shoe',
  'sheep_body',
  'dog_body',
  'bar_facade',
  'palazzo',
  'bus_stop',
  'dumpster',
  'shepherd_tent',
  'campfire',
  'bicycle',
  'bollard',
  'milestone',
  'scene_piazza',
  'scene_alley',
  'scene_park',
  'scene_road',
  'scene_countryside',
  'scene_hill',
  'scene_hill_dawn',
];

const cache = new Map<BlenderModelName, THREE.Group>();
let loadPromise: Promise<void> | null = null;

function prepareScene(root: THREE.Group): THREE.Group {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.flatShading = false;
      }
    }
  });
  return root;
}

export async function preloadBlenderModels(
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return;
  }
  if (loadPromise) return loadPromise;

  const loader = new GLTFLoader();
  let loaded = 0;
  const total = MODEL_NAMES.length;

  loadPromise = Promise.all(
    MODEL_NAMES.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(`./assets/models/${name}.glb`);
        cache.set(name, prepareScene(gltf.scene));
      } catch (err) {
        console.warn(`[ModelLoader] Fallback procedurale per ${name}:`, err);
      } finally {
        loaded += 1;
        onProgress?.(loaded, total);
      }
    }),
  ).then(() => undefined);

  return loadPromise;
}

export function cloneBlenderModel(
  name: BlenderModelName,
  materialOverrides?: Record<string, THREE.Material>,
): THREE.Group | null {
  const source = cache.get(name);
  if (!source) return null;
  const clone = source.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (materialOverrides && obj.material instanceof THREE.Material) {
        const override = materialOverrides[obj.material.name];
        if (override) {
          obj.material = override;
        }
      }
    }
  });
  return clone;
}
