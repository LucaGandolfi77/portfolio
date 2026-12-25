import * as THREE from 'three';
import type { AlternateEpoch } from '../game/epochs';

/** Recurring set pieces for the walkable eras (a Roman procession, bells and doves, a
 * steam train, scooters, cars, delivery drones). Every frame is a pure function of the
 * scene clock, so the same moment always looks the same and the timing is testable. */
export type EraEventKind = 'horn'|'bell'|'whistle'|'hum';
export type EraEventVariant = 'buccina'|'scooter'|'car'|'train'|'bell'|'drone';
export type EraEventListener = (kind:EraEventKind, variant:EraEventVariant, distance:number, announce:boolean)=>void;

export interface EraCall { at:number; kind:EraEventKind; variant:EraEventVariant; announce:boolean }
export interface EraEventPlan {
  /** Seconds from one start to the next. */
  cycle:number;
  /** Seconds a moving actor takes to cross the scene. */
  dur:number;
  calls:EraCall[];
  /** Toast shown on the first call of each cycle. */
  title:{it:string;en:string};
}

const FIRST_AT=7;

/** Eras that have an event. Bronze, Iron and San Donnino stay quiet on purpose. */
export function eraEventPlan(epoch:AlternateEpoch, radius:number): EraEventPlan|null {
  switch(epoch){
    case 'roman': {
      const dur=travel(radius,3);
      return {cycle:dur+14,dur,title:{it:'Una processione militare attraversa la Via Emilia.',en:'A military procession crosses the Via Emilia.'},
        calls:[{at:dur*.34,kind:'horn',variant:'buccina',announce:true},{at:dur*.62,kind:'horn',variant:'buccina',announce:false}]};
    }
    case 'medieval':
      return {cycle:46,dur:46,title:{it:'Le campane del Duomo suonano a festa.',en:'The cathedral bells ring out.'},
        calls:[0,2.6,5.2,7.8].map((at,i)=>({at,kind:'bell' as const,variant:'bell' as const,announce:i===0}))};
    case 'ottocento': {
      const dur=travel(radius,21);
      return {cycle:dur+22,dur,title:{it:'Il treno a vapore passa lungo la ferrovia.',en:'The steam train passes along the railway.'},
        calls:[{at:dur*.22,kind:'whistle',variant:'train',announce:true},{at:dur*.5,kind:'whistle',variant:'train',announce:false}]};
    }
    case 'fifties': {
      const dur=travel(radius,11);
      return {cycle:dur+16,dur,title:{it:'Una banda di Vespe sfreccia per la via.',en:'A pack of scooters whizzes down the street.'},
        calls:[{at:dur*.3,kind:'horn',variant:'scooter',announce:true},{at:dur*.36,kind:'horn',variant:'scooter',announce:false},{at:dur*.55,kind:'horn',variant:'scooter',announce:false}]};
    }
    case 'seventies': case 'nineties': {
      const dur=travel(radius,10);
      return {cycle:dur+14,dur,title:{it:'Le auto passano suonando il clacson.',en:'Cars pass by, honking.'},
        calls:[{at:dur*.32,kind:'horn',variant:'car',announce:true},{at:dur*.58,kind:'horn',variant:'car',announce:false}]};
    }
    case 'future': {
      const dur=travel(radius,9);
      return {cycle:dur+12,dur,title:{it:'Uno sciame di droni consegna i pacchi in città.',en:'A swarm of drones delivers parcels across town.'},
        calls:[{at:dur*.3,kind:'hum',variant:'drone',announce:true}]};
    }
    default: return null;
  }
}
/** Seconds an actor needs to cross the whole scene at `speed` m/s. */
function travel(radius:number, speed:number){return Math.round(radius*2.5/speed);}

export class EraEvents {
  readonly group=new THREE.Group();
  onEvent:EraEventListener|null=null;
  private owned:{dispose():void}[]=[];
  private t0:number|null=null;
  private last=0;
  private actors:((local:number,t:number,reduced:boolean)=>void)[]=[];
  readonly plan:EraEventPlan;
  /** Where the sound comes from, scene-relative, at a given time inside the cycle. */
  private anchor:(local:number)=>{x:number;z:number}=()=>({x:0,z:0});
  private reach:number;

  constructor(private epoch:AlternateEpoch, private radius:number, private origin:{x:number;z:number}) {
    const plan=eraEventPlan(epoch,radius);
    if(!plan)throw new Error(`No events for ${epoch}`);
    this.plan=plan;
    this.reach=radius*1.25;
    this.group.position.set(origin.x,0,origin.z);
    this.build();
  }

