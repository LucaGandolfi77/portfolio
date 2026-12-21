import { createKitLoader } from "../../../_shared/narrative/kit";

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
  Record<
    "accent" | "wall" | "roof" | "stone" | "foliage" | "cloth" | "cloth2" | "skin" | "hair" | "pants",
    number
  >
>;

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
  id: "seta",
  model: "models/kit-suzhou.glb",
  retint: RETINT_FOR
});

export const isKitLoaded = loader.isKitLoaded;
export const lockKitFallback = loader.lockKitFallback;
export const preloadKit = loader.preloadKit;
export const kitProp = loader.kitProp;
