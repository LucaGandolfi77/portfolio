const SM_SPRITES={
  u:'assets/quark-u.png',d:'assets/quark-d.png',s:'assets/quark-s.png',
  c:'assets/quark-c.png',t:'assets/quark-t.png',b:'assets/quark-b.png',
  e:'assets/electron.png',g:'assets/boson-gluon.png',gam:'assets/boson-photon.png',
  h:'assets/boson-higgs.png'
};
function spriteOrEm(key,fallback){
  return SM_SPRITES[key]?`<img src="${SM_SPRITES[key]}" alt="" class="sprite3d">`:(fallback||'⚛️');
}
function setupQuarkForge(c){
  $('forgeArea').style.display='flex';
  // quarks disponibili: u,d,s + anti-u, anti-d, anti-s (per mesoni)
  const list=c===1?['u','d','s']:['u','d','s','ū','d̄','s̄'];
  const tiles=$('quarkTiles');tiles.innerHTML='';
  list.forEach(f=>{
    const t=makeQuarkTile(f);
    tiles.appendChild(t);
  });
  const n=c===1?3:2;
  slots=new Array(n).fill(undefined);
  $('slots').innerHTML='';
  for(let i=0;i<n;i++){
    const s=document.createElement('div');
    s.className='slot';
    s.dataset.i=i;
    s.innerHTML='<div class="slot-tag">+</div>';
    setupSlot(s,i,'slots');
    s.onclick=()=>{if(slots[i]){slots[i]=undefined;renderSlots();}};
    $('slots').appendChild(s);
  }
  renderSlots();
  $('btnForge').onclick=()=>{
    const filled=slots.filter(Boolean);
    if(filled.length!==n){
      showResult(c===1?'Inserisci esattamente 3 quark negli slot per forgiare un barione!':'Inserisci esattamente 1 quark e 1 antiquark negli slot per forgiare un mesone!',true);
      return;
    }
    const result=hadronOf(filled);
    if(!result){
      showResult(c===1?'Tre quark non formano un barione conosciuto.':'Combinazione non valida: serve 1 quark + 1 antiquark (es. u + anti-d → π⁺).',true);
      return;
    }
    const chStr=(result.charge>0?'+':'')+result.charge;
    if(result.kind==='barione'){
      const img=result.sym==='p⁺'?'assets/proton.png':(result.sym==='n⁰'?'assets/neutron.png':result.em);
      showResult(`⚛️ <b>${result.name}</b> (${result.sym}) — carica ${chStr}`,false,img,result.fact);
      addFound('b:'+result.key);
    }else{
      showResult(`🔁 <b>${result.name}</b> (${result.sym}) — carica ${chStr}`,false,'assets/meson.png',result.fact);
      addFound('m:'+result.sym);
    }
    if(c===1){
      if(result.sym==='p⁺'&&!foundSet.has('b:udd'))toast('🎉 PROTONE creato! Ora forgia il neutrone (udd)','var(--gold)');
      if(result.sym==='n⁰'&&!foundSet.has('b:uud'))toast('🎉 NEUTRONE creato! Ora forgia il protone (uud)','var(--gold)');
      if(foundSet.has('b:uud')&&foundSet.has('b:udd'))complete(1,'🎉 Adroni creati! Protone e neutrone forgiati.');
    }
    if(c===2){
      if(result.sym==='π⁺'&&!foundSet.has('m:K⁺'))toast('🎉 PIONE+ creato! Ora forgia il Kaone+ (u + anti-s)','var(--gold)');
      if(result.sym==='K⁺'&&!foundSet.has('m:π⁺'))toast('🎉 KAONE+ creato! Ora forgia il Pione+ (u + anti-d)','var(--gold)');
      if(foundSet.has('m:π⁺')&&foundSet.has('m:K⁺'))complete(2,'🎉 Mesoni creati! Hai i messaggeri della forza forte.');
    }
  };
  $('btnClear').onclick=()=>{slots=new Array(n).fill(undefined);renderSlots();};
}
function makeQuarkTile(f){
  const t=document.createElement('div');
  const anti='ū d̄ s̄ c̄ t̄ b̄'.split(' ');
  const isA=anti.indexOf(f)>=0;
  const baseKey=isA?Object.keys(mapAnti).find(k=>mapAnti[k]===f):f;
  const base=Q[baseKey];
  t.className='tile'+(isA?' anti':'');
  t.style.background=`linear-gradient(155deg,${base.color}cc,#0c1226)`;
  const img=SM_SPRITES[baseKey]?`<img src="${SM_SPRITES[baseKey]}" alt="${f}" class="sprite3d">`:'';
  t.innerHTML=`${img}<div class="sym" style="font-size:15px">${f}</div><div class="chg">${chargeOf(f)>=0?'+':''}${frac(chargeOf(f))}</div>`;
  t.dataset.f=f;
  t.addEventListener('pointerdown',e=>startDrag(e,t,f,isA));
  return t;
}
function frac(v){
  const a=Math.abs(v);
  if(Math.abs(a-2/3)<1e-9)return '2/3';
  if(Math.abs(a-1/3)<1e-9)return '1/3';
  return String(Math.round(v));
}
let drag=null;
function startDrag(e,t,f,isA){
  e.preventDefault();
  const r=t.getBoundingClientRect();
  const ghost=t.cloneNode(true);
  ghost.className+=' ghost';
  ghost.style.width=r.width+'px';ghost.style.left=(e.clientX-r.width/2)+'px';ghost.style.top=(e.clientY-r.height/2)+'px';
  document.body.appendChild(ghost);
  drag={f,ghost,ox:e.clientX,oy:e.clientY,moved:false,isA};
  const mv=ev=>{
    if(!drag)return;
    if(Math.abs(ev.clientX-drag.ox)+Math.abs(ev.clientY-drag.oy)>8)drag.moved=true;
    ghost.style.left=(ev.clientX-r.width/2)+'px';ghost.style.top=(ev.clientY-r.height/2)+'px';
    const target=document.elementFromPoint(ev.clientX,ev.clientY);
    document.querySelectorAll('.slot.hover,.chamber.hover').forEach(s=>s.classList.remove('hover'));
    if(target){
      const sl=target.closest('.slot,.chamber,#fusionChamber');
      if(sl)sl.classList.add('hover');
    }
  };
  const up=ev=>{
    if(!drag)return;
    document.removeEventListener('pointermove',mv);
    document.removeEventListener('pointerup',up);
    const target=document.elementFromPoint(ev.clientX,ev.clientY);
    const slot=target&&target.closest('.slot');
    const chamber=target&&target.closest('.chamber,#fusionChamber');
    if(chapter===1||chapter===2){
      if(slot&&drag.moved){
        const i=parseInt(slot.dataset.i,10);
        slots[i]=drag.f;renderSlots();
      }else if(!drag.moved){
        const emptyIdx=slots.findIndex(x=>!x);
        const idx=emptyIdx>=0?emptyIdx:slots.length-1;
        slots[idx]=drag.f;renderSlots();
      }
    }else if(chapter===3&&(chamber||!drag.moved)){
      if(typeof window.__nuclAdd==='function')window.__nuclAdd(drag.f,1);
    }else if(chapter===4&&(chamber||!drag.moved)){
      if(typeof window.__atomAdd==='function')window.__atomAdd(drag.f,1);
    }else if(chapter===5&&(chamber||!drag.moved)){
      if(typeof window.__fusionAdd==='function')window.__fusionAdd();
    }
    document.querySelectorAll('.slot.hover,.chamber.hover').forEach(s=>s.classList.remove('hover'));
    ghost.remove();drag=null;
  };
  document.addEventListener('pointermove',mv);
  document.addEventListener('pointerup',up);
}
function renderSlots(){
  const els=$('slots').querySelectorAll('.slot');
  els.forEach((s,i)=>{
    const f=slots[i];
    if(f){
      const tile=makeQuarkTile(f);
      tile.style.pointerEvents='none';
      s.innerHTML='';s.appendChild(tile);
    }else s.innerHTML='<div class="slot-tag">+</div>';
  });
}
function setupSlot(s,i,which){
  s.dataset.i=i;
  s.addEventListener('dragover',e=>e.preventDefault());
}

