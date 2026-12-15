import * as THREE from 'three';
import { renderProfile, type RenderQuality } from '../rendering/RenderProfiles';

export interface StreamCell<T> { key:string; x:number; z:number; items:T[] }
export type StreamLevel='near'|'far';
interface Entry { group:THREE.Group; level:StreamLevel; detailed:boolean }

/** Owns generated cell geometry. Shared source geometries and materials stay with their owners. */
export function disposeCell(group:THREE.Group) {
  group.traverse(o=>{
    if(o instanceof THREE.InstancedMesh)o.dispose();
    if(o instanceof THREE.Mesh && o.userData.ownedCellGeometry) o.geometry.dispose();
  });
  group.removeFromParent();
}

export class SpatialStream<T> {
  private entries=new Map<string,Entry>();
  private queue:{cell:StreamCell<T>;level:StreamLevel;distance:number}[]=[];
  private lastPlan=-Infinity;
  private lastX=Infinity;
  private lastZ=Infinity;
  private lastQuality:RenderQuality|undefined;
  constructor(private parent:THREE.Object3D,private cells:StreamCell<T>[],
    private build:(cell:StreamCell<T>,level:StreamLevel,detailed:boolean)=>THREE.Group,private cellSize=128) {}
  get loadedCount(){return this.entries.size;}
  invalidate(key:string) {
    const old=this.entries.get(key);
    if(old){disposeCell(old.group);this.entries.delete(key);}
    this.lastPlan=-Infinity;
  }
  clear() {
    const changed=this.entries.size>0;
    for(const entry of this.entries.values())disposeCell(entry.group);
    this.entries.clear();this.queue=[];this.lastPlan=-Infinity;
    return changed;
  }
  update(p:{x:number;z:number},quality:RenderQuality,mobile:boolean,active:boolean,seconds:number) {
    if(!active)return this.clear();
    const profile=renderProfile(quality,mobile);
    if(seconds-this.lastPlan>.35 || Math.hypot(p.x-this.lastX,p.z-this.lastZ)>12 || this.lastQuality!==quality) {
      this.lastPlan=seconds;this.lastX=p.x;this.lastZ=p.z;this.lastQuality=quality;
      const half=this.cellSize/2;
      const distance=(c:StreamCell<T>)=>Math.hypot(Math.max(0,Math.abs(c.x-p.x)-half),
        Math.max(0,Math.abs(c.z-p.z)-half));
      const wanted=new Map<string,StreamLevel>();
      this.queue=[];
      for(const cell of this.cells){
        const d=distance(cell), old=this.entries.get(cell.key);
        if(d>profile.streamRadius+(old?80:0))continue;
        // A wider exit distance prevents flicker at the detail boundary.
        const level:StreamLevel=d<profile.detailRadius+(old?.level==='near'?25:0)?'near':'far';
        wanted.set(cell.key,level);
        if(!old || old.level!==level || old.detailed!==(level==='near' && quality!=='eco'))this.queue.push({cell,level,distance:d+(level==='far'?1000:0)});
      }
      let changed=false;
      for(const [key,entry] of this.entries)if(!wanted.has(key)){
        disposeCell(entry.group);this.entries.delete(key);changed=true;
      }
      this.queue.sort((a,b)=>a.distance-b.distance);
      if(changed) {
        // Queue processing below also marks the shadow map dirty.
        if(!this.queue.length)return true;
        this.evicted=true;
      }
    }
    let changed=this.evicted;this.evicted=false;
    // Bound work per frame. Near cells are built first.
    for(let i=0;i<2 && this.queue.length;i++){
      const task=this.queue.shift()!;
      const detailed=task.level==='near' && quality!=='eco';
      const group=this.build(task.cell,task.level,detailed);
      const old=this.entries.get(task.cell.key);
      if(old)disposeCell(old.group);
      this.parent.add(group);
      this.entries.set(task.cell.key,{group,level:task.level,detailed});changed=true;
    }
    return changed;
  }
  private evicted=false;
}

export function spatialCells<T extends {x:number;z:number}>(items:T[],size=128):StreamCell<T>[] {
  const groups=new Map<string,StreamCell<T>>();
  for(const item of items){
    const ix=Math.floor(item.x/size),iz=Math.floor(item.z/size),key=ix+':'+iz;
    let c=groups.get(key);
    if(!c){c={key,x:(ix+.5)*size,z:(iz+.5)*size,items:[]};groups.set(key,c);}
    c.items.push(item);
  }
  return [...groups.values()];
}

/** Cull only objects outside fog range; the streamed city controls its own cells. */
export function updateVisibility(landmarks:THREE.Object3D|undefined,chunks:THREE.Mesh[],
  p:{x:number;z:number},range:number,outdoors:boolean) {
  for(const obj of landmarks?.children??[]) {
    if(obj.userData.spatialBatch){obj.visible=true;continue;} // Instanced bounds are in world space.
    const dist=Math.hypot(obj.position.x-p.x,obj.position.z-p.z);
    obj.visible=!outdoors||dist<range+70;
  }
  for(const chunk of chunks){
    const sphere=chunk.geometry.boundingSphere;
    if(sphere)chunk.visible=!outdoors||Math.hypot(sphere.center.x-p.x,sphere.center.z-p.z)<range+sphere.radius;
  }
}
