'use strict';
/* ============================================================
   STEEL WAVES — battaglie navali arcade top-down (stile WoWs)
   convenzioni: angolo 0 = +x, avanti = (cos a, sin a), +z giù.
   ============================================================ */
const $=id=>document.getElementById(id);
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>a+Math.random()*(b-a);
const randi=(a,b)=>Math.floor(rand(a,b+1));
const dist=(x1,y1,x2,y2)=>Math.hypot(x2-x1,y2-y1);
function angDiff(a,b){let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;}
const lerp=(a,b,t)=>a+(b-a)*t;
function lerpAng(a,b,t){return a+angDiff(a,b)*clamp(t,0,1);}
function toast(msg,ms){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.remove('show'),ms||2100);}
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function swEmit(type,detail){
  try{const d=detail||{};d.type=type;window.dispatchEvent(new CustomEvent('steelwaves:event',{detail:d}));}catch(e){}
}

/* ============ DATI ============ */
const CAMOS=[
  {name:'Azul',h:'#1e6f9f',d:'#7fb3c9'},
  {name:'Porto',h:'#123a5e',d:'#8f9aa8'},
  {name:'Alba',h:'#c96b3d',d:'#e0a97e'},
  {name:'Giungla',h:'#2c6e4f',d:'#8fc4a4'},
  {name:'Notte',h:'#1b1f3a',d:'#8ea4d8'},
  {name:'Rosa',h:'#b34a7c',d:'#ffb9d6'},
  {name:'Fiamma',h:'#8a2f2f',d:'#ff9d6e'},
  {name:'Oro',h:'#a0740c',d:'#ffe08a'},
  {name:'Abisso',h:'#12224d',d:'#7fb0ff'},
  {name:'Leviatano',h:'#3d1f52',d:'#d0a6f5'},
  {name:'Aurora',h:'#7a2546',d:'#ffd6e6'},
  {name:'Ammiraglio',h:'#5a4a12',d:'#fff0a8'}
];
const UPG=[
  {id:'hp',name:'Scafo rinforzato',icon:'🛡️',max:4,cost:[80,220,480,900],mult:l=>1+l*0.18},
  {id:'dmg',name:'Munizioni speciali',icon:'💥',max:4,cost:[90,240,520,1000],mult:l=>1+l*0.15},
  {id:'eng',name:'Motori potenziati',icon:'⚙️',max:4,cost:[70,190,420,800],mult:l=>1+l*0.08}
];
const SHIPS=[
 {id:'vedetta',cls:'Esploratore',name:'Vedetta',emoji:'⛵',cost:0,hp:700,spd:205,turn:3.0,range:430,dmg:34,rld:0.55,shells:1,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:8,aar:210,sp:{ico:'⚡',name:'Cavalcata',cd:7,kind:'boost'},
  desc:'Leggera e veloce. Per imparare.',len:64,wid:18},
 {id:'lampo',cls:'Torpediniere',name:'Lampo',emoji:'🚤',cost:120,hp:780,spd:205,turn:2.8,range:400,dmg:28,rld:0.6,shells:1,
  torp:true,trld:9,tn:4,tdmg:520,ts:200,aa:8,aar:210,sp:{ico:'🌫️',name:'Cortina fumogena',cd:14,kind:'smoke'},
  desc:'Siluri a raffica e fumo.',len:68,wid:17},
 {id:'aliseo',cls:'Cacciatorpediniere',name:'Aliseo',emoji:'🚢',cost:260,hp:900,spd:200,turn:2.6,range:430,dmg:36,rld:0.5,shells:1,
  torp:true,trld:11,tn:3,tdmg:640,ts:190,aa:10,aar:230,sp:{ico:'🔥',name:'Raffica',cd:12,kind:'burst'},
  desc:'Cadenza di fuoco folgorante.',len:74,wid:19},
 {id:'diana',cls:'Incrociatore leggero',name:'Diana',emoji:'🚢',cost:420,hp:1150,spd:180,turn:2.1,range:520,dmg:64,rld:0.9,shells:2,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:18,aar:260,sp:{ico:'💚',name:'Riparazioni d’emergenza',cd:20,kind:'repair'},
  desc:'Equilibrata e autosufficiente.',len:90,wid:23},
 {id:'pegaso',cls:'Incrociatore',name:'Pegaso',emoji:'🚢',cost:650,hp:1300,spd:172,turn:2.0,range:540,dmg:78,rld:1.0,shells:2,
  torp:true,trld:16,tn:2,tdmg:760,ts:185,aa:18,aar:270,sp:{ico:'📡',name:'Onda radar',cd:18,kind:'slow'},
  desc:'Il radar rallenta i nemici.',len:98,wid:25},
 {id:'vittoria',cls:'Incrociatore AA',name:'Vittoria',emoji:'🚢',cost:880,hp:1400,spd:165,turn:1.9,range:560,dmg:70,rld:0.95,shells:3,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:46,aar:330,sp:{ico:'🛡️',name:'Cortina di ferro',cd:16,kind:'aabarrage'},
  desc:'L’incubo degli aerei nemici.',len:108,wid:27},
 {id:'leonardo',cls:'Corazzata',name:'Leonardo',emoji:'🚢',cost:1150,hp:2100,spd:140,turn:1.6,range:660,dmg:170,rld:2.4,shells:4,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:14,aar:240,sp:{ico:'🎯',name:'Fuoco concentrato',cd:15,kind:'nextx3'},
  desc:'Proiettili da 380 mm.',len:132,wid:34},
 {id:'impero',cls:'Corazzata',name:'Impero',emoji:'🚢',cost:1500,hp:2500,spd:132,turn:1.5,range:680,dmg:190,rld:2.6,shells:5,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:16,aar:250,sp:{ico:'💢',name:'Ondata d’urto',cd:20,kind:'shock'},
  desc:'Scaglia via i nemici.',len:144,wid:38},
 {id:'rex',cls:'Super-corazzata',name:'Rex',emoji:'🚢',cost:2200,hp:3200,spd:120,turn:1.3,range:720,dmg:210,rld:2.9,shells:6,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:18,aar:260,sp:{ico:'☄️',name:'Salva apocalittica',cd:26,kind:'broadside'},
  desc:'Un muro di fuoco a 360°.',len:160,wid:42},
 {id:'aquila',cls:'Portaerei',name:'Aquila',emoji:'🛩️',cost:1900,hp:1800,spd:135,turn:1.7,range:600,dmg:95,rld:1.5,shells:3,
  torp:false,trld:0,tn:0,tdmg:0,ts:0,aa:28,aar:300,sp:{ico:'💣',name:'Incursione aerea',cd:24,kind:'strike'},
  desc:'Bombe guidate su più bersagli.',len:140,wid:36},
 {id:'delfino',cls:'Sottomarino',name:'Delfino',emoji:'🐬',cost:1300,hp:1100,spd:190,turn:2.5,range:460,dmg:52,rld:1.1,shells:1,
  torp:true,trld:6,tn:5,tdmg:430,ts:205,aa:4,aar:160,sp:{ico:'🤿',name:'Immersione',cd:16,kind:'dive'},
  desc:'Immèrgiti: intoccabile e veloce.',len:92,wid:20},
 {id:'ombra',cls:'DD furtivo',name:'Ombra',emoji:'🌑',cost:2600,hp:1350,spd:195,turn:2.6,range:470,dmg:46,rld:0.62,shells:2,
  torp:true,trld:13,tn:3,tdmg:820,ts:185,aa:12,aar:230,sp:{ico:'🌀',name:'Rete di siluri',cd:22,kind:'torpnet'},
  desc:'Muri di siluri che nessuno evita.',len:84,wid:20}
];
const ENEMIES={
  corsaro:{name:'Corsaro',hp:170,spd:145,range:320,dmg:10,rld:1.7,shells:1,gold:14,len:56,wid:16,hull:'#7c3f2d',deck:'#3a241b'},
  veliero:{name:'Brigantino',hp:260,spd:108,range:370,dmg:20,rld:2.0,shells:2,gold:22,len:70,wid:19,hull:'#5c3d22',deck:'#2e1f12'},
  corsaro2:{name:'Corsaro forte',hp:330,spd:160,range:350,dmg:15,rld:1.4,shells:2,gold:26,len:64,wid:17,hull:'#8a2f2f',deck:'#3d1414'},
  ddnem:{name:'Predone silurante',hp:300,spd:205,range:330,dmg:10,rld:1.0,shells:1,torp:true,trld:7,tn:2,tdmg:300,gold:32,len:62,wid:16,hull:'#4a5568',deck:'#232a35'},
  crucnem:{name:'Fregata corsara',hp:820,spd:145,range:510,dmg:42,rld:1.6,shells:2,gold:60,len:94,wid:25,hull:'#5b3a72',deck:'#241530'},
  crocnem:{name:'Cacciatorpediniere pirata',hp:560,spd:180,range:430,dmg:30,rld:1.1,shells:2,torp:true,trld:12,tn:2,tdmg:520,gold:70,len:80,wid:21,hull:'#8f4a2e',deck:'#3c1c10'},
  bbnem:{name:'Corazzata Kraken',hp:2100,spd:88,range:640,dmg:120,rld:3.0,shells:5,gold:150,len:144,wid:38,hull:'#52303a',deck:'#241218'},
  boss:{name:'Leviatano',hp:6200,spd:66,range:560,dmg:90,rld:2.2,shells:4,torp:true,trld:9,tn:5,tdmg:380,gold:600,len:184,wid:48,hull:'#3d1f52',deck:'#180b26',boss:true},
  plane:{name:'Bombardiere',hp:110,spd:300,range:150,dmg:16,rld:1.2,shells:1,gold:18,len:34,wid:24,hull:'#5a5f6b',deck:'#2b2e36',fly:true}
};
/* livree casuali per i nemici (squadra corsara eterogenea) */
const ENEMY_CAMOS=[
  {h:'#7c3f2d',d:'#d8b28a'},{h:'#4a3b68',d:'#b9a8dd'},{h:'#8a2f2f',d:'#f0b3a8'},
  {h:'#35543a',d:'#c3ddba'},{h:'#44506e',d:'#c9d4ec'},{h:'#6e4a1f',d:'#ecd9ae'},
  {h:'#52303a',d:'#dfc0c9'},{h:'#0f4a52',d:'#aee8e2'},{h:'#7a2f4a',d:'#eec0d2'},{h:'#33333f',d:'#d4d4dc'}
];
/* alleati AI per la modalità 5v5 */
const ALLIED_TYPES=[
  {name:'Lampo',hp:1000,spd:165,range:430,dmg:42,rld:.7,shells:1,len:70,wid:18,h:'#3a7bd5',d:'#bfe0ff'},
  {name:'Diana',hp:1350,spd:145,range:520,dmg:66,rld:1.0,shells:2,len:92,wid:23,h:'#2f6fae',d:'#cfe6ff'},
  {name:'Pegaso',hp:1550,spd:135,range:540,dmg:78,rld:1.1,shells:2,len:100,wid:25,h:'#268a8f',d:'#d2f2ef'},
  {name:'Corazziere',hp:2500,spd:115,range:640,dmg:160,rld:2.6,shells:4,len:138,wid:36,h:'#4a6fa8',d:'#dce6f5'}
];
const MODE_INFO={
  wave: {key:'best', pill:'ONDA',    score:'Onde superate',     rec:'Onda',     title:'Onde infinite',
         desc:'Nemici sempre più forti: ogni 5 onde arriva il Leviatano. Sopravvivi più che puoi.'},
  sfida:{key:'bestC',pill:'BOSS',    score:'Leviatani sconfitti',rec:'Boss',     title:'Sfida del Leviatano',
         desc:'Boss su boss: ogni Leviatano affondato ripara la tua nave e ne arriva uno più forte. Quanti ne resisti?'},
  squad:{key:'bestS',pill:'BATTAGLIA',score:'Battaglie vinte',   rec:'Vittorie', title:'Battaglia 5 vs 5',
         desc:'Tu + 4 alleati AI contro uno squadrone pirata. Ogni battaglia vinta ricompone la squadra e alza la posta.'}
};

