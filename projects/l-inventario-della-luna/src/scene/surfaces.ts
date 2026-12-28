import * as THREE from 'three';

/**
 * Surface dressing for the Blender models.
 *
 * `blender/common.py` tags every material with a family (`extras.surf`) and
 * exports texture coordinates in metres (signed shorts, metres × 256). Here each
 * family gets a tileable grain generated in code: no image is downloaded.
 */
export type SurfaceKind =
  | 'wood'
  | 'metal'
  | 'velvet'
  | 'cloth'
  | 'skin'
  | 'stone'
  | 'paper'
  | 'leather'
  | 'fiber'
  | 'foliage'
  | 'glass'
  | 'glow'
  | 'paint';

const UV_SCALE = 256;
const SIZE = 256;

interface Grain {
  /** height 0..1 at (u, v) in 0..1, tileable */
  height: (u: number, v: number) => number;
  /** how much the grain darkens the colour, 0..1 */
  stain: number;
  /** roughness modulation, 0..1 */
  polish: number;
  bump: number;
  /** size of one tile in metres on characters and props */
  tile: number;
}

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Value noise that wraps every (px, py) cells. */
function noise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrap = (a: number, n: number) => ((a % n) + n) % n;
  const at = (i: number, j: number) => hash(wrap(x0 + i, px), wrap(y0 + j, py), seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
  return top + (bottom - top) * sy;
}

function fbm(u: number, v: number, px: number, py: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise(u, v, px << i, py << i, seed + i * 17) * amp;
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}

const TAU = Math.PI * 2;

const GRAINS: Partial<Record<SurfaceKind, Grain>> = {
  // U runs along the plank: long fibres, a few darker rings
  wood: {
    height: (u, v) => {
      const warp = fbm(u, v, 2, 4, 3) * 0.16;
      const rings = 0.5 + 0.5 * Math.sin((v + warp) * TAU * 7);
      const fibre = fbm(u, v, 3, 48, 11, 3);
      return rings * 0.45 + fibre * 0.55;
    },
    stain: 0.42,
    polish: 0.25,
    bump: 1.5,
    tile: 0.55,
  },
  // hammered, slightly scratched
  metal: {
    height: (u, v) => fbm(u, v, 10, 10, 23, 3) * 0.75 + noise(u, v, 4, 90, 29) * 0.25,
    stain: 0.12,
    polish: 0.5,
    bump: 0.45,
    tile: 0.5,
  },
  // short pile
  velvet: {
    height: (u, v) => fbm(u, v, 6, 6, 41, 2) * 0.35 + noise(u, v, 96, 96, 43) * 0.65,
    stain: 0.2,
    polish: 0.1,
    bump: 0.7,
    tile: 0.42,
  },
  // plain weave
  cloth: {
    height: (u, v) => {
      const a = Math.sin(u * TAU * 40);
      const b = Math.sin(v * TAU * 40);
      const over = Math.sin(u * TAU * 20) * Math.sin(v * TAU * 20) > 0 ? a * a : b * b;
      return over * 0.6 + fbm(u, v, 5, 5, 53, 3) * 0.4;
    },
    stain: 0.2,
    polish: 0.1,
    bump: 0.8,
    tile: 0.36,
  },
  skin: {
    height: (u, v) => fbm(u, v, 24, 24, 61, 3),
    stain: 0.05,
    polish: 0.25,
    bump: 0.25,
    tile: 0.3,
  },
  stone: {
    height: (u, v) => {
      const body = fbm(u, v, 5, 5, 71, 5);
      const crack = Math.abs(fbm(u, v, 4, 4, 79, 4) - 0.5) * 2;
      return body * 0.6 + Math.min(1, crack * 5) * 0.4;
    },
    stain: 0.34,
    polish: 0.15,
    bump: 2.2,
    tile: 1.1,
  },
  paper: {
    height: (u, v) => fbm(u, v, 14, 14, 83, 4),
    stain: 0.13,
    polish: 0.05,
    bump: 0.5,
    tile: 0.4,
  },
  leather: {
    height: (u, v) => {
      const cells = Math.abs(noise(u, v, 34, 34, 91) - noise(u, v, 30, 30, 97));
      return Math.min(1, cells * 3) * 0.6 + fbm(u, v, 5, 5, 99, 3) * 0.4;
    },
    stain: 0.3,
    polish: 0.35,
    bump: 1.1,
    tile: 0.4,
  },
  // strands along U
  fiber: {
    height: (u, v) => noise(u, v, 4, 64, 101) * 0.6 + fbm(u, v, 3, 18, 103, 3) * 0.4,
    stain: 0.26,
    polish: 0.15,
    bump: 1.3,
    tile: 0.3,
  },
  foliage: {
    height: (u, v) => fbm(u, v, 9, 9, 107, 4),
    stain: 0.36,
    polish: 0.1,
    bump: 1.8,
    tile: 0.9,
  },
  paint: {
    height: (u, v) => fbm(u, v, 7, 7, 113, 4),
    stain: 0.12,
    polish: 0.2,
    bump: 0.5,
    tile: 0.6,
  },
};

interface GrainMaps {
  color: THREE.DataTexture;
  relief: THREE.DataTexture;
}

const grainCache = new Map<SurfaceKind, GrainMaps>();
const scaledCache = new Map<string, GrainMaps>();

