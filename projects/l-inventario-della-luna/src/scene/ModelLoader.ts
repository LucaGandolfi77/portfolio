import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { EnvironmentKind } from '../data/types';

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
  ascent: ['scene_ascent', 'carro_elio', 'cavallo_cometa', 'astolfo', 'giovanni', 'ippogrifo'],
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

const cache = new Map<BlenderModelName, THREE.Group>();
const pending = new Map<BlenderModelName, Promise<void>>();

function createLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Carica (una sola volta) un singolo modello GLB con decodifica meshopt. */
export function ensureModel(name: BlenderModelName): Promise<void> {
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
      cache.set(name, prepareScene(gltf.scene, name));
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
): Promise<void> {
  const unique = [...new Set(names)];
  const total = unique.length;
  if (total === 0) return;
  let loaded = 0;
  await Promise.all(
    unique.map(async (name) => {
      await ensureModel(name);
      loaded += 1;
      onProgress?.(loaded, total);
    }),
  );
}

/** Precarica tutti i modelli (usato da galleria/strumenti offline). */
export async function preloadBlenderModels(
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  await preloadModels(MODEL_NAMES, onProgress);
}

export function hasBlenderModel(name: BlenderModelName): boolean {
  return cache.has(name);
}

export function isModelLoaded(name: BlenderModelName): boolean {
  return cache.has(name);
}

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
