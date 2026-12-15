import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const historicalModelIds = [
  'bronze_hut','iron_hut','roman_portico','donnino_church','medieval_church',
  'roman_domus','ottocento_shop','fifties_shop','seventies_shop','nineties_shop',
  'future_hall','medieval_cottage','donnino_cottage','roman_amphora','medieval_well','nineties_booth','eighties_arcade'
] as const;
export type HistoricalModelId = typeof historicalModelIds[number];
const templates = new Map<HistoricalModelId, THREE.Object3D>();
let loading: Promise<boolean> | null = null;

/** Models share their geometry and material across instances and across scenes. */
export function installHistoricalAssets(root: THREE.Object3D): boolean {
  const found = new Map<HistoricalModelId, THREE.Object3D>();
  for (const id of historicalModelIds) {
    const source = root.getObjectByName('hist_' + id);
    if (!source) return false;
    const model = source.clone(true);
    model.position.set(0,0,0);
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    if (bounds.isEmpty()) return false;
    const size = bounds.getSize(new THREE.Vector3());
    if (Math.min(size.x,size.y,size.z) <= 0) return false;
    const center = bounds.getCenter(new THREE.Vector3());
    const normalized = new THREE.Group();
    model.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
    model.traverse(o=>{ if(o instanceof THREE.Mesh) o.userData.sharedHistoricalAsset=true; });
    normalized.add(model);
    normalized.userData.size=[size.x,size.y,size.z];
    found.set(id,normalized);
  }
  templates.clear();
  for(const [id,model] of found) templates.set(id,model);
  return true;
}

export function prepareHistoricalAssets(): Promise<boolean> {
  if(loading) return loading;
  loading=(async()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),6000);
    try {
      const response=await fetch('./models/historical-eras.glb',{signal:controller.signal});
      if(!response.ok) return false;
      const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
      return installHistoricalAssets(gltf.scene);
    } catch { return false; }
    finally { clearTimeout(timeout); }
  })();
  return loading;
}

/** Fit an original model to the same footprint as its procedural fallback. */
export function placeHistoricalModel(
  scene: THREE.Object3D, id: HistoricalModelId, x:number, z:number,
  width:number, depth:number, height:number, y=0
): boolean {
  const template=templates.get(id);
  if(!template) return false;
  const [w,h,d]=template.userData.size as number[];
  const instance=template.clone(true);
  instance.name='placed_'+id;
  instance.scale.set(width/w,height/h,depth/d);
  instance.position.set(x,y,z);
  scene.add(instance);
  return true;
}