function buildGrain(kind: SurfaceKind, grain: Grain): GrainMaps {
  const color = new Uint8Array(SIZE * SIZE * 4);
  const relief = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const h = Math.min(1, Math.max(0, grain.height(x / SIZE, y / SIZE)));
      const i = (y * SIZE + x) * 4;
      const shade = Math.round(255 * (1 - grain.stain * (1 - h)));
      color[i] = shade;
      color[i + 1] = shade;
      color[i + 2] = shade;
      color[i + 3] = 255;
      relief[i] = Math.round(h * 255); // bumpMap reads red
      relief[i + 1] = Math.round(255 * (1 - grain.polish * h)); // roughnessMap reads green
      relief[i + 2] = 255;
      relief[i + 3] = 255;
    }
  }
  const make = (data: Uint8Array<ArrayBuffer>, suffix: string) => {
    const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
    texture.name = `grain-${kind}-${suffix}`;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  };
  return { color: make(color, 'color'), relief: make(relief, 'relief') };
}

function mapsFor(kind: SurfaceKind, grain: Grain, spread: number): GrainMaps {
  const key = `${kind}:${spread}`;
  const cached = scaledCache.get(key);
  if (cached) return cached;
  let base = grainCache.get(kind);
  if (!base) {
    base = buildGrain(kind, grain);
    grainCache.set(kind, base);
  }
  // clones share the pixels and only differ in how many metres a tile covers
  const repeat = 1 / (UV_SCALE * grain.tile * spread);
  const maps = { color: base.color.clone(), relief: base.relief.clone() };
  for (const texture of [maps.color, maps.relief]) {
    texture.repeat.set(repeat, repeat);
    texture.needsUpdate = true;
  }
  scaledCache.set(key, maps);
  return maps;
}

export interface DressOptions {
  /** Dioramas are seen from further away: a tile covers more ground. */
  diorama: boolean;
  /** Phones and weak GPUs: keep the grain, skip sheen, clearcoat and relief. */
  low: boolean;
}

/** Turns an exported material into its dressed version (a new material if needed). */
export function dressMaterial(
  source: THREE.MeshStandardMaterial,
  options: DressOptions,
): THREE.MeshStandardMaterial {
  const kind = (source.userData.surf as SurfaceKind | undefined) ?? 'paint';
  let material = source;

  if (!options.low && (kind === 'velvet' || kind === 'cloth' || kind === 'skin' || kind === 'glass') && !options.diorama) {
    const physical = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(physical, source);
    physical.defines = { STANDARD: '', PHYSICAL: '' };
    if (kind === 'velvet') {
      physical.sheen = 0.9;
      physical.sheenRoughness = 0.42;
      physical.sheenColor.copy(source.color).lerp(new THREE.Color(1, 0.92, 0.85), 0.22).multiplyScalar(0.9);
    } else if (kind === 'cloth') {
      physical.sheen = 0.45;
      physical.sheenRoughness = 0.6;
      physical.sheenColor.copy(source.color).multiplyScalar(0.6);
    } else if (kind === 'skin') {
      // a warm grazing light stands in for subsurface scattering
      physical.sheen = 0.3;
      physical.sheenRoughness = 0.5;
      physical.sheenColor.set(0xff7a55);
      physical.roughness = Math.min(physical.roughness, 0.58);
    } else {
      physical.clearcoat = 1;
      physical.clearcoatRoughness = 0.04;
      physical.envMapIntensity = 1.5;
      physical.side = THREE.DoubleSide;
      physical.depthWrite = false;
    }
    material = physical;
  }

  // wet eyes: whites, irises and pupils mirror the room
  if (/(_white|_iris|_dark|_ink)$/.test(source.name) && kind !== 'fiber') {
    material.roughness = Math.min(material.roughness, 0.3);
  }

  // wide surfaces would show the tile: mix it with itself at another scale
  const ground = options.diorama && (kind === 'foliage' || kind === 'stone');
  if (ground) {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 fine = texture2D( map, vMapUv ).rgb;
          vec3 broad = texture2D( map, vMapUv.yx * 0.173 + 0.31 ).rgb;
          vec3 patches = texture2D( map, vMapUv * 0.041 + 0.17 ).rgb;
          diffuseColor.rgb *= mix( fine, broad, 0.6 ) * ( 0.62 + 0.5 * patches );
        #endif`,
      );
    };
    material.customProgramCacheKey = () => 'ground-grain';
  }

  const grain = GRAINS[kind];
  if (grain) {
    const maps = mapsFor(kind, grain, options.diorama ? 2.6 : 1);
    material.map = maps.color;
    material.roughnessMap = maps.relief;
    // the green channel only polishes: compensate so the average roughness holds
    material.roughness = Math.min(1, material.roughness * (1 + grain.polish * 0.45));
    if (!options.low) {
      material.bumpMap = maps.relief;
      material.bumpScale = grain.bump * (options.diorama && !ground ? 1.6 : ground ? 0.7 : 1);
    }
  }
  if (kind === 'metal') {
    // polished brass and iron: real reflections from the stage environment
    material.metalness = Math.min(1, material.metalness * 1.28);
    material.envMapIntensity = 1.35;
  }
  material.vertexColors = true;
  material.needsUpdate = true;
  return material;
}
