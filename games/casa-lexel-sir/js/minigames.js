import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';

const trials = {
  M01:{title:'Una camera pronta per Sir',kind:'place',hint:'TRASCINA IL LETTO NELLA ZONA LIBERA, SENZA BLOCCARE LA PORTA.',instruction:'Tocca il letto, trascinalo nell’area verde e sistema la stanza per lasciare libero il passaggio.',items:[['BED','SLEEP_ZONE']]},
  M02:{title:'Idraulica di precisione',kind:'place',hint:'TRASCINA I RACCORDI SOTTO IL LAVANDINO.',instruction:'Completa il percorso sotto il lavabo: ogni raccordo va nel proprio anello luminoso.',items:[['PIPE_1','PIPE_1'],['PIPE_2','PIPE_2'],['PIPE_3','PIPE_3']]},
  M03:{title:'Circuito sala sport',kind:'place',hint:'SISTEMA BICI, TAPPETINO E PESI NEI LORO SPAZI.',instruction:'Trascina ogni attrezzo nella sua postazione e lascia spazio per allenarsi.',items:[['BIKE','BIKE'],['MAT','MAT'],['WEIGHTS','WEIGHTS']]},
  M04:{title:'Diagnosi frigorifero',kind:'place',dragPlane:'wall',hint:'COLLEGA I CAVI AI MORSETTI DELLO STESSO COLORE.',instruction:'Porta ogni terminale sul contatto corrispondente. Un collegamento sbagliato costa precisione.',items:[['RED','RED'],['BLUE','BLUE'],['GREEN','GREEN']]},
  M05:{title:'Pulivapor · vialetto',kind:'scrub',hint:'TRASCINA LA LANCIA SULLE MACCHIE DI FANGO.',instruction:'Tieni premuta la lancia e passa su tutte le macchie scure. Le fughe tra le pietre devono restare intatte.',tool:'WASHER',targets:['DIRT_01','DIRT_02','DIRT_03','DIRT_04','DIRT_05','DIRT_06','DIRT_07','DIRT_08','DIRT_09']},
  M06:{title:'Raccolta mattonelle',kind:'place',hint:'PORTA OGNI FRAMMENTO NEL CASSONE.',instruction:'Raccogli i sei frammenti rotti e trascinali nel cassone del giardino.',items:[['TILE_1','TILE_1'],['TILE_2','TILE_2'],['TILE_3','TILE_3'],['TILE_4','TILE_4'],['TILE_5','TILE_5'],['TILE_6','TILE_6']]},
  M07:{title:'Sgombero legnaia',kind:'place',hint:'IMPILA I TRONCHI NEI SUPPORTI DELLA CATASTA.',instruction:'Trascina i cinque tronchi nella rastrelliera: gli appoggi devono essere stabili.',items:[['LOG_1','LOG_1'],['LOG_2','LOG_2'],['LOG_3','LOG_3'],['LOG_4','LOG_4'],['LOG_5','LOG_5']]},
  M08:{title:'Inventario della soffitta',kind:'place',hint:'SMISTA GLI OGGETTI NEI TRE CONTENITORI.',instruction:'Scatole, vestiti, lampada, album, giornali e coperta hanno destinazioni diverse. Segui gli anelli colorati.',items:[['BOX','RECYCLE_1'],['SHIRT','DONATE_1'],['LAMP','RECYCLE_2'],['ALBUM','KEEP_1'],['PAPER','RECYCLE_3'],['BLANKET','DONATE_2']]},
  M09:{title:'Ferri vecchi · compravendita',kind:'sale',decoys:['IRON','TIN'],dragPlane:'elevated',hint:'PORTA IL RAME ALLA BILANCIA E TRATTA IL PREZZO.',instruction:'Seleziona il rame pulito e appoggialo sulla bilancia. Poi scegli un’offerta vantaggiosa per sbloccare ROM.',items:[['COPPER','COPPER']],offers:['€180','€240','€310'],minOffer:1},
  M10:{title:'Ordina e vendi i fumetti',kind:'sale',dragPlane:'elevated',hint:'METTI I VOLUMI 01, 02, 03 E 04 IN ORDINE SULLA MENSOLA.',instruction:'Trascina ogni fumetto nello slot con lo stesso numero. Poi accetta un’offerta sopra €1.000 per MANGAFÈ.',items:[['BOOK_1','BOOK_1'],['BOOK_2','BOOK_2'],['BOOK_3','BOOK_3'],['BOOK_4','BOOK_4']],offers:['€850','€1.200','€1.450'],minOffer:1},
  M11:{title:'Restauro mobile antico',kind:'restore',hint:'PASSA IL PANNO SULLE MACCHIE, POI PORTA IL MOBILE ALL’ASTA.',instruction:'Trascina il panno sulle zone opache. Quando il legno è pulito, posa il mobile sul piedistallo e valuta le offerte.',tool:'CLOTH',targets:['DIRT_01','DIRT_02','DIRT_03','DIRT_04','DIRT_05','DIRT_06','DIRT_07'],items:[['CABINET','CABINET']],offers:['€2.700','€3.200','€3.650'],minOffer:1},
  M12:{title:'Erbe buone o infestanti?',kind:'weed',hint:'TOCCA E STRAPPA LE SETTE ERBACCE. NON TOCCARE I FIORI.',instruction:'Tocca le infestanti per mandarle nel compost. I fiori restano nell’orto.',targets:['WEED_1','WEED_3','WEED_5','WEED_6','WEED_8','WEED_10','WEED_11']},
  M13:{title:'Tapparelle, una stecca alla volta',kind:'swipe',hint:'PARTI DAL PUNTO ARANCIONE E SCORRI A DESTRA FINO AL VERDE.',instruction:'Fai una passata orizzontale su tutte e sei le stecche. Completa ogni swipe da sinistra a destra.',rows:6},
  M14:{title:'Imbianca il corridoio',kind:'paint',dragPlane:'wall',hint:'PASSA IL RULLO SU TUTTI I PANNELLI CHIARI.',instruction:'Trascina il rullo sulla parete e copri uniformemente tutti i dieci riquadri.',tool:'ROLLER',targets:['PANEL_1','PANEL_2','PANEL_3','PANEL_4','PANEL_5','PANEL_6','PANEL_7','PANEL_8','PANEL_9','PANEL_10']},
  M15:{title:'Stucco nelle crepe',kind:'trace',hint:'TOCCA I PUNTI LUMINOSI SEGUENDO LA CREPA.',instruction:'Segui il percorso in ordine dal punto 1 al 6. Lo stucco deve restare dentro la crepa.',points:6},
  M16:{title:'Battiscopa su misura',kind:'place',hint:'TRASCINA OGNI PEZZO NEL CANALE SCURO. RUOTA SE SERVE.',instruction:'Allinea i tre tratti ai canali in legno sul muro. Trascina un pezzo alla volta e usa RUOTA PEZZO per orientarlo prima di posarlo.',items:[['BOARD_1','BOARD_1'],['BOARD_2','BOARD_2'],['BOARD_3','BOARD_3']],rotate:true,tolerance:.78},
  M17:{title:'Rete di sicurezza',kind:'place',dragPlane:'wall',hint:'MONTA LE TELECAMERE SUI TRE ACCESSI E ORIENTA LE LENTI.',instruction:'Trascina le telecamere sui supporti. Ruota ogni lente per inquadrare il varco.',items:[['CAMERA_1','CAMERA_1'],['CAMERA_2','CAMERA_2'],['CAMERA_3','CAMERA_3']],rotate:true},
  M18:{title:'Luce al lampadario',kind:'ordered-place',dragPlane:'elevated',hint:'RIMONTA I CRISTALLI NELL’ORDINE DEI SUPPORTI.',instruction:'Rimetti i cristalli nei cinque alloggiamenti seguendo il giro della corona.',items:[['CRYSTAL_1','CRYSTAL_1'],['CRYSTAL_2','CRYSTAL_2'],['CRYSTAL_3','CRYSTAL_3'],['CRYSTAL_4','CRYSTAL_4'],['CRYSTAL_5','CRYSTAL_5']]},
  GROCERY:{title:'Spesa della settimana',kind:'place',dragPlane:'elevated',hint:'TRASCINA NEL CESTO SOLO GLI ARTICOLI DELLA LISTA.',instruction:'Fai la spesa entro €45: pane, latte, pasta, pomodori, frutta e uova. Lascia gli extra sullo scaffale.',items:[['BREAD','BREAD'],['MILK','MILK'],['PASTA','PASTA'],['TOMATO','TOMATO'],['FRUIT','FRUIT'],['EGGS','EGGS']],decoys:['CANDY','SODA','CANDLE'],budget:45,prices:{BREAD:3,MILK:2,PASTA:2,TOMATO:4,FRUIT:6,EGGS:4}},
  LUNCH:{title:'Pranzo condominiale',kind:'ordered-place',dragPlane:'elevated',hint:'PREPARA LA RICETTA TRASCINANDO GLI INGREDIENTI NELL’ORDINE.',instruction:'Tocca e trascina: verdure sul tagliere, pomodoro nel tegame, pasta nel tegame, salsa nel piatto, pane in tavola.',items:[['VEG','VEG'],['TOMATO','TOMATO'],['PASTA','PASTA'],['SAUCE','SAUCE'],['BREAD','BREAD']]}
};

