import * as THREE from 'three';
import { FIDENZA } from '../data/fidenza';
import { pointInPolygon, type CollisionWorld, type CircleCollider } from '../data/colliders';
import { VEHICLES, ZONES, STREET_LABELS } from '../data/town';
import { TICKET_MACHINE } from '../game/station';
import { cavour, cavourDistance, cavourPoint, identities, sceneActive, type SceneKind } from '../data/districtIdentities';
import { districtAt } from './DistrictManager';
import { GeoBatch, staticMaterial, glowMaterial } from './batch';
import { createGeneratedPerson } from '../rendering/CharacterFactory';
import { createBlobShadow, type PersonRig } from './person';
import { gesture, motionProp, solveLimb, type Gesture } from '../animation/PersonMotion';

export interface DistrictSite {id:string; kind:SceneKind; x:number; z:number; angle:number; color:number; variant:number}
type Segment = {ax:number;az:number;bx:number;bz:number;radius:number};
function segmentDistance(x:number,z:number,s:Segment) {
  const dx=s.bx-s.ax,dz=s.bz-s.az;
  const t=Math.max(0,Math.min(1,((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-s.ax-t*dx,z-s.az-t*dz);
}

/** Places small scenes on walkable land, clear of roads, water and existing fixtures. */
export function districtSites(world:Pick<CollisionWorld,'isFree'>):DistrictSite[] {
  const grid=new Map<string,Segment[]>(), size=24;
  const index=(pts:number[],radius:number)=>{
    for(let i=0;i+3<pts.length;i+=2) {
      const s={ax:pts[i],az:pts[i+1],bx:pts[i+2],bz:pts[i+3],radius};
      for(let x=Math.floor((Math.min(s.ax,s.bx)-radius)/size);x<=Math.floor((Math.max(s.ax,s.bx)+radius)/size);x++)
        for(let z=Math.floor((Math.min(s.az,s.bz)-radius)/size);z<=Math.floor((Math.max(s.az,s.bz)+radius)/size);z++) {
          const key=x+','+z, list=grid.get(key)??[];list.push(s);grid.set(key,list);
        }
    }
  };
  for(const road of FIDENZA.roads) index(road.pts,road.w/2+1.15);
  for(const water of FIDENZA.waterways??[]) index(water.pts,water.w/2+1.3);
  const wet=FIDENZA.areas.filter(a=>/water|river|reservoir|basin|canal/i.test(a.kind));
  const fixtures=[...VEHICLES,...STREET_LABELS,...FIDENZA.furniture,...FIDENZA.trees,TICKET_MACHINE];
  const sites:DistrictSite[]=[];
  for(const zone of [...ZONES,cavour]) {
    const identity=identities[zone.id]; if(!identity) continue;
    for(let n=0;n<3;n++) {
      const angle=n*2.094+0.6;
      const street=zone.id==='cavour'?cavourPoint([.18,.5,.82][n]):null;
      const tx=street?street.x+street.nx*8:zone.x+Math.cos(angle)*Math.min(22,zone.r*.32);
      const tz=street?street.z+street.nz*8:zone.z+Math.sin(angle)*Math.min(22,zone.r*.32);
      for(let i=0;i<460;i++) {
        const d=.94*Math.sqrt(i), a=i*2.39996+n;
        const x=tx+d*Math.cos(a),z=tz+d*Math.sin(a);
        if(zone.id==='cavour' ? cavourDistance({x,z})>18 : Math.hypot(x-zone.x,z-zone.z)>zone.r*.9) continue;
        if(zone.id!=='cavour' && districtAt({x,z})?.id!==zone.id) continue;
        if(!world.isFree(x,z,1.65)) continue;
        if((grid.get(Math.floor(x/size)+','+Math.floor(z/size))??[]).some(s=>segmentDistance(x,z,s)<s.radius)) continue;
        if(wet.some(a=>pointInPolygon(x,z,a.poly))) continue;
        if(fixtures.some(p=>Math.hypot(x-p.x,z-p.z)<2.7)) continue;
        if(sites.some(p=>Math.hypot(x-p.x,z-p.z)<5.5)) continue;
        let heading=angle+.4;
        if(identity.scenes[n]==='fishing') {
          let closest={x,z,d:Infinity};
          for(const water of FIDENZA.waterways??[])for(let k=0;k+3<water.pts.length;k+=2) {
            const ax=water.pts[k],az=water.pts[k+1],dx=water.pts[k+2]-ax,dz=water.pts[k+3]-az;
            const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
            const qx=ax+t*dx,qz=az+t*dz,d=Math.hypot(x-qx,z-qz)-water.w/2;
            if(d<closest.d)closest={x:qx,z:qz,d};
          }
          if(closest.d>28)continue;
          heading=Math.atan2(closest.x-x,closest.z-z);
        }
        sites.push({id:zone.id,kind:identity.scenes[n],x,z,angle:heading,color:identity.color,variant:n});
        break;
      }
    }
  }
  return sites;
}

const signMaterials=new Map<string,THREE.MeshBasicMaterial>();
function signMaterial(text:string,color:number):THREE.MeshBasicMaterial|null {
  const key=text+color;
  const cached=signMaterials.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=88;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,256,88);
  ctx.strokeStyle='#e8d4a0';ctx.lineWidth=3;ctx.strokeRect(5,5,246,78);
  ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 23px serif';ctx.fillText(text,128,44,234);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});
  signMaterials.set(key,material);return material;
}

function buildScene(site:DistrictSite):THREE.Group {
  const group=new THREE.Group(), b=new GeoBatch(), glow=new GeoBatch();
  const wood=0x875b36, dark=0x35413d, cream=0xe6d6ad, gold=0xc6a45e, leaf=0x66834d, red=0xb34e38;
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,c:number,rx=0,ry=0,rz=0)=>b.box(w,h,d,x,y,z,c,rx,ry,rz);
  const pole=(x:number,z:number,h:number,c=wood)=>b.cylinder(.045,.055,h,8,x,h/2,z,c);
  const crate=(x:number,z:number,c:number)=>{
    box(.65,.38,.48,x,.2,z,wood);
    for(let i=0;i<3;i++) box(.66,.035,.025,x,.09+i*.12,z+.25,cream);
    for(let i=0;i<5;i++) b.sphere(.105,x+(i%3-1)*.18,.43,z+(Math.floor(i/3)-.5)*.19,c,1);
  };
  const board=(x:number,z:number,c:number)=>{
    pole(x-.4,z,1.8);pole(x+.4,z,1.8);
    box(1.05,.72,.08,x,1.48,z,c);
    for(let i=0;i<3;i++) box(.72-i*.12,.028,.012,x,1.65-i*.16,z+.047,cream);
  };
  const bicycle=(x:number,z:number,c:number)=>{
    for(const dx of [-.61,.61]) {
      b.cylinder(.31,.31,.045,14,x+dx,.32,z,dark,Math.PI/2);
      b.cylinder(.25,.25,.051,14,x+dx,.32,z,cream,Math.PI/2);
      b.cylinder(.055,.055,.07,8,x+dx,.32,z,dark,Math.PI/2);
    }
    box(.9,.05,.05,x,.52,z,c,0,0,.24);
    box(.05,.46,.05,x-.12,.53,z,c,0,0,-.3);
    box(.22,.055,.09,x-.2,.78,z,dark);
    box(.045,.46,.045,x+.43,.64,z,c);
    box(.2,.05,.08,x+.43,.86,z,dark);
  };
  switch(site.kind) {
    case 'pilgrim':
      box(.42,.55,.3,0,.31,0,wood);box(.33,.12,.32,0,.59,0,cream);
      box(.08,.72,.08,.42,.36,0,wood,0,0,-.12);
      b.sphere(.14,-.27,.28,.09,red,1);
      break;
    case 'candles':
      box(1.3,.09,.65,0,.73,0,dark);
      for(const x of [-.5,.5]) box(.07,.7,.07,x,.35,0,dark);
      for(let i=0;i<8;i++) {
        const x=(i%4-1.5)*.27,z=(Math.floor(i/4)-.5)*.3,h=.18+(i%3)*.07;
        b.cylinder(.045,.05,h,8,x,.78+h/2,z,cream);
        glow.sphere(.045,x,.8+h,z,0xffbd51,1,1.8);
      }
      break;
    case 'artist':
      for(const x of [-.43,.43]) box(.055,1.65,.055,x,.83,0,wood,0,0,-x*.25);
      box(.96,.75,.07,0,1.35,0,cream);
      box(.8,.53,.012,0,1.35,.04,site.color);
      box(.72,.12,.014,0,1.23,.05,leaf);
      b.sphere(.11,.2,1.51,.06,gold,1);
      b.cylinder(.22,.22,.07,12,.8,.05,0,wood);
      break;
    case 'market':
      box(1.7,.1,.8,0,.82,0,wood);
      for(const x of [-.7,.7]) box(.08,.78,.08,x,.39,0,dark);
      crate(-.5,0,red);crate(.35,0,gold);break;
    case 'bikes': bicycle(0,0,site.color);break;
    case 'aperitivo':
      b.cylinder(.48,.48,.08,16,0,.82,0,wood);
      b.cylinder(.055,.09,.8,8,0,.4,0,dark);
      for(const x of [-.22,.22]) {
        b.cylinder(.075,.06,.17,10,x,.94,0,red);
        b.cylinder(.09,.09,.025,10,x,.87,0,cream);
      }
      break;
    case 'shop':
      board(0,0,site.color);
      box(.8,.13,.36,0,.6,.1,wood);
      crate(.8,0,leaf);break;
    case 'station':
      board(0,0,site.variant===1?0xb5a14f:0x446b83);
      box(.56,.51,.27,-.67,.27,.15,wood);
      box(.25,.07,.07,-.67,.55,.15,dark);
      box(.41,.36,.25,.65,.2,0,site.color);
      break;
    case 'theatre':
      board(0,0,0x733e58);
      box(.95,.12,.11,0,1.88,0,gold);break;
    case 'music':
      pole(0,0,1.15,dark);box(.52,.38,.08,0,1.2,0,wood,-.35);
      box(.4,.26,.02,0,1.22,.055,cream,-.35);
      b.cylinder(.24,.24,.055,12,.65,.04,0,wood);
      break;
    case 'fishing':
      box(.55,.08,.55,0,.43,0,wood);
      for(const x of [-.22,.22]) box(.05,.42,.05,x,.21,0,dark);
      box(.035,2.1,.035,.3,1.05,.62,wood,.68,0,0);
      b.cylinder(.18,.15,.25,10,-.5,.13,0,0x70858a);
      break;
    case 'fossil':
      box(.8,.32,.7,0,.16,0,0x9c896a);
      b.sphere(.28,0,.43,0,0xc0ad89,1,.52);
      for(let i=0;i<30;i++) {
        const a=i*.39,r=.012+i*.005;
        b.sphere(.025,Math.cos(a)*r,.57,Math.sin(a)*r,wood,1);
      }
      break;
    case 'skate':
      box(.83,.065,.24,0,.19,0,site.color);
      for(const x of [-.27,.27]) for(const z of [-.13,.13])
        b.cylinder(.065,.065,.07,8,x,.08,z,dark,Math.PI/2);
      board(0,-.65,0x975a86);break;
    case 'stadium':
      board(0,0,site.color);
      for(let i=0;i<5;i++) box(.13,.48,.04,-.34+i*.17,.92,.07,i%2?cream:red);
      b.sphere(.2,.7,.22,0,cream,1);
      break;
    case 'tractor':
      for(const x of [-.48,.48]) {
        b.cylinder(.37,.37,.18,12,x,.38,-.46,dark,0,0,Math.PI/2);
        b.cylinder(.17,.17,.19,10,x,.38,-.46,gold,0,0,Math.PI/2);
        b.cylinder(.22,.22,.14,10,x*.85,.23,.64,dark,0,0,Math.PI/2);
      }
      box(.67,.18,1.35,0,.42,.04,dark);
      box(.6,.41,.76,0,.73,.4,site.color);
      box(.42,.1,.38,0,.75,-.43,wood);
      pole(.21,.5,1.25,dark);
      box(.46,.13,.14,0,.91,.77,gold);
      break;
    case 'moped':
      bicycle(0,0,site.color);
      b.sphere(.23,-.27,.55,0,site.color,1,.65);
      box(.35,.07,.18,-.2,.82,0,dark);
      box(.16,.18,.09,.43,.83,0,cream);
      break;
    case 'farm':
      if(site.variant!==2) {
        crate(-.42,0,red);crate(.42,0,gold);
        for(const x of [-.8,.8]) pole(x,-.45,1.25,leaf);
        box(1.75,.065,.065,0,1.25,-.45,leaf);
      } else {
        // A small teaching greenhouse with raised beds and a pitched frame.
        box(1.7,.12,1.15,0,.06,0,wood);
        for(const x of [-.78,0,.78]) {
          for(const z of [-.5,.5]) box(.04,1.1,.04,x,.6,z,leaf);
          box(.04,.64,.04,x,1.35,-.25,leaf,Math.PI/4);
          box(.04,.64,.04,x,1.35,.25,leaf,-Math.PI/4);
        }
        box(1.65,.04,.04,0,1.58,0,leaf);
        for(let i=0;i<6;i++) b.sphere(.12,(i%3-1)*.45,.3,(Math.floor(i/3)-.5)*.48,leaf,1);
      }
      break;
    case 'woodland':
      for(let i=0;i<3;i++){
        const x=(i-1)*.29,z=Math.sin(i*2)*.24;
        b.cylinder(.045,.065,.2,8,x,.1,z,cream);
        b.sphere(.15,x,.21,z,red,1,.53);
      }
      break;
    case 'courtyard':
      for(const x of [-.75,.75]) pole(x,0,1.85,dark);
      box(1.5,.018,.018,0,1.81,0,dark);
      for(let i=0;i<4;i++) box(.27,.44,.03,-.52+i*.35,1.57,0,[cream,site.color,red,0x78949a][i]);
      box(.27,.15,.25,.6,.08,.35,site.color);
      b.sphere(.15,-.65,.15,.4,red,1);
      box(.3,.1,.15,-.35,.11,.43,0x537798);
      break;
    case 'park':
      box(1.25,.1,.46,0,.46,0,wood);
      box(1.25,.36,.07,0,.68,-.2,wood);
      for(const x of [-.5,.5]) box(.08,.45,.4,x,.23,0,dark);
      b.sphere(.16,.76,.16,.2,leaf,1);break;
    case 'civic':
      board(0,0,site.color);b.cylinder(.19,.22,.52,10,.65,.26,0,0x68776d);break;
  }
  const mesh=b.build(staticMaterial());if(mesh){mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
  if(site.kind==='woodland') {
    for(let i=0;i<9;i++) glow.sphere(.025,Math.sin(i*2.4)*.85,.35+(i%4)*.26,Math.cos(i*2.4)*.75,0xd4ed68,1);
  }
  const light=glow.build(glowMaterial());
  if(light) { if(site.kind==='woodland')light.name='fireflies'; group.add(light); }
  const labels:Partial<Record<SceneKind,string>>={shop:'BOTTEGA',station:'STAZIONE',theatre:'TEATRO MAGNANI',
    stadium:'BALLOTTA',civic:'AVVISI'};
  const label=site.kind==='station' && site.variant===1 ? 'TAXI' : labels[site.kind];
  if(label && typeof document!=='undefined') {
    const sign=signMaterial(label,site.color);
    if(sign) {
      const face=new THREE.Mesh(new THREE.PlaneGeometry(.94,.31),sign);
      face.position.set(0,1.57,.052);group.add(face);
    }
  }
  group.position.set(site.x,.035,site.z);group.rotation.y=site.angle;
  return group;
}

function role(kind:SceneKind):Gesture|null {
  if(kind==='fishing')return 'sit';
  if(['market','farm'].includes(kind))return 'talk';
  if(['station','theatre','shop'].includes(kind))return 'read';
  if(['artist','music','aperitivo','stadium','courtyard'].includes(kind))return 'talk';
  if(['pilgrim','candles','bikes','skate','park','civic','fossil'].includes(kind))return 'idle';
  return null;
}

function visitorAccessories():THREE.Group {
  const group=new THREE.Group();
  const add=(name:string,draw:(b:GeoBatch)=>void)=>{
    const b=new GeoBatch();draw(b);const mesh=b.build(staticMaterial());
    if(mesh){mesh.name=name;mesh.visible=false;group.add(mesh);}
  };
  add('pilgrim',b=>{
    b.box(.36,.43,.19,0,1.3,-.17,0x806344);
    b.box(.3,.14,.21,0,1.49,-.18,0xa37e50);
    b.cylinder(.065,.065,.37,8,.21,1.12,-.17,0x8c7856,Math.PI/2);
  });
  add('music',b=>{
    b.box(.31,.28,.13,0,1.23,.27,0x763e36);
    for(let i=0;i<6;i++)b.box(.015,.24,.14,-.12+i*.048,1.23,.28,0xc0a37a);
    b.box(.07,.28,.15,-.18,1.23,.27,0x493a30);
    b.box(.07,.28,.15,.18,1.23,.27,0x493a30);
  });
  add('stadium',b=>{
    b.box(.09,.45,.04,-.11,1.29,.17,0xb24936,0,0,-.12);
    b.box(.09,.4,.04,.11,1.32,.17,0xc7ad69,0,0,.12);
  });
  add('theatre',b=>{
    b.box(.15,.06,.04,0,1.52,.15,0x70435a);
    b.cylinder(.17,.17,.045,12,0,1.85,0,0x393336);
    b.cylinder(.12,.13,.12,12,0,1.91,0,0x393336);
  });
  add('skate',b=>{
    b.box(.25,.05,.79,0,-.025,0,0x80603f);
    for(const x of [-.14,.14])for(const z of [-.25,.25])
      b.cylinder(.055,.055,.06,8,x,-.095,z,0xbca775,0,0,Math.PI/2);
  });
  return group;
}

export class DistrictScenes {
  readonly sites:DistrictSite[];
  private groups:(THREE.Group|null)[];
  private scene:THREE.Scene;
  private pool:{rig:PersonRig;shadow:THREE.Mesh; accessories:THREE.Group}[];
  private obstacles:CircleCollider[];
  private assigned=new Map<number,number>();
  constructor(scene:THREE.Scene,world:CollisionWorld) {
    this.sites=districtSites(world);
    this.scene=scene;
    this.groups=this.sites.map(()=>null);
    this.obstacles=this.sites.map(s=>({kind:'circle',x:s.x,z:s.z,r:s.kind==='tractor'?1.1:.75}));
    this.pool=Array.from({length:12},(_,i)=>{
      const rig=createGeneratedPerson((['citizen1','citizen2','citizen3','citizen4'] as const)[i%4],'district-visitor-'+i);
      const shadow=createBlobShadow(.9);rig.group.add(shadow);
      const accessories=visitorAccessories();rig.group.add(accessories);
      rig.group.visible=false;scene.add(rig.group);
      return {rig,shadow,accessories};
    });
  }
  update(p:{x:number;z:number},hour:number,rain:boolean,season:number,time:number,dt:number,visible:boolean,reduced:boolean) {
    const near:{site:DistrictSite;index:number;d:number}[]=[];
    const pending:{index:number;d:number}[]=[];
    this.sites.forEach((s,i)=>{
      const d=Math.hypot(s.x-p.x,s.z-p.z);
      const active=visible && sceneActive(s.kind,hour,rain,season);
      const group=this.groups[i];
      if(group && d>195){
        group.removeFromParent();
        group.traverse(o=>{
          if(!(o instanceof THREE.Mesh))return;
          o.geometry.dispose();
          // Sign materials are shared and retained in signMaterials.
          for(const mat of Array.isArray(o.material)?o.material:[o.material])
            if(![...signMaterials.values()].includes(mat as THREE.MeshBasicMaterial))mat.dispose();
        });
        this.groups[i]=null;
      } else if(group) group.visible=active && d<135;
      if(active && d<135 && !this.groups[i])pending.push({index:i,d});
      if(active && d<52 && role(s.kind))near.push({site:s,index:i,d});
    });
    pending.sort((a,b)=>a.d-b.d);
    for(const {index} of pending.slice(0,2)){
      const group=buildScene(this.sites[index]);this.scene.add(group);this.groups[index]=group;
    }
    for(let i=0;i<this.groups.length;i++){
      const group=this.groups[i];if(!group?.visible)continue;
      const flies=group.getObjectByName('fireflies');
      if(flies){
        flies.visible=(hour>=19||hour<6) && !rain;
        if(!reduced){flies.position.y=Math.sin(time*1.6+i)*.1;flies.rotation.y=Math.sin(time*.7+i)*.15;}
      }
    }
    near.sort((a,b)=>a.d-b.d);
    const chosen=near.slice(0,this.pool.length);
    const wanted=new Set(chosen.map(n=>n.index));
    for(const [site] of this.assigned) if(!wanted.has(site))this.assigned.delete(site);
    const occupied=new Set(this.assigned.values());
    for(const n of chosen) if(!this.assigned.has(n.index)) {
      const slot=this.pool.findIndex((_,i)=>!occupied.has(i));
      if(slot>=0){this.assigned.set(n.index,slot);occupied.add(slot);}
    }
    const bySlot=new Map([...this.assigned].map(([site,slot])=>[slot,site]));
    this.pool.forEach(({rig,accessories},i)=>{
      const index=bySlot.get(i);
      rig.group.visible=index!==undefined;
      if(index===undefined)return;
      const s=this.sites[index], gestureKind=role(s.kind)!;
      const offset=s.kind==='fishing'?0:s.kind==='artist'?.55:.85;
      const glide=s.kind==='skate' && !reduced ? Math.sin(time*1.1+index)*.45 : 0;
      const x=s.x-Math.sin(s.angle)*offset+Math.cos(s.angle)*glide;
      const z=s.z-Math.cos(s.angle)*offset-Math.sin(s.angle)*glide;
      rig.group.position.set(x,s.kind==='skate'?.15:.035,z);rig.group.rotation.y=s.angle;
      for(const child of accessories.children)child.visible=child.name===s.kind;
      gesture(rig,gestureKind,reduced?0:time+index,dt);
      if(s.kind==='skate'&&!reduced)rig.body.rotation.z=Math.sin(time*1.1+index)*.08;
      if(s.kind==='artist' && rig.rightForearm) {
        const stroke=reduced?0:Math.sin(time*2.1+index);
        const [upper,lower]=solveLimb(rig.rightArm,rig.rightForearm,
          new THREE.Vector3(.26+stroke*.10,1.3+stroke*.08,.48),new THREE.Vector3(1,-1,0),.32);
        rig.rightArm.quaternion.slerp(upper,Math.min(1,dt*10));
        rig.rightForearm.quaternion.slerp(lower,Math.min(1,dt*10));
      }
      motionProp(rig,gestureKind==='read'?'read':null);
    });
  }
  colliders(p:{x:number;z:number}):CircleCollider[] {
    return this.obstacles.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<25 && this.groups[this.obstacles.indexOf(c)]?.visible);
  }
}
