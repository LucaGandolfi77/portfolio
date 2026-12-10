import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MODEL_KEYS = [
  'villager', 'swordsman', 'archer', 'spearman', 'scout',
  'towncenter', 'house', 'barracks', 'archery', 'lumbercamp', 'farm', 'wall',
  'tree', 'oak', 'berry', 'goldmine', 'stonequarry'
] as const;
export type ModelKey = (typeof MODEL_KEYS)[number];

export const TEAM_BLUE = new THREE.Color('#5d95e8');
export const TEAM_RED = new THREE.Color('#c04545');

export function teamColor(owner: number): THREE.Color {
  return owner === 0 ? TEAM_BLUE : TEAM_RED;
}

/** Team-colour material: COLOR_0 alpha is the mask, RGB the albedo. */
export function createTeamMaterial(color: THREE.Color): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.04 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTeamColor = { value: color };
    shader.fragmentShader = 'uniform vec3 uTeamColor;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#ifdef USE_COLOR_ALPHA
        diffuseColor.rgb *= vColor.rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, uTeamColor, vColor.a);
      #else
        diffuseColor.rgb *= vColor.rgb;
      #endif`
    );
  };
  material.customProgramCacheKey = () => 'oakiron-team';
  return material;
}

export class AssetManager {
  private readonly cache = new Map<ModelKey, THREE.BufferGeometry>();
  private readonly loaded = new Set<ModelKey>();

  async loadAll(urlBase: string, onProgress?: (done: number, total: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    let done = 0;
    await Promise.all(MODEL_KEYS.map(async (key) => {
      try {
        const gltf = await loader.loadAsync(`${urlBase}models/${key}.glb`);
        const geometry = mergeObject(gltf.scene);
        if (!geometry) throw new Error('empty glb');
        this.cache.set(key, geometry);
        this.loaded.add(key);
      } catch {
        this.cache.set(key, fallbackGeometry(key));
      }
      done += 1;
      onProgress?.(done, MODEL_KEYS.length);
    }));
  }

  get(key: ModelKey): THREE.BufferGeometry {
    return this.cache.get(key) ?? fallbackGeometry(key);
  }

  isReal(key: ModelKey): boolean {
    return this.loaded.has(key);
  }
}

function mergeObject(root: THREE.Object3D): THREE.BufferGeometry | null {
  root.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    let g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    g = g.toNonIndexed();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('color')) {
      const count = g.getAttribute('position').count;
      const arr = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { arr[i * 4] = 1; arr[i * 4 + 1] = 1; arr[i * 4 + 2] = 1; arr[i * 4 + 3] = 0; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 4));
    }
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
    }
    geos.push(g);
  });
  return geos.length ? mergeGeometries(geos, false) : null;
}

/* ── procedural fallbacks ─────────────────────────────── */

function colored(geo: THREE.BufferGeometry, hex: string, team = 0): THREE.BufferGeometry {
  const g = geo.toNonIndexed();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const count = g.getAttribute('position').count;
  const arr = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    arr[i * 4] = c.r; arr[i * 4 + 1] = c.g; arr[i * 4 + 2] = c.b; arr[i * 4 + 3] = team;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 4));
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
  }
  return g;
}

