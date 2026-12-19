import { epochNames, epochOrder, gateDistance, mirrorRadius, nearestGate, isAlternateEpoch, type Epoch } from '../game/epochs';
import { historicalEras } from '../data/historicalEras';
import { onMappedEmilia } from '../game/viaEmilia';
import type { Language } from '../data/types';

export function chooseEpoch(lang: Language, current: Epoch, position: {x:number;z:number}): Promise<Epoch | null> {
  const it = lang === 'it';
  const dialog = document.createElement('dialog');
  dialog.className = 'apartment epoch-picker';
  const title = document.createElement('h2'); title.textContent = it ? 'Specchio temporale' : 'Time mirror';
  const intro = document.createElement('p');
  const gate = nearestGate(position), distance = gateDistance(position);
  const emilia = current === 'present' && onMappedEmilia(position);
  const remote = current === 'present' && distance > mirrorRadius && !emilia;
  intro.textContent = current !== 'present'
    ? (it ? 'Scegli una nuova epoca o torna al presente da qui.' : 'Choose another era or return to the present from here.')
    : emilia && distance > mirrorRadius ? (it ? 'Sei sulla Via Emilia: con Fidentia romana arrivi nello stesso punto della strada, duemila anni fa.' : 'You are on the Via Emilia: Roman Fidentia puts you on the same spot of the road, two thousand years ago.')
    : !remote ? (it ? 'Il portale è aperto. Scegli un’epoca.' : 'The portal is open. Choose an era.')
      : (it ? 'Avvicinati a un portale per partire. Più vicino · ' : 'Approach a portal to travel. Nearest · ') +
        gate.name[lang] + ' · ' + Math.round(distance) + ' m';
  dialog.append(title,intro);
  const nav = document.createElement('nav'); nav.setAttribute('aria-label',it?'Epoche':'Eras'); dialog.append(nav);
  let choice: Epoch | null = null;
  for (const epoch of epochOrder) {
    const b = document.createElement('button'); b.type='button';
    const name=document.createElement('strong');name.textContent=epochNames[epoch][lang] + (epoch === current ? (it ? ' · attuale' : ' · current') : '');
    b.append(name);
    if(isAlternateEpoch(epoch)){
      const detail=document.createElement('small');detail.textContent=historicalEras[epoch].date[lang]+' · '+historicalEras[epoch].description[lang];b.append(detail);
      if(epoch==='donnino'){
        const quest=document.createElement('small');
        quest.textContent=it?'Missione · Sulle tracce di San Donnino':'Quest · In Saint Donnino’s footsteps';
        b.append(quest);
      }
    }
    // Away from a portal, the Via Emilia only leads to the Roman road.
    const roadOnly = emilia && distance > mirrorRadius;
    b.disabled = epoch === current || remote || (roadOnly && epoch !== 'roman');
    b.onclick = () => { choice=epoch; dialog.close(); }; nav.append(b);
  }
  const note=document.createElement('p');
  note.textContent=it?'Gli scenari sono ricostruzioni artistiche. Esplora i punti dorati per leggere le note storiche.':'The scenes are artistic reconstructions. Explore the golden markers to read historical notes.';
  dialog.append(note);
  return new Promise(resolve => {
    const close=document.createElement('button'); close.type='button'; close.textContent=it?'Chiudi':'Close';
    close.onclick=()=>dialog.close(); dialog.append(close);
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.addEventListener('close',()=>{dialog.remove();resolve(choice);},{once:true});
    document.body.append(dialog);dialog.showModal();
  });
}

export async function playTimeWarp(lang: Language, target: Epoch, reduced: boolean, switchScene: () => void) {
  reduced = reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay=document.createElement('div'); overlay.className='time-warp' + (reduced?' time-warp-reduced':'');
  overlay.setAttribute('role','status');
  const tunnel=document.createElement('div'); tunnel.className='time-warp-tunnel'; tunnel.setAttribute('aria-hidden','true');
  if (!reduced) for(let i=0;i<12;i++){
    const ring=document.createElement('i');ring.style.setProperty('--ring',String(i));tunnel.append(ring);
  }
  if (!reduced) for(let i=0;i<48;i++){
    const streak=document.createElement('b');
    streak.className='time-warp-streak';
    streak.style.setProperty('--angle', (i*137.508 % 360)+'deg');
    streak.style.setProperty('--phase', (i%9)*-.055+'s');
    streak.style.setProperty('--length', (24+(i*17)%65)+'px');
    tunnel.append(streak);
  }
  const label=document.createElement('div');label.className='time-warp-label';
  const small=document.createElement('span');small.textContent=lang==='it'?'VIAGGIO TEMPORALE':'TIME TRAVEL';
  const name=document.createElement('strong');name.textContent=epochNames[target][lang];label.append(small,name);
  overlay.append(tunnel,label);document.body.append(overlay);
  const wait=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
  try {
    await wait(reduced?80:650);
    switchScene();
    await wait(reduced?100:650);
  } finally { overlay.remove(); }
}
