const $ = selector => document.querySelector(selector);
const scene = $('#scene'), action = $('#action'), hint = $('#hint');
const paths = {
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3z M16 10l5 5m0-5-5 5',
  reset:'M3 5v6h6 M3 11a9 9 0 1 1 2 7',
  dough:'M2 14c0-5 5-9 10-9s10 4 10 9q0 5-10 5T2 14 M7 12q1-3 4-3',
  roll:'M4 15 15 4l5 5L9 20z M6 18l-4 4 M18 6l4-4',
  fill:'M3 12h18q-1 8-9 8t-9-8 M6 9q1-3 5-2l5-5 2 2-4 5',
  cut:'M2 17a10 4 0 1 0 20 0 10 4 0 1 0-20 0 M4 14V9q1-3 6-3V4a2 2 0 1 1 4 0v2q5 0 6 3v5 M5 9q7 4 14 0',
  cook:'M4 10h16v8q0 3-3 3H7q-3 0-3-3z M2 13h2m16 0h2 M8 6q-2-1 0-4m4 4q-2-1 0-4m4 4q-2-1 0-4',
  hand:'M7 12V6a1.6 1.6 0 0 1 3.2 0v5-7.5a1.6 1.6 0 0 1 3.2 0V11 5a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-12.6 4.2L3 13q-1-3 2-2l2 2',
  check:'M4 12l5 5L20 6'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
const steps = [
  ['Impasto','dough','Prepara l’impasto','Lavora le uova e la farina con movimenti circolari.','Impasta','hand',6],
  ['Sfoglia','roll','Stendi la sfoglia','Fai scorrere il mattarello su e giù sulla pasta.','Stendi','roll',6],
  ['Ripieno','fill','Aggiungi il ripieno','Tocca i cerchi per distribuire il ripieno al Parmigiano.','Farcisci','fill',6],
  ['Taglio','cut','Forma gli anolini','La sfoglia è ripiegata. Premi lo stampino su ogni gobbetta.','Ritaglia','cut',6],
  ['Cottura','cook','Cuoci nel brodo','Versa gli anolini nel brodo caldo.','Versa gli anolini','cook',1],
  ['','','Buon appetito!','I tuoi anolini in brodo sono pronti da servire.','Cucina ancora','reset',0]
];
const positions = [[39,40],[50,40],[61,40],[39,60],[50,60],[61,60]];
const key = 'casa-anolini-v1';
let step=0, moves=[], sound=true, audio, cooking=false, heat=0, lastTime, frame;
try {
  const saved=JSON.parse(localStorage.getItem(key));
  if (saved && steps[saved.step] && Array.isArray(saved.moves)) ({step,moves,sound}=saved);
} catch {}
function save(){
  try {localStorage.setItem(key,JSON.stringify({step,moves,sound}))} catch {}
}
function pop(high=false){
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime;
  o.frequency.setValueAtTime(high?720:285,t);
  o.frequency.exponentialRampToValueAtTime(high?1050:105,t+.1);
  g.gain.setValueAtTime(.12,t);
  g.gain.exponentialRampToValueAtTime(.001,t+.15);
  o.connect(g).connect(audio.destination); o.start(); o.stop(t+.16);
}
function layer(name,style=''){
  return '<img draggable="false" alt="" class="layer '+name+'" style="'+style+'" src="art/'+name+'.webp">';
}
function spot(x,y,name,active=false){
  return '<div class="spot '+(active?'next':'')+(name?' filled':'')+'" style="left:'+x+'%;top:'+y+'%">'+(name?'<img alt="" src="art/'+name+'.webp">':'')+'</div>';
}
function draw(){
  const n=moves.length, [,,title,help,label,symbol,total]=steps[step];
  $('small').textContent=step===5?'Piatto servito':'Passo '+(step+1)+' di 5';
  $('h1').textContent=title;
  hint.textContent=help;
  $('ol').innerHTML=steps.slice(0,5).map(([name,sym],i)=>
    '<li class="'+(i===step?'current" aria-current="step':i<step?'done':'')+'"><i>'+icon(i<step?'check':sym)+'</i>'+name+'</li>').join('');
  action.innerHTML=icon(symbol)+label+(total>1?'<b>'+n+' / '+total+'</b>':'');
  let art=step<4?layer('board')+(step===1?'':layer('roller')):'';
  if(step===0){
    if(n<3) art+=layer('eggs','transform:scale('+(1-.08*n)+') rotate('+n*28+'deg)');
    else art+=layer('dough','transform:scale('+(1.35-n*.06)+','+(.68+n*.05)+')');
  }
  if(step===1){
    art+=layer(n?'sheet':'dough','transform:scale('+(n?.47+n*.088:1)+')');
    art+=layer('pin','transform:translateY('+(n%2?17:-17)+'%)');
  }
  if(step===2 || step===3){
    art+=layer('sheet');
    positions.forEach(([x,y],i)=>{
      const done=moves.includes(i);
      art+=spot(x,y,step===2?(done?'filling':''):(done?'anolino':'dough'),!done);
    });
  }
  if(step===4 || step===5){
    art+=layer(step===4?'pot':'soup');
    for(let i=0;i<16;i++) art+='<i class="bubble" style="left:'+(40+Math.random()*20)+'%;top:'+(37+Math.random()*25)+'%;animation-delay:-'+Math.random()+'s"></i>';
  }
  scene.innerHTML=art;
  save();
}
function reset(){
  cancelAnimationFrame(frame); cooking=false; heat=0; step=0; moves=[]; draw();
}
function boil(now){
  if(!cooking)return;
  if(!document.hidden && !$('dialog[open]')) heat+=Math.min(80,now-lastTime)/65;
  lastTime=now;
  $('#needle').style.left=heat+'%';
  if(heat>=100){retry('Troppo cotti! Riprova e scola nella zona verde.');return}
  frame=requestAnimationFrame(boil);
}
function retry(message){
  cancelAnimationFrame(frame); cooking=false;draw(); hint.textContent=message;
}
function cook(){
  if(!cooking){
    cooking=true;heat=0;
    [[42,37],[51,32],[58,41],[43,54],[51,61],[51,46]].forEach(([x,y],i)=>{
      scene.insertAdjacentHTML('beforeend',spot(x,y,'anolino'));
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        scene.lastChild.animate([{translate:'-5% 6%'},{translate:'6% -5%'}],{duration:900+i*120,direction:'alternate',iterations:Infinity});
    });
    hint.innerHTML='Scola quando la lancetta è nella zona verde.<span id="meter"><i id="needle"></i></span>';
    action.innerHTML=icon('cook')+'Scola';
    lastTime=performance.now();frame=requestAnimationFrame(boil);
  } else if(heat<62) retry('Ancora crudi! Aspetta la zona verde e riprova.');
  else if(heat>87) retry('Troppo cotti! Riprova e scola nella zona verde.');
  else {cooking=false;cancelAnimationFrame(frame);step++;draw();pop(true)}
}
function act(index){
  if(step===5){reset();return}
  if(step===4){pop();cook();return}
  if(index===undefined) index=positions.findIndex((_,i)=>!moves.includes(i));
  if(moves.includes(index))return;
  moves.push(index);
  const completed=moves.length===steps[step][6];
  pop(completed);
  if(completed){step++;moves=[]}
  draw();
  const food=$('.dough,.eggs,.pin');
  if(food && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    if(step===1) food.animate([{translate:'0 '+(moves.length%2?-34:34)+'%'},{translate:'0 0'}],{duration:280,easing:'ease-out'});
    else food.animate([{scale:'1.16 .78'},{scale:'1 1'}],250);
  }
}
let drag;
scene.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0 || step===5)return;
  const r=scene.getBoundingClientRect();
  const x=(e.clientX-r.left)*100/r.width,y=(e.clientY-r.top)*100/r.height;
  if(step===2||step===3){
    const i=positions.findIndex(([a,b])=>Math.hypot(a-x,(b-y)*.536)<5.35);
    if(i>=0)act(i);
  } else if(step===4) act();
  else{
    scene.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,d:0,step,id:e.pointerId};
  }
};
scene.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||drag.step!==step)return;
  const dy=e.clientY-drag.y;
  drag.d+=step===1?Math.abs(dy):Math.hypot(e.clientX-drag.x,dy);
  drag.x=e.clientX;drag.y=e.clientY;
  if(drag.d>scene.clientWidth*.14){drag.d=0;drag.moved=true;act()}
};
scene.onpointerup=e=>{
  if(drag?.id===e.pointerId && !drag.moved && drag.step===step) act();
  drag=null;
};
scene.onpointercancel=()=>drag=null;
action.onclick=()=>act();
document.onkeydown=e=>{
  if(e.repeat && [' ','Enter'].includes(e.key))e.preventDefault();
  if(e.key===' ' && !$('dialog[open]') && document.activeElement===document.body){e.preventDefault();if(!e.repeat)act()}
};
$('#recipe').insertAdjacentHTML('afterbegin',icon('book'));
$('#recipe').onclick=()=>$('#book').showModal();
$('#reset').innerHTML=icon('reset');
$('#reset').onclick=()=>$('#confirm').showModal();
$('#again').onclick=()=>{$('#confirm').close();reset()};
document.querySelectorAll('.ok,.close').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
function speaker(){
  $('#sound').innerHTML=icon(sound?'sound':'muted');
  $('#sound').setAttribute('aria-pressed',String(sound));
}
$('#sound').onclick=()=>{sound=!sound;speaker();save();pop()};
speaker();draw();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
