import * as THREE from "three";
// GLTFLoader/MeshoptDecoder sono importati dinamicamente in preloadKit:
// così Three e il loader entrano nel chunk lazy del mondo, non in quello
// della schermata titolo.

/**
 * Caricatore del kit Blender condiviso fra i giochi narrativi.
 *
 * Ogni gioco crea il proprio loader con `createKitLoader({ id, model,
 * retint, enhance })`: il kit resta facoltativo (se il GLB manca o è
 * offline `kitProp` restituisce null e i prop procedurali del progetto
 * prendono il posto), ma la logica di caricamento, fallback, clonazione e
 * rintinta dei materiali vive qui una volta sola.
 *
 * I nomi dei materiali ritintabili sono mappati dal progetto (`retint`);
 * i materiali che finiscono in `_glow` o `neon` ricevono la tinta anche in
 * emissione. I cloni condividono geometrie e materiali col template e
 * portano `<id>KitShared` in userData, così `disposeGroup` non li distrugge
 * a ogni cambio capitolo; i materiali ritinti portano `<id>KitOwned`.
 */

export type KitTint<TintKey extends string> = Partial<Record<TintKey, number>>;

export interface KitLoaderOptions<TintKey extends string> {
  /** Nome breve del gioco: dataset `<id>Kit`, log `[<id>-kit]`, userData `<id>Kit*`. */
  id: string;
  /** Percorso del GLB relativo a `BASE_URL`, es. `models/kit-aurora.glb`. */
  model: string;
  /** materiale del GLB → chiave di tinta del progetto. */
  retint: Record<string, TintKey>;
  /** Hook dopo il caricamento del template (sheen, mappe di rugosità, tier texture…). */
  enhance?: (root: THREE.Object3D) => void | Promise<void>;
}

