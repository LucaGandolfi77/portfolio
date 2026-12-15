import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Language } from '../data/types';

/** A small, replayable interpretation of the cephalophore tradition. */
export function showDonninoMiracle(lang:Language,reduced:boolean):Promise<boolean> {
  const it=lang==='it',t=(a:string,b:string)=>it?a:b;
  reduced=reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dialog=document.createElement('dialog');
  dialog.className='apartment donnino-miracle';
  const heading=document.createElement('h2');heading.textContent=t('Il miracolo dello Stirone','The miracle of the Stirone');
  const subtitle=document.createElement('p');subtitle.textContent=t('Racconto della tradizione · Diorama animato','Traditional account · Animated diorama');
  const viewport=document.createElement('div');viewport.className='miracle-viewport';
  const narrative=document.createElement('p');narrative.setAttribute('aria-live','polite');
  const nav=document.createElement('nav');
  dialog.append(heading,subtitle,viewport,narrative,nav);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x302a29);
  const camera=new THREE.PerspectiveCamera(36,1.7,.1,60);
  camera.position.set(6,5.1,8.5);camera.lookAt(0,.8,0);
  scene.add(new THREE.HemisphereLight(0xffe6bd,0x897d77,2.4));
  const sun=new THREE.DirectionalLight(0xffe0a5,2.6);sun.position.set(1,6,4);scene.add(sun);
  const glow=new THREE.PointLight(0xffdc83,1.8,4);scene.add(glow);
  let renderer:THREE.WebGLRenderer|null=null,figure:THREE.Object3D|null=null,asset:THREE.Object3D|null=null;
  let closed=false,playing=false,played=false,finished=false,loading=true,start=0,frame=0;
  let sparks:THREE.Points|null=null;
  const controller=new AbortController();
  const sparkGeometry=new THREE.BufferGeometry();
  const sparkPositions=new Float32Array(36*3);
  sparkGeometry.setAttribute('position',new THREE.BufferAttribute(sparkPositions,3));
  const sparkMaterial=new THREE.PointsMaterial({color:0xffe2a1,size:.043,transparent:true,opacity:.85,depthWrite:false});
  try {
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.setSize(640,380,false);
    viewport.append(renderer.domElement);
    renderer.domElement.setAttribute('aria-label',t('Modello tridimensionale del ponte sullo Stirone','Three-dimensional model of the Stirone bridge'));
    sparks=new THREE.Points(sparkGeometry,sparkMaterial);scene.add(sparks);
  } catch {
    viewport.textContent=t('Diorama 3D non disponibile su questo dispositivo. Il racconto resta accessibile.',
      'The 3D diorama is unavailable on this device. The story remains accessible.');
  }
  if(!renderer)loading=false;
  const lines=[
    t('Secondo la tradizione, dopo il martirio presso lo Stirone, Donnino raccolse il proprio capo e raggiunse l’altra sponda. Il diorama rappresenta il passaggio con una figura luminosa.',
      'According to tradition, after his martyrdom near the Stirone, Donnino carried his own head to the opposite bank. The diorama represents the passage with a luminous figure.'),
    t('La figura attraversa il ponte. La luce accompagna il cammino verso il luogo della sepoltura, dove la tradizione colloca l’origine del santuario.',
      'The figure crosses the bridge. Light accompanies the journey toward the burial place, where tradition locates the origins of the shrine.'),
    t('I rilievi della facciata del Duomo tramandano questa immagine miracolosa. È un racconto religioso trasmesso nei secoli, con diverse versioni.',
      'The cathedral façade reliefs preserve this miraculous image. It is a religious story handed down over centuries, with several versions.')
  ];
  let step=0;
  const button=(label:string,action:()=>void,disabled=false)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=action;nav.append(b);
  };
  const renderNav=()=>{
    nav.replaceChildren();narrative.textContent=lines[step];
    if(step===0)button(t('Osserva il miracolo','Observe the miracle'),()=>{step=1;renderNav();});
    if(step===1){
      button(loading?t('Caricamento…','Loading…'):playing?t('Animazione in corso','Animation playing'):t('Riproduci il passaggio','Play the crossing'),()=>{
        played=true;
        if(reduced || !renderer || !figure){
          finished=true;playing=false;
          if(figure){figure.position.set(2.42,.62,0);glow.position.set(2.42,1.9,0);}
        }
        else {playing=true;finished=false;start=performance.now();}
        renderNav();
      },playing || loading);
      button(t('Continua','Continue'),()=>{step=2;renderNav();},!finished);
    }
    if(step===2)button(t('Conserva il ricordo','Keep the memory'),()=>{completed=true;dialog.close();});
    button(t('Chiudi','Close'),()=>dialog.close());
  };
  let completed=false;
  const release=(root:THREE.Object3D)=>{
    const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
    root.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
    gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
  };
  if(renderer) void (async()=>{
    try {
      const r=await fetch(import.meta.env.BASE_URL+'models/donnino-miracle.glb',{signal:controller.signal});
      if(!r.ok)throw Error();
      const gltf=await new GLTFLoader().parseAsync(await r.arrayBuffer(),'');
      if(closed){release(gltf.scene);return;}
      asset=gltf.scene;scene.add(asset);figure=asset.getObjectByName('miracle_donnino') ?? null;
      if(!figure)throw Error('Missing figure');
      figure.position.set(-1.85,.61,0);figure.rotation.y=Math.PI/2;glow.position.set(-1.85,1.95,0);loading=false;renderNav();
    } catch {
      if(!closed){
        viewport.textContent=t('Modello 3D non disponibile. Puoi proseguire con il racconto.','3D model unavailable. You can continue with the story.');
        renderer?.dispose();renderer=null;loading=false;finished=played;renderNav();
      }
    }
  })();
  const draw=(now:number)=>{
    if(closed)return;
    if(playing){
      const u=Math.min(1,(now-start)/4500);
      if(figure){
        figure.visible=true;
        const x=-1.85+4.27*(u*u*(3-2*u));
        const y=x>2.05?.62:.555+.26*(1-(x/2.1)**2);
        figure.position.set(x,y,0);
        figure.rotation.y=Math.PI/2;
        glow.position.set(x,y+1.35,0);
        if(sparks){
          for(let i=0;i<36;i++){
            const a=i*2.399+now*.001,r=.18+(i%6)*.055;
            sparkPositions[i*3]=x+Math.cos(a)*r;
            sparkPositions[i*3+1]=y+.3+((i*.113+u*1.7)%1.3);
            sparkPositions[i*3+2]=Math.sin(a)*r;
          }
          sparkGeometry.attributes.position.needsUpdate=true;sparks.visible=true;
        }
      }
      if(u>=1){playing=false;finished=true;renderNav();}
    } else if(sparks) sparks.visible=false;
    renderer?.render(scene,camera);
    if(renderer)frame=requestAnimationFrame(draw);
  };
  renderNav();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(dialog);dialog.showModal();
  if(renderer) frame=requestAnimationFrame(draw);
  return new Promise(resolve=>dialog.addEventListener('close',()=>{
    closed=true;controller.abort();cancelAnimationFrame(frame);
    if(asset)release(asset);
    sparkGeometry.dispose();sparkMaterial.dispose();renderer?.dispose();
    dialog.remove();resolve(completed);
  },{once:true}));
}
