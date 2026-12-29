import {createScene} from './scene.js';
import {regions,names,habitats} from './wildlife.js';
import * as audio from '../_kit/audio.js';
const $=id=>document.getElementById(id);
const canvas=$('world'),panel=$('panel'),body=$('body');
let scene;
try{scene=createScene(canvas)}catch(e){$('toast').textContent='Attiva WebGL per giocare a Safari Pop.';throw e}
const state={coins:0,area:0,open:[0],book:{},lens:0,sound:true};
try{Object.assign(state,JSON.parse(localStorage.getItem('safari-pop-1')||'{}'))}catch{}
for(const [id,zone] of habitats.entries())if(zone[1]===0&&!state.open.includes(id))state.open.push(id);
const found=area=>habitats[area][2].filter(id=>state.book[id]).length;
const count=()=>Object.keys(state.book).length;
const save=()=>{try{localStorage.setItem('safari-pop-1',JSON.stringify(state))}catch{$('toast').textContent='Spazio esaurito. Album disponibile solo in questa sessione.'}};
let time=0,last=0,zoom=1,points=[],cool=0,streak=0,deadline=0,expiry=0,income=0;
const held=new Set();
function toast(msg,duration=2){$('toast').textContent=msg;expiry=time+duration}
function hud(){
 $('cash').textContent=state.coins+' ＋';
 $('place').textContent=regions[state.area]+' ▾';
 $('zoom').textContent=zoom+'×';
 $('mission').textContent=count()===names.length?'★ Album completo · '+Object.values(state.book).reduce((n,p)=>n+p.stars,0)+'/'+names.length*3+' ★':
 'Safari Pop  ·  '+count()+'/'+names.length+' specie'+(streak>1&&time<deadline?'  ·  Combo ×'+streak:'');
}
function enter(id){
 state.area=id;zoom=1;scene.setRegion(id);streak=0;hud();save();
}
enter(state.area);
toast('Tocca un animale per fotografarlo. Trascina per esplorare.',6);
function nearest(x,y){
 let best;
 for(const p of points){
  const d=Math.hypot(p.x-x,p.y-y)/Math.max(24,p.radius);
  if(d<1.17&&(!best||d<best.d))best={...p,d};
 }
 return best;
}
function shoot(x=innerWidth/2,y=innerHeight/2){
 if(time<cool||panel.open)return;
 points=scene.draw(time);
 const p=nearest(x,y);
 cool=time+.34;
 audio.init(state.sound);audio.resume();audio.noise(.07,.22);
 if(!p){streak=0;hud();toast('Fuori fuoco! Tocca un animale o usa lo zoom.');return}
 const {actor:a,d}=p;
 const old=state.book[a.id],stars=1+Number(d<.58)+Number(zoom>1&&d<.39);
 streak=time<deadline?Math.min(streak+1,5):1;deadline=time+4;
 const complete=!old&&found(state.area)===5;
 const pay=(complete?50:0)+(old?0:16)+stars*3+streak*2+(habitats[state.area][2][3]===a.id?8:0)+(a.bonus?15:0);
 state.coins+=pay;
 if(!old||stars>old.stars)state.book[a.id]={stars,src:scene.photo(p)};
 a.until=time+4.5;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('snap').animate([{opacity:.55},{opacity:0}],{duration:170});
 audio.tone(470+stars*85,.13,'sine',.22,180);
 toast((complete?'Riserva completa! ':a.bonus?'✦ ':old?'':'Nuovo! ')+names[a.id]+'  '+'★'.repeat(stars)+'  +'+pay,1.65);
 hud();save();
}
let drag;
canvas.onpointerdown=e=>{
 if(drag||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};
};
canvas.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return;
 const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
 drag.moved+=Math.hypot(dx,dy);scene.move(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
};
canvas.onpointerup=e=>{
 if(e.pointerId!==drag?.id)return;
 if(drag.moved<10)shoot(e.clientX,e.clientY);
 drag=null;
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null};
$('shoot').onclick=()=>shoot();
$('zoom').onclick=()=>{zoom=zoom===1?2:zoom===2&&state.lens?3:1;scene.setZoom(zoom);hud()};
function show(title){
 held.clear();$('title').textContent=title;body.replaceChildren();
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function row(title,value,action,current=false){
 const el=document.createElement('button');el.textContent=title;
 const b=document.createElement('b');b.textContent=value;el.append(b);
 if(current)el.className='current';
 el.onclick=action;body.append(el);
}
$('close').onclick=()=>panel.close();
$('album').onclick=()=>album(state.area);
function album(area){
 show('Album · '+count()+'/'+names.length);
 const pages=document.createElement('div');pages.className='pages';body.append(pages);
 for(const step of [-1,0,1]){
  const el=document.createElement(step?'button':'strong');
  if(step){
   el.textContent=step<0?'‹':'›';
   el.ariaLabel=step<0?'Riserva precedente':'Riserva successiva';
   el.onclick=()=>album((area+step+regions.length)%regions.length);
  }else el.textContent=regions[area]+' · '+found(area)+'/6';
  pages.append(el);
 }
 const owned=state.open.includes(area);
 if(owned){
  const hint=document.createElement('p');hint.className='hint';hint.textContent='Tocca una scheda per cercare l’animale.';body.append(hint);
 }
 const grid=document.createElement('div');grid.className='grid';body.append(grid);
 for(const id of habitats[area][2]){
  const name=names[id];
  const photo=state.book[id],card=document.createElement(owned?'button':'figure');
  if(owned)card.onclick=()=>{
   if(area!==state.area)enter(area);
   panel.close();
   scene.draw(time);
   const nearby=scene.locate(id,time);
   toast(nearby?name:name+' torna fra pochi secondi');
  };
  const img=document.createElement(photo?'img':'div');
  if(photo){img.src=photo.src;img.alt=name}else img.textContent='?';
  card.append(img,name,document.createElement('br'),photo?'★'.repeat(photo.stars):'—');grid.append(card);
 }
 row(owned?'Vai alla riserva':'Sblocca riserva',owned?'→':habitats[area][1]+' ●',()=>travel(area));
 row('Tutte le riserve','☰',zones);
}
function travel(id){
 const [name,cost]=habitats[id];
 if(!state.open.includes(id)){
  if(state.coins<cost){$('title').textContent='Mancano '+(cost-state.coins)+' ●';return}
  state.coins-=cost;state.open.push(id);
 }
 if(state.area!==id)enter(id);
 panel.close();toast(name);
}
function zones(){
 show('Riserve · '+state.coins+' ●');
 regions.forEach((name,id)=>{
  const cost=habitats[id][1],owned=state.open.includes(id);
  row(name+' · '+found(id)+'/6',owned?(id===state.area?'Qui':'Vai'):cost+' ●',()=>travel(id),id===state.area);
 });
}
$('place').onclick=zones;
$('cash').onclick=()=>{
 show('Negozio · '+state.coins+' ●');
 body.innerHTML='<p>Ogni specie nell’album produce una moneta ogni 10 secondi di gioco.</p>';
 row('Teleobiettivo 3×',state.lens?'Acquistato':'60 ●',()=>{
  if(state.lens)return;
  if(state.coins<60){$('title').textContent='Mancano '+(60-state.coins)+' ●';return}
  state.coins-=60;state.lens=1;zoom=3;scene.setZoom(zoom);hud();save();panel.close();
 });
 row('Sblocca una zona','→',zones);
};
$('help').onclick=()=>{
 show('Safari Pop');
 body.innerHTML='<p>Fotografa 60 specie in dieci riserve. Completa ogni pagina da sei specie per 50 monete bonus. Tocca un animale o trascina il paesaggio e usa il pulsante rosso.</p><p>Centra il soggetto con lo zoom per ottenere tre stelle. Scatta di nuovo entro quattro secondi per una combo. Gli animali con scintille dorate valgono 15 monete extra.</p><p>Usa le monete per viaggiare dal menu in alto a sinistra. L’album salva lo scatto migliore sul dispositivo.</p><p>Frecce per mirare, Spazio per scattare, Z per lo zoom.</p>';
 row('Audio',state.sound?'Attivo':'Spento',()=>{state.sound=!state.sound;audio.setSound(state.sound);save();$('help').click()});
 const back=document.createElement('a');back.href='../../games.html';back.textContent='Torna ai giochi';body.append(back);
};
addEventListener('keydown',e=>{
 if(panel.open)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)shoot()}
 if(e.code==='KeyZ'&&!e.repeat)$('zoom').click();
 if(e.key==='Escape')$('help').click();
 held.add(e.key);
});
addEventListener('keyup',e=>held.delete(e.key));addEventListener('blur',()=>held.clear());
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.07,(now-last)/1000);last=now;
 if(panel.open||document.hidden)return;
 time+=dt;income+=dt;
 if(income>=10){income-=10;state.coins+=count();hud();save()}
 if(streak&&time>=deadline){streak=0;hud()}
 if(time>expiry&&$('toast').textContent)$('toast').textContent='';
 scene.move((held.has('ArrowRight')-held.has('ArrowLeft'))*dt*450,(held.has('ArrowDown')-held.has('ArrowUp'))*dt*320);
 points=scene.draw(time);
 const p=nearest(innerWidth/2,innerHeight/2);
 $('aim').classList.toggle('ready',!!p);
 const label=p?(p.actor.bonus?'✦ ':'')+names[p.actor.id]:'';
 if($('target').textContent!==label)$('target').textContent=label;
}
requestAnimationFrame(frame);