/* ============ PROFILO ============ */
const SAVE_KEY='steelwaves_save_v1';
function defaultProfile(){return {gold:0,best:1,bestC:0,bestS:0,mode:'wave',owned:['vedetta'],sel:'vedetta',camo:0,ug:{hp:0,dmg:0,eng:0}};}
let profile;
function loadProfile(){
  try{profile=JSON.parse(localStorage.getItem(SAVE_KEY));}catch(e){profile=null;}
  if(!profile||!profile.owned)profile=defaultProfile();
  const d=defaultProfile();
  for(const k in d){ if(profile[k]===undefined)profile[k]=d[k]; }
}
function saveProfile(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(profile));}catch(e){}}
const ownedShip=id=>profile.owned.includes(id);
function shipStats(id){
  const b=SHIPS.find(s=>s.id===id);
  let res=1;
  try{ if(window.SW_META&&window.SW_META.resonanceMult) res=window.SW_META.resonanceMult(id); }catch(e){}
  return {hp:Math.round(b.hp*UPG[0].mult(profile.ug.hp)*res),
          dmg:Math.round(b.dmg*UPG[1].mult(profile.ug.dmg)*res),
          spd:Math.round(b.spd*UPG[2].mult(profile.ug.eng)*100)/100};
}

/* ============ STATO BATTAGLIA ============ */
const B={running:false,paused:false,over:false,t:0,deathT:0,
  cam:{x:0,y:0},zoom:1,targetZoom:1,
  player:null,enemies:[],shells:[],torps:[],parts:[],floats:[],drops:[],
  islands:[],wave:0,kills:0,earn:0,spawnQ:[],spawnT:0,waveDelay:0,
  autoAim:true,aimMode:false,aimA:0,aimPt:{x:0,y:0},shake:0};

const cvs=$('game-canvas'),ctx=cvs.getContext('2d');
let VW=0,VH=0,DPR=1,isTouch=false;
function resize(){
  DPR=clamp(window.devicePixelRatio||1,1,2);
  VW=window.innerWidth;VH=window.innerHeight;
  cvs.width=Math.round(VW*DPR);cvs.height=Math.round(VH*DPR);
  B.targetZoom=(VW>=VH)?VH/720:VW/640;
  try{joyCenter();}catch(e){}
}
window.addEventListener('resize',resize);
resize();
try{isTouch=('ontouchstart'in window)&&navigator.maxTouchPoints>0;}catch(e){}

/* ============ AUDIO ============ */
let AC=null,master=null,muted=false;
function audioOn(){
  if(AC){if(AC.state==='suspended')AC.resume();return;}
  try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=.45;master.connect(AC.destination);}catch(e){}
}
function beep(f,d,type,v,slide){
  if(!AC||!master)return;
  const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'square';o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+d);
  g.gain.setValueAtTime(v||.15,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.02);
}
function noise(d,vol,f0,f1){
  if(!AC||!master)return;
  const t=AC.currentTime,n=Math.floor(AC.sampleRate*d),buf=AC.createBuffer(1,n,AC.sampleRate),dd=buf.getChannelData(0);
  for(let i=0;i<n;i++)dd[i]=(Math.random()*2-1)*(1-i/n);
  const s=AC.createBufferSource();s.buffer=buf;
  const fl=AC.createBiquadFilter();fl.type='lowpass';
  fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(50,f1),t+d);
  const g=AC.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.connect(fl);fl.connect(g);g.connect(master);s.start(t);
}
const SFX={
  shot:()=>{noise(.14,.14,1500,300);beep(110,.09,'sine',.1,55);},
  hit:()=>beep(210,.07,'square',.09,120),
  boom:()=>{noise(.5,.35,750,60);beep(85,.45,'sawtooth',.12,38);},
  big:()=>{noise(.95,.5,500,35);beep(55,.8,'sawtooth',.16,24);},
  torp:()=>{noise(.28,.16,600,160);beep(320,.16,'sine',.08,100);},
  pickup:()=>{beep(660,.08,'square',.1);setTimeout(()=>beep(990,.1,'square',.1),70);},
  hurt:()=>beep(150,.1,'sawtooth',.1,90),
  wave:()=>{beep(392,.12,'triangle',.14);setTimeout(()=>beep(523,.12,'triangle',.14),110);setTimeout(()=>beep(659,.18,'triangle',.14),220);},
  special:()=>{beep(320,.12,'sawtooth',.12,620);noise(.18,.1,1800,500);},
  crit:()=>beep(920,.09,'square',.1,500)
};

/* ============ INPUT ============ */
const keys=new Set();
document.addEventListener('keydown',e=>{
  audioOn();
  const k=e.key.toLowerCase();keys.add(k);
  if(k===' '||k==='e')useSpecial();
  if(k==='t'||k==='q')useTorp();
  if(k==='r')useRepair();
  if(e.key==='Escape')togglePause();
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
});
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.addEventListener('pointerdown',()=>audioOn(),{passive:true});

const joy={x:0,y:0,power:0,active:false,id:null,cx:0,cy:0};
const joyEl=$('joy-zone'),knobEl=$('joy-knob');
function joyCenter(){const el=$('joy-zone');if(!el)return;const r=el.getBoundingClientRect();joy.cx=r.left+r.width/2;joy.cy=r.top+r.height/2;}
function joyMove(e){
  const r=joyEl.getBoundingClientRect(),max=r.width/2-6;
  let dx=e.clientX-joy.cx,dy=e.clientY-joy.cy;
  const d=Math.hypot(dx,dy);
  joy.power=Math.min(1,d/max);
  if(d>max){dx=(dx/d)*max;dy=(dy/d)*max;}
  joy.x=dx/max;joy.y=dy/max;
  knobEl.style.transform='translate('+dx+'px,'+dy+'px)';
}
function joyEnd(e){if(e.pointerId===joy.id){joy.active=false;joy.id=null;joy.x=0;joy.y=0;joy.power=0;knobEl.style.transform='';}}
joyEl.addEventListener('pointerdown',e=>{audioOn();e.preventDefault();joy.active=true;joy.id=e.pointerId;try{joyEl.setPointerCapture(e.pointerId);}catch(err){}joyMove(e);},{passive:false});
joyEl.addEventListener('pointermove',e=>{if(e.pointerId===joy.id)joyMove(e);},{passive:false});
joyEl.addEventListener('pointerup',joyEnd);joyEl.addEventListener('pointercancel',joyEnd);

// mira/fuoco manuale: dito destro o click mouse
const aimPts=new Set();
function toWorld(cx,cy){return {x:B.cam.x+(cx-VW/2)/B.zoom,y:B.cam.y+(cy-VH/2)/B.zoom};}
function setAimFrom(cx,cy){
  const w=toWorld(cx,cy),pl=B.player;if(!pl)return;
  B.aimA=Math.atan2(w.y-pl.y,w.x-pl.x);
}
cvs.addEventListener('pointerdown',e=>{
  audioOn();if(!B.running||B.over)return;
  const cx=e.clientX,cy=e.clientY;
  if(isTouch&&cx<VW*0.44)return;
  const w=toWorld(cx,cy),pl=B.player;
  if(pl&&B.autoAim){
    let tapped=null,bestD=1e9;
    for(const en of B.enemies){
      if(en.spawnT>0||en.fly)continue;
      const d=dist(w.x,w.y,en.x,en.y);
      if(d<Math.max(en.len*0.7,54)&&d<bestD){bestD=d;tapped=en;}
    }
    if(tapped&&pl.lock!==tapped){
      pl.lock=tapped;
      floatTxt(tapped.x,tapped.y-tapped.len*0.45,'🎯 '+tapped.name,'#ffd166',false);
      SFX.pickup();
    }
  }
  aimPts.add(e.pointerId);
  B.aimMode=true;B.aimPt={x:cx,y:cy};setAimFrom(cx,cy);
  B._qFire=true;
  try{cvs.setPointerCapture(e.pointerId);}catch(err){}
},{passive:false});
cvs.addEventListener('pointermove',e=>{
  if(!aimPts.has(e.pointerId))return;
  B.aimPt={x:e.clientX,y:e.clientY};setAimFrom(e.clientX,e.clientY);
},{passive:false});
function endAimPt(e){aimPts.delete(e.pointerId);if(!aimPts.size)B.aimMode=false;}
cvs.addEventListener('pointerup',endAimPt);
cvs.addEventListener('pointercancel',endAimPt);
cvs.addEventListener('contextmenu',e=>e.preventDefault());

/* pulsanti */
$('btn-torp').addEventListener('pointerdown',e=>{e.preventDefault();audioOn();useTorp();},{passive:false});
$('btn-sp').addEventListener('pointerdown',e=>{e.preventDefault();audioOn();useSpecial();},{passive:false});
$('btn-rep').addEventListener('pointerdown',e=>{e.preventDefault();audioOn();useRepair();},{passive:false});
$('btn-auto').addEventListener('pointerdown',e=>{e.preventDefault();audioOn();B.autoAim=!B.autoAim;$('btn-auto').classList.toggle('off',!B.autoAim);toast(B.autoAim?'Auto-mira: ON':'Auto-mira: OFF — mira col dito/mouse');},{passive:false});
$('pause-btn').addEventListener('click',togglePause);
$('resume-btn').addEventListener('click',()=>{B.paused=false;$('ov-pause').classList.remove('on');});
$('quit-btn').addEventListener('click',()=>{$('ov-pause').classList.remove('on');B.paused=false;B.over=false;endBattle();});
$('again-btn').addEventListener('click',()=>{$('ov-over').classList.remove('on');endBattle(false);startBattle();});
$('port-btn').addEventListener('click',()=>{$('ov-over').classList.remove('on');endBattle();});
$('battle-btn').addEventListener('click',()=>{audioOn();startBattle();});
$('help-toggle').addEventListener('click',()=>{$('help-box').hidden=!$('help-box').hidden;});
function togglePause(){if(!B.running||B.over)return;B.paused=!B.paused;$('ov-pause').classList.toggle('on',B.paused);}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&B.running&&!B.over&&!B.paused)togglePause();});

