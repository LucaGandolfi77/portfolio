import { episodes, campaignPlace } from './campaign';
import { makeStreetRoute } from '../simulation/StreetMobility';
import { walkingPath } from './walkingAudit';
import { segmentDistance, type MobilityGraph, type MobilityMode } from '../simulation/MobilityGraph';

/** Validate the actual linear step lists and the episode prerequisite graph. */
export function auditCampaign() {
  const issues:string[]=[], visiting=new Set<string>(), visited=new Set<string>();
  const byId=new Map(episodes.map(e=>[e.id,e]));
  if(byId.size!==episodes.length)issues.push('ID episodio duplicato');
  const rewards=new Set<string>();
  function visit(id:string) {
    if(visiting.has(id)){issues.push('Ciclo · '+id);return;}
    if(visited.has(id))return;
    const ep=byId.get(id);
    if(!ep){issues.push('Prerequisito mancante · '+id);return;}
    visiting.add(id);ep.requires.forEach(visit);visiting.delete(id);visited.add(id);
  }
  for(const ep of episodes) {
    visit(ep.id);
    if(rewards.has(ep.reward))issues.push('Premio duplicato · '+ep.reward);
    rewards.add(ep.reward);
    if(!ep.steps.length)issues.push('Episodio vuoto · '+ep.id);
    for(const [i,s] of ep.steps.entries()) {
      try {const p=campaignPlace(s.place);if(!Number.isFinite(p.x+p.z))throw Error();}
      catch {issues.push('Luogo sconosciuto · '+ep.id+' / '+i);}
      if(s.kind==='choice' && (!s.choices?.length || new Set(s.choices).size!==s.choices.length))
        issues.push('Scelte non valide · '+ep.id+' / '+i);
    }
  }
  return issues;
}

/** The graph has collision clearance applied by StreetTraffic in the live world. */
export function pilotRoutes(graph:MobilityGraph,free?:(x:number,z:number,r:number)=>boolean) {
  const start=campaignPlace('scarlet'), end=campaignPlace('teatro'), market=campaignPlace('garibaldi');
  const cases:{id:string; mode:MobilityMode; points:{x:number;z:number}[]}[]=[
    {id:'diretto-auto',mode:'car',points:[start,end]},
    {id:'mercato-auto',mode:'car',points:[start,market,end]},
    {id:'diretto-piedi',mode:'foot',points:[start,end]},
    {id:'mercato-piedi',mode:'foot',points:[start,market,end]}
  ];
  return cases.map(c=>{
    if(c.mode==='foot' && free) {
      const parts=c.points.slice(1).map((p,i)=>walkingPath(c.points[i],p,free));
      const available=parts.every(p=>p.length>1);
      const length=available ? Math.round(parts.reduce((sum,p)=>sum+p.slice(1).reduce((n,q,i)=>n+Math.hypot(q.x-p[i].x,q.z-p[i].z),0),0)) : null;
      const last=parts.at(-1)?.at(-1);
      return {id:c.id,mode:c.mode,available:available && !!last && Math.hypot(last.x-end.x,last.z-end.z)<=end.radius,length,collisionChecked:available};
    }
    const route=makeStreetRoute(graph,c.points,c.mode,[],65);
    const last=route?.points.at(-1);
    const access=!!route && (!free || walkingPath(c.points[0],route.points[0],free).length>1);
    const via=!!route && c.points.slice(1,-1).every(p=>route.points.slice(1).some((q,i)=>
      segmentDistance(p,route.points[i],q).distance<=campaignPlace('garibaldi').radius));
    return {id:c.id,mode:c.mode,available:!!last && access && via && Math.hypot(last.x-end.x,last.z-end.z)<=end.radius,
      length:route?Math.round(route.length):null,collisionChecked:!!route && graph.routeClear(route.points,c.mode)};
  });
}
