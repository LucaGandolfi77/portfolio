import * as THREE from "three";
import type { ChapterId } from "../data/types";
import { BAKED, LIGHT_GROUND, LIGHT_VOLUME } from "./lightscene";

/**
 * Luce precalcolata in Blender (blender/bake_light.py → public/light/).
 *
 * Due immagini per capitolo: la luce che arriva al terreno, e un volume di
 * punti a un metro con la luce da sei direzioni, che vale per edifici, oggetti
 * e persone, modellati o di ripiego, senza bisogno di UV. Il materiale resta
 * quello di sempre: qui si sostituisce solo la sua luce ambientale. La luna
 * con le ombre resta in tempo reale. Facoltativa: se i file mancano `lightOf`
 * restituisce null e valgono le luci del capitolo.
 */
export interface BakedLight {
  ground: THREE.Texture;
  volume: THREE.Texture;
  /** Valori massimi con cui sono codificate le due immagini. */
  max: THREE.Vector2;
}

const ready = new Map<ChapterId, BakedLight>();
const loading = new Map<ChapterId, Promise<void>>();

async function load(id: ChapterId): Promise<void> {
  const base = `${import.meta.env.BASE_URL}light/${id}`;
  try {
    const loader = new THREE.TextureLoader();
    const [meta, ground, volume] = await Promise.all([
      fetch(`${base}.json`).then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<{ ground: number; volume: number }>;
      }),
      loader.loadAsync(`${base}-ground.webp`),
      loader.loadAsync(`${base}-volume.webp`)
    ]);
    // il volume è un mosaico: niente mipmap, mescolerebbero tessere diverse
    for (const texture of [ground, volume]) {
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
    }
    ready.set(id, { ground, volume, max: new THREE.Vector2(meta.ground, meta.volume) });
  } catch (error) {
    console.warn(`[seta-light] ${id}: luce precalcolata non caricata, uso le luci del capitolo:`, error);
    loading.delete(id);
  }
}

export async function preloadLight(id: ChapterId, timeoutMs = 8000): Promise<void> {
  if (!BAKED.includes(id) || ready.has(id)) return;
  let job = loading.get(id);
  if (!job) loading.set(id, (job = load(id)));
  let timer = 0;
  await Promise.race([job, new Promise<void>((resolve) => (timer = window.setTimeout(resolve, timeoutMs)))]);
  window.clearTimeout(timer);
}

export const lightOf = (id: ChapterId): BakedLight | null => ready.get(id) ?? null;

