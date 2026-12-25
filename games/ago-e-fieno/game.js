'use strict';
const $ = s => document.querySelector(s);
const field = $('#field'), ctx = field.getContext('2d'), dialog = $('dialog');
const atlas = new Image(), sprites = [];
const random = (a,b) => a + Math.random()*(b-a);
const pick = arr => arr[Math.floor(random(0,arr.length))];
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const rounds = 5;
let size, cx, cy, scale, lawn, hay, flying, needle, drag, level=1;
let elapsed=0, start=null, revealed=false, frame, audio, enabled=true;
const tip = text => $('#tip').textContent=text;
const format = ms => [Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':');
function clock(){
  const time=format(elapsed+(start===null?0:performance.now()-start));
  if($('time').textContent!==time) $('time').textContent=time;
}
function stop(){
  if(start!==null) elapsed+=performance.now()-start;
  start=null;
  drag=null;
  clock();
}
function tone(hz,duration){
  if(!enabled || !window.AudioContext) return;
  audio ??= new AudioContext();
  if(audio.state==='suspended') audio.resume();
  const o=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
  o.frequency.value=hz;
  gain.gain.setValueAtTime(.055,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(gain).connect(audio.destination);
  o.start(); o.stop(t+duration);
}
function surface(w,h){
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c;
}
// Bake the soft shadows once, including a transparent margin around each tile.
function prepare(){
  for(let i=0;i<16;i++){
    const c=surface(256,256), g=c.getContext('2d');
    g.shadowColor='#300f00aa';
    g.shadowOffsetY=6; g.shadowBlur=8;
    g.drawImage(atlas,i%4*320,Math.floor(i/4)*320,320,320,16,16,224,224);
    sprites.push(c);
  }
}
function draw(g,i,x,y,w,a=0){
  g.save();
  g.translate(x,y); g.rotate(a);
  g.drawImage(sprites[i],-w/2,-w/2,w,w);
  g.restore();
}
function resize(){
  const W=field.clientWidth,H=field.clientHeight, d=Math.min(2,devicePixelRatio,Math.sqrt(2400000/(W*H)));
  field.width=W*d; field.height=H*d;
  const side=matchMedia('(min-aspect-ratio:3/2) and (max-height:620px)').matches;
  const top=side?0:$('header').getBoundingClientRect().bottom;
  const bottom=side?H:$('footer').getBoundingClientRect().top;
  size=Math.min(W*(side ? .53 : 1),bottom-top,760);
  cx=W/2; cy=(top+bottom)/2; scale=size/500;
  drag=null;
  lawn=surface(field.width,field.height);
  const g=lawn.getContext('2d');
  g.scale(d,d);
  g.fillStyle='#336936';g.fillRect(0,0,W,H);
  const unit=Math.max(42,Math.min(90,W/8));
  for(let y=-unit;y<H+unit;y+=unit*.38){
    for(let x=-unit;x<W+unit;x+=unit*.38){
      g.globalAlpha=random(.25,.68);
      draw(g,pick([13,14,15]),x+random(-12,12),y,unit*random(.8,1.55),random(0,6.28));
    }
  }
  g.globalAlpha=1;
  const shade=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(size*.76,H*.57));
  shade.addColorStop(0,'#2ba65733');shade.addColorStop(.58,'#063d32aa');shade.addColorStop(1,'#021e1ce8');
  g.fillStyle=shade;g.fillRect(0,0,W,H);
  g.translate(cx,cy);g.scale(scale,scale);
  for(let n=0;n<65;n++){
    const a=random(0,6.28), r=random(183,304);
    draw(g,pick([13,5,13,10]),r*Math.cos(a),r*Math.sin(a),random(25,84),a+random(-2,2));
  }
  for(const [x,y,w,i] of [[-191,-164,85,10],[-176,-177,55,8],[-218,-138,32,8],[186,-142,76,13],[205,-124,36,9],[170,172,78,10],[155,190,61,8],[202,159,36,8],[-166,170,49,9],[-195,143,60,10],[-209,120,34,11],[132,-203,37,11]]){
    draw(g,i,x,y,w,random(0,6));
  }
  pile=null;
  rebuild();
}
let pile, shimmerTimer, removed=0;
function round(){
  removed=0;
  charges={fork:4,rake:3,magnet:2};
  selectTool('hand');
  $('#level').textContent='Livello '+level;
  $('#steps').innerHTML=Array.from({length:rounds},(_,i)=>'<b class="'+(i<level-1?'done':i===level-1?'current':'')+'"></b>').join('');
  const angle=random(0,Math.PI*2), radius=135*Math.sqrt(Math.random());
  needle={x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,a:random(0,Math.PI*2),w:115,i:12};
  hay=[]; flying=[];
  // Bury the shaft under crossing stems and then cover the entire patch.
  for(let j=0;j<32+level*8;j++){
    const a=random(0,Math.PI*2), offset=random(-29,29);
    hay.push({x:needle.x+offset*Math.cos(a),y:needle.y+offset*Math.sin(a),
      a,w:random(103,130),i:pick([0,1,2,3,4,7])});
  }
  for(let j=0;j<440+level*85;j++){
    const a=random(0,Math.PI*2),r=186*Math.sqrt(Math.random());
    hay.push({x:r*Math.cos(a),y:r*Math.sin(a),a:random(0,Math.PI*2),
      i:pick([0,1,2,3,4,7,7,1,2,6,0,3]),w:random(82,146)});
  }
  clock();rebuild();
}
// Segment distance in the local coordinates of the rendered stalk.
function gap(p,h){
  const x=p.x-h.x,y=p.y-h.y,c=Math.cos(h.a),s=Math.sin(h.a);
  return Math.hypot(Math.max(0,Math.abs(x*c+y*s)-h.w*.37),y*c-x*s);
}
function rebuild(){
  $('#count').textContent=removed+(removed===1?' filo tolto':' fili tolti');
  if(!lawn)return;
  revealed=!hay.some(h=>gap(needle,h)<7);
  pile??=surface(field.width,field.height);
  const g=pile.getContext('2d'),d=field.width/field.clientWidth;
  g.resetTransform();g.drawImage(lawn,0,0);
  g.setTransform(scale*d,0,0,scale*d,cx*d,cy*d);
  draw(g,12,needle.x,needle.y,needle.w,needle.a);
  for(const h of hay) draw(g,h.i,h.x,h.y,h.w,h.a);
  paint();
}
function paint(){
  cancelAnimationFrame(frame);
  clearTimeout(shimmerTimer);
  ctx.resetTransform();ctx.drawImage(pile,0,0);
  const d=field.width/field.clientWidth;
  ctx.setTransform(scale*d,0,0,scale*d,cx*d,cy*d);
  const now=performance.now();
  flying=flying.filter(h=>now-h.t<300);
  for(const h of flying){
    const t=(now-h.t)/300;
    ctx.globalAlpha=1-t*t;
    draw(ctx,h.i,h.x+h.vx*t,h.y+h.vy*t+70*t*t,h.w*(1-t*.35),h.a+h.spin*t);
  }
  ctx.globalAlpha=1;
  if(drag?.end){
    ctx.save();
    ctx.strokeStyle='#ffdc7380';
    ctx.lineWidth=tool==='rake'?90:50;
    ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(drag.x,drag.y);ctx.lineTo(drag.end.x+.01,drag.end.y);ctx.stroke();
    ctx.restore();
  }
  const phase=now%2250;
  if(revealed && phase<430){
    ctx.save();
    ctx.translate(needle.x,needle.y);
    ctx.rotate(needle.a);
    const pulse=Math.sin(Math.PI*phase/430);
    ctx.globalAlpha=pulse;
    ctx.fillStyle='#fffee3';
    ctx.shadowColor='#fffac5';ctx.shadowBlur=6;
    ctx.fillRect(-21, -1,42,2);
    ctx.rotate(phase/540-needle.a);
    ctx.scale(pulse,pulse);
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const radius=i%2?2:11;
      ctx.lineTo(Math.cos(i*Math.PI/4)*radius,Math.sin(i*Math.PI/4)*radius);
    }
    ctx.fill();ctx.restore();
  }
  if(flying.length || (revealed && phase<430)) frame=requestAnimationFrame(paint);
  else if(revealed) shimmerTimer=setTimeout(paint,2251-phase);
}
function point(e){
  return {x:(e.clientX-cx)/scale,y:(e.clientY-cy)/scale};
}
let tool='hand', charges;
const instructions={
  hand:'Un filo per tocco · Cerca il riflesso',
  fork:'Tocca un ciuffo · Fino a 16 fili',
  rake:'Trascina in linea retta · Fino a 32 fili'
};
function selectTool(id,message=instructions[id]){
  tool=id;
  for(const button of document.querySelectorAll('#tools button')){
    const key=button.id;
    if(key!=='magnet') button.setAttribute('aria-pressed',key===id);
    if(key==='hand')continue;
    button.disabled=charges[key]===0;
    button.querySelector('span').textContent=charges[key];
    button.setAttribute('aria-label',button.firstChild.nextSibling.textContent+', usi rimasti '+charges[key]);
  }
  tip(message);
}
function scatter(stems,angle){
  const now=performance.now();
  hay=hay.filter(h=>!stems.has(h));
  for(const h of stems){
    const a=angle===null?random(0,Math.PI*2):angle+random(-.28,.28);
    const speed=random(145,260);
    flying.push({...h,t:now,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-75,spin:random(-2,2)});
  }
  removed+=stems.size;
  rebuild();
}
$('#tools').onclick=e=>{
  const button=e.target.closest('button');
  if(!button || button.disabled || drag || !hay || dialog.open)return;
  if(button.id!=='magnet'){selectTool(button.id);return}
  // The buried needle dislodges only stalks crossing its centre.
  const stems=new Set();
  for(let i=hay.length-1;i>=0 && stems.size<8;i--){
    if(gap(needle,hay[i])<7)stems.add(hay[i]);
  }
  if(!stems.size){selectTool('hand','Cerca il riflesso e tocca l’ago');return}
  start??=performance.now();
  charges.magnet--;
  tone(720,.32);
  selectTool('hand','Calamita · '+stems.size+(stems.size===1?' filo spostato':' fili spostati'));
  scatter(stems,null);
};
function useTool(from,to){
  const rake=tool==='rake';
  const limit=rake?32:16;
  const length=rake?distance(from,to):0;
  const angle=Math.atan2(to.y-from.y,to.x-from.x);
  const zone={x:from.x+Math.cos(angle)*length/2,y:from.y+Math.sin(angle)*length/2,a:angle,w:length/.74};
  const stems=new Set();
  // Take the upper layer along the stroke, or the closest stalks under the fork.
  if(rake){
    for(let i=hay.length-1;i>=0 && stems.size<limit;i--){
      if(gap(hay[i],zone)<45)stems.add(hay[i]);
    }
  }else{
    const nearby=hay.filter(h=>gap(from,h)<25).reverse();
    nearby.sort((a,b)=>gap(from,a)-gap(from,b));
    for(const h of nearby.slice(0,limit))stems.add(h);
  }
  if(!stems.size){tip('Qui non c’è fieno · Riprova');return}
  charges[tool]--;
  selectTool('hand');
  tone(rake?210:320,.12);
  scatter(stems,rake && length>8?angle:-Math.PI/2);
}
field.onpointerdown=e=>{
  if(!hay || drag || !e.isPrimary || e.button!==0 || dialog.open)return;
  const p=point(e);
  if(tool!=='hand'){
    field.setPointerCapture(e.pointerId);
    drag={...p,id:e.pointerId,end:p};
    start??=performance.now();
    paint();
    return;
  }
  let index=-1,nearest=Math.max(9,12/scale);
  // Pick a single topmost stem under the fingertip. Never retarget during a drag.
  for(let j=hay.length-1;j>=0;j--){
    const delta=gap(p,hay[j]);
    if(delta<nearest){
      index=j;nearest=delta;
      if(delta<3)break;
    }
  }
  if(revealed && gap(p,needle)<Math.max(7,8/scale) && gap(p,needle)<=nearest+1) index=-2;
  if(index===-1)return;
  field.setPointerCapture(e.pointerId);
  start??=performance.now();
  drag={...p,id:e.pointerId,index};
};
field.onpointermove=e=>{
  if(e.pointerId!==drag?.id || tool!=='rake')return;
  drag.end=point(e);
  paint();
};
field.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return;
  const {x,y,index}=drag;
  drag=null;
  if(tool!=='hand'){useTool({x,y},point(e));paint();return}
  if(index===-2){finish();return}
  const p=point(e);
  const a=Math.hypot(p.y-y,p.x-x)>8?Math.atan2(p.y-y,p.x-x):random(-2.7,-.44);
  scatter(new Set([hay[index]]),a);
};
field.onpointercancel=field.onlostpointercapture=e=>{if(e.pointerId===drag?.id){drag=null;paint()}};
$('#sound').onclick=()=>{
  enabled=!enabled;
  $('#sound').setAttribute('aria-pressed',enabled);
  $('#waves').setAttribute('d',enabled?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6');
  tone(630,.15);
};
// A touch that opens the dialog can produce a click on the newly visible button.
let pressedButton=null;
dialog.onpointerdown=e=>{pressedButton=e.target.closest('button')};
dialog.addEventListener('click',e=>{
  if(e.detail && pressedButton!==e.target.closest('button')) e.stopPropagation();
  pressedButton=null;
},true);
function panel(title,body,label,action){
  $('h2').textContent=title;$('p').textContent=body;
  $('#go').textContent=label;
  $('#go').onclick=()=>{dialog.close();action()};
  pressedButton=null;
  dialog.showModal();
}
function restart(){
  dialog.close();elapsed=0;level=1;round();
}
$('#reset').onclick=restart;
function pause(){
  if(!hay||dialog.open)return;
  const running=start!==null;
  stop();
  panel('Pausa','Tocca l’ago quando scintilla. Il forcone solleva un ciuffo e il rastrello libera una striscia. La calamita scuote fino a 8 fili sopra l’ago. Gli usi si rinnovano a ogni livello.','Riprendi',()=>{if(running)start=performance.now()});
}
$('#pause').onclick=pause;
dialog.oncancel=e=>{e.preventDefault();if($('#go').textContent==='Riprendi')$('#go').click()};
document.onvisibilitychange=()=>{if(document.hidden && start!==null)pause()};
function finish(){
  stop();tone(1250,.55);
  const summary='Tempo totale '+format(elapsed);
  if(level<rounds){
    panel('Ago trovato!',summary,'Livello '+(level+1),()=>{level++;round()});
  }else{
    let best=elapsed;
    try{
      best=Math.min(elapsed,Number(localStorage.getItem('ago-tools-best'))||Infinity);
      localStorage.setItem('ago-tools-best',best);
    }catch{}
    panel('Cinque su cinque!',summary+'\nRecord personale '+format(best),'Gioca ancora',restart);
    $('#reset').hidden=true;
  }
}
dialog.onclose=()=>$('#reset').hidden=false;
atlas.onload=()=>{
  prepare();round();resize();
  window.addEventListener('resize',resize);
  setInterval(clock,200);
};
atlas.onerror=()=>tip('Grafica non caricata. Ricarica la pagina.');
atlas.src='prato.webp?v=2';
