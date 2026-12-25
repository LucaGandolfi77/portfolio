import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';

// Tileable grain projected in metres, independent of the Blender cube UV atlas.
function surfaces(){
 const maps=new Map();
 let seed=127;
 const random=()=> (seed=seed*16807%2147483647)/2147483647;
 function texture(kind){
  if(maps.has(kind))return maps.get(kind);
  const el=document.createElement('canvas');
  el.width=el.height=512;
  const ctx=el.getContext('2d');
  ctx.fillStyle='#eee';ctx.fillRect(0,0,512,512);
  if(kind==='wood'||kind==='stone'){
   const h=kind==='wood'?32:128,w=kind==='wood'?256:128;
   for(let y=0;y<512;y+=h)for(let x=-(y/h%2)*(w-h);x<512;x+=w){
    ctx.fillStyle='rgba(60,29,13,'+random()*.24+')';
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle='#52382377';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
    if(kind==='wood')for(let i=0;i<45;i++){
     ctx.fillStyle='#7237111f';ctx.fillRect(x+random()*140,y+random()*h,random()*110,1);
    }
   }
  }
  for(let i=0;i<45000;i++){
   ctx.fillStyle=i%2?'#ffffff33':kind==='grass'?'#26190932':'#26190917';
   ctx.fillRect(random()*512,random()*512,1+random()*2,kind==='grass'?random()*7:1.5);
  }
  const map=new THREE.CanvasTexture(el);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  maps.set(kind,map);return map;
 }
 return o=>{
  const name=o.name.toLowerCase(),m=o.material;
  const kind=name.startsWith('terreno')?'grass':/^(muro|tramezzo)/.test(name)?'plaster':
   /^(pavimento|vialetto|passaggio|terrazza)/.test(name)?(m.name==='noce caldo'?'wood':'stone'):null;
  if(!kind)return;
  const map=texture(kind);
  o.material=m.clone();o.material.map=map;o.material.bumpMap=map;o.material.bumpScale=.009;
  const {position,normal}=o.geometry.attributes,uv=[];
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   uv.push((Math.abs(normal.getX(i))>.7?z:x)/3,(Math.abs(normal.getY(i))>.7?z:y)/3);
  }
  o.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 };
}

