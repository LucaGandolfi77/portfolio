import { workbenches } from './workbench';
import type { Language } from '../data/types';
import { jobCatalog, type JobId } from './catalog';

const routeMap=[
  '#########',
  '#S..#..3#',
  '#.#.#.#.#',
  '#1....#.#',
  '#.###.#.#',
  '#....2..#',
  '#########'
];
const stops:Record<string,[number,number]>={'1':[1,3],'2':[5,5],'3':[7,1]};
const patterns=[[0,2,1,3],[3,1,2,0]];
export function playJob(id:Exclude<JobId,'fotografo'>,lang:Language,volume:number):Promise<{errors:number}|null>{
  const job=jobCatalog[id],it=lang==='it',t=(a:string,b:string)=>it?a:b;
  const dlg=document.createElement('dialog');dlg.className='arcade-dialog job-dialog';
  const heading=document.createElement('h2');heading.textContent=job.name[lang];
  const info=document.createElement('p'),area=document.createElement('div'),controls=document.createElement('div');
  controls.className='arcade-buttons';
  const status=document.createElement('p');status.setAttribute('role','status');
  dlg.append(heading,info,area,controls,status);
  let result:{errors:number}|null=null,errors=0,frame=0,timeout=0,started=false,finished=false;
  let audio:AudioContext|null=null;
  const button=(label:string,action:()=>void,where:HTMLElement=controls)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;where.append(b);return b;
  };
  const clean=()=>{cancelAnimationFrame(frame);clearTimeout(timeout);if(audio){void audio.close().catch(()=>{});audio=null;}};
  const tone=(n:number)=>{
    if(volume<=0)return;
    try{
      audio??=new AudioContext();if(audio.state==='suspended')void audio.resume();
      const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
      osc.type='sine';osc.frequency.value=[261.63,329.63,392,523.25][n];
      gain.gain.setValueAtTime(.055*Math.min(1,volume),now);gain.gain.exponentialRampToValueAtTime(.001,now+.20);
      osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+.21);
    }catch{/* Audio is optional. */}
  };
  const cancel=()=>dlg.close();
  const exit=()=>{button(t('Interrompi','Cancel shift'),cancel);};
  const complete=()=>{
    finished=true;cancelAnimationFrame(frame);clearTimeout(timeout);
    area.replaceChildren();controls.replaceChildren();
    info.textContent=t('Turno completato.','Shift completed.');
    status.textContent=t('Errori · ','Mistakes · ')+errors;
    button(t('Ritira il compenso','Collect payment'),()=>{result={errors};dlg.close();});
  };
  const sequence=()=>{
    let index=0;
    const tasks=job.tasks!;
    const show=()=>{
      if(index===tasks.length){complete();return;}
      const q=tasks[index];info.textContent=q.prompt[lang];area.textContent=(index+1)+' / '+tasks.length;
      controls.replaceChildren();
      const order=q.options.map((_,i)=>i);
      for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
      for(const n of order)button(q.options[n][lang],()=>{
        if(n===q.answer){index++;status.textContent=t('Bene!','Good!');show();}
        else {errors++;status.textContent=t('Riprova.','Try again.');}
      });
      exit();
    };show();
  };
  const workbench=()=>{
    const bench=workbenches[id]!;
    let round=0,steps:string[]=[],serving=false;
    const show=()=>{
      if(round===bench.rounds.length){complete();return;}
      const order=bench.rounds[round];info.textContent=order.order[lang];
      area.textContent=t('Vassoio / banco · ','Tray / workbench · ')+
        (steps.map(k=>bench.tools[k][lang]).join(' → ')||'—');
      controls.replaceChildren();
      if(serving){
        for(const table of [1,2,3])button(t('Servi tavolo ','Serve table ')+table,()=>{
          if(table===order.table){round++;steps=[];serving=false;status.textContent=t('Servizio completato.','Served.');show();}
          else {errors++;status.textContent=t('Tavolo sbagliato.','Wrong table.');}
        });
      }else{
        for(const [key,label] of Object.entries(bench.tools))button(label[lang],()=>{
          if(steps.length>=order.steps.length)return;
          steps.push(key);show();
        });
        button(t('Annulla ultimo passo','Undo last step'),()=>{steps.pop();show();});
        button(t('Conferma','Confirm'),()=>{
          // On the waiter’s tray, the order of the items is immaterial.
          const correct=order.table
            ? [...steps].sort().join('|')===[...order.steps].sort().join('|')
            : steps.join('|')===order.steps.join('|');
          if(!correct){errors++;steps=[];status.textContent=t('Preparazione da rifare.','Prepare it again.');show();return;}
          if(order.table){serving=true;show();}
          else {round++;steps=[];status.textContent=t('Preparazione completata.','Preparation complete.');show();}
        });
      }
      exit();
    };show();
  };
  const route=()=>{
    info.textContent=job.route![lang];
    let x=1,y=1,next=1,moves=0;
    const total=id==='postino'||id==='guida'?3:2;
    const move=(dx:number,dy:number)=>{
      if(finished)return;
      const nx=x+dx,ny=y+dy;
      if(routeMap[ny]?.[nx]===undefined||routeMap[ny][nx]==='#'){errors++;status.textContent=t('Strada chiusa.','Road closed.');return;}
      x=nx;y=ny;moves++;
      if(stops[String(next)]?.[0]===x && stops[String(next)]?.[1]===y)next++;
      if(next>total){complete();return;}draw();
    };
    const draw=()=>{
      area.replaceChildren();const grid=document.createElement('div');grid.className='job-grid';area.append(grid);
      routeMap.forEach((row,yy)=>Array.from(row).forEach((cell,xx)=>{
        const tile=document.createElement('span');tile.className='job-cell'+(cell==='#'?' wall':'');
        const stop=Object.entries(stops).find(([n,p])=>Number(n)<=total&&p[0]===xx&&p[1]===yy)?.[0];
        const vehicle=id==='tassista'?'🚕':id==='fattorino'?'🚲':id==='postino'?'✉':'🚶';
        tile.textContent=xx===x&&yy===y?vehicle:stop??'';
        if(stop && Number(stop)===next)tile.classList.add('next');
        grid.append(tile);
      }));
      status.textContent=t('Tappa ','Stop ')+next+'/'+total+' · '+t('Passi ','Steps ')+moves;
    };
    controls.replaceChildren();
    for(const [label,dx,dy] of [['↑',0,-1],['←',-1,0],['↓',0,1],['→',1,0]] as const)button(label,()=>move(dx,dy));
    exit();
    dlg.addEventListener('keydown',e=>{
      const dir:Record<string,[number,number]>={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
      const d=dir[e.code];if(d){e.preventDefault();move(...d);}
    });
    draw();
  };
  const rhythm=()=>{
    let phrase=0,index=0,playing=false;
    const keys:HTMLButtonElement[]=[];
    const demo=()=>{
      playing=true;index=0;status.textContent=t('Ascolta la frase.','Listen to the phrase.');
      let n=0;
      const pulse=()=>{
        keys.forEach(k=>k.classList.remove('lit'));
        if(n>=patterns[phrase].length){playing=false;status.textContent=t('Ora ripeti.','Your turn.');return;}
        const key=patterns[phrase][n++];keys[key].classList.add('lit');tone(key);timeout=window.setTimeout(pulse,480);
      };pulse();
    };
    info.textContent=t('Ascolta e ripeti le note.','Listen and repeat the notes.');
    for(let i=0;i<4;i++)keys.push(button(['Do','Mi','Sol','Do↑'][i],()=>{
      if(playing||finished)return;
      tone(i);
      if(i===patterns[phrase][index]){index++;if(index===4){phrase++;if(phrase===patterns.length){complete();return;}demo();}}
      else {errors++;index=0;status.textContent=t('Riprova la frase.','Try the phrase again.');}
    }));
    button(t('Riascolta','Replay'),()=>{if(!playing)demo();});exit();demo();
  };
  const start=()=>{
    if(started)return;started=true;controls.replaceChildren();
    if(workbenches[id])workbench();
    else if(job.kind==='sequence'||job.kind==='interview')sequence();
    else if(job.kind==='route')route();
    else rhythm();
  };
  info.textContent=t('Turno facoltativo · compenso fino a ','Optional shift · earn up to ')+job.pay+t(' gettoni.',' tokens.');
  button(t('Inizia il turno','Start shift'),start);button(t('Chiudi','Close'),cancel);
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  return new Promise(resolve=>{
    dlg.addEventListener('close',()=>{clean();dlg.remove();resolve(result);},{once:true});
    document.body.append(dlg);dlg.showModal();
  });
}
