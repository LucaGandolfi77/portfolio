import { sharedVillageGeometry, sharedVillageMaterial } from './village';
import * as THREE from 'three';
import { GeoBatch, staticMaterial, glowMaterial, TriBatch } from './batch';
import { applyPortrait } from '../rendering/Portrait';
import { seededPortrait } from '../game/appearance';
import { createCar, createBike } from './vehicles';
import { animateWalk, createPerson, type PersonRig } from './person';
import type { CollisionWorld } from '../data/colliders';
import { distance, mobilityGraph, type Closure, type MapPoint } from '../simulation/MobilityGraph';
import { StreetMobility, signalPhase, type Axis, type StreetActor, type StreetKind, type Threat } from '../simulation/StreetMobility';

type Visual={group:THREE.Group; rig?:PersonRig; pedal?:(d:number)=>void; wheels?:THREE.Group[]; brake?:THREE.Mesh; fog?:THREE.Object3D};
type Lamp={node:number; axis:Axis; position:THREE.Vector3; heading:number};

export function utilityVehicle(bus:boolean) {
  const b=new GeoBatch(), color=bus?0x4b817b:0xe6d9bb;
  const length=bus?9:4.7, width=bus?2.35:1.9, height=bus?2.7:1.85;
  b.box(width,0.65,length,0,0.68,0,color);
  b.box(width*0.98,height-0.8,length*0.98,0,(height+0.8)/2,0,color);
  b.box(width*0.85,height*0.32,0.06,0,height*0.75,length/2+0.015,0x354f59);
  for(const s of [-1,1]) {
    const count=bus?7:2;
    for(let i=0;i<count;i++) {
      const z=bus?-length/2+0.65+i*(length-1.3)/(count-1):length/2-0.7-i*0.65;
      b.box(0.055,bus?0.86:0.62,bus?0.95:0.55,s*(width/2+0.015),height*0.73,z,0x38535d);
    }
    b.box(0.04,0.11,length*0.96,s*(width/2+0.02),bus?1.13:0.96,0,bus?0xe4c36e:0xa75e43);
    for(const z of [-length*0.33,length*0.33])
      b.cylinder(0.37,0.37,0.20,12,s*(width/2),0.4,z,0x302d28,0,0,Math.PI/2);
    b.box(0.34,0.17,0.07,s*width*0.31,0.76,length/2+0.04,0xffe6a5);
    b.box(0.19,0.18,0.07,s*width*0.35,0.72,-length/2-0.04,0xb64c38);
  }
  const group=new THREE.Group(), mesh=b.build(staticMaterial());
  if(mesh)group.add(mesh);
  return {group};
}

/** Two tail lamps that glow when the vehicle brakes; owned by the vehicle and disposed with it. */
function brakeLights(group:THREE.Group,kind:StreetKind){
  const length=kind==='bus'?9:kind==='van'?4.7:3.6, width=kind==='bus'?2.35:kind==='van'?1.9:1.6, y=kind==='car'?.74:.82;
  const geo=new THREE.BoxGeometry(.34,.16,.05), mat=new THREE.MeshBasicMaterial({color:0xff2a1a});
  const lamps=new THREE.Mesh(geo,mat);
  lamps.position.set(-width*.34,y,-length/2-.08);
  const twin=new THREE.Mesh(geo,mat);twin.position.x=width*.68;lamps.add(twin);
  lamps.visible=false;group.add(lamps);
  return lamps;
}

