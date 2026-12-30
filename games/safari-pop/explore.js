import {homestead} from './homestead.js';
import {quality,baseBridge,atBase,colors as tierColors} from './ranch.js';
import * as T from '../_vendor/three.module.js';
import {sculpt,landscape,pet,wildPet,cube,disc,sphere,cone} from './scene.js';
import {islands,bridges,distance,walk,flee,regionAt,spawnEgg,capture,incubate} from './journey.js';
import {habitats} from './wildlife.js';

function ranger(){
 const root=new T.Group(),{part,finish}=sculpt();
 const tan=0xffbf89,blue=0x164769;
 part(cube,0x04b8ab,0,.91,0,.4,.42,.29);
 part(cube,tan,0,1.56,0,.45,.42,.4);
 part(cube,0x502e36,0,1.67,.17,.48,.35,.32);
 part(disc,0xffbb39,0,1.92,0,.69,.1,.69);
 part(disc,0xffcb50,0,2.1,0,.48,.3,.48);
 part(disc,0xf26437,0,2.01,0,.493,.13,.493);
 part(cube,0xf06b37,0,.99,.34,.34,.37,.17);
 part(cube,0xffad39,0,.86,.51,.26,.16,.07);
 part(cube,cream,0,1.15,.52,.085,.085,.03);
 for(const s of [-1,1]){
  part(sphere,blue,s*.19,1.58,-.4,.052,.082,.041);
  part(cube,tan,s*.47,.88,0,.12,.32,.14,s*.14);
 }
 root.add(finish());
 for(const s of [-1,1]){
  const leg=sculpt();
  leg.part(cube,blue,0,-.25,0,.155,.25,.16);
  leg.part(cube,0x4c3435,0,-.5,-.05,.17,.11,.21);
  const foot=leg.finish();foot.position.set(s*.19,.61,0);root.add(foot);
 }
 return root;
}
const cream=0xfff5dc;
function shell(color){
 const {part,finish}=sculpt();
 part(sphere,cream,0,.88,0,.62,.79,.62);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  part(sphere,color,.528*Math.sin(a),.84+.24*(i%2),.528*Math.cos(a),.125,.168,.125);
 }
 for(const s of [-1,1]){
  part(sphere,0xff8a30,s*.245,.13,0,.19,.12,.25);
  part(sphere,color,s*.17,1.66,0,.138,.26,.08,-s*.7);
 }
 return finish();
}
function terrain(){
 const {part,finish}=sculpt();
 part(disc,0x20bcd2,0,-1.34,-15,235,1,235);
 for(const b of [...bridges,baseBridge]){
  const h=b.horizontal;
  for(let j=-10;j<=10;j++){
   const k=j*(h?.57:.76);
   part(cube,j%2?0xe0a766:0xf3c582,b.x+(h?k:0),-.075,b.z+(h?0:k),h?.28:2.24,.11,h?2.24:.37);
  }
  for(const s of [-1,1])for(let n=-1;n<=1;n++){
   const x=b.x+(h?n*4:s*2.15),z=b.z+(h?s*2.15:n*6);
   part(cube,0x9a5832,x,.02,z,.14,.87,.14);
   part(cube,cream,x,.84,z,.15,.13,.15);
  }
 }
 for(let i=0;i<550;i++)part(cube,0x9df6ef,Math.sin(i*107)*104,-.828,Math.cos(i*53)*64-15,.55,.01,.063);
 for(let i=0;i<38;i++){
  const a=i*.165,h=8+8*Math.sin(i*3)**2;
  part(cone,0x479f96,123*Math.sin(a),h*.5-1,86*Math.cos(a)-15,15,h,15);
 }
 return finish();
}
export function explore(renderer,state,onVisit,onHatch){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,175);
 scene.fog=new T.Fog(0xb3efff,24,85);scene.background=new T.Color(0x93dfff);
 const sun=new T.DirectionalLight(0xffedc4,2.18);
 sun.position.set(-6,9,4);
 const player=ranger(),p={x:0,z:0};
 scene.add(player,sun,new T.HemisphereLight(0xfffaff,0xffdeb7,1.65),terrain());
 const shadowMat=new T.MeshBasicMaterial({color:0x133756,opacity:.23,transparent:true,depthWrite:false});
 function shade(size){
  const m=new T.Mesh(sphere,shadowMat);m.scale.set(size,.014,size*.73);scene.add(m);return m;
 }
 const foot=shade(.68),eggs=[],tiles=new Map();
 const eggModels=[0xff6280,0x9162ff,0x1ec887].map(shell);
 for(const home of islands)eggModels.forEach((m,slot)=>{
  const mesh=m.clone();scene.add(mesh);
  eggs.push({...spawnEgg(home,slot),mesh,shadow:shade(.62)});
 });
 const prize=eggModels[0].clone();
 const halo=new T.Mesh(new T.TorusGeometry(.92,.065,6,36),new T.MeshBasicMaterial({color:0xffe34d}));
 halo.rotation.x=Math.PI/2;
 const prizeShade=shade(.86);
 scene.add(prize,halo);
 let chase=null;
 function pursue(track,t){
  teleport(track.area);
  chase={...spawnEgg(islands[track.area],0),track,blink:t+3.4,ends:t+30};
  prize.material=rarityPaint[track.tier];nearest=chase;
 }
 const carried=eggModels[0].clone();
 carried.scale.setScalar(.54);player.add(carried);carried.position.set(0,1.14,.6);
 const rarityPaint=tierColors.map(c=>new T.MeshStandardMaterial({vertexColors:true,emissive:c,emissiveIntensity:.35}));
 const sparks=new T.Group();
 const shard=new T.OctahedronGeometry(.125);
 const colors=[0xffe528,0xfffcde,0xff6763].map(color=>new T.MeshBasicMaterial({color}));
 for(let i=0;i<24;i++)sparks.add(new T.Mesh(shard,colors[i%3]));
 scene.add(sparks);
 let born=-2;
 const models=new Map();
 function animal(id){
  if(!models.has(id))models.set(id,id<12?pet(id):wildPet(id));
  return models.get(id).clone();
 }
 function tile(home){
  if(tiles.has(home.id))return tiles.get(home.id);
  const group=new T.Group();
  group.position.set(home.x,0,home.z);group.add(landscape(home.id,true));
  for(const n of [1,3]){
   const m=animal(habitats[home.id][2][n]);m.scale.setScalar(.85);group.add(m);
  }
  tiles.set(home.id,group);scene.add(group);return group;
 }
 const updateHome=homestead(scene,state,animal,sun);
 let yaw=0,pitch=.46,step=0,nearest=null,friend=null,friendId=null;
 function teleport(id){
  chase=null;
  p.x=id===-1?0:islands[id].x;p.z=id===-1?36.1:islands[id].z+4.8;yaw=0;pitch=.46;nearest=null;
  if(friend)friend.position.set(p.x+1,0,p.z+1);
 }
 teleport(state.area);
 function turn(dx,dy){
  yaw+=dx*.006;
  pitch=T.MathUtils.clamp(pitch-dy*.004,.19,.97);
 }
 function draw(t,dt,right,forward,sprint){
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const moved=walk(p,right*cos-forward*sin,-forward*cos-right*sin,dt*(sprint?1.65:1)*(state.gear.shoes?1.25:1));
  const region=regionAt(p.x,p.z);
  if(region&&region.id!==state.area)onVisit(region.id);
  const hatched=incubate(state,moved);
  carried.visible=!!state.egg;
  if(state.egg)carried.material=rarityPaint[state.egg.tier??0];
  if(state.egg)carried.rotation.z=Math.sin(t*16)*(state.egg.left<6?.29:.08);
  if(hatched){
   born=t;sparks.position.set(p.x+cos,1,p.z-sin);
   onHatch(hatched);
  }
  const age=t-born;
  sparks.visible=age<1.1;
  if(sparks.visible)sparks.children.forEach((s,i)=>{
   const a=i*2.4,r=age*(1.4+i%4*.47);
   s.position.set(Math.sin(a)*r,age*(4+i%5*.61)-5*age*age,Math.cos(a)*r);
   s.rotation.set(age*9,a,age*5);s.scale.setScalar(Math.max(0,1-age*.92));
  });
  step+=moved*2.55;
  if(moved>0)player.rotation.y=yaw+Math.atan2(-right,forward);
  const swing=moved?Math.sin(step)*.65:0;
  player.children[1].rotation.x=swing;player.children[2].rotation.x=-swing;
  player.position.set(p.x,Math.abs(swing)*.14,p.z);foot.position.set(p.x,.056,p.z);
  if(friendId!==state.buddy){
   if(friend)scene.remove(friend);
   friendId=state.buddy;
   if(friendId!=null){
    friend=animal(friendId);friend.scale.setScalar(.64);
    friend.position.set(p.x+1,0,p.z+1);scene.add(friend);
   }
  }
  if(friend){
   friend.visible=!(atBase(p.x,p.z)&&state.pen.includes(friendId));
   const f=friend.position;
   f.x+=(p.x+cos*1.25+sin-f.x)*Math.min(1,dt*5);
   f.z+=(p.z-sin*1.25+cos-f.z)*Math.min(1,dt*5);
   friend.scale.setScalar((quality(state,friendId).form===5?1.25:.64)*Math.min(1,.1+age*3));
   f.y=Math.max(0,age*(4-5*age))+.05+Math.abs(Math.sin(t*5))*.16;
   friend.rotation.y=Math.atan2(p.x-f.x,p.z-f.z);
  }
  for(const home of islands){
   const d=distance(home,p);
   if(d>57){if(tiles.has(home.id))tiles.get(home.id).visible=false;continue}
   const group=tile(home);group.visible=true;
   for(let j=1;j<=2;j++){
    const m=group.children[j],phase=t*.63+j*3;
    m.position.set((j===1?-5:5)+Math.cos(phase)*2,.1*Math.abs(Math.sin(phase*6)),3.4*Math.sin(phase));
    m.rotation.y=Math.sin(phase)*.7;
   }
  }
  nearest=null;
  const expired=chase&&t>=chase.ends;
  if(expired)chase=null;
  prize.visible=halo.visible=prizeShade.visible=!!chase;
  if(chase){
   const a=flee(chase,p,t,dt,state.gear.trap);
   const jump=chase.track.tier>=2?.95:.33;
   prize.position.set(chase.x,jump*Math.abs(Math.sin(t*5)),chase.z);
   prize.rotation.set(0,a,.23*Math.sin(t*8));
   prize.scale.setScalar(1.24);
   halo.position.set(chase.x,.09,chase.z);
   prizeShade.position.set(chase.x,.04,chase.z);
   nearest=chase;
  }
  for(const e of eggs){
   const d=distance(e,p);
   e.mesh.visible=e.shadow.visible=!chase&&d<43&&e.cool<=t;
   if(!e.mesh.visible)continue;
   const a=flee(e,p,t,dt,state.gear.trap);
   e.mesh.position.set(e.x,.26*Math.abs(Math.sin(t*7+e.slot)),e.z);
   e.mesh.rotation.set(0,a,.18*Math.sin(t*7+e.slot));
   e.shadow.position.set(e.x,.042,e.z);
   if(!nearest||distance(p,e)<distance(p,nearest))nearest=e;
  }
  camera.aspect=innerWidth/innerHeight;
  camera.fov=camera.aspect<.8?64:53;
  camera.updateProjectionMatrix();
  const overview=1-T.MathUtils.smoothstep(Math.hypot(p.x,p.z-36),0,6);
  const r=(camera.aspect<.8?8.5:7.7)+overview*(camera.aspect<.8?12:5);
  camera.position.set(p.x+sin*r*Math.cos(pitch),1.1+r*Math.sin(pitch),p.z+cos*r*Math.cos(pitch));
  camera.lookAt(p.x-sin*2,1.32,p.z-cos*2);
  // Hide scenery behind the explorer when it intersects the chase camera.
  for(const [id,group] of tiles){
   const home=islands[id];
   const radius=v=>Math.hypot((v.x-home.x)/13.7,(v.z-home.z)/8);
   const trees=group.children[0].children[1];
   const cut=radius(p)<1.32&&radius(camera.position)>.84&&camera.position.z<home.z+4;
   if(cut&&!trees.material.transparent){
    trees.material=trees.material.clone();trees.material.transparent=true;trees.material.depthWrite=false;
   }
   if(trees.material.transparent){
    trees.material.opacity=cut?.17:1;
    trees.material.depthWrite=!cut;
   }
  }
  updateHome(p,t,friend);
  renderer.render(scene,camera);
  const angle=nearest?Math.atan2(nearest.x-p.x,p.z-nearest.z)+yaw:0;
  return {p,yaw,angle,chase,expired,base:atBase(p.x,p.z),nearest,d:nearest?distance(p,nearest):Infinity,region};
 }
 function catchEgg(t){
  if(!capture(state,nearest,t,p))return false;
  chase=null;nearest=null;return true;
 }
 return {draw,turn,teleport,catchEgg,pursue,cancel:()=>{chase=null;nearest=null}};

}
