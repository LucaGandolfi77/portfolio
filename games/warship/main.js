import {createBattle,tick,fire,repair,wave,lock,islands,classes,distance,angle,BOUND,focusNext,bearing} from './battle.js';
import * as sound from '../_kit/audio.js';
import {makeView} from './view.js';

const $=id=>document.getElementById(id);
const copy={
 it:{avoid:'Esci dal cerchio!',clear:'Fuori pericolo',find:'Cerca bersaglio',blocked:'Tiro impedito',gun:'Fuoco',fix:'Ripara',games:'Giochi',mission:'Comanda l’Aurora. Difendi l’arcipelago e respingi tre ondate nemiche.',start:'Salpa',guide:'Comandi',home:'Torna al porto',again:'Nuova battaglia',resume:'Riprendi',won:'Arcipelago difeso',lost:'Nave affondata',pause:'Pausa',more:'Continua in mare aperto',back:'Indietro',best:'Record',wave:'Ondata',points:'Punti',ship:'Nave',ships:'Navi',repair:'Scafo riparato',sunk:'Affondata  +100',hit:'A segno',next:'Settore libero',locked:'Bersaglio agganciato',fast:'Vedetta',heavy:'Corazzata',normal:'Fregata',sniper:'Tiratore',error:'Impossibile caricare la scena 3D. Controlla WebGL e la connessione.',retry:'Riprova',keys:'WASD  timone   ·   Trascina  mira   ·   Spazio  fuoco   ·   Z  zoom   ·   H  ripara',
 rules:['Usa il timone a sinistra o WASD e le frecce. Sul radar la prua punta in alto. Tocca il radar o premi T per puntare la prossima nave rossa.','Trascina sul mare per mirare. Quando il mirino è dorato, premi il pulsante di fuoco o Spazio. La torretta anticipa la rotta del bersaglio. Tieni premuto per seguire i colpi.','Usa la lente o Z per lo zoom, la croce o H per riparare 30 punti. Evita il cerchio rosso della corazzata prima che scada il tempo. Affonda tre flotte per sbloccare la modalità infinita.']},
 en:{avoid:'Leave the circle!',clear:'All clear',find:'Find target',blocked:'No clear shot',gun:'Fire',fix:'Repair',games:'Games',mission:'Command the Aurora. Defend the archipelago against three enemy waves.',start:'Set sail',guide:'Controls',home:'Return to port',again:'New battle',resume:'Resume',won:'Archipelago secured',lost:'Ship sunk',pause:'Paused',more:'Continue in open waters',back:'Back',best:'Best',wave:'Wave',points:'Score',ship:'Ship',ships:'Ships',repair:'Hull repaired',sunk:'Ship sunk  +100',hit:'Direct hit',next:'Sector clear',locked:'Target locked',fast:'Patrol',heavy:'Battleship',normal:'Frigate',sniper:'Sniper',error:'Unable to load the 3D scene. Check WebGL and your connection.',retry:'Retry',keys:'WASD  helm   ·   Drag  aim   ·   Space  fire   ·   Z  zoom   ·   H  repair',
 rules:['Steer with the left stick, WASD or arrows. On radar the bow points up. Tap the radar or press T to track the next red contact.','Drag over the sea to aim. When the sight turns gold, use Fire or Space for a three-shot salvo. The turret leads moving targets. Hold to follow shells.','Use the lens or Z to zoom, the cross or H to restore 30 HP. Escape the battleship’s red circle before time runs out. Defeat three waves to unlock endless mode.']}
};
let audio=true;
let lang='it',best=0;
try{audio=localStorage.getItem('warship_audio')!=='off';lang=localStorage.getItem('warship_lang')==='en'?'en':'it';best=Number(localStorage.getItem('warship_best'))||0}catch{}
const t=k=>copy[lang][k],panel=$('panel'),canvas=$('gameCanvas');
let g=createBattle(),view,port=true,orbit=0,mode='',clock=0,previous=0,acc=0;
let helm=null,drag=null,fireId=null,held=false,turn=0,throttle=0,startX=0;
let notice='',until=0;
const keys=new Set(),tags=new Map();
function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i));
 $('audio').setAttribute('aria-pressed',String(audio));
 $('fireButton').setAttribute('aria-label',t('gun'));
 $('healButton').setAttribute('aria-label',t('fix'));
 $('pause').setAttribute('aria-label',t('pause'));
 $('radar').setAttribute('aria-label',t('find'));
 $('lang').textContent=lang==='it'?'EN':'IT';
 $('startBattleBtn').textContent=view?t('start'):'•••';
 $('keys').textContent=t('keys');
 $('record').textContent=best?t('best')+'  '+best:'';
}
$('audio').onclick=()=>{
 audio=!audio;
 try{localStorage.setItem('warship_audio',audio?'on':'off')}catch{}
 sound.init(audio);sound.resume();sound.setSound(audio);sound.sfx.good();translate();
};
$('lang').onclick=()=>{lang=lang==='it'?'en':'it';try{localStorage.setItem('warship_lang',lang)}catch{}translate()};
translate();
function message(text,duration=1.2){notice=text;until=g.time+duration}
function clearInput(){
 drag=helm=fireId=null;held=false;keys.clear();turn=throttle=0;
 $('helm').firstElementChild.style.transform='';
}
function launch(menu){
 clearInput();
 sound.init(audio);sound.resume();
 panel.close();view.clear();tags.clear();$('markers').replaceChildren();
 g=createBattle();port=menu;orbit=clock=acc=0;
 $('hud').hidden=port;$('port').hidden=!port;
 if(port)g.player.z=0;
 translate();message(t('locked')+'  ·  '+(matchMedia('(pointer:coarse)').matches?'◎':'SPACE'),2.8);
}
function show(which){
 mode=which;clearInput();
 $('heading').textContent=t(which);
 $('content').replaceChildren();
 const text=['won','lost'].includes(which)?[t('points')+' '+g.score+' · '+t('best')+' '+best]:which==='error'?[t('error')]:t('rules');
 for(const line of text){const p=document.createElement('p');p.textContent=line;$('content').append(p)}
 $('resume').textContent=t(({pause:'resume',guide:'back',won:'more',lost:'again',error:'retry'})[which]);
 $('again').hidden=port||which==='lost';
 $('home').hidden=port;
 panel.showModal();
}
$('startBattleBtn').onclick=()=>launch(false);
$('guide').onclick=()=>show('guide');
$('pause').onclick=()=>show('pause');
$('home').onclick=()=>launch(true);
$('again').onclick=()=>launch(false);
$('resume').onclick=()=>{
 if(mode==='error')return location.reload();
 if(mode==='lost')return launch(false);
 if(mode==='won'){g.result='';wave(g)}
 panel.close();
};
panel.oncancel=e=>{if(g.result||mode==='error')e.preventDefault()};
function zoom(){g.zoom=!g.zoom}
function heal(){if(repair(g))message(t('repair')+' +30')}
$('zoomButton').onclick=zoom;
$('healButton').onclick=heal;
function pointer(el,down,move,up){
 el.onpointerdown=e=>{
   if(e.button!==0||panel.open||!down(e))return;
   el.setPointerCapture(e.pointerId);
 };
 el.onpointermove=move;
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=up;
}
pointer(canvas,e=>{
 if(drag!==null)return false;
 drag=e.pointerId;startX=e.clientX;return true;
},e=>{
 if(e.pointerId!==drag)return;
 const dx=(e.clientX-startX)/Math.min(innerWidth,850);
 if(port)orbit+=dx*3;
 else {g.focus=null;g.offset=angle(g.offset-dx*(g.zoom?1.6:4.7))}
 startX=e.clientX;
},e=>{if(drag===e.pointerId)drag=null});
canvas.oncontextmenu=e=>{e.preventDefault();if(!port&&!panel.open)zoom()};
function stick(e){
 if(e.pointerId!==helm)return;
 const r=$('helm').getBoundingClientRect();
 const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const scale=Math.max(r.width*.34,Math.hypot(x,y));
 turn=-x/scale;throttle=-y/scale;
 $('helm').firstElementChild.style.transform='translate('+(-turn*62)+'%,'+(-throttle*62)+'%)';
}
pointer($('helm'),e=>{if(helm!==null)return false;helm=e.pointerId;stick(e);return true},stick,e=>{
 if(helm!==e.pointerId)return;helm=null;turn=throttle=0;$('helm').firstElementChild.style.transform='';
});
pointer($('fireButton'),e=>{
 if(fireId!==null)return false;fireId=e.pointerId;fire(g);held=true;return true;
},null,e=>{if(fireId===e.pointerId){fireId=null;held=false}});
$('fireButton').onclick=e=>{if(e.detail===0)fire(g)};
addEventListener('keydown',e=>{
 if(panel.open||e.metaKey||e.ctrlKey||e.altKey)return;
 if(port){if(e.key==='Enter'&&e.target===document.body)$('startBattleBtn').click();return}
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 if(e.code==='Enter'&&e.target===$('radar'))e.preventDefault();
 keys.add(e.code);
 if(e.code==='Space'){held=true;fire(g)}
 if(e.code==='KeyZ')zoom();
 if(e.code==='KeyT'||(e.code==='Enter'&&e.target===$('radar')))focusNext(g);
 if(['KeyH','KeyE'].includes(e.code))heal();
 if(['Escape','KeyP','F1'].includes(e.code)||e.key==='?'){e.preventDefault();show('pause')}
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')held=false});
addEventListener('blur',()=>{clearInput();if(!port&&!panel.open)show('pause')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!port&&!panel.open)show('pause')});
const axis=(a,b)=>Number(keys.has(a)||keys.has(b));
$('find').onclick=$('radar').onclick=()=>focusNext(g);
const radar=$('radar').getContext('2d');
function map(){
 const c=radar,p=g.player;
 c.clearRect(0,0,300,300);c.save();c.translate(150,150);
 function disk(x,y,r,color){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=color;c.fill()}
 disk(0,0,147,'#031e2be6');c.clip();
 for(let i=1;i<=3;i++){
   c.strokeStyle=i===3?'#98ebe3':'#467482';c.lineWidth=2;
   c.beginPath();c.arc(0,0,49*i,0,7);c.stroke();
 }
 c.rotate(p.yaw);
 c.strokeStyle='#ffae6791';c.strokeRect(-BOUND-p.x,-BOUND-p.z,BOUND*2,BOUND*2);
 if(g.strike)disk(g.strike.x-p.x,g.strike.z-p.z,g.strike.r,'#ff553aaf');
 for(const [x,z,r] of islands)disk(x-p.x,z-p.z,r,'#899784');
 for(const e of g.enemies){
   const f=Math.min(1,138/distance(p,e));
   disk((e.x-p.x)*f,(e.z-p.z)*f,8,e===g.focus?'#ffcd58':'#ff6155');
 }
 c.rotate(-p.yaw-g.offset);c.fillStyle='#aaeaff38';
 c.beginPath();c.moveTo(0,0);c.lineTo(-54,-152);c.lineTo(54,-152);c.fill();
 c.rotate(g.offset);c.fillStyle='#aaffef';c.fill(new Path2D('M0 -16L11 12L0 6L-11 12Z'));c.restore();
}
function updateHUD(){
 const p=g.player,target=lock(g);
 $('hpValue').textContent=p.hp+'%';
 $('bar').style.width=p.hp+'%';
 $('bar').style.background=p.hp<32?'#ff675c':'';
 $('hud').classList.toggle('hurt',p.hit>.12);
 $('wave').textContent=t('wave')+' '+g.wave+'  /  '+g.enemies.length+' '+t(g.enemies.length===1?'ship':'ships').toLowerCase();
 $('score').textContent=t('points')+'  '+g.score;
 $('speed').textContent=Math.round(p.speed*1.94)+' KN';
 $('zoomButton').classList.toggle('active',g.zoom);
 for(const [id,value] of [['fireButton',p.reload],['healButton',g.repair]]){
   $(id).classList.toggle('waiting',value>0);
   $(id).querySelector('span').textContent=value>0?value.toFixed(1):'';
 }
 $('find').hidden=!!target||!g.enemies.length||held;
 $('find').textContent=(g.focus && Math.abs(angle(bearing(p,g.focus)-p.yaw-g.offset))<.2?t('blocked'):t('find'))+'  ›';
 const inDanger=g.strike && distance(p,g.strike)<g.strike.r;
 $('notice').classList.toggle('danger',!!inDanger);
 const text=g.strike?(inDanger?t('avoid'):t('clear'))+'  '+g.strike.left.toFixed(1)+' s':
   g.intermission>0?t('next'):g.time<until?notice:'';
 $('notice').hidden=!text;$('notice').textContent=text;
 for(const [e,node] of tags)if(!g.enemies.includes(e)){node.remove();tags.delete(e)}
 for(const e of g.enemies){
   let tag=tags.get(e);
   if(!tag){
     tag=document.createElement('div');tag.className='enemy';
     tag.innerHTML='<span></span><b></b>';$('markers').append(tag);tags.set(e,tag);
   }
   const pos=view.screen(e.x,6.6*e.size,e.z);
   tag.hidden=!pos;
   if(!pos)continue;
   tag.classList.toggle('lock',e===target);
   tag.style.left=pos[0]+'px';tag.style.top=pos[1]+'px';
   tag.firstChild.textContent=t(e.kind)+' · '+Math.round(distance(p,e))+' m';
   tag.lastChild.style.width=(100*e.hp/classes[e.kind].hp)+'%';
 }
 const a=p.yaw+g.offset;
 const xy=target?view.screen(target.x,1.3,target.z):view.screen(p.x-95*Math.sin(a),1,p.z-95*Math.cos(a));
 const cross=$('cross');
 cross.hidden=!xy||held&&g.shells.some(s=>s.ally&&s.age>.14);
 if(xy){cross.style.left=xy[0]+'px';cross.style.top=xy[1]+'px';cross.classList.toggle('lock',!!target)}
 map();
}
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.1,(now-previous)/1000);previous=now;
 if(panel.open)return;
 clock+=dt;
 if(!port){
   acc+=dt;
   const f=throttle||axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown');
   const r=turn||axis('KeyA','ArrowLeft')-axis('KeyD','ArrowRight');
   while(acc>=1/60){tick(g,1/60,f,r);acc-=1/60}
   if(g.score>best){best=g.score;try{localStorage.setItem('warship_best',best)}catch{}}
   for(const event of g.events){
     if(audio){
       if(event.kind==='flash'){
         sound.tone(138,.34,'triangle',event.ally ? .63:.23,-106);
         sound.noise(.17,event.ally ? .31:.09);
       }else if(event.kind==='sink'){
         sound.noise(.85,.55);sound.tone(92,.82,'sine',.6,-68);
       }else if(event.kind==='hit'){
         sound.noise(.28,.29);sound.tone(221,.24,'triangle',.24,-176);
       }else sound.noise(.36,.09);
     }
     if(event.ally && event.kind==='sink')message(t('sunk'));
     else if(event.ally && event.kind==='hit')message(t('hit'),.52);
   }
 }
 view.draw(g,clock,dt,port,held,orbit);
 g.events.length=0;
 if(!port)updateHUD();
 if(g.result)show(g.result);
}
async function init(){
 g.player.z=0;
 try{
   view=await makeView(canvas);
   translate();$('startBattleBtn').disabled=false;
   requestAnimationFrame(frame);
 }catch(error){console.error(error);show('error')}
}
init();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn);
