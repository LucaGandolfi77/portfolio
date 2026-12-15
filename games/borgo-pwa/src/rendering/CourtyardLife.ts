import type {YardAction} from '../game/courtyardInteractions';
import { readAppearance } from '../game/appearance';
import { applyPortrait } from './Portrait';
import * as THREE from 'three';
import { facialMotion, solveLimb } from '../animation/PersonMotion';
import { ballPass, courtyardActivity, type Courtyard, type YardClock } from '../simulation/Courtyards';
import { GeoBatch } from '../world/batch';
import { createPerson, setJoints, type PersonRig } from '../world/person';
import { villageAnimal } from '../world/village';

const material=new THREE.MeshLambertMaterial({vertexColors:true});
function prop(draw:(b:GeoBatch)=>void){
  const b=new GeoBatch();
  draw(b);
  return b.build(material)!;
}

function wateringCan(){
  const can=prop(b=>{
    const green=0x428779;
    b.cylinder(.136,.117,.22,14,0,-.21,0,green);
    b.cylinder(.14,.14,.018,14,0,-.10,0,0x98b297);
    b.cylinder(.113,.113,.01,14,0,-.09,0,0x1e4942);
    b.cylinder(.021,.043,.33,9,0,-.179,.233,green,.98);
    b.cylinder(.068,.023,.078,10,0,-.068,.392,0xc0ad75,.98);
    b.add(new THREE.TorusGeometry(.102,.014,5,16),green,b.matrix(0,-.096,0,0,Math.PI/2,0));
  });
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(.012,4,4),
    new THREE.MeshBasicMaterial({color:0xbce0eb}),12);
  return {can,drops};
}

function child(first:boolean){
  const rig=createPerson('player');
  const appearance=readAppearance({
    beard:false,face:'round',nose:'small',hair:first?2:0,cut:first?'curly':'braid',
    freckles:first,skin:first?1:3,topColor:first?2:5,bottomColor:first?1:3,shoeColor:0
  });
  applyPortrait(rig.group,{appearance,outfit:'linen'});
  rig.group.scale.setScalar(first ? .62 : .66);
  rig.head?.scale.multiplyScalar(1.26);
  rig.group.name='Gioco in cortile';
  return rig;
}

function sit(r:PersonRig,side:number,speaking:boolean,t:number){
  r.group.position.set(side*.435,.518-.778*.92,0);
  r.group.scale.setScalar(.92);
  r.leftLeg.rotation.x=r.rightLeg.rotation.x=-1.24;
  r.leftArm.rotation.x=-.42;
  r.rightArm.rotation.x=-.4-(speaking ? .26*(1+Math.sin(4*t)):0);
  setJoints(r,[1.25,1.25],[-.65,speaking?-1.17:-.67]);
  if(r.head)r.head.rotation.set(.08+.06*Math.sin(3*t),-side*.72+.11*Math.sin(t),0);
  facialMotion(r,t,+speaking);
}

// One cast is shared by all courtyards. Their 155 m separation exceeds twice the view radius.
type Eye={x:number;z:number;y?:number};