  private own<T extends {dispose():void}>(o:T){this.owned.push(o);return o;}
  private mat(color:number,extra:Partial<THREE.MeshStandardMaterialParameters>={}){
    return this.own(new THREE.MeshStandardMaterial({color,flatShading:true,...extra}));
  }
  private part(parent:THREE.Object3D,geo:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number){
    const mesh=new THREE.Mesh(this.own(geo),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  private person(parent:THREE.Object3D,tunic:number,hat:number|null,x:number,z:number){
    const g=new THREE.Group(),m=this.mat(tunic);
    this.part(g,new THREE.CylinderGeometry(.2,.26,.9,8),m,0,.95,0);
    this.part(g,new THREE.SphereGeometry(.16,8,6),this.mat(0xc38d66),0,1.55,0);
    this.part(g,new THREE.CylinderGeometry(.08,.07,.5,6),this.mat(0x5a4636),-.1,.25,0);
    this.part(g,new THREE.CylinderGeometry(.08,.07,.5,6),this.mat(0x5a4636),.1,.25,0);
    if(hat!==null)this.part(g,new THREE.SphereGeometry(.18,8,5,0,Math.PI*2,0,Math.PI/2),this.mat(hat),0,1.6,0);
    g.position.set(x,0,z);parent.add(g);return g;
  }
  private wheel(parent:THREE.Object3D,r:number,x:number,y:number,z:number,m:THREE.Material){
    const w=this.part(parent,new THREE.CylinderGeometry(r,r,r*.5,10).rotateX(Math.PI/2),m,x,y,z);return w;
  }

  /** Lane position of a convoy: enters at -reach and leaves at +reach (or the reverse). */
  private lane(local:number,dur:number,dir:1|-1,lag=0){
    const u=(local-lag)/dur;
    return {x:dir*(-this.reach+2*this.reach*u),visible:u>0&&u<1};
  }

  private build(){
    const {radius,epoch}=this,plan=this.plan;
    const dur=plan.dur,reach=this.reach;
    if(epoch==='roman'){
      const head=new THREE.Group(),items:THREE.Object3D[]=[];
      const lane=-1.6;
      // Standard-bearer, two ranks of legionaries and an ox cart.
      const bearer=this.person(head,0xa23a2c,0x9c9c98,0,lane);items.push(bearer);
      this.part(bearer,new THREE.CylinderGeometry(.04,.04,2.6,6),this.mat(0x6b4a2a),.3,1.4,0);
      this.part(bearer,new THREE.BoxGeometry(.7,.45,.08),this.mat(0xe0b53a,{metalness:.3}),.3,2.5,0);
      for(let i=1;i<=6;i++){
        const s=this.person(head,0xb23a30,0x9c9c98,-i*1.5,lane+(i%2?-.5:.5));items.push(s);
        this.part(s,new THREE.BoxGeometry(.1,.7,.5),this.mat(0xa5281f),.28,1.05,0);
        this.part(s,new THREE.CylinderGeometry(.025,.025,2,5),this.mat(0x6b4a2a),-.24,1.1,0);
      }
      const cart=new THREE.Group();
      this.part(cart,new THREE.BoxGeometry(3,.5,1.5),this.mat(0x7a5632),0,.9,0);
      this.part(cart,new THREE.BoxGeometry(2.6,.7,1.2),this.mat(0xb59a63),0,1.4,0);
      for(const wx of [-1,1])for(const wz of [-.85,.85])this.wheel(cart,.5,wx,.5,wz,this.mat(0x4a3724));
      cart.position.set(-12.5,0,lane);head.add(cart);
      this.group.add(head);
      this.actors.push(local=>{
        const p=this.lane(local,dur,1);head.visible=p.visible;head.position.x=p.x;
        items.forEach((o,i)=>{o.position.y=Math.abs(Math.sin(local*3.2+i*.9))*.08;});
      });
      this.anchor=local=>({x:this.lane(local,dur,1).x,z:-1.6});
    } else if(epoch==='ottocento'){
      const z=radius*.95;
      const bed=this.mat(0x7c7468),rail=this.mat(0x3c3f42),wood=this.mat(0x5d4630);
      this.part(this.group,new THREE.BoxGeometry(reach*2.6,.5,5.2),bed,0,.05,z);
      for(const rz of [-.72,.72])this.part(this.group,new THREE.BoxGeometry(reach*2.6,.12,.12),rail,0,.36,z+rz);
      const n=Math.floor(reach*2.6/.9),sl=this.own(new THREE.InstancedMesh(this.own(new THREE.BoxGeometry(.3,.1,2.2)),wood,n));
      const m4=new THREE.Matrix4();
      for(let i=0;i<n;i++){m4.makeTranslation(-reach*1.3+i*.9,.32,z);sl.setMatrixAt(i,m4);}
      this.group.add(sl);
      const train=new THREE.Group();
      const black=this.mat(0x24262a),red=this.mat(0x8a2a22),green=this.mat(0x2f5a45),cream=this.mat(0xcab48a);
      // Locomotive faces +x.
      this.part(train,new THREE.CylinderGeometry(.85,.85,4.6,12).rotateZ(Math.PI/2),black,1.2,1.7,0);
      this.part(train,new THREE.CylinderGeometry(.28,.36,1.1,8),black,2.6,2.9,0);
      this.part(train,new THREE.BoxGeometry(1.8,2.1,1.9),red,-1.7,2,0);
      this.part(train,new THREE.BoxGeometry(2,.3,2.1),black,-1.7,3.2,0);
      this.part(train,new THREE.BoxGeometry(5.8,.4,1.8),black,.9,.85,0);
      for(const wx of [-1.4,.3,1.5])for(const wz of [-.95,.95])this.wheel(train,.6,wx,.6,wz,black);
      const cars:number[]=[];
      for(let i=0;i<4;i++){
        const x=-6.2-i*6.6,c=new THREE.Group();
        this.part(c,new THREE.BoxGeometry(6,2.1,2.1),i%2?green:red,0,1.9,0);
        this.part(c,new THREE.BoxGeometry(6.1,.4,2.2),cream,0,3,0);
        for(let k=-2;k<=2;k++)this.part(c,new THREE.BoxGeometry(.7,.6,2.15),cream,k*1.1,2.2,0);
        for(const wx of [-2,2])for(const wz of [-.95,.95])this.wheel(c,.45,wx,.5,wz,black);
        c.position.x=x;train.add(c);cars.push(x);
      }
      this.group.add(train);
      // Smoke puffs that stay behind in the air.
      const puffs:THREE.Mesh[]=[],puffMat=this.own(new THREE.MeshBasicMaterial({color:0xe5e2dc,transparent:true,depthWrite:false}));
      const sph=this.own(new THREE.SphereGeometry(1,8,6));
      for(let i=0;i<9;i++){const p=new THREE.Mesh(sph,i===0?puffMat:puffMat.clone());this.own(p.material as THREE.Material);p.visible=false;this.group.add(p);puffs.push(p);}
      this.actors.push((local,t,reduced)=>{
        const p=this.lane(local,dur,-1);train.visible=p.visible;train.rotation.y=Math.PI;
        train.position.set(p.x,0,z);
        puffs.forEach((pf,i)=>{
          const age=((local*.9+i*.55)%4.9);
          const born=this.lane(local-age,dur,-1);
          const ok=p.visible&&born.visible&&!reduced||p.visible&&born.visible&&i%3===0;
          pf.visible=!!ok;
          // The chimney is 2.6 m ahead of the centre; the train drives toward -x.
          pf.position.set(born.x-2.6,3.4+age*1.5,z+Math.sin(i*2.1)*.5);
          pf.scale.setScalar(.8+age*.8);
          (pf.material as THREE.MeshBasicMaterial).opacity=Math.max(0,.75*(1-age/4.9));
        });
        void t;
      });
      this.anchor=local=>({x:this.lane(local,dur,-1).x,z});
    } else if(epoch==='fifties'||epoch==='seventies'||epoch==='nineties'){
      const bike=epoch==='fifties';
      const colors=bike?[0x4f8f86,0xc9503f,0xe6c35a]:epoch==='seventies'?[0xd8a02f,0x3f6fa0]:[0x8a2f3f,0x2c5f4a];
      const dir:1|-1=bike?1:-1,lane=bike?1.5:-1.9;
      const body=new THREE.Group(),black=this.mat(0x1e1f21);
      const set:THREE.Group[]=[];
      colors.forEach((c,i)=>{
        const v=new THREE.Group(),m=this.mat(c);
        if(bike){
          this.part(v,new THREE.BoxGeometry(1.3,.55,.5),m,0,.75,0);
          this.part(v,new THREE.BoxGeometry(.5,.9,.45),m,.62,.95,0).rotation.z=-.3;
          this.part(v,new THREE.BoxGeometry(.5,.18,.7),black,.5,1.45,0);
          this.part(v,new THREE.BoxGeometry(.7,.14,.36),this.mat(0x3a2f27),-.1,1.08,0);
          this.wheel(v,.3,.65,.3,0,black);this.wheel(v,.3,-.65,.3,0,black);
          this.person(v,[0x35527a,0xa9473a,0x5a7a45][i%3],i===0?0xeadfc7:null,-.1,0).position.y=.55;
        } else {
          this.part(v,new THREE.BoxGeometry(3.7,.8,1.7),m,0,.7,0);
          this.part(v,new THREE.BoxGeometry(2,.7,1.55),this.mat(0x9fc2cf,{metalness:.2}),-.2,1.4,0);
          this.part(v,new THREE.BoxGeometry(1.96,.1,1.6),m,-.2,1.78,0);
          for(const wx of [-1.2,1.2])for(const wz of [-.85,.85])this.wheel(v,.34,wx,.34,wz,black);
        }
        v.position.x=-i*(bike?7:9);set.push(v);body.add(v);
      });
      this.group.add(body);
      this.actors.push(local=>{
        const p=this.lane(local,dur,dir);body.visible=p.visible;body.position.set(p.x,0,lane);
        body.rotation.y=dir===1?0:Math.PI;
        set.forEach((v,i)=>{v.rotation.z=bike?Math.sin(local*8+i)*.025:0;});
      });
      this.anchor=local=>({x:this.lane(local,dur,dir).x,z:lane});
    } else if(epoch==='future'){
      const drones:THREE.Group[]=[],glow=this.own(new THREE.MeshBasicMaterial({color:0x7ff3ff}));
      const body=this.mat(0xdfe8ea),dark=this.mat(0x2d3a40),box=this.mat(0xd9a441);
      for(let i=0;i<5;i++){
        const d=new THREE.Group();
        this.part(d,new THREE.BoxGeometry(1.1,.3,1.1),body,0,0,0);
        for(const [x,z] of [[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]])this.part(d,new THREE.CylinderGeometry(.42,.42,.04,10),dark,x,.2,z);
        this.part(d,new THREE.SphereGeometry(.12,6,4),glow,0,-.2,0);
        if(i%2===0)this.part(d,new THREE.BoxGeometry(.7,.5,.7),box,0,-.55,0);
        this.group.add(d);drones.push(d);
      }
      this.actors.push((local,t,reduced)=>{
        drones.forEach((d,i)=>{
          const lag=Math.abs(i-2)*.9+(i>2?.3:0),p=this.lane(local,dur,1,lag);
          d.visible=p.visible;
          d.position.set(p.x,13+Math.abs(i-2)*-.7+(reduced?0:Math.sin(t*1.7+i)*.4),(i-2)*3.4+Math.sin(local*.3+i)*1.4);
          d.rotation.y=reduced?0:Math.sin(t*.9+i)*.12;
        });
      });
      this.anchor=local=>({x:this.lane(local,dur,1).x,z:0});
    } else if(epoch==='medieval'){
      // Doves leave the bell tower and circle it while the bells ring.
      const tz=-radius*.38,doves:THREE.Mesh[]=[];
      const m=this.mat(0xf1eee6),geo=this.own(new THREE.BoxGeometry(.5,.07,.2)),wing=this.own(new THREE.BoxGeometry(.2,.04,.7));
      for(let i=0;i<10;i++){
        const d=new THREE.Mesh(geo,m);d.visible=false;d.scale.setScalar(2);
        const w=new THREE.Mesh(wing,m);d.add(w);this.group.add(d);doves.push(d);
      }
      this.actors.push((local,t,reduced)=>{
        const on=local<13;
        doves.forEach((d,i)=>{
          d.visible=on;
          if(!on)return;
          const u=Math.min(1,local/4),a=t*(.55+i*.02)+i*.63,r=(6+i%4*2.2)*u;
          d.position.set(Math.cos(a)*r,10+u*(8+i%3*2)+(reduced?0:Math.sin(t*3+i)*.4),tz+Math.sin(a)*r);
          d.rotation.y=-a;
          const w=d.children[0];w.rotation.z=reduced?0:Math.sin(t*14+i*1.3)*.5;
        });
      });
      this.anchor=()=>({x:0,z:tz});
    }
  }

  /** `time` is any increasing clock in seconds; the first set piece arrives a few seconds after the scene starts. */
  update(time:number, listener:{x:number;z:number}, reduced=false):void {
    if(this.t0===null){this.t0=time;this.last=this.plan.cycle-FIRST_AT;}
    const t=time-this.t0+this.plan.cycle-FIRST_AT;
    const cycle=Math.floor(t/this.plan.cycle),local=t-cycle*this.plan.cycle;
    if(this.onEvent&&t>this.last){
      for(let c=Math.floor(this.last/this.plan.cycle);c<=cycle;c++){
        const base=c*this.plan.cycle;
        for(const call of this.plan.calls){
          const when=base+call.at;
          if(when>this.last&&when<=t){
            const a=this.anchor(call.at);
            this.onEvent(call.kind,call.variant,Math.hypot(this.origin.x+a.x-listener.x,this.origin.z+a.z-listener.z),call.announce);
          }
        }
      }
    }
    this.last=t;
    for(const a of this.actors)a(local,t,reduced);
  }
  dispose():void{
    for(const o of this.owned)o.dispose();
    this.owned.length=0;this.group.removeFromParent();
  }
}