/** Two soft cones of light ahead of a vehicle: fog lamps, shown only in thick fog. */
function fogBeams(group:THREE.Group,kind:StreetKind):THREE.Object3D {
  const beams=new THREE.Group();
  const front=kind==='bus'?5.4:kind==='van'?2.6:1.9, half=kind==='car'?0.58:0.8;
  const material=new THREE.MeshBasicMaterial({color:0xfff1c4,transparent:true,opacity:.16,depthWrite:false,
    blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
  const cone=new THREE.ConeGeometry(1.25,7,10,1,true).rotateX(-Math.PI/2).translate(0,0,3.5);
  for(const x of [-half,half]){
    const beam=new THREE.Mesh(cone,material);beam.position.set(x,0.5,front);beam.scale.set(1,.42,1);beams.add(beam);
  }
  beams.visible=false;beams.name='fog-beams';group.add(beams);
  return beams;
}
function visual(kind:StreetKind,index:number):Visual {
  if(kind==='bus'||kind==='van'){const v:Visual=utilityVehicle(kind==='bus');v.brake=brakeLights(v.group,kind);v.fog=fogBeams(v.group,kind);return v;}
  if(kind==='car'){const v:Visual=createCar([0x8e5145,0x526d7d,0xc7b68f,0x58705a,0xb3b6b4][index%5],index%2===0);v.brake=brakeLights(v.group,kind);v.fog=fogBeams(v.group,kind);return v;}
  if(kind==='bike') {
    const model=createBike([0x9d503b,0x52766d,0x607a9c][index%3]);
    if(model.rider) {
      model.rider.group.visible=true;
      applyPortrait(model.rider.group,seededPortrait('traffic-cyclist-'+index));
    }
    return model;
  }
  const rig=createPerson((['citizen1','citizen2','citizen3','citizen4'] as const)[index%4]);
  return {group:rig.group,rig};
}

/** Vehicles own their generated geometry; the village pack and shadow texture are shared. */
function disposeTrafficVisual(group:THREE.Group){
  group.removeFromParent();
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  group.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    if(!sharedVillageGeometry(o.geometry))geometries.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])
      if(!sharedVillageMaterial(m))materials.add(m);
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}

