import { shops } from '../data/shops';
import { VILLAGE_URL } from './village';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BELL_TOWER, OBELISK } from '../data/town';

export interface LandmarkPlacement {
  file: string;
  x: number;
  z: number;
  /** World-space unit normal that the model's front (+Z in Three.js) faces. */
  frontX: number;
  frontZ: number;
  scale?: number;
}

/**
 * Exact real-world placements matching the DBTR / OSM footprints and AGEA 2023
 * orthophoto of Fidenza. Every Blender model has its front facade facing -Y
 * in Blender (= +Z in Three.js after glTF Y-up export), so rotation.y =
 * atan2(frontX, frontZ) aligns local +Z directly with the street/square normal.
 */
export const BLENDER_LANDMARKS: LandmarkPlacement[] = [
  {
    /* Cattedrale di San Donnino: west Antelami facade faces Piazza Duomo. */
    file: 'duomo.glb',
    x: -267.4,
    z: 2.4,
    frontX: -0.997,
    frontZ: -0.075
  },
  {
    /* Palazzo Comunale (1875 Girolamo Magnani): north 5-arch Gothic facade faces Piazza Garibaldi & Obelisk. */
    file: 'palazzo_comunale.glb',
    x: -27.8,
    z: 66.2,
    frontX: 0.375,
    frontZ: -0.927
  },
  {
    /* Teatro Girolamo Magnani: neoclassical 5-arch portico faces SE onto Piazza Giuseppe Verdi. */
    file: 'teatro_magnani.glb',
    x: -95.0,
    z: 70.9,
    frontX: 0.832,
    frontZ: 0.555
  },
  {
    /* Porta di San Donnino / Torre Medievale (1364): outer face NNW toward Ponte Romano, walkable arch NNW-SSE. */
    file: 'porta_sandonnino.glb',
    x: -305.2,
    z: -47.7,
    frontX: -0.342,
    frontZ: -0.94
  },
  {
    /* Stazione di Fidenza: bright Giallo Parma 15-bay facade faces SSW onto Piazza della Repubblica. */
    file: 'stazione_fidenza.glb',
    x: 174.8,
    z: -123.6,
    frontX: -0.342,
    frontZ: 0.94
  },
  {
    /* Santuario della Gran Madre di Dio: Baroque facade faces NNE onto Via Carducci, tiburio & tall belfry behind. */
    file: 'gran_madre.glb',
    x: 417.7,
    z: 146.6,
    frontX: 0.324,
    frontZ: -0.946
  },
  {
    /* Chiesa di San Pietro Apostolo: 17th-century facade faces NE onto Piazza Don Vincenzo Gioberti. */
    file: 'san_pietro.glb',
    x: -268.9,
    z: 199.5,
    frontX: 0.647,
    frontZ: -0.763
  },
  {
    /* Obelisco a Giuseppe Garibaldi (1884) in Piazza Garibaldi. */
    file: 'obelisco_garibaldi.glb',
    x: OBELISK.x,
    z: OBELISK.z,
    frontX: 0.375,
    frontZ: -0.927
  },
  {
    /* Campanile beside Piazza Duomo (hollow open belfry housing the animated dusk bell). */
    file: 'campanile_duomo.glb',
    x: BELL_TOWER.x,
    z: BELL_TOWER.z,
    frontX: 0,
    frontZ: 1
  }
];

export interface BarDehorsPlacement {
  id: string;
  x: number;
  z: number;
  frontX: number;
  frontZ: number;
  awningTint?: number;
}

/** Modular Blender Italian café storefronts & sidewalk tables placed against real building facades. */
export const BAR_DEHORS: BarDehorsPlacement[] = [
  ...shops.map(shop => ({
    id: shop.id,
    x: shop.x - shop.facadeOffset * Math.sin(shop.angle),
    z: shop.z - shop.facadeOffset * Math.cos(shop.angle),
    frontX: Math.sin(shop.angle),
    frontZ: Math.cos(shop.angle),
    awningTint: shop.color
  })),
  {
    /* Caffè Nuovo — Piazza Garibaldi west arcade facing the Garibaldi Obelisk. */
    id: 'caffenuovo',
    x: -35.1,
    z: 25.8,
    frontX: 0.915,
    frontZ: 0.403,
    awningTint: 0xffffff
  },
  {
    /* Caffè Pasticceria Madeleine — Via Agostino Berenini. */
    id: 'madeleine',
    x: 140.2,
    z: 70.9,
    frontX: -0.417,
    frontZ: 0.909,
    awningTint: 0xf4dca8
  },
  {
    /* Bar Cavour — pedestrian Via Camillo Benso di Cavour. */
    id: 'barcavour',
    x: -95.9,
    z: -25.9,
    frontX: -0.344,
    frontZ: 0.939,
    awningTint: 0xd9e8d4
  },
  {
    /* Bar Diana — southern historic centre. */
    id: 'bar',
    x: 37.1,
    z: 177.0,
    frontX: 1,
    frontZ: 0,
    awningTint: 0xffffff
  },
  {
    /* Taverna del Pellegrino — Via Francigena stop near Piazza Matteotti. */
    id: 'taverna',
    x: 76.8,
    z: 104.0,
    frontX: -1,
    frontZ: 0,
    awningTint: 0xe8c49a
  }
];

