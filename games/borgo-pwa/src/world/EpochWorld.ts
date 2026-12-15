import * as THREE from 'three';
import { FIDENZA } from '../data/fidenza';
import { signedArea, overlapsCircle, type CollisionWorld, type Collider } from '../data/colliders';
import { createHistoricalWalker, placeHistoricalModel, type HistoricalWalker } from './HistoricalAssets';
import { inHistoricCentre, timeGates } from '../game/epochs';
import { GeoBatch, TriBatch, staticMaterial } from './batch';

const walls = [0xe3bc83,0xd5a48c,0xe5d0a6,0xc68a71,0xe5c7a8,0xc7b68d];
const shutters = [0x53694e,0x76513b,0x496b66,0x805b49];
const signs = [
  ['DISCHI · NASTRI', '#683447'], ['VIDEOCLUB', '#354c79'], ['BAR CENTRALE', '#765030'],
  ['EDICOLA', '#386557'], ['FOTO OTTICA', '#6c4756'], ['SALA GIOCHI', '#394f77']
] as const;
const hash = (s:string) => [...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);

/** An artistic 1980s street layer, registered to the existing building footprints. */
export class EpochWorld {
  private period = new THREE.Group();
  private arcadeInstalled=false;
  private blenderChildren: THREE.Object3D[]=[];
  private blenderObstacles: Collider[]=[];
  private walkers:{rig:HistoricalWalker;x:number;z:number}[]=[];
  private roofs:{collider:Collider;top:number}[]=[];
  canFlyAt=(x:number,y:number,z:number)=>!this.roofs.some(b=>y<b.top && overlapsCircle(x,z,.55,b.collider));
  installBlenderProps(collision:CollisionWorld){
    if(this.arcadeInstalled)return;
    const previousChildren=new Set(this.period.children);
    const previousObstacles=new Set(this.obstacles);
    for(const gate of timeGates){
      const spot=this.freeSpot(collision,gate.x,gate.z);
      if(!spot)continue;
      if(placeHistoricalModel(this.period,'eighties_arcade',spot.x,spot.z,1,1,2.1)){
        this.obstacles.push({kind:'box',x:spot.x,z:spot.z,hw:.55,hd:.55});
        placeHistoricalModel(this.period,'eighties_fascia',spot.x,spot.z,2.1,.22,.35,2.03);
      }
      const scooter=this.freeSpot(collision,gate.x,gate.z,1.35);
      if(scooter && placeHistoricalModel(this.period,'eighties_scooter',scooter.x,scooter.z,1.7,.7,1.3)) {
        this.obstacles.push({kind:'box',x:scooter.x,z:scooter.z,hw:.85,hd:.35});
      }
      const video=this.freeSpot(collision,gate.x,gate.z,1.1);
      if(video && placeHistoricalModel(this.period,'eighties_video',video.x,video.z,2.4,1.3,2.5)) {
        this.obstacles.push({kind:'box',x:video.x,z:video.z,hw:1.2,hd:.65});
      }
      const walk=this.freeSpot(collision,gate.x,gate.z,1.9);
      const rig=createHistoricalWalker('eighties',this.walkers.length%2===1);
      if(walk && rig){
        this.period.add(rig.group);this.walkers.push({rig,...walk});
        rig.group.position.set(walk.x,0,walk.z);
      }
    }
    this.blenderChildren=this.period.children.filter(o=>!previousChildren.has(o));
    this.blenderObstacles=this.obstacles.filter(o=>!previousObstacles.has(o));
    this.arcadeInstalled=true;
  }
  uninstallBlenderProps() {
    for(const child of this.blenderChildren) child.removeFromParent();
    const removed=new Set(this.blenderObstacles);
    for(let i=this.obstacles.length-1;i>=0;i--) if(removed.has(this.obstacles[i])) this.obstacles.splice(i,1);
    this.walkers.length=0; this.blenderChildren=[]; this.blenderObstacles=[];
    this.arcadeInstalled=false;
  }
  readonly obstacles: Collider[] = [];
  private gates: {group:THREE.Group; rings:THREE.Group; motes:THREE.Points}[] = [];
  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    const batch = new TriBatch();
    const heights=new Map(FIDENZA.buildings.map(b=>[b.x+','+b.z,b.h+2]));
    this.roofs=collision.colliders.filter(c=>inHistoricCentre(c) && c.kind==='polygon')
      .map(c=>({collider:c,top:heights.get(c.x+','+c.z) ?? 6}));
    const fronts: {x:number; z:number; ox:number; oz:number; width:number; angle:number; id:string}[] = [];
    for (const b of FIDENZA.buildings) {
      if (!inHistoricCentre(b) || b.landmark || b.kind==='church' || b.h>24 || b.area>800) continue;
      const pts=b.poly, n=pts.length/2, ccw=signedArea(pts)>0, seed=hash(b.id);
      if (n<3) continue;
      // Rooftop television aerials are visible against the period skyline.
      if(seed%3===0 && b.h>4) {
        const y=b.h+2.1, x=b.x, z=b.z;
        batch.box(.10,3.8,.10,x,y,z,0x67605a);
        batch.box(1.7,.06,.06,x,y+1.35,z,0x827970);
        for(let k=0;k<5;k++)batch.box(.05,.05,.8-k*.07,x-.65+k*.32,y+1.35,z,0x827970);
      }
      let frontage: typeof fronts[number] | null = null;
      for(let i=0;i<n;i++){
        const j=(i+1)%n, ax=pts[i*2], az=pts[i*2+1], bx=pts[j*2], bz=pts[j*2+1];
        const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
        if(len<.65)continue;
        const ox=(ccw?1:-1)*dz/len, oz=(ccw?-1:1)*dx/len;
        const angle=Math.atan2(ox,oz), mx=(ax+bx)/2, mz=(az+bz)/2;
        const face=(offset:number,y0:number,y1:number,color:number)=>
          batch.wallQuad(ax+ox*offset,az+oz*offset,bx+ox*offset,bz+oz*offset,y0,y1,ox,oz,color);
        face(.27,.02,.65,0xa68b70);
        face(.27,.65,b.h-.18,walls[seed%walls.length]);
        face(.29,b.h-.18,b.h+.03,0xe8d4af);
        const box=(w:number,h:number,d:number,t:number,y:number,offset:number,color:number)=>
          batch.box(w,h,d,ax+dx*t+ox*offset,y,az+dz*t+oz*offset,color,angle);
        const columns=Math.floor(len/2.5);
        for(let floor=1; floor*3.05+1.6<b.h-.35; floor++){
          const y=floor*3.05+.7;
          if(len>2) face(.30,floor*3.05-.12,floor*3.05+.04,0xd5bc98);
          for(let col=0;col<columns;col++){
            const t=(col+.5)/columns;
            box(1.12,1.58,.08,t,y,.32,0xc5ac88);
            box(.91,1.36,.09,t,y,.37,0x35434a);
            box(.045,1.36,.10,t,y,.42,0xb9a58b);
            box(1.22,.10,.27,t,y-.79,.39,0xd7c3a2);
            if(seed%5===0 && floor===1 && col%2===0 && len/columns>2.5) {
              box(1.55,.14,.72,t,y-.86,.61,0xbca889);
              box(1.5,.045,.045,t,y-.17,.94,0x554b40);
              for(const u of [-.65,-.32,0,.32,.65])
                box(.035,.65,.035,t+u/len,y-.48,.94,0x554b40);
            }
            if(len/columns>2.25) for(const side of [-1,1]){
              const u=t+side*.79/len;
              box(.36,1.4,.09,u,y,.37,shutters[seed%shutters.length]);
            }
          }
        }
        if(len>=4 && collision.isFree(mx+ox*1.6,mz+oz*1.6,.2) && (!frontage || len>frontage.width))
          frontage={x:mx,z:mz,ox,oz,width:len,angle,id:b.id};
      }
      if(frontage) fronts.push(frontage);
    }
    // A selection of shop fronts gets painted fascias and striped fabric awnings.
    const available=[...fronts];
    for(let s=0;s<signs.length;s++){
      const gate=timeGates[s%timeGates.length];
      available.sort((a,b)=>Math.hypot(a.x-gate.x,a.z-gate.z)-Math.hypot(b.x-gate.x,b.z-gate.z));
      const f=available.shift(); if(!f)break;
      const width=Math.min(f.width-.35,5.5), a=f.angle;
      const at=(offset:number)=>({x:f.x+f.ox*offset,z:f.z+f.oz*offset});
      const p=at(.40), q=at(.44);
      batch.box(width,2.2,.12,p.x,1.32,p.z,0x34434a,a);
      for(const side of [-.42,0,.42]){
        const x=p.x+Math.cos(a)*width*side,z=p.z-Math.sin(a)*width*side;
        batch.box(.09,2.25,.18,x,1.32,z,0xb69768,a);
      }
      batch.box(width,.58,.20,q.x,2.75,q.z,0x684a39,a);
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
      const ctx=canvas.getContext('2d');
      if(ctx){
        ctx.fillStyle=signs[s][1];ctx.fillRect(0,0,512,96);
        ctx.strokeStyle='#e2bf80';ctx.lineWidth=4;ctx.strokeRect(5,5,502,86);
        ctx.fillStyle='#ffdf9a';ctx.font='bold 44px sans-serif';ctx.textAlign='center';ctx.fillText(signs[s][0],256,64);
      }
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(width-.08,.5),
        new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),side:THREE.DoubleSide}));
      sign.position.set(q.x+f.ox*.12,2.75,q.z+f.oz*.12);sign.rotation.y=a;this.period.add(sign);
      const count=Math.ceil(width/.42);
      for(let k=0;k<count;k++){
        const u=(k+.5)/count*width-width/2, off=.85;
        batch.box(width/count,.09,.92,q.x+Math.cos(a)*u+f.ox*off,2.37,
          q.z-Math.sin(a)*u+f.oz*off,k%2?0xeed7ab:0x9b5142,a);
      }
    }
    const mesh=batch.build(staticMaterial());
    if(mesh){mesh.castShadow=true;mesh.receiveShadow=true;this.period.add(mesh);}
    // Freestanding street objects evoke the period without modifying collision geometry.
    const props=new GeoBatch();
    for(const gate of timeGates){
      const spot=this.freeSpot(collision,gate.x,gate.z);
      if(!spot)continue;
      const {x,z}=spot;
      this.obstacles.push({kind: 'box', x, z, hw: .52, hd: .52});
      props.box(1.02,.16,1.02,x,.08,z,0x60564a);
      props.box(.92,.55,.92,x,.42,z,0x447263);
      for(const dx of [-.42,.42])for(const dz of [-.42,.42])
        props.box(.065,1.85,.065,x+dx,1.47,z+dz,0x447263);
      props.box(1.06,.22,1.06,x,2.47,z,0x447263);
      props.box(.85,.08,.85,x,2.62,z,0xa7a68c);
      props.box(.32,.44,.17,x,1.50,z+.25,0x333333);
      props.box(.14,.43,.12,x-.19,1.53,z+.17,0x292a28);
    }
    // Compact parked cars, inspired by the boxy silhouettes of the decade.
    for(const gate of timeGates) {
      const spot=this.freeSpot(collision,gate.x,gate.z,3.8);
      if(!spot || this.obstacles.some(c=>Math.hypot(c.x-spot.x,c.z-spot.z)<3))continue;
      const {x,z}=spot;
      this.obstacles.push({kind:'box',x,z,hw:1.75,hd:.78});
      const paint=gate.id==='duomo'?0xb55d42:gate.id==='teatro'?0x66838b:0xc2a06b;
      props.box(3.35,.55,1.48,x,.66,z,paint);
      props.box(1.65,.63,1.3,x-.18,1.19,z,paint);
      props.box(1.48,.43,1.32,x-.18,1.23,z,0x435762);
      props.box(1.72,.10,1.38,x-.18,1.53,z,paint);
      for(const dx of [-1.04,1.04])for(const dz of [-.73,.73]){
        props.cylinder(.29,.29,.16,12,x+dx,.31,z+dz,0x292927,0,0,Math.PI/2);
        props.cylinder(.13,.13,.17,10,x+dx,.31,z+dz,0xa69b85,0,0,Math.PI/2);
      }
      for(const dz of [-.47,.47]) props.box(.08,.22,.33,x+1.68,.74,z+dz,0xffdb94);
    }
    const street=props.build(staticMaterial());if(street){street.castShadow=true;this.period.add(street);}
    this.period.visible=false;scene.add(this.period);
    for(const gate of timeGates){
      const group=new THREE.Group(), rings=new THREE.Group();
      group.position.set(gate.x,0,gate.z);
      const mat=new THREE.MeshBasicMaterial({color:0x70d9ff,transparent:true,opacity:.8});
      const rim=new THREE.Mesh(new THREE.TorusGeometry(1.33,.038,8,64),mat);
      rings.position.y=1.48;rings.add(rim);
      const inner=new THREE.Mesh(new THREE.TorusGeometry(1.2,.018,6,56,Math.PI*1.45),
        new THREE.MeshBasicMaterial({color:0xf9bd68}));
      inner.rotation.z=.5;rings.add(inner);group.add(rings);
      const floor=new THREE.Mesh(new THREE.RingGeometry(1.12,1.32,48),
        new THREE.MeshBasicMaterial({color:0x7adfff,transparent:true,opacity:.65,side:THREE.DoubleSide}));
      floor.rotation.x=-Math.PI/2;floor.position.y=.045;group.add(floor);
      const positions=new Float32Array(36*3);
      for(let i=0;i<36;i++){
        const a=i/36*Math.PI*2;
        positions.set([Math.cos(a)*1.48,Math.sin(a)*1.48,Math.sin(i*9)*.13],i*3);
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
      const motes=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffd597,size:.065,transparent:true,opacity:.85}));
      motes.position.y=1.48;group.add(motes);scene.add(group);this.gates.push({group,rings,motes});
    }
  }
  private freeSpot(world:CollisionWorld,x:number,z:number,r=.75){
    for(const [dx,dz] of [[5,0],[-5,0],[0,5],[0,-5],[6,4],[-6,4],[6,-4],[-6,-4]]){
      if(world.isFree(x+dx,z+dz,r) && !this.obstacles.some(c=>Math.hypot(c.x-x-dx,c.z-z-dz)<r+1))return {x:x+dx,z:z+dz};
    }
    return null;
  }
  update(active:boolean,time:number,reduced:boolean,visible:boolean){
    this.period.visible=active && visible;
    if(active && visible) for(const [i,{rig,x,z}] of this.walkers.entries()){
      const phase=time*.7+i;
      const offset=reduced?0:Math.sin(phase)*.7;
      rig.group.position.set(x+offset,0,z);
      rig.group.rotation.y=reduced?0:Math.cos(phase)>0?Math.PI/2:-Math.PI/2;
      rig.pose(time*2.7+i,reduced);
    }
    for(const {group,rings,motes} of this.gates){
      group.visible=visible;
      rings.rotation.z=reduced?0:time*.55;
      motes.rotation.z=reduced?0:-time*.28;
    }
  }
}