export class StreetTraffic {
  readonly simulation:StreetMobility;
  private models:(Visual|null)[];
  private scene:THREE.Scene;
  private lamps:Lamp[]=[];
  private lights:THREE.InstancedMesh;
  private lastLight=-1;
  private foggy=false;
  /** Thick fog: drivers slow down to about half speed and switch on their fog lamps. */
  setFog(thick:boolean){this.foggy=thick;this.simulation.pace=thick?.55:1;}
  constructor(scene:THREE.Scene, collision:CollisionWorld) {
    this.scene=scene;
    const graph=mobilityGraph();
    graph.applyClearance((x,z,r)=>collision.isFree(x,z,r));
    this.simulation=new StreetMobility(graph);
    this.models=this.simulation.actors.map((a,i)=>{
      if(a.kind==='car'||a.kind==='bus'||a.kind==='van')return null;
      const model=visual(a.kind,i);
      model.group.visible=false;scene.add(model.group);return model;
    });
    const batch=new TriBatch();
    for(const node of graph.signals) {
      const p=graph.nodes[node];
      for(const index of p.edges) {
        const edge=graph.edges[index]; if(!(edge.mask&1) || edge.width<5)continue;
        const q=graph.nodes[edge.a===node?edge.b:edge.a], length=distance(p,q);
        if(length<7)continue;
        const dx=(q.x-p.x)/length,dz=(q.z-p.z)/length;
        const setback=Math.min(5,length*0.45), side=edge.width/2+0.7;
        const x=p.x+dx*setback+dz*side,z=p.z+dz*setback-dx*side;
        if(!collision.isFree(x,z,0.18))continue;
        const heading=Math.atan2(-dx,-dz);
        batch.box(0.13,3.2,0.13,x,1.6,z,0x4d5149);
        batch.box(0.42,1.05,0.27,x,2.95,z,0x343936,heading);
        this.lamps.push({node,axis:Math.abs(dx)>=Math.abs(dz)?'x':'z',
          position:new THREE.Vector3(x+Math.sin(heading)*0.16,2.95,z+Math.cos(heading)*0.16),heading});
      }
    }
    for(const c of this.simulation.crossings) {
      const count=Math.floor(c.width/0.85);
      for(let i=0;i<count;i++) {
        const side=(i-(count-1)/2)*0.85;
        batch.box(0.43,0.018,2.15,c.center.x+Math.cos(c.roadHeading)*side,0.065,
          c.center.z-Math.sin(c.roadHeading)*side,0xe9dfc5,c.roadHeading);
      }
    }
    const signs=new Map<number,THREE.MeshBasicMaterial>();
    for(const stop of this.simulation.busStops) {
      const {x,z}=stop.position;
      let sign=signs.get(stop.line);
      if(!sign && typeof document!=='undefined') {
        const canvas=document.createElement('canvas');canvas.width=128;canvas.height=144;
        const ctx=canvas.getContext('2d');
        if(ctx) {
          ctx.fillStyle='#315e80';ctx.fillRect(0,0,128,144);
          ctx.fillStyle='#fff4d8';ctx.textAlign='center';ctx.font='bold 34px sans-serif';ctx.fillText('BUS',64,48);
          ctx.font='bold 55px sans-serif';ctx.fillText(String(stop.line),64,111);
          const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
          sign=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});signs.set(stop.line,sign);
        }
      }
      if(sign) {
        const face=new THREE.Mesh(new THREE.PlaneGeometry(0.54,0.64),sign);
        face.position.set(x,2.55,z+0.08);scene.add(face);
      }
      batch.box(0.11,2.8,0.11,x,1.4,z,0x59645f);
      batch.box(0.58,0.7,0.14,x,2.55,z,0x315e80);
      batch.box(0.48,0.52,0.15,x,1.93,z,0xe7d9b8);
    }
    const furniture=batch.build(staticMaterial());if(furniture)scene.add(furniture);
    this.lights=new THREE.InstancedMesh(new THREE.SphereGeometry(0.105,7,5),glowMaterial(),this.lamps.length*3);
    const dummy=new THREE.Object3D();
    for(let i=0;i<this.lamps.length;i++)for(let j=0;j<3;j++) {
      dummy.position.copy(this.lamps[i].position);dummy.position.y+=(1-j)*0.30;dummy.updateMatrix();
      this.lights.setMatrixAt(i*3+j,dummy.matrix);
    }
    this.lights.frustumCulled=false;scene.add(this.lights);
  }
  update(dt:number,minute:number,observer:MapPoint,visible:boolean,eco:boolean,closures:Closure[],threat:Threat|null=null) {
    for(const m of this.models)if(m)m.group.visible=false;
    this.lights.visible=visible;
    if(visible){
      this.simulation.setClosures(closures);
      this.simulation.update(dt,minute,observer,threat);
    }
    const radius=eco?65:155;
    const pending:{i:number;d:number}[]=[];
    this.simulation.actors.forEach((a,i)=>{
      if(a.kind!=='car' && a.kind!=='bus' && a.kind!=='van')return;
      const d=distance(a,observer), model=this.models[i];
      if(model && (!visible || d>radius+55)){
        disposeTrafficVisual(model.group);this.models[i]=null;
      }
      if(visible && a.visible && d<radius && !this.models[i])pending.push({i,d});
    });
    if(!visible)return;
    pending.sort((a,b)=>a.d-b.d);
    for(const {i} of pending.slice(0,2)){
      const model=visual(this.simulation.actors[i].kind,i);
      this.models[i]=model;this.scene.add(model.group);
    }
    const tick=Math.floor(minute*2);
    if(tick!==this.lastLight) {
      this.lastLight=tick;
      const colors={red:0xff4630,amber:0xffc14c,green:0x55e58b};
      const off=new THREE.Color(0x302d25), color=new THREE.Color();
      this.lamps.forEach((lamp,i)=>{
        const phase=signalPhase(lamp.node,lamp.axis,minute);
        (['red','amber','green'] as const).forEach((p,j)=>{
          color.setHex(colors[p]);if(phase!==p)color.copy(off);
          this.lights.setColorAt(i*3+j,color);
        });
      });
      if(this.lights.instanceColor)this.lights.instanceColor.needsUpdate=true;
    }
    this.simulation.actors.forEach((a:StreetActor,i:number)=>{
      const m=this.models[i];
      if(!m || !a.visible || distance(a,observer)>radius)return;
      m.group.visible=true;m.group.position.set(a.x,0.025,a.z);m.group.rotation.y=a.heading;
      if(m.brake)m.brake.visible=!!a.braking;
      if(m.fog)m.fog.visible=this.foggy;
      if(a.kind==='walker' && (a.dodge??0)>.01){
        // Step aside with a small startled hop, then drift back to the path.
        const k=a.dodge!;
        m.group.position.x+=(a.dodgeX??0)*1.9*k;m.group.position.z+=(a.dodgeZ??0)*1.9*k;
        m.group.position.y+=a.hop??0;
      }
      if(m.rig)animateWalk(m.rig,minute*6+i,0.8,dt);
      m.pedal?.(a.speed*dt);
      for(const wheel of m.wheels??[])wheel.rotation.x+=a.speed*dt/0.35;
    });
  }
  nearestStop(p:MapPoint) {
    let best: {index:number;distance:number}|null=null;
    this.simulation.busStops.forEach((s,index)=>{
      const d=distance(s.position,p);
      if(d<2.2 && (!best || d<best.distance))best={index,distance:d};
    });
    return best as {index:number;distance:number}|null;
  }
}