/* ============ PORTO UI ============ */
function fmtN(n){return Math.round(n).toLocaleString('it-IT');}
function uiGold(){$('gold-txt').textContent=fmtN(profile.gold);}
function buildFleet(){
  const g=$('fleet-grid');g.innerHTML='';
  SHIPS.forEach(s=>{
    const own=ownedShip(s.id),st=shipStats(s.id);
    const div=document.createElement('div');
    div.className='ship-card'+(own?'':' locked')+(profile.sel===s.id?' sel':'');
    const bars=[{v:s.hp/3500},{v:s.dmg/220},{v:s.spd/230},{v:(s.torp?s.tn/5:0.25)}];
    div.innerHTML='<div class="cost">'+(own?(profile.sel===s.id?'✓ in uso':'✓'):'🪙 '+s.cost)+'</div>'+
      '<div class="ico">'+(own?s.emoji:'🔒')+'</div><div class="nm">'+esc(s.name)+'</div>'+
      '<div class="cl">'+esc(s.cls)+'</div>'+
      '<div class="mini-bars">'+bars.map(b=>'<i class="'+(b.v>=0.5?'on':'')+'"></i>').join('')+'</div>'+
      '<div class="st"><span>Vita</span><b>'+st.hp+'</b><span>Vel</span><b>'+st.spd+'</b>'+
      '<span>Cannone</span><b>'+st.dmg+'/colpo</b>'+
      (s.torp?'<span>Siluri</span><b>'+s.tn+'×'+s.tdmg+'</b>':'<span>Speciale</span><b>'+esc(s.sp.ico)+'</b>')+
      '<span>Speciale</span><b>'+esc(s.sp.name)+'</b></div>';
    div.addEventListener('click',()=>{
      if(!own){
        if(profile.gold>=s.cost){profile.gold-=s.cost;profile.owned.push(s.id);profile.sel=s.id;saveProfile();buildFleet();uiGold();toast('🛳️ '+s.name+' sbloccata e selezionata!');SFX.pickup();}
        else toast('🪙 Servono '+s.cost+' monete d\'oro');
        return;
      }
      profile.sel=s.id;saveProfile();buildFleet();toast('Nave selezionata: '+s.name);
    });
    g.appendChild(div);
  });
}
function buildCamos(){
  const r=$('camo-row');r.innerHTML='';
  CAMOS.forEach((cm,i)=>{
    const b=document.createElement('button');
    b.className='camo';b.setAttribute('aria-pressed',String(i===profile.camo));
    b.innerHTML='<span style="display:block;position:absolute;inset:0 0 52% 0;background:'+cm.h+'"></span>'+
      '<span style="display:block;position:absolute;left:0;right:0;bottom:0;height:52%;background:'+cm.d+'"></span>';
    b.title=cm.name;
    b.addEventListener('click',()=>{profile.camo=i;saveProfile();buildCamos();});
    r.appendChild(b);
  });
}
function buildUpgrades(){
  const r=$('ug-row');r.innerHTML='';
  UPG.forEach(u=>{
    const lvl=profile.ug[u.id],cost=u.cost[lvl];
    const card=document.createElement('div');card.className='ug-card';
    card.innerHTML='<div class="nm">'+u.icon+' '+esc(u.name)+'</div>'+
      '<div class="lv"><span>Livello '+lvl+'/'+u.max+'</span>'+
      '<span class="lv-dots">'+Array.from({length:u.max},(_,i)=>'<i class="'+(i<lvl?'on':'')+'"></i>').join('')+'</span></div>'+
      '<button class="btn gold buy" '+(cost==null?'disabled':'')+'>'+(cost==null?'MAX':'🪙 '+cost)+'</button>';
    card.querySelector('.buy').addEventListener('click',()=>{
      if(cost==null)return;
      if(profile.gold>=cost){profile.gold-=cost;profile.ug[u.id]++;saveProfile();buildUpgrades();uiGold();SFX.pickup();}
      else toast('🪙 Non hai abbastanza oro');
    });
    r.appendChild(card);
  });
}
function syncModeUI(){
  const m=profile.mode||'wave';
  Array.prototype.forEach.call($('mode-row').children,b=>{
    b.setAttribute('aria-pressed',String(b.dataset.mode===m));
  });
  $('mode-desc').textContent=MODE_INFO[m].title+' — '+MODE_INFO[m].desc;
  const mi=MODE_INFO[m];
  $('rec-txt').textContent=mi.rec+' '+Math.max(profile[mi.key]||0,(m==='wave'?1:0));
}
function renderMenu(){uiGold();syncModeUI();buildFleet();buildCamos();buildUpgrades();}
(function(){
  Array.prototype.forEach.call($('mode-row').children,b=>{
    b.addEventListener('click',()=>{profile.mode=b.dataset.mode;saveProfile();syncModeUI();toast('Modalità: '+MODE_INFO[profile.mode].title);});
  });
})();

/* ============ BATTAGLIA ============ */
const WORLDLIM=5000;
function makeIslands(){
  B.islands=[];
  for(let i=0;i<6;i++){
    let x,y,r,ok=false,tries=0;
    while(!ok&&tries++<70){
      x=rand(-3800,3800);y=rand(-3800,3800);r=rand(140,260);
      ok=dist(x,y,0,0)>650;
      for(const is of B.islands)if(ok&&dist(x,y,is.x,is.y)<r+is.r+300)ok=false;
    }
    if(ok)B.islands.push({x,y,r});
  }
}
function startBattle(){
  swEmit('battleStart',{mode:profile.mode||'wave',ship:profile.sel});
  B.running=true;B.paused=false;B.over=false;B.t=0;B.deathT=0;
  B.wave=0;B.kills=0;B.earn=0;B.spawnQ=[];B.enemies.length=0;B.shells.length=0;
  B.torps.length=0;B.parts.length=0;B.floats.length=0;B.drops.length=0;
  B.shake=0;B.autoAim=true;
  B.committed=false;
  B._ovShown=false;
  B.mode=profile.mode||'wave';
  B.allies=[];
  const def=SHIPS.find(s=>s.id===profile.sel),st=shipStats(def.id),cm=CAMOS[profile.camo];
  B.player={
    id:def.id,name:def.name,emoji:def.emoji,
    x:0,y:0,ang:-Math.PI/2,gunDir:-Math.PI/2,
    hp:st.hp,maxhp:st.hp,spd:st.spd,turn:def.turn,range:def.range,
    dmg:st.dmg,rld:def.rld,rldT:0,shells:def.shells,
    torp:def.torp,trld:def.trld,torpT:0,tn:def.tn,tdmg:def.tdmg,ts:def.ts,
    aa:def.aa,aar:def.aar,aaT:0,
    sp:{kind:def.sp.kind,ico:def.sp.ico,name:def.sp.name,cd:0,cdMax:def.sp.cd},
    len:def.len,wid:def.wid,hull:cm.h,deck:cm.d,
    smokeT:0,diveT:0,boostT:0,burstT:0,shieldT:0,hitFlash:0,nextx3:false,
    repCd:0,repCdMax:18,
    moving:false,wakeT:0
  };
  B.cam.x=B.player.x;B.cam.y=B.player.y;B.zoom=B.targetZoom;
  makeIslands();
  document.body.classList.add('battle');
  $('hud').classList.add('on');
  $('scr-menu').hidden=true;
  $('hp-label').textContent=def.name;
  $('sp-ico').textContent=def.sp.ico;
  $('btn-sp').title=def.sp.name;
  $('btn-auto').classList.remove('off');
  const mi=MODE_INFO[B.mode];
  $('wave-lbl').textContent=mi.pill;
  $('ally-pill').style.display=(B.mode==='squad')?'block':'none';
  $('squad-line').style.display=(B.mode==='squad')?'block':'none';
  if(B.mode==='squad')makeAllies();
  nextWave();
  if(B.mode==='wave')for(let k=0;k<2;k++)spawnEnemyAt('corsaro',460+rand(-40,40),rand(0,TAU));
  if(B.mode==='sfida'){ // una scorta agile per scaldare
    spawnEnemyAt('ddnem',520+rand(-40,40),rand(0,TAU));
  }
  setTimeout(tryRotateTip,600);
}
function endBattle(){
  B.running=false;
  if(!B.committed){
    B.committed=true;
    profile.gold+=B.earn;
    const mi=MODE_INFO[B.mode||'wave'];
    if(B.wave>profile[mi.key])profile[mi.key]=B.wave;
    swEmit('battleEnd',{mode:B.mode||'wave',wave:B.wave,kills:B.kills,earn:B.earn,ship:profile.sel});
  }
  saveProfile();
  document.body.classList.remove('battle');
  $('hud').classList.remove('on');
  $('ov-over').classList.remove('on');
  $('ov-pause').classList.remove('on');
  $('scr-menu').hidden=false;
  renderMenu();
}
function banner(t1,t2,danger){
  $('wb1').textContent=t1;$('wb2').textContent=t2;
  const el=$('wave-banner');el.classList.toggle('danger',!!danger);
  el.classList.add('show');clearTimeout(banner._t);
  banner._t=setTimeout(()=>el.classList.remove('show'),2300);
}
function tryRotateTip(){
  const tip=$('rotate-tip');
  if(isTouch&&VH>VW+140&&!tryRotateTip._d){
    tryRotateTip._d=true;tip.classList.add('show');
    setTimeout(()=>tip.classList.remove('show'),4500);
  }
}

/* onde */
function wavePlan(n){
  const m=B.mode||'wave';
  if(m==='sfida'){ // un Leviatano + scorta crescente
    const q=['boss'];
    const esc=Math.min(2+Math.floor(n*1.2),9);
    const pool=['corsaro2','ddnem','crocnem','crucnem'];
    if(n>=2)pool.push('bbnem');
    for(let i=0;i<esc;i++)q.push(pool[randi(0,pool.length-1)]);
    return q;
  }
  if(m==='squad'){ // squadrone pirata 5 navi
    const pool=['corsaro2','ddnem','crocnem','crucnem'];
    if(n>=2)pool.push('bbnem');
    const q=[];
    for(let i=0;i<5;i++)q.push(pool[randi(0,pool.length-1)]);
    return q;
  }
  const q=[],count=Math.min(4+n*2,26),pool=[];
  pool.push('corsaro','corsaro');
  if(n>=2)pool.push('veliero');
  if(n>=3)pool.push('corsaro2','ddnem');
  if(n>=4)pool.push('crocnem');
  if(n>=5)pool.push('crucnem');
  if(n>=6)pool.push('bbnem');
  for(let i=0;i<count;i++){
    if(n%5===0&&i===0){q.push('boss');continue;}
    const w=Math.min(1,n/8);
    const k=Math.random()<0.2+0.55*w?'heavy':'light';
    q.push(k==='heavy'?pool[randi(Math.max(2,Math.floor(pool.length/2)),pool.length-1)]:pool[randi(0,Math.min(pool.length-1,2+Math.floor(w*2)))]);
    if(n<=1&&q[q.length-1]!=='corsaro')q[q.length-1]='corsaro';
  }
  return q;
}
function nextWave(){
  B.wave++;
  B.spawnQ=wavePlan(B.wave);
  B.spawnT=0.3;
  B.waveDelay=2.6;
  const m=B.mode||'wave';
  if(m==='squad'){makeAllies();}
  const boss=B.spawnQ.includes('boss');
  if(m==='sfida')banner('LEVIATANO '+B.wave,'La sfida continua — boss più forti!','danger');
  else if(m==='squad')banner('BATTAGLIA '+B.wave,'Squadrone pirata in avvicinamento…',false);
  else banner('ONDA '+B.wave,boss?'⚠️ IL LEVIATANO ARRIVA ⚠️':'Nemici in arrivo…',boss);
  $('wave-txt').textContent=B.wave;
  SFX.wave();
}
function spawnEnemy(kind){ spawnEnemyAt(kind); }
function spawnEnemyAt(kind,atDist,atAngle){
  const E=ENEMIES[kind];
  const wMul=B.wave;
  let hp=Math.round(E.hp*(1+Math.min(2,wMul)*0.1)*(E.boss?0.7:1));
  if(E.boss&&B.mode==='sfida')hp=Math.round(hp*(1+(B.wave-1)*0.24));
  if(!E.boss&&!E.fly&&B.mode==='sfida')hp=Math.round(hp*1.15);
  const e={kind,name:E.name,fly:!!E.fly,boss:!!E.boss,
    x:0,y:0,ang:0,gunDir:0,hp:hp,maxhp:hp,spd:E.spd*(0.85+Math.random()*0.3),
    turn:E.boss?0.5:(E.fly?3:1.2),range:E.range,dmg:Math.round(E.dmg*(1+wMul*0.05)),
    rld:E.rld*(0.85+Math.random()*0.4),rldT:rand(.2,1),shells:E.shells,gold:E.gold,
    torp:!!E.torp,trld:E.trld||0,torpT:rand(2,6),tn:E.tn||0,tdmg:E.tdmg||0,
    len:E.len*(1+rand(-.06,.06)),wid:E.wid,hull:E.hull,deck:E.deck,
    spawnT:E.boss?1.2:0.7,planeT:E.boss?2.5:0,wakeT:0,moving:false,
    slowT:0,hitFlash:0,telegraphT:0,telegraphKind:'',baseSpd:E.spd*(0.85+Math.random()*0.3),pIdx:B.enemies.length};
  // livrea casuale per la flotta corsara (il boss mantiene la sua)
  if(!E.fly&&!E.boss){
    const pal=ENEMY_CAMOS[randi(0,ENEMY_CAMOS.length-1)];
    e.hull=pal.h; e.deck=pal.d;
  }
  // unità "elite" (stella) dal 2° scontro
  if(!E.boss&&!E.fly&&B.wave>=2&&Math.random()<0.12){
    e.elite=true;
    e.hp=Math.round(e.hp*1.7); e.maxhp=e.hp;
    e.dmg=Math.round(e.dmg*1.3);
    e.gold=Math.round(e.gold*2.2);
    e.spd*=1.12;
  }
  if(E.boss&&B.mode==='sfida')e.dmg=Math.round(e.dmg*(1+(B.wave-1)*0.06));
  // posizione ai bordi
  const R=Math.max(620,Math.hypot(VW,VH)/2/B.zoom)+60;
  let ok=false,tries=0;
  const a0=(atAngle===undefined)?rand(0,TAU):atAngle;
  while(!ok&&tries++<40){
    const a=atAngle===undefined?rand(0,TAU):a0;
    e.x=B.player.x+Math.cos(a)*(atDist?atDist:rand(R+40,R+260));
    e.y=B.player.y+Math.sin(a)*(atDist?atDist:rand(R+40,R+260));
    ok=dist(e.x,e.y,B.player.x,B.player.y)>550&&dist(e.x,e.y,0,0)<WORLDLIM-150;
    for(const is of B.islands)if(ok&&dist(e.x,e.y,is.x,is.y)<is.r+140)ok=false;
  }
  if(!ok){e.x=clamp(rand(-WORLDLIM,WORLDLIM),-4300,4300);e.y=clamp(rand(-WORLDLIM,WORLDLIM),-4300,4300);}
  B.enemies.push(e);
}
function updateWaves(dt){
  if(B.spawnQ.length){
    B.spawnT-=dt;
    if(B.spawnT<=0){
      B.spawnT=B.spawnQ.length>8?0.55:0.4;
      spawnEnemy(B.spawnQ.shift());
    }
  }else if(!B.enemies.length){
    B.waveDelay-=dt;
    if(B.waveDelay<=0&&B.running&&!B.over){B.waveDelay=2.6;nextWave();}
  }
}
function bonusWave(){B.earn+=40+B.wave*12;floatTxt(B.player.x,B.player.y-60,'Bonus onda +'+(40+B.wave*12)+' 🪙','#ffd166',true);}

