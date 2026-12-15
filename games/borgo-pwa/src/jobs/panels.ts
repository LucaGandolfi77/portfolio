import type { GameState } from '../core/GameState';
import { INTERIOR_BY_ID } from '../data/interiors';
import { jobCatalog, jobIds } from './catalog';

export function renderJobs(parent:HTMLElement,s:GameState,changed:()=>void){
  const lang=s.settings.lang,t=(a:string,b:string)=>lang==='it'?a:b;
  const panel=document.createElement('details'),head=document.createElement('summary');
  head.textContent=t('Bacheca dei mestieri','Town job board');panel.append(head);parent.append(panel);
  const intro=document.createElement('p');
  intro.textContent=t('I turni sono facoltativi. Segui una postazione sulla mappa e parla alla bacheca per iniziare.',
    'Shifts are optional. Track a location on the map and interact with its board to start.');
  panel.append(intro);
  for(const id of jobIds){
    const job=jobCatalog[id],row=document.createElement('details'),label=document.createElement('summary');
    label.textContent=job.name[lang]+' · '+(s.life.jobs.shifts[id]??0);row.append(label);
    const p=document.createElement('p');p.textContent=INTERIOR_BY_ID.get(job.site)!.name[lang]+' · '+
      t('fino a ','up to ')+job.pay+t(' gettoni',' tokens');row.append(p);
    const b=document.createElement('button');b.className='borgo-chip';
    const active=s.life.tracked==='job'&&s.life.jobs.selected===id;
    b.textContent=active?t('Smetti di seguire','Stop tracking'):t('Segui la postazione','Track job board');
    b.onclick=()=>{s.life.task=null;s.life.jobs.selected=active?null:id;s.life.tracked=active?null:'job';changed();};
    row.append(b);panel.append(row);
  }
}
