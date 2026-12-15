import { CoinPusher, COIN_RADIUS, PUSHER_DEPTH, PUSHER_WIDTH, pusherEdge, type PusherState } from '../gameplay/CoinPusher';
import type { Language } from '../data/types';

export function playCoinPusher(state:PusherState,lang:Language,save:()=>void):Promise<void> {
  const it=lang==='it',t=(a:string,b:string)=>it?a:b,game=new CoinPusher(state);
  const dialog=document.createElement('dialog');dialog.className='arcade-dialog pusher-dialog';
  const title=document.createElement('h2');title.textContent=t('Spingi gettoni','Coin pusher');
  const hint=document.createElement('p');hint.textContent=t('Sposta il puntatore per scegliere la corsia. Premi per inserire un gettone e spingere quelli sul ripiano.','Aim with the pointer or arrow keys. Drop a token to push the others towards the edge.');
  const canvas=document.createElement('canvas');canvas.width=500;canvas.height=420;canvas.tabIndex=0;
  canvas.setAttribute('aria-label',t('Ripiano della macchina, usa le frecce e spazio','Coin shelf, use arrows and space'));
  const ctx=canvas.getContext('2d');if(!ctx)return Promise.resolve();
  const status=document.createElement('p');status.className='arcade-score';
  const message=document.createElement('p');message.setAttribute('role','status');
  const controls=document.createElement('div');controls.className='arcade-buttons';
  const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;controls.append(b);return b;};
  let aim=160,frame=0,last:number|null=null;
  const drop=()=>{
    if(game.drop(aim)){message.textContent=t('Gettone inserito','Token dropped');save();}
    else message.textContent=state.tokens<1?t('Richiedi gettoni omaggio per continuare.','Collect free tokens to continue.'):
      t('Corsia occupata. Sposta il gettone.','Lane occupied. Move the token.');
  };
  button(t('←','←'),()=>{aim=Math.max(COIN_RADIUS,aim-18)});
  button(t('Inserisci gettone','Drop token'),drop);
  button(t('→','→'),()=>{aim=Math.min(PUSHER_WIDTH-COIN_RADIUS,aim+18)});
  const refill=button(t('Ritira 5 gettoni omaggio','Collect 5 free tokens'),()=>{
    if(game.refill()){save();message.textContent=t('Gettoni ritirati.','Tokens collected.');}
  });
  button(t('Esci','Exit'),()=>dialog.close());
  const project=(x:number,y:number)=>{const f=y/PUSHER_DEPTH,scale=.76+.24*f;return {x:250+(x-160)*1.13*scale,y:59+f*285};};
  const polygon=(points:{x:number;y:number}[],color:string)=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=color;ctx.fill();};
  const coin=(x:number,y:number,rx:number,ry:number)=>{
    ctx.fillStyle='#774311';ctx.beginPath();ctx.ellipse(x,y+3,rx,ry,0,0,Math.PI*2);ctx.fill();
    const g=ctx.createLinearGradient(x-rx,y-ry,x+rx,y+ry);g.addColorStop(0,'#fff0a0');g.addColorStop(.46,'#e5ad39');g.addColorStop(1,'#a96c1d');
    ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#9a641e';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,y,rx*.74,ry*.68,0,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#a57024';ctx.fillRect(x-1,y-ry*.35,2,ry*.7);
  };
  function draw(){
    if(!ctx)return;
    ctx.fillStyle='#171228';ctx.fillRect(0,0,500,420);
    ctx.fillStyle='#ffcb73';ctx.font='bold 17px Georgia';ctx.textAlign='center';ctx.fillText('BORGO · '+t('GETTONI','TOKENS').toUpperCase(),250,24);
    polygon([project(0,0),project(320,0),project(320,250),project(0,250)],'#546174');
    const edge=pusherEdge(state.phase);
    polygon([project(0,0),project(320,0),project(320,edge),project(0,edge)],'#b75a48');
    ctx.strokeStyle='#d3a76a';ctx.lineWidth=4;ctx.beginPath();
    const a=project(0,edge),b=project(320,edge);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    for(const c of [...state.coins].sort((a,b)=>a.y-b.y)){
      const p=project(c.x,c.y),r=COIN_RADIUS*1.13*(.76+.24*c.y/PUSHER_DEPTH);
      coin(p.x,p.y,r,r*.49);
    }
    const back=project(aim,0);ctx.strokeStyle='#82efcf';ctx.lineWidth=2;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(back.x,35);ctx.lineTo(project(aim,edge).x,project(aim,edge).y);ctx.stroke();ctx.setLineDash([]);
    coin(back.x,41,9,5);
    const l=project(0,250),r=project(320,250);
    polygon([{x:l.x-8,y:l.y+2},{x:r.x+8,y:r.y+2},{x:r.x+14,y:r.y+27},{x:l.x-14,y:l.y+27}],'#ba8050');
    ctx.fillStyle='#342539';ctx.fillRect(119,378,262,24);
    ctx.fillStyle='#f8cc77';ctx.font='13px monospace';ctx.fillText(t('VASSOIO DI USCITA','PAYOUT TRAY'),250,394);
    status.textContent=t('Gettoni ','Tokens ')+state.tokens+' · '+t('Vinti ','Won ')+state.won+' · '+t('Inseriti ','Dropped ')+state.drops;
    refill.disabled=state.tokens!==0;
  }
  function pointer(e:PointerEvent){const r=canvas.getBoundingClientRect();const x=(e.clientX-r.left)*500/r.width,y=(e.clientY-r.top)*420/r.height;
    const f=Math.max(0,Math.min(1,(y-59)/285)),scale=1.13*(.76+.24*f);aim=Math.max(10,Math.min(310,160+(x-250)/scale));}
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerdown',e=>{pointer(e);drop();});
  dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape')return;
    if(['ArrowLeft','KeyA'].includes(e.code)){e.preventDefault();aim=Math.max(10,aim-12)}
    else if(['ArrowRight','KeyD'].includes(e.code)){e.preventDefault();aim=Math.min(310,aim+12)}
    else if(e.code==='Space' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)drop();}
  });
  const run=(now:number)=>{
    if(!dialog.open)return;
    if(document.hidden)last=null;
    else if(last!==null){const won=game.step((now-last)/1000);if(won){message.textContent=t('Gettoni caduti ','Tokens collected ')+won;save();}}
    last=now;draw();frame=requestAnimationFrame(run);
  };
  dialog.append(title,hint,canvas,status,controls,message);
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);save();dialog.remove();resolve();},{once:true});
    document.body.append(dialog);dialog.showModal();canvas.focus();draw();frame=requestAnimationFrame(run);
  });
}
