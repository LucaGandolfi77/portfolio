import * as THREE from 'three';
import type { CollisionWorld } from '../data/colliders';
import type { Language } from '../data/types';
import { FIDENZA } from '../data/fidenza';
import { animalModel } from './models';
import { fauna, speciesIds, type Habitat, type SpeciesId } from './catalog';

type Point={x:number;z:number};
interface Animal {
  id:SpeciesId; group:THREE.Group; home:THREE.Vector3; pos:THREE.Vector3;
  phase:number; angle:number; speed:number; height:number; active:boolean; adopted:boolean;
  meshes:{source:THREE.Mesh;batch:THREE.InstancedMesh}[]; wallNormal?:THREE.Vector3;
}
const town:Point[]=[{x:-6,z:18},{x:-55,z:96},{x:-300,z:14},{x:900,z:430},{x:-475,z:1280}];
const parks:Point[]=[{x:-1306,z:18},{x:-1262,z:-132},{x:-1198,z:-86},{x:-1328,z:142},{x:-1168,z:38}];
const flying=(id:SpeciesId)=>id==='rondine'||id==='farfalla'||id==='lucciola';
const night=(h:number)=>h>=19||h<6;
export class WildlifeWorld {
  private root=new THREE.Group();
  private indoors=new THREE.Group();
  private animals:Animal[]=[];
  private pets=new Map<SpeciesId,THREE.Group>();
  private batches:THREE.InstancedMesh[]=[];
  private templates=new Map<SpeciesId,THREE.InstancedMesh[]>();
  private seed=93171;
  private v=new THREE.Vector3();
  private lastTime=0;
  private language:Language='it';
  constructor(scene:THREE.Scene,private collision:CollisionWorld){
    scene.add(this.root,this.indoors);
    this.root.visible=false;this.indoors.visible=false;
    const random=()=>{this.seed=(this.seed*1664525+1013904223)>>>0;return this.seed/4294967296};
    const water=FIDENZA.waterways.find(w=>w.name==='Torrente Stirone');
    const shore:Point[]=[],wet:Point[]=[];
    if(water)for(let i=0;i<water.pts.length-2;i+=2){
      const [x,z,bx,bz]=water.pts.slice(i,i+4),dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz);
      if(!len)continue;
      for(let d=0;d<len;d+=8){
        const q={x:x+dx*d/len,z:z+dz*d/len};
        if(Math.hypot(q.x+1230,q.z+40)>150)continue;
        wet.push(q);
        for(const side of [-1,1])shore.push({x:q.x+side*dz/len*(water.w/2+3),z:q.z-side*dx/len*(water.w/2+3)});
      }
    }
    const habitats:Record<Habitat,Point[]>={town,park:parks,bank:shore.length?shore:parks,water:wet.length?wet:parks,walls:town};
    for(const id of speciesIds){
      const spec=fauna[id];
      const petSites:Partial<Record<SpeciesId,Point>>={
        labrador:town[0],beagle:town[2],pastore:town[1],tigrato:town[2],nero:town[0],calico:parks[2]
      };
      const anchors=petSites[id]?[petSites[id]!]:habitats[spec.habitat];
      const count=spec.pet?1:id==='passero'?9:id==='rondine'||id==='farfalla'||id==='lucciola'?8:id==='anatra'?5:id==='airone'?2:4;
      for(let j=0;j<count;j++){
        let at:THREE.Vector3|undefined,wallNormal:THREE.Vector3|undefined;
        for(let attempt=0;attempt<75;attempt++){
          const a=anchors[(j+speciesIds.indexOf(id)+Math.floor(attempt/8))%anchors.length];
          const x=a.x+(random()-.5)*(spec.habitat==='water'?6:20),z=a.z+(random()-.5)*18;
          const ground=spec.habitat==='water'||flying(id)||this.collision.isFree(x,z,Math.max(.15,spec.size*.25));
          if(!ground)continue;
          let y=spec.habitat==='water'?.055:.035;
          if(id==='rondine')y=2+random()*3;
          if(id==='farfalla'||id==='lucciola')y=.6+random()*1.3;
          if(id==='lucertola'){
            // Find a wall edge and sit just beside it at a sunlit height.
            for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!this.collision.isFree(x+dx*.6,z+dz*.6,.08)){
              // Place the feet against the closest face of the wall.
              wallNormal=new THREE.Vector3(-dx,0,-dz);
              let lo=0,hi=.6;
              for(let k=0;k<8;k++){const mid=(lo+hi)/2;if(this.collision.isFree(x+dx*mid,z+dz*mid,.02))lo=mid;else hi=mid;}
              at=new THREE.Vector3(x+dx*Math.max(0,lo-.035),0,z+dz*Math.max(0,lo-.035));break;
            }
            if(!wallNormal)continue;
            y=.75+random()*.55;
          }
          if(at)at.y=y;else at=new THREE.Vector3(x,y,z);break;
        }
        if(!at)continue;
        const group=animalModel(id);this.root.add(group);
        const scale=id==='passero'?.52:id==='rondine'?.65:id==='merlo'?.75:id==='beagle'?.8:id==='pastore'?1.1:1;
        group.scale.setScalar(scale);
        const meshes:{source:THREE.Mesh;batch:THREE.InstancedMesh}[]=[];
        const template=this.templates.get(id)??[];
        let part=0;
        group.traverse(o=>{
          if(!(o instanceof THREE.Mesh))return;
          let batch=template[part];
          if(!batch){
            batch=new THREE.InstancedMesh(o.geometry,o.material,12);
            batch.count=0;batch.frustumCulled=false;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            template.push(batch);this.batches.push(batch);this.root.add(batch);
          }
          // The source rig remains available for framing and bounds.
          o.layers.set(31);meshes.push({source:o,batch});part++;
        });
        this.templates.set(id,template);
        this.animals.push({id,group,home:at.clone(),pos:at.clone(),phase:random()*Math.PI*2,
          angle:random()*Math.PI*2,speed:.7+random()*.6,height:at.y,active:false,adopted:false,meshes,wallNormal});
      }
      if(spec.pet){
        const model=animalModel(id);model.visible=false;this.indoors.add(model);this.pets.set(id,model);
      }
    }
  }
  update(time:number,player:Point,ecology:{adopted:string[]},hour:number,season:number,rain:boolean,
    indoors:string|null,enabled:boolean,reduced:boolean,lang:Language){
    this.language=lang;
    this.root.visible=enabled&&!indoors;this.indoors.visible=enabled&&indoors==='casa';
    if(this.indoors.visible){
      let n=0;
      for(const [id,g] of this.pets){
        g.visible=ecology.adopted.includes(id);
        if(g.visible){g.position.set(5497.5+n*1.25,.16,2.1);g.rotation.y=1.5+Math.sin(time*.4+n)*.25;n++;}
      }
    }
    const dt=Math.max(0,Math.min(.1,time-this.lastTime));this.lastTime=time;
    if(!this.root.visible)return;
    const t=reduced?0:time;
    for(const batch of this.batches)batch.count=0;
    for(const a of this.animals){
      const id=a.id,adopted=ecology.adopted.includes(id);
      if(a.adopted&&!adopted){a.pos.copy(a.home);a.angle=a.phase;}
      a.adopted=adopted;
      const seasonal=(id==='rondine'&&(season===3||season===0))||(id==='farfalla'&&(season===3||season===0))||
        (id==='lucciola'&&(season!==1||!night(hour)))||(id==='riccio'&&!night(hour))||
        (id==='lucertola'&&(night(hour)||rain||season===3));
      const distance=Math.hypot(a.pos.x-player.x,a.pos.z-player.z);
      a.active=(!seasonal||adopted) && (distance<85||adopted);
      a.group.visible=a.active;if(!a.active)continue;
      const dx=a.pos.x-player.x,dz=a.pos.z-player.z,dist=Math.hypot(dx,dz)||.001;
      let tx=a.home.x+Math.sin(t*.23*a.speed+a.phase)*(flying(id)?3:1.6);
      let tz=a.home.z+Math.cos(t*.19*a.speed+a.phase)*(flying(id)?3:1.6);
      if(a.wallNormal){
        const drift=Math.sin(t*.28+a.phase)*.18;
        tx=a.home.x+a.wallNormal.z*drift;tz=a.home.z-a.wallNormal.x*drift;
      }
      if(adopted){
        const side=ecology.adopted.indexOf(id)?1:-1;
        if(dist>45){a.pos.x=player.x+side*1.5;a.pos.z=player.z+1.5;}
        tx=player.x+side*1.3;tz=player.z+1.2;
      }else if(dist<4){
        if(fauna[id].pet && id!=='nero' && id!=='pastore'){
          tx=player.x+dx/dist*1.6;tz=player.z+dz/dist*1.6;
        }else{
          tx=a.pos.x+dx/dist*(5-dist);tz=a.pos.z+dz/dist*(5-dist);
        }
      }
      const vx=tx-a.pos.x,vz=tz-a.pos.z,len=Math.hypot(vx,vz);
      if(len>.025 && dt>0 && (!reduced||adopted)){
        const step=Math.min(len,dt*(adopted?3.5:dist<4?2.2:1.15)*a.speed);
        const nx=a.pos.x+vx/len*step,nz=a.pos.z+vz/len*step;
        if(flying(id)||a.wallNormal||fauna[id].habitat==='water'||this.collision.isFree(nx,nz,.15)){
          a.pos.x=nx;a.pos.z=nz;a.angle=Math.atan2(vx,vz);
        }
      }
      const y=a.height+(flying(id)?Math.sin(t*2+a.phase)*.24:id==='anatra'?Math.sin(t*2+a.phase)*.018:0);
      a.group.position.set(a.pos.x,y,a.pos.z);a.group.rotation.y=a.angle;
      if(a.wallNormal){
        const align=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),a.wallNormal);
        a.group.quaternion.copy(align).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2));
      }
      if(fauna[id].pet){
        const stride=!reduced && len>.08?Math.sin(t*7+a.phase)*.42:0;
        for(const [leg,sign] of [['legLF',1],['legRB',1],['legRF',-1],['legLB',-1]] as const){
          const pivot=a.group.getObjectByName(leg);if(pivot)pivot.rotation.x=sign*stride;
        }
        const tail=a.group.getObjectByName('tail');if(tail)tail.rotation.y=reduced?0:Math.sin(t*4+a.phase)*(adopted?.45:.15);
      }
      if(flying(id)){
        a.group.rotation.z=Math.sin(t*2+a.phase)*.14;
        for(const side of [-1,1]){
          const wing=a.group.getObjectByName(side<0?'wingL':'wingR');
          if(wing)wing.rotation.z=side*Math.sin(t*12+a.phase)*.8;
        }
        const glow=a.group.getObjectByName('glow');
        if(glow){
          glow.visible=reduced||Math.sin(t*2.7+a.phase)>-.25;
          const halo=a.group.getObjectByName('halo');if(halo)halo.visible=glow.visible;
        }
      }
      a.group.updateMatrixWorld(true);
      for(const {source,batch} of a.meshes)if(source.visible && batch.count<12){
        batch.setMatrixAt(batch.count++,source.matrixWorld);
      }
    }
    for(const batch of this.batches)batch.instanceMatrix.needsUpdate=true;
  }
  nearest(p:Point):{id:SpeciesId;distance:number}|null {
    if(!this.root.visible)return null;
    let best:{id:SpeciesId;distance:number}|null=null;
    for(const a of this.animals)if(a.active && fauna[a.id].pet){
      const distance=Math.hypot(a.pos.x-p.x,a.pos.z-p.z);
      if(distance<2.1 && (!best||distance<best.distance))best={id:a.id,distance};
    }
    return best;
  }
  label(id:SpeciesId){return fauna[id].name[this.language];}
  framed(camera:THREE.Camera):{id:SpeciesId;box:{x:number;y:number;w:number;h:number}}|null {
    if(!this.root.visible)return null;
    camera.updateMatrixWorld();this.root.updateMatrixWorld(true);
    const origin=new THREE.Vector3();camera.getWorldPosition(origin);
    const canvasWidth=1, candidates:{a:Animal;score:number;box:{x:number;y:number;w:number;h:number}}[]=[];
    for(const a of this.animals){
      if(!a.active||a.pos.distanceTo(origin)>30)continue;
      const bounds=new THREE.Box3().setFromObject(a.group);
      if(bounds.isEmpty())continue;
      let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity,valid=true;
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        this.v.set(x,y,z).project(camera);
        if(this.v.z<-1||this.v.z>1){valid=false;continue;}
        left=Math.min(left,this.v.x);right=Math.max(right,this.v.x);
        top=Math.max(top,this.v.y);bottom=Math.min(bottom,this.v.y);
      }
      if(!valid||left<-.96||right>.96||bottom<-.96||top>.96||top-bottom<.055||right-left<.025)continue;
      const cx=(left+right)/2,cy=(top+bottom)/2;
      if(Math.abs(cx)>.55||Math.abs(cy)>.6)continue;
      candidates.push({a,score:Math.hypot(cx,cy)-Math.min(.3,(top-bottom)*.2),
        box:{x:(left+1)/2,y:(1-top)/2,w:(right-left)/2*canvasWidth,h:(top-bottom)/2}});
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(const {a,box} of candidates){
      const end=a.pos.clone();end.y+=.25;
      const length=origin.distanceTo(end);let clear=true;
      for(let d=1;d<length-1;d+=1.2){
        this.v.copy(origin).lerp(end,d/length);
        if(!this.collision.isFree(this.v.x,this.v.z,.08)){clear=false;break;}
      }
      if(clear)return {id:a.id,box};
    }
    return null;
  }
}