/* ============ PROIETTILI / PARTICELLE ============ */
function muzzlePos(ship){return {x:ship.x+Math.cos(ship.gunDir)*(ship.len*0.52),y:ship.y+Math.sin(ship.gunDir)*(ship.len*0.52)};}
function fireShell(ship,dir,player,mult,homing,ally){
  const p={x:ship.x+Math.cos(dir)*(ship.len*0.5),y:ship.y+Math.sin(dir)*(ship.len*0.5)};
  const from=ally?'A':(player?'P':'E');
  const spd=ally?1200:(player?1250:500);
  for(let i=0;i<ship.shells;i++){
    const a=dir+(i-(ship.shells-1)/2)*0.028+rand(-.012,.012);
    B.shells.push({x:p.x,y:p.y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,
      dmg:Math.round(ship.dmg*(mult||1)),from:from,life:2.6,
      color:ally?'#c9f3ff':(player?'#ffe9a8':'#ff9d6e'),
      tid:(from!=='E'&&homing)?homing:null});
  }
}
function fireTorp(x,y,dir,spd,dmg,player,count,fan){
  for(let i=0;i<count;i++){
    const a=dir+(i-(count-1)/2)*fan;
    B.torps.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,dmg,from:player?'P':'E',life:7,r:6});
  }
}
function spawnParts(x,y,kind,scale){
  const s=scale||1;
  if(kind==='splash'){
    for(let i=0;i<6;i++)B.parts.push({x:x+rand(-8,8),y:y+rand(-8,8),vx:rand(-40,40),vy:rand(-50,15),t:0,max:rand(.4,.7),ty:'foam',r:rand(2,5)*s});
    B.parts.push({x,y,t:0,max:.5,ty:'ring',r:5*s,gr:1});
  }else if(kind==='muzzle'){
    for(let i=0;i<4;i++){const a=rand(0,TAU);B.parts.push({x,y,vx:Math.cos(a)*60,vy:Math.sin(a)*60,t:0,max:.16,ty:'spark',r:3});}
  }else if(kind==='boom'){
    for(let i=0;i<16;i++){const a=rand(0,TAU),v=rand(30,160)*s;B.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:0,max:rand(.3,.7),ty:'fire',r:rand(3,8)*s});}
    for(let i=0;i<12;i++){const a=rand(0,TAU),v=rand(10,70)*s;B.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:0,max:rand(.6,1.3),ty:'smoke',r:rand(5,11)*s});}
    B.parts.push({x,y,t:0,max:.6,ty:'ring',r:8*s,gr:1});
  }
}
function floatTxt(x,y,txt,color,big){B.floats.push({x,y,txt,color,big:!!big,t:0,max:1.1});}
function updateParticles(dt){
  for(let i=B.parts.length-1;i>=0;i--){
    const p=B.parts[i];p.t+=dt;
    if(p.t>=p.max){B.parts.splice(i,1);continue;}
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.ty==='fire'||p.ty==='smoke'){p.vx*=.94;p.vy*=.94;}
  }
  for(let i=B.floats.length-1;i>=0;i--){
    const f=B.floats[i];f.t+=dt;f.y-=22*dt;
    if(f.t>=f.max)B.floats.splice(i,1);
  }
}
function shipHit(x,y,ship,pad){
  // controllo multi-punto lungo l'asse della nave per hitbox accurate su navi grandi
  const r=ship.wid*0.54+(pad||0);
  const dx=Math.cos(ship.ang)*ship.len*0.28, dy=Math.sin(ship.ang)*ship.len*0.28;
  return dist(x,y,ship.x,ship.y)<r || dist(x,y,ship.x+dx,ship.y+dy)<r*0.92 || dist(x,y,ship.x-dx,ship.y-dy)<r*0.92;
}
function damagePlayer(dmg){
  const pl=B.player;if(!pl||pl.diveT>0)return;
  const final=pl.shieldT>0?dmg*0.6:dmg;
  pl.hp-=final;pl.hitFlash=0.1;B.shake=Math.min(14,B.shake+3);SFX.hurt();
  floatTxt(pl.x,pl.y-24,'-'+Math.round(final)+(pl.shieldT>0?' 🛡️':''),pl.shieldT>0?'#7fd4ff':'#ff9a8f',false);
  spawnParts(pl.x,pl.y,'splash',.75);
  if(pl.hp<=0){pl.hp=0;diePlayer();}
}
function aimTargetFor(e){
  const pl=B.player;
  let best=pl,bd=pl?dist(e.x,e.y,pl.x,pl.y):1e9;
  for(const a of B.allies){
    const d=dist(e.x,e.y,a.x,a.y);
    if(d<bd){bd=d;best=a;}
  }
  return best;
}
function firstHostileHit(x,y,pad){
  const pl=B.player;
  if(!pl)return null;
  let best=null,bestD=1e9;
  if(pl.diveT<=0&&shipHit(x,y,pl,pad)){bestD=dist(x,y,pl.x,pl.y);best='P';}
  for(const a of B.allies){
    if(shipHit(x,y,a,pad)){
      const d=dist(x,y,a.x,a.y);
      if(d<bestD){bestD=d;best=a;}
    }
  }
  return best;
}
function damageAlly(a,dmg,isTorp){
  a.hp-=dmg;a.hitFlash=0.1;
  floatTxt(a.x,a.y-18,'-'+Math.round(dmg),'#8fd8ff',false);
  spawnParts(a.x,a.y,'splash',.6);
  if(!isTorp)SFX.hit();
  if(a.hp<=0){
    const i=B.allies.indexOf(a);
    if(i>=0)B.allies.splice(i,1);
    spawnParts(a.x,a.y,'boom',1.4);
    SFX.boom();
    if(B.mode==='squad'&&!B.allies.length&&B.running&&!B.over)toast('🚩 Squadra eliminata: ora sei da solo!');
  }
}
function makeAllies(){
  B.allies=[];
  if(B.mode!=='squad')return;
  const scale=1+(B.wave-1)*0.09;
  const offs=[[250,250],[-250,250],[330,-30],[-330,-30]];
  const cx=B.player?B.player.x:0, cy=B.player?B.player.y:0;
  ALLIED_TYPES.forEach((t,i)=>{
    const o=offs[i]||[rand(-340,340),rand(-340,340)];
    const a={
      name:t.name, x:cx+o[0], y:cy+o[1],
      hp:Math.round(t.hp*scale), maxhp:Math.round(t.hp*scale),
      spd:t.spd, range:t.range, dmg:Math.round(t.dmg*scale),
      rld:t.rld, rldT:rand(.2,.8), shells:t.shells,
      len:t.len, wid:t.wid, hull:t.h, deck:t.d,
      ang:0, gunDir:0, wakeT:0, moving:false, lastSpd:0,
      pIdx:100+i
    };
    a.ang=Math.atan2(cy-a.y,cx-a.x); a.gunDir=a.ang;
    B.allies.push(a);
  });
}
function updateAllies(dt){
  if(!B.allies.length)return;
  const pl=B.player;
  for(let i=B.allies.length-1;i>=0;i--){
    const a=B.allies[i];
    a.rldT-=dt; a.wakeT-=dt;
    // bersaglio: nemico più vicino (esclude aerei)
    let tgt=null,td=1e9;
    for(const e of B.enemies){
      if(e.spawnT>0||e.fly)continue;
      const d=dist(a.x,a.y,e.x,e.y);
      if(d<td){td=d;tgt=e;}
    }
    let aimDir=a.ang, mv=0, wantMove=a.ang;
    if(tgt&&td<a.range*2.6){
      aimDir=Math.atan2(tgt.y-a.y,tgt.x-a.x);
      const des=a.range*0.55;
      mv= td>des+80?1:(td<des*0.6?-1:0);
      wantMove=aimDir;
      // fuoco
      a.gunDir=lerpAng(a.gunDir,aimDir,1-Math.exp(-5*dt));
      if(a.rldT<=0&&td<a.range&&Math.abs(angDiff(a.gunDir,aimDir))<0.5){
        a.rldT=a.rld;
        fireShell(a,aimDir,false,1,tgt,true);
      }
    }else if(pl){
      aimDir=Math.atan2(pl.y-a.y,pl.x-a.x);
      const d=dist(a.x,a.y,pl.x,pl.y);
      if(d>260)mv=1; else if(d<150)mv=-1;
      wantMove=aimDir;
      a.gunDir=lerpAng(a.gunDir,aimDir,1-Math.exp(-3*dt));
    }
    a.moving=Math.abs(mv)>0;
    a.ang=lerpAng(a.ang,wantMove,1-Math.exp(-(1.6)*dt));
    a.lastSpd=a.spd;
    if(a.moving){
      const nx=a.x+Math.cos(a.ang)*a.spd*mv*dt;
      const ny=a.y+Math.sin(a.ang)*a.spd*mv*dt;
      if(Math.hypot(nx,ny)>WORLDLIM-120){const an=Math.atan2(ny,nx);a.x=Math.cos(an)*(WORLDLIM-120);a.y=Math.sin(an)*(WORLDLIM-120);}
      else collideIslands(a,nx,ny);
    }
    // scia
    if(a.wakeT<=0&&a.moving){a.wakeT=.09;
      const ba=a.ang+Math.PI;
      B.parts.push({x:a.x+Math.cos(ba)*a.len*.5,y:a.y+Math.sin(ba)*a.len*.5,vx:0,vy:0,t:0,max:.8,ty:'foam',r:rand(2,4)});
    }
    // separazione tra alleati
    for(const o of B.allies){
      if(o===a)continue;
      const d=dist(a.x,a.y,o.x,o.y),minD=(a.wid+o.wid)*1.1;
      if(d<minD&&d>0.01){
        const dir=Math.atan2(a.y-o.y,a.x-o.x);
        const push=(minD-d)*0.5;
        a.x+=Math.cos(dir)*push; a.y+=Math.sin(dir)*push;
      }
    }
  }
}
function damageEnemy(e,dmg,isTorp){
  const crit=!isTorp&&Math.random()<0.12;
  const final=Math.round(dmg*(crit?1.6:1));
  e.hp-=final;e.hitFlash=0.1;
  if(crit)SFX.crit();else SFX.hit();
  floatTxt(e.x,e.y-20,'-'+final,crit?'#ffd166':'#fff',crit);
  if(e.hp<=0)killEnemy(e);
}
function killEnemy(e){
  const i=B.enemies.indexOf(e);if(i<0)return;
  B.enemies.splice(i,1);B.kills++;
  spawnParts(e.x,e.y,'boom',e.boss?3:e.fly?1:1.7);
  if(e.boss)SFX.big();else SFX.boom();
  B.earn+=e.gold;
  B.drops.push({x:e.x,y:e.y,kind:Math.random()<0.13?'crate':'coin',t:0});
  floatTxt(e.x,e.y-30,'+'+e.gold+' 🪙','#ffd166',false);
  if(e.boss){
    if(B.mode==='sfida'||B.mode==='squad'){
      const heal=Math.min(B.player.maxhp,B.player.hp+B.player.maxhp*0.22);
      const amt=heal-B.player.hp; B.player.hp=heal;
      if(amt>1)floatTxt(B.player.x,B.player.y-46,'+'+Math.round(amt)+' 💚','#4de3a0',true);
    }
    banner(B.mode==='sfida'?('LEVIATANO '+B.wave+' AFFONDATO!'):'LEVIATANO AFFONDATO!','+'+e.gold+' oro'+(B.mode==='sfida'?' — scafo riparato!':' — onda superata!'),'danger');
  }
  if(!B.enemies.length&&!B.spawnQ.length&&B.running&&!B.over)bonusWave();
}
function diePlayer(){
  B.over=true;B.deathT=1.25;B.shake=22;
  spawnParts(B.player.x,B.player.y,'boom',3.4);
  SFX.big();
}
function updateProjectiles(dt){
  const pl=B.player;
  // shells
  for(let i=B.shells.length-1;i>=0;i--){
    const s=B.shells[i];
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;
    if(s.life<=0||Math.hypot(s.x,s.y)>WORLDLIM+400){spawnParts(s.x,s.y,'splash',.55);B.shells.splice(i,1);continue;}
    // homing leggero dei colpi amici (più soddisfacente)
    if(s.from!=='E'&&s.tid&&B.enemies.includes(s.tid)&&s.tid.spawnT<=0){
      const cur=Math.atan2(s.vy,s.vx);
      const want=Math.atan2(s.tid.y-s.y,s.tid.x-s.x);
      const turn=clamp(angDiff(cur,want),-9*dt,9*dt);
      const a=cur+turn,sp=Math.hypot(s.vx,s.vy);
      s.vx=Math.cos(a)*sp;s.vy=Math.sin(a)*sp;
    }
    // isole fermano i proiettili nemici (splash)
    for(const is of B.islands){
      if(s.from==='E'&&dist(s.x,s.y,is.x,is.y)<is.r+6){spawnParts(s.x,s.y,'splash',.6);B.shells.splice(i,1);break;}
    }
  }
  for(let i=B.shells.length-1;i>=0;i--){
    const s=B.shells[i];let hit=false;
    if(s.from==='P'||s.from==='A'){
      for(const e of B.enemies){
        if(e.spawnT>0)continue;
        if(shipHit(s.x,s.y,e,8)){damageEnemy(e,s.dmg);spawnParts(s.x,s.y,'muzzle',.7);hit=true;break;}
      }
    }else{ // proiettile nemico: colpisce giocatore o alleati
      const target=firstHostileHit(s.x,s.y,3);
      if(target==='P'){damagePlayer(s.dmg);hit=true;}
      else if(target){(function(a){damageAlly(a,s.dmg);})(target);hit=true;}
    }
    if(hit)B.shells.splice(i,1);
  }
  // torps
  for(let i=B.torps.length-1;i>=0;i--){
    const t=B.torps[i];
    t.x+=t.vx*dt;t.y+=t.vy*dt;t.life-=dt;
    let dead=t.life<=0||Math.hypot(t.x,t.y)>WORLDLIM+400;
    if(!dead)for(const is of B.islands)if(dist(t.x,t.y,is.x,is.y)<is.r+t.r+8){spawnParts(t.x,t.y,'splash',1);dead=true;break;}
    if(!dead){
      if(t.from==='P'){
        for(const e of B.enemies){
          if(e.spawnT>0)continue;
          if(shipHit(t.x,t.y,e,14)){damageEnemy(e,t.dmg,true);dead=true;break;}
        }
      }else{
        const target=firstHostileHit(t.x,t.y,14);
        if(target==='P'){damagePlayer(t.dmg);dead=true;}
        else if(target){damageAlly(target,t.dmg,true);dead=true;}
      }
    }
    if(dead){spawnParts(t.x,t.y,'boom',.9);SFX.boom();B.torps.splice(i,1);}
  }
}
function updateDrops(dt){
  const pl=B.player;
  for(let i=B.drops.length-1;i>=0;i--){
    const d=B.drops[i];d.t+=dt;
    if(d.t>13){B.drops.splice(i,1);continue;}
    const dp=dist(d.x,d.y,pl.x,pl.y);
    const magR=pl.len*1.5+65;
    if(dp<magR&&dp>1){
      const pull=220*(1-dp/magR)+60;
      const a=Math.atan2(pl.y-d.y,pl.x-d.x);
      d.x+=Math.cos(a)*pull*dt;d.y+=Math.sin(a)*pull*dt;
    }
    if(dist(d.x,d.y,pl.x,pl.y)<pl.wid+24){
      if(d.kind==='coin'){B.earn+=10;SFX.pickup();floatTxt(d.x,d.y-16,'+10 🪙','#ffd166',false);}
      else{
        if(pl.hp<pl.maxhp*.98){pl.hp=Math.min(pl.maxhp,pl.hp+pl.maxhp*.22);floatTxt(d.x,d.y-16,'+22% 💚','#4de3a0',false);}
        else if(Math.random()<.5){B.earn+=40;floatTxt(d.x,d.y-16,'+40 🪙','#ffd166',false);}
        else{pl.sp.cd=0;floatTxt(d.x,d.y-16,'Speciale pronto! ✦','#ffb347',false);}
        SFX.pickup();
      }
      B.drops.splice(i,1);
    }
  }
}

