import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ProceduralAssets } from './ProceduralAssets';
import { TeamColorMaterial } from './TeamColorMaterial';

export interface AssetTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('asset load timed out')), milliseconds);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function ensureAttributes(geometry: THREE.BufferGeometry): boolean {
  const position = geometry.getAttribute('position');
  if (!position) return false;
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  const count = position.count;
  if (!geometry.getAttribute('color')) {
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  }
  if (!geometry.getAttribute('aTeamMask')) {
    // Blender's bpy exporter writes the explicit custom attribute as _TEAMMASK.
    const custom =
      geometry.getAttribute('_TEAMMASK') ??
      geometry.getAttribute('_TeamMask') ??
      geometry.getAttribute('TEAMMASK');
    if (custom) {
      geometry.setAttribute('aTeamMask', custom);
    } else {
      // Fall back to the alpha channel of COLOR_0 (TeamMask vertex colour).
      const color = geometry.getAttribute('color');
      const mask = new Float32Array(count);
      if (color && color.itemSize === 4) {
        for (let i = 0; i < count; i++) mask[i] = color.getW(i);
      } else if (color && color.itemSize === 3) {
        for (let i = 0; i < count; i++) mask[i] = color.getX(i);
      }
      geometry.setAttribute('aTeamMask', new THREE.BufferAttribute(mask, 1));
    }
  }
  geometry.computeBoundingSphere();
  return true;
}

/**
 * Starts with complete procedural assets, then optionally upgrades individual
 * keys from /models/<key>.glb. Loading failures never break startup.
 */
export class AssetManager {
  private readonly procedural = new ProceduralAssets();
  private readonly templates = new Map<string, AssetTemplate>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly draco = new DRACOLoader();
  private gltfLoader: GLTFLoader | null = null;

  constructor() {
    for (const key of this.procedural.keys()) {
      const material = new TeamColorMaterial();
      this.ownedMaterials.add(material);
      this.templates.set(key, { geometry: this.procedural.get(key), material });
    }
    this.draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
  }

  private loader(): GLTFLoader {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();
      this.gltfLoader.setDRACOLoader(this.draco);
    }
    return this.gltfLoader;
  }

  /** Always resolves; keys without a usable GLB keep their procedural template. */
  async loadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const keys = this.procedural.keys();
    let done = 0;
    onProgress?.(0, keys.length);
    await Promise.all(
      keys.map(async (key) => {
        try {
          const loaded = await this.tryLoad(key);
          if (loaded) this.replace(key, loaded);
        } catch {
          // A missing or malformed model is not an error: the fallback is ready.
        }
        done++;
        onProgress?.(done, keys.length);
      }),
    );
  }

  get(key: string): AssetTemplate {
    const existing = this.templates.get(key);
    if (existing) return existing;
    const material = new TeamColorMaterial();
    this.ownedMaterials.add(material);
    const template: AssetTemplate = { geometry: this.procedural.get(key), material };
    this.templates.set(key, template);
    return template;
  }

  dispose(): void {
    for (const geometry of this.ownedGeometries) geometry.dispose();
    for (const material of this.ownedMaterials) material.dispose();
    this.ownedGeometries.clear();
    this.ownedMaterials.clear();
    this.templates.clear();
    this.gltfLoader = null;
    this.draco.dispose();
    this.procedural.dispose();
  }

  private replace(key: string, next: AssetTemplate): void {
    const previous = this.templates.get(key);
    if (previous) {
      if (this.ownedGeometries.has(previous.geometry)) {
        previous.geometry.dispose();
        this.ownedGeometries.delete(previous.geometry);
      }
      if (this.ownedMaterials.has(previous.material)) {
        previous.material.dispose();
        this.ownedMaterials.delete(previous.material);
      }
    }
    this.ownedGeometries.add(next.geometry);
    this.ownedMaterials.add(next.material);
    this.templates.set(key, next);
  }

  private async tryLoad(key: string): Promise<AssetTemplate | null> {
    try {
      const url = `${import.meta.env.BASE_URL}models/${key}.glb`;
      const controller = new AbortController();
      const headTimer = window.setTimeout(() => controller.abort(), 1200);
      let head: Response;
      try {
        head = await fetch(url, { method: 'HEAD', signal: controller.signal });
      } finally {
        window.clearTimeout(headTimer);
      }
      if (!head.ok) return null;

      const gltf = await withTimeout(this.loader().loadAsync(url), 2500);
      return this.templateFromScene(gltf.scene);
    } catch {
      return null;
    }
  }

  private templateFromScene(scene: THREE.Object3D): AssetTemplate | null {
    const sourceGeometries: THREE.BufferGeometry[] = [];
    let sourceMaterial: THREE.Material | null = null;
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      sourceGeometries.push(mesh.geometry);
      if (!sourceMaterial) {
        const mat = mesh.material;
        sourceMaterial = Array.isArray(mat) ? (mat[0] ?? null) : (mat ?? null);
      }
    });
    if (!sourceGeometries.length) return null;

    const clones = sourceGeometries.map((geometry) => {
      const clone = geometry.clone();
      ensureAttributes(clone);
      return clone;
    });
    let geometry: THREE.BufferGeometry | null;
    if (clones.length === 1) {
      geometry = clones[0];
    } else {
      geometry = mergeGeometries(clones, false);
      for (const clone of clones) clone.dispose();
    }
    if (!geometry || !ensureAttributes(geometry)) return null;

    const material = new TeamColorMaterial();
    if (sourceMaterial) {
      const source = sourceMaterial as THREE.MeshStandardMaterial;
      if (source.map) material.map = source.map;
      if (source.color) material.color.copy(source.color);
      material.transparent = source.transparent;
      material.opacity = source.opacity;
      material.side = source.side;
    }
    return { geometry, material };
  }
}
