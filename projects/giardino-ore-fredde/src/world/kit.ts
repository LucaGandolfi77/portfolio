import * as THREE from "three";
import type { QualityTier } from "./quality";
// GLTFLoader/MeshoptDecoder sono importati dinamicamente in preloadKit:
// così Three e il loader entrano nel chunk lazy del mondo, non in quello
// della schermata titolo.

/**
 * Kit Blender dei prop (blender/build_kit.py → public/models/kit-giardino-ore-fredde.glb,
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
  Record<
    "accent" | "wall" | "roof" | "stone" | "foliage" | "cloth" | "cloth2" | "skin" | "hair" | "pants",
    number
  >
>;

let template: THREE.Object3D | null = null;
let loading: Promise<boolean> | null = null;
let kitDisabled = false;
let requestedTier: QualityTier = "high";
let appliedTier: QualityTier | null = null;
const downscaled = new Map<string, THREE.Texture>();

/**
 * Piano texture per profilo: Alta 256² complete; Media 128² (detail+normal);
 * Bassa 128² senza normal map. Il GLB resta lo stesso (~2 MB): si risparmia
 * VRAM/decodifica evitando l'upload delle mappe originali.
 */
export function textureTierPlan(tier: QualityTier): { normal: boolean; scale: number } {
  if (tier === "high") return { normal: true, scale: 1 };
  if (tier === "medium") return { normal: true, scale: 0.5 };
  return { normal: false, scale: 0.5 };
}

function downscaleTexture(source: THREE.Texture, scale: number): THREE.Texture {
  const image = source.image as { width?: number; height?: number } | undefined;
  if (scale >= 1 || !image?.width || !image?.height || typeof document === "undefined") return source;
  const width = Math.max(32, Math.round(image.width * scale));
  const height = Math.max(32, Math.round(image.height * scale));
  const key = `${source.uuid}@${width}x${height}`;
  const cached = downscaled.get(key);
  if (cached) return cached;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return source;
    ctx.drawImage(source.image as CanvasImageSource, 0, 0, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.name = `${source.name || "kit"}-${width}`;
    texture.flipY = source.flipY;
    texture.wrapS = source.wrapS;
    texture.wrapT = source.wrapT;
    texture.colorSpace = source.colorSpace;
    texture.anisotropy = source.anisotropy;
    texture.needsUpdate = true;
    downscaled.set(key, texture);
    return texture;
  } catch {
    return source;
  }
}

/**
 * Applica il tier texture al template del kit (reversibile: le originali
 * restano in userData e tornano disponibili cambiando profilo dal menu).
 */
export function applyKitTextureTier(tier: QualityTier): void {
  requestedTier = tier;
  if (!template) return;
  const plan = textureTierPlan(tier);
  const materials = new Set<THREE.MeshStandardMaterial>();
  template.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const list = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of list) {
      if (material instanceof THREE.MeshStandardMaterial) materials.add(material);
    }
  });
  for (const material of materials) {
    const data = material.userData as {
      giardinoOrigMap?: THREE.Texture | null;
      giardinoOrigNormal?: THREE.Texture | null;
      giardinoAppliedTier?: QualityTier;
    };
    if (data.giardinoOrigMap === undefined) {
      data.giardinoOrigMap = material.map ?? null;
      data.giardinoOrigNormal = material.normalMap ?? null;
    }
    if (data.giardinoAppliedTier === tier) continue;
    const origMap = data.giardinoOrigMap;
    const origNormal = data.giardinoOrigNormal;
    material.map = origMap ? (plan.scale < 1 ? downscaleTexture(origMap, plan.scale) : origMap) : material.map;
    material.normalMap = plan.normal && origNormal
      ? (plan.scale < 1 ? downscaleTexture(origNormal, plan.scale) : origNormal)
      : null;
    if (material.normalScale) material.normalScale.setScalar(plan.normal ? 0.65 : 0);
    data.giardinoAppliedTier = tier;
    material.needsUpdate = true;
  }
  appliedTier = tier;
  if (typeof document !== "undefined") {
    const planLabel = `${plan.scale < 1 ? "128" : "256"}${plan.normal ? "" : "-n"}`;
    document.documentElement.dataset.giardinoTextures = planLabel;
  }
}

export function getAppliedTier(): QualityTier | null {
  return appliedTier;
}

export function isKitLoaded(): boolean {
  return template !== null;
}

function setKitDataset(state: "loaded" | "fallback"): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.giardinoKit = state;
  }
}

/**
 * Fissa la modalità procedurale per l'intera sessione: niente più cambi
 * d'aspetto dei prop a metà partita se il GLB arriva tardi o viene
 * riprovato a ogni capitolo.
 */
export function lockKitFallback(): void {
  kitDisabled = true;
}

/** Abilita i colori per-vertice (AO baked) sui materiali del template, una volta sola. */
function enableVertexColors(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (!child.geometry.getAttribute("color")) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (material instanceof THREE.MeshStandardMaterial && !material.vertexColors) {
        material.vertexColors = true;
        material.needsUpdate = true;
      }
    }
  });
}

/** Carica il kit una volta sola; risolve sempre (true = pronto, false = fallback). */
export function preloadKit(timeoutMs = 8000): Promise<boolean> {
  if (kitDisabled) return Promise.resolve(false);
  if (template) return Promise.resolve(true);
  if (!loading) {
    loading = (async () => {
      try {
        const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
          import("three/addons/loaders/GLTFLoader.js"),
          import("three/addons/libs/meshopt_decoder.module.js")
        ]);
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const url = `${import.meta.env.BASE_URL}models/kit-giardino-ore-fredde.glb`;
        const gltf = await loader.loadAsync(url);
        template = gltf.scene;
        enableVertexColors(template);
        applyKitTextureTier(requestedTier);
        setKitDataset("loaded");
        return true;
      } catch (error) {
        console.warn("[giardino-kit] kit non caricato, uso i prop procedurali:", error);
        setKitDataset("fallback");
        loading = null; // si riprova al prossimo ingresso in gioco
        return false;
      }
    })();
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
  foliage: "foliage",
  cloth: "cloth",
  cloth2: "cloth2",
  skin: "skin",
  hair: "hair",
  pants: "pants"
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
    replacement.userData.giardinoKitOwned = true;
    replacement.color.setHex(hex);
    if (material.name === "accent_glow") replacement.emissive.setHex(hex);
    cache.set(cacheKey, replacement);
  }
  return replacement;
}

/**
 * Clone del prop `name` dal kit, o null se il kit non è (ancora) disponibile.
 * Geometrie e materiali originali sono condivisi col template: i clone
 * portano userData.giardinoKitShared così disposeGroup (world.ts) non li
 * distrugge a ogni cambio capitolo.
 */
export function kitProp(name: string, tint: KitRetint = {}): THREE.Group | null {
  if (kitDisabled || !template) return null;
  const source = template.getObjectByName(name);
  if (!source) return null;
  const clone = source.clone(true) as THREE.Group;
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  clone.traverse((child) => {
    child.userData.giardinoKitShared = true;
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
