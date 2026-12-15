import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type BlenderModelName =
  // Characters & creatures
  | 'astolfo'
  | 'giovanni'
  | 'indice'
  | 'orlando'
  | 'pastore'
  | 'dimenticatore'
  | 'ippogrifo'
  | 'cavallo_cometa'
  | 'rondine'
  // Props
  | 'carro_elio'
  | 'ampolla'
  | 'barattolo'
  | 'lanterna'
  | 'scaffale_a'
  | 'scaffale_b'
  | 'scaffale_c'
  | 'giostra'
  | 'barca'
  | 'chiave'
  | 'bottiglia'
  | 'libro'
  | 'ombrello'
  | 'orologio'
  | 'lettera'
  | 'pesce_luna'
  | 'falena'
  // Dioramas
  | 'scene_valley'
  | 'scene_ascent'
  | 'scene_archive'
  | 'scene_shore'
  | 'scene_carnival'
  | 'scene_dawn';

export const MODEL_NAMES: BlenderModelName[] = [
  'astolfo',
  'giovanni',
  'indice',
  'orlando',
  'pastore',
  'dimenticatore',
  'ippogrifo',
  'cavallo_cometa',
  'rondine',
  'carro_elio',
  'ampolla',
  'barattolo',
  'lanterna',
  'scaffale_a',
  'scaffale_b',
  'scaffale_c',
  'giostra',
  'barca',
  'chiave',
  'bottiglia',
  'libro',
  'ombrello',
  'orologio',
  'lettera',
  'pesce_luna',
  'falena',
  'scene_valley',
  'scene_ascent',
  'scene_archive',
  'scene_shore',
  'scene_carnival',
  'scene_dawn',
];

const cache = new Map<BlenderModelName, THREE.Group>();
let loadPromise: Promise<void> | null = null;

function prepareScene(root: THREE.Group, name: BlenderModelName): THREE.Group {
  const seen = new Set<THREE.Material>();
  const cap =
    name === 'cavallo_cometa'
      ? 1.05
      : name === 'carro_elio'
        ? 1.15
        : name === 'giovanni' || name === 'orlando' || name === 'indice'
          ? 1.35
          : 1.5;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const material of materials) {
        if (!material || seen.has(material)) continue;
        seen.add(material);
        if (
          material instanceof THREE.MeshStandardMaterial &&
          material.emissiveIntensity > cap
        ) {
          material.emissiveIntensity = cap;
        }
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
        cache.set(name, prepareScene(gltf.scene, name));
      } catch (err) {
        console.warn(`[ModelLoader] Modello non caricato: ${name}`, err);
      } finally {
        loaded += 1;
        onProgress?.(loaded, total);
      }
    }),
  ).then(() => undefined);

  return loadPromise;
}

export function hasBlenderModel(name: BlenderModelName): boolean {
  return cache.has(name);
}

export interface CloneOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function cloneBlenderModel(
  name: BlenderModelName,
  options: CloneOptions = {},
): THREE.Group | null {
  const source = cache.get(name);
  if (!source) return null;
  const clone = source.clone(true);
  const cast = options.castShadow ?? true;
  const receive = options.receiveShadow ?? true;
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return clone;
}

export function findNode(root: THREE.Object3D, matcher: string | RegExp): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (typeof matcher === 'string') {
      if (obj.name === matcher || obj.name.endsWith(`_${matcher}`)) found = obj;
    } else if (matcher.test(obj.name)) {
      found = obj;
    }
  });
  return found;
}

export function findNodes(root: THREE.Object3D, matcher: RegExp): THREE.Object3D[] {
  const list: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (matcher.test(obj.name)) list.push(obj);
  });
  return list;
}
