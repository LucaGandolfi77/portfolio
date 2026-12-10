import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEAM_COLORS } from '../data/gameData';
import { BuildingType, ResourceNodeKind, TeamId, UnitType } from '../types/rts';
import { applyTeamColorShader, setGeometryTeamMask } from './TeamColorShader';

export type ConstructionStage = 'foundation' | 'scaffold' | 'complete' | 'rubble';

interface ColoredPart {
  geo: THREE.BufferGeometry;
  color: number;
  teamMask?: number;
}

/**
 * Normalizes and merges multiple stylized low-poly primitives into a single
 * BufferGeometry with `color` (RGB) and `aTeamMask` (float) attributes so
 * an entire unit or building archetype renders in 1 InstancedMesh draw call.
 */
function buildMergedMeshGeometry(parts: ColoredPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    // Remove UV if inconsistent across primitives so mergeGeometries succeeds cleanly
    if (g.getAttribute('uv')) {
      g.deleteAttribute('uv');
    }
    const pos = g.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    c.setHex(part.color);
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    setGeometryTeamMask(g, part.teamMask ?? 0);
    prepared.push(g);
    part.geo.dispose();
  }

  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) {
    return setGeometryTeamMask(new THREE.BoxGeometry(0.5, 0.5, 0.5), 0);
  }
  merged.computeBoundingSphere();
  return merged;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function cyl(rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, rx = 0, rz = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function cone(r: number, h: number, segs: number, x: number, y: number, z: number, ry = 0): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, segs);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function dodeca(r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(r, 0);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

/**
 * Loads `.glb` models from `/public/models/` (with Draco support) and seamlessly
 * falls back to crisp, instantly recognizable stylized low-poly procedural meshes
 * with matching team-color masking and construction stages.
 */
export class AssetManager {
  public readonly unitGeometries = new Map<UnitType, THREE.BufferGeometry>();
  public readonly buildingGeometries = new Map<string, THREE.BufferGeometry>();
  public readonly propGeometries = new Map<ResourceNodeKind, THREE.BufferGeometry>();
  public readonly teamMaterials: Record<TeamId, THREE.MeshStandardMaterial>;
  public readonly propMaterial: THREE.MeshStandardMaterial;
  public readonly ghostValidMaterial: THREE.MeshBasicMaterial;
  public readonly ghostInvalidMaterial: THREE.MeshBasicMaterial;

  private readonly gltfLoader: GLTFLoader;
  private readonly dracoLoader: DRACOLoader;

  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    // Shared materials using custom Team-Color Shader Masking (zero geometry/texture duplication!)
    this.teamMaterials = {
      0: this.createTeamMaterial(0),
      1: this.createTeamMaterial(1)
    };

    this.propMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true
    });

    this.ghostValidMaterial = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });

    this.ghostInvalidMaterial = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });

    this.buildProceduralFallbacks();
  }

  private createTeamMaterial(team: TeamId): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.14,
      flatShading: true
    });
    applyTeamColorShader(mat, TEAM_COLORS[team], true);
    return mat;
  }

  /**
   * Attempts to load optional Blender-exported `.glb` assets from `./models/`.
   * Any missing file gracefully keeps its stylized low-poly procedural geometry.
   */
  public async tryLoadExternalGlbs(onModelLoaded?: () => void): Promise<void> {
    const unitFiles: Array<[UnitType, string]> = [
      ['villager', './models/Villager.glb'],
      ['militia', './models/Swordsman.glb'],
      ['spearman', './models/Spearman.glb'],
      ['archer', './models/Archer.glb'],
      ['scout', './models/ScoutCavalry.glb']
    ];
    const bldFiles: Array<[BuildingType, string]> = [
      ['town_center', './models/TownCenter.glb'],
      ['house', './models/House.glb'],
      ['barracks', './models/Barracks.glb'],
      ['archery_range', './models/ArcheryRange.glb'],
      ['lumber_camp', './models/LumberCamp.glb'],
      ['mining_camp', './models/MiningCamp.glb'],
      ['farm', './models/Farm.glb']
    ];
    const propFiles: Array<[ResourceNodeKind, string]> = [
      ['pine_tree', './models/PineTree.glb'],
      ['oak_tree', './models/OakTree.glb'],
      ['berry_bush', './models/BerryBush.glb'],
      ['gold_mine', './models/GoldMine.glb'],
      ['stone_quarry', './models/StoneQuarry.glb']
    ];

    let loadedAny = false;

    const sampleTexturePixels = (tex: THREE.Texture | null | undefined): ImageData | null => {
      if (!tex || !tex.image) return null;
      const img = tex.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement;
      const w = img.width || 0;
      const h = img.height || 0;
      if (w <= 0 || h <= 0) return null;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, w, h);
      return ctx.getImageData(0, 0, w, h);
    };

    const extractMerged = (root: THREE.Object3D, filterRegex?: RegExp): THREE.BufferGeometry | null => {
      const prepared: THREE.BufferGeometry[] = [];
      root.updateMatrixWorld(true);
      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        if (filterRegex && !filterRegex.test(mesh.name)) return;

        const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        g.applyMatrix4(mesh.matrixWorld);
        if (!g.getAttribute('normal')) g.computeVertexNormals();

        const pos = g.getAttribute('position');
        const uv = g.getAttribute('uv');
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const imgData = sampleTexturePixels(mat?.map);

        const colors = new Float32Array(pos.count * 3);
        const masks = new Float32Array(pos.count);
        const fallbackColor = mat?.color ? mat.color : new THREE.Color(0xd6d3d1);
        const nameTeamMask = /banner|roof|shield|tunic|cape|flag|team/i.test(mesh.name || mat?.name || '') ? 1 : 0;

        for (let i = 0; i < pos.count; i++) {
          if (imgData && uv) {
            const u = ((uv.getX(i) % 1) + 1) % 1;
            const v = ((uv.getY(i) % 1) + 1) % 1;
            const px = Math.min(imgData.width - 1, Math.floor(u * imgData.width));
            const py = Math.min(imgData.height - 1, Math.floor(v * imgData.height));
            const idx = (py * imgData.width + px) * 4;
            colors[i * 3] = imgData.data[idx] / 255;
            colors[i * 3 + 1] = imgData.data[idx + 1] / 255;
            colors[i * 3 + 2] = imgData.data[idx + 2] / 255;
            const alpha = imgData.data[idx + 3] / 255;
            masks[i] = Math.max(nameTeamMask, alpha < 0.5 ? 1.0 : 0.0);
          } else {
            colors[i * 3] = fallbackColor.r;
            colors[i * 3 + 1] = fallbackColor.g;
            colors[i * 3 + 2] = fallbackColor.b;
            masks[i] = nameTeamMask;
          }
        }

        if (g.getAttribute('uv')) g.deleteAttribute('uv');
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        g.setAttribute('aTeamMask', new THREE.BufferAttribute(masks, 1));
        prepared.push(g);
      });

      if (prepared.length === 0) return null;
      const merged = mergeGeometries(prepared, false);
      for (const g of prepared) g.dispose();
      merged?.computeBoundingSphere();
      return merged ?? null;
    };

    const loadSafe = async (url: string): Promise<THREE.Group | null> => {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) return null;
        const gltf = await this.gltfLoader.loadAsync(url);
        return gltf.scene;
      } catch {
        return null;
      }
    };

    await Promise.all([
      ...unitFiles.map(async ([key, url]) => {
        const scene = await loadSafe(url);
        if (!scene) return;
        const g = extractMerged(scene);
        if (g) {
          this.unitGeometries.get(key)?.dispose();
          this.unitGeometries.set(key, g);
          loadedAny = true;
        }
      }),
      ...bldFiles.map(async ([key, url]) => {
        const scene = await loadSafe(url);
        if (!scene) return;
        const g = extractMerged(scene, /_Complete$/i) ?? extractMerged(scene);
        if (g) {
          this.buildingGeometries.get(`${key}_complete`)?.dispose();
          this.buildingGeometries.set(`${key}_complete`, g);
          loadedAny = true;
        }
      }),
      ...propFiles.map(async ([key, url]) => {
        const scene = await loadSafe(url);
        if (!scene) return;
        const g = extractMerged(scene);
        if (g) {
          this.propGeometries.get(key)?.dispose();
          this.propGeometries.set(key, g);
          loadedAny = true;
        }
      })
    ]);

    if (loadedAny && onModelLoaded) {
      onModelLoaded();
    }
  }

  public getBuildingGeometry(type: BuildingType, stage: ConstructionStage): THREE.BufferGeometry {
    if (stage === 'complete') {
      return this.buildingGeometries.get(`${type}_complete`)!;
    }
    return this.buildingGeometries.get(`stage_${stage}`)!;
  }

  private buildProceduralFallbacks(): void {
    // ==================== UNITS (400-800 tri style, clear silhouettes) ====================
    // 1. Villager: tunic, straw/hood hat, wooden axe/tool
    this.unitGeometries.set(
      'villager',
      buildMergedMeshGeometry([
        { geo: box(0.11, 0.28, 0.11, -0.09, 0.14, 0), color: 0x5c4033 }, // left leg
        { geo: box(0.11, 0.28, 0.11, 0.09, 0.14, 0), color: 0x5c4033 },  // right leg
        { geo: cyl(0.16, 0.21, 0.42, 6, 0, 0.46, 0), color: 0xd6cfc2, teamMask: 0.9 }, // team tunic
        { geo: dodeca(0.14, 0, 0.78, 0), color: 0xf1c29b }, // head
        { geo: cone(0.22, 0.12, 6, 0, 0.9, 0), color: 0xc29b59 }, // peasant hat
        { geo: box(0.05, 0.5, 0.05, 0.24, 0.56, 0.08, 0, 0.3, -0.2), color: 0x7c4a26 }, // axe handle
        { geo: box(0.14, 0.12, 0.04, 0.29, 0.76, 0.15), color: 0x94a3b8 } // axe head
      ])
    );

    // 2. Militia / Man-at-Arms: iron helm, team surcoat, kite shield & broadsword
    this.unitGeometries.set(
      'militia',
      buildMergedMeshGeometry([
        { geo: box(0.12, 0.3, 0.12, -0.1, 0.15, 0), color: 0x3f3f46 },
        { geo: box(0.12, 0.3, 0.12, 0.1, 0.15, 0), color: 0x3f3f46 },
        { geo: box(0.34, 0.46, 0.24, 0, 0.5, 0), color: 0xe2e8f0, teamMask: 0.95 }, // surcoat
        { geo: box(0.38, 0.12, 0.28, 0, 0.68, 0), color: 0x94a3b8 }, // steel pauldrons
        { geo: dodeca(0.14, 0, 0.85, 0), color: 0x94a3b8 }, // steel helm
        { geo: box(0.08, 0.42, 0.32, -0.24, 0.52, 0.08), color: 0xe2e8f0, teamMask: 1.0 }, // team shield
        { geo: box(0.05, 0.64, 0.09, 0.25, 0.66, 0.16, 0, 0.35, 0), color: 0xe2e8f0 } // broadsword
      ])
    );

    // 3. Spearman / Pikeman: tall gleaming pike & kettle helm
    this.unitGeometries.set(
      'spearman',
      buildMergedMeshGeometry([
        { geo: box(0.11, 0.3, 0.11, -0.09, 0.15, 0), color: 0x44403c },
        { geo: box(0.11, 0.3, 0.11, 0.09, 0.15, 0), color: 0x44403c },
        { geo: cyl(0.16, 0.2, 0.44, 6, 0, 0.48, 0), color: 0xd6d3d1, teamMask: 0.95 },
        { geo: dodeca(0.13, 0, 0.82, 0), color: 0xf1c29b },
        { geo: cone(0.24, 0.13, 7, 0, 0.92, 0), color: 0x94a3b8 }, // kettle helmet
        { geo: cyl(0.03, 0.03, 1.65, 5, 0.22, 0.86, 0.12, 0.18), color: 0x784421 }, // long pike shaft
        { geo: cone(0.07, 0.28, 4, 0.22, 1.72, 0.27), color: 0xe2e8f0 } // steel spearhead
      ])
    );

    // 4. Archer / Crossbowman: hooded cloak, quiver, large curved bow
    this.unitGeometries.set(
      'archer',
      buildMergedMeshGeometry([
        { geo: box(0.1, 0.28, 0.1, -0.08, 0.14, 0), color: 0x4d3b27 },
        { geo: box(0.1, 0.28, 0.1, 0.08, 0.14, 0), color: 0x4d3b27 },
        { geo: cyl(0.15, 0.21, 0.44, 6, 0, 0.48, 0), color: 0xd6d3d1, teamMask: 0.95 },
        { geo: cone(0.18, 0.28, 6, 0, 0.86, -0.02), color: 0xd6d3d1, teamMask: 0.9 }, // archer hood
        { geo: box(0.12, 0.32, 0.1, -0.08, 0.56, -0.18, 0, 0, 0.2), color: 0x7c4a26 }, // quiver
        { geo: box(0.05, 0.72, 0.08, 0.2, 0.58, 0.24, 0, 0, 0.1), color: 0x9a6532 }, // longbow limb
        { geo: box(0.03, 0.03, 0.48, 0.16, 0.58, 0.26), color: 0xe2e8f0 } // arrow nocked
      ])
    );

    // 5. Scout Cavalry / Knight: recognizable low-poly warhorse + armored rider + lance/pennant
    this.unitGeometries.set(
      'scout',
      buildMergedMeshGeometry([
        // Horse legs
        { geo: box(0.1, 0.44, 0.1, -0.14, 0.22, 0.28), color: 0x6b4423 },
        { geo: box(0.1, 0.44, 0.1, 0.14, 0.22, 0.28), color: 0x6b4423 },
        { geo: box(0.1, 0.44, 0.1, -0.14, 0.22, -0.28), color: 0x6b4423 },
        { geo: box(0.1, 0.44, 0.1, 0.14, 0.22, -0.28), color: 0x6b4423 },
        // Horse body + caparison
        { geo: box(0.38, 0.34, 0.84, 0, 0.56, 0), color: 0x85522a },
        { geo: box(0.42, 0.22, 0.62, 0, 0.58, 0), color: 0xe2e8f0, teamMask: 1.0 }, // team saddlecloth
        // Horse neck & head
        { geo: box(0.22, 0.38, 0.24, 0, 0.82, 0.36, 0, 0.38), color: 0x6b4423 },
        { geo: box(0.2, 0.18, 0.34, 0, 0.96, 0.52, 0, 0.2), color: 0x5c381a },
        // Rider torso, helmet, lance
        { geo: box(0.3, 0.4, 0.24, 0, 0.96, -0.02), color: 0xe2e8f0, teamMask: 0.95 },
        { geo: dodeca(0.14, 0, 1.28, -0.02), color: 0xcbd5e1 },
        { geo: cyl(0.03, 0.04, 1.35, 5, 0.25, 1.08, 0.38, 1.15), color: 0x7c4a26 }, // cavalry lance
        { geo: box(0.04, 0.18, 0.26, 0.25, 1.28, 0.78), color: 0xffffff, teamMask: 1.0 } // lance pennant
      ])
    );

    // ==================== BUILDINGS (Origin ground center 0,0,0) ====================
    // Town Center (4x4 footprint)
    this.buildingGeometries.set(
      'town_center_complete',
      buildMergedMeshGeometry([
        { geo: box(3.6, 0.24, 3.6, 0, 0.12, 0), color: 0x9ca3af }, // stone plinth
        { geo: box(2.8, 1.25, 2.2, 0, 0.86, -0.3), color: 0xe7dcc8 }, // main hall
        { geo: box(1.1, 2.2, 1.1, -1.05, 1.25, -0.65), color: 0xb4b8bf }, // keep tower
        { geo: cone(0.92, 0.95, 4, -1.05, 2.75, -0.65, Math.PI / 4), color: 0xe2e8f0, teamMask: 1.0 }, // keep spire
        { geo: cone(2.15, 1.15, 4, 0.25, 2.02, -0.3, Math.PI / 4), color: 0xe2e8f0, teamMask: 1.0 }, // main team roof
        { geo: box(1.1, 0.9, 0.25, 0.25, 0.65, 0.85), color: 0x5c3a21 }, // timber gate
        { geo: box(0.45, 0.85, 0.45, 1.2, 0.65, 1.15), color: 0x85522a }, // courtyard awning post
        { geo: box(1.4, 0.12, 0.95, 0.9, 1.12, 1.15), color: 0xe2e8f0, teamMask: 1.0 }, // awning
        { geo: cyl(0.05, 0.05, 1.2, 5, -1.05, 3.3, -0.65), color: 0xfef3c7 }, // flagpole
        { geo: box(0.55, 0.3, 0.05, -0.78, 3.7, -0.65), color: 0xffffff, teamMask: 1.0 } // fluttering banner
      ])
    );

    // House (2x2 footprint)
    this.buildingGeometries.set(
      'house_complete',
      buildMergedMeshGeometry([
        { geo: box(1.65, 0.14, 1.65, 0, 0.07, 0), color: 0x9ca3af },
        { geo: box(1.42, 0.88, 1.32, 0, 0.56, 0), color: 0xeaddc7 },
        { geo: cone(1.22, 0.86, 4, 0, 1.42, 0, Math.PI / 4), color: 0xd6d3d1, teamMask: 0.88 },
        { geo: box(0.32, 0.5, 0.12, 0, 0.36, 0.66), color: 0x6b4423 },
        { geo: box(0.24, 0.55, 0.24, 0.42, 1.35, -0.25), color: 0x78716c } // chimney
      ])
    );

    // Barracks (3x3 footprint)
    this.buildingGeometries.set(
      'barracks_complete',
      buildMergedMeshGeometry([
        { geo: box(2.7, 0.2, 2.7, 0, 0.1, 0), color: 0x8b8e94 },
        { geo: box(2.2, 1.15, 2.0, 0, 0.76, -0.1), color: 0x9ca3af },
        { geo: box(0.65, 1.65, 0.65, -0.95, 0.95, 0.82), color: 0x78716c }, // battlement corner 1
        { geo: box(0.65, 1.65, 0.65, 0.95, 0.95, 0.82), color: 0x78716c },  // battlement corner 2
        { geo: cone(1.65, 0.9, 4, 0, 1.78, -0.1, Math.PI / 4), color: 0xe2e8f0, teamMask: 1.0 },
        { geo: box(0.7, 0.85, 0.18, 0, 0.58, 0.92), color: 0x451a03 }, // ironbound gate
        { geo: box(0.38, 0.52, 0.08, -0.95, 1.35, 1.18), color: 0xffffff, teamMask: 1.0 }, // war banner
        { geo: box(0.38, 0.52, 0.08, 0.95, 1.35, 1.18), color: 0xffffff, teamMask: 1.0 }
      ])
    );

    // Archery Range (3x3 footprint)
    this.buildingGeometries.set(
      'archery_range_complete',
      buildMergedMeshGeometry([
        { geo: box(2.65, 0.14, 2.65, 0, 0.07, 0), color: 0xa1887f },
        { geo: box(2.1, 1.0, 1.25, 0, 0.62, -0.55), color: 0xd7ccc8 },
        { geo: cone(1.55, 0.8, 4, 0, 1.5, -0.55, Math.PI / 4), color: 0xe2e8f0, teamMask: 1.0 },
        // Practice targets in front courtyard!
        { geo: cyl(0.34, 0.34, 0.12, 8, -0.65, 0.55, 0.85, Math.PI / 2), color: 0xfef3c7 },
        { geo: cyl(0.16, 0.16, 0.14, 8, -0.65, 0.55, 0.87, Math.PI / 2), color: 0xef4444 },
        { geo: cyl(0.34, 0.34, 0.12, 8, 0.65, 0.55, 0.85, Math.PI / 2), color: 0xfef3c7 },
        { geo: cyl(0.16, 0.16, 0.14, 8, 0.65, 0.55, 0.87, Math.PI / 2), color: 0xef4444 }
      ])
    );

    // Lumber Camp (2x2 footprint)
    this.buildingGeometries.set(
      'lumber_camp_complete',
      buildMergedMeshGeometry([
        { geo: box(1.75, 0.12, 1.75, 0, 0.06, 0), color: 0x8d6e63 },
        { geo: box(1.3, 0.72, 1.1, -0.1, 0.46, -0.15), color: 0x8d5b34 },
        { geo: cone(1.05, 0.65, 4, -0.1, 1.12, -0.15, Math.PI / 4), color: 0xe2e8f0, teamMask: 0.9 },
        // Stacked logs
        { geo: cyl(0.14, 0.14, 0.9, 6, 0.45, 0.24, 0.52, 0, Math.PI / 2), color: 0x6d4c41 },
        { geo: cyl(0.14, 0.14, 0.9, 6, 0.45, 0.46, 0.44, 0, Math.PI / 2), color: 0x795548 }
      ])
    );

    // Mining Camp (2x2 footprint)
    this.buildingGeometries.set(
      'mining_camp_complete',
      buildMergedMeshGeometry([
        { geo: box(1.75, 0.14, 1.75, 0, 0.07, 0), color: 0x78716c },
        { geo: box(1.25, 0.75, 1.15, 0, 0.48, -0.1), color: 0x9ca3af },
        { geo: cone(1.05, 0.62, 4, 0, 1.14, -0.1, Math.PI / 4), color: 0xe2e8f0, teamMask: 0.95 },
        { geo: dodeca(0.28, 0.55, 0.26, 0.52), color: 0xf59e0b }, // mined ore heap
        { geo: dodeca(0.22, -0.52, 0.24, 0.55), color: 0x94a3b8 }
      ])
    );

    // Farm (2x2 footprint, walkable golden wheat rows)
    this.buildingGeometries.set(
      'farm_complete',
      buildMergedMeshGeometry([
        { geo: box(1.88, 0.08, 1.88, 0, 0.04, 0), color: 0x6b4423 }, // tilled soil
        { geo: box(1.65, 0.16, 0.28, 0, 0.14, -0.58), color: 0xeab308 },
        { geo: box(1.65, 0.16, 0.28, 0, 0.14, -0.18), color: 0xfacc15 },
        { geo: box(1.65, 0.16, 0.28, 0, 0.14, 0.22), color: 0xeab308 },
        { geo: box(1.65, 0.16, 0.28, 0, 0.14, 0.62), color: 0xfacc15 }
      ])
    );

    // Modular Construction Stages (scaled dynamically by building footprint)
    // Foundation (wooden stakes & packed dirt)
    this.buildingGeometries.set(
      'stage_foundation',
      buildMergedMeshGeometry([
        { geo: box(0.92, 0.08, 0.92, 0, 0.04, 0), color: 0x7c5c3e },
        { geo: box(0.08, 0.42, 0.08, -0.4, 0.21, -0.4), color: 0x9a6b3d },
        { geo: box(0.08, 0.42, 0.08, 0.4, 0.21, -0.4), color: 0x9a6b3d },
        { geo: box(0.08, 0.42, 0.08, -0.4, 0.21, 0.4), color: 0x9a6b3d },
        { geo: box(0.08, 0.42, 0.08, 0.4, 0.21, 0.4), color: 0x9a6b3d },
        { geo: box(0.84, 0.06, 0.06, 0, 0.28, -0.4), color: 0xc29b61 },
        { geo: box(0.84, 0.06, 0.06, 0, 0.28, 0.4), color: 0xc29b61 }
      ])
    );

    // Scaffold (50% built timber frame + banner)
    this.buildingGeometries.set(
      'stage_scaffold',
      buildMergedMeshGeometry([
        { geo: box(0.92, 0.1, 0.92, 0, 0.05, 0), color: 0x7c5c3e },
        { geo: box(0.76, 0.48, 0.76, 0, 0.32, 0), color: 0xc2b29b },
        { geo: box(0.07, 0.92, 0.07, -0.4, 0.46, -0.4), color: 0x85522a },
        { geo: box(0.07, 0.92, 0.07, 0.4, 0.46, -0.4), color: 0x85522a },
        { geo: box(0.07, 0.92, 0.07, -0.4, 0.46, 0.4), color: 0x85522a },
        { geo: box(0.07, 0.92, 0.07, 0.4, 0.46, 0.4), color: 0x85522a },
        { geo: box(0.84, 0.06, 0.84, 0, 0.78, 0), color: 0xa67c52 },
        { geo: box(0.28, 0.22, 0.06, 0, 0.86, 0.42), color: 0xffffff, teamMask: 1.0 }
      ])
    );

    // Rubble (destroyed state)
    this.buildingGeometries.set(
      'stage_rubble',
      buildMergedMeshGeometry([
        { geo: box(0.88, 0.1, 0.88, 0, 0.05, 0), color: 0x3f3a34 },
        { geo: dodeca(0.24, -0.22, 0.16, 0.18), color: 0x6b7280 },
        { geo: dodeca(0.2, 0.24, 0.14, -0.16), color: 0x57534e },
        { geo: box(0.55, 0.08, 0.1, 0.05, 0.22, 0.08, 0.6, 0.2, 0.35), color: 0x451a03 }
      ])
    );

    // ==================== ENVIRONMENT PROPS (150-400 tris, instanced) ====================
    this.propGeometries.set(
      'pine_tree',
      buildMergedMeshGeometry([
        { geo: cyl(0.09, 0.14, 0.65, 5, 0, 0.32, 0), color: 0x6b4423 },
        { geo: cone(0.52, 0.95, 6, 0, 0.95, 0), color: 0x1e5631 },
        { geo: cone(0.42, 0.85, 6, 0, 1.48, 0, 0.5), color: 0x266d3b },
        { geo: cone(0.28, 0.68, 6, 0, 1.92, 0), color: 0x2e8540 }
      ])
    );

    this.propGeometries.set(
      'oak_tree',
      buildMergedMeshGeometry([
        { geo: cyl(0.11, 0.17, 0.72, 6, 0, 0.36, 0), color: 0x734b28 },
        { geo: dodeca(0.52, 0, 1.15, 0, 1.08, 0.86, 1.05), color: 0x3f7d20 },
        { geo: dodeca(0.38, 0.28, 1.32, 0.18), color: 0x539e2b },
        { geo: dodeca(0.34, -0.26, 1.24, -0.18), color: 0x356b1c }
      ])
    );

    this.propGeometries.set(
      'berry_bush',
      buildMergedMeshGeometry([
        { geo: dodeca(0.38, 0, 0.28, 0, 1.15, 0.78, 1.15), color: 0x2f6e31 },
        { geo: dodeca(0.24, 0.22, 0.26, 0.16), color: 0x3a843d },
        { geo: dodeca(0.08, 0.16, 0.45, 0.22), color: 0xe11d48 },
        { geo: dodeca(0.08, -0.18, 0.42, 0.18), color: 0xf43f5e },
        { geo: dodeca(0.08, 0.05, 0.48, -0.2), color: 0xe11d48 },
        { geo: dodeca(0.08, -0.22, 0.36, -0.12), color: 0xbe123c }
      ])
    );

    this.propGeometries.set(
      'gold_mine',
      buildMergedMeshGeometry([
        { geo: dodeca(0.46, 0, 0.28, 0, 1.25, 0.72, 1.1), color: 0x78716c },
        { geo: dodeca(0.3, 0.26, 0.36, 0.14), color: 0xf59e0b },
        { geo: dodeca(0.24, -0.24, 0.34, -0.12), color: 0xfbbf24 },
        { geo: dodeca(0.18, 0.04, 0.48, 0.18), color: 0xfde047 }
      ])
    );

    this.propGeometries.set(
      'stone_quarry',
      buildMergedMeshGeometry([
        { geo: dodeca(0.48, 0, 0.28, 0, 1.3, 0.74, 1.12), color: 0x94a3b8 },
        { geo: dodeca(0.3, 0.28, 0.34, 0.18), color: 0xcbd5e1 },
        { geo: dodeca(0.26, -0.24, 0.32, -0.14), color: 0x64748b }
      ])
    );
  }

  public dispose(): void {
    this.dracoLoader.dispose();
    for (const g of this.unitGeometries.values()) g.dispose();
    for (const g of this.buildingGeometries.values()) g.dispose();
    for (const g of this.propGeometries.values()) g.dispose();
    this.teamMaterials[0].dispose();
    this.teamMaterials[1].dispose();
    this.propMaterial.dispose();
    this.ghostValidMaterial.dispose();
    this.ghostInvalidMaterial.dispose();
  }
}
