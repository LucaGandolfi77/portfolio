import * as THREE from 'three';
import { INTERIOR_BY_ID, INTERIORS } from '../data/interiors';
import type { CollisionWorld } from '../data/colliders';
import { jobCatalog, jobIds, type JobId } from '../jobs/catalog';

type Point={x:number;z:number};
export class JobBoards {
  private root=new THREE.Group();
  private points=new Map<JobId,Point>();
  constructor(scene:THREE.Scene,collision:CollisionWorld){
    scene.add(this.root);this.root.visible=false;
    const wood=new THREE.MeshStandardMaterial({color:0x805939,roughness:.9});
    const postGeo=new THREE.BoxGeometry(.09,1.35,.09),baseGeo=new THREE.BoxGeometry(.52,.12,.43);
    for(const id of jobIds){
      const job=jobCatalog[id],site=INTERIOR_BY_ID.get(job.site)!.exterior;
      let point:Point|undefined;
      for(const radius of [3.4,4.6,6,8]){
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8,x=site.x+Math.cos(a)*radius,z=site.z+Math.sin(a)*radius;
          if(collision.isFree(x,z,.6) &&
            ![...this.points.values()].some(p=>Math.hypot(p.x-x,p.z-z)<4.8) &&
            !INTERIORS.some(s=>!s.indoorOnly && Math.hypot(s.exterior.x-x,s.exterior.z-z)<2.6)){
            point={x,z};break;
          }
        }
        if(point)break;
      }
      if(!point)continue;
      this.points.set(id,point);
      const group=new THREE.Group();group.position.set(point.x,0,point.z);
      group.rotation.y=Math.atan2(site.x-point.x,site.z-point.z);
      this.root.add(group);
      const base=new THREE.Mesh(baseGeo,wood);base.position.y=.07;group.add(base);
      const post=new THREE.Mesh(postGeo,wood);post.position.y=.7;group.add(post);
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
      const ctx=canvas.getContext('2d');
      if(ctx){
        ctx.fillStyle='#563a27';ctx.fillRect(0,0,512,192);
        ctx.strokeStyle='#d5a75d';ctx.lineWidth=8;ctx.strokeRect(7,7,498,178);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f9e3b1';
        ctx.font='bold 33px Georgia';ctx.fillText('Bottega dei mestieri',256,52,475);
        ctx.font='bold 36px Georgia';ctx.fillText(job.name.it,256,123,475);
      }
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.64),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
      sign.position.set(0,1.42,.06);group.add(sign);
    }
  }
  update(visible:boolean){this.root.visible=visible;}
  nearest(p:Point):{id:JobId;distance:number}|null {
    if(!this.root.visible)return null;
    let best:{id:JobId;distance:number}|null=null;
    for(const [id,q] of this.points){
      const distance=Math.hypot(p.x-q.x,p.z-q.z);
      if(distance<2.2 && (!best||distance<best.distance))best={id,distance};
    }
    return best;
  }
}
