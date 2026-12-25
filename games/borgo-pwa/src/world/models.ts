import { SQUARE_BARS } from '../data/squareBars';
import { shops } from '../data/shops';
import { VILLAGE_URL } from './village';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { renderProfile, type RenderQuality } from '../rendering/RenderProfiles';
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
  /* Original bars around Piazza Garibaldi (see data/squareBars.ts). */
  ...SQUARE_BARS.map(bar => ({
    id: bar.id,
    x: bar.facade.x,
    z: bar.facade.z,
    frontX: bar.front.x,
    frontZ: bar.front.z,
    awningTint: bar.awning
  })),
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
  updateLandmarks(position:{x:number;z:number},quality:RenderQuality,active:boolean,seconds:number):void;
}

export const MODEL_FILES = [
  ...BLENDER_LANDMARKS.map((item) => `./models/${item.file}`),
  './models/bar_dehors.glb',
  './models/hero_props.glb',
  VILLAGE_URL,
  './models/interiors.glb'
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
  onHeroReady?: (models: LoadedModels) => void,
  onLandmarkChange?: (file:string,loaded:boolean) => void
): Promise<LoadedModels> {
  const loader = new GLTFLoader();
  const landmarksGroup = new THREE.Group();
  landmarksGroup.name = 'BlenderLandmarks';
  scene.add(landmarksGroup);
  const heroTemplates = new Map<string, THREE.Object3D>();

  const mounted=new Map<string,THREE.Group>();
  const pending=new Set<string>();
  const retryAfter=new Map<string,number>();
  let streamPosition={x:0,z:0}, streamActive=false, streamRadius=450, streamTime=0;
  // Each streamed GLB owns its resources. Shared templates are never disposed here.
  const disposeModel=(model:THREE.Object3D)=>{
    const geometries=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>(), textures=new Set<THREE.Texture>();
    model.removeFromParent();
    model.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      geometries.add(o.geometry);
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        materials.add(mat);
        for(const value of Object.values(mat))if(value instanceof THREE.Texture)textures.add(value);
      }
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  };
  const distance=(p:LandmarkPlacement)=>Math.hypot(p.x-streamPosition.x,p.z-streamPosition.z);
  const api: LoadedModels = {
    landmarksGroup,
    heroTemplates,
    updateLandmarks(position,quality,active,seconds) {
      streamPosition={x:position.x,z:position.z};streamActive=active;
      streamRadius=renderProfile(quality,false).streamRadius;streamTime=seconds;
      for(const placement of BLENDER_LANDMARKS){
        const model=mounted.get(placement.file);
        if(model && (!active || distance(placement)>streamRadius+80)){
          disposeModel(model);mounted.delete(placement.file);onLandmarkChange?.(placement.file,false);
        }
      }
      if(!active)return;
      const candidates=BLENDER_LANDMARKS.filter(p=>!mounted.has(p.file) && !pending.has(p.file)
        && distance(p)<=streamRadius && (retryAfter.get(p.file)??0)<=seconds)
        .sort((a,b)=>distance(a)-distance(b));
      for(const placement of candidates.slice(0,Math.max(0,2-pending.size))){
        pending.add(placement.file);
        void loadOne(placement.file).then(model=>{
          pending.delete(placement.file);
          if(!model){retryAfter.set(placement.file,streamTime+30);return;}
          if(!streamActive || distance(placement)>streamRadius+80){disposeModel(model);return;}
          model.position.set(placement.x,0,placement.z);
          model.rotation.y=Math.atan2(placement.frontX,placement.frontZ);
          if(placement.scale)model.scale.setScalar(placement.scale);
          landmarksGroup.add(model);mounted.set(placement.file,model);
          onLandmarkChange?.(placement.file,true);
        });
      }
    },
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

  const dehorsJob = loadOne('bar_dehors.glb').then((template) => {
    if (!template) return;
    template.updateMatrixWorld(true);
    const placementMatrix=new THREE.Matrix4(), matrix=new THREE.Matrix4(), pose=new THREE.Object3D();
    // Batch each source mesh within a district, preserving the GLB hierarchy transforms.
    const areas=new Map<string,BarDehorsPlacement[]>();
    for(const spot of BAR_DEHORS){
      const key=Math.floor(spot.x/96)+':'+Math.floor(spot.z/96);
      const area=areas.get(key)??[];area.push(spot);areas.set(key,area);
    }
    template.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      const tintable=node.name.includes('awning_red') && node.material instanceof THREE.MeshStandardMaterial;
      const sourceMaterial=node.material;
      let material=sourceMaterial;
      let originalColor:THREE.Color|undefined;
      if(tintable && sourceMaterial instanceof THREE.MeshStandardMaterial){
        originalColor=sourceMaterial.color.clone();
        material=sourceMaterial.clone();material.color.setHex(0xffffff);
      }
      for(const spots of areas.values()){
        const inst=new THREE.InstancedMesh(node.geometry,material,spots.length);
        inst.name=node.name;inst.userData.spatialBatch=true;
        inst.castShadow=node.castShadow;inst.receiveShadow=node.receiveShadow;
        spots.forEach((spot,i)=>{
          pose.position.set(spot.x,0,spot.z);
          pose.rotation.set(0,Math.atan2(spot.frontX,spot.frontZ),0);
          pose.updateMatrix();placementMatrix.copy(pose.matrix);
          matrix.multiplyMatrices(placementMatrix,node.matrixWorld);
          inst.setMatrixAt(i,matrix);
          if(originalColor)inst.setColorAt(i,spot.awningTint && spot.awningTint!==0xffffff
            ? new THREE.Color(spot.awningTint) : originalColor);
        });
        landmarksGroup.add(inst);
      }
    });
  });

  const heroJob = loadOne('hero_props.glb').then((pack) => {
    if (!pack) return;
    for (const child of pack.children) {
      heroTemplates.set(child.name, child);
    }
    onHeroReady?.(api);
  });

  await Promise.all([dehorsJob, heroJob]);
  return api;
}
