import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fairLocal, fairRoadContains, fairRoadPose, fairRides, fairRideById, fairExtras, fairEntranceEnd, type FairRideId, type RoadPose } from '../data/fairground';
import type { Collider, CollisionWorld } from '../data/colliders';
import { FairCrowd } from './fairCrowd';
import type { CabinetId } from '../gameplay/MinigameSystem';
import { GeoBatch, glowMaterial, staticMaterial } from './batch';

type Language = 'it' | 'en';
const metal=0x354854, gold=0xd9a349, red=0xb84237;
interface Station { id: FairRideId; pose: RoadPose; group: THREE.Group; model?: THREE.Object3D; proxy: THREE.Group; parts:Map<string,THREE.Object3D> }
export interface FairView { position: THREE.Vector3; look: THREE.Vector3; up?: THREE.Vector3 }
export interface FairActivity {kind:'candy'|'cabinet'|'pusher';cabinet?:CabinetId;distance:number}
const cabinetsAt:readonly {id:CabinetId;x:number}[]=[{id:'stirone',x:-7.5},{id:'segnali',x:-3.5},{id:'portici',x:.5}];

function board(text: string, width: number, height: number) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
  const ctx=canvas.getContext('2d');
  if(ctx) {
    ctx.fillStyle='#422b23';ctx.fillRect(0,0,512,144);
    ctx.strokeStyle='#e7b85c';ctx.lineWidth=7;ctx.strokeRect(6,6,500,132);
    ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 34px Georgia, serif';ctx.fillText(text,256,72,474);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
  return mesh;
}
function proxy(id: FairRideId) {
  const g=new THREE.Group(), paint=new THREE.MeshStandardMaterial({color:0xb7493c,flatShading:true});
  const trim=new THREE.MeshStandardMaterial({color:gold});
  const add=(geometry:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number) => {
    const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;
  };
  const ride=fairRideById(id);
  add(new THREE.BoxGeometry(ride.length,.35,ride.width),paint,0,.18,0);
  if(id==='ferris') {
    add(new THREE.TorusGeometry(6,.12,6,40),trim,0,8.2,0);
    for(const x of [-4,4]) add(new THREE.CylinderGeometry(.13,.2,9,6),paint,x/2,4.2,0).rotation.z=x>0?.5:-.5;
  } else if(id==='slide') add(new THREE.BoxGeometry(10,.2,2.4),trim,0,3.2,0).rotation.z=-.42;
  else add(new THREE.CylinderGeometry(ride.width*.3,ride.width*.4,id==='carousel'?4:2,16),trim,0,id==='carousel'?2.3:1.4,0);
  return g;
}