/* ═════════════ NUCLEUS (CH3) ═════════════ */
let nuclState={p:0,n:0};
function setupNucleus(){
  $('miniNucleus').classList.add('on');
  const t=$('nuclTiles');t.innerHTML='';
  [['p','Protone','assets/proton.png'],['n','Neutrone','assets/neutron.png']].forEach(([f,nm,em])=>{
    const d=document.createElement('div');
    d.className='qitem';d.style.background=f==='p'?'linear-gradient(155deg,#ff5f6d66,#0c1226)':'linear-gradient(155deg,#3ee6ff66,#0c1226)';
    d.innerHTML=`<img src="${em}" alt="${nm}" class="sprite3d"><div class="lb">${nm} (${f})</div>`;
    d.addEventListener('pointerdown',e=>startDrag(e,{getBoundingClientRect:()=>d.getBoundingClientRect(),cloneNode:()=>{const c=d.cloneNode(true);c.style.width=d.getBoundingClientRect().width+'px';return c;},style:{},dataset:{}},f,false));
    t.appendChild(d);
  });
  nuclState={p:0,n:0};
  const counters=$('nuclCounters');counters.innerHTML='';
  [['p','Protoni (p)',30],['n','Neutroni (n)',36]].forEach(([k,lbl,max])=>{
    const card=document.createElement('div');
    card.className='counter-card';
    card.innerHTML=`<span class="c-lbl">${lbl}</span>
      <button class="c-btn" data-k="${k}" data-d="-1">−</button>
      <span class="c-val" id="nuclVal_${k}">0</span>
      <button class="c-btn" data-k="${k}" data-d="1">+</button>`;
    card.querySelectorAll('.c-btn').forEach(b=>b.addEventListener('click',()=>{
      window.__nuclAdd(k,parseInt(b.dataset.d,10),max);
    }));
    counters.appendChild(card);
  });
  window.__nuclAdd=(k,delta,max=36)=>{
    nuclState[k]=Math.max(0,Math.min(max,(nuclState[k]||0)+delta));
    renderNuclChamber();
  };
  renderNuclChamber();
  $('btnNucl').onclick=()=>{
    const {p,n}=nuclState;
    const nu=nucleusOf(p,n);
    if(!nu){showResult(`Nessun nucleo stabile registrato per ${p}p + ${n}n (prova: 1p+1n Deuterio, 2p+2n Elio-4, 6p+6n Carbonio-12, 8p+8n Ossigeno-16).`,true);return;}
    showResult(`⚛️ <b>${nu.name}</b> (${nu.sym}) — ${p}p + ${n}n`,false,'assets/nucleus.png',nu.fact);
    addFound('n:'+p+','+n);
    if(nu.sym==='⁴He'&&!foundSet.has('n:6,6'))toast('🎉 ELIO-4! Ora costruisci il Carbonio-12 (6p+6n)','var(--gold)');
    if(nu.sym==='¹²C'&&!foundSet.has('n:2,2'))toast('🎉 CARBONIO-12! Ora costruisci l\'Elio-4 (2p+2n)','var(--gold)');
    if(foundSet.has('n:2,2')&&foundSet.has('n:6,6'))complete(3,'🎉 Nuclei forgiati! Elio-4 e Carbonio-12 pronti.');
  };
  $('btnNuclClear').onclick=()=>{nuclState={p:0,n:0};renderNuclChamber();};
}
function renderNuclChamber(){
  $('nuclVal_p').textContent=nuclState.p;
  $('nuclVal_n').textContent=nuclState.n;
  const ch=$('nuclChamber');
  const total=nuclState.p+nuclState.n;
  if(!total){ch.innerHTML='<span style="font-size:12px;color:var(--dim)">Tocca o trascina protoni e neutroni qui (o usa + / −)</span>';return;}
  ch.innerHTML='';
  const showMax=24;
  for(let i=0;i<Math.min(nuclState.p,showMax);i++){const d=document.createElement('span');d.className='p-dot p';d.textContent='p';ch.appendChild(d);}
  for(let i=0;i<Math.min(nuclState.n,showMax);i++){const d=document.createElement('span');d.className='p-dot n';d.textContent='n';ch.appendChild(d);}
  if(nuclState.p>showMax||nuclState.n>showMax){
    const s=document.createElement('span');s.style.cssText='font-size:11px;color:var(--dim);margin-left:4px';s.textContent=`(${nuclState.p}p + ${nuclState.n}n)`;ch.appendChild(s);
  }
}