export function createScene(canvas,{done=[],character='LEXEL',furniture=[],artworks=[],wallColors={},cracksFixed=[],lightMode='day'}={}){
 const mobile=matchMedia('(pointer:coarse)').matches,renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobile?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene(),finish=surfaces();
 scene.fog=new THREE.FogExp2('#ffcfac',.028);
 const sky=document.createElement('canvas');sky.width=2;sky.height=256;
 const ctx=sky.getContext('2d'),wash=ctx.createLinearGradient(0,0,0,256);
 wash.addColorStop(0,'#618abe');wash.addColorStop(.14,'#ec94a3');wash.addColorStop(.32,'#ffdb98');wash.addColorStop(1,'#ffebc1');
 ctx.fillStyle=wash;ctx.fillRect(0,0,2,256);
 const skyTexture=new THREE.CanvasTexture(sky);skyTexture.colorSpace=THREE.SRGBColorSpace;scene.background=skyTexture;
 const camera=new THREE.PerspectiveCamera(54,1,.1,100),hemi=new THREE.HemisphereLight('#fff1dc','#515d4c',1.55);scene.add(hemi);const sun=new THREE.DirectionalLight('#ffe5c4',2.1);sun.position.set(-12,12,8);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);sun.shadow.camera.left=-16;sun.shadow.camera.right=16;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-16;sun.shadow.bias=-.0002;sun.shadow.normalBias=.025;scene.add(sun);const fillLights=[];for(const [x,z,color,intensity] of [[3,1,'#ffd7a3',.42],[3,-4,'#e5f4c2',.26],[-4,-2,'#ffd4ad',.3]]){const fill=new THREE.PointLight(color,intensity,9,2);fill.position.set(x,2.4,z);scene.add(fill);fillLights.push({light:fill,intensity});}
 function applyLightMode(mode){lightMode=mode;const settings={day:{sky:skyTexture,sun:'#ffe5c4',sunI:2.1,hemi:'#fff1dc',ground:'#515d4c',hemiI:1.55,fog:'#ffcfac',exposure:.92,fill:1},sunset:{sky:'#c98572',sun:'#ffad75',sunI:1.2,hemi:'#ffd5ae',ground:'#544348',hemiI:1.05,fog:'#d5917d',exposure:.9,fill:1.15},night:{sky:'#172136',sun:'#8295c4',sunI:.38,hemi:'#9aafd6',ground:'#232b39',hemiI:.72,fog:'#28324a',exposure:.83,fill:1.9}}[mode]||null;if(!settings)return;scene.background=settings.sky;sun.color.set(settings.sun);sun.intensity=settings.sunI;hemi.color.set(settings.hemi);hemi.groundColor.set(settings.ground);hemi.intensity=settings.hemiI;scene.fog.color.set(settings.fog);renderer.toneMappingExposure=settings.exposure;for(const fill of fillLights)fill.light.intensity=fill.intensity*settings.fill;}
 applyLightMode(lightMode);window.addEventListener('casa:light-mode',e=>applyLightMode(e.detail?.mode||'day'));
 const actor=new THREE.Group();actor.position.set(0,0,8);actor.rotation.y=Math.PI;scene.add(actor);const mat=(color,rough=.8)=>new THREE.MeshStandardMaterial({color,roughness:rough});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.48,4,8),mat('#d5ff58'));torso.position.y=1.05;torso.castShadow=true;actor.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),mat('#bd805e'));head.position.y=1.63;head.castShadow=true;actor.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.245,16,8,0,Math.PI*2,0,Math.PI*.48),mat('#30251f'));hair.position.y=1.7;actor.add(hair);
 const legs=[];for(const x of [-.14,.14]){const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.44,3,7),mat('#253a42'));limb.position.set(x,.43,0);limb.castShadow=true;actor.add(limb);legs.push(limb);}
 const arms=[];for(const x of [-.39,.39]){const limb=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.4,3,7),mat('#d5ff58'));limb.position.set(x,1.05,0);limb.castShadow=true;actor.add(limb);arms.push(limb);}
 const characterParts=[];actor.traverse(o=>{if(o.isMesh)characterParts.push(o);});const playerModels={};let selectedCharacter=character;function selectCharacter(){for(const [name,model] of Object.entries(playerModels))model.visible=name===selectedCharacter;if(Object.keys(playerModels).length)characterParts.forEach(o=>o.visible=false);}
 window.addEventListener('casa:character-change',e=>{selectedCharacter=e.detail?.character||selectedCharacter;selectCharacter();});
 const furnitureRoot=new THREE.Group();furnitureRoot.name='Mobili posizionati';scene.add(furnitureRoot);const artworkRoot=new THREE.Group();artworkRoot.name='Quadri e graffiti';scene.add(artworkRoot);const furniturePrefabs={},placedFurniture=[],placedArtworks=new Map();let editorMode=null,selectedFurniture=null,preview=null,selectedArtwork=null,editingArtwork=null,artPreview=null,artWallHit=null,paintColor='#f2e7d4';const repairedCracks=new Set(cracksFixed),crackMeshes=new Map(),paintMeshes=[];const raycaster=new THREE.Raycaster(),pointerNdc=new THREE.Vector2(),placementPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-.24),floorPoint=new THREE.Vector3();
 const editorHud=document.getElementById('editorHud'),editorHint=document.getElementById('editorHint'),rotateButton=document.getElementById('rotateFurnitureBtn'),placeButton=document.getElementById('placeFurnitureBtn');
 function applyFurnitureFinish(object,finish){if(!object)return;const tint=finish?new THREE.Color(finish):null;object.traverse(node=>{if(!node.isMesh)return;if(!node.userData.finishBase)node.userData.finishBase=Array.isArray(node.material)?node.material.map(material=>material.clone()):node.material.clone();const base=node.userData.finishBase;const recolor=material=>{const copy=material.clone();if(tint&&copy.color)copy.color.copy(material.color).lerp(tint,.48);return copy;};node.material=Array.isArray(base)?base.map(recolor):recolor(base);});}
 function freshFurniture(id,finish=null){const template=furniturePrefabs[id];if(!template)return null;const clone=template.clone(true);clone.visible=true;clone.traverse(o=>{o.visible=true;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});if(finish)applyFurnitureFinish(clone,finish);return clone;}
 function artQuaternion(normal,rotation=0){const n=normal.clone().normalize(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),n);return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),rotation||0));}
 function artworkMaterial(mesh,item,transparent=false){const material=new THREE.MeshBasicMaterial({color:'#ffffff',side:THREE.DoubleSide,transparent,depthWrite:!transparent,polygonOffset:true,polygonOffsetFactor:-1});mesh.material=material;mesh.userData.artMaterial=material;const image=new Image();image.onload=()=>{const texture=new THREE.Texture(image);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;material.map=texture;material.needsUpdate=true;};image.src=item.image;}
 function createArtworkObject(item){
  let group=item.type==='frame'?freshFurniture('quadro'):null;
  if(!group)group=new THREE.Group();
  if(item.type==='graffiti'){
   const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.62,1.08),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));mesh.position.z=.012;group.add(mesh);group.userData.artGeometry=mesh.geometry;artworkMaterial(mesh,item,true);
  }else{
   let canvasMesh=null;group.traverse(object=>{if(object.isMesh&&object.name.toLowerCase().includes('catalog_quadro_canvas'))canvasMesh=object;});
   if(!canvasMesh){
    const wood=new THREE.MeshStandardMaterial({color:'#78502b',roughness:.6}),paper=new THREE.MeshStandardMaterial({color:'#f7f0dc',side:THREE.DoubleSide});
    for(const [x,y,w,h] of [[0,.56,1.52,.1],[0,-.56,1.52,.1],[-.71,0,.1,1.2],[.71,0,.1,1.2]]){const rail=new THREE.Mesh(new THREE.BoxGeometry(w,h,.09),wood);rail.position.set(x,y,-.035);group.add(rail);}
    canvasMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.28,.96),paper);canvasMesh.position.z=.016;group.add(canvasMesh);
   }
   artworkMaterial(canvasMesh,item,false);
  }
  group.userData.artId=item.id;group.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});return group;
 }
 function disposeArtwork(object){if(!object)return;object.traverse(node=>{node.userData.artMaterial?.map?.dispose();node.userData.artMaterial?.dispose();if(node.userData.artGeometry)node.userData.artGeometry.dispose();});}
 function addPlacedArtwork(item){if(!item?.image||!Array.isArray(item.position)||!Array.isArray(item.normal))return;const object=createArtworkObject(item);object.position.fromArray(item.position);object.quaternion.copy(artQuaternion(new THREE.Vector3(...item.normal),item.rotation||0));object.userData.artId=item.id;artworkRoot.add(object);placedArtworks.set(item.id,object);}
 function removePlacedArtwork(id){const object=placedArtworks.get(id);if(!object)return;artworkRoot.remove(object);disposeArtwork(object);placedArtworks.delete(id);}
 const plan=new THREE.OrthographicCamera(-8,8,6,-6,.1,80);
 const grid=new THREE.GridHelper(14,28,0xfffadb,0xfffadb);
 grid.scale.z=10/14;grid.position.y=.235;grid.material.transparent=true;grid.material.opacity=.32;
 grid.visible=false;scene.add(grid);
 const removeButton=document.querySelector('#removeItem');
 let editing=null,pendingIndex,pendingArtwork=null,artRotation=0;
 function fitPlan(){
  const flat=editorMode==='furniture',aspect=camera.aspect;
  const half=Math.max(7.7/aspect,6.6*canvas.clientHeight/Math.max(100,canvas.clientHeight-85));
  plan.left=-half*aspect;plan.right=-plan.left;plan.top=half;plan.bottom=-half;
  plan.position.set(0,20,flat?.001:13);plan.lookAt(0,0,0);
  plan.updateProjectionMatrix();plan.updateMatrixWorld();
 }
 const footprint=o=>new THREE.Box3().setFromObject(o);
 function overlaps(a,b){
  return a.min.x<b.max.x&&a.max.x>b.min.x&&a.min.z<b.max.z&&a.max.z>b.min.z;
 }
 function validate(){
  const box=footprint(preview);
  const blocked=box.min.x< -6.86||box.max.x>6.86||box.min.z< -4.86||box.max.z>4.95||
   paintMeshes.some(o=>overlaps(box,footprint(o)))||
   placedFurniture.some(item=>item!==editing&&(item.id==='tappeto')===(selectedFurniture==='tappeto')&&overlaps(box,footprint(item.object)));
  placeButton.disabled=blocked;
  editorHint.textContent=blocked?'Spazio occupato · sposta il mobile':'Clicca o trascina · R ruota · Invio posiziona · '+Math.round(preview.rotation.y*180/Math.PI)+'°';
  preview.traverse(o=>{if(o.isMesh)o.material.emissive.set(blocked?'#ff2615':'#88db32')});
 }
 function updatePreviewPosition(e){
  if(!preview)return;
  const rect=canvas.getBoundingClientRect();
  pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  raycaster.setFromCamera(pointerNdc,plan);
  if(raycaster.ray.intersectPlane(placementPlane,floorPoint)){
   preview.position.set(Math.round(floorPoint.x*10)/10,.24,Math.round(floorPoint.z*10)/10);
   validate();
  }
 }
 function setEditorMode(mode,index){
  if(preview){
   furnitureRoot.remove(preview);
   preview.traverse(o=>{if(o.isMesh)o.material.dispose()});
   preview=null;
  }
  if(artPreview){artworkRoot.remove(artPreview);disposeArtwork(artPreview);artPreview=null;}
  if(editing)editing.object.visible=true;
  if(editingArtwork)editingArtwork.visible=true;
  editingArtwork=null;artWallHit=null;
  pendingIndex=index;editing=mode==='furniture'?placedFurniture[index]||null:null;
  if(mode==='art-place'){
   selectedArtwork=pendingArtwork;pendingArtwork=null;editingArtwork=placedArtworks.get(selectedArtwork?.id)||null;
   artRotation=selectedArtwork?.rotation||0;
   if(editingArtwork)editingArtwork.visible=false;
  }else selectedArtwork=null;
  editorMode=mode||null;
  const placing=mode==='furniture',placingArt=mode==='art-place';
  actor.visible=!editorMode;grid.visible=placing;
  document.body.classList.toggle('editor-active',!!editorMode);
  editorHud.hidden=!editorMode;
  rotateButton.hidden=placeButton.hidden=!(placing||placingArt);
  placeButton.textContent=placingArt?'✓ APPENDI':'✓ POSIZIONA';
  removeButton.hidden=!editing||placingArt;
  editorHint.textContent=placing?'Caricamento…':placingArt?'Clicca o tocca una parete per scegliere la posizione':mode==='paint'?'Clicca o tocca una parete da dipingere':'Clicca o tocca le crepe da riparare';
  fitPlan();
  if(placingArt){
   if(!selectedArtwork){setEditorMode(null);return;}
   artPreview=createArtworkObject(selectedArtwork);artPreview.visible=false;artPreview.userData.artPreview=true;artworkRoot.add(artPreview);placeButton.disabled=true;rotateButton.disabled=true;
   return;
  }
  if(!placing)return;
  preview=freshFurniture(selectedFurniture,editing?.finish);
  placeButton.disabled=true;
  if(!preview)return;
  if(editing)editing.object.visible=false;
  preview.traverse(o=>{
   if(!o.isMesh)return;
   o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.8;
   o.material.emissiveIntensity=.45;
  });
  rotateButton.disabled=false;preview.position.set(editing?.x??3,.24,editing?.z??0);
  preview.rotation.y=editing?.rotation||0;
  furnitureRoot.add(preview);validate();
 }
 function emitFurniture(){
  updateBounds();
  const items=placedFurniture.map(({id,x,z,rotation,finish})=>({id,x,z,rotation,finish:finish||null}));
  window.dispatchEvent(new CustomEvent('casa:furniture-updated',{detail:{furniture:items}}));
 }
 removeButton.onclick=()=>{
  if(!editing)return;
  furnitureRoot.remove(editing.object);placedFurniture.splice(placedFurniture.indexOf(editing),1);
  setEditorMode(null);emitFurniture();
 };
 placeButton.onclick=()=>{
  if(editorMode==='art-place'){
   if(!artPreview||!selectedArtwork||!artWallHit||placeButton.disabled)return;
   const placed={id:selectedArtwork.id,title:selectedArtwork.title,type:selectedArtwork.type,image:selectedArtwork.image,position:artPreview.position.toArray(),normal:artWallHit.normal.toArray(),rotation:artRotation,wall:artWallHit.object.name};
   if(editingArtwork){artworkRoot.remove(editingArtwork);disposeArtwork(editingArtwork);}
   artPreview.userData.artId=placed.id;artPreview.visible=true;placedArtworks.set(placed.id,artPreview);artPreview=null;
   setEditorMode(null);window.dispatchEvent(new CustomEvent('casa:artwork-placed',{detail:placed}));return;
  }
  if(!preview||placeButton.disabled)return;
  const item={id:selectedFurniture,x:preview.position.x,z:preview.position.z,rotation:preview.rotation.y,finish:editing?.finish||null};
  const object=editing?.object||freshFurniture(item.id,item.finish);
  object.position.copy(preview.position);object.rotation.y=item.rotation;
  if(editing)Object.assign(editing,item);
  else {furnitureRoot.add(object);placedFurniture.push({...item,object});}
  setEditorMode(null);emitFurniture();
  window.dispatchEvent(new CustomEvent('casa:furniture-placed',{detail:item}));
 };
 rotateButton.onclick=()=>{
  if(editorMode==='art-place'&&artPreview&&artWallHit){artRotation=(artRotation+Math.PI/4)%(Math.PI*2);artPreview.quaternion.copy(artQuaternion(artWallHit.normal,artRotation));return;}
  if(!preview)return;
  preview.rotation.y=(preview.rotation.y+Math.PI/2)%(Math.PI*2);validate();
 };
 window.addEventListener('casa:catalog-select',e=>{selectedFurniture=e.detail.id;setEditorMode('furniture',e.detail.index)});
 window.addEventListener('casa:furniture-finish',e=>{const item=placedFurniture[e.detail?.index];if(!item)return;item.finish=e.detail.color;applyFurnitureFinish(item.object,item.finish);emitFurniture();});
 window.addEventListener('casa:art-place-start',e=>{pendingArtwork=e.detail?.artwork||null;setEditorMode('art-place')});
 window.addEventListener('casa:artwork-removed',e=>removePlacedArtwork(e.detail?.id));
 window.addEventListener('casa:artwork-changed',e=>{const item=e.detail?.artwork;if(!item)return;const old=placedArtworks.get(item.id);if(!old)return;const position=old.position.toArray(),normal=new THREE.Vector3(0,0,1).applyQuaternion(old.quaternion),rotation=item.rotation||0;removePlacedArtwork(item.id);if(item.image&&Array.isArray(item.position)&&Array.isArray(item.normal))addPlacedArtwork(item);else{item.position=position;item.normal=normal.toArray();item.rotation=rotation;addPlacedArtwork(item);}});
 window.addEventListener('casa:editor-mode',e=>setEditorMode(e.detail.mode));
 window.addEventListener('casa:editor-cancel',()=>setEditorMode(null));
 window.addEventListener('casa:paint-color',e=>{paintColor=e.detail.color;setEditorMode('paint')});
 const missionProps=new Map(),restoredProps=new Map();
 let house;new GLTFLoader().load(new URL('../models/casa-scene.glb',import.meta.url).href,g=>{house=g.scene;const pieces={LEXEL:[],SIR:[]},catalog={};house.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;finish(o);const name=o.name.toLowerCase();for(const id of ['LEXEL','SIR'])if(name.startsWith(id.toLowerCase()+'_')){pieces[id].push(o);o.visible=false;}if(name.startsWith('catalog_')){const id=name.split('_')[1];(catalog[id]||= []).push(o);o.visible=false;}if(name.startsWith('crack_')){const id=name.split('_')[1];(crackMeshes.get(id)||crackMeshes.set(id,[]).get(id)).push(o);o.visible=!repairedCracks.has(id);}if(name.startsWith('muro')||name.startsWith('tramezzo')){paintMeshes.push(o);const color=wallColors[o.name];if(color){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.color.set(color);}}});house.traverse(o=>{if(!o.isMesh)return;const name=o.name.toUpperCase(),broken=name.match(/^MISSION_(M\d{2})_/),restored=name.match(/^RESTORED_(M\d{2})_/);if(broken){const id=broken[1];(missionProps.get(id)||missionProps.set(id,[]).get(id)).push(o);o.visible=!doneIds.has(id);}if(restored){const id=restored[1];(restoredProps.get(id)||restoredProps.set(id,[]).get(id)).push(o);o.visible=doneIds.has(id);}});for(const [id,nodes] of Object.entries(pieces)){if(!nodes.length)continue;const model=new THREE.Group();model.name=`Player_${id}`;for(const node of nodes){const piece=node.clone(true);piece.visible=true;piece.position.x-=id==='SIR'?1.8:0;if(/_(braccio|gamba)/i.test(piece.name)){
 const arm=piece.name.includes('braccio'),side=Math.sign(piece.position.x);
 const pivot=new THREE.Group();
 pivot.position.set(side*(arm?.25:.104),arm?1.34:.86,0);
 piece.position.sub(pivot.position);pivot.add(piece);model.add(pivot);
 pivot.userData.swing=side*(arm?-.38:.52);
 }else model.add(piece);}actor.add(model);playerModels[id]=model;}for(const [id,nodes] of Object.entries(catalog)){const template=new THREE.Group();template.name=`Catalog_${id}`;for(const node of nodes){const piece=node.clone(true);piece.visible=true;template.add(piece);}furniturePrefabs[id]=template;}for(const item of furniture){const object=freshFurniture(item.id,item.finish);if(!object)continue;object.position.set(item.x,.24,item.z);object.rotation.y=item.rotation||0;furnitureRoot.add(object);placedFurniture.push({...item,rotation:item.rotation||0,object});}for(const item of artworks)addPlacedArtwork(item);scene.add(house);updateBounds();fallback.visible=false;selectCharacter();if(editorMode==='furniture')setEditorMode('furniture',pendingIndex);beginGameIntro();console.info('Casa Blender caricata',house.children.length,'catalogo',Object.keys(furniturePrefabs).length,'opere',placedArtworks.size);},undefined,e=>{console.warn('Casa GLB non caricato',e);beginGameIntro();});
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,90),mat('#75805a'));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
 // Runtime fallback plan, in Three.js Y-up coordinates, keeps rooms visible even if a browser rejects a GLB.
 const fallback=new THREE.Group();scene.add(fallback);const box=(x,y,z,sx,sy,sz,color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;fallback.add(m);return m;};
 box(0,.02,0,14,.18,10,'#c7ae8d');
 const floors=[[-4,-3.3,5,3,'#765c47'],[-4,1.7,5,3,'#8a6c50'],[-4,-1.7,3,2,'#b7a58d'],[0,-.2,1.5,6,'#b7a58d'],[3,1,6,4,'#c9b99d'],[4,4,5,2,'#547064'],[3,-3.4,6,2.7,'#b39877'],[-4,4,5,2,'#956c52']];
 floors.forEach(([x,z,w,d,c])=>box(x,.15,z,w,.16,d,c));
 // Perimeter and low room dividers preserve an open camera view through the entry side.
 box(0,1.25,-4.95,14,2.5,.18,'#d7ad8a');box(-6.95,1.25,0,.18,2.5,10,'#d7ad8a');box(6.95,1.25,0,.18,2.5,10,'#d7ad8a');
 [[-1.3,2.2,.15,4.7],[-5.5,-.1,3,.15],[1,-1.9,.15,2],[0,3.2,.15,3.3]].forEach(([x,z,w,d])=>box(x,.48,z,w,.9,d,'#e1c8a7'));
 // Cache bounds once per layout change. Keep an exit if a saved item encloses the player.
 let obstacles=[];
 function updateBounds(){
  obstacles=[...paintMeshes,...placedFurniture.filter(item=>item.id!=='tappeto').map(item=>item.object)]
    .map(o=>footprint(o).expandByScalar(.19));
 }
 function walk(axis,step){
  const pos=actor.position,old=pos[axis];
  const inside=b=>pos.x>b.min.x&&pos.x<b.max.x&&pos.z>b.min.z&&pos.z<b.max.z;
  pos[axis]=THREE.MathUtils.clamp(old+step,-13,13);
  for(const box of obstacles){
   if(inside(box)&&(old<=box.min[axis]||old>=box.max[axis])){pos[axis]=old;break;}
  }
 }
 const keys=new Set(),doneIds=new Set(done);window.addEventListener('casa:mission-completed',e=>{const id=e.detail?.missionId;if(!id)return;doneIds.add(id);for(const object of missionProps.get(id)||[])object.visible=false;for(const object of restoredProps.get(id)||[])object.visible=true;});
 const interactButton=document.getElementById('interactBtn'),interactLabel=document.getElementById('interactLabel'),contextPrompt=document.getElementById('contextPrompt'),contextText=document.getElementById('contextText'),promptKey=document.getElementById('promptKey');if(promptKey&&mobile)promptKey.textContent='TOCCA';
 const interactables=[
  ['M01','Sistema la camera di Sir',-4,-2],['M02','Cambia il mobile del bagno',-5,1.4],['M03','Riordina la sala sport',4,-4],['M04','Aggiusta il frigorifero',5,4],['M05','Pulisci il vialetto',0,-7],['M06','Raccogli le mattonelle rotte',8,4],['M07','Porta via la legna',-8,-1],['M08','Svuota la soffitta',-4,-4],['M09','Vendi i ferrivecchi',7,2],['M10','Vendi i fumetti',-4,3.7],['M11','Vendi i mobili antichi',-3,-4],['M12','Strappa le erbacce',-5,7],['M13','Pulisci le tapparelle',-6,1],['M14','Imbianca il corridoio',0,0],['M15','Stucca le crepe',2,0],['M16','Cambia i battiscopa',-1,0],['M17','Installa le telecamere',7,6],['M18','Lucida i lampadari',3,-1]
 ].map(([missionId,label,x,z])=>({missionId,label,position:new THREE.Vector3(x,0,z)}));let nearby=null;
 function useNearby(){if(!editorMode&&nearby)window.dispatchEvent(new CustomEvent('casa:interact',{detail:{missionId:nearby.missionId}}));}
 function raycastAt(e,objects){const r=canvas.getBoundingClientRect();pointerNdc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointerNdc,plan);return raycaster.intersectObjects(objects,false);}
 function updateArtworkPreview(e){
  if(!artPreview)return;
  const normalMatrix=new THREE.Matrix3();
  const hit=raycastAt(e,paintMeshes).find(item=>{if(!item.face)return false;normalMatrix.getNormalMatrix(item.object.matrixWorld);return Math.abs(item.face.normal.clone().applyNormalMatrix(normalMatrix).normalize().y)<.35;});
  if(!hit){artWallHit=null;artPreview.visible=false;placeButton.disabled=true;rotateButton.disabled=true;editorHint.textContent='Clicca o tocca una parete verticale';return;}
  normalMatrix.getNormalMatrix(hit.object.matrixWorld);
  const normal=hit.face.normal.clone().applyNormalMatrix(normalMatrix).normalize();
  artWallHit={object:hit.object,normal};artPreview.position.copy(hit.point).addScaledVector(normal,.045);artPreview.quaternion.copy(artQuaternion(normal,artRotation));artPreview.visible=true;placeButton.disabled=false;rotateButton.disabled=false;editorHint.textContent=`${selectedArtwork?.type==='graffiti'?'GRAFFITO':'QUADRO'} · ${hit.object.name.toUpperCase()} · R RUOTA · INVIO APPENDI`;
 }
 function paintWall(e){const hit=raycastAt(e,paintMeshes)[0];if(!hit)return;const wall=hit.object;wall.material=Array.isArray(wall.material)?wall.material.map(m=>m.clone()):wall.material.clone();for(const m of(Array.isArray(wall.material)?wall.material:[wall.material]))m.color.set(paintColor);window.dispatchEvent(new CustomEvent('casa:wall-painted',{detail:{name:wall.name,color:paintColor}}));}
 function repairCrack(e){const objects=[...crackMeshes.values()].flat().filter(o=>o.visible);const hit=raycastAt(e,[...objects,...paintMeshes])[0];if(!hit)return;let best=null,bestDistance=2.2;for(const [id,pieces] of crackMeshes){if(repairedCracks.has(id))continue;const center=new THREE.Vector3();let count=0;for(const piece of pieces){const point=new THREE.Vector3();piece.getWorldPosition(point);center.add(point);count++;}if(!count)continue;center.divideScalar(count);const distance=center.distanceTo(hit.point);if(distance<bestDistance){bestDistance=distance;best=id;}}if(!best)return;repairedCracks.add(best);crackMeshes.get(best).forEach(o=>o.visible=false);window.dispatchEvent(new CustomEvent('casa:crack-repaired',{detail:{id:best,count:repairedCracks.size}}));}
 let yaw=Math.PI,drag=false,lastX=0,cameraDistance=5.4,introActive=false,introElapsed=0,introFrom=null,introLookFrom=null;
 const introOverlay=document.getElementById('gameIntro'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function beginGameIntro(){
  if(reducedMotion){if(introOverlay)introOverlay.hidden=true;return;}
  introActive=true;introElapsed=0;introFrom=new THREE.Vector3(actor.position.x,7.8,actor.position.z+13.8);introLookFrom=new THREE.Vector3(actor.position.x,1.1,actor.position.z+.4);camera.position.copy(introFrom);camera.lookAt(introLookFrom);introOverlay?.classList.add('is-revealing');
 }
 const textEntryTarget=target=>target instanceof Element&&target.closest('input,textarea,select,[contenteditable="true"]');
 const gameplayOverlayOpen=()=>document.getElementById('drawer')?.classList.contains('open')||!document.getElementById('artModal')?.hidden||!document.getElementById('minigameModal')?.hidden;
 canvas.addEventListener('pointerdown',e=>{
  if(editorMode){if(e.button!==0)return;e.preventDefault();canvas.focus({preventScroll:true});if(editorMode==='furniture')updatePreviewPosition(e);else if(editorMode==='art-place')updateArtworkPreview(e);else if(editorMode==='paint')paintWall(e);else if(editorMode==='repair')repairCrack(e);return;}
  if(gameplayOverlayOpen()||(e.button!==0&&e.button!==2))return;
  e.preventDefault();canvas.focus({preventScroll:true});drag=true;lastX=e.clientX;document.body.classList.add('camera-dragging');canvas.setPointerCapture(e.pointerId);
 });
 const stopCameraDrag=()=>{drag=false;document.body.classList.remove('camera-dragging');};canvas.addEventListener('pointerup',stopCameraDrag);canvas.addEventListener('pointercancel',stopCameraDrag);
 canvas.addEventListener('pointermove',e=>{if(editorMode==='furniture'&&e.buttons&1)updatePreviewPosition(e);else if(editorMode==='art-place')updateArtworkPreview(e);else if(drag){yaw-=(e.clientX-lastX)*.006;lastX=e.clientX;}});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{if(editorMode||gameplayOverlayOpen())return;e.preventDefault();cameraDistance=THREE.MathUtils.clamp(cameraDistance+Math.sign(e.deltaY)*.45,3.8,9);},{passive:false});
 contextPrompt?.addEventListener('click',useNearby);contextPrompt?.style.setProperty('pointer-events','auto');contextPrompt?.style.setProperty('cursor','pointer');
 interactButton?.addEventListener('click',useNearby);window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&editorMode){window.dispatchEvent(new Event('casa:editor-cancel'));return;}
  if(editorMode){if(!textEntryTarget(e.target)&&!e.repeat&&e.key.toLowerCase()==='r'&&(editorMode==='furniture'||editorMode==='art-place'))rotateButton.click();if(!textEntryTarget(e.target)&&!e.repeat&&e.key==='Enter'&&(editorMode==='furniture'||editorMode==='art-place'))placeButton.click();return;}
  if(gameplayOverlayOpen()||textEntryTarget(e.target))return;
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())){keys.add(e.key.toLowerCase());e.preventDefault();}
  if(e.key.toLowerCase()==='e'&&nearby){e.preventDefault();useNearby();}
 });window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 const stick=document.getElementById('moveStick'),thumb=document.getElementById('stickThumb');let stickAxis={x:0,y:0};function moveStick(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,rad=r.width*.31;let x=(e.clientX-cx)/rad,y=(e.clientY-cy)/rad,len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}stickAxis={x,y};thumb.style.transform=`translate(${x*rad}px, ${y*rad}px)`;}stick?.addEventListener('pointerdown',e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);moveStick(e)});stick?.addEventListener('pointermove',e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)});const resetStick=()=>{stickAxis={x:0,y:0};if(thumb)thumb.style.transform='translate(0,0)'};stick?.addEventListener('pointerup',resetStick);stick?.addEventListener('pointercancel',resetStick);window.addEventListener('blur',()=>{resetStick();keys.clear();drag=false});
 window.addEventListener('blur',stopCameraDrag);
 document.getElementById('cancelEditorBtn')?.addEventListener('click',()=>window.dispatchEvent(new Event('casa:editor-cancel')));
 let elapsed=0,room='VIALETTO';camera.position.set(0,7.8,21.8);camera.lookAt(0,1.1,8.4);function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix();fitPlan();}
 function frame(dt){if(editorMode){keys.clear();resetStick();renderer.render(scene,plan);return;}if(gameplayOverlayOpen()){keys.clear();resetStick();renderer.render(scene,camera);return;}elapsed+=dt;let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-stickAxis.y,side=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+stickAxis.x;const mag=Math.hypot(f,side);if(mag>1){f/=mag;side/=mag;}const moving=!!(f||side)&&!introActive;if(introActive){keys.clear();resetStick();introElapsed+=dt;}if(moving){const speed=dt*3.1,dx=(Math.sin(yaw)*f-Math.cos(yaw)*side)*speed,dz=(Math.cos(yaw)*f+Math.sin(yaw)*side)*speed;walk('x',dx);walk('z',dz);actor.rotation.y=Math.atan2(dx,dz);}
  torso.position.y=1.05+(moving?Math.abs(Math.sin(elapsed*12))*.05:Math.sin(elapsed*2)*.012);legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(elapsed*12+i*Math.PI)*.65:0);arms.forEach((l,i)=>l.rotation.x=moving?Math.sin(elapsed*12+i*Math.PI+Math.PI)*.45:0);for(const model of Object.values(playerModels)){model.position.y=moving?Math.abs(Math.sin(elapsed*12))*.035:Math.sin(elapsed*2)*.008;for(const joint of model.children)if(joint.userData.swing)joint.rotation.x=moving?Math.sin(elapsed*10)*joint.userData.swing:0;}
  actor.position.y=Math.abs(actor.position.x)<7&&Math.abs(actor.position.z)<5?.22:
    Math.abs(actor.position.x)<1.32&&actor.position.z>5||Math.abs(actor.position.x)<7&&actor.position.z< -5&&actor.position.z> -9?.1:-.055;
  const desired=new THREE.Vector3(actor.position.x-Math.sin(yaw)*cameraDistance,2+cameraDistance*.287,actor.position.z-Math.cos(yaw)*cameraDistance);if(introActive){const t=Math.min(1,introElapsed/1.9),ease=1-Math.pow(1-t,3);camera.position.lerpVectors(introFrom,desired,ease);const focus=new THREE.Vector3(actor.position.x,1.54,actor.position.z);focus.lerpVectors(introLookFrom,focus,ease);camera.lookAt(focus);if(t>=1){introActive=false;if(introOverlay)window.setTimeout(()=>{introOverlay.hidden=true;},180);}}else{camera.position.lerp(desired,1-Math.exp(-dt*3));camera.lookAt(actor.position.x,1.54,actor.position.z);}
  const {x,z}=actor.position;
  const roomNow=z>5?(x< -3&&x> -7&&z<8.5?'ORTO':Math.abs(x)<1.4?'VIALETTO':'GIARDINO'):
   z< -5?'VIALETTO':Math.abs(x)>7?(x< -7&&Math.abs(z+1)<1.6?'LEGNAIA':'GIARDINO'):
   Math.abs(x)<1.3?'CORRIDOIO':
   x<0?(z< -3?'MANSARDA':z<.1?'CAMERA SIR':z<2.35?'BAGNO':'CAMERA LEXEL'):
   z< -3?'SALA SPORT':z<2.35?'SALONE':'CUCINA';
  if(roomNow!==room){room=roomNow;document.querySelector('#roomName').textContent=room;document.querySelector('#mapLabel').textContent=room;}
  let closest=null,dist=2.15;for(const item of interactables){if(doneIds.has(item.missionId))continue;const d=Math.hypot(actor.position.x-item.position.x,actor.position.z-item.position.z);if(d<dist){dist=d;closest=item;}}if(closest?.missionId!==nearby?.missionId){nearby=closest;if(nearby){contextText.textContent=nearby.label.toUpperCase();interactLabel.textContent=nearby.label.toUpperCase();}else{contextText.textContent='INTERAGISCI';interactLabel.textContent='INTERAGISCI';}}if(contextPrompt)contextPrompt.hidden=!nearby;if(interactButton)interactButton.hidden=!nearby;
  renderer.render(scene,camera);
 }
 window.addEventListener('casa:album-capture-request',e=>{
  const {title='SCATTO',milestone=null}=e.detail||{};
  requestAnimationFrame(()=>{renderer.render(scene,camera);const rect=canvas.getBoundingClientRect(),scale=Math.min(240/Math.max(1,rect.width),320/Math.max(1,rect.height),1),thumb=document.createElement('canvas');thumb.width=Math.max(1,Math.round(rect.width*scale));thumb.height=Math.max(1,Math.round(rect.height*scale));const context=thumb.getContext('2d');context.drawImage(canvas,0,0,thumb.width,thumb.height);const image=thumb.toDataURL('image/jpeg',.5);window.dispatchEvent(new CustomEvent('casa:album-photo',{detail:{title,milestone,image,at:Date.now()}}));});
 });
 resize();let prev=performance.now();function loop(now){frame(Math.min((now-prev)/1000,.05));prev=now;requestAnimationFrame(loop)}requestAnimationFrame(loop);window.addEventListener('resize',resize);
 return {resize};
}
