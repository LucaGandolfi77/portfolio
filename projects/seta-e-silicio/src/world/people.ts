import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import type { BodyId } from "./layout";

/**
 * Le persone modellate in Blender: un GLB per corpo (blender/build_people.py →
 * public/models/people/<id>.glb), caricato solo quando un capitolo lo richiede.
 * Se un file manca, `person` restituisce null e characters.ts usa il ripiego.
 */
const templates = new Map<BodyId, THREE.Object3D>();
const loading = new Map<BodyId, Promise<boolean>>();
let disabled = false;

function mark(): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.setaPeople = disabled ? "fallback" : [...templates.keys()].sort().join(" ") || "none";
}

async function load(id: BodyId): Promise<boolean> {
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/libs/meshopt_decoder.module.js")
    ]);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/people/${id}.glb`);
    gltf.scene.traverse((child) => {
      child.userData.setaKitShared = true;
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        // il corpo si muove fuori dalla scatola della posa di riposo
        child.frustumCulled = false;
        paint(child.material as THREE.MeshStandardMaterial);
      }
    });
    templates.set(id, gltf.scene);
    mark();
    return true;
  } catch (error) {
    console.warn(`[seta-people] ${id} non caricato, uso il personaggio procedurale:`, error);
    loading.delete(id);
    return false;
  }
}

/** Stoffa e pelle dipinte: un filo di luce calda sui contorni stacca la figura dallo sfondo. */
export function paint(material: THREE.MeshStandardMaterial): void {
  material.envMapIntensity = material.name === "shell" ? 0.9 : 0.45;
  if (material.name === "glow") {
    material.emissiveIntensity = 1.7;
    return;
  }
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      float setaRim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * setaRim * 0.38;`
    );
  };
  material.customProgramCacheKey = () => "seta-person";
}

/** Carica i corpi richiesti; risolve comunque entro `timeoutMs`. */
export async function preloadPeople(ids: Iterable<BodyId>, timeoutMs = 12000): Promise<void> {
  if (disabled) return;
  const jobs = [...new Set(ids)].filter((id) => !templates.has(id)).map((id) => {
    let job = loading.get(id);
    if (!job) {
      job = load(id);
      loading.set(id, job);
    }
    return job;
  });
  if (!jobs.length) return;
  let timer = 0;
  await Promise.race([
    Promise.all(jobs),
    new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, timeoutMs);
    })
  ]);
  window.clearTimeout(timer);
}

/** Copia con scheletro proprio; geometria e materiali restano condivisi. */
export function person(id: BodyId): THREE.Object3D | null {
  const template = templates.get(id);
  return template && !disabled ? cloneSkinned(template) : null;
}
