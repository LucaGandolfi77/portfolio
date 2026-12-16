import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';

export function createScene(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#dba886');scene.fog=new THREE.Fog('#dba886',30,65);
 const camera=new THREE.PerspectiveCamera(54,1,.1,100);scene.add(new THREE.HemisphereLight('#fff0d6','#545a42',2.2));const sun=new THREE.DirectionalLight('#ffe0b0',3);sun.position.set(-9,15,9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
 const actor=new THREE.Group();actor.position.set(0,0,8);actor.rotation.y=Math.PI;scene.add(actor);const mat=(color,rough=.8)=>new THREE.MeshStandardMaterial({color,roughness:rough});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.48,4,8),mat('#d5ff58'));torso.position.y=1.05;torso.castShadow=true;actor.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),mat('#bd805e'));head.position.y=1.63;head.castShadow=true;actor.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.245,16,8,0,Math.PI*2,0,Math.PI*.48),mat('#30251f'));hair.position.y=1.7;actor.add(hair);
 const legs=[];for(const x of [-.14,.14]){const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.44,3,7),mat('#253a42'));limb.position.set(x,.43,0);limb.castShadow=true;actor.add(limb);legs.push(limb);}
 const arms=[];for(const x of [-.39,.39]){const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.4,3,7),mat('#d5ff58'));limb.position.set(x,1.05,0);limb.castShadow=true;actor.add(limb);arms.push(limb);}
 let house;new GLTFLoader().load(new URL('../models/casa-scene.glb',import.meta.url).href,g=>{house=g.scene;house.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}if(o.name.includes('Lexel_')||o.name.includes('Sir_'))o.visible=false;});scene.add(house);fallback.visible=false;console.info('Casa Blender caricata',house.children.length);},undefined,e=>console.warn('Casa GLB non caricato',e));
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,90),mat('#75805a'));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
 // Runtime fallback plan, in Three.js Y-up coordinates, keeps rooms visible even if a browser rejects a GLB.
 const fallback=new THREE.Group();scene.add(fallback);const box=(x,y,z,sx,sy,sz,color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;fallback.add(m);return m;};
 box(0,.02,0,14,.18,10,'#c7ae8d');
 const floors=[[-4,-3.3,5,3,'#765c47'],[-4,1.7,5,3,'#8a6c50'],[-4,-1.7,3,2,'#b7a58d'],[0,-.2,1.5,6,'#b7a58d'],[3,1,6,4,'#c9b99d'],[4,4,5,2,'#547064'],[3,-3.4,6,2.7,'#b39877'],[-4,4,5,2,'#956c52']];
 floors.forEach(([x,z,w,d,c])=>box(x,.15,z,w,.16,d,c));
 // Perimeter and low room dividers preserve an open camera view through the entry side.
 box(0,1.25,-4.95,14,2.5,.18,'#d7ad8a');box(-6.95,1.25,0,.18,2.5,10,'#d7ad8a');box(6.95,1.25,0,.18,2.5,10,'#d7ad8a');
 [[-1.3,2.2,.15,4.7],[-5.5,-.1,3,.15],[1,-1.9,.15,2],[0,3.2,.15,3.3]].forEach(([x,z,w,d])=>box(x,.48,z,w,.9,d,'#e1c8a7'));
 // Furniture helps read each interior from the open cutaway.
 box(-4,1,2,.8,1.6,.8,'#31534d');box(4,.9,-3.7,1,1.8,1,'#31534d');box(-4,.55,-3.5,2.2,.5,1.3,'#68482f');box(2.7,.7,.6,2.2,.2,1.2,'#68482f');
 for(let i=0;i<5;i++){box(-5.3+i*.55,.27,7,.46,.5,.5,'#78614a');box(8,.3,-3.4+i*.45,.45,.12,.38,'#a85e49');}
 const keys=new Set();window.addEventListener('keydown',e=>{if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))keys.add(e.key.toLowerCase());});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 let yaw=Math.PI,drag=false,lastX=0;canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointermove',e=>{if(drag){yaw-=(e.clientX-lastX)*.006;lastX=e.clientX;}});
 const touch={};for(const [id,key] of [['up','w'],['down','s'],['left','a'],['right','d']]){const b=document.getElementById(id);if(b){b.onpointerdown=e=>{e.preventDefault();touch[key]=true};b.onpointerup=b.onpointercancel=()=>touch[key]=false;}}
 let elapsed=0,room='VIALETTO';camera.position.set(0,5.5,18);camera.lookAt(0,1.1,8);function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix();}
 function frame(dt){elapsed+=dt;for(const k of Object.keys(touch))touch[k]?keys.add(k):keys.delete(k);let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0),side=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);const moving=!!(f||side);if(moving){const speed=dt*3.1,dx=(Math.sin(yaw)*f+Math.cos(yaw)*side)*speed,dz=(Math.cos(yaw)*f-Math.sin(yaw)*side)*speed;actor.position.x=THREE.MathUtils.clamp(actor.position.x+dx,-13,13);actor.position.z=THREE.MathUtils.clamp(actor.position.z+dz,-12,13);actor.rotation.y=Math.atan2(dx,dz);}
  torso.position.y=1.05+(moving?Math.abs(Math.sin(elapsed*12))*.05:Math.sin(elapsed*2)*.012);legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(elapsed*12+i*Math.PI)*.65:0);arms.forEach((l,i)=>l.rotation.x=moving?Math.sin(elapsed*12+i*Math.PI+Math.PI)*.45:0);
  const desired=new THREE.Vector3(actor.position.x-Math.sin(yaw)*7,5.5,actor.position.z-Math.cos(yaw)*9);camera.position.lerp(desired,1-Math.exp(-dt*3));camera.lookAt(actor.position.x,1.1,actor.position.z);
  let roomNow=actor.position.z>5?'VIALETTO':actor.position.z< -5?(actor.position.x<0?'GIARDINO':'ORTO'):actor.position.x<-4?(actor.position.z>0?'CAMERA SIR':'CAMERA LEXEL'):actor.position.x>3?(actor.position.z>1?'SALA SPORT':actor.position.z< -2?'CUCINA':'SALONE'):'CORRIDOIO';if(roomNow!==room){room=roomNow;document.querySelector('#roomName').textContent=room;document.querySelector('#mapLabel').textContent=room;}
  renderer.render(scene,camera);
 }
 resize();let prev=performance.now();function loop(now){frame(Math.min((now-prev)/1000,.05));prev=now;requestAnimationFrame(loop)}requestAnimationFrame(loop);window.addEventListener('resize',resize);
 return {resize};
}
