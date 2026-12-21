import type * as THREE from "three";
import { applyRoughnessMaps, applyVelvetSheen, createKitLoader } from "../../../_shared/narrative/kit";

/**
 * Kit Blender dei prop (blender/build_kit.py → public/models/kit-aurora.glb,
 * compresso con gltfpack/meshopt in `npm run kit`).
 *
 * Facoltativo per costruzione: finché il GLB non è caricato (o se manca,
 * offline, in errore) `kitProp` restituisce null e le factory di props.ts
 * usano la loro geometria procedurale. Il gioco funziona sempre.
 *
 * Ogni nodo del GLB si chiama come la factory che sostituisce e condivide
 * origine e ingombro del procedurale. I materiali accent/accent_glow/wall/
 * roof/stone/foliage/cloth/cloth2/skin/hair/pants/velvet/brass/neon/
 * screen_glow vengono ritinteggiati per capitolo o per personaggio.
 */
export type KitRetint = Partial<
  Record<
    | "accent"
    | "wall"
    | "roof"
    | "stone"
    | "foliage"
    | "cloth"
    | "cloth2"
    | "skin"
    | "hair"
    | "pants"
    | "velvet"
    | "brass"
    | "neon"
    | "screen_glow",
    number
  >
>;

/** Mappe di rugosità (canale G) per metalli, legni, velluto e pelle del kit. */
const ORM_FOR: Record<string, string> = {
  brass: "orm-metal",
  brass_glow: "orm-metal",
  gold: "orm-metal",
  gold_glow: "orm-metal",
  tin: "orm-metal",
  iron: "orm-metal",
  chrome: "orm-metal",
  bronze: "orm-metal",
  dark: "orm-metal",
  wood: "orm-wood",
  wood_dark: "orm-wood",
  wood_light: "orm-wood",
  ink_wood: "orm-wood",
  trunk: "orm-wood",
  velvet: "orm-velvet",
  velvet_dark: "orm-velvet",
  leather: "orm-leather",
  shoe_dark: "orm-leather"
};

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
  pants: "pants",
  velvet: "velvet",
  brass: "brass",
  brass_glow: "brass",
  neon: "neon",
  screen_glow: "screen_glow"
};

/** Velluto con sheen + mappe di rugosità: applicate al template prima del primo uso. */
async function enhanceMaterials(root: THREE.Object3D): Promise<void> {
  applyVelvetSheen(root, ["velvet", "velvet_dark"]);
  await applyRoughnessMaps(root, ORM_FOR);
}

const loader = createKitLoader<keyof KitRetint>({
  id: "aurora",
  model: "models/kit-aurora.glb",
  retint: RETINT_FOR,
  enhance: enhanceMaterials
});

export const isKitLoaded = loader.isKitLoaded;
export const lockKitFallback = loader.lockKitFallback;
export const preloadKit = loader.preloadKit;
export const kitProp = loader.kitProp;