function makeCast(){
  const root=new THREE.Group(),bench=new THREE.Group(),garden=new THREE.Group();
  root.name='Vita in cortile';
  const elder=createPerson('citizen4'), visitor=createPerson('citizen3');
  const kids=[child(true),child(false)];
  const cat=villageAnimal('tabby');
  if(cat){cat.scale.setScalar(.78);root.add(cat);}
  const ball=prop(b=>{
    b.sphere(.117,0,0,0,0xffdb94,2);
    for(const s of [-1,1]){
      b.sphere(.04,s*.087,0,0,0x9d3026,1);
      b.sphere(.04,0,s*.087,0,0x9d3026,1);
      b.sphere(.04,0,0,s*.087,0x9d3026,1);
    }
  });
  ball.name='Pallone';
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,16),new THREE.MeshBasicMaterial({
    transparent:true,opacity:.22,color:0x372315,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;
  for(const rig of kids){
    const contact=shadow.clone();
    contact.scale.set(.36,.25,1);
    contact.position.y=.018;
    rig.group.add(contact);
  }
  root.add(shadow);
  const {can,drops}=wateringCan();
  const tip=new THREE.Vector3(),matrix=new THREE.Matrix4();
  garden.add(can,drops);
  garden.rotation.y=Math.PI;
  bench.add(elder.group);
  root.add(bench,garden,ball,...kids.map(r=>r.group));
  let greeting=-Infinity, nearby=false;
  return {root,pose(site:Courtyard,act:ReturnType<typeof courtyardActivity>,eye:Eye,time:number,detailed:boolean,reduced:boolean,reaction?:{action:YardAction;at:number;player?:Eye}){
    const side=site.side;
    const t=reduced ? 0 : time+site.index*2.7;
    const u=Math.sin(site.angle),v=Math.cos(site.angle);
    const x=(eye.x-site.x)*v-(eye.z-site.z)*u;
    const z=(eye.x-site.x)*u+(eye.z-site.z)*v;
    const distance=Math.hypot(x+2.575*side,z-.49,eye.y??0);
    if(z<.8 || distance>5.5)nearby=false;
    if(!nearby && act.sitting && z>1 && distance<4){
      nearby=true;
      if(time-greeting>12)greeting=time;
    }
    const age=time-greeting;
    let wave=nearby && !reduced && age>=0 && age<2 ? Math.sin(Math.PI*age/2) : 0;
    const talk=act.talking && detailed;
    bench.position.set(-2.14*side,0,.49);
    bench.visible=act.sitting;
    sit(elder,-side,talk && t%6<3,t);
    if(elder.head && !talk)elder.head.rotation.y=side*(.28+.28*Math.sin(t*.84));
    if(elder.head && wave){
      const look=Math.atan2(x+2.575*side,z-.49);
      elder.head.rotation.y=THREE.MathUtils.lerp(elder.head.rotation.y,look,wave);
    }
    const hello=reaction?.action==='neighbors' ? Math.sin(Math.PI*Math.min(1,(time-reaction.at)/2)) : 0;
    wave=Math.max(wave,hello);
    elder.rightArm.rotation.x-=wave*1.12;
    elder.rightArm.rotation.z=wave*(.42+.18*Math.sin(t*11));
    if(elder.rightForearm)elder.rightForearm.rotation.x-=wave*.79;
    if(cat){
      cat.visible=act.cat;
      cat.position.set(1.55*side,.72,.44);
      cat.rotation.y=-.48*side+.31*Math.sin(t*.76);
      if(!reduced && z>.76){
        const dx=x-cat.position.x,dz=z-cat.position.z;
        const attention=1-THREE.MathUtils.smoothstep(Math.hypot(dx,dz,eye.y??0),1.6,4.2);
        cat.rotation.y=THREE.MathUtils.lerp(cat.rotation.y,Math.atan2(dx,dz),attention);
      }
      if(reaction?.action==='cat' && time-reaction.at<2)
        cat.rotation.y+=.35*Math.sin((time-reaction.at)*8);
      cat.scale.y=.78+.013*Math.sin(t*3);
    }
    const play=act.playing && detailed;
    shadow.visible=ball.visible=play;
    kids.forEach(k=>k.group.visible=play);
    if(play){
      const pass=ballPass(reaction?.action==='ball' ? time-reaction.at+0.001 : reduced?1.39:t);
      ball.position.set(pass.x,.164+pass.height,3.54);
      if(reaction?.action==='ball' && reaction.player){
        const dt=Math.max(0,Math.min(1,(time-reaction.at)/2));
        const u=Math.sin(dt*Math.PI);
        const dx=reaction.player.x-site.x,dz=reaction.player.z-site.z;
        const px=dx*Math.cos(site.angle)-dz*Math.sin(site.angle);
        const pz=dx*Math.sin(site.angle)+dz*Math.cos(site.angle);
        ball.position.set(pass.x*(1-u)+px*u,.164+.24*Math.abs(Math.sin(dt*Math.PI*4)),3.54*(1-u)+pz*u);
      }
      shadow.position.set(ball.position.x,.05,ball.position.z);
      shadow.scale.setScalar(.115+pass.height*.13);
      ball.rotation.z=-pass.x/.117;
      kids.forEach((rig,i)=>{
        const dir=i===0?1:-1;
        const kick=dir===pass.dir ? Math.max(0,1-pass.t*6) : Math.max(0,1-(1-pass.t)*7);
        rig.group.position.set(-dir*2.14,.039,3.54+dir*.07);
        rig.group.rotation.y=dir*Math.PI/2;
        rig.rightLeg.rotation.x=-kick*.77;
        rig.leftArm.rotation.z=-.23-.26*kick;
        rig.rightArm.rotation.z=.23+.17*kick;
        if(rig.head)rig.head.rotation.x=.14+.46*Math.max(0,-dir*pass.x/1.75);
        facialMotion(rig,t+i,0);
      });
    }
    const watering=act.watering || reaction?.action==='plants';
    garden.visible=watering;
    visitor.group.visible=talk && !watering || watering;
    if(talk && !watering){
      if(visitor.group.parent!==bench)bench.add(visitor.group);
      sit(visitor,side,t%6>=3,t);
    }else if(watering){
      if(visitor.group.parent!==garden)garden.add(visitor.group);
      garden.position.set(2.4*side,.038,1.97);
      visitor.group.position.set(0,0,0);
      visitor.group.scale.setScalar(.92);
      visitor.leftLeg.rotation.x=visitor.rightLeg.rotation.x=0;
      visitor.leftArm.rotation.x=-.12;
      setJoints(visitor,[0,0],[-.18,0]);
      if(visitor.head)visitor.head.rotation.set(.42,0,0);
      const pour=.5+.5*Math.sin(1.75*t);
      can.position.set(.235,.95+.11*pour,.36);
      can.rotation.x=.16+.64*pour;
      const arm=visitor.rightArm, forearm=visitor.rightForearm;
      if(forearm){
        const [upper,lower]=solveLimb(arm,forearm,tip.copy(can.position).divideScalar(.92),tipPole,.30);
        arm.quaternion.copy(upper);forearm.quaternion.copy(lower);
      }
      drops.visible=pour>.38 && !reduced;
      if(drops.visible){
        tip.set(0,-.04,.43).applyQuaternion(can.quaternion).add(can.position);
        for(let i=0;i<drops.count;i++){
          const f=(t*2.3+i/12)%1;
          matrix.makeTranslation(tip.x+.038*Math.sin(i*7)*f,tip.y-(tip.y-.38)*f*f,tip.z+.24*f);
          drops.setMatrixAt(i,matrix);
        }
        drops.instanceMatrix.needsUpdate=true;
      }
    }
  }};
}
const tipPole=new THREE.Vector3(.5,-1,-.38);

export class CourtyardLife {
  private loaded=new Map<THREE.Group,Courtyard[]>();
  private cast?:ReturnType<typeof makeCast>;
  private reaction?:{id:string;action:YardAction;at:number;player?:Eye};
  react(id:string,action:YardAction,at:number,player?:Eye){this.reaction={id,action,at,player:player ? {...player} : undefined};}

  mount(parent:THREE.Group,sites:Courtyard[]){
    if(!sites.length)return;
    this.loaded.set(parent,sites);
    parent.addEventListener('removed',()=>{
      this.loaded.delete(parent);
      if(this.cast?.root.parent===parent)this.cast.root.removeFromParent();
    });
  }

  update(eye:Eye,c:YardClock,time:number,detailed:boolean,reduced:boolean){
    const range=detailed?35:18;
    for(const [parent,sites] of this.loaded)for(const site of sites){
      if(Math.hypot(site.x-eye.x,site.z-eye.z,eye.y??0)>range)continue;
      const activity=courtyardActivity(site,c);
      if(!activity.cat && !activity.sitting && !activity.watering && !activity.playing){this.cast?.root.removeFromParent();return;}
      const cast=this.cast??=makeCast();
      if(cast.root.parent!==parent)parent.add(cast.root);
      cast.root.position.set(site.x,0,site.z);
      cast.root.rotation.y=site.angle;
      const reaction=this.reaction?.id===site.id && time-this.reaction.at<2 ? this.reaction : undefined;
      cast.pose(site,activity,eye,time,detailed,reduced,reaction);
      return;
    }
    this.cast?.root.removeFromParent();
  }
}
