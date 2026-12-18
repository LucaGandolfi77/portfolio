import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PantheonId } from '../data/pantheons.ts';

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const loader = new GLTFLoader();
const models = new Map<string, GLTF>();
const pending = new Map<string, Promise<GLTF | null>>();
const failed = new Set<string>();

export type CardsModelName =
  | 'cards_olympus'
  | 'cards_asgard'
  | 'cards_duat'
  | 'cards_jade';

export type ModelName =
  | 'study'
  | 'keeper_owl'
  | 'packs'
  | 'props'
  | 'relics'
  | 'shrines'
  | 'table'
  | 'locations'
  | CardsModelName;

/** Each pantheon ships its own smaller cards GLB, loaded on demand. */
export function cardsModelName(pantheon: PantheonId): CardsModelName {
  return `cards_${pantheon}`;
}

export function modelUrl(name: ModelName): string {
  return `${BASE}models/${name}.glb`;
}

export function loadModel(name: ModelName): Promise<GLTF | null> {
  const cacheKey = name;
  const cached = models.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  if (failed.has(cacheKey)) return Promise.resolve(null);
  const inFlight = pending.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = new Promise<GLTF | null>((resolve) => {
    loader.load(
      modelUrl(name),
      (gltf) => {
        models.set(cacheKey, gltf);
        pending.delete(cacheKey);
        resolve(gltf);
      },
      undefined,
      () => {
        failed.add(cacheKey);
        pending.delete(cacheKey);
        resolve(null);
      }
    );
  });
  pending.set(cacheKey, promise);
  return promise;
}

export async function preloadModels(names: ModelName[]): Promise<void> {
  await Promise.allSettled(names.map((name) => loadModel(name)));
}

export function cachedModel(name: ModelName): GLTF | null {
  return models.get(name) ?? null;
}

export function findModelRoot(name: ModelName, rootName: string): THREE.Object3D | null {
  const gltf = cachedModel(name);
  return gltf?.scene.getObjectByName(rootName) ?? null;
}

export function cloneModelRoot(name: ModelName, rootName: string): THREE.Group | null {
  const root = findModelRoot(name, rootName);
  if (!root) return null;
  const clone = root.clone(true) as THREE.Group;
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  return clone;
}

export function prepareModelMaterials(
  root: THREE.Object3D,
  opts: { stencilRef?: number; side?: THREE.Side } = {}
): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const prepared = materials.map((material) => {
      const next = material.clone();
      if (opts.side !== undefined) next.side = opts.side;
      if (opts.stencilRef !== undefined) {
        next.stencilWrite = true;
        next.stencilRef = opts.stencilRef;
        next.stencilFunc = THREE.EqualStencilFunc;
      }
      return next;
    });
    mesh.material = prepared.length === 1 ? prepared[0] : prepared;
  });
}

export function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material.dispose());
  });
}
