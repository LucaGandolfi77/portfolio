import * as THREE from "three";
// GLTFLoader/MeshoptDecoder sono importati dinamicamente in preloadKit:
// così Three e il loader entrano nel chunk lazy del mondo, non in quello
// della schermata titolo.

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

let template: THREE.Object3D | null = null;
let loading: Promise<boolean> | null = null;
let kitDisabled = false;

export function isKitLoaded(): boolean {
  return template !== null;
}

function setKitDataset(state: "loaded" | "fallback"): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.auroraKit = state;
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
        const url = `${import.meta.env.BASE_URL}models/kit-aurora.glb`;
        const gltf = await loader.loadAsync(url);
        template = gltf.scene;
        enableVertexColors(template);
        setKitDataset("loaded");
        return true;
      } catch (error) {
        console.warn("[aurora-kit] kit non caricato, uso i prop procedurali:", error);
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
  pants: "pants",
  velvet: "velvet",
  brass: "brass",
  brass_glow: "brass",
  neon: "neon",
  screen_glow: "screen_glow"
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
    replacement.userData.auroraKitOwned = true;
    replacement.color.setHex(hex);
    if (material.name.endsWith("_glow") || material.name === "neon") replacement.emissive.setHex(hex);
    cache.set(cacheKey, replacement);
  }
  return replacement;
}

/**
 * Clone del prop `name` dal kit, o null se il kit non è (ancora) disponibile.
 * Geometrie e materiali originali sono condivisi col template: i clone
 * portano userData.auroraKitShared così disposeGroup (world.ts) non li
 * distrugge a ogni cambio capitolo.
 */
export function kitProp(name: string, tint: KitRetint = {}): THREE.Group | null {
  if (kitDisabled || !template) return null;
  const source = template.getObjectByName(name);
  if (!source) return null;
  const clone = source.clone(true) as THREE.Group;
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  clone.traverse((child) => {
    child.userData.auroraKitShared = true;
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