const glsl = (value: number): string => value.toFixed(3);
const { minX, maxX, minZ, maxZ } = LIGHT_GROUND;
const [NX, NY, NZ] = LIGHT_VOLUME.size;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vSetaPos;
uniform sampler2D setaGround;
uniform sampler2D setaVolume;
uniform vec2 setaMax;
vec3 setaFace(float face, vec3 cell) {
  float low = min(floor(cell.y), ${glsl(NY - 2)});
  vec2 at = vec2(low * ${glsl(NX)} + cell.x + 0.5, face * ${glsl(NZ)} + cell.z + 0.5) / vec2(${glsl(NX * NY)}, ${glsl(6 * NZ)});
  vec3 a = texture2D(setaVolume, at).rgb;
  vec3 b = texture2D(setaVolume, at + vec2(${glsl(1 / NY)}, 0.0)).rgb;
  vec3 light = mix(a, b, cell.y - low);
  return light * light;
}
/* rgb: luce; a: quanto vale qui (sfuma fuori dalla zona calcolata) */
vec4 setaLight(vec3 pos, vec3 n) {
  // un passo fuori dalla superficie: evita di leggere il buio dentro i muri
  vec3 cell = (pos + n * 0.45 - vec3(${LIGHT_VOLUME.min.map(glsl).join(", ")})) / vec3(${LIGHT_VOLUME.step.map(glsl).join(", ")});
  vec2 border = min(cell.xz, vec2(${glsl(NX - 1)}, ${glsl(NZ - 1)}) - cell.xz);
  float inside = smoothstep(0.0, 2.5, min(border.x, border.y));
  cell = clamp(cell, vec3(0.0), vec3(${glsl(NX - 1)}, ${glsl(NY - 1)}, ${glsl(NZ - 1)}));
  float flatness = smoothstep(0.4, 0.12, pos.y) * smoothstep(0.5, 0.8, n.y);
  vec2 uv = vec2((pos.x - ${glsl(minX)}) / ${glsl(maxX - minX)}, (${glsl(maxZ)} - pos.z) / ${glsl(maxZ - minZ)});
  vec2 margin = min(uv, 1.0 - uv) * vec2(${glsl(maxX - minX)}, ${glsl(maxZ - minZ)});
  flatness *= smoothstep(0.0, 2.0, min(margin.x, margin.y));
  // il selciato riempie lo schermo: lì basta una lettura, le altre sei si saltano
  vec3 light = vec3(0.0);
  if (flatness < 0.999) {
    vec3 side = step(n, vec3(0.0));
    vec3 w = n * n;
    light = (setaFace(side.x, cell) * w.x + setaFace(2.0 + side.y, cell) * w.y + setaFace(4.0 + side.z, cell) * w.z) * setaMax.y;
  }
  if (flatness > 0.001) {
    vec3 floorLight = texture2D(setaGround, uv).rgb;
    light = mix(light, floorLight * floorLight * setaMax.x, flatness);
  }
  return vec4(light, inside);
}
`;

/** Aggiunge la luce precalcolata a un materiale, sopra le sue modifiche. Prima della prima compilazione. */
function patch(material: THREE.MeshStandardMaterial, light: BakedLight): void {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  const uniforms = { setaGround: { value: light.ground }, setaVolume: { value: light.volume }, setaMax: { value: light.max } };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSetaPos;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 setaPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          setaPos = instanceMatrix * setaPos;
        #endif
        vSetaPos = (modelMatrix * setaPos).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_HEAD}`)
      .replace(
        "#include <lights_fragment_maps>",
        `#include <lights_fragment_maps>
        vec4 setaBaked = setaLight(vSetaPos, inverseTransformDirection(normal, viewMatrix));
        irradiance = mix(irradiance, setaBaked.rgb, setaBaked.a);
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          iblIrradiance *= 1.0 - setaBaked.a;
        #endif`
      );
  };
  material.customProgramCacheKey = () => `${key}|seta-light`;
}

/**
 * Veste di luce i materiali di un gruppo. Quelli condivisi con i modelli del
 * kit vengono copiati, così gli altri capitoli restano com'erano: le copie
 * vivono in `made` e si buttano con `clear`.
 */
export class LightDresser {
  private readonly made = new Map<THREE.Material, THREE.Material>();
  private readonly seen = new Set<THREE.Material>();

  constructor(private readonly light: BakedLight) {}

  dress(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || child.userData.setaOwnLight) return;
      const shared = Boolean(child.userData.setaKitShared);
      const swap = (material: THREE.Material): THREE.Material => {
        if (!(material instanceof THREE.MeshStandardMaterial) || this.seen.has(material)) return material;
        if (!shared || material.userData.setaKitOwned) {
          patch(material, this.light);
          this.seen.add(material);
          return material;
        }
        let copy = this.made.get(material);
        if (!copy) {
          const own = material.clone();
          own.onBeforeCompile = material.onBeforeCompile;
          own.customProgramCacheKey = material.customProgramCacheKey;
          patch(own, this.light);
          this.made.set(material, (copy = own));
          this.seen.add(own);
        }
        return copy;
      };
      child.material = Array.isArray(child.material) ? child.material.map(swap) : swap(child.material);
    });
  }

  clear(): void {
    this.made.forEach((material) => material.dispose());
    this.made.clear();
    this.seen.clear();
    this.light.ground.dispose();
    this.light.volume.dispose();
  }
}