/* ============ GIOCATORE ============ */
function updatePlayerShip(dt){
  const pl=B.player;if(!pl)return;
  // input movimento
  let dx=0,dy=0;
  if(joy.active){dx=joy.x;dy=joy.y;}
  if(keys.has('w')||keys.has('arrowup'))dy-=1;
  if(keys.has('s')||keys.has('arrowdown'))dy+=1;
  if(keys.has('a')||keys.has('arrowleft'))dx-=1;
  if(keys.has('d')||keys.has('arrowright'))dx+=1;
  const moving=!!(dx||dy);
  pl.moving=moving;
  if(moving){
    const L=Math.hypot(dx,dy);dx/=L;dy/=L;
    const target=Math.atan2(dy,dx);
    pl.ang=lerpAng(pl.ang,target,1-Math.exp(-pl.turn*dt));
    pl.lastSpd=pl.spd*(pl.boostT>0?1.9:1)*(pl.diveT>0?1.4:1)*(joy.active?0.35+0.65*joy.power:1);
    const spd=pl.lastSpd;
    let nx=pl.x+Math.cos(pl.ang)*spd*dt;
    let ny=pl.y+Math.sin(pl.ang)*spd*dt;
    if(Math.hypot(nx,ny)>WORLDLIM-80){const a=Math.atan2(ny,nx);nx=Math.cos(a)*(WORLDLIM-80);ny=Math.sin(a)*(WORLDLIM-80);}
    collideIslands(pl,nx,ny);
  }
  // scia
  pl.wakeT-=dt;
  if(moving&&pl.wakeT<=0){
    pl.wakeT=0.055;
    const ba=pl.ang+Math.PI;
    B.parts.push({x:pl.x+Math.cos(ba)*pl.len*.5+rand(-3,3),y:pl.y+Math.sin(ba)*pl.len*.5+rand(-3,3),
      vx:rand(-6,6),vy:rand(-6,6),t:0,max:1.1,ty:'foam',r:rand(3,5)});
  }
  // fumo cortina
  if(pl.smokeT>0&&Math.random()<dt*10){
    const a=rand(0,TAU);
    B.parts.push({x:pl.x+Math.cos(a)*rand(16,30),y:pl.y+Math.sin(a)*rand(16,30),vx:0,vy:0,t:0,max:.55,ty:'smoke',r:rand(6,11)});
  }
  // timer
  pl.smokeT=Math.max(0,pl.smokeT-dt);
  pl.diveT=Math.max(0,pl.diveT-dt);
  pl.boostT=Math.max(0,pl.boostT-dt);
  pl.burstT=Math.max(0,pl.burstT-dt);
  pl.shieldT=Math.max(0,(pl.shieldT||0)-dt);
  pl.hitFlash=Math.max(0,(pl.hitFlash||0)-dt);
  pl.repCd=Math.max(0,(pl.repCd||0)-dt);
  pl.rldT-=dt;pl.torpT-=dt;
  if(pl.sp.cd>0)pl.sp.cd=Math.max(0,pl.sp.cd-dt);
  // fumo leggero se scafo critico
  if(pl.hp<pl.maxhp*0.35&&Math.random()<dt*4){
    B.parts.push({x:pl.x+rand(-10,10),y:pl.y+rand(-10,10),vx:rand(-6,6),vy:rand(-14,-4),t:0,max:.7,ty:'smoke',r:rand(4,8)});
  }

  // bersaglio
  let targetA=null;
  if(B.aimMode){targetA=B.aimA;pl.lock=null;}
  else if(B.autoAim){
    // lock-on: concentra il fuoco sul bersaglio finché non affonda
    let best=null;
    if(pl.lock&&B.enemies.includes(pl.lock)&&pl.lock.spawnT<=0&&!pl.lock.fly&&
       dist(pl.x,pl.y,pl.lock.x,pl.lock.y)<pl.range*1.2){best=pl.lock;}
    else{
      let bd=pl.range*1.4;
      for(const e of B.enemies){
        if(e.spawnT>0||e.fly)continue;
        const d=dist(pl.x,pl.y,e.x,e.y);
        if(d<bd){bd=d;best=e;}
      }
      pl.lock=best;
    }
    if(best){
      targetA=Math.atan2(best.y-pl.y,best.x-pl.x);
    }
  }
  if(targetA===null)targetA=pl.ang;
  pl.gunDir=lerpAng(pl.gunDir,targetA,1-Math.exp(-7*dt));
  const aligned=Math.abs(angDiff(pl.gunDir,targetA))<0.09;
  // fuoco
  let fire=false;
  const aimDiff=Math.abs(angDiff(pl.gunDir,targetA));
  if(pl.rldT<=0&&pl.diveT<=0){
    if(B.aimMode)fire=aligned||(B._qFire&&aimDiff<0.55);
    else if(B.autoAim&&nearEnemy(pl.range)&&aimDiff<0.45)fire=true;
  }
  if(fire){
    B._qFire=false;
    pl.rldT=pl.burstT>0?pl.rld*.45:pl.rld;
    let mult=1;
    if(pl.nextx3){mult=3;pl.nextx3=false;}
    let homing=null,bestD=pl.range*0.85;
    if(!B.aimMode){
      for(const e of B.enemies){if(e.spawnT>0)continue;const d=dist(pl.x,pl.y,e.x,e.y);if(d<bestD){bestD=d;homing=e;}}
    }
    fireShell(pl,targetA,true,mult,homing);
    SFX.shot();
    spawnParts(muzzlePos(pl).x,muzzlePos(pl).y,'muzzle');
    B.shake=Math.max(B.shake,1.3);
  }
  // AA vs aerei
  if(pl.aa>0){
    pl.aaT-=dt;
    if(pl.aaT<=0){
      pl.aaT=.2;
      for(let i=B.enemies.length-1;i>=0;i--){
        const e=B.enemies[i];
        if(e.fly&&e.spawnT<=0&&dist(pl.x,pl.y,e.x,e.y)<pl.aar){
          e.hp-=pl.aa*.3;
          B.parts.push({x:e.x,y:e.y,vx:rand(-20,20),vy:rand(-20,20),t:0,max:.12,ty:'spark',r:2});
          if(e.hp<=0)killEnemy(e);
        }
      }
    }
  }
}
function nearEnemy(range){
  for(const e of B.enemies){if(e.spawnT>0)continue;if(dist(B.player.x,B.player.y,e.x,e.y)<range)return true;}
  return false;
}
function collideIslands(ship,nx,ny){
  ship.x=nx;ship.y=ny;
  for(const is of B.islands){
    const d=dist(ship.x,ship.y,is.x,is.y);
    if(d<is.r+ship.wid*.7&&d>0.01){
      const a=Math.atan2(ship.y-is.y,ship.x-is.x);
      ship.x=is.x+Math.cos(a)*(is.r+ship.wid*.7);
      ship.y=is.y+Math.sin(a)*(is.r+ship.wid*.7);
    }
  }
}
function updateEnemies(dt){
  const pl=B.player;if(!pl)return;
  for(let i=B.enemies.length-1;i>=0;i--){
    const e=B.enemies[i];
    if(e.spawnT>0){e.spawnT-=dt;continue;}
    e.rldT-=dt;
    if(e.torpT>0)e.torpT-=dt;
    if(e.hitFlash>0)e.hitFlash=Math.max(0,e.hitFlash-dt);
    if(e.telegraphT>0)e.telegraphT=Math.max(0,e.telegraphT-dt);
    const d=dist(e.x,e.y,pl.x,pl.y);
    const toP=Math.atan2(pl.y-e.y,pl.x-e.x);
    const hidden=pl.smokeT>0||pl.diveT>0;
    if(e.slowT>0){e.slowT-=dt;}
    else if(e.spd<e.baseSpd-0.001){e.spd=Math.min(e.baseSpd,e.spd+e.baseSpd*1.8*dt);}
    if(!e.fly&&e.hp<e.maxhp*0.38&&Math.random()<dt*3.5){
      B.parts.push({x:e.x+rand(-8,8),y:e.y+rand(-8,8),vx:rand(-5,5),vy:rand(-12,-3),t:0,max:.65,ty:'smoke',r:rand(3,7)});
    }
    // scia
    e.wakeT-=dt;
    if(e.wakeT<=0&&e.moving){e.wakeT=.08;
      const ba=e.ang+Math.PI;
      B.parts.push({x:e.x+Math.cos(ba)*e.len*.5,y:e.y+Math.sin(ba)*e.len*.5,vx:0,vy:0,t:0,max:.9,ty:'foam',r:rand(2,4)});
    }
    if(e.fly){
      e.ang=lerpAng(e.ang,toP,1-Math.exp(-2.4*dt));
      e.moving=true;
      e.x+=Math.cos(e.ang)*e.spd*dt;e.y+=Math.sin(e.ang)*e.spd*dt;
      if(Math.hypot(e.x,e.y)>WORLDLIM-70){const a=Math.atan2(e.y,e.x);e.x=Math.cos(a)*(WORLDLIM-70);e.y=Math.sin(a)*(WORLDLIM-70);}
      e.gunDir=e.ang;
      if(e.rldT<=0&&!hidden&&d<e.range){e.rldT=e.rld;fireShell(e,e.ang,false);}
      if(d<e.wid+pl.wid*.5&&pl.diveT<=0){damagePlayer(e.dmg);killEnemy(e);continue;}
      continue;
    }
    // portatore: lancia aerei
    if(e.boss){
      e.planeT-=dt;
      if(e.planeT<=0&&B.enemies.filter(x=>x.fly).length<6){
        e.planeT=3.6;
        for(let k=0;k<3;k++){
          const a=rand(0,TAU);
          const pe={...ENEMIES.plane,spawnT:.3,x:e.x+Math.cos(a)*e.len*.8,y:e.y+Math.sin(a)*e.len*.8,
            ang:a,gunDir:a,rldT:rand(.2,.8),hp:ENEMIES.plane.hp*(1+B.wave*.07),maxhp:ENEMIES.plane.hp*(1+B.wave*.07),
            dmg:ENEMIES.plane.dmg*(1+B.wave*.05),spd:ENEMIES.plane.spd*(.9+Math.random()*.25)};
          B.enemies.push(pe);
        }
      }
    }
    // movimento nemico: chiude, poi orbita nella fascia di tiro
    let mv=0;
    if(d>e.range*.95)mv=1;
    else if(d<e.range*.42)mv=-1;
    const strafe=Math.sin(B.t*1.4+(e.pIdx||0))*0.4;
    const mvA=toP+strafe;
    e.ang=lerpAng(e.ang,mvA,1-Math.exp(-(e.turn||1.2)*dt));
    e.moving=Math.abs(mv)>0;
    if(e.moving){
      const spd=e.spd*(e.slowT>0?0.55:1);
      let nx=e.x+Math.cos(e.ang)*spd*mv*dt;
      let ny=e.y+Math.sin(e.ang)*spd*mv*dt;
      if(Math.hypot(nx,ny)>WORLDLIM-90){const a=Math.atan2(ny,nx);nx=Math.cos(a)*(WORLDLIM-90);ny=Math.sin(a)*(WORLDLIM-90);}
      collideIslands(e,nx,ny);
    }
    // tiro: bersaglio più vicino tra giocatore e alleati
    const st=aimTargetFor(e);
    const sd=st?dist(e.x,e.y,st.x,st.y):1e9;
    e.gunDir=lerpAng(e.gunDir,st?(Math.atan2(st.y-e.y,st.x-e.x)):toP,1-Math.exp(-3*dt));
    // telegraph per corazzate e boss prima di salve/siluri
    if((e.boss||e.kind==='bbnem')&&e.rldT>0&&e.rldT<0.55&&sd<e.range&&!hidden){
      e.telegraphT=Math.max(e.telegraphT,0.12);e.telegraphKind='salvo';
    }
    if(e.torp&&e.torpT>0&&e.torpT<0.65&&d<e.range*.9&&!hidden){
      e.telegraphT=Math.max(e.telegraphT,0.12);e.telegraphKind='torp';
    }
    if(e.rldT<=0&&sd<e.range&&!hidden&&st){
      e.rldT=e.rld;
      const t=sd/640;
      const tvx=st.moving?Math.cos(st.ang)*(st.lastSpd||st.spd||0):0;
      const tvy=st.moving?Math.sin(st.ang)*(st.lastSpd||st.spd||0):0;
      const aim=Math.atan2((st.y+tvy*t)-e.y,(st.x+tvx*t)-e.x);
      fireShell(e,aim,false);
    }
    if(e.torp&&e.torpT<=0&&d<e.range*.9&&!hidden){
      e.torpT=e.trld;
      fireTorp(e.x,e.y,toP,150,e.tdmg,false,e.tn,0.42);
      SFX.torp();
    }
    // collisione con il giocatore
    if(d<e.wid*.55+pl.wid*.55&&pl.diveT<=0){
      damagePlayer(e.dmg*.35);
      damageEnemy(e,80,true);
      spawnParts((e.x+pl.x)/2,(e.y+pl.y)/2,'boom',.8);
      B.shake=Math.min(15,B.shake+4);
    }
  }
}

