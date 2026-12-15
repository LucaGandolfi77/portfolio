import { CourtyardLife } from './CourtyardLife';
import * as THREE from 'three';
import { awake, eveningHour, type household } from '../simulation/Household';
import { villagePerson } from '../world/village';
import { houseLights } from './HouseLights';

export interface HomeWindow {
  x:number; y:number; z:number; angle:number;
  home?:ReturnType<typeof household>;
  balcony?:boolean;
}
type Spot = { window:HomeWindow; parent:THREE.Group };
type Clock = {hour:number; season:number; rain:boolean; snow:boolean};
type Eye = {x:number; z:number; y?:number};

export class HouseLife {
  private clock=new THREE.Vector4(17,0,0,1);
  readonly materials;
  readonly yards=new CourtyardLife();
  private rooms=new Map<THREE.Group,HomeWindow[]>();
  private figures=[villagePerson('citizen1'),villagePerson('citizen3')];
  private sources:Spot[]=[];
  private smokePlane=new THREE.PlaneGeometry(1,1);
  private next=0;
  private sound?:HomeWindow;

  constructor(climate:THREE.Vector4,dusk:{value:number}){
    this.materials=houseLights(climate,this.clock,dusk);
  }

  mount(group:THREE.Group,windows:HomeWindow[],meshes:THREE.InstancedMesh[],shutters:THREE.Color[]) {
    const rooms=windows.filter(w=>w.home && w.y<6);
    if(rooms.length){
      this.rooms.set(group,rooms);
      group.addEventListener('removed',()=>{
        this.rooms.delete(group);
        this.next=0;
      });
    }
    for(const mesh of meshes){
      if(mesh.name==='Borgo_persiane' && shutters.length===mesh.count){
        shutters.forEach((c,i)=>mesh.setColorAt(i,c));
        mesh.material=this.materials.shutters;
      }
      if(mesh.name==='Borgo_bucato') mesh.material=this.materials.laundry;
      if(mesh.name==='Borgo_comignolo'){
        const plume=new THREE.InstancedMesh(this.smokePlane,this.materials.smoke,mesh.count);
        plume.name='Borgo_fumo';
        plume.instanceMatrix.copy(mesh.instanceMatrix);
        mesh.computeBoundingSphere();
        plume.boundingSphere=mesh.boundingSphere!.clone();
        plume.boundingSphere.radius+=5;
        group.add(plume);
      }
    }
  }

  update(eye:Eye,c:Clock,time:number,detailed:boolean,reduced:boolean) {
    this.yards.update(eye,c,time,detailed,reduced);
    const hour=eveningHour(c.hour);
    const dry=detailed && !c.rain && !c.snow && c.hour<21.5;
    if(Math.abs(this.clock.x-hour)>.1 || this.clock.y!==+dry)this.next=0;
    this.clock.set(hour,+dry,0,+detailed);
    this.materials.smoke.visible=detailed && !reduced && c.season===3;
    if(time>=this.next || (!detailed && this.sources.length)){
      this.next=time+.32;
      this.sound=undefined;
      this.sources=[];
      let distance=12;
      const candidates:Spot[]=[];
      for(const [parent,windows] of this.rooms) for(const w of windows){
        const dx=eye.x-w.x,dz=eye.z-w.z;
        if(Math.abs(dx)>40 || Math.abs(dz)>40 || !w.home || !awake(w.home,c.hour)) continue;
        if(dx*Math.sin(w.angle)+dz*Math.cos(w.angle)<0) continue;
        const d=Math.hypot(dx,dz,(eye.y??0)+1.5-w.y);
        if(d<distance){distance=d;this.sound=w;}
        if(!dry || !w.balcony || d>38) continue;
        // A short spell outside each hour, staggered across households.
        if((c.hour+w.home.seed)%1<.27) candidates.push({window:w,parent});
      }
      const range=({window:w}:Spot)=>Math.hypot(eye.x-w.x,eye.z-w.z);
      this.sources=candidates.sort((a,b)=>range(a)-range(b)).slice(0,this.figures.length);
    }
    this.figures.forEach((rig,i)=>{
      if(!rig)return;
      const spot=this.sources[i];
      if(!spot){rig.group.removeFromParent();return;}
      const {window:w,parent}=spot;
      if(rig.group.parent!==parent)parent.add(rig.group);
      const phase=reduced?0:time+i*4;
      rig.group.position.set(w.x+Math.sin(w.angle)*.23,w.y-.565,w.z+Math.cos(w.angle)*.23);
      rig.group.rotation.y=w.angle;
      rig.group.scale.setScalar(.85);
      rig.body.rotation.x=.055;
      rig.leftArm.rotation.x=rig.rightArm.rotation.x=-.26;
      if(rig.leftForearm)rig.leftForearm.rotation.x=-.98;
      if(rig.rightForearm)rig.rightForearm.rotation.x=-.98;
      if(rig.head)rig.head.rotation.set(.22+.06*Math.sin(phase),.62*Math.sin(phase*.56),0);
    });
    return this.sound;
  }
}