const $=s=>document.querySelector(s);
const canvas=$('#miniWorld'),modal=$('#minigameModal'),loader=new GLTFLoader();
let kit=null,kitPromise=null,renderer=null,scene=null,camera=null,raycaster=null,ndc=null,active=null,frameId=0,resolveResult=null,cancelResult=null,errors=0,selectedItem=null,hideTimer=0,entranceTimer=0;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

function ensureKit(){
 if(kit)return Promise.resolve(kit);
 if(kitPromise)return kitPromise;
 kitPromise=new Promise((resolve,reject)=>loader.load(new URL('../models/minigames-kit.glb',import.meta.url).href,gltf=>{kit=gltf.scene;resolve(kit);},undefined,reject));
 return kitPromise;
}
function setupRenderer(){
 if(renderer)return;
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 scene=new THREE.Scene();scene.background=new THREE.Color('#a9b69a');
 camera=new THREE.OrthographicCamera(-4,4,3,-3,.1,80);camera.position.set(0,6.6,8.8);camera.lookAt(0,.82,0);
 scene.add(new THREE.HemisphereLight('#fff8e9','#384535',2.1));
 const key=new THREE.DirectionalLight('#fff1d3',3.2);key.position.set(-4,8,6);key.castShadow=true;key.shadow.normalBias=.018;key.shadow.bias=-.0003;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;scene.add(key);
 const fill=new THREE.DirectionalLight('#c9e6d1',1.2);fill.position.set(5,4,-3);scene.add(fill);
 raycaster=new THREE.Raycaster();ndc=new THREE.Vector2();
}
function resize(){
 if(!renderer||!active||!canvas.clientWidth)return;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 renderer.setSize(w,h,false);
 const [width,height,y,z,angle]=({
 M13:[5.6,2.9,1.35,1.3,.16],M14:[6.5,3.3,1.18,-2,.35],M15:[5.8,3,1.22,-2,.32],
 M16:[6.5,4,.32,-.35,.76],M04:[6.1,3.2,1.13,1.5,.32],M12:[6.8,4,.46,0,.92],
 M11:[7.4,4.6,1,0,.76],M10:[7,4.3,.99,0,.63],M17:[7,4.7,1.35,0,.65]
 })[active.id]||[7.6,5.6,.81,0,.86];
 const half=Math.max(height,width*h/w)/2;
 Object.assign(camera,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});
 camera.position.set(0,y+12*Math.sin(angle),z+12*Math.cos(angle));camera.lookAt(0,y,z);
 camera.updateProjectionMatrix();camera.updateMatrixWorld();guide();
}
const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
if(resizeObserver)resizeObserver.observe($('#miniViewport')||canvas.parentElement);
function setFeedback(message){$('#miniFeedback').textContent=message||'';}
function targetCount(){if(!active)return 0;const spec=active.spec;return (spec.items?.length||0)+(spec.targets?.length||0)+(spec.points||0)+(spec.rows||0);}
function progress(){const spec=active?.spec;if(!spec)return;const total=targetCount();let count=active.done.size+active.itemDone.size;if(spec.kind==='restore'&&active.phase==='place')count=spec.targets.length+active.itemDone.size;$('#miniStep').textContent=`${Math.min(count,total)} / ${total} AZIONI`;$('#miniScore').textContent=spec.budget?`CESTO €${active.spent||0} / €${spec.budget} · ERRORI ${errors}`:`ERRORI ${errors} · QUALITÀ ${Math.max(40,100-errors*12)}%`;}
function hitObjects(event){if(!active?.stage)return[];const r=canvas.getBoundingClientRect();ndc.set(((event.clientX-r.left)/r.width)*2-1,-((event.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(ndc,camera);return raycaster.intersectObject(active.stage,true);}
const source=$('#sparkSource'),goal=$('#sparkGoal'),assist=$('#miniAssist');
let hints=true;
const node=name=>active.stage.getObjectByName(active.id+'_'+name);
const slotFor=key=>node('SLOT_'+key);
function point(obj){
 const v=obj.isMesh||!obj.children.length?obj.getWorldPosition(new THREE.Vector3()):new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
 v.project(camera);
 return {x:(1+v.x)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2};
}
function distance(event,obj){
 const r=canvas.getBoundingClientRect(),p=point(obj);
 return Math.hypot(event.clientX-r.left-p.x,event.clientY-r.top-p.y);
}
function marker(el,obj){
 el.hidden=!hints||!obj;
 if(el.hidden)return;
 const p=point(obj);
 el.style.left=p.x+'px';el.style.top=p.y+'px';
}
function rotationSteps(item,target){
 // Extract yaw before the vertical ring's local tilt, including the 180° mount.
 const yaw=new THREE.Euler().setFromQuaternion(target.quaternion,'YXZ').y;
 return (Math.round((yaw-item.rotation.y)*2/Math.PI)%4+4)%4;
}
function actions(){
 const {spec,phase,done,itemDone,tool}=active;
 if(phase==='result')return [];
 if(spec.kind==='swipe')return Array.from({length:spec.rows},(_,i)=>i+1)
  .filter(i=>!done.has('START_'+i)).map(i=>({pick:node('START_'+i),drop:node('END_'+i),key:'START_'+i}));
 if(spec.kind==='trace')return Array.from({length:spec.points},(_,i)=>'POINT_'+(i+1))
  .filter(key=>!done.has(key)).map(key=>({pick:node(key),key}));
 if(spec.targets&&phase!=='place')return spec.targets.filter(key=>!done.has(key))
  .map(key=>tool?{pick:tool,drop:node(key),key}:{pick:node(key),key});
 return spec.items.filter(([key])=>!itemDone.has(key)).map(([key,target])=>({pick:node('ITEM_'+key),drop:slotFor(target),key}));
}
function invalidate(){
 if(active?.stage&&!active.closing&&!frameId)frameId=requestAnimationFrame(renderFrame);
}
function guide(){
 if(!active?.stage)return;
 invalidate();
 const list=actions(),a=list.find(a=>a.pick===selectedItem)||list[0];
 active.next=a;
 marker(source,active.drag||active.swipe?null:a?.pick);
 marker(goal,a?.drop);
 const turns=a&&active.spec.rotate?rotationSteps(a.pick,a.drop):0;
 $('#miniRotate').hidden=!a||!active.spec.rotate;
 $('#miniRotate').textContent='↻ RUOTA PEZZO'+(hints&&turns?' ×'+turns:'');
 if(hints&&a){
 const gesture=turns?'Ruota il pezzo dorato, poi trascinalo sul verde':!a.drop?'Tocca la scintilla':active.spec.kind==='swipe'?'Scorri dall’arancione al verde':a.pick===active.tool?'Passa lo strumento sulla zona verde':'Trascina il pezzo dorato sul verde';
 $('#miniSceneLabel').textContent=gesture;
 }else $('#miniSceneLabel').textContent=a?active.spec.hint:'';
}
assist.onclick=()=>{hints=!hints;assist.setAttribute('aria-pressed',String(hints));guide();};
function mistake(message){errors++;progress();setFeedback(message);}
function pickAction(event,list){
 const hits=hitObjects(event);
 const candidates=[...list,...active.extras];
 const nearest=candidates.sort((a,b)=>distance(event,a.pick)-distance(event,b.pick))[0];
 if(nearest&&distance(event,nearest.pick)<=18)return nearest;
 for(const hit of hits){
  for(let o=hit.object;o;o=o.parent){
   const match=candidates.find(a=>a.pick===o);
   if(match)return match;
  }
 }
}
function completeStep(message){
 progress();setFeedback(message);
 if(!actions().length){
  if(active.phase==='clean'){
   active.phase='place';setFeedback('Ora trascina il mobile sul piedistallo.');
  }else{
   active.phase='result';
   if(active.spec.offers)showOffers();else finishGame();
  }
 }
 guide();
}
function pointerDown(event){
 if(!active?.ready||active.phase==='result'||active.drag||active.swipe||!event.isPrimary)return;
 event.preventDefault();
 const list=actions(),a=pickAction(event,list);
 if(!a)return;
 const {spec}=active;
 if(a.flower)return mistake('È un fiore. Cerca le foglie verdi.');
 if(spec.kind==='trace'||spec.kind==='weed'){
  if(spec.kind==='trace'&&a!==list[0])return mistake('Segui la crepa da sinistra a destra.');
  active.done.add(a.key);a.pick.visible=false;
  if(spec.kind==='trace'&&active.done.size>1){
   const i=active.done.size-2;
   node('CRACK_'+i).visible=false;
   const branch=node('CRACK_BRANCH_'+i);if(branch)branch.visible=false;
  }
  completeStep(spec.kind==='trace'?'Stucco applicato.':'Erbaccia rimossa.');return;
 }
 canvas.setPointerCapture(event.pointerId);
 if(spec.kind==='swipe'){active.swipe=a;guide();return;}
 selectedItem=a.pick;
 active.drag={...a,x:event.clientX,y:event.clientY,origin:a.pick.position.clone()};
 guide();
}
function pointerMove(event){
 if(!active?.ready||!event.isPrimary||!active.drag)return;
 const drag=active.drag;
 if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
 drag.moved=true;invalidate();
 const r=canvas.getBoundingClientRect();
 ndc.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);
 raycaster.setFromCamera(ndc,camera);
 const wall=active.spec.dragPlane==='wall';
 const plane=wall?new THREE.Plane(new THREE.Vector3(0,0,1),-(drag.drop.position.z+.12)):new THREE.Plane(new THREE.Vector3(0,1,0),-drag.origin.y);
 raycaster.ray.intersectPlane(plane,drag.pick.position);
 if(drag.pick!==active.tool)return;
 const a=actions().sort((a,b)=>distance(event,a.drop)-distance(event,b.drop))[0];
 if(!a||distance(event,a.drop)>Math.max(14,canvas.clientWidth*.036))return;
 active.done.add(a.key);
 if(active.spec.kind==='paint')a.drop.material.color.set('#66a680');
 else a.drop.visible=false;
 completeStep('Zona sistemata.');
}
function pointerUp(event){
 if(!active?.ready||!event.isPrimary)return;
 const cancel=event.type==='pointercancel';
 if(active.swipe){
  const a=active.swipe;active.swipe=null;
  if(!cancel&&distance(event,a.drop)<25){
   active.done.add(a.key);a.pick.visible=a.drop.visible=false;
   node(a.key.replace('START','SLAT')).material.color.set('#c0debb');
   completeStep('Stecca pulita.');
  }else if(!cancel)mistake('Termina la passata sul punto verde della stessa stecca.');
  guide();return;
 }
 const a=active.drag;if(!a)return;
 active.drag=null;
 const {pick,drop,key}=a,{spec}=active;
 pick.position.copy(a.origin);
 if(cancel||!a.moved||pick===active.tool){guide();return;}
 selectedItem=null;
 if(a.extra)mistake('Questo oggetto non serve.');
 else if(spec.kind==='ordered-place'&&key!==actions()[0].key)mistake('Segui la sequenza indicata.');
 else if(distance(event,drop)>Math.max(24,canvas.clientWidth*.06))mistake('Avvicina il pezzo alla sua sede.');
 else if(spec.rotate&&rotationSteps(pick,drop)){
  selectedItem=pick;mistake('Ruota il pezzo per allinearlo alla sede.');
 }else{
  pick.position.copy(drop.position);
  if(['M01','M02','M03','M16'].includes(active.id))pick.position.y=a.origin.y;
  drop.visible=false;
  const core=node(drop.name.slice(active.id.length+1).replace('SLOT_','SLOT_CORE_'));
  if(core)core.visible=false;
  active.itemDone.add(key);active.spent+=spec.prices?.[key]||0;
  if(!reduceMotion)active.snaps.push({item:pick,started:performance.now(),scale:pick.scale.clone()});
  completeStep('Pezzo posato.');
 }
 guide();
}
function rotateSelected(){
 if(!active?.ready||!active.next)return;
 const item=active.next.pick;
 item.rotation.y+=Math.PI/2;guide();
 setFeedback(rotationSteps(item,active.next.drop)?'Ruota ancora di 90°.':'Orientamento corretto. Ora trascina il pezzo.');
}
function showOffers(){
 const actions=$('#miniResultActions');actions.innerHTML=`<div class="mini-offer-copy">COMPRATORE IN ATTESA · SCEGLI IL PREZZO</div>${active.spec.offers.map((offer,i)=>`<button class="mini-offer" data-offer="${i}">${offer}</button>`).join('')}`;
 actions.querySelectorAll('[data-offer]').forEach(button=>button.onclick=()=>{const index=Number(button.dataset.offer);if(index<active.spec.minOffer){mistake('Rifiuta l’offerta: non supera la soglia del trofeo.');return;}active.reward=Number(active.spec.offers[index].replace(/[^0-9]/g,''))*100;finishGame();});
 setFeedback('Lavoro pronto. Tratta il prezzo per completare la vendita.');
}
function finishGame(){if(!active)return;const score=Math.max(40,100-errors*12);$('#miniRotate').hidden=true;$('#miniAssist').hidden=true;const actions=$('#miniResultActions');if(score<64){actions.innerHTML='<button class="mini-primary" id="miniRetry">RIPROVA IL LAVORO</button>';$('#miniRetry').onclick=()=>loadStage(true);setFeedback(`Qualità ${score}%. Servono almeno 64%: rifai la prova con gesti più precisi.`);return;}
 const earned=active.reward||0;actions.innerHTML=`<div class="mini-result-copy"><b>QUALITÀ ${score}%</b><span>${score>=88?'Lavoro impeccabile.':score>=76?'Lavoro ben fatto.':'Lavoro superato.'} ${earned?`Incasso €${(earned/100).toLocaleString('it-IT')}.`:''}</span></div><button class="mini-primary" id="miniConfirm">CONSEGNA LAVORO</button>`;setFeedback('Obiettivo completato. Consegna il lavoro per registrare il progresso.');$('#miniConfirm').onclick=()=>{const done=resolveResult;resolveResult=null;const result={score,reward:earned};hideGame(()=>done?.(result));};}
function renderFrame(){if(!active||modal.hidden)return;
 const now=performance.now();
 for(const snap of active.snaps||[]){const t=Math.min(1,(now-snap.started)/260),pop=Math.sin(Math.PI*t)*.12;snap.item.scale.copy(snap.scale).multiplyScalar(1+pop);if(t>=1){snap.item.scale.copy(snap.scale);active.snaps=active.snaps.filter(entry=>entry!==snap);}}
 renderer.render(scene,camera);frameId=0;if(active.snaps.length)invalidate();}
function releaseStage(stage){
 if(!stage)return;
 scene.remove(stage);
 // Only materials are cloned. Geometry belongs to the shared Blender kit.
 stage.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())m.dispose();});
}
function hideGame(onHidden){const closing=active;if(closing?.closing)return;if(!closing){onHidden?.();return;}clearTimeout(entranceTimer);cancelAnimationFrame(frameId);frameId=0;closing.closing=true;closing.ready=false;source.hidden=goal.hidden=true;modal.classList.remove('entered','entering');modal.classList.add('leaving');clearTimeout(hideTimer);hideTimer=setTimeout(()=>{releaseStage(closing.stage);selectedItem=null;if(active===closing){active=null;modal.hidden=true;modal.classList.remove('leaving');$('#miniResultActions').innerHTML='';$('#miniRotate').hidden=true;$('#miniAssist').hidden=true;}onHidden?.();},reduceMotion?0:220);}
async function loadStage(retry=false){if(!active)return;const session=active,id=active.id,spec=active.spec;active.ready=false;active.stageReady=false;errors=retry?0:errors;$('#miniLoading').hidden=false;$('#miniLoading').textContent='CARICAMENTO MODELLI BLENDER…';$('#miniResultActions').innerHTML='';$('#miniRotate').hidden=true;$('#miniAssist').hidden=true;setFeedback('');try{const source=await ensureKit();if(active!==session||session.closing)return;setupRenderer();releaseStage(active.stage);const root=source.getObjectByName(`${id}_ROOT`);if(!root)throw new Error(`Scena Blender ${id}_ROOT non trovata`);const stage=root.clone(true);stage.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;object.material=Array.isArray(object.material)?object.material.map(m=>m.clone()):object.material.clone();}});scene.add(stage);active.stage=stage;active.done=new Set();active.itemDone=new Set();active.snaps=[];active.phase=spec.kind==='restore'?'clean':'main';active.tool=spec.tool?stage.getObjectByName(`${id}_ITEM_${spec.tool}`):null;active.swipe=null;active.drag=null;active.stage.updateMatrixWorld(true);
  selectedItem=null;active.spent=0;active.reward=0;
  active.extras=(spec.decoys||[]).map(key=>({pick:node('ITEM_'+key),extra:true}));
  if(id==='M12')active.extras=stage.children.filter(o=>o.name.startsWith('M12_FLOWER_')).map(pick=>({pick,flower:true}));
  assist.hidden=false;resize();
  $('#miniLoading').hidden=true;$('#miniSceneLabel').textContent=spec.hint;progress();if(spec.kind==='restore')setFeedback('Prima ripulisci tutte le macchie del mobile.');else if(spec.rotate)$('#miniRotate').hidden=false;active.stageReady=true;active.ready=active.transitionDone;cancelAnimationFrame(frameId);renderFrame();
}catch(error){if(active!==session||session.closing)return;$('#miniLoading').hidden=false;$('#miniLoading').classList.add('error');$('#miniLoading').textContent='MODELLI NON DISPONIBILI · TOCCA PER RIPROVARE';$('#miniLoading').onclick=()=>{kitPromise=null;loadStage(true);};setFeedback(error.message||'Errore nel caricamento della scena 3D.');}}
export function startMinigame(id,onPass,onCancel){if(active||!trials[id])return false;clearTimeout(hideTimer);cancelAnimationFrame(frameId);resolveResult=onPass;cancelResult=onCancel;errors=0;active={id,spec:trials[id],done:new Set(),itemDone:new Set(),snaps:[],phase:'main',ready:false,stageReady:false,transitionDone:reduceMotion};$('#miniTitle').textContent=active.spec.title;$('#miniInstruction').textContent=active.spec.instruction;$('#miniSceneLabel').textContent=active.spec.hint;$('#miniLoading').hidden=false;$('#miniLoading').classList.remove('error');$('#miniLoading').textContent='CARICAMENTO MODELLI BLENDER…';$('#miniLoading').onclick=null;$('#miniResultActions').innerHTML='';$('#miniRotate').hidden=true;$('#miniAssist').hidden=true;modal.hidden=false;modal.classList.remove('leaving','entered');modal.classList.add('entering');$('#drawer').classList.remove('open');setupRenderer();resize();if(!canvas.dataset.bound){canvas.dataset.bound='1';canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);$('#miniRotate').onclick=rotateSelected;$('#miniClose').onclick=()=>{const cancel=resolveResult?cancelResult:null;resolveResult=null;cancelResult=null;hideGame(cancel);};}if(reduceMotion){modal.classList.remove('entering');modal.classList.add('entered');}else requestAnimationFrame(()=>{if(active?.id!==id||active.closing)return;modal.classList.remove('entering');modal.classList.add('entered');});entranceTimer=setTimeout(()=>{if(active?.id!==id||active.closing)return;active.transitionDone=true;active.ready=!!active.stageReady;},reduceMotion?0:420);loadStage();return true;}
export const miniGameNames=Object.fromEntries(Object.entries(trials).map(([id,spec])=>[id,spec.title]));