/* ═════════════ ATOM (CH4) ═════════════ */
let atomState={p:0,n:0,e:0};
function setupAtom(){
  $('miniAtom').classList.add('on');
  const t=$('atomTiles');t.innerHTML='';
  [['p','Protone','assets/proton.png'],['n','Neutrone','assets/neutron.png'],['e⁻','Elettrone','assets/electron.png']].forEach(([f,nm,em])=>{
    const d=document.createElement('div');
    d.className='qitem';d.style.background=f==='p'?'linear-gradient(155deg,#ff5f6d66,#0c1226)':f==='n'?'linear-gradient(155deg,#3ee6ff66,#0c1226)':'linear-gradient(155deg,#52ff9e66,#0c1226)';
    d.innerHTML=`<img src="${em}" alt="${nm}" class="sprite3d"><div class="lb">${nm}</div>`;
    d.addEventListener('pointerdown',e=>startDrag(e,{getBoundingClientRect:()=>d.getBoundingClientRect(),cloneNode:()=>{const c=d.cloneNode(true);c.style.width=d.getBoundingClientRect().width+'px';return c;},style:{},dataset:{}},f,false));
    t.appendChild(d);
  });
  atomState={p:0,n:0,e:0};
  const counters=$('atomCounters');counters.innerHTML='';
  [['p','Protoni (p)',30],['n','Neutroni (n)',36],['e','Elettroni (e⁻)',30]].forEach(([k,lbl,max])=>{
    const card=document.createElement('div');
    card.className='counter-card';
    card.innerHTML=`<span class="c-lbl">${lbl}</span>
      <button class="c-btn" data-k="${k}" data-d="-1">−</button>
      <span class="c-val" id="atomVal_${k}">0</span>
      <button class="c-btn" data-k="${k}" data-d="1">+</button>`;
    card.querySelectorAll('.c-btn').forEach(b=>b.addEventListener('click',()=>{
      window.__atomAdd(k,parseInt(b.dataset.d,10),max);
    }));
    counters.appendChild(card);
  });
  window.__atomAdd=(rawK,delta,max=36)=>{
    const k=rawK==='e⁻'?'e':rawK;
    atomState[k]=Math.max(0,Math.min(max,(atomState[k]||0)+delta));
    renderAtomChamber();
  };
  renderAtomChamber();
  $('btnAtom').onclick=()=>{
    const {p,n,e}=atomState;
    const a=atomOf(p,n,e);
    if(!a){showResult(`Elemento con Z=${p} non presente in officina (prova Z=1 Idrogeno, 2 Elio, 3 Litio, 4 Berillio, 6 Carbonio, 8 Ossigeno, 10 Neon, 26 Ferro).`,true);return;}
    if(!a.nu){showResult(`Nucleo non valido per ${a.name} (${p}p + ${n}n): serve un nucleo stabile (es. H: 1p+0n, He: 2p+2n, C: 6p+6n).`,true);return;}
    if(!a.neutral){
      const ch=a.charge>0?'+'+a.charge:a.charge;
      showResult(`⚡ <b>Ione ${a.sym} (${ch})</b> — non è neutro! Hai ${p}p e ${e}e⁻: per un atomo neutro servono ${p} elettroni.`,true);
      return;
    }
    showResult(`🪐 <b>${a.name}</b> (${a.sym}) — ${p}p ${n}n ${e}e⁻ · ${a.shell}`,false,'assets/atom.png',a.fact+' Gusci: '+a.shell);
    addFound('a:'+p+','+p);
    if(a.sym==='H')toast('🎉 IDROGENO neutro! Ora prova Elio (2p,2n,2e⁻) e Carbonio (6p,6n,6e⁻)','var(--gold)');
    if(a.sym==='He')toast('🎉 ELIO! Gas nobile, guscio 1s² pieno','var(--gold)');
    if(foundSet.has('a:1,1')&&foundSet.has('a:2,2')&&foundSet.has('a:6,6')){
      complete(4,'🎉 Atomi assemblati! Idrogeno, Elio e Carbonio pronti.');
    }
  };
  $('btnAtomClear').onclick=()=>{atomState={p:0,n:0,e:0};renderAtomChamber();};
}
function renderAtomChamber(){
  $('atomVal_p').textContent=atomState.p;
  $('atomVal_n').textContent=atomState.n;
  $('atomVal_e').textContent=atomState.e;
  const ch=$('atomChamber');
  const total=atomState.p+atomState.n+atomState.e;
  if(!total){ch.innerHTML='<span style="font-size:12px;color:var(--dim)">Aggiungi protoni, neutroni ed elettroni (usa + / − o trascina qui)</span>';return;}
  ch.innerHTML='';
  const showMax=16;
  for(let i=0;i<Math.min(atomState.p,showMax);i++){const d=document.createElement('span');d.className='p-dot p';d.textContent='p';ch.appendChild(d);}
  for(let i=0;i<Math.min(atomState.n,showMax);i++){const d=document.createElement('span');d.className='p-dot n';d.textContent='n';ch.appendChild(d);}
  for(let i=0;i<Math.min(atomState.e,showMax);i++){const d=document.createElement('span');d.className='p-dot e';d.textContent='e';ch.appendChild(d);}
  const info=document.createElement('span');
  const net=atomState.p-atomState.e;
  info.style.cssText='font-size:11px;color:var(--dim);margin-left:6px';
  info.textContent=`${atomState.p}p ${atomState.n}n ${atomState.e}e⁻ · carica ${net>0?'+'+net:net}`;
  ch.appendChild(info);
}

