import * as THREE from 'three';
import type { Collider, CollisionWorld } from '../data/colliders';
import { fairLocal, fairRoadPose } from '../data/fairground';

type Person={x:number;z:number;angle:number;phase:number;scale:number;walk:boolean;shirt:number;trousers:number;skin:number;hair:number};
// Instanced figures keep the fair busy on phones as well as desktops.
export class FairCrowd {
  readonly group=new THREE.Group();
  private people:Person[]=[];
  private parts:Record<string,THREE.InstancedMesh>={};
  private matrix=new THREE.Matrix4();private rotation=new THREE.Quaternion();
  private scale=new THREE.Vector3();private pos=new THREE.Vector3();private euler=new THREE.Euler();
  constructor(scene:THREE.Scene,private mobile:boolean) {
    scene.add(this.group);this.group.visible=false;
    const material=new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true});
    const shapes:Record<string,THREE.BufferGeometry>={
      body:new THREE.CylinderGeometry(.20,.17,.56,7), head:new THREE.SphereGeometry(.145,8,6),
      hair:new THREE.SphereGeometry(.151,8,5,0,Math.PI*2,0,Math.PI*.56),
      arm:new THREE.CylinderGeometry(.062,.051,.47,6),leg:new THREE.CylinderGeometry(.085,.067,.75,6)
    };
    for(const [name,geo] of Object.entries(shapes)) {
      const mesh=new THREE.InstancedMesh(geo,material,180);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;this.parts[name]=mesh;this.group.add(mesh);
    }
  }
  populate(collision:CollisionWorld,blocks:Collider[]) {
    let seed=84621;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    const shirts=[0xb44839,0x426b91,0x63805b,0xd39845,0x825c93,0xd9bfa0,0x458483,0x9e5e43];
    const trousers=[0x394659,0x555044,0x635a51,0x364b59],skins=[0xd9a37f,0xb97f59,0x986548,0xe2b18a];
    const hair=[0x3c2a22,0x664a32,0x9b7952,0x76706a];
    const clear=(x:number,z:number)=>collision.isFree(x,z,.38) && !blocks.some(b=>
      b.kind==='box'?Math.abs(x-b.x)<b.hw+.5 && Math.abs(z-b.z)<b.hd+.5:
      b.kind==='circle'?Math.hypot(x-b.x,z-b.z)<b.r+.5:false);
    this.people=[];
    for(let n=0;n<3500 && this.people.length<(this.mobile?42:90);n++) {
      const d=19+rand()*224,pose=fairRoadPose(d),side=rand()<.5?-1:1;
      const z=side*(3.3+rand()*5.6),p=fairLocal(pose,0,z),q=fairLocal(pose,1.3,z),r=fairLocal(pose,-1.3,z);
      if(!clear(p.x,p.z)||!clear(q.x,q.z)||!clear(r.x,r.z)||this.people.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<1.1))continue;
      const pick=(a:number[])=>a[Math.floor(rand()*a.length)];
      this.people.push({x:p.x,z:p.z,angle:pose.angle+(rand()<.5?Math.PI/2:-Math.PI/2),phase:rand()*Math.PI*2,
        scale:.87+rand()*.22,walk:rand()<.52,shirt:pick(shirts),trousers:pick(trousers),skin:pick(skins),hair:pick(hair)});
    }
    this.group.visible=true;
  }
  update(time:number,player:{x:number;z:number},reduced:boolean) {
    if(!this.group.visible)return;
    const t=reduced?0:time,colors=new THREE.Color();
    const base=new THREE.Matrix4(),partMatrix=new THREE.Matrix4();
    const offsets:Record<string,number>={body:0,head:0,hair:0,arm:0,leg:0};
    for(const p of this.people) {
      if(Math.hypot(p.x-player.x,p.z-player.z)>125)continue;
      const motion=p.walk && !reduced?Math.sin(t*.55+p.phase)*.65:0;
      const x=p.x+Math.sin(p.angle)*motion,z=p.z+Math.cos(p.angle)*motion;
      const yaw=p.angle+(p.walk && !reduced && Math.cos(t*.55+p.phase)<0?Math.PI:0)+Math.sin(t*.6+p.phase)*.12;
      base.compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(p.scale,p.scale,p.scale));
      const add=(part:string,x:number,y:number,z:number,tilt:number,color:number)=>{
        this.rotation.setFromEuler(this.euler.set(tilt,0,0));
        partMatrix.compose(this.pos.set(x,y,z),this.rotation,this.scale.setScalar(1));
        this.matrix.multiplyMatrices(base,partMatrix);
        const i=offsets[part]++;this.parts[part].setMatrixAt(i,this.matrix);this.parts[part].setColorAt(i,colors.setHex(color));
      };
      const swing=p.walk && !reduced?Math.sin(t*5+p.phase)*.5:0;
      add('body',0,1.14,0,0,p.shirt);add('head',0,1.59,0,0,p.skin);add('hair',0,1.63,-.015,0,p.hair);
      for(const side of [-1,1]){
        add('arm',side*.235,1.14,0,side*swing,p.skin);
        add('leg',side*.095,.4,0,-side*swing,p.trousers);
      }
    }
    for(const [name,mesh] of Object.entries(this.parts)){
      mesh.count=offsets[name];mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  hide(){this.group.visible=false;}
}
