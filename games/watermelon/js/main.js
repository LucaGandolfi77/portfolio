import {start,release,step,modes,dt,W,aim} from './game.js';
import {preview,wheel,narrow,render} from './render.js';
import {STR} from './config.js';
import {createI18n} from '../../_kit/i18n.js';
import {load,store} from '../../_kit/storage.js';
import {makeLoop} from '../../_kit/core.js';
import * as audio from '../../_kit/audio.js';

const $=id=>document.getElementById(id);
const board=$('board'), dialog=document.querySelector('dialog');
const key='watermelon.save.v1';
const save=load(key,{best:{},sound:true,runs:0});
save.best ||= {};
const {t,getLang,setLang}=createI18n(STR,'it');
let g=start(),pointer=W/2,drag=null,clock=0,fx=[],screen='';
function hud(){
  $('score').textContent=g.score;
  $('best').textContent=save.best[g.mode]||0;
  $('mode').firstElementChild.textContent=t(g.mode);
  $('remaining').hidden=!Number.isFinite(g.left);
  $('left').textContent=g.left;
  $('sound').setAttribute('aria-pressed',String(save.sound));
  $('hint').textContent=t(g.drops>2&&g.mode==='classic'?'goal':'hint');
  preview(g.next);
  $('next').setAttribute('aria-label',t('names')[g.next]);
  board.setAttribute('aria-label',t('names')[g.current]+'. '+t('hint'));
}
function translate(){
  document.documentElement.lang=getLang();
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.title=t(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  });
  $('wheel').setAttribute('aria-label',t('names').join(' → '));
  hud();
}
function resume(){
  screen='';
  dialog.close();
  board.focus({preventScroll:true});
}
function restart(mode){
  g=start(mode);
  pointer=W/2;
  fx=[];
  resume();
  hud();
}
function menu(which){
  screen=which;
  drag=null;
  dialog.querySelector('h2').textContent=t(which);
  const content=$('content');
  content.replaceChildren();
  function add(tag,msg,parent=content){
    const el=document.createElement(tag);
    el.textContent=msg;
    parent.append(el);
    return el;
  }
  function button(msg,fn){
    const el=add('button',msg);
    el.onclick=fn;
    return el;
  }
  const back=()=>menu(g.result||'pause');
  if(which==='choose'){
    if(g.drops&&!g.result)add('p',t('reset'));
    modes.forEach((mode,i)=>add('span',t('descriptions')[i],button(t(mode),()=>restart(mode))));
    button(t('resume'),g.result?back:resume);
  } else if(which==='help'){
    for(const k of ['rules','chain','limit'])add('p',t(k));
    button(t('resume'),resume);
  } else {
    if(g.result)add('p',t('score')+' '+g.score+' · '+t('best')+' '+save.best[g.mode]);
    if(which==='win' || !g.result)button(t('resume'),()=>{g.result='';resume()});
    button(t(g.result?'again':'restart'),()=>restart(g.mode));
    button(t('choose'),()=>menu('choose'));
    button(getLang()==='it'?'English':'Italiano',()=>{
      setLang(getLang()==='it'?'en':'it');
      translate();
      menu(which);
    });
  }
  if(!dialog.open)dialog.showModal();
  content.querySelector('button').focus();
}
dialog.oncancel=e=>{
  e.preventDefault();
  if(!g.result)resume();
  else if(screen==='choose')menu(g.result);
};
$('help').onclick=()=>menu('help');
$('pause').onclick=()=>menu('pause');
$('mode').onclick=()=>menu('choose');
$('sound').onclick=()=>{
  save.sound=!save.sound;
  audio.init(save.sound);audio.resume();audio.setSound(save.sound);
  audio.sfx.good();
  store(key,save);hud();
};
function drop(){
  if(screen||!release(g,pointer))return;
  audio.init(save.sound);audio.resume();
  audio.tone(410,.1,'sine',.21,-175);
  hud();
}
function move(e){
  const rect=board.getBoundingClientRect();
  pointer=aim(g,(e.clientX-rect.left)*460/rect.width-20);
}
board.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||screen)return;
  drag=e.pointerId;
  board.setPointerCapture(drag);
  move(e);
};
board.onpointermove=e=>{if(e.pointerId===drag||e.pointerType==='mouse')move(e)};
board.onpointerup=e=>{
  if(e.pointerId!==drag)return;
  drag=null;
  move(e);
  drop();
};
board.onlostpointercapture=board.onpointercancel=()=>{drag=null};
document.addEventListener('keydown',e=>{
  if(e.repeat&&e.key==='Enter'){e.preventDefault();return}
  if(screen||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'||e.code==='KeyP'){if(!e.repeat)menu('pause');return}
  if(e.target.closest('button,a')&&['Space','Enter'].includes(e.code))return;
  if(['ArrowLeft','ArrowRight'].includes(e.code)){
    board.focus();pointer=aim(g,pointer+(e.code==='ArrowLeft'?-15:15));
  } else if(['Space','Enter','ArrowDown'].includes(e.code)){
    if(!e.repeat)drop();
  } else if(/^Digit[1-5]$/.test(e.code)){
    if(!e.repeat){pointer=(Number(e.code.slice(-1))-.5)*W/5;drop()}
  } else return;
  e.preventDefault();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&g.drops&&!screen)menu('pause');
});
function update(){
  if(screen)return;
  clock+=dt;
  step(g);
  fx=fx.filter(f=>(f.age+=dt)<1);
  for(const ev of g.events){
    fx.push({...ev,age:0});
    audio.tone(320+ev.level*68+ev.combo*45,.2,'sine',.3,210);
    save.best[g.mode]=Math.max(g.score,save.best[g.mode]||0);
    store(key,save);
    hud();
  }
  g.events.length=0;
  if(g.result){
    if(g.result!=='win')save.runs++;
    save.best[g.mode] ||= 0;
    store(key,save);
    menu(g.result);
  }
}
translate();
wheel();
narrow.addEventListener('change',wheel);
makeLoop(update,()=>render(g,pointer,clock,fx),dt).start();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn);