/* ============ SPECIALI ============ */
function useSpecial(){
  const pl=B.player;if(!pl||!B.running||B.over)return;
  const sp=pl.sp;
  if(sp.cd>0){toast('Speciale in ricarica ('+Math.ceil(sp.cd)+'s)');return;}
  sp.cd=sp.cdMax;
  const c=sp.kind;
  if(c==='boost'){pl.boostT=3;floatTxt(pl.x,pl.y-28,'⚡ CAVALCATA!','#ffd166',true);}
  else if(c==='smoke'){pl.smokeT=4.5;for(let i=0;i<10;i++){const a=rand(0,TAU);B.parts.push({x:pl.x+Math.cos(a)*rand(10,26),y:pl.y+Math.sin(a)*rand(10,26),vx:0,vy:0,t:0,max:.6,ty:'smoke',r:rand(6,12)});}}
  else if(c==='burst'){pl.burstT=4;floatTxt(pl.x,pl.y-28,'🔥 RAFICA!','#ffd166',true);}
  else if(c==='repair'){pl.hp=Math.min(pl.maxhp,pl.hp+pl.maxhp*.3);floatTxt(pl.x,pl.y-28,'+30% 💚','#4de3a0',true);}
  else if(c==='slow'){
    let n=0;
    for(const e of B.enemies){if(e.spawnT>0||e.fly)continue;if(dist(pl.x,pl.y,e.x,e.y)<560){e.slowT=4;e.baseSpd=e.spd;e.spd=e.baseSpd*.45;n++;}}
    floatTxt(pl.x,pl.y-28,n?'📡 RADAR — '+n+' nemici rallentati!':'📡 Nessun nemico in zona','#7fd4ff',true);
  }
  else if(c==='aabarrage'){
    for(let i=B.enemies.length-1;i>=0;i--){
      const e=B.enemies[i];if(e.spawnT>0)continue;
      if(e.fly&&dist(pl.x,pl.y,e.x,e.y)<460)damageEnemy(e,300);
      else if(!e.fly&&dist(pl.x,pl.y,e.x,e.y)<300)damageEnemy(e,260);
    }
    spawnParts(pl.x,pl.y,'boom',1.8);B.shake=Math.min(15,B.shake+6);SFX.boom();
  }
  else if(c==='nextx3'){pl.nextx3=true;floatTxt(pl.x,pl.y-28,'🎯 PROSSIMO COLPO ×3','#ffd166',true);}
  else if(c==='shock'){
    for(let i=B.enemies.length-1;i>=0;i--){
      const e=B.enemies[i];if(e.spawnT>0)continue;
      const d=dist(pl.x,pl.y,e.x,e.y);
      if(d<320){damageEnemy(e,330);const a=Math.atan2(e.y-pl.y,e.x-pl.x);e.x+=Math.cos(a)*130;e.y+=Math.sin(a)*130;}
    }
    spawnParts(pl.x,pl.y,'boom',2.2);B.shake=Math.min(18,B.shake+9);SFX.big();
  }
  else if(c==='broadside'){
    for(let i=0;i<18;i++){
      const a=(i/18)*TAU;
      B.shells.push({x:pl.x+Math.cos(a)*pl.len*.55,y:pl.y+Math.sin(a)*pl.len*.55,
        vx:Math.cos(a)*880,vy:Math.sin(a)*880,dmg:Math.round(pl.dmg*.6),from:'P',life:2.3,color:'#ffe9a8'});
    }
    B.shake=Math.min(20,B.shake+10);SFX.big();
  }
  else if(c==='strike'){
    floatTxt(pl.x,pl.y-28,'💣 INCURSIONE AEREA!','#ffd166',true);
    setTimeout(()=>{
      const ts=B.enemies.filter(e=>e.spawnT<=0).sort((a,b)=>dist(pl.x,pl.y,a.x,a.y)-dist(pl.x,pl.y,b.x,b.y)).slice(0,3);
      ts.forEach((e,i)=>{
        setTimeout(()=>{if(B.enemies.includes(e)){damageEnemy(e,380);spawnParts(e.x,e.y,'boom',1.3);}},250+i*180);
      });
    },120);
  }
  else if(c==='dive'){pl.diveT=3.5;floatTxt(pl.x,pl.y-28,'🤿 IMMERSIONE','#7fd4ff',true);}
  else if(c==='torpnet'){
    const dir=B.aimMode?B.aimA:pl.ang;
    for(let i=0;i<9;i++)fireTorp(pl.x+Math.cos(dir)*pl.len*.6,pl.y+Math.sin(dir)*pl.len*.6,dir+(i-4)*0.17,pl.ts,Math.round(pl.tdmg*.8),true,1,0);
    floatTxt(pl.x,pl.y-28,'🌀 RETE DI SILURI!','#9be8ff',true);
  }
  SFX.special();
}
function useTorp(){
  const pl=B.player;if(!pl||!B.running||B.over)return;
  if(!pl.torp){toast('Questa nave non ha siluri');return;}
  if(pl.torpT>0){toast('Siluri in ricarica ('+Math.ceil(pl.torpT)+'s)');return;}
  pl.torpT=pl.trld;
  const dir=B.aimMode?B.aimA:pl.ang;
  const m=muzzlePos(pl);
  fireTorp(m.x,m.y,dir,pl.ts,pl.tdmg,true,pl.tn,0.32);
  floatTxt(m.x+Math.cos(dir)*18,m.y+Math.sin(dir)*18,'💣','#9be8ff',true);
  SFX.torp();
}
function useRepair(){
  const pl=B.player;if(!pl||!B.running||B.over)return;
  if(pl.repCd>0){toast('Riparazione in ricarica ('+Math.ceil(pl.repCd)+'s)');return;}
  pl.repCd=pl.repCdMax;
  pl.shieldT=1.8;
  const heal=Math.round(pl.maxhp*0.2);
  pl.hp=Math.min(pl.maxhp,pl.hp+heal);
  floatTxt(pl.x,pl.y-30,'+'+heal+' 💚 🛡️','#4de3a0',true);
  spawnParts(pl.x,pl.y,'ring',1.4);
  SFX.pickup();
}

