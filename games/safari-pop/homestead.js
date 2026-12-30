import * as T from '../_vendor/three.module.js';
import {sculpt,cube,disc,sphere} from './scene.js';
import {phaseAt,quality,shower} from './ranch.js';

function lodge(theme,slots){
 const paint=[0xff713b,0x12b9ae,0xad6ced][theme];
 const wood=0xb46238,white=0xfff1cc;
 const {part,finish}=sculpt();
 const box=(c,...args)=>part(cube,c,...args);
 part(disc,0xffcf80,0,-.55,0,14.6,.88,9.5);
 part(disc,0x89d757,0,-.2,0,14,.4,9);
 box(white,-6,1.7,-3,2.7,1.75,2);
 for(const side of [-1,1]){
  box(paint,-6+side*1.52,4,-3,1.87,.23,2.52,-side*.44);
  box(wood,-6+side*1.66,1.84,-.99,.64,.74,.1);
  box(0x71dced,-6+side*1.66,1.84,-.9,.51,.6,.08);
  box(white,-6+side*1.66,1.84,-.79,.05,.6,.05);
 }
 box(wood,-6,1.17,-.91,.73,1.22,.12);
 box(paint,-6,1.12,-.77,.6,1.13,.09);
 part(sphere,0xffce39,-5.62,1.09,-.63,.1,.1,.1);
 box(wood,-4.7,4.1,-3,.34,1.21,.38);
 box(white,-4.7,5.25,-3,.42,.18,.46);
 for(let i=0;i<5;i++){
  const x=-1.9+i*2.35;
  for(const z of [-4,2]){
   box(wood,x,.65,z,.125,.68,.12);
   box(i<slots?paint:white,x,1.38,z,.17,.13,.17);
  }
  box(white,x,.79,-4,1.21,.09,.08);
  if(i!==2)box(white,x,.44,2,1.21,.09,.08);
 }
 for(let i=0;i<8;i++){
  const x=i<4?-11:10,z=-4+i%4*2;
  box(wood,x,1,z,.23,1,.23);
  part(sphere,i%2?0x269866:0x50ae48,x,2.5,z,1.3,1.46,1.3);
  part(sphere,paint,x,2.5,z+1.23,.23,.24,.23);
 }
 for(let j=0;j<7;j++)part(disc,white,-6+j*.94,.016,2+j*.82,.64,.04,.48);
 for(let i=0;i<28;i++)part(sphere,i%2?paint:0xffdf53,Math.sin(i*53)*9,.12,3+Math.cos(i*13)*.56,.14,.18,.14);
 return finish();
}

export function homestead(scene,state,animal,sun){
 const home=new T.Group();home.position.z=30;scene.add(home);
 const chamber=sculpt();
 chamber.part(disc,0x286181,6,.22,4,1.16,.45,1.16);
 chamber.part(disc,0x56f7ed,6,.48,4,1,.12,1);
 for(const s of [-1,1])chamber.part(cube,0x215677,6+s*.94,1.38,4,.12,1,.12);
 chamber.part(disc,0x52d3ff,6,2.38,4,1.13,.21,1.13);
 const station=chamber.finish();station.position.z=30;scene.add(station);
 const shell=new T.Mesh(sphere,new T.MeshStandardMaterial({color:0xffedaa,emissive:0x995525}));
 shell.scale.set(.55,.74,.55);scene.add(shell);
 const variants=[null,0xffb919,0x60edff,0xff639b,0x893cff].map((c,i)=>i?new T.MeshStandardMaterial({
  vertexColors:true,emissive:c,emissiveIntensity:.55,metalness:i===1?.54:.15,roughness:.27,flatShading:true
 }):null);
 function style(mesh,id){
  const {form}=quality(state,id);
  if(!mesh.userData.original)mesh.userData.original=mesh.material;
  mesh.material=variants[form]||mesh.userData.original;
 }
 let key='',members=[];
 const sky=new T.Color(0x93dfff),night=new T.Color(0x20265c),sunset=new T.Color(0xff9375);
 const positions=[];
 for(let i=0;i<350;i++)positions.push(110*Math.sin(i*34),4+Math.abs(Math.cos(i*1.81))*72,110*Math.cos(i*34));
 const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3)),new T.PointsMaterial({color:0xfffcde,size:.52,fog:false}));
 scene.add(stars);
 const drops=new T.InstancedMesh(new T.OctahedronGeometry(.088),new T.MeshBasicMaterial({color:0xffdd59}),85);
 drops.frustumCulled=false;scene.add(drops);
 const matrix=new T.Matrix4();
 return function update(p,t,friend){
  shell.visible=!!state.machine;
  shell.position.set(6,1.42+.1*Math.sin(t*3),34);
  const next=[state.theme,state.slots,...state.pen].join('/');
  if(next!==key){
   if(home.children.length)home.children[0].geometry.dispose();
   key=next;home.clear();home.add(lodge(state.theme,state.slots));
   members=state.pen.map(id=>{
    const mesh=animal(id);mesh.scale.setScalar(.78);home.add(mesh);return mesh;
   });
  }
  home.visible=Math.hypot(p.x,p.z-30)<62;
  members.forEach((m,i)=>{
   style(m,state.pen[i]);m.scale.setScalar(quality(state,state.pen[i]).form===5?1.06:.78);
   m.position.set(-1.3+1.95*i,Math.abs(Math.sin(t*3+i))*.12,-.86+Math.sin(t+i*4)*1.3);
   m.rotation.y=.6*Math.sin(t+i);
  });
  if(friend)style(friend,state.buddy);
  variants[3].emissive.setHSL(t*.31%1,1,.5);
  variants[4].emissiveIntensity=.48+Math.sin(t*4)*.25;
  const daylight=Math.cos(phaseAt(t)*Math.PI/90);
  const k=T.MathUtils.smoothstep(daylight,-.44,.44);
  scene.background.copy(night).lerp(sky,k).lerp(sunset,2.55*k*(1-k));
  scene.fog.color.copy(scene.background);
  sun.intensity=.42+1.76*k;
  stars.visible=k<.5;stars.position.set(p.x,0,p.z);
  drops.visible=shower(t);
  if(drops.visible){
   for(let i=0;i<drops.count;i++){
    matrix.makeScale(1,2.6,1).setPosition(p.x+Math.sin(i*4.8)*15,18-(i*7+t*4)%18,p.z+Math.cos(i*3.7)*16);
    drops.setMatrixAt(i,matrix);
   }
   drops.instanceMatrix.needsUpdate=true;
  }
 };
}