export class Fairground {
  private root=new THREE.Group();
  private furniture=new THREE.Group();
  private stations:Station[]=[];
  private blocks:Collider[]=[];
  private active=false;
  private lang:Language='it';
  private loading:Promise<void>|null=null;
  private templates:THREE.Group|null=null;
  private glow=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xffb44e,emissiveIntensity:0.35,roughness:.5});
  private lights:THREE.PointLight[]=[];
  private sound=0;
  private crowd:FairCrowd;
  private extras:{group:THREE.Group;model?:THREE.Object3D;node:string}[]=[];
  private screens:{canvas:HTMLCanvasElement;texture:THREE.CanvasTexture}[]=[];
  private screenFrame=-1;
  private chase:THREE.MeshStandardMaterial[]=[];
  constructor(scene:THREE.Scene,private mobile:boolean,private collision:CollisionWorld) {
    this.root.visible=false;this.root.add(this.furniture);scene.add(this.root);
    this.crowd=new FairCrowd(scene,mobile);
  }
  get obstacles():Collider[] {return this.active?this.blocks:[]}
  private setup() {
    this.root.clear();this.furniture=new THREE.Group();this.root.add(this.furniture);
    this.stations=[];this.blocks=[];this.lights=[];
    for(const ride of fairRides) {
      const pose=fairRoadPose(ride.distance), group=new THREE.Group();
      group.position.set(pose.x,0,pose.z);group.rotation.y=pose.angle;this.root.add(group);
      const fallback=proxy(ride.id);group.add(fallback);
      const station:Station={id:ride.id,pose,group,proxy:fallback,parts:new Map()};this.stations.push(station);
      const c=Math.abs(Math.cos(pose.angle)),s=Math.abs(Math.sin(pose.angle));
      this.blocks.push({kind:'box',x:pose.x,z:pose.z,hw:(c*ride.length+s*ride.width)/2,hd:(s*ride.length+c*ride.width)/2});
      const sign=board(ride.name[this.lang],2.5,.7);sign.position.set(0,1.65,ride.width/2+.5);group.add(sign);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,1.5,6),new THREE.MeshStandardMaterial({color:metal}));
      pole.position.set(0,.75,ride.width/2+.5);group.add(pole);
      if(this.templates)this.mount(station);
    }
    this.setupExtras();
    const solid=new GeoBatch(), glow=new GeoBatch();
    for(const d of [15,fairEntranceEnd]) {
      const p=fairRoadPose(d);
      for(const z of [-5.5,5.5]) {
        const q=fairLocal(p,0,z);solid.cylinder(.14,.2,2.7,8,q.x,1.35,q.z,metal);
      }
      for(const z of [-4,4]) {
        const q=fairLocal(p,0,z);solid.box(.2,.2,3,q.x,.95,q.z,red,0,p.angle);
      }
      const q=fairLocal(p,0,0);solid.box(.13,.16,11,q.x,2.8,q.z,gold,0,p.angle);
      const sign=board(this.lang==='it'?'Luna park · Via Emanuelli':'Fairground · Via Emanuelli',5.8,1.15);
      sign.position.set(q.x,3.25,q.z);sign.rotation.y=p.angle+Math.PI/2;this.furniture.add(sign);
    }
    const colors=[0xffa4dc,0x6ce1ff,0xffcb71],chase=colors.map(()=>new GeoBatch());
    for(const d of [20,50,76,101,129,157,187,209,243]) {
      const p=fairRoadPose(d);
      for(const z of [-6.1,6.1]) {
        const q=fairLocal(p,0,z);solid.cylinder(.06,.09,4.2,6,q.x,2.1,q.z,metal);
      }
      for(let i=0;i<=24;i++) {
        const t=i/24,q=fairLocal(p,0,-6.1+12.2*t),y=4.2-.5*Math.sin(Math.PI*t);
        chase[i%3].sphere(.105,q.x,y,q.z,0xffffff);
        if(i%3===1)solid.cone(.13,.32,3,q.x,y-.2,q.z,[red,gold,0x326b99][i%3]);
      }
    }
    const a=solid.build(staticMaterial()),b=glow.build(glowMaterial());
    if(a){a.castShadow=true;a.receiveShadow=true;this.furniture.add(a)}
    if(b)this.furniture.add(b);
    this.chase=colors.map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.3}));
    chase.forEach((batch,i)=>{const mesh=batch.build(this.chase[i]);if(mesh)this.furniture.add(mesh);});
    if(!this.mobile)for(const d of [35,114,173,201,228]) {
      const p=fairRoadPose(d), light=new THREE.PointLight(0xffbf75,0,20,1.7);
      light.position.set(p.x,d>=201?3.3:6,p.z);this.furniture.add(light);this.lights.push(light);
    }
    this.crowd.populate(this.collision,this.blocks);
  }
  private setupExtras() {
    this.extras=[];this.screens=[];
    const groupAt=(distance:number)=>{const p=fairRoadPose(distance),g=new THREE.Group();
      g.position.set(p.x,0,p.z);g.rotation.y=p.angle;this.root.add(g);return {p,g};};
    const wall=(p:RoadPose,x:number,z:number,r=.28)=>{const q=fairLocal(p,x,z);this.blocks.push({kind:'circle',x:q.x,z:q.z,r});};
    const candy=groupAt(fairExtras.candy.distance);
    this.extras.push({group:candy.g,node:fairExtras.candy.node});
    const c=Math.abs(Math.cos(candy.p.angle)),s=Math.abs(Math.sin(candy.p.angle));
    this.blocks.push({kind:'box',x:candy.p.x,z:candy.p.z,hw:(c*8+s*5)/2,hd:(s*8+c*5)/2});
    const candySign=board(this.lang==='it'?'Zucchero filato':'Cotton candy',3.3,.8);
    candySign.position.set(0,3.8,2.4);candy.g.add(candySign);
    const arcade=groupAt(fairExtras.arcade.distance);
    this.extras.push({group:arcade.g,node:fairExtras.arcade.node});
    for(let x=-10.7;x<=10.7;x+=.45)wall(arcade.p,x,-5.22);
    for(const x of [-10.75,10.75])for(let z=-5;z<=5;z+=.45)wall(arcade.p,x,z);
    for(const x of [-10.6,-2.5,2.5,10.6])wall(arcade.p,x,5.1,.24);
    for(const x of [-7.5,-3.5,.5,6.4])wall(arcade.p,x,-2.8,1.12);
    const arcadeSign=board(this.lang==='it'?'Sala giochi · Borgo Arcade':'Borgo Arcade',7,1);
    arcadeSign.position.set(0,4.25,5.28);arcade.g.add(arcadeSign);
    for(const x of [-7.5,-3.5,.5]) {
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=96;
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.23,.84),new THREE.MeshBasicMaterial({map:texture}));
      screen.position.set(x,1.83,-2.24);arcade.g.add(screen);this.screens.push({canvas,texture});
    }
    if(this.templates)this.mountExtras();
  }
  private mountExtras() {
    for(const extra of this.extras){
      if(extra.model)continue;
      const node=this.templates?.getObjectByName(extra.node);if(!node)continue;
      const model=node.clone(true);model.position.set(0,0,0);extra.group.add(model);extra.model=model;
      model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;if(o.name.endsWith('_Glow'))o.material=this.glow;}});
    }
  }
  private mount(station:Station) {
    const node=this.templates?.getObjectByName(fairRideById(station.id).node);
    if(!node)return;
    const model=node.clone(true);model.position.set(0,0,0);station.group.add(model);station.model=model;station.proxy.visible=false;
    model.traverse(o=>{
      if(o.name)station.parts.set(o.name,o);
      if(!(o instanceof THREE.Mesh))return;
      o.castShadow=true;o.receiveShadow=true;
      if(o.name.endsWith('_Glow'))o.material=this.glow;
    });
  }
  setActive(active:boolean,lang:Language) {
    if(active===this.active && lang===this.lang)return false;
    const rebuild=active && (!this.active || lang!==this.lang);
    this.active=active;this.lang=lang;this.root.visible=active;
    if(!active)this.crowd.hide();
    if(rebuild) {
      if(this.stations.length) this.disposeScenery();
      this.setup();
      if(!this.templates && !this.loading) {
        this.loading=new GLTFLoader().loadAsync('./models/san-donnino-rides.glb').then(gltf=>{
          this.templates=gltf.scene;
          for(const station of this.stations) if(!station.model)this.mount(station);
          this.mountExtras();
        }).catch(error=>{console.warn('[BORGO] Fairground models unavailable',error);})
          .finally(()=>{this.loading=null});
      }
    }
    return true;
  }
  private disposeScenery() {
    // Models and their materials remain shared with the loaded pack.
    const dispose=(obj:THREE.Object3D) => {
      if(obj instanceof THREE.Mesh){obj.geometry.dispose();const ms=Array.isArray(obj.material)?obj.material:[obj.material];
        for(const m of ms){(m as THREE.MeshBasicMaterial).map?.dispose();m.dispose()}}
    };
    for(const s of this.stations) {
      s.proxy.traverse(dispose);
      for(const child of s.group.children)if(child!==s.proxy && child!==s.model)child.traverse(dispose);
    }
    for(const extra of this.extras)for(const child of extra.group.children)if(child!==extra.model)child.traverse(dispose);
    this.furniture.traverse(dispose);
  }
  update(dt:number,time:number,dusk:number,reduced:boolean,player:{x:number;z:number}):boolean {
    if(!this.active)return false;
    this.crowd.update(time,player,reduced);
    const near=this.stations.some(s=>Math.hypot(s.pose.x-player.x,s.pose.z-player.z)<220);
    if(!near)return false;
    const t=reduced?0:time;
    for(const s of this.stations) {
      const node=(name:string)=>s.parts.get(name);
      if(s.id==='ferris') {
        const angle=t*.15,rotor=node('FerrisRotor');if(rotor)rotor.rotation.z=angle;
        for(let i=0;i<10;i++){const cabin=node('FerrisCabin'+String(i).padStart(2,'0'));if(cabin)cabin.rotation.z=-angle;}
      } else if(s.id==='barrels') {
        const rotor=node('BarrelsRotor');if(rotor)rotor.rotation.y=t*.55;
        for(let i=0;i<3;i++){const pod=node('BarrelPod'+String(i).padStart(2,'0'));if(pod)pod.rotation.y=-t*1.1;}
      } else if(s.id==='cages'){const rotor=node('CagesRotor');if(rotor)rotor.rotation.z=t*.48;}
      else if(s.id==='carousel'){const rotor=node('CarouselRotor');if(rotor)rotor.rotation.y=t*.36;}
      else if(s.id==='bumper')for(let i=0;i<3;i++) {
        const car=node('BumperCar'+String(i).padStart(2,'0'));if(!car)continue;
        const a=t*.7+i*Math.PI*2/3;
        car.position.set(5.2*Math.sin(a),.48,3.1*Math.sin(a*2));
        car.rotation.y=Math.atan2(5.2*Math.cos(a),6.2*Math.cos(a*2));
      }
    }
    for(let i=0;i<this.chase.length;i++)this.chase[i].emissiveIntensity=.2+dusk*(reduced?1:1+.45*Math.sin(t*3-i*2.1));
    const candy=this.extras[0]?.model?.getObjectByName('CottonRotor');if(candy)candy.rotation.y=t*.7;
    const arcade=this.extras[1],pose=fairRoadPose(fairExtras.arcade.distance);
    const dx=player.x-pose.x,dz=player.z-pose.z,c=Math.cos(pose.angle),sn=Math.sin(pose.angle);
    const inside=Math.abs(c*dx-sn*dz)<11.5 && Math.abs(sn*dx+c*dz)<6.2;
    const roof=arcade?.model?.getObjectByName('ArcadeRoof');if(roof)roof.visible=!inside;
    if(inside){
      const frame=Math.floor(t*8);
      if(frame!==this.screenFrame){this.screenFrame=frame;this.drawScreens(frame);}
    }
    this.glow.emissiveIntensity=.15+dusk*(1.1+(reduced?0:.15*Math.sin(t*2)));
    for(const light of this.lights)light.intensity=dusk*22;
    const closest=Math.min(...this.stations.map(s=>Math.hypot(s.pose.x-player.x,s.pose.z-player.z)));
    if(closest>35){this.sound=0;return false}
    this.sound-=dt;
    if(this.sound<=0){this.sound=18;return true}return false;
  }
  private drawScreens(frame:number) {
    this.screens.forEach(({canvas,texture},index)=>{
      const ctx=canvas.getContext('2d');if(!ctx)return;
      ctx.fillStyle=['#132c39','#261b3b','#1c3231'][index];ctx.fillRect(0,0,160,96);
      ctx.fillStyle=['#55dfb9','#ffb754','#f878ba'][index];
      if(index===0){
        for(let i=0;i<8;i++)ctx.fillRect(12+i*19,12+(frame*3+i*17)%65,7,5);
        ctx.fillRect(72,73,16,10);
      }else if(index===1){
        ctx.fillRect(13,42,134,12);ctx.fillStyle='#78efbb';ctx.fillRect(83,40,22,16);
        ctx.fillStyle='#fff4c2';ctx.fillRect(14+(frame*3)%130,34,4,28);
      }else{
        for(let y=0;y<5;y++)for(let x=0;x<8;x++)if((x+y)%3!==0)ctx.fillRect(10+x*18,10+y*15,12,9);
        ctx.fillStyle='#fff4c2';ctx.fillRect(12+(frame*3)%130,76,8,8);
      }
      texture.needsUpdate=true;
    });
  }
  nearestActivity(p:{x:number;z:number}):FairActivity|null {
    if(!this.active)return null;
    let best:FairActivity|null=null;
    const consider=(kind:FairActivity['kind'],d:number,x:number,z:number,cabinet?:CabinetId)=>{
      const q=fairLocal(fairRoadPose(d),x,z),distance=Math.hypot(p.x-q.x,p.z-q.z);
      if(distance<2.35 && (!best || distance<best.distance))best={kind,cabinet,distance};
    };
    if(this.extras[0]?.model)consider('candy',fairExtras.candy.distance,0,4);
    if(this.extras[1]?.model){
      for(const cab of cabinetsAt)consider('cabinet',fairExtras.arcade.distance,cab.x,-.9,cab.id);
      consider('pusher',fairExtras.arcade.distance,6.4,-.9);
    }
    return best;
  }
  nearest(p:{x:number;z:number}):{id:FairRideId;distance:number}|null {
    if(!this.active)return null;
    let best:{id:FairRideId;distance:number}|null=null;
    for(const s of this.stations) {
      if(!s.model)continue;
      const r=fairRideById(s.id),entry=fairLocal(s.pose,0,r.width/2+3.3);
      const distance=Math.hypot(p.x-entry.x,p.z-entry.z);
      if(distance<2.8 && (!best || distance<best.distance))best={id:s.id,distance};
    }
    return best;
  }
  trafficMove(from:{x:number;z:number},moved:{x:number;z:number;collided:boolean},radius:number) {
    if(this.active && !fairRoadContains(from,radius) && fairRoadContains(moved,radius))return {...from,collided:true};
    return moved;
  }
  view(id:FairRideId,time:number,reduced:boolean):FairView|null {
    const s=this.stations.find(s=>s.id===id);if(!this.active||!s?.model)return null;
    const local=(x:number,y:number,z:number)=>s.group.localToWorld(new THREE.Vector3(x,y,z));
    const node=(name:string)=>s.parts.get(name);
    const at=(obj:THREE.Object3D|undefined,xyz:[number,number,number])=>obj?.localToWorld(new THREE.Vector3(...xyz));
    let position:THREE.Vector3|undefined,look:THREE.Vector3|undefined,up:THREE.Vector3|undefined;
    if(id==='ferris') {
      const cabin=node('FerrisCabin00');position=at(cabin,[0,-.95,.1]);look=at(cabin,[0,-.9,8]);
    } else if(id==='slide') {
      const t=reduced?.45:Math.min(1,time/6),x=-3.4+9.4*t,y=.65+5.25*Math.pow(1-t,1.55)+.24*Math.sin(t*Math.PI*3)*(1-t);
      position=local(x,y+.9,0);look=local(x+2,y+.65,0);
    } else if(id==='barrels') {
      const pod=node('BarrelPod00');position=at(pod,[0,.9,0]);look=at(pod,[0,.9,5]);
    } else if(id==='cages') {
      const rotor=node('CagesRotor');position=at(rotor,[2.2,0,.35]);look=at(rotor,[2.2,0,5]);
      if(!reduced && rotor)up=new THREE.Vector3(0,1,0).transformDirection(rotor.matrixWorld);
    } else if(id==='carousel') {
      const rotor=node('CarouselRotor');position=at(rotor,[3.35,1.9,0]);look=at(rotor,[7,1.8,0]);
    } else {
      const car=node('BumperCar00');position=at(car,[0,1.35,0]);look=at(car,[0,1.3,5]);
    }
    return position && look ? {position,look,up}:null;
  }
}
