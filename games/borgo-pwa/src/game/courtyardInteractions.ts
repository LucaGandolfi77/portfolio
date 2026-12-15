import {courtyards,courtyardActivity,yardPoint,type YardClock} from '../simulation/Courtyards';

export type YardAction='ball'|'cat'|'neighbors'|'plants';
export type YardTarget={id:string;action:YardAction;distance:number;index:number};
export function nearestYard(p:{x:number;z:number},clock:YardClock):YardTarget|null {
  let best:YardTarget|null=null;
  for(const s of courtyards){
    if(Math.hypot(s.x-p.x,s.z-p.z)>9)continue;
    const a=courtyardActivity(s,clock);
    const points:[YardAction,number,number,boolean][]=[
      ['ball',0,3.54,a.playing],['cat',2.55,.8,a.cat],
      ['neighbors',-2.14,1.15,a.sitting],['plants',2.4,1.65,a.watering]
    ];
    for(const [action,x,z,enabled] of points){
      if(!enabled)continue;
      const at=yardPoint(s,x,z),distance=Math.hypot(at.x-p.x,at.z-p.z);
      if(distance<1.65 && (!best || distance<best.distance))
        best={id:s.id,action,distance,index:s.index};
    }
  }
  return best;
}
export function readYardVisits(raw:unknown):Record<string,number> {
  const result:Record<string,number>={};
  if(!raw || typeof raw!=='object')return result;
  for(const s of courtyards){
    const value=(raw as Record<string,unknown>)[s.id];
    if(typeof value==='number' && Number.isInteger(value) && value>0)result[s.id]=value;
  }
  return result;
}
export function recordYard(visits:Record<string,number>,target:YardTarget,day:number) {
  // One bit per activity, with a separate day for the ball game.
  const bit=1<<(['ball','cat','neighbors','plants'] as const).indexOf(target.action);
  const old=visits[target.id]??0;
  visits[target.id]=old|bit;
  return {first:!(old&bit),all:visits[target.id]===15,day};
}
export function yardLabel(action:YardAction,lang:'it'|'en') {
  const labels={ball:['Passa il pallone','Pass the ball'],cat:['Accarezza il gatto','Pet the cat'],
    neighbors:['Siediti con i vicini','Sit with the neighbors'],plants:['Aiuta con le piante','Help water the plants']};
  return labels[action][lang==='it'?0:1];
}
