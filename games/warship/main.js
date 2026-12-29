import {fleet,modes,zone,createBattle,tick,fire,repair,wave,lock,islands,classes,distance,angle,BOUND,focusNext,bearing} from './battle.js';
import * as sound from '../_kit/audio.js';
import {makeView} from './view.js';

const $=id=>document.getElementById(id);
const copy={
 it:{avoid:'Esci dal cerchio!',clear:'Fuori pericolo',find:'Cerca bersaglio',blocked:'Tiro impedito',gun:'Fuoco',fix:'Ripara',games:'Giochi',mission:'Comanda l’Aurora. Difendi l’arcipelago e respingi tre ondate nemiche.',start:'Salpa',guide:'Comandi',home:'Torna al porto',again:'Nuova battaglia',resume:'Riprendi',won:'Arcipelago difeso',lost:'Nave affondata',pause:'Pausa',more:'Continua in mare aperto',back:'Indietro',best:'Record',wave:'Ondata',points:'Punti',ship:'Nave',ships:'Navi',repair:'Scafo riparato',sunk:'Affondata  +100',hit:'A segno',next:'Settore libero',locked:'Bersaglio agganciato',fast:'Vedetta',heavy:'Corazzata',normal:'Fregata',sniper:'Tiratore',error:'Impossibile caricare la scena 3D. Controlla WebGL e la connessione.',retry:'Riprova',keys:'WASD  timone   ·   Trascina  mira   ·   Spazio  fuoco   ·   Z  zoom   ·   H  ripara',
 rules:['▲ e ▼ cambiano marcia. Tocca i nodi per fermarti. Tieni premuto ❮ o ❯ per virare. Su tastiera usa WASD. Sul radar il nord è in alto e la freccia indica la prua. Tocca il radar o premi T per puntare la prossima nave rossa.','Trascina sul mare per mirare. Quando il mirino è dorato, premi il pulsante di fuoco o Spazio. La torretta anticipa la rotta del bersaglio. Tieni premuto per ripetere le salve. Scorri dal fuoco verso l’alto per seguire i colpi.','Usa la lente o Z per lo zoom, la croce o H per riparare 30 punti. Evita il cerchio rosso della corazzata prima che scada il tempo. In Conquista premi C per guardare verso il settore.']},
 en:{avoid:'Leave the circle!',clear:'All clear',find:'Find target',blocked:'No clear shot',gun:'Fire',fix:'Repair',games:'Games',mission:'Command the Aurora. Defend the archipelago against three enemy waves.',start:'Set sail',guide:'Controls',home:'Return to port',again:'New battle',resume:'Resume',won:'Archipelago secured',lost:'Ship sunk',pause:'Paused',more:'Continue in open waters',back:'Back',best:'Best',wave:'Wave',points:'Score',ship:'Ship',ships:'Ships',repair:'Hull repaired',sunk:'Ship sunk  +100',hit:'Direct hit',next:'Sector clear',locked:'Target locked',fast:'Patrol',heavy:'Battleship',normal:'Frigate',sniper:'Sniper',error:'Unable to load the 3D scene. Check WebGL and your connection.',retry:'Retry',keys:'WASD  helm   ·   Drag  aim   ·   Space  fire   ·   Z  zoom   ·   H  repair',
 rules:['Use ▲ and ▼ to set speed. Tap the knots to stop. Hold ❮ or ❯ to steer, or use WASD. Radar is north up. The arrow shows your heading. Tap the radar or press T to track the next red contact.','Drag over the sea to aim. When the sight turns gold, use Fire or Space for a salvo. The turret leads moving targets. Hold for repeated salvos. Slide up from Fire to follow shells.','Use the lens or Z to zoom, the cross or H to restore 30 HP. Escape the battleship’s red circle before time runs out. In Capture press C to look towards the sector.']}
};
Object.assign(copy.it,{
 shake:'Rinculo visivo',start:'In battaglia',won:'Missione compiuta',timeout:'Tempo scaduto',raider:'Incursore',rocket:'Lanciarazzi',fortress:'Ammiraglia',
 campaign:'Campagna',capture:'Conquista',hunt:'Caccia',blitz:'Blitz',endless:'Sopravvivenza',
 brief:['Difendi l’arcipelago da tre flotte. Schiva i bombardamenti della corazzata.','Occupa A, B e C per 5 s ciascuno. Tocca la distanza per puntare la visuale sul settore.','Affonda l’ammiraglia prima che la scorta ti circondi.','Affonda 12 navi in 90 secondi. Ogni secondo conta.','Resisti a ondate sempre più grandi, fino a otto nemici alla volta.'],
 roles:['Fregata','Cacciatorpediniere','Corazzata','Incrociatore'],choose:'Modalità',salvo:'Salva'
});
Object.assign(copy.en,{
 shake:'Visual recoil',start:'Battle',won:'Mission complete',timeout:'Time up',raider:'Raider',rocket:'Launcher',fortress:'Flagship',
 campaign:'Campaign',capture:'Capture',hunt:'Hunt',blitz:'Blitz',endless:'Survival',
 brief:['Defend the archipelago against three fleets. Dodge battleship barrages.','Hold A, B and C for 5 s each. Tap the distance to look at the sector.','Sink the flagship before its escorts surround you.','Sink 12 ships in 90 seconds. Every second counts.','Survive growing waves of up to eight enemies at once.'],
 roles:['Frigate','Destroyer','Battleship','Cruiser'],choose:'Mode',salvo:'Salvo'
});
let selected='flagship',mission='campaign';
for(const id of modes)$('mission').add(new Option(id,id));
$('mission').onchange=e=>{mission=e.target.value;translate()};
const profiles=[
 'M6 22H30L35 14H43V9H52V14H64L71 22H91L82 29H15Z',
 'M8 24H36L43 14H51L54 21H94L82 28H16Z',
 'M1 20H15V15H25V20H33V9H46V14H51V10H58V20H71V15H82V20H98L87 30H10Z',
 'M5 22H28V17H35V10H40V17H49V8H58V17H66V22H96L82 29H12Z'
];
Object.entries(fleet).forEach(([id,ship],i)=>{
 const btn=document.createElement('button');
 btn.innerHTML='<svg viewBox="0 0 100 34" aria-hidden="true"><path d="'+profiles[i]+'"/><path d="M47 22V2M41 6H53M66 20L88 16M28 20L12 17"/></svg><b>'+ship.name+'</b><small></small>';
 btn.onclick=()=>{
   selected=id;view?.clear();g=createBattle(mission,selected);g.player.z=0;translate();
 };
 $('fleet').append(btn);
});
let audio=true;
let lang='it',best=0;
try{audio=localStorage.getItem('warship_audio')!=='off';lang=localStorage.getItem('warship_lang')==='en'?'en':'it';best=Number(localStorage.getItem('warship_best'))||0}catch{}
const t=k=>copy[lang][k],panel=$('panel'),canvas=$('gameCanvas');
let g=createBattle(),view,port=true,orbit=0,mode='',clock=0,previous=0,acc=0;
let drag=null,fireId=null,tracking=false,fireY=0,gear=0,startX=0;
const rudder=new Map();
const speeds=[-1,0,1/3,2/3,1];
const gears=['REV','STOP','⅓','⅔','FULL'];
let notice='',until=0;
const keys=new Set(),tags=new Map();
function translate(){
 document.documentElement.lang=lang;
 const controls=lang==='it'?['Aumenta velocità','Arresta motori','Riduci velocità','Vira a sinistra','Vira a destra']:
   ['Increase speed','Stop engines','Reduce speed','Turn left','Turn right'];
 ['faster','stop','slower','left','right'].forEach((id,i)=>$(id).setAttribute('aria-label',controls[i]));
 $('mission').setAttribute('aria-label',t('choose'));
 for(const opt of $('mission').options)opt.textContent=t(opt.value);
 $('brief').textContent=t('brief')[modes.indexOf(mission)];
 const ship=fleet[selected];
 $('vessel').textContent=ship.name;
 $('spec').textContent=ship.hp+' HP  ·  '+ship.knots+' KN  ·  '+t('salvo')+' '+ship.rounds+'×'+ship.damage+' / '+ship.rate+' s';
 [...$('fleet').children].forEach((btn,i)=>{
   btn.setAttribute('aria-pressed',String(Object.keys(fleet)[i]===selected));
   btn.lastChild.textContent=t('roles')[i];
 });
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
 drag=fireId=null;tracking=false;keys.clear();rudder.clear();
 for(const id of ['left','right'])$(id).classList.remove('active');
}
function launch(menu){
 clearInput();
 sound.init(audio);sound.resume();
 panel.close();view.clear();tags.clear();$('markers').replaceChildren();
 gear=1;g=createBattle(mission,selected);port=menu;orbit=clock=acc=0;
 $('hud').hidden=port;$('port').hidden=!port;
 if(port)g.player.z=0;
 translate();message((lock(g)?t('locked'):t('find'))+'  ·  '+(matchMedia('(pointer:coarse)').matches?'◎':'SPACE'),2.8);
}
const impact=$('impact');
try{impact.value=localStorage.getItem('warship_impact')??'100'}catch{}
impact.oninput=()=>{
 $('percent').textContent=impact.value+'%';
 try{localStorage.setItem('warship_impact',impact.value)}catch{}
};
function show(which){
 $('chart').hidden=which!=='pause';
 if(which==='pause')map(true);
 $('effects').hidden=!['guide','pause'].includes(which);
 $('percent').textContent=impact.value+'%';
 mode=which;clearInput();
 $('heading').textContent=t(which==='lost'&&g.player.hp?'timeout':which);
 const continueGame=which==='won'&&g.mode==='campaign';
 $('content').replaceChildren();
 const text=['won','lost'].includes(which)?[t('points')+' '+g.score+' · '+t('best')+' '+best]:which==='error'?[t('error')]:t('rules');
 let body=$('content');
 if(which==='pause'){
   const details=document.createElement('details');
   const title=document.createElement('summary');
   title.textContent=t('guide');details.append(title);body.append(details);body=details;
 }
 for(const line of text){const p=document.createElement('p');p.textContent=line;body.append(p)}
 $('resume').textContent=t(({pause:'resume',guide:'back',won:continueGame?'more':'again',lost:'again',error:'retry'})[which]);
 $('again').hidden=port||which==='lost'||(which==='won'&&!continueGame);
 $('home').hidden=port;
 panel.showModal();panel.scrollTop=0;
}
$('startBattleBtn').onclick=()=>launch(false);
$('guide').onclick=()=>show('guide');
$('pause').onclick=()=>show('pause');
$('home').onclick=()=>launch(true);
$('again').onclick=()=>launch(false);
$('resume').onclick=()=>{
 if(mode==='error')return location.reload();
 if(mode==='lost')return launch(false);
 if(mode==='won'){
   if(g.mode!=='campaign')return launch(false);
   g.result='';wave(g);g.mode='endless';
 }
 panel.close();
};
panel.oncancel=e=>{if(g.result||mode==='error')e.preventDefault()};
$('objective').onclick=()=>{
 const obj=zone(g);
 if(obj){g.focus=null;g.offset=angle(bearing(g.player,obj)-g.player.yaw)}
};
function zoom(){g.zoom=!g.zoom}
function heal(){const hp=g.player.hp;if(repair(g))message(t('repair')+' +'+(g.player.hp-hp))}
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
$('faster').onclick=()=>gear=Math.min(4,gear+1);
$('slower').onclick=()=>gear=Math.max(0,gear-1);
$('stop').onclick=()=>gear=1;
for(const [id,direction] of [['left',1],['right',-1]]){
 const el=$(id);
 pointer(el,e=>{
   rudder.set(e.pointerId,direction);
   el.classList.add('active');
   return true;
 },null,e=>{
   rudder.delete(e.pointerId);
   if(![...rudder.values()].includes(direction))el.classList.remove('active');
 });
}
pointer($('fireButton'),e=>{
 if(fireId!==null)return false;
 fireId=e.pointerId;fireY=e.clientY;fire(g);return true;
},e=>{
 if(fireId===e.pointerId)tracking=fireY-e.clientY>38;
},e=>{
 if(fireId===e.pointerId){fireId=null;tracking=false}
});
$('fireButton').onclick=e=>{if(e.detail===0)fire(g)};
addEventListener('keydown',e=>{
 if(panel.open||e.metaKey||e.ctrlKey||e.altKey)return;
 if(port){if(e.key==='Enter'&&e.target===document.body)$('startBattleBtn').click();return}
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 if(e.code==='Enter'&&e.target===$('radar'))e.preventDefault();
 keys.add(e.code);
 if(e.code==='Space')fire(g);
 if(e.code==='KeyC')$('objective').click();
 if(e.code==='KeyZ')zoom();
 if(e.code==='KeyT'||(e.code==='Enter'&&e.target===$('radar')))focusNext(g);
 if(['KeyH','KeyE'].includes(e.code))heal();
 if(['Escape','KeyP','F1'].includes(e.code)||e.key==='?'){e.preventDefault();show('pause')}
});
addEventListener('keyup',e=>{keys.delete(e.code);});
addEventListener('blur',()=>{clearInput();if(!port&&!panel.open)show('pause')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!port&&!panel.open)show('pause')});
const axis=(a,b)=>Number(keys.has(a)||keys.has(b));
$('find').onclick=$('radar').onclick=()=>focusNext(g);
const radar=$('radar').getContext('2d');
function map(full=false){
 const c=full?$('chart').getContext('2d'):radar,p=g.player;
 c.clearRect(0,0,300,300);c.save();c.translate(150,150);
 function disk(x,y,r,color){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=color;c.fill()}
 c.fillStyle='#061d2ce6';c.fillRect(-150,-150,300,300);
 // Local scale keeps close contacts readable across the enlarged sea.
 if(full)c.scale(150/BOUND,150/BOUND);
 else {c.scale(.75,.75);c.translate(-p.x,-p.z)}
 c.strokeStyle='#ffae67';c.lineWidth=4;c.strokeRect(-BOUND,-BOUND,BOUND*2,BOUND*2);
 function point(b){
   if(full)return [b.x,b.z];
   const f=Math.min(1,180/Math.max(1,Math.abs(b.x-p.x),Math.abs(b.z-p.z)));
   return [p.x+(b.x-p.x)*f,p.z+(b.z-p.z)*f];
 }
 c.strokeStyle='#6193a766';c.lineWidth=2;
 for(let i=-BOUND;i<=BOUND;i+=60){
   c.beginPath();c.moveTo(i,-BOUND);c.lineTo(i,BOUND);c.moveTo(-BOUND,i);c.lineTo(BOUND,i);c.stroke();
 }
 for(const [x,z,r] of islands)disk(x,z,r,'#899784');
 if(g.strike)disk(g.strike.x,g.strike.z,g.strike.r,'#ff553aaf');
 const obj=zone(g);
 if(obj){const [x,z]=point(obj);disk(x,z,20,'#43ffde');disk(x,z,12,'#046065')}
 c.save();c.translate(p.x,p.z);c.rotate(-p.yaw-g.offset);c.fillStyle='#aaeaff38';
 c.beginPath();c.moveTo(0,0);c.lineTo(-54,-152);c.lineTo(54,-152);c.fill();
 c.rotate(g.offset);c.fillStyle='#aaffef';c.fill(new Path2D('M0 -23L16 17L0 9L-16 17Z'));c.restore();
 for(const e of g.enemies){
   disk(...point(e),e.kind==='fortress'?17:11,e===g.focus?'#ffcd58':'#ff6155');
 }
 if(full){
   c.fillStyle='#f0fbff';c.font='bold 34px monospace';
   c.fillText('N ↑',-460,-425);
   c.fillText('960 m',-52,454);
 }
 c.restore();
}
function updateHUD(){
 const p=g.player,target=lock(g);
 const hp=p.hp/p.maxHp*100;
 $('hpValue').textContent=p.hp+' / '+p.maxHp;
 $('bar').style.width=hp+'%';
 $('bar').style.background=hp<32?'#ff675c':'';
 $('hud').classList.toggle('hurt',p.hit>.12);
 const obj=zone(g);
 $('objective').hidden=!obj;
 if(obj){
   const delta=angle(bearing(p,obj)-p.yaw);
   $('objective').textContent='ABC'[g.wave-1]+'  '+(distance(p,obj)<=20?Math.floor(g.capture*20)+'%':
     (Math.abs(delta)<.15?'↑':delta>0?'↶':'↷')+' '+Math.round(distance(p,obj))+' m');
 }
 const course=Math.round(-(p.yaw+g.offset)*180/Math.PI);
 $('headingTape').textContent=String((course%360+360)%360).padStart(3,'0')+'°';
 const progress=g.mode==='blitz'?Math.ceil(90-g.time)+' s · '+g.score/100+'/12':
   obj?'ABC'[g.wave-1]+' · '+Math.floor(g.capture*20)+'%':g.mode==='hunt'?t('fortress'):t('wave')+' '+g.wave;
 $('wave').textContent=t(g.mode)+' · '+progress;
 $('score').textContent='♦ '+g.enemies.length+'  /  '+t('points')+' '+g.score;
 $('gear').textContent=gears[gear];
 $('engine').classList.toggle('reverse',gear===0);
 $('speed').textContent=Math.round(p.speed*1.94)+' KN';
 $('zoomButton').classList.toggle('active',g.zoom);
 for(const [id,value] of [['fireButton',p.reload],['healButton',g.repair]]){
   $(id).classList.toggle('waiting',value>0);
   $(id).querySelector('span').textContent=value>0?value.toFixed(1):'';
 }
 $('find').hidden=!!target||!g.enemies.length||tracking;
 $('find').textContent=(g.focus && Math.abs(angle(bearing(p,g.focus)-p.yaw-g.offset))<.2?t('blocked'):t('find'))+'  ›';
 const inDanger=g.strike && distance(p,g.strike)<g.strike.r;
 $('notice').classList.toggle('danger',!!inDanger);
 const text=g.strike?(inDanger?t('avoid'):t('clear'))+'  '+g.strike.left.toFixed(1)+' s':
   g.intermission>0?t('next'):g.time<until?notice:
   Math.max(Math.abs(p.x),Math.abs(p.z))>BOUND-25?(lang==='it'?'Limite mappa · Vira':'Map edge · Turn back'):'';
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
   tag.style.left=Math.max(60,Math.min(innerWidth-60,pos[0]))+'px';tag.style.top=pos[1]+'px';
   tag.firstChild.textContent=t(e.kind)+' · '+Math.round(distance(p,e))+' m';
   tag.lastChild.style.width=(100*e.hp/classes[e.kind].hp)+'%';
 }
 const a=p.yaw+g.offset;
 const xy=target?view.screen(target.x,1.3,target.z):view.screen(p.x-95*Math.sin(a),1,p.z-95*Math.cos(a));
 const cross=$('cross');
 cross.hidden=!xy||(tracking||keys.has("KeyV"))&&g.shells.some(s=>s.ally&&s.age>.14);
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
   if(fireId!==null||keys.has('Space'))fire(g);
   const f=axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown')||speeds[gear];
   const turn=Math.sign([...rudder.values()].reduce((a,b)=>a+b,0));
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
 view.draw(g,clock,dt,port,tracking||keys.has("KeyV"),orbit,Number(impact.value)/100);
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
