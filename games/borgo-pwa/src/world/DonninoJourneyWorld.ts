import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CollisionWorld } from '../data/colliders';
import { journeyStops } from '../game/donninoJourney';

/** Owns the miniature exhibits and their GPU resources for the Donnino period. */
export class DonninoJourneyWorld {
  private readonly group=new THREE.Group();
  private readonly positions:{x:number;z:number}[]=[];
  private readonly markers:THREE.Group[]=[];
  private readonly controller=new AbortController();
  private readonly miracleMarker=new THREE.Group();
  private miracleSpot:{x:number;z:number}|null=null;
  private source:THREE.Object3D|null=null;
  private guide:THREE.Object3D|null=null;
  private readonly guidePositions:({x:number;z:number}|null)[]=[];
  private disposed=false;

  constructor(scene:THREE.Scene, collision:CollisionWorld) {
    scene.add(this.group);
    const ringMaterial=new THREE.MeshBasicMaterial({color:0xe9a64a,side:THREE.DoubleSide});
    const gemMaterial=new THREE.MeshBasicMaterial({color:0xffd385});
    for(const stop of journeyStops) {
      // Search nearby if the artistic landmark overlaps a building or the river.
      let spot:{x:number;z:number}|null=null;
      for(let radius=0;radius<=8 && !spot;radius+=.5) {
        const count=radius===0?1:24;
        for(let i=0;i<count;i++){
          const a=i/count*Math.PI*2;
          const p={x:stop.x+Math.cos(a)*radius,z:stop.z+Math.sin(a)*radius};
          if(collision.isFree(p.x,p.z,1.35) &&
            !this.positions.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<5) &&
            Math.hypot(p.x+304,p.z-17)>4 &&
            ![{x:-307,z:12},{x:-293,z:12},{x:-300,z:-4}].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<3)) {
            spot=p;break;
          }
        }
      }
      if(!spot) throw Error('No accessible Donnino exhibit: '+stop.id);
      this.positions.push(spot);
      let guideSpot:{x:number;z:number}|null=null;
      for(let i=0;i<24 && !guideSpot;i++){
        const a=i/24*Math.PI*2;
        const p={x:spot.x+Math.cos(a)*2.1,z:spot.z+Math.sin(a)*2.1};
        if(collision.isFree(p.x,p.z,.4)) guideSpot=p;
      }
      this.guidePositions.push(guideSpot);
      const marker=new THREE.Group();
      const ring=new THREE.Mesh(new THREE.RingGeometry(1.42,1.49,40),ringMaterial);
      ring.rotation.x=-Math.PI/2;ring.position.y=.045;
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.13),gemMaterial);
      gem.position.y=2.1;
      marker.add(ring,gem);marker.position.set(spot.x,0,spot.z);
      this.group.add(marker);this.markers.push(marker);
    }
    const bank=this.positions[2];
    for(let radius=5;radius<=10 && !this.miracleSpot;radius+=.5) for(let i=0;i<24;i++){
      const a=i/24*Math.PI*2;
      const p={x:bank.x+Math.cos(a)*radius,z:bank.z+Math.sin(a)*radius};
      if(collision.isFree(p.x,p.z,1.35) &&
        !this.positions.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<5) &&
        Math.hypot(p.x+304,p.z-17)>4 &&
        ![{x:-307,z:12},{x:-293,z:12},{x:-300,z:-4}].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<3)){
        this.miracleSpot=p;break;
      }
    }
    if(this.miracleSpot){
      const ring=new THREE.Mesh(new THREE.RingGeometry(1.42,1.55,48),
        new THREE.MeshBasicMaterial({color:0x9ee8e0,side:THREE.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.045;
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.17),
        new THREE.MeshBasicMaterial({color:0xb8fff0}));
      gem.position.y=2.2;
      this.miracleMarker.add(ring,gem);
      this.miracleMarker.position.set(this.miracleSpot.x,0,this.miracleSpot.z);
      this.miracleMarker.visible=false;this.group.add(this.miracleMarker);
    }
    void this.load();
  }

  private async load() {
    try {
      const response=await fetch(import.meta.env.BASE_URL+'models/donnino-journey.glb',{signal:this.controller.signal});
      if(!response.ok) return;
      const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
      if(this.disposed){this.release(gltf.scene);return;}
      this.source=gltf.scene;
      const bridge=gltf.scene.getObjectByName('journey_stirone');
      if(bridge && this.miracleSpot){
        const copy=bridge.clone(true);
        copy.position.set(0,.02,0);
        this.miracleMarker.add(copy);
      }
      const guide=gltf.scene.getObjectByName('journey_guida');
      if(guide){this.guide=guide.clone(true);this.group.add(this.guide);}
      for(const [i,stop] of journeyStops.entries()){
        const model=gltf.scene.getObjectByName('journey_'+stop.id);
        if(!model)continue;
        const copy=model.clone(true);
        copy.position.set(this.positions[i].x,.02,this.positions[i].z);
        this.group.add(copy);
      }
    } catch { /* Markers and narrative remain usable if the optional art is unavailable. */ }
  }

  miraclePosition():{x:number;z:number}|null {
    return this.miracleSpot?{...this.miracleSpot}:null;
  }

  nearMiracle(p:{x:number;z:number},unlocked:boolean):boolean {
    return !!(unlocked && this.miracleSpot && Math.hypot(p.x-this.miracleSpot.x,p.z-this.miracleSpot.z)<2.1);
  }

  positionForStop(index:number):{x:number;z:number}|null {
    const p=this.positions[index];
    return p?{...p}:null;
  }

  nearest(p:{x:number;z:number}):number {
    return this.positions.findIndex(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.1);
  }

  update(stage:number,time:number,reduced:boolean,player:{x:number;z:number}) {
    this.miracleMarker.visible=stage===5;
    const gem=this.miracleMarker.children[1];
    if(gem)gem.position.y=2.2+(reduced?0:Math.sin(time*2)*.12);
    if(this.guide){
      const p=this.guidePositions[stage];
      this.guide.visible=!!p;
      if(p){
        this.guide.position.set(p.x,.02+(reduced?0:Math.sin(time*2)*.012),p.z);
        this.guide.rotation.y=Math.atan2(player.x-p.x,player.z-p.z);
      }
    }
    this.markers.forEach((g,i)=>{
      const gem=g.children[1];
      gem.visible=i===stage;
      gem.position.y=2.1+(reduced?0:Math.sin(time*2)*.12);
    });
  }

  private release(root:THREE.Object3D) {
    const geometry=new Set<THREE.BufferGeometry>(),material=new Set<THREE.Material>();
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      geometry.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material])material.add(m);
    });
    geometry.forEach(g=>g.dispose());material.forEach(m=>m.dispose());
  }

  dispose() {
    this.disposed=true;this.controller.abort();
    this.group.removeFromParent();
    // The marker resources are owned here. Exhibit clones share the source meshes.
    this.markers.forEach(g=>this.release(g));
    // The bridge clone shares the source geometry, so release only the marker primitives.
    for(const child of this.miracleMarker.children.slice(0,2))this.release(child);
    if(this.source)this.release(this.source);
    this.group.clear();
  }
}
