import * as THREE from 'three';

/** A bombing run over the 1944 scene. Everything is a pure function of time, so
 * the same cycle always drops the same bombs and the safety rules are testable. */
export const RAID_CYCLE = 52;
export const RAID_SIREN_AT = .5;
const PLANE_START = 5, PLANE_X0 = -270, PLANE_VX = 36, PLANE_HEIGHT = 58, FALL = 3.4, SMOKE = 11;
export const RAID_PLANES = 3, RAID_BOMBS_PER_PLANE = 3;

export interface RaidSafety {
  /** Points the player may stand on (relative to the scene origin) and the radius kept clear around each. */
  keepClear: {x:number;z:number;r:number}[];
  /** The protected cathedral: nothing falls on this rectangle plus margin. */
  duomo: {x:number;z:number;hw:number;hd:number;margin:number};
  radius: number;
}
export interface RaidBomb {
  plane: number; slot: number;
  /** Seconds after the cycle start. */
  dropT: number; impactT: number;
  /** Release and impact points, relative to the scene origin. */
  x0: number; z: number; ix: number; iz: number;
}
const seed = (n:number) => {const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const laneOf = (cycle:number,plane:number,radius:number)=>(seed(cycle*13+plane*5+1)-.5)*2*radius*.82;

export function planeX(plane:number, t:number): number {
  return PLANE_X0 + PLANE_VX * (t - PLANE_START - plane * .9);
}
export function raidBombs(cycle:number, safety:RaidSafety): RaidBomb[] {
  const bombs:RaidBomb[]=[];
  const {duomo,keepClear,radius}=safety;
  let slot=0;
  for(let p=0;p<RAID_PLANES;p++){
    const lane=laneOf(cycle,p,radius);
    for(let j=0;j<RAID_BOMBS_PER_PLANE;j++){
      const ix=-radius*.7+(j+seed(cycle*17+p*7+j))*radius*.5;
      const iz=lane+(seed(cycle*29+p*11+j*3)-.5)*14;
      const mySlot=slot++;
      if(Math.hypot(ix,iz)>radius*1.02)continue;
      if(keepClear.some(q=>Math.hypot(ix-q.x,iz-q.z)<q.r))continue;
      if(Math.abs(ix-duomo.x)<duomo.hw+duomo.margin && Math.abs(iz-duomo.z)<duomo.hd+duomo.margin)continue;
      const x0=ix-PLANE_VX*FALL;
      const dropT=PLANE_START+p*.9+(x0-PLANE_X0)/PLANE_VX;
      bombs.push({plane:p,slot:mySlot,dropT,impactT:dropT+FALL,x0,z:iz,ix,iz});
    }
  }
  return bombs;
}

export type RaidEvent = 'siren'|'drop'|'blast'|'fighter';
/** Allied escort fighters sweep across twice per raid: first with the bombers, then back against them. */
export const RAID_FIGHTERS = 2;
const FIGHTER_SPEED = 80, FIGHTER_HEIGHT = 36;
const FIGHTER_PASS_START = [4, 30] as const;
/** Fighter x (scene-relative) for a pass at a time inside the cycle. */
export function fighterX(pass:0|1, i:number, t:number): number {
  const u=FIGHTER_SPEED*(t-FIGHTER_PASS_START[pass]-i*.9);
  return pass===0 ? -300+u : 300-u;
}
const FIGHTER_CALLS = [FIGHTER_PASS_START[0]+2, FIGHTER_PASS_START[1]+2];
const SLOTS = RAID_PLANES * RAID_BOMBS_PER_PLANE;

/** Planes, falling bombs and explosions drawn with pooled meshes. */
export class AirRaid {
  readonly group = new THREE.Group();
  onEvent: ((kind:RaidEvent,distance:number)=>void)|null = null;
  private planes:THREE.Group[]=[];
  private fighters:THREE.Group[]=[];
  private rubbleSets:{crater:THREE.Mesh;chunks:THREE.Mesh[]}[]=[];
  private bombMeshes:THREE.Mesh[]=[];
  private slots:{fire:THREE.Mesh;ring:THREE.Mesh;smoke:THREE.Mesh[];debris:THREE.Mesh[]}[]=[];
  private light=new THREE.PointLight(0xffa24d,0,70,1.6);
  private owned:{dispose():void}[]=[];
  /** True from the siren until the last blast has faded: people should be running for cover. */
  alerting=false;
  private t0:number|null=null;
  private last=0;
  private cache=new Map<number,RaidBomb[]>();

  constructor(private origin:{x:number;z:number}, private safety:RaidSafety) {
    const own=<T extends {dispose():void}>(o:T)=>{this.owned.push(o);return o;};
    const hull=own(new THREE.MeshStandardMaterial({color:0x7d8378,flatShading:true}));
    const dark=own(new THREE.MeshStandardMaterial({color:0x474c46,flatShading:true}));
    const fuselage=own(new THREE.BoxGeometry(17,1.8,1.8)), nose=own(new THREE.ConeGeometry(.9,2.4,8).rotateZ(-Math.PI/2));
    const wing=own(new THREE.BoxGeometry(3.6,.36,27)), tail=own(new THREE.BoxGeometry(2.4,.3,8));
    const fin=own(new THREE.BoxGeometry(2.4,3.6,.3)), engine=own(new THREE.CylinderGeometry(.48,.48,2.4,8).rotateZ(Math.PI/2));
    for(let i=0;i<RAID_PLANES;i++){
      const g=new THREE.Group();
      const add=(geo:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{
        const mesh=new THREE.Mesh(geo,m);mesh.position.set(x,y,z);g.add(mesh);};
      add(fuselage,hull,0,0,0);add(nose,hull,9.4,0,0);add(wing,hull,.8,-.1,0);
      add(tail,hull,-7.5,.3,0);add(fin,hull,-7.8,1.8,0);
      for(const z of [-9,-4,4,9])add(engine,dark,2.2,-.25,z);
      g.scale.setScalar(1.15);g.visible=false;this.group.add(g);this.planes.push(g);
    }
    const bombGeo=own(new THREE.CylinderGeometry(.34,.34,1.7,8).rotateZ(Math.PI/2));
    const finGeo=own(new THREE.BoxGeometry(.5,.8,.1));
    const bombMat=own(new THREE.MeshStandardMaterial({color:0x25282a,flatShading:true}));
    for(let i=0;i<SLOTS;i++){
      const m=new THREE.Mesh(bombGeo,bombMat);
      const f=new THREE.Mesh(finGeo,bombMat);f.position.x=-.95;m.add(f);
      m.scale.setScalar(1.6);m.visible=false;this.group.add(m);this.bombMeshes.push(m);
    }
    const sphere=own(new THREE.SphereGeometry(1,10,8)), ringGeo=own(new THREE.RingGeometry(.7,1,32).rotateX(-Math.PI/2));
    const chunk=own(new THREE.BoxGeometry(.5,.35,.4)), chunkMat=own(new THREE.MeshStandardMaterial({color:0x6c6154,flatShading:true}));
    for(let i=0;i<SLOTS;i++){
      const fire=new THREE.Mesh(sphere,own(new THREE.MeshBasicMaterial({color:0xff8a2a,transparent:true,depthWrite:false})));
      const ring=new THREE.Mesh(ringGeo,own(new THREE.MeshBasicMaterial({color:0xffe3b0,transparent:true,depthWrite:false,side:THREE.DoubleSide})));
      const smoke=[0,1,2,3,4].map(()=>new THREE.Mesh(sphere,own(new THREE.MeshBasicMaterial({color:0x55524d,transparent:true,depthWrite:false}))));
      const debris=[0,1,2,3,4,5].map(()=>new THREE.Mesh(chunk,chunkMat));
      for(const m of [fire,ring,...smoke,...debris]){m.visible=false;this.group.add(m);}
      this.slots.push({fire,ring,smoke,debris});
    }
    const skin=own(new THREE.MeshStandardMaterial({color:0x9aa09c,flatShading:true})), band=own(new THREE.MeshStandardMaterial({color:0xe6e3d8,flatShading:true}));
    const fus=own(new THREE.CylinderGeometry(.55,.32,8.4,8).rotateZ(-Math.PI/2)), nose2=own(new THREE.ConeGeometry(.55,1.6,8).rotateZ(-Math.PI/2));
    const wing2=own(new THREE.BoxGeometry(1.7,.16,10.6)), tail2=own(new THREE.BoxGeometry(1.2,.12,3.6)), fin2=own(new THREE.BoxGeometry(1.4,1.6,.12));
    const canopy=own(new THREE.SphereGeometry(.55,8,6)), stripe=own(new THREE.BoxGeometry(.5,.62,.62)), prop=own(new THREE.BoxGeometry(.05,.1,3));
    for(let i=0;i<RAID_FIGHTERS;i++){
      const g=new THREE.Group();
      const add=(geo:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{const mesh=new THREE.Mesh(geo,m);mesh.position.set(x,y,z);g.add(mesh);return mesh;};
      add(fus,skin,0,0,0);add(nose2,skin,5,0,0);add(wing2,skin,.4,-.15,0);add(tail2,skin,-3.8,.1,0);add(fin2,skin,-3.9,.8,0);
      add(canopy,skin,.6,.55,0).scale.set(1.6,.8,.8);add(stripe,band,-2.4,0,0);add(prop,band,5.9,0,0);
      g.scale.setScalar(1.25);g.visible=false;this.group.add(g);this.fighters.push(g);
    }
    const craterGeo=own(new THREE.CircleGeometry(1,18).rotateX(-Math.PI/2)), slab=own(new THREE.BoxGeometry(1,.7,1));
    const craterMat=own(new THREE.MeshBasicMaterial({color:0x2a2622,transparent:true,opacity:.88,depthWrite:false}));
    const rubA=own(new THREE.MeshStandardMaterial({color:0x6f665a,flatShading:true})), rubB=own(new THREE.MeshStandardMaterial({color:0x938873,flatShading:true}));
    for(let i=0;i<SLOTS;i++){
      const crater=new THREE.Mesh(craterGeo,craterMat);
      const chunks=[0,1,2,3,4,5,6].map(n=>new THREE.Mesh(slab,n%2?rubA:rubB));
      for(const m of [crater,...chunks]){m.visible=false;this.group.add(m);}
      this.rubbleSets.push({crater,chunks});
    }
    this.group.add(this.light);
    this.group.position.set(origin.x,0,origin.z);
  }
  bombsOf(cycle:number){
    let b=this.cache.get(cycle);
    if(!b){b=raidBombs(cycle,this.safety);this.cache.set(cycle,b);if(this.cache.size>4)this.cache.delete(this.cache.keys().next().value as number);}
    return b;
  }
  /** `time` is any increasing clock in seconds; the raid starts when the scene starts. */
  update(time:number, listener:{x:number;z:number}, reduced=false): void {
    if(this.t0===null){this.t0=time;this.last=0;}
    const t=time-this.t0, cycle=Math.floor(t/RAID_CYCLE), local=t-cycle*RAID_CYCLE;
    const dist=(x:number,z:number)=>Math.hypot(this.origin.x+x-listener.x,this.origin.z+z-listener.z);
    if(this.onEvent&&t>this.last){
      // Events in (last, t], including a cycle boundary crossed within one frame.
      for(let c=Math.floor(this.last/RAID_CYCLE);c<=cycle;c++){
        const base=c*RAID_CYCLE, due=(at:number)=>base+at>this.last && base+at<=t;
        if(due(RAID_SIREN_AT))this.onEvent('siren',0);
        FIGHTER_CALLS.forEach((at,pass)=>{
          if(due(at))this.onEvent?.('fighter',dist(fighterX(pass as 0|1,0,at),laneOf(c,8+pass*2,this.safety.radius)*1.1));
        });
        for(const b of this.bombsOf(c)){
          if(due(b.dropT))this.onEvent('drop',dist(b.x0,b.z));
          if(due(b.impactT))this.onEvent('blast',dist(b.ix,b.iz));
        }
      }
    }
    this.last=t;
    const bombs=this.bombsOf(cycle);
    this.alerting=local>=RAID_SIREN_AT&&local<Math.max(...bombs.map(b=>b.impactT),0)+4;
    this.planes.forEach((g,i)=>{
      const x=planeX(i,local);
      g.visible=x>-290&&x<290;
      g.position.set(x,PLANE_HEIGHT+Math.sin(t*.8+i)*.8,laneOf(cycle,i,this.safety.radius));
    });
    // Allied fighters, with a roar as each pass approaches.
    this.fighters.forEach((g,i)=>{
      const pass:0|1=local>=FIGHTER_PASS_START[1]-4?1:0;
      const x=fighterX(pass,i,local);
      g.visible=Math.abs(x)<290;
      g.position.set(x,FIGHTER_HEIGHT+i*4+Math.sin(t*1.3+i*2)*1.2,laneOf(cycle,8+pass*2+i,this.safety.radius)*1.1);
      g.rotation.set(Math.sin(t*.9+i)*.12,pass===0?0:Math.PI,Math.sin(t*1.1+i)*.05);
    });
    for(const m of this.bombMeshes)m.visible=false;
    for(const s of this.slots)for(const m of [s.fire,s.ring,...s.smoke,...s.debris])m.visible=false;
    let flash=0,flashAt:RaidBomb|null=null;
    for(const b of bombs){
      const tau=local-b.dropT;
      if(tau<0)continue;
      const bomb=this.bombMeshes[b.slot], slot=this.slots[b.slot];
      if(tau<FALL){
        const u=tau/FALL;
        bomb.visible=true;
        bomb.position.set(b.x0+PLANE_VX*tau,PLANE_HEIGHT-PLANE_HEIGHT*u*u,b.z);
        // Nose follows the velocity vector, tilting from level to almost vertical.
        bomb.rotation.z=-Math.atan2(2*PLANE_HEIGHT*u/FALL,PLANE_VX);
        continue;
      }
      const e=tau-FALL;
      if(e>SMOKE)continue;
      const k=Math.min(1,e/1.1);
      slot.fire.visible=e<1.6;
      slot.fire.position.set(b.ix,2+e*1.5,b.iz);
      slot.fire.scale.setScalar(2.2+9*Math.sqrt(k));
      (slot.fire.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-e/1.6);
      slot.ring.visible=e<1.2;
      slot.ring.position.set(b.ix,.12,b.iz);
      slot.ring.scale.setScalar(2+e*24);
      (slot.ring.material as THREE.MeshBasicMaterial).opacity=Math.max(0,.8*(1-e/1.2));
      slot.smoke.forEach((m,n)=>{
        const life=1-e/SMOKE;
        m.visible=true;
        m.position.set(b.ix+Math.sin(n*2.1+b.slot)*(1.2+e*.5)+e*.5,3+n*2.4+e*(2.2+n*.35),b.iz+Math.cos(n*1.7)*(1+e*.4));
        m.scale.setScalar((2.4+n*.5)*(1+e*.2));
        (m.material as THREE.MeshBasicMaterial).opacity=Math.max(0,.62*life*Math.min(1,e*1.5));
      });
      if(!reduced&&e<2.4)slot.debris.forEach((m,n)=>{
        const a=n*1.05+b.slot, v=9+seed(b.slot*7+n)*8;
        m.visible=true;
        m.position.set(b.ix+Math.cos(a)*v*e*.6,Math.max(.1,v*e*.9-5.5*e*e),b.iz+Math.sin(a)*v*e*.6);
        m.rotation.set(e*5+n,e*4,e*3);
      });
      if(e<.9&&1-e/.9>flash){flash=1-e/.9;flashAt=b;}
    }
    // Craters and rubble stay behind: this raid's hits, and until a slot is hit again, last raid's.
    for(const r of this.rubbleSets)for(const m of [r.crater,...r.chunks])m.visible=false;
    const rubble=(b:RaidBomb)=>{
      const r=this.rubbleSets[b.slot];
      r.crater.visible=true;r.crater.position.set(b.ix,.1,b.iz);r.crater.scale.setScalar(3.4+seed(b.slot*3)*1.3);
      r.chunks.forEach((m,n)=>{
        const a=n*.93+b.slot*1.7, d=1.4+seed(b.slot*11+n)*3.4, sz=.7+seed(b.slot*5+n*2)*1.5;
        m.visible=true;m.scale.set(sz*1.2,sz*(.8+n%3*.3),sz);
        m.position.set(b.ix+Math.cos(a)*d,sz*.3,b.iz+Math.sin(a)*d);
        m.rotation.set(seed(n+b.slot)*.5,a*2,seed(n*3+b.slot)*.5);
      });
    };
    if(cycle>0)for(const b of this.bombsOf(cycle-1)){
      const cur=bombs.find(x=>x.slot===b.slot);
      if(!cur||local<cur.impactT)rubble(b);
    }
    for(const b of bombs)if(local>=b.impactT)rubble(b);
    if(flashAt&&!reduced){
      this.light.position.set(flashAt.ix,5,flashAt.iz);
      this.light.intensity=flash*220;
    } else this.light.intensity=0;
  }
  dispose(): void {
    for(const o of this.owned)o.dispose();
    this.owned.length=0;this.group.removeFromParent();
  }
}
