import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AlternateEpoch } from '../game/epochs';
import packsJson from '../data/historicalPacks.json';

type PackManifest = { models: string[]; people: string[] };
/** Periods without a Blender pack (the 1944 scene is fully procedural) have no entry. */
const packs = packsJson as unknown as Partial<Record<HistoricalPack, PackManifest>>;
import { beginLoad, endLoad } from '../rendering/LoadMetrics';

export const historicalModelIds = [
  'bronze_hut','iron_hut','roman_portico','donnino_church','medieval_church',
  'roman_domus','ottocento_shop','fifties_shop','seventies_shop','nineties_shop',
  'future_hall','medieval_cottage','donnino_cottage','roman_amphora','medieval_well','nineties_booth','eighties_arcade',
  'bronze_store','iron_workshop','roman_taberna','donnino_hospice','medieval_hall',
  'ottocento_palazzo','fifties_bar','seventies_cinema','nineties_video','future_garden',
  'roman_bridge','timber_bridge','iron_kiln','roman_milestone','gas_lamp','fifties_bicycle',
  'seventies_scooter','nineties_rack','future_solar_tree','eighties_scooter','eighties_video',
  'ottocento_carriage','bronze_loom','eighties_fascia','ottocento_theatre','fifties_station',
  'bronze_fishing_dryer','iron_market','roman_fountain','donnino_marker','medieval_stall',
  'ottocento_kiosk','fifties_phone','seventies_vending','nineties_atm','future_bench'
] as const;
export type HistoricalModelId = typeof historicalModelIds[number];
const templates = new Map<HistoricalModelId, THREE.Object3D>();
export type HistoricalPersonStyle=AlternateEpoch|'eighties';
const people = new Map<string,THREE.Object3D>();
const personStyles:HistoricalPersonStyle[]=['bronze','iron','roman','donnino','medieval','ottocento',
  'fifties','seventies','eighties','nineties','future'];
export type HistoricalPack = AlternateEpoch | 'eighties';
type LoadedPack = { scene: THREE.Object3D };
const loaded = new Map<HistoricalPack, LoadedPack>();
const pending = new Map<HistoricalPack, { promise: Promise<boolean>; controller: AbortController }>();


/** Models share their geometry and material across instances and across scenes. */
export function installHistoricalAssets(root: THREE.Object3D,
  ids: readonly HistoricalModelId[] = historicalModelIds,
  styles: readonly HistoricalPersonStyle[] = personStyles): boolean {
  const found = new Map<HistoricalModelId, THREE.Object3D>();
  for (const id of ids) {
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
  const foundPeople=new Map<string,THREE.Object3D>();
  for(const style of styles) for(const suffix of ['', '_alt']) {
    const tag=style+suffix,source=root.getObjectByName('hist_person_'+tag);
    if(!source || !source.getObjectByName('p_'+tag+'_body'))return false;
    const person=source.clone(true);person.position.set(0,0,0);
    person.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.sharedHistoricalAsset=true;});
    foundPeople.set(tag,person);
  }
  people.clear();for(const [id,person] of foundPeople)people.set(id,person);
  templates.clear();
  for(const [id,model] of found) templates.set(id,model);
  return true;
}

/** Fetch only the requested period. Loading is independent of activation so
 * an old world can keep using its own templates during a transition. */
export function prepareHistoricalAssets(era: HistoricalPack): Promise<boolean> {
  // The 1944 scene is fully procedural: there is no Blender pack to download.
  if (!packs[era]?.models.length) return Promise.resolve(false);
  if (loaded.has(era)) return Promise.resolve(true);
  const existing = pending.get(era);
  if (existing) return existing.promise;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const task = (async () => {
    const started = beginLoad();
    let ok = false;
    try {
      const response = await fetch(import.meta.env.BASE_URL+'models/history/'+era+'.glb', { signal: controller.signal });
      if (!response.ok) return false;
      const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
      if (controller.signal.aborted) return false;
      loaded.set(era, { scene: gltf.scene });
      ok = true;
      return true;
    } catch { return false; }
    finally {
      clearTimeout(timeout);
      if (pending.get(era)?.controller === controller) pending.delete(era);
      endLoad('history-'+era, started, ok);
    }
  })();
  pending.set(era, { promise: task, controller });
  return task;
}

export function activateHistoricalAssets(era: HistoricalPack): boolean {
  const pack = loaded.get(era);
  const manifest = packs[era];
  if (!pack || !manifest?.models.length) { templates.clear(); people.clear(); return false; }
  return installHistoricalAssets(pack.scene, manifest.models as HistoricalModelId[], manifest.people as HistoricalPersonStyle[]);
}

/** Release GPU resources after the previous world and its instances are removed. */
export function releaseHistoricalAssets(keep?: HistoricalPack): void {
  for (const [era, request] of pending) {
    if (era !== keep) { request.controller.abort(); pending.delete(era); }
  }
  for (const [era, pack] of loaded) {
    if (era === keep) continue;
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    pack.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      geometries.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    loaded.delete(era);
  }
  if (!keep) { templates.clear(); people.clear(); }
}

/** Fit an original model to the same footprint as its procedural fallback. */
export function placeHistoricalModel(
  scene: THREE.Object3D, id: HistoricalModelId, x:number, z:number,
  width:number, depth:number, height:number, y=0, angle=0
): boolean {
  const template=templates.get(id);
  if(!template) return false;
  const [w,h,d]=template.userData.size as number[];
  const instance=template.clone(true);
  instance.name='placed_'+id;
  instance.scale.set(width/w,height/h,depth/d);
  instance.position.set(x,y,z);
  instance.rotation.y=angle;
  scene.add(instance);
  return true;
}


export interface HistoricalWalker {
  group:THREE.Object3D;
  pose:(phase:number,reduced:boolean)=>void;
}
/** Clone transforms and share Blender meshes. Each walker owns its joint animation. */
export function createHistoricalWalker(style:HistoricalPersonStyle,variant=false):HistoricalWalker|null {
  const tag=style+(variant?'_alt':'');
  const template=people.get(tag);if(!template)return null;
  const group=template.clone(true);
  const joint=(name:string)=>group.getObjectByName('p_'+tag+'_'+name);
  const body=joint('body'),head=joint('head');
  const legs=[joint('left_leg'),joint('right_leg')],shins=[joint('left_shin'),joint('right_shin')];
  const arms=[joint('left_arm'),joint('right_arm')],forearms=[joint('left_forearm'),joint('right_forearm')];
  return {group,pose(phase,reduced){
    const swing=reduced?0:Math.sin(phase)*.48;
    if(body)body.rotation.z=reduced?0:Math.sin(phase)*.025;
    if(head)head.rotation.y=reduced?0:Math.sin(phase*.23)*.20;
    for(let i=0;i<2;i++){
      const side=i?-1:1;
      if(legs[i])legs[i]!.rotation.x=side*swing;
      if(shins[i])shins[i]!.rotation.x=reduced?0:Math.max(0,-side*swing)*.65;
      if(arms[i])arms[i]!.rotation.x=-side*swing*.8;
      if(forearms[i])forearms[i]!.rotation.x=-.12;
    }
  }};
}