/* ============ RENDER ============ */
function render(dt){
  ctx.save();
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.clearRect(0,0,VW,VH);
  const shx=(Math.random()-.5)*B.shake,shy=(Math.random()-.5)*B.shake;
  B.shake*=.87;
  const pl=B.player;
  if(pl&&!B.over){
    B.cam.x=lerp(B.cam.x,pl.x,1-Math.exp(-3.4*dt));
    B.cam.y=lerp(B.cam.y,pl.y,1-Math.exp(-3.4*dt));
  }
  B.zoom=lerp(B.zoom,B.targetZoom,1-Math.exp(-2.5*dt));
  // Sfondo mare e onde disegnati in coordinate schermo così coprono sempre tutto il viewport
  drawSea(dt);
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,VW,VH);ctx.clip();
  ctx.translate(shx+VW/2,shy+VH/2);
  ctx.scale(B.zoom,B.zoom);
  ctx.translate(-B.cam.x,-B.cam.y);
  drawSeaBounds();
  drawIslands();
  for(const d of B.drops){
    const bob=Math.sin(B.t*4+d.t)*5;
    ctx.font='22px sans-serif';ctx.textAlign='center';
    ctx.fillText(d.kind==='crate'?'🎁':'🪙',d.x,d.y+bob);
  }
  drawTorps();
  drawShips();
  drawShells();
  drawParticles();
  ctx.restore();
  // Mira manuale (crosshair in screen space)
  if(B.aimMode&&B.running&&!B.over){
    const ax=B.aimPt.x,ay=B.aimPt.y;
    ctx.save();
    ctx.strokeStyle='rgba(255,215,102,.85)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(ax,ay,16,0,TAU);ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax-24,ay);ctx.lineTo(ax-8,ay);
    ctx.moveTo(ax+8,ay);ctx.lineTo(ax+24,ay);
    ctx.moveTo(ax,ay-24);ctx.lineTo(ax,ay-8);
    ctx.moveTo(ax,ay+8);ctx.lineTo(ax,ay+24);
    ctx.stroke();
    ctx.restore();
  }
  // vignetta
  const vg=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.3,VW/2,VH/2,Math.max(VW,VH)*.75);
  vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(2,8,18,.3)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,VW,VH);
  ctx.restore();
}
function drawSea(dt){
  const g=ctx.createLinearGradient(0,0,0,VH);
  g.addColorStop(0,'#0a4a6e');g.addColorStop(.5,'#0e5f8a');g.addColorStop(1,'#0a4a6e');
  ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
  // righe d'onda ancorate al mondo ma disegnate in screen space
  ctx.lineWidth=1.3;
  const step=56;
  const t=B.t*.9;
  const topW=B.cam.y-(VH/2)/B.zoom;
  const botW=B.cam.y+(VH/2)/B.zoom;
  const startWy=Math.floor(topW/step)*step;
  ctx.strokeStyle='rgba(255,255,255,.048)';
  for(let wy=startWy;wy<=botW+step;wy+=step){
    const sy=(wy-B.cam.y)*B.zoom+VH/2;
    ctx.beginPath();
    for(let sx=-20;sx<=VW+20;sx+=18){
      const wx=B.cam.x+(sx-VW/2)/B.zoom;
      const y=sy+Math.sin(wx*.028+t+wy*.02)*3.5*B.zoom;
      if(sx===-20)ctx.moveTo(sx,y);else ctx.lineTo(sx,y);
    }
    ctx.stroke();
  }
  if(B.parts.filter(p=>p.ty==='glint').length<14&&Math.random()<.05){
    B.parts.push({x:B.cam.x+rand(-VW,VW)/B.zoom,y:B.cam.y+rand(-VH,VH)/B.zoom,vx:0,vy:0,t:0,max:rand(.8,1.6),ty:'glint',r:rand(1,2.4)});
  }
}
function drawSeaBounds(){
  // Zona abissale fuori dal campo di battaglia circolare (WORLDLIM)
  ctx.save();
  ctx.fillStyle='rgba(3,12,24,.58)';
  ctx.beginPath();
  ctx.arc(0,0,WORLDLIM+4000,0,TAU);
  ctx.arc(0,0,WORLDLIM,0,TAU,true);
  ctx.fill();
  const pl=B.player;
  const nearEdge=pl&&Math.hypot(pl.x,pl.y)>WORLDLIM-550;
  ctx.strokeStyle=nearEdge?'rgba(255,107,122,.7)':'rgba(77,216,255,.32)';
  ctx.lineWidth=nearEdge?6:4;
  ctx.setLineDash([28,20]);
  ctx.beginPath();ctx.arc(0,0,WORLDLIM,0,TAU);ctx.stroke();
  ctx.setLineDash([]);
  // Boe di confine attorno al perimetro
  const buoys=36;
  for(let i=0;i<buoys;i++){
    const a=(i/buoys)*TAU;
    const bx=Math.cos(a)*WORLDLIM,by=Math.sin(a)*WORLDLIM;
    if(Math.abs(bx-B.cam.x)>VW/B.zoom+120||Math.abs(by-B.cam.y)>VH/B.zoom+120)continue;
    ctx.fillStyle=(i%2===0)?'#ff6b7a':'#ffd166';
    ctx.beginPath();ctx.arc(bx,by,7,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=2;ctx.stroke();
  }
  ctx.restore();
}
function drawIslands(){
  for(const is of B.islands){
    ctx.fillStyle='#c9a86a';ctx.beginPath();ctx.arc(is.x,is.y,is.r,0,TAU);ctx.fill();
    ctx.fillStyle='#94b76a';ctx.beginPath();ctx.arc(is.x,is.y,is.r*.84,0,TAU);ctx.fill();
    ctx.fillStyle='#5f8a4a';ctx.beginPath();ctx.arc(is.x-is.r*.18,is.y-is.r*.12,is.r*.5,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.3)';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(is.x,is.y,is.r+3,0,TAU);ctx.stroke();
  }
}
function boat(ship,isPlayer){
  ctx.save();ctx.translate(ship.x,ship.y);ctx.rotate(ship.ang);
  const L=ship.len,W=ship.wid;
  // ombra in acqua
  ctx.save();ctx.translate(3,5);
  ctx.beginPath();
  ctx.moveTo(L*.62,0);
  ctx.quadraticCurveTo(L*.2,-W*.55,-L*.45,-W*.52);
  ctx.lineTo(-L*.52,-W*.28);ctx.lineTo(-L*.52,W*.28);
  ctx.lineTo(-L*.45,W*.52);
  ctx.quadraticCurveTo(L*.2,W*.55,L*.62,0);
  ctx.closePath();
  ctx.fillStyle='rgba(0,10,22,.34)';ctx.fill();
  ctx.restore();
  // onda di prua quando in movimento
  if(ship.moving){
    ctx.strokeStyle='rgba(215,245,255,.42)';ctx.lineWidth=2.2;
    ctx.beginPath();
    ctx.moveTo(L*.64,0);ctx.quadraticCurveTo(L*.32,-W*.52,-L*.18,-W*.82);
    ctx.moveTo(L*.64,0);ctx.quadraticCurveTo(L*.32,W*.52,-L*.18,W*.82);
    ctx.stroke();
  }
  // scafo
  ctx.beginPath();
  ctx.moveTo(L*.62,0);
  ctx.quadraticCurveTo(L*.2,-W*.56,-L*.45,-W*.52);
  ctx.lineTo(-L*.52,-W*.28);ctx.lineTo(-L*.52,W*.28);
  ctx.lineTo(-L*.45,W*.52);
  ctx.quadraticCurveTo(L*.2,W*.56,L*.62,0);
  ctx.closePath();
  ctx.fillStyle=ship.hull;ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=1.4;ctx.stroke();
  // ponte
  ctx.beginPath();
  ctx.moveTo(L*.44,0);ctx.lineTo(-L*.32,-W*.36);ctx.lineTo(-L*.43,-W*.16);
  ctx.lineTo(-L*.43,W*.16);ctx.lineTo(-L*.32,W*.36);ctx.closePath();
  ctx.fillStyle=ship.deck;ctx.fill();
  // dettagli specifici per classe / boss
  if(ship.id==='aquila'){
    // ponte di volo portaerei
    ctx.fillStyle='#243140';
    ctx.fillRect(-L*.38,-W*.34,L*.78,W*.68);
    ctx.strokeStyle='rgba(255,230,150,.7)';ctx.lineWidth=1.4;ctx.setLineDash([6,5]);
    ctx.beginPath();ctx.moveTo(-L*.34,0);ctx.lineTo(L*.36,0);ctx.stroke();
    ctx.setLineDash([]);
  }else if(ship.id==='delfino'){
    // torretta sottomarino
    ctx.fillStyle='#1b2735';
    ctx.beginPath();ctx.ellipse(0,0,L*.16,W*.24,0,0,TAU);ctx.fill();
  }else{
    // plancia comando e fumaiolo
    ctx.fillStyle='rgba(20,30,42,.88)';
    ctx.fillRect(-L*.14,-W*.22,L*.24,W*.44);
    ctx.fillStyle='rgba(255,255,255,.18)';
    ctx.fillRect(-L*.1,-W*.15,L*.09,W*.3);
    ctx.fillStyle='#141b24';
    ctx.beginPath();ctx.arc(-L*.02,0,W*.15,0,TAU);ctx.fill();
    if(ship.boss){
      ctx.strokeStyle='#ff6b7a';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(-L*.02,0,W*.15,0,TAU);ctx.stroke();
    }
  }
  // torrette (sparano verso gunDir)
  const da=angDiff(ship.gunDir,ship.ang);
  const spots=ship.len>=120
    ?[{x:L*.34,s:-1},{x:L*.34,s:1},{x:L*.12,s:0},{x:-L*.28,s:-1},{x:-L*.28,s:1}]
    :[{x:L*.3,s:-1},{x:L*.3,s:1},{x:-L*.28,s:-1},{x:-L*.28,s:1}];
  for(const tp of spots){
    ctx.save();ctx.translate(tp.x,tp.s*W*.24);ctx.rotate(da);
    ctx.fillStyle='#22303f';
    ctx.beginPath();ctx.arc(0,0,W*.18,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#101822';
    ctx.fillRect(1,-W*.08,W*.34,W*.06);
    ctx.fillRect(1,W*.02,W*.34,W*.06);
    ctx.restore();
  }
  // flash bianco quando colpita
  if(ship.hitFlash>0){
    ctx.fillStyle='rgba(255,255,255,'+clamp(ship.hitFlash*6,0,0.65)+')';
    ctx.beginPath();
    ctx.moveTo(L*.62,0);
    ctx.quadraticCurveTo(L*.2,-W*.56,-L*.45,-W*.52);
    ctx.lineTo(-L*.52,-W*.28);ctx.lineTo(-L*.52,W*.28);
    ctx.lineTo(-L*.45,W*.52);
    ctx.quadraticCurveTo(L*.2,W*.56,L*.62,0);
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
function drawPlane(e){
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);
  ctx.fillStyle='rgba(0,0,0,.25)';
  ctx.beginPath();ctx.ellipse(4,8,e.len*.45,e.wid*.45,0,0,TAU);ctx.fill();
  ctx.fillStyle=e.hull;
  ctx.beginPath();ctx.ellipse(0,0,e.len*.5,e.wid*.24,0,0,TAU);ctx.fill();
  ctx.fillStyle='#c4d4e0';
  ctx.fillRect(-e.len*.12,-e.wid*.55,e.len*.28,e.wid*1.1);
  ctx.fillStyle='#ff6b7a';
  ctx.beginPath();ctx.arc(e.len*.22,0,3,0,TAU);ctx.fill();
  ctx.restore();
}
function drawShips(){
  const pl=B.player;
  if(pl){
    // anello tattico giocatore + eventuale scudo
    ctx.save();
    ctx.strokeStyle=pl.shieldT>0?'rgba(77,227,160,.75)':'rgba(77,216,255,.26)';
    ctx.lineWidth=pl.shieldT>0?3:1.5;
    ctx.beginPath();ctx.arc(pl.x,pl.y,pl.len*0.62,0,TAU);ctx.stroke();
    if(pl.diveT>0)ctx.globalAlpha=.28;
    boat(pl,true);
    ctx.restore();
    // linea bersaglio manual aim
    if(B.aimMode){
      const w=toWorld(B.aimPt.x,B.aimPt.y);
      ctx.save();
      ctx.strokeStyle='rgba(255,215,102,.42)';ctx.lineWidth=1.8;ctx.setLineDash([7,8]);
      ctx.beginPath();
      ctx.moveTo(pl.x+Math.cos(B.aimA)*(pl.len*.55),pl.y+Math.sin(B.aimA)*(pl.len*.55));
      ctx.lineTo(w.x,w.y);
      ctx.stroke();ctx.setLineDash([]);
      ctx.restore();
    }else if(B.autoAim){
      let best=(pl.lock&&B.enemies.includes(pl.lock)&&pl.lock.spawnT<=0&&!pl.lock.fly)?pl.lock:null;
      if(!best){
        let bd=pl.range*1.2;
        for(const e of B.enemies){if(e.spawnT>0||e.fly)continue;const d=dist(pl.x,pl.y,e.x,e.y);if(d<bd){bd=d;best=e;}}
      }
      if(best){
        const a=Math.atan2(best.y-pl.y,best.x-pl.x);
        ctx.strokeStyle='rgba(255,215,0,.55)';ctx.lineWidth=2;ctx.setLineDash([6,7]);
        ctx.beginPath();
        ctx.moveTo(pl.x+Math.cos(a)*(pl.len*.6),pl.y+Math.sin(a)*(pl.len*.6));
        ctx.lineTo(pl.x+Math.cos(a)*(pl.len*.6+54),pl.y+Math.sin(a)*(pl.len*.6+54));
        ctx.stroke();ctx.setLineDash([]);
        // mirino lock-on sul nemico agganciato
        const r=Math.max(best.len*0.58,28)+Math.sin(B.t*7)*3;
        ctx.save();ctx.strokeStyle='rgba(255,209,102,.9)';ctx.lineWidth=2.2;
        const c=10;
        ctx.beginPath();
        ctx.moveTo(best.x-r,best.y-r+c);ctx.lineTo(best.x-r,best.y-r);ctx.lineTo(best.x-r+c,best.y-r);
        ctx.moveTo(best.x+r-c,best.y-r);ctx.lineTo(best.x+r,best.y-r);ctx.lineTo(best.x+r,best.y-r+c);
        ctx.moveTo(best.x-r,best.y+r-c);ctx.lineTo(best.x-r,best.y+r);ctx.lineTo(best.x-r+c,best.y+r);
        ctx.moveTo(best.x+r-c,best.y+r);ctx.lineTo(best.x+r,best.y+r);ctx.lineTo(best.x+r,best.y+r-c);
        ctx.stroke();ctx.restore();
      }
    }
  }
  for(const e of B.enemies){
    if(e.spawnT>0){
      ctx.globalAlpha=.4+.5*Math.abs(Math.sin(B.t*18));
      if(e.fly)drawPlane(e);else boat(e,false);
      ctx.globalAlpha=1;
      continue;
    }
    if(e.telegraphT>0&&!e.fly){
      ctx.save();
      ctx.strokeStyle=e.telegraphKind==='torp'?'rgba(255,107,122,.78)':'rgba(255,179,71,.78)';
      ctx.lineWidth=3;ctx.setLineDash([8,6]);
      ctx.beginPath();ctx.arc(e.x,e.y,e.len*.64+Math.sin(B.t*20)*3,0,TAU);ctx.stroke();
      ctx.setLineDash([]);ctx.restore();
    }
    if(e.fly)drawPlane(e);else boat(e,false);
    if(e.hp<e.maxhp&&!e.fly){
      const w=Math.min(68,e.len*0.85+10),pct=clamp(e.hp/e.maxhp,0,1);
      ctx.fillStyle='rgba(0,0,0,.55)';
      ctx.fillRect(e.x-w/2,e.y-e.len*.58-12,w,5);
      ctx.fillStyle=pct>.35?'#4de3a0':'#ff6b7a';
      ctx.fillRect(e.x-w/2,e.y-e.len*.58-12,w*pct,5);
    }
    if(e.elite){
      ctx.font='18px sans-serif';ctx.textAlign='center';
      ctx.fillText('✦',e.x,e.y-e.len*.58-18);
    }
  }
  // alleati (5v5)
  for(const a of B.allies){
    if(a.spawnT>0){ctx.globalAlpha=.5;boat(a,false);ctx.globalAlpha=1;}
    else boat(a,false);
    if(a.hp<a.maxhp){
      const w=Math.min(64,a.len*0.8+8),pct=clamp(a.hp/a.maxhp,0,1);
      ctx.fillStyle='rgba(0,0,0,.55)';
      ctx.fillRect(a.x-w/2,a.y-a.len*.58-11,w,5);
      ctx.fillStyle='#7cf0a8';
      ctx.fillRect(a.x-w/2,a.y-a.len*.58-11,w*pct,5);
    }
    ctx.font='16px sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#7cf0a8';
    ctx.fillText('▲',a.x,a.y+a.len*.55+10);
  }
}
function drawShells(){
  for(const s of B.shells){
    ctx.fillStyle=s.color;
    ctx.beginPath();ctx.arc(s.x,s.y,s.from==='A'?3.8:(s.from==='P'?3.2:2.6),0,TAU);ctx.fill();
  }
}
function drawTorps(){
  for(const t of B.torps){
    ctx.strokeStyle=t.from==='E'?'rgba(255,107,122,.55)':'rgba(255,255,255,.42)';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(t.x,t.y);ctx.lineTo(t.x-t.vx*.24,t.y-t.vy*.24);ctx.stroke();
    ctx.fillStyle=t.from==='E'?'#ff6b7a':'#24303c';
    ctx.beginPath();ctx.arc(t.x,t.y,t.r,0,TAU);ctx.fill();
  }
}
function drawParticles(){
  for(const p of B.parts){
    const t=p.t/p.max;
    if(p.ty==='foam'){ctx.fillStyle='rgba(255,255,255,'+(.38*(1-t))+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();}
    else if(p.ty==='glint'){ctx.fillStyle='rgba(255,255,240,'+(.6*(1-t))+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();}
    else if(p.ty==='spark'){ctx.fillStyle='rgba(255,225,140,'+(1-t)+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r*2,0,TAU);ctx.fill();}
    else if(p.ty==='fire'){ctx.fillStyle='rgba(255,'+Math.round(140+90*(1-t))+',45,'+(.95*(1-t))+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();}
    else if(p.ty==='smoke'){ctx.fillStyle='rgba(70,70,80,'+(.5*(1-t))+')';ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+t),0,TAU);ctx.fill();}
    else if(p.ty==='ring'){ctx.strokeStyle='rgba(255,255,255,'+(.65*(1-t))+')';ctx.lineWidth=2+5*(1-t);ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+t*5),0,TAU);ctx.stroke();}
  }
  ctx.textAlign='center';
  for(const f of B.floats){
    const t=f.t/f.max;
    ctx.font=(f.big?'800 17px Inter':'700 12px Inter');
    ctx.globalAlpha=1-t;
    ctx.strokeStyle='rgba(0,0,0,.55)';ctx.lineWidth=3;
    ctx.strokeText(f.txt,f.x,f.y);
    ctx.fillStyle=f.color;ctx.fillText(f.txt,f.x,f.y);
    ctx.globalAlpha=1;
  }
}

