'use strict';
const $ = s => document.querySelector(s);
const field = $('#field'), ctx = field.getContext('2d'), dialog = $('dialog');
const atlas = new Image(), sprites = [];
const random = (a,b) => a + Math.random()*(b-a);
const pick = arr => arr[Math.floor(random(0,arr.length))];
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const rounds = 5;
let size, cx, cy, scale, lawn, hay, flying, needle, drag, level=1;
let elapsed=0, start=null, hinted=false, revealed=false, frame, audio, enabled=true;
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
    g.shadowColor=i===12?'#001828':'#300f00aa';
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
    draw(g,pick([7,7,5,13,10]),r*Math.cos(a),r*Math.sin(a),random(25,84),a+random(-2,2));
  }
  for(const [x,y,w,i] of [[-191,-164,85,10],[-176,-177,55,8],[-218,-138,32,8],[186,-142,76,13],[205,-124,36,9],[170,172,78,10],[155,190,61,8],[202,159,36,8],[-166,170,49,9],[-195,143,60,10],[-209,120,34,11],[132,-203,37,11]]){
    draw(g,i,x,y,w,random(0,6));
  }
  paint();
}
function round(){
  hinted=revealed=false;
  $('#hint').disabled=false;
  $('#level').textContent='Livello '+level;
  $('#steps').innerHTML=Array.from({length:rounds},(_,i)=>'<b class="'+(i<level-1?'done':i===level-1?'current':'')+'"></b>').join('');
  tip('Scorri il fieno e tocca l’ago');
  const angle=random(0,6.28), radius=random(40,132);
  needle={x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,a:random(-1.35,1.35)};
  hay=[]; flying=[];
  for(let j=0;j<175+level*62;j++){
    const a=random(0,6.28),r=185*Math.sqrt(Math.random());
    const x=r*Math.cos(a),y=r*Math.sin(a);
    hay.push({x,y,a:random(0,Math.PI),i:pick([1,1,3,4,4,7,2,0]),w:random(74,133)});
  }
  for(let i=0;i<12;i++){
    hay.push({x:needle.x+random(-22,22),y:needle.y+random(-22,22),a:random(0,3.14),i:pick([1,3,4]),w:112});
  }
  // Wheat and tiny visitors sit on the upper layer.
  for(let j=0;j<22;j++){
    const a=j*2.4,r=random(85,199);
    hay.push({x:r*Math.cos(a),y:r*Math.sin(a),i:6,w:random(87,137),a:a+random(-1,1)});
  }
  hay.push({x:-85,y:-93,i:11,w:43,a:.85},{x:112,y:68,i:8,w:44,a:1});
  clock();paint();
}
function paint(){
  cancelAnimationFrame(frame);
  if(!lawn) return;
  ctx.resetTransform();ctx.drawImage(lawn,0,0);
  const d=field.width/field.clientWidth;
  ctx.setTransform(scale*d,0,0,scale*d,cx*d,cy*d);
  const now=performance.now();
  if(hinted || revealed){
    const glow=ctx.createRadialGradient(needle.x,needle.y,0,needle.x,needle.y,74);
    glow.addColorStop(0,'#fff789aa');glow.addColorStop(1,'#ffe63700');
    ctx.fillStyle=glow;ctx.fillRect(needle.x-75,needle.y-75,150,150);
  }
  if(!revealed) draw(ctx,12,needle.x,needle.y,112,needle.a);
  for(const h of hay) draw(ctx,h.i,h.x,h.y,h.w,h.a);
  if(revealed) draw(ctx,12,needle.x,needle.y,112,needle.a);
  flying=flying.filter(h=>now-h.t<360);
  for(const h of flying){
    const t=(now-h.t)/360;
    ctx.globalAlpha=1-t*t;
    draw(ctx,h.i,h.x+h.vx*t,h.y+h.vy*t+85*t*t,h.w*(1-t*.55),h.a+h.spin*t);
  }
  ctx.globalAlpha=1;
  if(hinted&&!revealed){
    ctx.beginPath();ctx.arc(needle.x,needle.y,65,0,Math.PI*2);
    ctx.setLineDash([9,7]);ctx.lineWidth=4;ctx.strokeStyle='#fffced';ctx.stroke();ctx.setLineDash([]);
  }
  if(flying.length) frame=requestAnimationFrame(paint);
}
function sweep(p){
  let count=0;
  const now=performance.now();
  for(let j=hay.length-1;j>=0;j--){
    const h=hay[j];
    if(distance(p,h)>64 || now-h.last<68) continue;
    if(count++>=17-level*2){h.last=now;continue}
    const a=Math.atan2(h.y-p.y,h.x-p.x)+random(-.5,.5);
    hay.splice(j,1);
    flying.push({...h,t:now,vx:Math.cos(a)*195,vy:Math.sin(a)*195-96,spin:random(-3,3)});
  }
  if(!count) return;
  if(!revealed && !hay.some(h=>distance(h,needle)<34)){
    revealed=true;
    tip('Eccolo! Tocca l’ago');
    $('#hint').disabled=true;
    tone(980,.35);
  }
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(paint);
}
function point(e){
  return {x:(e.clientX-cx)/scale,y:(e.clientY-cy)/scale};
}
field.onpointerdown=e=>{
  if(!hay || drag || e.button!==0) return;
  field.setPointerCapture(e.pointerId);
  start??=performance.now();
  const p=point(e);
  if(revealed && distance(p,needle)<Math.max(58,25/scale)){
    finish();return;
  }
  drag={...p,id:e.pointerId};
  sweep(p);
};
field.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const p=point(e),n=Math.floor(distance(p,drag)/15);
  for(let i=0;i<n;i++){
    drag.x+=(p.x-drag.x)/(n-i);drag.y+=(p.y-drag.y)/(n-i);
    sweep(drag);
  }
};
field.onpointerup=field.onpointercancel=field.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null};
$('#hint').onclick=()=>{
  if(!needle||hinted||revealed)return;
  start??=performance.now(); elapsed+=5000; hinted=true;
  $('#hint').disabled=true;tip('Cerca dentro il cerchio');tone(490,.25);clock();paint();
};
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
  panel('Pausa','Sposta il fieno con più passate. Quando vedi il filo rosso, libera l’ago e toccalo.','Riprendi',()=>{if(running)start=performance.now()});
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
      best=Math.min(elapsed,Number(localStorage.getItem('ago-best'))||Infinity);
      localStorage.setItem('ago-best',best);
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
atlas.src='prato.webp';
