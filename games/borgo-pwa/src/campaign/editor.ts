import { episodes, campaignPlace, type Episode, type StepKind } from './campaign';
import { ZONES } from '../data/town';
import { downloadJson } from '../ui/borgoTools';

export function validateEpisodeDraft(raw:unknown,id:string):Episode {
  const original=episodes.find(e=>e.id===id);
  if(!original || !raw || typeof raw!=='object')throw Error('Episodio non valido.');
  const d=raw as Episode;
  if(d.id!==id || typeof d.title!=='string' || !d.title.trim() || typeof d.scene!=='string' ||
    typeof d.reward!=='string' || !Array.isArray(d.steps) || d.steps.length!==original.steps.length)
    throw Error('Mantieni ID, numero di passaggi e campi obbligatori.');
  const kinds:StepKind[]=['meet','drive','photo','echo','choice','rhythm','record'];
  const places=new Set([...ZONES.map(z=>z.id),'scarlet','fair']);
  d.steps.forEach((s,i)=>{
    if(!s || !kinds.includes(s.kind) || s.kind!==original.steps[i].kind || !places.has(s.place) ||
      typeof s.text!=='string' || !s.text.trim() ||
      (s.kind==='choice' && (!Array.isArray(s.choices) || s.choices.length!==original.steps[i].choices?.length ||
        !s.choices.every(c=>typeof c==='string' && c.trim()))))throw Error('Passaggio '+(i+1)+' non valido.');
  });
  return {...original,title:d.title,scene:d.scene,reward:d.reward,steps:d.steps};
}
export function campaignEditor():Promise<string|null>{
  const dialog=document.createElement('dialog');dialog.className='apartment borgo-tools town-service';
  const h=document.createElement('h2');h.textContent='Officina Fuori Onda · sviluppo';
  const select=document.createElement('select');select.setAttribute('aria-label','Episodio');
  for(const ep of episodes){const option=document.createElement('option');option.value=ep.id;option.textContent=ep.id+' · '+ep.title;select.append(option);}
  const editor=document.createElement('textarea');editor.rows=14;editor.style.width='100%';
  editor.setAttribute('aria-label','Definizione JSON episodio');
  const status=document.createElement('p');status.setAttribute('role','status');
  const nav=document.createElement('nav');dialog.append(h,select,editor,status,nav);
  const load=()=>{editor.value=JSON.stringify(episodes.find(e=>e.id===select.value),null,2);status.textContent='Modifiche valide solo per questa sessione.';};
  select.onchange=load;load();
  const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=action;nav.append(b);};
  const parse=()=>validateEpisodeDraft(JSON.parse(editor.value),select.value);
  const attempt=(f:()=>void)=>{try{f();}catch(e){status.textContent=e instanceof Error?e.message:'JSON non valido.';}};
  button('Valida',()=>attempt(()=>{const ep=parse();status.textContent='Valido · '+ep.steps.map(s=>campaignPlace(s.place).name).join(' → ');}));
  button('Applica in sessione',()=>attempt(()=>{
    const ep=parse();Object.assign(episodes.find(e=>e.id===ep.id)!,ep);
    status.textContent='Applicato in memoria. Esporta il JSON per conservarlo.';
  }));
  button('Esporta JSON',()=>attempt(()=>downloadJson(parse(),'fuori-onda-'+select.value+'.json')));
  let preview:string|null=null;
  button('Anteprima scena',()=>{preview=select.value;dialog.close();});
  button('Misure e percorsi pilota',()=>{preview='benchmark';dialog.close();});
  button('Chiudi',()=>dialog.close());
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(dialog);dialog.showModal();
  return new Promise(resolve=>dialog.onclose=()=>{dialog.remove();resolve(preview);});
}