/* ═════════════ FUSION (CH5) ═════════════ */
function setupFusion(){
  $('miniFusion').classList.add('on');
  const t=$('fusionTiles');t.innerHTML='';
  const d=document.createElement('div');
  d.className='qitem';d.style.background='linear-gradient(155deg,#ff5f6d66,#0c1226)';
  d.innerHTML='<img src="assets/proton.png" alt="Protone" class="sprite3d"><div class="lb">Protone (p)</div>';
  d.addEventListener('pointerdown',e=>startDrag(e,{getBoundingClientRect:()=>d.getBoundingClientRect(),cloneNode:()=>{const c=d.cloneNode(true);c.style.width=d.getBoundingClientRect().width+'px';return c;},style:{},dataset:{}},'p',false));
  t.appendChild(d);
  // fusione: usa un semplice contatore, non slot
  fusionSlots=[];
  const wrap=$('miniFusion');
  const cnt=document.createElement('div');
  cnt.className='goal';cnt.id='fusionCount';
  cnt.innerHTML='Protoni nella fornace: <b>0/4</b>';
  t.appendChild(cnt);
  const add=document.createElement('button');
  add.className='btn small';add.id='fusionAdd';add.textContent='➕ Aggiungi protone';
  t.appendChild(add);
  $('btnFusion').onclick=()=>{
    if(fusionSlots.length<4){showResult(`Servono 4 protoni (ora: ${fusionSlots.length}). Il ciclo protone-protone richiede esattamente 4!`,true);return;}
    showResult('☀️ <b>FUSIONE!</b> 4 protoni → ⁴He + 2e⁺ + 2ν + 26.7 MeV',false,'assets/fusion-star.png',FUSION_FACT);
    $('fusionEnergy').textContent='⚡ 26.7 MeV · E=mc²';
    $('fusionEnergy').classList.add('show');
    setTimeout(()=>$('fusionEnergy').classList.remove('show'),2000);
    addFound('f:He');
    complete(5,'☀️ Fusione completata! Ora sai perché brillano le stelle.');
  };
  $('btnFusionClear').onclick=()=>{fusionSlots=[];updateFusionCount();};
  function updateFusionCount(){
    const c=$('fusionCount');if(c)c.innerHTML=`Protoni nella fornace: <b>${fusionSlots.length}/4</b>`;
  }
  window.__fusionAdd=()=>{
    if(fusionSlots.length<4){fusionSlots.push('p');updateFusionCount();if(fusionSlots.length===4)toast('🔥 Fornace piena! Premi FONDI','var(--gold)');}
  };
  if(add)add.addEventListener('click',window.__fusionAdd);
}

