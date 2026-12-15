import { encounters, type EncounterId } from './encounters';
import { campaignPlace, type CampaignProgress } from './campaign';
export function encounterAvailable(id:EncounterId,hour:number,rain=false) {
  if(id==='sentiero')return hour>=18 || hour<7;
  if(id==='banco' || id==='skate')return !rain && hour>=7 && hour<21;
  if(id==='anatre' || id==='atlante')return hour>=6 && hour<20;
  return true;
}
export function selectEncounter(p:CampaignProgress,position:{x:number;z:number},elapsed:number,fairOpen:boolean,
  environment:{hour:number;rain:boolean}={hour:17,rain:false}) {
  if(p.encounters.length && elapsed-p.lastEncounter<90)return null;
  const recent=p.encounterHistory.slice(-3);
  const candidates=encounters.filter(e=>{
    if(e.place==='fair' && !fairOpen)return false;
    if(!encounterAvailable(e.id,environment.hour,environment.rain))return false;
    const place=campaignPlace(e.place), d=Math.hypot(place.x-position.x,place.z-position.z);
    return d<=80 && !recent.includes(e.id);
  });
  const fresh=candidates.filter(e=>!p.encounters.includes(e.id));
  const pool=fresh.length?fresh:candidates;
  if(!pool.length)return null;
  const seed=(Math.imul(p.encounterSeed,1664525)+1013904223)>>>0;
  return {id:pool[seed%pool.length].id,seed};
}
export function finishEncounter(p:CampaignProgress,id:EncounterId,choice:string,elapsed:number,seed:number){
  const e=encounters.find(x=>x.id===id);
  if(!e || !e.choices.some(c=>c===choice))return false;
  if(!p.encounters.includes(id))p.encounters.push(id);
  p.encounterChoices[id]=choice;p.lastEncounter=elapsed;p.encounterSeed=seed;
  p.encounterHistory=[...p.encounterHistory,id].slice(-3);
  return true;
}
