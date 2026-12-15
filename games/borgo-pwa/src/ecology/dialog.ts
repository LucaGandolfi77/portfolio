import { fauna, type SpeciesId } from './catalog';
import type { Language } from '../data/types';
export function wildlifeDialog(id:SpeciesId,adopted:boolean,full:boolean,lang:Language):Promise<boolean>{
  const t=(it:string,en:string)=>lang==='it'?it:en;
  const dlg=document.createElement('dialog');dlg.className='arcade-dialog wildlife-dialog';
  const h=document.createElement('h2');h.textContent=fauna[id].name[lang];
  const p=document.createElement('p');p.textContent=fauna[id].note[lang];
  const controls=document.createElement('div');controls.className='arcade-buttons';
  let result=false;
  const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=action;controls.append(b);return b;};
  if(adopted||!full)button(adopted?t('Termina adozione','End adoption'):t('Adotta','Adopt'),()=>{result=true;dlg.close();});
  else {const msg=document.createElement('p');msg.textContent=t('Hai già due amici adottati.','You already have two adopted companions.');dlg.append(msg);}
  button(t('Continua','Continue'),()=>dlg.close());
  dlg.prepend(h,p);dlg.append(controls);document.body.append(dlg);
  return new Promise(resolve=>{dlg.addEventListener('close',()=>{dlg.remove();resolve(result);},{once:true});dlg.showModal();});
}
