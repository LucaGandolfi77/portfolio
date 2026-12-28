import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { EnvironmentKind } from '../data/types';
import { dressMaterial } from './surfaces';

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

/**
 * Modelli GLB richiesti da ciascun ambiente: caricati in modo progressivo
 * per atto (il menu carica l'Archivio, poi ogni atto porta solo i suoi modelli).
 */
export const ENVIRONMENT_MODELS: Record<EnvironmentKind, BlenderModelName[]> = {
  valley: [
    'scene_valley',
    'lanterna',
    'carro_elio',
    'cavallo_cometa',
    'orlando',
    'pastore',
    'astolfo',
    'giovanni',
    'ippogrifo',
  ],
  ascent: [
    'scene_ascent',
    'carro_elio',
    'cavallo_cometa',
    'astolfo',
    'giovanni',
    'ippogrifo',
    // the river of lost things (LostRiver)
    'lanterna',
    'scaffale_c',
    'chiave',
    'bottiglia',
    'libro',
    'ombrello',
    'orologio',
    'lettera',
  ],
  archive: [
    'scene_archive',
    'scaffale_a',
    'scaffale_b',
    'scaffale_c',
    'barattolo',
    'libro',
    'lettera',
    'chiave',
    'falena',
    'astolfo',
    'giovanni',
    'indice',
  ],
  shore: ['scene_shore', 'barca', 'pesce_luna', 'falena', 'astolfo', 'giovanni', 'indice'],
  sea: [
    'scene_shore',
    'scaffale_a',
    'scaffale_b',
    'scaffale_c',
    'barca',
    'ampolla',
    'falena',
    'pesce_luna',
    'astolfo',
    'dimenticatore',
  ],
  carnival: [
    'scene_carnival',
    'giostra',
    'libro',
    'chiave',
    'lettera',
    'orologio',
    'bottiglia',
    'lanterna',
    'falena',
    'astolfo',
    'indice',
    'giovanni',
  ],
  dawn: ['scene_dawn', 'ampolla', 'rondine', 'orlando', 'astolfo', 'ippogrifo'],
};

const HUMANS = new Set<BlenderModelName>(['astolfo', 'giovanni', 'orlando', 'pastore', 'indice']);

const cache = new Map<BlenderModelName, THREE.Group>();
const pending = new Map<BlenderModelName, Promise<void>>();

function createLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Carica (una sola volta) un singolo modello GLB con decodifica meshopt. */
/** `low` picks the plainer material tier; a model is dressed once, when it first loads. */
export function ensureModel(name: BlenderModelName, low = false): Promise<void> {
  if (cache.has(name)) return Promise.resolve();
  const existing = pending.get(name);
  if (existing) return existing;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve();
  }

  const loader = createLoader();
  const promise = loader
    .loadAsync(`./assets/models/${name}.glb`)
    .then((gltf) => {
      cache.set(name, prepareScene(gltf.scene, name, low));
    })
    .catch((err) => {
      console.warn(`[ModelLoader] Modello non caricato: ${name}`, err);
    })
    .finally(() => {
      pending.delete(name);
    });

  pending.set(name, promise);
  return promise;
}

/** Carica in parallelo un sottoinsieme di modelli, riportando l'avanzamento. */
export async function preloadModels(
  names: readonly BlenderModelName[],
  onProgress?: (loaded: number, total: number) => void,
  low = false,
): Promise<void> {
  const unique = [...new Set(names)];
  const total = unique.length;
  if (total === 0) return;
  let loaded = 0;
  await Promise.all(
    unique.map(async (name) => {
      await ensureModel(name, low);
      loaded += 1;
      onProgress?.(loaded, total);
    }),
  );
}

/** Precarica tutti i modelli (usato da galleria/strumenti offline). */
export async function preloadBlenderModels(
  onProgress?: (loaded: number, total: number) => void,
  low = false,
): Promise<void> {
  await preloadModels(MODEL_NAMES, onProgress, low);
}

export function hasBlenderModel(name: BlenderModelName): boolean {
  return cache.has(name);
}

export function isModelLoaded(name: BlenderModelName): boolean {
  return cache.has(name);
}

function prepareScene(root: THREE.Group, name: BlenderModelName, low: boolean): THREE.Group {
  const seen = new Set<THREE.Material>();
  const dressed = new Map<THREE.Material, THREE.Material>();
  const options = { diorama: name.startsWith('scene_'), low };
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
        // trims and gold on costumes should catch light, not glow: keep faces readable
        if (
          material instanceof THREE.MeshStandardMaterial &&
          HUMANS.has(name) &&
          /_(bright|gold)$/.test(material.name)
        ) {
          material.emissiveIntensity = Math.min(material.emissiveIntensity, 0.35);
        }
        if (material instanceof THREE.MeshStandardMaterial) {
          dressed.set(material, dressMaterial(material, options));
        }
      }
      obj.material = Array.isArray(obj.material)
        ? obj.material.map((material) => dressed.get(material) ?? material)
        : (dressed.get(obj.material) ?? obj.material);
      // see-through glass must not throw a solid shadow
      const first = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (first?.transparent) obj.userData.noCast = true;
      obj.castShadow = !obj.userData.noCast;
    }
  });
  return root;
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
  if (!source) {
    // a place asked for a model its ENVIRONMENT_MODELS list does not load
    if (typeof window !== 'undefined') console.error(`[ModelLoader] Modello non ancora caricato: ${name}`);
    return null;
  }
  const clone = source.clone(true);
  const cast = options.castShadow ?? true;
  const receive = options.receiveShadow ?? true;
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast && !obj.userData.noCast;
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
