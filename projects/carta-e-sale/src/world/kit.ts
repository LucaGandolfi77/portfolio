import * as THREE from "three";
import type { QualityTier } from "./quality";
import { createKitLoader } from "../../../_shared/narrative/kit";

/**
 * Kit Blender dei prop (blender/build_kit.py → public/models/kit-punta-sale.glb,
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

let templateRef: THREE.Object3D | null = null;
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
  if (!templateRef) return;
  const plan = textureTierPlan(tier);
  const materials = new Set<THREE.MeshStandardMaterial>();
  templateRef.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const list = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of list) {
      if (material instanceof THREE.MeshStandardMaterial) materials.add(material);
    }
  });
  for (const material of materials) {
    const data = material.userData as {
      cartaOrigMap?: THREE.Texture | null;
      cartaOrigNormal?: THREE.Texture | null;
      cartaAppliedTier?: QualityTier;
    };
    if (data.cartaOrigMap === undefined) {
      data.cartaOrigMap = material.map ?? null;
      data.cartaOrigNormal = material.normalMap ?? null;
    }
    if (data.cartaAppliedTier === tier) continue;
    const origMap = data.cartaOrigMap;
    const origNormal = data.cartaOrigNormal;
    material.map = origMap ? (plan.scale < 1 ? downscaleTexture(origMap, plan.scale) : origMap) : material.map;
    material.normalMap = plan.normal && origNormal
      ? (plan.scale < 1 ? downscaleTexture(origNormal, plan.scale) : origNormal)
      : null;
    if (material.normalScale) material.normalScale.setScalar(plan.normal ? 0.65 : 0);
    data.cartaAppliedTier = tier;
    material.needsUpdate = true;
  }
  appliedTier = tier;
  if (typeof document !== "undefined") {
    const planLabel = `${plan.scale < 1 ? "128" : "256"}${plan.normal ? "" : "-n"}`;
    document.documentElement.dataset.cartaTextures = planLabel;
  }
}

export function getAppliedTier(): QualityTier | null {
  return appliedTier;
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

const loader = createKitLoader<keyof KitRetint>({
  id: "carta",
  model: "models/kit-punta-sale.glb",
  retint: RETINT_FOR,
  enhance(root) {
    templateRef = root;
    applyKitTextureTier(requestedTier);
  }
});

export const isKitLoaded = loader.isKitLoaded;
export const lockKitFallback = loader.lockKitFallback;
export const preloadKit = loader.preloadKit;
export const kitProp = loader.kitProp;
