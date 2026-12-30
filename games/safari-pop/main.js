import {startFocus,advanceFocus,HOLD,LIMIT,BONUS} from './focus.js';
import {accrue,collect,expand,quality,production,forms,tiers,themes,colors,shower,phaseAt} from './ranch.js';
import {explore} from './explore.js';
import {islands,bridges,claim} from './journey.js';
import {createScene} from './scene.js';
import {names,secretId,unlocked,gear,reach,track,buy,deposit,upgrade} from './expedition.js';
import {regions,habitats} from './wildlife.js';
import * as audio from '../_kit/audio.js';
const $=id=>document.getElementById(id);
const canvas=$('world'),panel=$('panel'),body=$('body');
let scene;

const state={manual:false,egg:null,pets:[],buddy:null,coins:0,area:0,open:[0],book:{},lens:0,sound:true};
try{Object.assign(state,JSON.parse(localStorage.getItem('safari-pop-1')||'{}'))}catch{}
for(const [id,zone] of habitats.entries())if(zone[1]===0&&!state.open.includes(id))state.open.push(id);
accrue(state);
try{scene=createScene(canvas,state)}catch(e){$('toast').textContent='Attiva WebGL per giocare a Safari Pop.';throw e}
const found=area=>habitats[area][2].filter(id=>state.book[id]).length;
const count=()=>Object.keys(state.book).length;
const save=()=>{state.clock=phaseAt(time);try{localStorage.setItem('safari-pop-1',JSON.stringify(state))}catch{$('toast').textContent='Spazio esaurito. Album disponibile solo in questa sessione.'}};
let time=state.clock??0,last=0,zoom=1,points=[],cool=0,streak=0,deadline=0,expiry=0,income=0;
const held=new Set();
let dashUntil=-3,roaming=true,stickId=null,sx=0,sy=0,view=null;
const land=explore(scene.renderer,state,id=>{
 state.area=id;
 const discovered=!state.open.includes(id);
 if(discovered)state.open.push(id);
 toast((discovered?'Scoperta! ':'')+regions[id]);hud();save();
},({id,reward,tier,form})=>{
 toast(names[id]+' · '+tiers[tier]+(form?' · '+forms[form]:'')+'  +'+reward+' ●',3);
 audio.tone(470,.3,'sine',.26,380);hud();save();
});
const stick=$('stick');
function stop(){
 held.clear();stickId=null;sx=sy=0;stick.firstElementChild.style.transform='';
}
function steer(e){
 if(e.pointerId!==stickId)return;
 const r=stick.getBoundingClientRect();
 const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const d=Math.max(r.width*.3,Math.hypot(x,y));
 sx=x/d;sy=-y/d;stick.firstElementChild.style.transform='translate('+sx*65+'%,'+(-sy*65)+'%)';
}
stick.onpointerdown=e=>{
 if(stickId!==null)return;
 stickId=e.pointerId;stick.setPointerCapture(stickId);steer(e);
};
stick.onpointermove=steer;
stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(stickId===e.pointerId)stop()};
function map(){
 const c=$('mini').getContext('2d');
 c.clearRect(0,0,360,156);c.save();c.translate(180,78);c.scale(1.95,1.9);
 c.fillStyle='#ffde9e';c.fillRect(-1,0,2,30);
 c.fillStyle='#ff9646';c.fillRect(-10,23,20,13);
 c.fillStyle='#ffde9e';
 for(const b of bridges)c.fillRect(b.x-(b.horizontal?10:1),b.z-(b.horizontal?1:10),b.horizontal?20:2,b.horizontal?2:20);
 for(const i of islands){
  c.fillStyle=state.open.includes(i.id)?'#83cf6e':'#7998a4';
  c.beginPath();c.ellipse(i.x,i.z,12,8,0,0,7);c.fill();
 }
 const {p,yaw}=view;
 c.translate(p.x,p.z);c.rotate(-yaw);
 c.fillStyle='#fff';c.strokeStyle='#143246';c.lineWidth=1.5;
 c.beginPath();c.moveTo(0,-8);c.lineTo(6,6);c.lineTo(0,4);c.lineTo(-6,6);c.closePath();c.fill();c.stroke();c.restore();
}
function exploreHUD(){
 const near=view.d<=reach(state);
 if(view.expired)toast('Uovo fuggito! Riprova dal Nido.',3);
 const phase=phaseAt(time);
 const weather=shower(time)?'✦ Stelle · '+Math.ceil(110-phase)+' s':phase>=45&&phase<135?'☾ Notte':'☀ Giorno';
 if($('weather').textContent!==weather)$('weather').textContent=weather;
 $('ranch').textContent=state.machine&&state.machine.ready<=Date.now()?'⌂ Schiudi!':'⌂ Base'+(state.bank>=1?' · '+Math.floor(state.bank):'');
 $('place').textContent=view.base?'Isola di casa ▾':regions[state.area]+' ▾';
 const direction=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(view.angle*4/Math.PI)%8+8)%8];
 const label=view.chase?direction+' '+names[view.chase.track.id]+' · '+Math.ceil(view.d)+' m · '+Math.ceil(view.chase.ends-time)+' s':state.egg?tiers[state.egg.tier??0]+' · '+Math.ceil(state.egg.left)+' m':view.base?'La tua base':near?'A portata!':view.nearest?direction+' Uovo a '+Math.ceil(view.d)+' m':'Esplora i ponti';
 $('mission').textContent=label;
 $('catch').textContent=state.egg?'Corri':view.base&&!view.chase?'Gestisci':'Prendi';
 $('catch').classList.toggle('near',state.egg?time>=dashUntil+2:near);
 map();
}
function catchEgg(){
 if(state.egg){
  if(time<dashUntil+2)return;
  dashUntil=time+1.6;
  toast('Scatto! Continua a muoverti.',1.1);return;
 }
 if(view?.base&&!view.chase)return ranch();
 if(!land.catchEgg(time))return toast('Avvicinati finché Prendi diventa verde!');
 audio.init(state.sound);audio.resume();audio.tone(680,.14,'sine',.22,210);
 toast(names[state.egg.id]+' · '+tiers[state.egg.tier]+'! Cammina 25 m o usa la base.');hud();save();
}
function petCard(id){
 show(names[id]);
 const record=state.variants[id];
 for(const [code,tier] of Object.entries(record.ranks)){
  row(forms[code],tiers[tier]+' · '+(1+tier+2*Number(code))+' ●/min',()=>{
   accrue(state);record.selected=Number(code);save();petCard(id);
  },record.selected===Number(code));
 }
 row('Seguimi','★',()=>{state.buddy=id;save();panel.close();toast(names[id]+' ti segue!')});
 const inside=state.pen.includes(id);
 row(inside?'Togli dal recinto':'Metti nel recinto',state.pen.length+'/'+state.slots,()=>{
  if(!inside&&state.pen.length>=state.slots){$('title').textContent='Recinto pieno';return}
  accrue(state);
  if(inside)state.pen=state.pen.filter(i=>i!==id);else state.pen.push(id);
  save();ranch();
 });
 row('Nido','↩',companions);
}
function hunt(id){
 const target=state.tracks[id];
 if(!target)return;
 if(state.egg)return machine();
 panel.close();stop();
 state.area=target.area;
 if(!roaming)mode(true);
 land.pursue(target,time);hud();save();
 toast('Segui l’uovo luminoso e premi Prendi!',2);
}
$('trail').onclick=()=>hunt(state.lastTrack);
function tracks(){
 show('Tracce · '+Object.keys(state.tracks).length);
 body.innerHTML='<p>Hai 30 secondi per catturare ogni uovo. Puoi riprovare finché non lo prendi.</p>';
 for(const egg of Object.values(state.tracks)){
  row(names[egg.id]+' · '+tiers[egg.tier],'★'.repeat(egg.stars)+' ›',()=>hunt(egg.id));
 }
}
function machine(){
 show('Incubatrice · Lv '+(state.machineLevel+1));
 const info=document.createElement('p');
 info.textContent='Prossima schiusa in '+[60,40,20][state.machineLevel]+' s anche offline. Probabilità di mutazione extra '+[8,24,45][state.machineLevel]+'%.';
 body.append(info);
 if(state.machine){
  const button=row(names[state.machine.egg.id],remaining(),()=>{
   const result=claim(state);
   if(!result)return;
   hud();save();petCard(result.id);
   $('title').textContent=names[result.id]+' · '+forms[result.form]+' +'+result.reward+' ●';
   audio.tone(470,.3,'sine',.26,380);
  });
  button.lastChild.id='clock';
 }else if(state.egg){
  row('Invia alla base',names[state.egg.id]+' ›',()=>{deposit(state);hud();save();machine()});
 }else row('Incubatrice libera','Nido ›',companions);
 if(state.egg)row('Cammina per la schiusa',Math.ceil(state.egg.left)+' m',()=>{panel.close();if(!roaming)mode(true)});
 if(state.machineLevel<2)row('Potenzia',[150,350][state.machineLevel]+' ●',()=>{
  if(!upgrade(state)){$('title').textContent='Monete insufficienti';return}
  save();hud();machine();
 });
 if(!state.egg&&Object.keys(state.tracks).length)row('Insegui un uovo','›',tracks);
}
function remaining(){
 return state.machine.ready<=Date.now()?'Schiudi ›':Math.ceil((state.machine.ready-Date.now())/1000)+' s';
}
function machineRow(){
 const button=row('Incubatrice',state.machine?remaining():state.egg?'Deposita ›':'Libera ›',machine);
 if(state.machine)button.lastChild.id='clock';
}
function ranch(){
 accrue(state);save();
 show('La mia base');
 const text=document.createElement('p');
 text.textContent='Recinto '+state.pen.length+'/'+state.slots+' · '+production(state)+' monete al minuto. Produzione offline fino a 4 ore.';
 body.append(text);
 machineRow();
 row('Visita la base','⌂',()=>{
  panel.close();if(!roaming)mode(true);
  state.area=0;land.teleport(-1);hud();save();toast('La tua base · Premi Gestisci');
 });
 row('Riscuoti',Math.floor(state.bank)+' ●',()=>{
  accrue(state);const amount=collect(state);hud();save();ranch();
  $('title').textContent=amount?'Riscosse '+amount+' ●':'Ancora in produzione';
 });
 for(const id of state.pen){
  const q=quality(state,id);row(names[id]+' · '+forms[q.form],tiers[q.tier],()=>petCard(id));
 }
 row('Scegli dal Nido','＋',companions);
 if(state.slots<5)row('Aggiungi un posto',(state.slots-1)*100+' ●',()=>{
  if(!expand(state)){$('title').textContent='Monete insufficienti';return}
  hud();save();ranch();
 });
 row('Colore della casa',themes[state.theme]+' ›',()=>{
  state.theme=(state.theme+1)%themes.length;save();ranch();
 });
}
$('ranch').onclick=ranch;
function companions(){
 show('Nido · '+state.pets.length+'/'+names.length);
 const info=document.createElement('p');
 info.textContent=state.egg?'Cammina ancora '+Math.ceil(state.egg.left)+' m per la schiusa.':'Insegui le uova e premi Prendi quando il pulsante diventa verde.';
 body.append(info);
 machineRow();
 row('Tracce da inseguire',Object.keys(state.tracks).length+' ›',tracks);
 row('Rarità e mutazioni','?',()=>{
  show('Uova e varianti');
  const guide=document.createElement('p');
  guide.textContent='Rarità in ordine crescente • '+tiers.join(' · ')+'. Ogni livello aggiunge una moneta al minuto nel recinto. Varianti • '+forms.join(' · ')+'. Ogni grado aggiunge altre due monete al minuto. Il Nido conserva il miglior esemplare di ogni variante per specie.';
  body.append(guide);
  row('Torna al Nido','↩',companions);
 });
 if(state.pets.length){
  const grid=document.createElement('div');grid.className='grid petlist';body.append(grid);
  for(const id of state.pets){
   const b=document.createElement('button');b.textContent=(state.buddy===id?'★ ':'')+names[id];
   const q=quality(state,id);
   const detail=document.createElement('small');detail.textContent=tiers[q.tier]+' · '+forms[q.form];
   b.append(detail);b.style.borderBottom='4px solid #'+colors[q.tier].toString(16).padStart(6,'0');
   b.onclick=()=>petCard(id);
   grid.append(b);
  }
 }
}
$('catch').onpointerdown=e=>{
 if(e.button!==0||panel.open)return;
 e.preventDefault();catchEgg();
};
$('catch').onclick=e=>{if(e.detail===0)catchEgg()};$('companions').onclick=companions;
function mode(walk){
 stop();roaming=walk;document.body.classList.toggle('roam',walk);
 if(!walk){land.cancel();scene.setRegion(state.area);scene.setZoom(zoom)}
 hud();toast(walk?'Trascina per guardarti intorno':state.manual?'Tocca un animale per metterlo a fuoco.':'Tocca un animale per scattare.');
}
$('photo').onclick=()=>mode(false);$('back').onclick=()=>mode(true);
addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{accrue(state);save()});