/* ═════════════ MODELLO STANDARD (CH6) ═════════════ */
function smCard(key,big){
  const p=SM[key];
  return `<div class="qitem ${big?'':''}" style="background:linear-gradient(160deg,${p.type==='quark'?'#5c1a2e':p.type==='leptone'?'#1a2e5c':p.type==='neutrino'?'#241a4d':'#3d2b0f'},#0c1226)">
    <div class="em">${spriteOrEm(key,p.em)}</div><div class="lb">${p.name}</div>
    <div style="font-size:9px;color:var(--dim)">${p.mass} · ${p.charge}</div>
  </div>`;
}
let smSel=null,higgsDrag=null;
function setupSM(){
  $('miniSM').classList.add('on');
  const f=$('smFermions'),b=$('smBosons'),fc=$('smForces');
  f.innerHTML='';b.innerHTML='';fc.innerHTML='';
  // fermioni: 6 quark + 6 leptoni
  ['u','d','s','c','b','t'].forEach(k=>{const d=document.createElement('div');d.innerHTML=smCard(k);d.className='';d.addEventListener('click',()=>showSMParticle(k));f.appendChild(d.firstChild);});
  ['e','mu','tau','ve','vm','vt'].forEach(k=>{const d=document.createElement('div');d.innerHTML=smCard(k);d.addEventListener('click',()=>showSMParticle(k));f.appendChild(d.firstChild);});
  // bosoni + higgs
  ['g','gam','w','z','h'].forEach(k=>{const d=document.createElement('div');d.innerHTML=smCard(k);d.addEventListener('click',()=>showSMParticle(k));b.appendChild(d.firstChild);});
  // forze
  Object.keys(FORCES).forEach(k=>{
    const d=document.createElement('div');
    d.className='qitem';
    d.style.background='linear-gradient(160deg,#16223f,#0c1226)';
    d.innerHTML=`<div class="em">${FORCES[k].em}</div><div class="lb">${k.charAt(0).toUpperCase()+k.slice(1)}</div><div style="font-size:9px;color:var(--dim)">${FORCES[k].bosone}</div>`;
    d.addEventListener('click',()=>{
      showResult(`🪐 <b>Forza ${k}</b> — portata dal <b>${FORCES[k].bosone}</b>`,false,FORCES[k].em,FORCES[k].fact);
    });
    fc.appendChild(d);
  });
  $('btnSMdone').onclick=()=>{
    addFound('sm:modello-standard');
    complete(6,'🧬 Modello Standard studiato! Ora il bosone di Higgs.');
  };
  // mostra automaticamente una scheda introduttiva
  showResult('🧬 <b>Il Modello Standard</b>: 12 fermioni (materia) + bosoni (forze) + Higgs',false,'🧬','Tocca le particelle per le schede, poi le 4 forze.');
}
function showSMParticle(k){
  const p=SM[k];
  smSel=k;
  const cls=p.type==='fermione'?'Fermione (materia)':(p.type==='bosone'?'Bosone (porta la forza)':(p.type==='higgs'?'Bosone di Higgs':'Fermione (leptone)'));
  showResult(`<b>${p.name}</b> — ${cls}`,false,SM_SPRITES[k]||p.em,`Massa ${p.mass} · carica ${p.charge} · interagisce con: ${p.force}. ${p.fact}`);
  addFound('sm:'+k);
}

