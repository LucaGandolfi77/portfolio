import { campaignPlace, nearPlace, advance, episodes, type CampaignProgress, type StepKind } from './campaign';
import type { Epoch } from '../game/epochs';

export type CampaignContext = {
  position:{x:number;z:number};
  epoch:Epoch;
  travel:'walk'|'car'|'bike'|'fly';
  driven:number;
};

// The mirror changes the actual world epoch before an echo can be confirmed.
// The caller supplies evidence only after the relevant interaction succeeds.
export function campaignRequirements(p:CampaignProgress,ctx:CampaignContext) {
  const ep=episodes.find(e=>e.id===p.active), step=ep?.steps[p.step];
  if(!ep || !step)return null;
  const epoch:Epoch=step.kind==='echo' ? (p.step===0?'eighties':'present') :
    ep.id==='06' && (p.step===1 || p.step===2) ? 'eighties' : 'present';
  const place=campaignPlace(step.place);
  const near=nearPlace(step.place,ctx.position);
  const epochOk=ctx.epoch===epoch;
  const travelOk=step.kind==='photo' ? ctx.travel==='walk' :
    step.kind==='drive' ? ctx.travel==='walk' || ((ctx.travel==='car'||ctx.travel==='bike') && ctx.driven>=8) :
    ctx.travel!=='fly';
  return {ep,step,place,epoch,near,epochOk,travelOk,ready:near && epochOk && travelOk};
}

export function completeCampaignAction(p:CampaignProgress,ctx:CampaignContext,evidence:StepKind,choice?:string) {
  const req=campaignRequirements(p,ctx);
  if(!req || !req.ready || req.step.kind!==evidence)return null;
  return advance(p,choice);
}