function toast(msg,duration=2){$('toast').textContent=msg;expiry=time+duration}
function hud(){
 const egg=state.tracks[state.lastTrack];
 $('trail').hidden=roaming||!egg;
 if(egg)$('trail').textContent=(state.egg?'Libera lo zaino':'Insegui')+' · '+names[egg.id]+' · '+tiers[egg.tier];
 $('manual').textContent=state.manual?'Fuoco · Manuale':'Fuoco · Auto';
 $('manual').setAttribute('aria-pressed',String(state.manual));
 $('companions').textContent='Nido · '+state.pets.length;
 $('cash').textContent=state.coins+' ＋';
 $('place').textContent=regions[state.area]+' ▾';
 $('zoom').textContent=zoom+'×';
 $('mission').textContent=count()===names.length?'★ Album completo · '+Object.values(state.book).reduce((n,p)=>n+p.stars,0)+'/'+names.length*3+' ★':
 'Safari Pop  ·  '+count()+'/'+names.length+' specie'+(streak>1&&time<deadline?'  ·  Combo ×'+streak:'');
}
function enter(id){
 state.area=id;zoom=1;land.teleport(id);if(!roaming)scene.setRegion(id);streak=0;hud();save();
}
hud();save();toast(state.bank>=1?'Nella base ti aspettano '+Math.floor(state.bank)+' monete!':'Usa il joystick o WASD per inseguire le uova!',5);
function nearest(x,y){
 let best;
 for(const p of points){
  const d=Math.hypot(p.x-x,p.y-y)/Math.max(24,p.radius);
  if(d<1.17&&(!best||d<best.d))best={...p,d};
 }
 return best;
}
let challenge=null;
const lens=$('lens');
$('manual').onclick=()=>{
 state.manual=!state.manual;hud();save();
 toast(state.manual?'Tocca un animale e regola il fuoco per +8 monete.':'Messa a fuoco automatica');
};
function beginFocus(point){
 stop();drag=null;
 challenge={...startFocus(point.depth,zoom),point};
 lens.value=challenge.value;
 document.body.classList.add('focusing');
 $('lensPanel').hidden=false;
 $('target').textContent=names[point.actor.id];
 $('toast').textContent='';
 lens.focus({preventScroll:true});
}
function finishFocus(){
 challenge=null;cool=0;
 document.body.classList.remove('focusing');
 $('lensPanel').hidden=true;
 canvas.style.filter='';
 $('shoot').focus({preventScroll:true});
}
$('cancelLens').onclick=finishFocus;
function updateFocus(dt){
 const f=challenge;
 f.value=Number(lens.value);
 const result=advanceFocus(f,dt);
 points=scene.draw(time,f.point.actor);
 const subject=points.find(p=>p.actor===f.point.actor);
 if(!subject||result==='miss'){
  finishFocus();toast('Tempo scaduto. Tocca di nuovo per riprovare.');return;
 }
 if(result==='sharp'){
  finishFocus();
  capturePhoto({...subject,d:f.point.d},BONUS);
  return;
 }
 const diff=f.goal-f.value;
 const aligned=f.steady>0;
 $('aim').classList.toggle('ready',aligned);
 $('lensStatus').textContent=aligned?'Mantieni la posizione…':diff>0?'Sposta verso destra →':'← Sposta verso sinistra';
 $('seconds').textContent=Math.ceil(LIMIT-f.elapsed)+' s';
 $('steady').value=f.steady/HOLD;
 const band=$('rail').firstElementChild;
 band.style.left=(f.goal-f.margin)+'%';
 band.style.width=(2*f.margin)+'%';
 canvas.style.filter='blur('+Math.min(9,Math.max(0,Math.abs(diff)-f.margin)*.21).toFixed(1)+'px)';
}
function shoot(x=innerWidth/2,y=innerHeight/2){
 if(time<cool||panel.open||challenge||roaming)return;
 points=scene.draw(time);
 const p=nearest(x,y);
 cool=time+.34;
 audio.init(state.sound);audio.resume();
 if(!p){streak=0;hud();toast('Fuori fuoco! Tocca un animale o usa lo zoom.');return}
 if(state.manual)return beginFocus(p);
 capturePhoto(p,0);
}
function capturePhoto(p,bonus){
 cool=time+.34;
 audio.noise(.07,.22);
 const {actor:a,d}=p;
 const old=state.book[a.id],stars=1+Number(d<.58)+Number(zoom>1&&d<.39);
 streak=time<deadline?Math.min(streak+1,5):1;deadline=time+4;
 const complete=a.id<secretId(0)&&!old&&found(state.area)===5;
 const pay=bonus+(complete?50:0)+(old?0:16)+stars*3+streak*2+(habitats[state.area][2][3]===a.id?8:0)+(a.bonus?15:0);
 state.coins+=pay;
 if(!old||stars>old.stars)state.book[a.id]={stars,src:scene.photo(p)};
 track(state,a.id,state.area,stars,!!bonus,time);
 a.until=time+4.5;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('snap').animate([{opacity:.55},{opacity:0}],{duration:170});
 audio.tone(470+stars*85,.13,'sine',.22,180);
 toast((complete?'Guardiano sbloccato! ':a.bonus?'✦ ':old?'':'Nuovo! ')+names[a.id]+'  '+'★'.repeat(stars)+'  +'+pay,1.65);
 hud();save();
}
let drag;
canvas.onpointerdown=e=>{
 if(drag||challenge||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};
};
canvas.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return;
 const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
 drag.moved+=Math.hypot(dx,dy);if(roaming)land.turn(dx,dy);else scene.move(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
};
canvas.onpointerup=e=>{
 if(e.pointerId!==drag?.id)return;
 if(!roaming&&drag.moved<10)shoot(e.clientX,e.clientY);
 drag=null;
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null};
$('shoot').onclick=()=>shoot();
$('zoom').onclick=()=>{zoom=zoom===1?2:zoom===2&&(state.lens||state.gear.pro)?3:zoom<5&&state.gear.pro?5:1;scene.setZoom(zoom);hud()};
function show(title){
 stop();$('title').textContent=title;body.replaceChildren();
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function row(title,value,action,current=false){
 const el=document.createElement('button');el.textContent=title;
 const b=document.createElement('b');b.textContent=value;el.append(b);
 if(current)el.className='current';
 el.onclick=action;body.append(el);return el;
}
$('close').onclick=()=>panel.close();
$('album').onclick=()=>album(state.area);
function album(area,pets=false){
 show((pets?'Animali · ':'Foto · ')+(pets?state.pets.length:count())+'/'+names.length);
 const pages=document.createElement('div');pages.className='pages';body.append(pages);
 for(const step of [-1,0,1]){
  const el=document.createElement(step?'button':'strong');
  if(step){
   el.textContent=step<0?'‹':'›';
   el.ariaLabel=step<0?'Riserva precedente':'Riserva successiva';
   el.onclick=()=>album((area+step+regions.length)%regions.length,pets);
  }else el.textContent=regions[area]+' · '+found(area)+'/6';
  pages.append(el);
 }
 row(pets?'Vedi fotografie':'Vedi animali e varianti','⇄',()=>album(area,!pets));
 const owned=state.open.includes(area);
 if(owned){
  const hint=document.createElement('p');hint.className='hint';hint.textContent=pets?'Tocca un animale per scegliere la variante.':unlocked(state,area)?'Guardiano sbloccato! Tocca la sua scheda.':'Tocca per cercare. Sei foto diverse sbloccano il guardiano.';body.append(hint);
 }
 const grid=document.createElement('div');grid.className='grid';body.append(grid);
 const ids=[...habitats[area][2]];
 if(unlocked(state,area))ids.push(secretId(area));
 for(const id of ids){
  const name=names[id];
  if(pets){
   const record=state.variants[id];
   const card=document.createElement('button');
   card.disabled=!record;card.textContent=name;
   const details=document.createElement('small');
   details.textContent=record?Object.keys(record.ranks).map(k=>forms[k]).join(' · '):'Da schiudere';
   card.append(details);card.onclick=()=>petCard(id);grid.append(card);continue;
  }
  const photo=state.book[id],card=document.createElement(owned?'button':'figure');
  if(owned)card.onclick=()=>{
   if(area!==state.area||view?.base)enter(area);
   panel.close();
   if(roaming)mode(false);
   scene.draw(time);
   const nearby=scene.locate(id,time);
   toast(nearby?name:name+' torna fra pochi secondi');
  };
  const img=document.createElement(photo?'img':'div');
  if(photo){img.src=photo.src;img.alt=name}else img.textContent='?';
  card.append(img,name,document.createElement('br'),photo?'★'.repeat(photo.stars):'—');grid.append(card);
 }
 if(Object.keys(state.tracks).length)row('Tracce da inseguire',Object.keys(state.tracks).length+' ›',tracks);
 row(owned?'Vai alla riserva':'Sblocca riserva',owned?'→':habitats[area][1]+' ●',()=>travel(area));
 row('Tutte le riserve','☰',zones);
}
function travel(id){
 const [name,cost]=habitats[id];
 if(!state.open.includes(id)){
  if(state.coins<cost){$('title').textContent='Mancano '+(cost-state.coins)+' ●';return}
  state.coins-=cost;state.open.push(id);
 }
 if(state.area!==id||view?.base)enter(id);
 panel.close();toast(name);
}
function zones(){
 show('Viaggi · '+state.coins+' ●');
 body.innerHTML='<p>Scopri le isole gratis attraversando i ponti. Puoi anche pagare per raggiungerle subito.</p>';
 regions.forEach((name,id)=>{
  const cost=habitats[id][1],owned=state.open.includes(id);
  row(name+' · '+found(id)+'/6',owned?(id===state.area?'Qui':'Vai'):cost+' ●',()=>travel(id),id===state.area);
 });
}
$('map').onclick=$('place').onclick=zones;
$('cash').onclick=()=>{
 show('Negozio · '+state.coins+' ●');
 body.innerHTML='<p>Ogni specie fotografata e ogni animale nel nido producono una moneta ogni 10 secondi di gioco.</p>';
 row('Teleobiettivo 3×',state.lens||state.gear.pro?'Acquistato':'60 ●',()=>{
  if(state.lens||state.gear.pro)return;
  if(state.coins<60){$('title').textContent='Mancano '+(60-state.coins)+' ●';return}
  state.coins-=60;state.lens=1;zoom=3;if(roaming)mode(false);scene.setZoom(zoom);hud();save();panel.close();
 });
 for(const [key,name,price,description] of gear){
  const button=row(name,state.gear[key]?'Attivo':price+' ●',()=>{
   if(!buy(state,key)){$('title').textContent='Mancano '+(price-state.coins)+' ●';return}
   save();hud();$('cash').click();
  });
  button.disabled=!!state.gear[key];
  const note=document.createElement('small');note.textContent=description;
  button.prepend(note);button.className='equipment';
 }
 row('Sblocca una zona','→',zones);
};
$('help').onclick=()=>{
 show('Safari Pop');
 body.innerHTML='<p>Usa il joystick o WASD per correre, trascina per ruotare la visuale. Insegui un uovo e premi Prendi o E. Cammina 25 metri per la schiusa. Premi Corri per accelerare e scegli il compagno nel Nido.</p><p>La base è a sud del Prato. Scegli i tuoi animali nel Nido, espandi il recinto e riscuoti le monete. Di notte la pioggia di stelle aumenta la probabilità di trovare uova rare e mutazioni.</p><p>Premi Foto o F per passare alla fotocamera. Fotografa 60 specie e 10 guardiani. Ogni scatto crea una traccia nel Nido. Insegui subito o torna più tardi. Due stelle garantiscono un uovo almeno insolito, tre almeno raro. Con tre stelle in manuale durante la pioggia di stelle ottieni almeno un leggendario. Invia le uova all’incubatrice dal Nido per la schiusa offline. Completa ogni pagina da sei specie per 50 monete bonus. Tocca un animale o trascina il paesaggio e usa il pulsante rosso.</p><p>In Foto, scegli Fuoco · Manuale o premi M. Porta il cursore nella fascia verde con il dito o le frecce e mantienilo per 0,6 secondi. Hai 10 secondi per ottenere lo scatto e 8 monete extra.</p><p>Centra il soggetto con lo zoom per ottenere tre stelle. Scatta di nuovo entro quattro secondi per una combo. Gli animali con scintille dorate valgono 15 monete extra.</p><p>Usa le monete per viaggiare dal menu in alto a sinistra. L’album salva lo scatto migliore sul dispositivo.</p><p>Frecce per mirare, Spazio per scattare, Z per lo zoom.</p>';
 row('Audio',state.sound?'Attivo':'Spento',()=>{state.sound=!state.sound;audio.setSound(state.sound);save();$('help').click()});
 const back=document.createElement('a');back.href='../../games.html';back.textContent='Torna ai giochi';body.append(back);
};
addEventListener('keydown',e=>{
 if(panel.open)return;
 if(challenge){
  if(e.key==='Escape'){e.preventDefault();finishFocus()}
  if(e.code==='Space')e.preventDefault();
  return;
 }
 if(!roaming&&e.code==='KeyM'&&!e.repeat)$('manual').click();
 if(e.code==='KeyF'&&!e.repeat){mode(!roaming);return}
 if(roaming&&['KeyE','Space'].includes(e.code)){e.preventDefault();if(!e.repeat)catchEgg();return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)shoot()}
 if(!roaming&&e.code==='KeyZ'&&!e.repeat)$('zoom').click();
 if(e.key==='Escape')$('help').click();
 held.add(e.code);
});
addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',stop);
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.07,(now-last)/1000);last=now;
 if(panel.open){
  const clock=$('clock');
  if(clock&&state.machine&&clock.textContent!==remaining())clock.textContent=remaining();
  return;
 }
 if(document.hidden)return;
 if(challenge){
  time+=dt;
  if(streak)deadline+=dt;
  updateFocus(dt);return;
 }
 const before=shower(time);
 time+=dt;income+=dt;
 if(!before&&shower(time)&&roaming)toast('Pioggia di stelle! Più probabilità di rarità e mutazioni.',4);
 if(income>=10){accrue(state);income-=10;state.coins+=count()+state.pets.length;hud();save()}
 if(streak&&time>=deadline){streak=0;hud()}
 if(time>expiry&&$('toast').textContent)$('toast').textContent='';
 if(roaming){
  const axis=(a,b)=>Number(held.has(a)||held.has(b));
  land.turn((held.has('KeyQ')-held.has('KeyR'))*dt*290,0);
  view=land.draw(time,dt,sx+axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft'),sy+axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown'),time<dashUntil);
  exploreHUD();return;
 }
 scene.move((held.has('ArrowRight')-held.has('ArrowLeft'))*dt*450,(held.has('ArrowDown')-held.has('ArrowUp'))*dt*320);
 points=scene.draw(time);
 const p=nearest(innerWidth/2,innerHeight/2);
 $('aim').classList.toggle('ready',!!p);
 const label=p?(p.actor.bonus?'✦ ':'')+names[p.actor.id]:'';
 if($('target').textContent!==label)$('target').textContent=label;
}
requestAnimationFrame(frame);