/* ═════════════ HIGGS (CH7) ═════════════ */
function setupHiggs(){
  $('miniHiggs').classList.add('on');
  const c=$('higgsParticles');c.innerHTML='';
  // particelle da trascinare nel campo
  ['e','gam','g','t','w','z','h'].forEach(k=>{
    const d=document.createElement('div');
    d.innerHTML=smCard(k);
    d.className='';
    const tile=d.firstChild;
    tile.style.cursor='grab';
    tile.addEventListener('pointerdown',e=>startHiggsDrag(e,k));
    c.appendChild(tile);
  });
  $('btnHiggsDone').onclick=()=>{
    addFound('higgs:bosone');
    complete(7,'✨ Bosone di Higgs compreso! La massa è il regalo del campo.');
  };
}
function startHiggsDrag(e,k){
  e.preventDefault();
  const el=e.currentTarget;
  const r=el.getBoundingClientRect();
  const ghost=el.cloneNode(true);
  ghost.style.cssText='position:fixed;z-index:250;pointer-events:none;opacity:.95;left:'+(e.clientX-r.width/2)+'px;top:'+(e.clientY-r.height/2)+'px;width:'+r.width+'px;';
  document.body.appendChild(ghost);
  higgsDrag={k,ghost,ox:e.clientX,oy:e.clientY,moved:false};
  const mv=ev=>{
    if(!higgsDrag)return;
    if(Math.abs(ev.clientX-higgsDrag.ox)+Math.abs(ev.clientY-higgsDrag.oy)>8)higgsDrag.moved=true;
    ghost.style.left=(ev.clientX-r.width/2)+'px';ghost.style.top=(ev.clientY-r.height/2)+'px';
  };
  const up=ev=>{
    if(!higgsDrag)return;
    document.removeEventListener('pointermove',mv);
    document.removeEventListener('pointerup',up);
    const target=document.elementFromPoint(ev.clientX,ev.clientY);
    const inField=target&&(target.closest('#miniHiggs .fusion-anim')||target.closest('#higgsResult'));
    if(inField&&higgsDrag.moved)higgsGiveMass(higgsDrag.k);
    ghost.remove();higgsDrag=null;
  };
  document.addEventListener('pointermove',mv);
  document.addEventListener('pointerup',up);
}
function higgsGiveMass(k){
  const p=SM[k];
  const mass=p.mass==='0'?'0 (nessuna massa!)':p.mass;
  const heavy=p.mass==='173 GeV';
  const $el=$('higgsResult');
  $el.innerHTML=`<b style="color:var(--txt)">${p.em} ${p.name}</b> nel campo di Higgs → <b style="color:var(--gold)">massa ${mass}</b><br>
    <span style="font-size:12px">${p.mass==='0'?'Fotone e gluoni NON interagiscono col campo: restano senza massa, viaggiano alla velocità della luce.':
      (heavy?'Il quark top interagisce tantissimo: è la particella più pesante del Modello Standard.':
      'Interagisce col campo di Higgs e riceve la sua massa. Più forte è l\'interazione, più pesante è la particella.')}</span>`;
  $('higgsMass').textContent=p.mass==='0'?'m = 0 · veloce come la luce ⚡':'m = '+p.mass;
  $('higgsMass').classList.add('show');
  setTimeout(()=>$('higgsMass').classList.remove('show'),2200);
  addFound('higgs:'+k);
  showResult(`🌀 <b>${p.name}</b> attraversa il campo di Higgs`,false,SM_SPRITES[k]||p.em,HIGGS_FACT);
}