function fallbackGeometry(key: ModelKey): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const push = (geo: THREE.BufferGeometry, color: string, team = 0) => parts.push(colored(geo, color, team));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, team = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    push(g, color, team);
  };
  const sphere = (r: number, x: number, y: number, z: number, color: string, team = 0) => {
    const g = new THREE.SphereGeometry(r, 8, 6);
    g.translate(x, y, z);
    push(g, color, team);
  };
  const cone = (r: number, h: number, x: number, y: number, z: number, color: string, team = 0) => {
    const g = new THREE.ConeGeometry(r, h, 8);
    g.translate(x, y + h / 2, z);
    push(g, color, team);
  };

  switch (key) {
    case 'villager': case 'swordsman': case 'archer': case 'spearman': {
      const tunic = key === 'archer' ? '#4a5a32' : key === 'swordsman' ? '#4a5a72' : '#6a7a4a';
      box(0.5, 0.55, 0.34, 0, 0.45, 0, tunic, 1);
      sphere(0.2, 0, 1.05, 0, '#c89070');
      box(0.2, 0.4, 0.2, -0.18, 0.45, 0, tunic, 1);
      box(0.2, 0.4, 0.2, 0.18, 0.45, 0, tunic, 1);
      box(0.18, 0.45, 0.22, -0.14, 0, 0, '#2b2622');
      box(0.18, 0.45, 0.22, 0.14, 0, 0, '#2b2622');
      if (key === 'swordsman') { box(0.06, 0.9, 0.06, 0.38, 0.35, 0, '#c8d0d8'); box(0.42, 0.32, 0.1, -0.38, 0.55, 0, '#7a2a2a', 1); }
      if (key === 'archer') { cone(0.3, 1.2, -0.32, 0.2, 0, '#6a4a2a'); }
      if (key === 'spearman') { box(0.06, 1.6, 0.06, 0.38, 0.2, 0, '#6a4a2a'); cone(0.1, 0.3, 0.38, 1.8, 0, '#c8d0d8'); }
      break;
    }
    case 'scout': {
      box(1.1, 0.5, 0.42, 0, 0.35, 0, '#3a2618');
      sphere(0.22, 0.6, 0.9, 0, '#3a2618');
      box(0.35, 0.4, 0.28, -0.15, 0.85, 0, '#6a3a2a', 1);
      sphere(0.16, -0.15, 1.4, 0, '#c89070');
      for (const x of [-0.4, 0.4]) for (const z of [-0.14, 0.14]) box(0.1, 0.4, 0.1, x, 0, z, '#2a1c12');
      break;
    }
    case 'towncenter': {
      box(4.2, 0.8, 4.2, 0, 0, 0, '#7a7268');
      box(3.4, 2.4, 3.4, 0, 0.8, 0, '#b8a888');
      cone(3.4, 2.2, 0, 3.2, 0, '#6a3a2a', 1);
      box(1.0, 3.4, 1.0, -2, 0.8, 2, '#7a7268');
      break;
    }
    case 'house': {
      box(1.8, 1.0, 1.8, 0, 0, 0, '#d8c8a8');
      cone(1.7, 1.2, 0, 1.0, 0, '#7a5a32', 1);
      break;
    }
    case 'barracks': case 'archery': case 'lumbercamp': case 'farm': case 'wall': {
      const big = key !== 'wall';
      box(big ? 2.6 : 0.9, big ? 1.0 : 0.8, big ? 1.8 : 0.3, 0, 0, 0, '#8a7a62');
      if (big) cone(2.2, 1.0, 0, 1.0, 0, key === 'archery' ? '#4a5a3a' : '#5a3a2a', 1);
      else cone(0.2, 0.5, 0, 0.8, 0, '#6a4a2a');
      break;
    }
    case 'tree': case 'oak': {
      box(key === 'oak' ? 0.3 : 0.22, 1.2, key === 'oak' ? 0.3 : 0.22, 0, 0, 0, '#3a2a1a');
      if (key === 'oak') sphere(1.0, 0, 1.6, 0, '#2a4a2a');
      else cone(1.0, 2.4, 0, 1.0, 0, '#1d3a24');
      break;
    }
    case 'berry': {
      sphere(0.7, 0, 0.5, 0, '#2a4a2a');
      for (let i = 0; i < 6; i++) sphere(0.1, Math.cos(i) * 0.5, 0.6 + (i % 2) * 0.2, Math.sin(i) * 0.5, '#a83232');
      break;
    }
    case 'goldmine': case 'stonequarry': {
      sphere(0.8, 0, 0.4, 0, '#6a645c');
      sphere(0.4, 0.5, 0.6, 0.2, key === 'goldmine' ? '#e0b040' : '#a09a90');
      break;
    }
    default: {
      sphere(0.7, 0, 0.5, 0, '#6a645c');
    }
  }
  const merged = mergeGeometries(parts, false);
  return merged ?? colored(new THREE.BoxGeometry(1, 1, 1), '#8a8a8a');
}
