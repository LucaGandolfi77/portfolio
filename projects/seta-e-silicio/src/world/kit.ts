import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/**
 * Kit Blender dei prop (blender/build_kit.py → public/models/kit-suzhou.glb,
 * compresso con gltfpack/meshopt in `npm run kit`).
 *
 * Facoltativo per costruzione: finché il GLB non è caricato (o se manca,
 * offline, in errore) `kitProp` restituisce null e le factory di props.ts
 * usano la loro geometria procedurale. Il gioco funziona sempre.
 *
 * Ogni nodo del GLB si chiama come la factory che sostituisce (house,
 * bridge, lanternPost, …) ed è centrato a terra con la stessa impronta del
 * procedurale. I materiali accent/accent_glow/wall/roof/stone/foliage
 * vengono ritinteggiati per capitolo, come gli argomenti delle factory.
 */
export type KitRetint = Partial<
  Record<"accent" | "wall" | "roof" | "stone" | "foliage", number>
>;

let template: THREE.Object3D | null = null;
let loading: Promise<boolean> | null = null;

export function isKitLoaded(): boolean {
  return template !== null;
}

function setKitDataset(state: "loaded" | "fallback"): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.setaKit = state;
  }
}

/** Carica il kit una volta sola; risolve sempre (true = pronto, false = fallback). */
export function preloadKit(timeoutMs = 8000): Promise<boolean> {
  if (template) return Promise.resolve(true);
  if (!loading) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const url = `${import.meta.env.BASE_URL}models/kit-suzhou.glb`;
    loading = loader
      .loadAsync(url)
      .then((gltf) => {
        template = gltf.scene;
        setKitDataset("loaded");
        return true;
      })
      .catch((error) => {
        console.warn("[seta-kit] kit non caricato, uso i prop procedurali:", error);
        setKitDataset("fallback");
        loading = null; // si riprova al prossimo ingresso in gioco
        return false;
      });
  }
  if (timeoutMs <= 0) return loading;
  return Promise.race([
    loading,
    new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), timeoutMs))
  ]);
}

const RETINT_FOR: Record<string, keyof KitRetint> = {
  accent: "accent",
  accent_glow: "accent",
  wall: "wall",
  roof: "roof",
  stone: "stone",
  foliage: "foliage"
};

function retinted(
  material: THREE.Material,
  tint: KitRetint,
  cache: Map<string, THREE.MeshStandardMaterial>
): THREE.Material {
  if (!(material instanceof THREE.MeshStandardMaterial)) return material;
  const key = RETINT_FOR[material.name];
  const hex = key ? tint[key] : undefined;
  if (hex === undefined) return material;
  const cacheKey = `${material.uuid}:${hex}`;
  let replacement = cache.get(cacheKey);
  if (!replacement) {
    replacement = material.clone();
    replacement.userData.setaKitOwned = true;
    replacement.color.setHex(hex);
    if (material.name === "accent_glow") replacement.emissive.setHex(hex);
    cache.set(cacheKey, replacement);
  }
  return replacement;
}

/**
 * Clone del prop `name` dal kit, o null se il kit non è (ancora) disponibile.
 * Geometrie e materiali originali sono condivisi col template: i clone
 * portano userData.setaKitShared così disposeGroup (world.ts) non li
 * distrugge a ogni cambio capitolo.
 */
export function kitProp(name: string, tint: KitRetint = {}): THREE.Group | null {
  if (!template) return null;
  const source = template.getObjectByName(name);
  if (!source) return null;
  const clone = source.clone(true) as THREE.Group;
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  clone.traverse((child) => {
    child.userData.setaKitShared = true;
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.material = Array.isArray(child.material)
        ? child.material.map((entry) => retinted(entry, tint, cache))
        : retinted(child.material, tint, cache);
    }
  });
  return clone;
}