/* ═════════════ QUIZ (CH8) ═════════════ */
const QUIZ=[
  {q:'Qual è la composizione del protone?',opts:['uud','udd','uuu','ud'],a:0},
  {q:'Qual è la carica del quark up (u)?',opts:['+2/3','−1/3','+1','0'],a:0},
  {q:'Perché i quark non si osservano mai da soli?',opts:['Confinamento: la forza forte li lega in adroni','Sono troppo piccoli','Si dissolvono','Sono instabili'],a:0},
  {q:'Un mesone è fatto di…',opts:['Quark + antiquark','3 quark','2 quark','Protoni'],a:0},
  {q:'Nell\'atomo neutro, il numero di elettroni…',opts:['Uguaglia i protoni','Uguaglia i neutroni','È doppio','È zero'],a:0},
  {q:'Il decadimento beta trasforma un neutrone in…',opts:['Protone + elettrone + antineutrino','Due protoni','Un mesone','Elio'],a:0},
  {q:'Quale forza tiene insieme i quark nel protone?',opts:['La forza forte (gluoni)','La gravità','L\'elettromagnetismo','Il magnetismo'],a:0},
  {q:'Quale bosone dà la MASSA alle particelle?',opts:['Il bosone di Higgs','Il fotone','Il gluone','Il gravitone'],a:0},
  {q:'Quale particella NON ha massa?',opts:['Il fotone','Il quark top','L\'elettrone','Il bosone W'],a:0},
];
function setupQuiz(){
  $('miniQuiz').classList.add('on');
  quiz=0;quizScore=0;
  renderQuiz();
}
function renderQuiz(){
  if(quiz>=QUIZ.length){
    const pass=quizScore>=6;
    $('quizQ').textContent=pass?`🏆 Quiz superato! ${quizScore}/${QUIZ.length} — Sei un vero Alchimista Quantistico!`:`📚 Hai totalizzato ${quizScore}/${QUIZ.length}. Serve almeno 6/9 per completare il quiz.`;
    $('quizOpts').innerHTML='';
    if(pass){
      $('quizFoot').style.display='none';
      complete(8,'🏆 Universo ricostruito! Hai imparato la fisica delle particelle.');
    }else{
      $('btnQuizNext').textContent='🔄 Riprova Quiz';
      $('quizFoot').style.display='flex';
    }
    return;
  }
  const q=QUIZ[quiz];
  $('quizQ').textContent=(quiz+1)+'/'+QUIZ.length+' · '+q.q;
  const o=$('quizOpts');o.innerHTML='';
  const order=q.opts.map((op,idx)=>({op,ok:idx===q.a})).sort(()=>Math.random()-0.5);
  let locked=false;
  order.forEach(item=>{
    const b=document.createElement('button');
    b.className='opt';b.textContent=item.op;
    b.addEventListener('click',()=>{
      if(locked)return;
      locked=true;
      b.classList.add(item.ok?'ok':'no');
      if(item.ok)quizScore++;
      quiz++;
      setTimeout(renderQuiz,700);
    });
    o.appendChild(b);
  });
  $('quizFoot').style.display='none';
}
$('btnQuizNext').addEventListener('click',()=>{
  if(!S.chapters['c8']){setupQuiz();}
});