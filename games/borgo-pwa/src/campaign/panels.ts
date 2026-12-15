import { melody } from './campaign';

// A small, keyboard-accessible four-note performance. A mistake restarts the phrase.
export function playPhrase(tone:(notes:number[])=>void):Promise<boolean> {
  const d=document.createElement('dialog');d.className='apartment town-service fo-phrase';
  const h=document.createElement('h2');h.textContent='Prova la sigla';d.append(h);
  const p=document.createElement('p');p.textContent='Ripeti la sequenza 1 · 3 · 5 · 3. Usa i pulsanti o i tasti 1–5.';d.append(p);
  const status=document.createElement('p');status.setAttribute('aria-live','polite');d.append(status);
  const nav=document.createElement('nav');d.append(nav);
  let index=0, success=false;
  const press=(n:number)=>{
    tone([n]);
    if(n===melody[index]) index++; else index=n===melody[0]?1:0;
    status.textContent='Note corrette '+index+' / '+melody.length;
    if(index===melody.length){success=true;d.close();}
  };
  [0,1,2,3,4].forEach(n=>{
    const b=document.createElement('button');b.textContent=String(n+1);b.onclick=()=>press(n);nav.append(b);
  });
  const close=document.createElement('button');close.textContent='Annulla';close.onclick=()=>d.close();nav.append(close);
  d.addEventListener('keydown',e=>{e.stopPropagation();if(/^[1-5]$/.test(e.key)){e.preventDefault();press(Number(e.key)-1);}});
  document.body.append(d);d.showModal();status.textContent='Note corrette 0 / 4';
  return new Promise(resolve=>d.addEventListener('close',()=>{d.remove();resolve(success);},{once:true}));
}

// A fictional radio signal. Recording uses the game signal and never requests microphone access.
export function recordSignal(tone:()=>void, timing=false):Promise<boolean>{
  const d=document.createElement('dialog');d.className='apartment town-service fo-phrase';
  const h=document.createElement('h2');h.textContent=timing?'Intervento a tempo':'Registratore di bordo';
  const p=document.createElement('p');p.textContent=timing?'Avvia la preparazione e intervieni quando la spia diventa verde.':'Avvia il segnale e premi Registra quando la spia diventa verde.';
  const status=document.createElement('p');status.setAttribute('role','status');
  const nav=document.createElement('nav');
  const start=document.createElement('button');start.textContent='Ascolta il segnale';
  const capture=document.createElement('button');capture.textContent=timing?'Intervieni':'Registra';capture.disabled=true;
  const close=document.createElement('button');close.textContent='Annulla';
  nav.append(start,capture,close);d.append(h,p,status,nav);
  let ready=false,success=false;const timers:ReturnType<typeof setTimeout>[]=[];
  start.onclick=()=>{
    timers.forEach(clearTimeout);ready=false;capture.disabled=true;start.disabled=true;
    status.textContent='Segnale in arrivo…';
    timers.push(setTimeout(()=>{
      ready=true;capture.disabled=false;status.textContent='Spia verde · registra ora';tone();
    },900));
    timers.push(setTimeout(()=>{
      ready=false;capture.disabled=true;start.disabled=false;status.textContent='Segnale terminato. Puoi riprovare.';
    },3900));
  };
  capture.onclick=()=>{if(ready){success=true;d.close();}};
  close.onclick=()=>d.close();
  d.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(d);d.showModal();
  return new Promise(resolve=>d.addEventListener('close',()=>{
    timers.forEach(clearTimeout);d.remove();resolve(success);
  },{once:true}));
}