export interface LoadedModels {
  landmarksGroup: THREE.Group;
  heroTemplates: Map<string, THREE.Object3D>;
  cloneHero(name: string): THREE.Object3D | null;
}

export const MODEL_FILES = [
  ...BLENDER_LANDMARKS.map((item) => `./models/${item.file}`),
  './models/bar_dehors.glb',
  './models/hero_props.glb',
  VILLAGE_URL
];

function tunePbrHierarchy(root: THREE.Object3D, maxAnisotropy: number): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.map) {
          mat.map.anisotropy = Math.min(8, maxAnisotropy);
          mat.map.needsUpdate = true;
        }
        mat.envMapIntensity = 0.72;
      }
    }
  });
}

/**
 * Loads all Blender 5.3 .glb architectural models asynchronously without
 * blocking the initial render frame, then mounts them into the scene and
 * returns reusable hero prop templates for interiors & vehicles.
 */
export async function loadBlenderModels(
  scene: THREE.Scene,
  maxAnisotropy: number,
  onHeroReady?: (models: LoadedModels) => void
): Promise<LoadedModels> {
  const loader = new GLTFLoader();
  const landmarksGroup = new THREE.Group();
  landmarksGroup.name = 'BlenderLandmarks';
  scene.add(landmarksGroup);
  const heroTemplates = new Map<string, THREE.Object3D>();

  const api: LoadedModels = {
    landmarksGroup,
    heroTemplates,
    cloneHero(name: string): THREE.Object3D | null {
      const tpl = heroTemplates.get(name);
      if (!tpl) return null;
      const copy = tpl.clone(true);
      copy.position.set(0, 0, 0);
      copy.rotation.set(0, 0, 0);
      copy.scale.set(1, 1, 1);
      return copy;
    }
  };

  const loadOne = (file: string): Promise<THREE.Group | null> =>
    loader
      .loadAsync(`./models/${file}`)
      .then((gltf) => {
        tunePbrHierarchy(gltf.scene, maxAnisotropy);
        return gltf.scene;
      })
      .catch((err) => {
        console.warn(`[BORGO] Failed to load ./models/${file}:`, err);
        return null;
      });

  const landmarkJobs = BLENDER_LANDMARKS.map(async (placement) => {
    const model = await loadOne(placement.file);
    if (!model) return;
    model.position.set(placement.x, 0, placement.z);
    model.rotation.y = Math.atan2(placement.frontX, placement.frontZ);
    if (placement.scale) model.scale.setScalar(placement.scale);
    landmarksGroup.add(model);
  });

  const dehorsJob = loadOne('bar_dehors.glb').then((template) => {
    if (!template) return;
    for (const spot of BAR_DEHORS) {
      const inst = template.clone(true);
      inst.position.set(spot.x, 0, spot.z);
      inst.rotation.y = Math.atan2(spot.frontX, spot.frontZ);
      if (spot.awningTint && spot.awningTint !== 0xffffff) {
        inst.traverse((node) => {
          if (node instanceof THREE.Mesh && node.name.includes('awning_red')) {
            const mat = (node.material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(spot.awningTint!);
            node.material = mat;
          }
        });
      }
      landmarksGroup.add(inst);
    }
  });

  const heroJob = loadOne('hero_props.glb').then((pack) => {
    if (!pack) return;
    for (const child of pack.children) {
      heroTemplates.set(child.name, child);
    }
    onHeroReady?.(api);
  });

  await Promise.all([...landmarkJobs, dehorsJob, heroJob]);
  return api;
}