/* HUD */
let hudAcc=0;
function updateHUD(){
  const pl=B.player;if(!pl)return;
  hudAcc-=1;
  if(hudAcc>0)return;
  hudAcc=4;
  const pct=clamp(pl.hp/pl.maxhp,0,1);
  const fill=$('hp-fill');
  fill.style.width=Math.round(pct*100)+'%';
  fill.classList.toggle('low',pct<=.5&&pct>.25);
  fill.classList.toggle('crit',pct<=.25);
  $('hp-val').textContent=Math.round(pct*100)+'%';
  $('gold-hud').textContent=fmtN(B.earn);
  if(pl.torp){
    $('btn-torp').style.setProperty('--p',clamp(1-pl.torpT/pl.trld,0,1)*100+'%');
    $('torp-lbl').textContent=pl.torpT>0?Math.ceil(pl.torpT)+'s':'siluri';
  }else{
    $('btn-torp').style.setProperty('--p','0%');
    $('torp-lbl').textContent='n/d';
  }
  $('btn-sp').style.setProperty('--p',clamp(1-pl.sp.cd/pl.sp.cdMax,0,1)*100+'%');
  $('sp-lbl').textContent=pl.sp.cd>0?Math.ceil(pl.sp.cd)+'s':'speciale';
  $('btn-rep').style.setProperty('--p',clamp(1-pl.repCd/pl.repCdMax,0,1)*100+'%');
  $('rep-lbl').textContent=pl.repCd>0?Math.ceil(pl.repCd)+'s':'ripara';
  if(B.mode==='squad'){
    const alive=B.allies.length;
    const rem=B.enemies.length+B.spawnQ.length;
    $('ally-txt').textContent=alive;
    $('squad-line').textContent='🚩 Alleati '+alive+'/4 · 👾 Nemici '+rem;
    if(!alive)$('ally-pill').style.opacity=.45;
  }
}

/* ============ LOOP ============ */
let lastT=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  let dt=clamp((now-lastT)/1000,.001,.05);
  lastT=now;
  if(B.running&&!B.paused){
    B.t+=dt;
    if(!B.over){
      updatePlayerShip(dt);
      updateAllies(dt);
      updateEnemies(dt);
      updateWaves(dt);
      updateProjectiles(dt);
      updateDrops(dt);
      updateParticles(dt);
    }else{
      B.deathT-=dt;
      updateParticles(dt);
      if(B.deathT<=0&&!B._ovShown){
        B._ovShown=true;
        const bonus=Math.round(B.kills*6+B.wave*(B.mode==='squad'?40:22));
        B.earn+=bonus;
        const mi=MODE_INFO[B.mode]||MODE_INFO.wave;
        $('o-l1').textContent=mi.score;
        $('o-wave').textContent=B.wave;
        $('o-kills').textContent=B.kills;
        $('o-gold').textContent=fmtN(B.earn);
        $('o-rec').textContent=Math.max(profile[mi.key]||0,B.wave);
        const th=B.mode==='sfida'?3:(B.mode==='squad'?3:6);
        $('over-emoji').textContent=B.wave>=th?'🏆':'💥';
        $('over-title').textContent=
          B.mode==='sfida'?(B.wave>=th?'Cacciatore di Leviatani!':'La sfida ha avuto la meglio'):
          B.mode==='squad'?(B.wave>=th?'Stratega della flotta!':'Squadrone disperso!'):
          (B.wave>=th?'Leggenda dei mari!':'Nave affondata!');
        $('ov-over').classList.add('on');
      }
    }
    render(dt);
    if(!B.over)updateHUD();
  }else if(B.running&&B.paused){
    render(.016);
  }else{
    // menu: mare lento dietro
    B.t+=dt*.6;
    ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
    const g=ctx.createLinearGradient(0,0,0,VH);
    g.addColorStop(0,'#0a4a6e');g.addColorStop(1,'#062538');
    ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
    // luccichii
    const t=B.t;
    ctx.fillStyle='rgba(255,255,255,.08)';
    for(let i=0;i<8;i++){
      const y=((i*137+t*12)%(VH+60))-30;
      const x=(Math.sin(i*3.7+t*.9)*0.5+0.5)*VW;
      ctx.beginPath();ctx.arc(x,y,2+((i*31)%3),0,TAU);ctx.fill();
    }
    ctx.restore();
  }
}
loadProfile();
if(!SHIPS.find(s=>s.id===profile.sel)||!ownedShip(profile.sel))profile.sel='vedetta';
renderMenu();
requestAnimationFrame(loop);
window.__sw={B,profile,startBattle,endBattle,toast,SHIPS,ENEMIES,saveProfile,renderMenu,buildCamos,CAMOS};
window.addEventListener('steelwaves:meta:sync',function(){
  try{
    var meta=window.SW_META&&window.SW_META.data;
    if(!meta||!meta.owned)return;
    Object.keys(meta.owned).forEach(function(id){
      if(!profile.owned.includes(id))profile.owned.push(id);
    });
    saveProfile();renderMenu();
  }catch(e){}
});
