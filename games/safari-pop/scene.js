import {unlocked,secretId} from './expedition.js';
import {phaseAt} from './ranch.js';
import * as T from '../_vendor/three.module.js';
import {mergeGeometries} from '../_vendor/three-addons/BufferGeometryUtils.js';

import {animals,habitats} from './wildlife.js';
const dark=0x251f37, cream=0xfff6dc;
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
const sphere=new T.SphereGeometry(1,12,9), cone=new T.ConeGeometry(1,1,8), disc=new T.CylinderGeometry(1,1,1,48);
const cube=new T.BoxGeometry(2,2,2,4,4,4);
const pos=cube.attributes.position;
for(let i=0;i<pos.count;i++){
 const v=new T.Vector3().fromBufferAttribute(pos,i),center=v.clone().clampScalar(-.5,.5);
 v.sub(center).normalize().multiplyScalar(.5).add(center);
 pos.setXYZ(i,v.x,v.y,v.z);
}
cube.computeVertexNormals();
function sculpt(){
 const parts=[];
 function part(geometry,color,x,y,z,w,h,d,tilt=0){
  const g=geometry.clone().scale(w,h,d).rotateZ(tilt).translate(x,y,z);
  const c=new T.Color(color),n=g.attributes.position.count,colors=new Float32Array(n*3);
  for(let i=0;i<n;i++)c.toArray(colors,i*3);
  g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g);
 }
 return {part,finish:()=>new T.Mesh(mergeGeometries(parts),material)};
}
function pet(id){
 const {part,finish}=sculpt(),color=animals[id][1],bunny=id===1||id===9,fox=id===0||id===8;
 if(id===6)part(sphere,0xbf5526,0,1.31,0,1.04,1.05,.62);
 part(cube,color,0,.66,0,.58,.52,.52);
 part(sphere,cream,0,.61,.41,.41,.44,.17);
 part(cube,color,0,1.42,.09,.78,.68,.67);
 for(const side of [-1,1]){
  const x=side*.51;
  if(id!==11){
   const h=bunny?.74:fox?.55:.32;
   part(fox?cone:sphere,id===5?dark:color,x,1.99+(bunny?.35:0),.04,.31,fox?1:h,.24,-side*.22);
   part(sphere,id===5?0x695065:0xff9f9e,x,2+(bunny?.34:0),.205,.162,h*.67,.076,-side*.22);
  }
  if(id===5||id===11)part(sphere,id===5?dark:cream,side*.33,1.46,.708,.256,.32,.089,-side*.38);
  if(id===4)for(let k=0;k<2;k++)part(cube,dark,side*(.18+k*.24),1.955,.59,.056,.134,.09,-side*.2);
  if(id===3)for(let k=0;k<3;k++)part(sphere,cream,side*(.2+.15*k),1.84,.712,.06,.06,.05);
  part(sphere,dark,side*.33,1.46,.804,.108,.146,.081);
  part(sphere,0xffffff,side*.33-.024,1.515,.879,.04,.04,.023);
  part(sphere,0xff8a85,side*.5,1.27,.735,.105,.054,.04);
  part(cube,id===11?0xffab32:color,side*.29,.195,.18,.21,.195,.31);
  part(sphere,color,side*.56,.68,.14,.18,.32,.21,side*.25);
 }
 part(sphere,id===11?0xffab32:cream,0,1.2,.746,.31,.195,.15);
 if(id!==11)part(sphere,bunny?0xef778f:dark,0,1.29,.89,id===7?.155:.103,id===7?.19:.075,.07);
 if(fox)part(sphere,color,.6,.87,-.46,.3,.62,.27,-.8);
 return finish();
}
function guardian(id){
 const i=id-60;
 const {part,finish}=sculpt();
 const body=[0xf69133,0xf6c9df,0x68dffc,0xff5338,0x00b990,0xc58237,0x455cd1,0xe6a43b,0x583497,0xc38cff][i];
 const trim=[0xffef76,0xffffef,0xe2ffff,0xffc635,0x82ff65,0x2ad6c4,0x21fbd6,0xfffaeb,0xfacbff,0xffffff][i];
 const bird=[3,4,7,8].includes(i);
 part(cube,body,0,.83,0,.64,.59,.56);
 part(sphere,trim,0,.76,.39,.45,.54,.27);
 part(cube,body,0,1.66,0,.83,.68,.72);
 for(const sign of [-1,1]){
  part(cube,body,sign*.35,.2,.1,.24,.21,.33);
  for(let j=0;j<4;j++){
   const h=bird?.81:.46;
   part(sphere,j%2?trim:body,sign*(.7+j*.23),1.02+j*.14,-.3,.23,h,.19,-sign*(.32+j*.18));
  }
  part(cone,trim,sign*.55,2.38,0,.22,i===0?1.56:.91,.21,-sign*.29);
  if(i===0)part(cone,trim,sign*.85,2.62,0,.12,.65,.14,-sign*.97);
  part(sphere,trim,sign*.36,1.7,.67,.26,.3,.11);
  part(sphere,dark,sign*.36,1.7,.76,.139,.174,.1);
  part(sphere,cream,sign*.32,1.76,.854,.047,.05,.024);
 }
 part(sphere,bird?0xffab29:cream,0,1.42,.74,.24,.16,bird?.31:.17);
 part(cube,trim,0,2.09,.704,.118,.118,.075,.785);
 return finish();
}
function wildPet(id){
 if(id>=60)return guardian(id);
 const [,color,traits]=animals[id],has=key=>traits.split(' ').includes(key);
 const {part,finish}=sculpt();
 const ball=(c,...v)=>part(sphere,c,...v),block=(c,...v)=>part(cube,c,...v),tip=(c,...v)=>part(cone,c,...v);
 const water=id>=36&&id<42, beak=has('bird'), claw=has('claws'), y=has('long')?1.79:water||claw?1.08:1.41;
 const accent=has('wings')?0x2a65a7:has('fish')?0xffab2e:color;
 if(!water&&!claw){
  ball(color,0,y*.46,0,.62,y*.48,.52);
  ball(cream,0,.64,.39,.45,.46,.17);
 }
 if(has('long'))block(color,0,1.05,0,.35,.59,.35);
 if(has('tail')||has('sting'))for(let j=0;j<7;j++){
  const t=j*.36,w=has('sting')?.155:.27;
  ball(j%2?color:has('sting')?dark:cream,.44+Math.sin(t)*.72,.26+j*.26,-.37,w,w+.05,w);
 }
 if(has('hump')||has('shell'))ball(has('shell')?0x356948:color,.36,.83,-.4,.74,.72,.72);
 if(has('fin'))tip(color,0,y+.82,0,.25,.68,.26,-.36);
 if(has('mane'))for(let j=0;j<5;j++)block(dark,0,y+.57,.55-j*.24,.16,.28,.15);
 if(has('spikes')||has('spines')||has('wool'))for(let j=0;j<14;j++){
  const a=j*Math.PI/7;
  if(has('wool'))ball(cream,.71*Math.sin(a),y+.63*Math.cos(a),.18,.27,.25,.28);
  else tip(has('spines')?0x733e29:cream,.82*Math.sin(a),y+.74*Math.cos(a),0,.19,.59,.2,-a);
 }
 if(has('octo')||has('jelly'))for(let j=-3;j<=3;j++)
  ball(color,j*.214,.44,.28*Math.cos(j*2),.129,.43,.14,j*.14);
 if(water||has('seal')||has('frog'))ball(color,0,y,0,.92,.72,.74);
 else block(color,0,y,.04,.79,.64,.67);
 for(const s of [-1,1]){
  const cx=s*.34;
  if(has('stripes'))for(let k=0;k<3;k++)block(dark,s*.758,y+.28-k*.25,.07,.05,.058,.51,s*.07);
  if(has('spots'))for(let k=0;k<3;k++)ball(0x79432b,s*.775,y+.2-k*.17,.32-k*.23,.051,.095,.102);
  if(has('trunk'))ball(color,s*.81,y,.02,.51,.64,.21);
  else if(has('round'))ball(color,s*.71,y+.32,0,.38,.38,.2);
  else if(has('cat')||has('bigears'))tip(color,s*.54,y+.62,.05,.31,has('bigears')?1.39:.78,.28,-s*.2);
  else if(!beak&&!water&&!claw&&!['seal','frog','shell','reptile'].some(has))
   ball(color,s*.66,y+.49,0,.22,.28,.16,-s*.71);
  if(has('horns')||has('knobs')){
   const h=has('horns')?.98:.52;
   tip(has('horns')?dark:0xffe6aa,s*.39,y+.51+h*.4,0,.14,h,.13,-s*.18);
   if(has('knobs'))ball(0x71472e,s*.43,y+.89,0,.12,.12,.12);
  }
  if(has('mask')||has('patch'))ball(has('cat')?cream:0x493445,cx,y+.05,.68,.316,.25,.1,s*.35);
  if(has('frog')||claw)ball(color,s*.4,y+.51,.29,.26,.28,.25);
  if(has('stripes')||has('spots'))for(let k=0;k<3;k++)
   block(has('stripes')?dark:0x8e4828,s*(.16+.19*k),y+.48,.61,.064,has('stripes')?.19:.07,.085,s*.23);
  if(has('bat')||has('wings')||has('fish'))for(let k=0;k<3;k++)
   ball(k===1?color:accent,s*(.8+.16*k),.77+.11*k,0,.18,.44,.17,-s*.84);
  else if(claw){
   ball(color,s*.92,.94,.18,.32,.32,.29);
   for(const v of [-1,1])tip(color,s*.92+v*.135,1.25,.18,.14,.36,.14,v*.2);
   for(let j=0;j<3;j++)ball(color,s*(.52+.19*j),.34,-.4+j*.34,.12,.35,.12,s*.48);
  }else if(!water)ball(color,s*.56,.65,0,.2,.37,.22,s*.45);
  if(!water&&!claw)block(beak?0xff9c28:color,s*.29,.17,.19,.21,.17,.3);
  const ey=y+.065;
  ball(dark,cx,ey,.774,.113,.151,.093);
  ball(0xffffff,cx-.025,ey+.054,.858,.042,.042,.02);
  if(has('tusks')||has('trunk'))tip(cream,s*.22,y-.48,.84,.114,.76,.11,Math.PI+s*.18);
  if(has('teeth'))block(cream,s*.077,y-.4,.87,.067,.117,.04);
 }
 if(has('bands')||has('blaze'))block(cream,0,y+.32,.655,.105,.32,.074);
 if(has('tuft')||has('crest'))for(let j=-1;j<=1;j++)
  ball(has('crest')?0xff452c:color,j*.15,y+.66,.14,.091,.22,.1,-j*.41);
 if(has('trunk')){
  for(let j=0;j<6;j++)ball(color,.13*Math.sin(j*.55),y-.12-j*.14,.83+.02*j,.15,.17,.159);
 }else if(has('horn'))tip(cream,0,y+.12,.83,.16,.75,.15);
 else if(beak)ball(0xff9d19,0,y-.16,.824,has('bill')?.37:.2,.135,has('bill')?.42:.185);
 else if(has('pig')){
  ball(0xf4798f,0,y-.17,.79,.295,.18,.15);
  for(const s of [-1,1])ball(0x95354e,s*.11,y-.17,.925,.04,.065,.028);
 }else if(water||claw||has('frog'))ball(dark,0,y-.13,.75,.088,.062,.047);
 else{
  ball(cream,0,y-.195,.735,.32,.19,.154);
  ball(dark,0,y-.125,.88,.107,.079,.062);
 }
 return finish();
}
const skins=[
 [0x9adc54,0x42c8d7,0x1e9476,0x65bd53,0x89e2fc,0x5ab6a9],
 [0xffc663,0x26c4ba,0xb15547,0xff7c39,0xffd69a,0xd58c62],
 [0xf3fbff,0x5dbada,0x417bab,0x76a8cc,0xa2c8ff,0x99a6d9],
 [0xe8b44d,0x61b8a4,0x718936,0xb4b23e,0xffb983,0xd66a48],
 [0x4ab771,0x249fad,0x11684f,0x72cf45,0x7cf2df,0x348781],
 [0xf8b570,0xe79055,0x399a6d,0xebb370,0xffdb94,0xb9573a],
 [0x82e0d1,0x167abb,0x338bad,0x43b9c9,0x378cdc,0x346caf],
 [0xb4d758,0x4daece,0x44813d,0x94bb3d,0x72d9f9,0x82b497],
 [0x55529d,0x242057,0x8c4ac9,0xfc6dbd,0x282057,0x3c326b],
 [0xd6e8ed,0x489cbe,0x7a69d4,0x57cde4,0xc9aef7,0x7364a0]
];
function landscape(id,world=false){
 const [grass,sea,leaf,light,sky,rock]=skins[id];
 let {part,finish}=sculpt();
 let seed=147+id*517;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 if(!world)part(disc,sea,0,-1.34,0,110,1,110);
 part(disc,0xffdf98,0,-.55,0,15,.88,9.3);
 part(disc,grass,0,-.21,0,14.6,.42,8.9);
 if(!world)for(let i=0;i<180;i++){
  const x=rand()*60-30,z=rand()*39-25;
  part(cube,0x99f6fa,x,-.825,z,rand()*.83+.12,.012,.05);
 }
 if(!world)for(let i=0;i<17;i++){
  const x=i*6-48,h=4+rand()*7,mz=-31+rand()*10;
  if(id===5||id===3){
   part(cube,rock,x,h*.32-1,mz,4,h*.32,4);
   part(cube,0xf49c57,x,h*.64-1,mz,4.2,.25,4.2);
   continue;
  }
  part(cone,rock,x,h/2-1,mz,8,h,9);
  if(id===6||id===8||id===4)continue;
  part(cone,cream,x,h*.86-.97,mz,2.29,h*.28,2.57);
 }
 let surface;
 if(world){surface=finish();({part,finish}=sculpt())}
 for(let i=0;i<35;i++){
  const a=i/35*6.28,x=13.7*Math.cos(a),z=8*Math.sin(a);
  if(world?(Math.abs(x)<4||Math.abs(z)<3.7||z>4):(z>0&&Math.abs(x)<11))continue;
  const h=2+rand()*3;
  if(id===3){
   part(cube,0x844533,x,h*.4,z,.15,h*.45,.17);
   for(const s of [-1,1]){
    part(cube,0x844533,x+s*.48,h*.78,z,.12,.8,.14,-s*.85);
    part(sphere,s>0?leaf:light,x+s*.71,h*.86+.28*s,z,1.66,.47,1.23);
   }
   continue;
  }
  if(id===4){
   part(cube,0x684528,x,h*.5,z,.19,h*.53,.2,.08);
   for(let j=0;j<7;j++){
    const angle=j*.898;
    part(sphere,j%2?light:leaf,x+Math.cos(angle)*.88,h+.18*Math.cos(j*2),z+Math.sin(angle)*.88,1.32,.27,.54,.42*Math.cos(angle));
   }
   for(let j=0;j<3;j++)part(sphere,0xa05a2a,x+j*.26,h-.35,z+.23,.19,.23,.2);
   continue;
  }
  if(id===5||id===6){
   const c=id===5?leaf:[0xfb637a,0xffac37,0x916aee][i%3];
   const height=h*(id===5?.78:.54);
   part(cube,c,x,height/2,z,.24,height/2,.24);
   for(const s of [-1,1]){
    part(cube,c,x+.32*s,height*.45,z,.42,.14,.15,s*.38);
    part(cube,c,x+.64*s,height*.61,z,.145,.42,.15);
    part(sphere,id===5?0xff5980:cream,x+.64*s,height*.61+.42,z,.14,.13,.14);
   }
   continue;
  }
  if(id===7){
   part(cube,0xa16132,x,.75,z,.12,.75,.12);
   for(const y of [.5,1.05])part(cube,0xe5a25c,x,y,z,1.32,.09,.08);
   if(i%4===0)for(let k=0;k<3;k++)part(cube,0xffc442,x,.44+(k===2?.8:0),z+1+(k===2?0:k-.5),.72,.42,.45);
   continue;
  }
  if(id===8){
   part(cube,0xc0adff,x,h*.23,z,.23,h*.25,.23);
   part(sphere,i%2?light:leaf,x,h*.48,z,1.14,.69,1.14);
   for(let k=0;k<5;k++)part(sphere,0xffefa0,x+.88*Math.cos(k*1.257),h*.48+.4,z+.88*Math.sin(k*1.257),.134,.115,.134);
   continue;
  }
  if(id===9&&i%3){
   for(let k=-1;k<=1;k++){
    const height=h*(k?.44:.81);
    part(cube,k?light:leaf,x+k*.46,height*.49,z,.33,height*.52,.31,-k*.17);
    part(cone,cream,x+k*.58,height,z,.48,.65,.48);
   }
   continue;
  }
  part(disc,0x794336,x,h*.26,z,.22,h*.6,.22);
  if(id===1)part(sphere,i%2?light:leaf,x,h*.72,z,1.85,1.15,1.65);
  else for(let j=0;j<3;j++)part(cone,j===2&&id===2?cream:j%2?leaf:light,x,h*(.46+j*.21),z,1.45-j*.26,h*.6,1.45-j*.26);
 }
 for(let i=0;i<160;i++){
  const a=rand()*6.28,r=Math.sqrt(rand()),x=Math.cos(a)*13*r,z=Math.sin(a)*8*r;
  part(sphere,i%3?light:cream,x,.013,z,.21,.022,.1);
  if(i%4===0){
   part(cone,leaf,x,.12,z,.085,.29,.085);
   part(sphere,i%8?0xff7992:0xffed55,x,.29,z,.13,.11,.13);
  }
 }
 if(id===7&&!world){
  part(cube,0xc63c30,1,1.9,-11,3.8,2.4,2);
  part(cube,cream,1,1.6,-8.99,1.35,1.65,.08);
  part(cube,0x853323,1,1.52,-8.87,1.14,1.55,.1);
  for(const s of [-1,1]){
   part(cube,0x343753,1+s*2,4.76,-11,2.35,.2,2.45,-s*.34);
   part(cube,cream,1,1.56,-8.72,.085,1.81,.06,s*.62);
  }
 }
 if(world){
  const island=new T.Group();
  island.add(surface,finish());
  return island;
 }
 if(id===8||id===6){
  if(id===8)part(sphere,cream,-6,8,-17,2,2,2);
  for(let i=0;i<100;i++){
   const r=id===6?.06+rand()*.16:.057;
   part(sphere,id===6?0xa9ffff:0xffdd66,rand()*44-22,rand()*14,-14+rand()*9,r,r,r);
  }
 }else for(let i=0;i<12;i++){
  const x=rand()*80-40,y=10+rand()*8;
  for(let k=-1;k<=1;k++)part(sphere,0xfffeef,x+k*2,y,-19,2.2,k?1:1.75,2);
 }
 return finish();
}
export function createScene(canvas,state){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,140);
 camera.position.set(0,7.8,16);
 const sun=new T.DirectionalLight(0xffecc9,2.1);
 sun.position.set(-5,9,6);
 scene.add(sun,new T.HemisphereLight(0xfffaff,0xffdeb7,1.75));
 const actors=[];
 const glints=new T.Group();
 const gold=new T.MeshBasicMaterial({color:0xffeb49});
 const gem=new T.OctahedronGeometry(.15);
 for(let i=0;i<5;i++){
  const star=new T.Mesh(gem,gold);
  star.scale.y=1.8;
  glints.add(star);
 }
 scene.add(glints);
 const shade=new T.MeshBasicMaterial({color:0x15404b,transparent:true,opacity:.2,depthWrite:false});
 for(let i=0;i<7;i++){
  const shadow=new T.Mesh(sphere,shade);shadow.scale.set(.86,.018,.57);
  scene.add(shadow);actors.push({shadow});
 }
 let area,land,zoom=1,x=0,z=0,focus=null,focusUntil=0;
 function setRegion(id){
  area=id;
  if(land){
   scene.remove(land);land.geometry.dispose();
   for(const geometry of new Set(actors.map(a=>a.mesh.geometry)))geometry.dispose();
   for(const a of actors)if(a.mesh.userData.tinted)a.mesh.material.dispose();
  }
  land=landscape(id);scene.add(land);
  const local=new Map();
  sun.intensity=id===8?1.05:2.1;
  scene.background=new T.Color(skins[id][4]);scene.fog=new T.Fog(skins[id][4],17,60);
  actors.forEach((a,i)=>{
   if(a.mesh)scene.remove(a.mesh);
   a.id=i===6&&unlocked(state,id)?secretId(id):habitats[id][2][i%6];
   if(!local.has(a.id))local.set(a.id,a.id<12?pet(a.id):wildPet(a.id));
   a.mesh=local.get(a.id).clone();scene.add(a.mesh);a.until=0;
  });
  zoom=1;x=z=0;focus=null;
 }
 function resize(){
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;
 }
 resize();addEventListener('resize',resize);
 function move(dx,dy){
  if(!dx&&!dy)return;
  focus=null;
  const scale=14/(innerHeight*zoom);
  x=T.MathUtils.clamp(x+dx*scale,-14,14);
  z=T.MathUtils.clamp(z+dy*scale*2.35,-12,7);
 }
 function centerOn(a){
  // Intersect the camera-to-subject ray with the normal pan plane.
  const pos=a.mesh.position;
  const scale=(camera.position.y-1.16)/(camera.position.y-pos.y-1.24);
  x=pos.x*scale;
  z=camera.position.z+(pos.z-camera.position.z)*scale;
 }
 function draw(t,subject){
  if(subject&&innerHeight<=520&&innerWidth>innerHeight)
   camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.1,innerWidth,innerHeight);
  else if(camera.view?.enabled)camera.clearViewOffset();
  camera.fov=(camera.aspect<.8?47:38)/zoom;camera.updateProjectionMatrix();
  const coords=[];
  glints.visible=false;
  const night=phaseAt(t)>=45&&phaseAt(t)<135;
  const gear=state.gear;
  sun.intensity=night&&!gear.night?.65:area===8?1.05:2.1;
  if(unlocked(state,area)&&actors[6].id<60){
   const a=actors[6];
   scene.remove(a.mesh);if(a.mesh.userData.tinted)a.mesh.material.dispose();a.id=secretId(area);a.mesh=guardian(a.id);a.until=0;scene.add(a.mesh);
  }
  actors.forEach((a,i)=>{
   const [cx,cz]=[[0,0],[-3.4,3.8],[3.6,3.6],[5,-4],[-5.7,-3.3],[8.35,.2],[-8.35,.7]][i];
   const phase=t*(.51+i*.044)+i*2.6;
   a.bonus=i===(Math.floor(t/8)+2)%actors.length;
   const hidden=(night&&i===5)||(i===4&&Math.sin(t*.85)<-.5);
   const reveal=gear.thermal||(night&&gear.night);
   const active=a.until<=t&&(!hidden||reveal||a===subject||a===focus&&t<focusUntil);
   if(!a.mesh.userData.tinted){
    a.mesh.material=a.mesh.material.clone();a.mesh.userData.tinted=true;
   }
   a.mesh.material.emissive.setHex(gear.thermal?0x962c0a:night&&gear.night?0x126641:0);
   if(hidden&&reveal)a.bonus=true;
   a.mesh.visible=a.shadow.visible=active;
   if(!active)return;
   const px=cx+Math.sin(phase)*(i===3?3.5:i>=5?1:1.85),pz=cz+Math.sin(phase*.75)*.97;
   if(a.id>=60)a.mesh.scale.setScalar(1.19);
   const swimming=a.id>=36&&a.id<=41;
   const flying=[24,25,48,49,56].includes(a.id);
   const hop=swimming?.45+.32*Math.sin(phase*2):flying?.78+.46*Math.sin(phase*2):Math.abs(Math.sin(phase*5))*.17;
   a.mesh.position.set(px,hop,pz);a.mesh.rotation.set(0,Math.cos(phase)*.63,.068*Math.sin(phase*5));
   if(a.bonus){
    glints.visible=true;
    glints.position.copy(a.mesh.position);
    glints.children.forEach((star,k)=>{
     const angle=k*1.257+2*t;
     star.position.set(Math.sin(angle)*1.12,1.66+.85*Math.sin(angle*2),Math.cos(angle)*.74);
     star.rotation.y=t*4;
    });
   }
   a.shadow.position.set(px,.028,pz);
  });
  if(subject)centerOn(subject);
  else if(focus&&t<focusUntil&&focus.until<=t)centerOn(focus);
  camera.lookAt(x,1.16,z);camera.updateMatrixWorld();
  actors.forEach(a=>{
   if(!a.mesh.visible)return;
   const v=a.mesh.position.clone();v.y+=1.24;v.project(camera);
   const depth=camera.position.distanceTo(a.mesh.position);
   const radius=innerHeight*.87/(depth*Math.tan(camera.fov*Math.PI/360)*2);
   coords.push({actor:a,depth,x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2,radius});
  });
  renderer.render(scene,camera);
  return coords;
 }
 function photo(p){
  const c=document.createElement('canvas');c.width=c.height=220;
  const r=renderer.getPixelRatio(),side=Math.min(canvas.width,canvas.height,p.radius*3.7*r);
  const sx=T.MathUtils.clamp(p.x*r-side/2,0,canvas.width-side),sy=T.MathUtils.clamp(p.y*r-side/2,0,canvas.height-side);
  c.getContext('2d').drawImage(canvas,sx,sy,side,side,0,0,220,220);
  return c.toDataURL('image/jpeg',.84);
 }
 function locate(id,t){
  const a=actors.find(actor=>actor.id===id&&actor.until<=t);
  if(!a)return false;
  focus=a;focusUntil=t+.9;
  centerOn(a);
  return true;
 }
 return {renderer,setRegion,move,draw,photo,locate,setZoom:v=>zoom=v};
}

export {sculpt,landscape,skins,pet,wildPet,cube,disc,sphere,cone};