export interface KitLoader<TintKey extends string> {
  isKitLoaded(): boolean;
  /** Fissa la modalità procedurale per l'intera sessione. */
  lockKitFallback(): void;
  /** Carica il kit una volta sola; risolve sempre (true = pronto, false = fallback). */
  preloadKit(timeoutMs?: number): Promise<boolean>;
  /** Clone del prop `name` dal kit, o null se il kit non è disponibile. */
  kitProp(name: string, tint?: KitTint<TintKey>): THREE.Group | null;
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

export function createKitLoader<TintKey extends string>(
  options: KitLoaderOptions<TintKey>
): KitLoader<TintKey> {
  const { id, model, retint, enhance } = options;
  const datasetKey = `${id}Kit`;
  const sharedKey = `${id}KitShared`;
  const ownedKey = `${id}KitOwned`;

  let template: THREE.Object3D | null = null;
  let loading: Promise<boolean> | null = null;
  let kitDisabled = false;

  function setKitDataset(state: "loaded" | "fallback"): void {
    if (typeof document !== "undefined") {
      document.documentElement.dataset[datasetKey] = state;
    }
  }

  function retinted(
    material: THREE.Material,
    tint: KitTint<TintKey>,
    cache: Map<string, THREE.MeshStandardMaterial>
  ): THREE.Material {
    if (!(material instanceof THREE.MeshStandardMaterial)) return material;
    const key = retint[material.name] as TintKey | undefined;
    const hex = key ? tint[key] : undefined;
    if (hex === undefined) return material;
    const cacheKey = `${material.uuid}:${hex}`;
    let replacement = cache.get(cacheKey);
    if (!replacement) {
      replacement = material.clone();
      replacement.userData[ownedKey] = true;
      replacement.color.setHex(hex);
      if (material.name.endsWith("_glow") || material.name === "neon") {
        replacement.emissive.setHex(hex);
      }
      cache.set(cacheKey, replacement);
    }
    return replacement;
  }

  function preloadKit(timeoutMs = 8000): Promise<boolean> {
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
          const url = `${import.meta.env.BASE_URL}${model}`;
          const gltf = await loader.loadAsync(url);
          template = gltf.scene;
          if (enhance) await enhance(template);
          enableVertexColors(template);
          setKitDataset("loaded");
          return true;
        } catch (error) {
          console.warn(`[${id}-kit] kit non caricato, uso i prop procedurali:`, error);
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

  return {
    isKitLoaded: () => template !== null,
    lockKitFallback() {
      kitDisabled = true;
    },
    preloadKit,
    kitProp(name, tint = {}) {
      if (kitDisabled || !template) return null;
      const source = template.getObjectByName(name);
      if (!source) return null;
      const clone = source.clone(true) as THREE.Group;
      const cache = new Map<string, THREE.MeshStandardMaterial>();
      clone.traverse((child) => {
        child.userData[sharedKey] = true;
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
  };
}

/* ------------------------------------------------------------ migliorie materiali */

export interface VelvetSheenOptions {
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: number;
}

/**
 * Sostituisce i materiali in velluto con `MeshPhysicalMaterial` dotati di
 * sheen (pelo che cattura la luce radente). I materiali sostituiti sono
 * condivisi fra le mesh che li usano.
 */
export function applyVelvetSheen(
  root: THREE.Object3D,
  materialNames: readonly string[],
  options: VelvetSheenOptions = {}
): void {
  const names = new Set(materialNames);
  const replacements = new Map<THREE.Material, THREE.Material>();
  const sheen = options.sheen ?? 1;
  const sheenRoughness = options.sheenRoughness ?? 0.62;
  const sheenColor = options.sheenColor ?? 0xffc9a3;

  const makePhysical = (source: THREE.MeshStandardMaterial): THREE.MeshPhysicalMaterial => {
    const physical = new THREE.MeshPhysicalMaterial({
      name: source.name,
      color: source.color.clone(),
      roughness: source.roughness,
      metalness: source.metalness,
      map: source.map,
      normalMap: source.normalMap,
      normalScale: source.normalScale.clone(),
      roughnessMap: source.roughnessMap,
      emissive: source.emissive.clone(),
      emissiveIntensity: source.emissiveIntensity,
      flatShading: source.flatShading,
      transparent: source.transparent,
      opacity: source.opacity,
      vertexColors: source.vertexColors,
      sheen,
      sheenRoughness,
      sheenColor: new THREE.Color(sheenColor)
    });
    physical.userData = { ...source.userData };
    return physical;
  };

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const swap = (material: THREE.Material): THREE.Material => {
      if (!(material instanceof THREE.MeshStandardMaterial) || material instanceof THREE.MeshPhysicalMaterial) {
        return material;
      }
      if (!names.has(material.name)) return material;
      let replacement = replacements.get(material);
      if (!replacement) {
        replacement = makePhysical(material);
        replacements.set(material, replacement);
      }
      return replacement;
    };
    child.material = Array.isArray(child.material) ? child.material.map(swap) : swap(child.material);
  });
}

/**
 * Applica mappe di rugosità (canale G, salvate come `art/<file>.webp` senza
 * color space) ai materiali del kit elencati in `roughnessFor`. I file
 * mancanti vengono ignorati: il materiale resta con la sua rugosità.
 */
export async function applyRoughnessMaps(
  root: THREE.Object3D,
  roughnessFor: Record<string, string>,
  baseUrl: string = import.meta.env.BASE_URL
): Promise<void> {
  const loader = new THREE.TextureLoader();
  const files = [...new Set(Object.values(roughnessFor))];
  const loaded = new Map<string, THREE.Texture>();
  await Promise.all(
    files.map(async (file) => {
      try {
        const tex = await loader.loadAsync(`${baseUrl}art/${file}.webp`);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = 2;
        loaded.set(file, tex);
      } catch {
        /* mappa opzionale: si resta sulla rugosità del materiale */
      }
    })
  );
  if (!loaded.size) return;
  const done = new Set<THREE.Material>();
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const applyOne = (material: THREE.Material): void => {
      if (!(material instanceof THREE.MeshStandardMaterial) || done.has(material)) return;
      const file = roughnessFor[material.name];
      const tex = file ? loaded.get(file) : undefined;
      if (!tex) return;
      material.roughnessMap = tex;
      material.roughness = 1;
      material.needsUpdate = true;
      done.add(material);
    };
    if (Array.isArray(child.material)) child.material.forEach(applyOne);
    else applyOne(child.material);
  });
}
