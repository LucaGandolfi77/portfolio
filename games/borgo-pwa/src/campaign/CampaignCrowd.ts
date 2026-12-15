import * as THREE from 'three';
import { createPerson, animateWalk, animateIdle, type PersonRig } from '../world/person';
import type { CollisionWorld } from '../data/colliders';

// At most one group of curious onlookers. Existing person batching handles their meshes.
export class CampaignCrowd {
  private people:{rig:PersonRig;phase:number}[]=[];
  constructor(private scene:THREE.Scene){}
  update(dt:number,time:number,score:number,player:THREE.Vector3,facing:number,visible:boolean,eco:boolean,
    collision:CollisionWorld,reduced:boolean) {
    const count=visible && score>=50 ? (eco?4:6) : 0;
    while(this.people.length<count) {
      const i=this.people.length;
      const rig=createPerson((['citizen1','citizen2','citizen3','citizen4'] as const)[i%4],false);
      rig.group.visible=false;this.scene.add(rig.group);this.people.push({rig,phase:i*1.7});
    }
    this.people.forEach(({rig,phase},i)=>{
      if(i>=count){rig.group.visible=false;return;}
      const side=(i%2?1:-1)*(2.2+Math.floor(i/2)*1.4);
      const back=3+Math.floor(i/2)*2.1;
      const x=player.x+Math.cos(facing)*side-Math.sin(facing)*back;
      const z=player.z-Math.sin(facing)*side-Math.cos(facing)*back;
      if(!rig.group.visible) {
        if(!collision.isFree(x,z,.35))return;
        rig.group.position.set(x,0,z);rig.group.visible=true;
      }
      const pos=rig.group.position,dx=x-pos.x,dz=z-pos.z,d=Math.hypot(dx,dz);
      if(d>22){rig.group.visible=false;return;}
      if(d>.15 && !reduced) {
        const step=Math.min(d,dt*Math.min(3.2,1.3+d*.15));
        const next=collision.move({x:pos.x,z:pos.z},{x:dx/d*step,z:dz/d*step},.35);
        pos.x=next.x;pos.z=next.z;
        rig.group.rotation.y=Math.atan2(dx,dz);
        animateWalk(rig,time*5+phase,.65,dt);
      } else animateIdle(rig,time+phase,.5);
    });
  }
}
