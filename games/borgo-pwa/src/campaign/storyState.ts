export type ChorusRun={
  status:'idle'|'running'|'finished';
  checkpoint:number;
  elapsed:number;
  result:'winner'|'interview'|null;
};

// The route uses the existing race landmarks. The threshold is a tunable
// target for the chorus, with a finish-line interview available either way.
export const chorusGates=[
  {x:-58,z:92,radius:12,name:'Teatro Magnani'},
  {x:162,z:-98,radius:13,name:'Stazione'}
] as const;
export const chorusStart={x:-13.4,z:18,radius:24};
export const chorusTargetSeconds=110;

export function readChorus(raw:unknown,allowed:boolean):ChorusRun {
  const d=raw && typeof raw==='object' ? raw as Partial<ChorusRun> : {};
  const empty:ChorusRun={status:'idle',checkpoint:0,elapsed:0,result:null};
  if(!allowed || !['running','finished'].includes(d.status ?? ''))return empty;
  const checkpoint=Number.isInteger(d.checkpoint)?Math.max(0,Math.min(chorusGates.length,d.checkpoint!)):0;
  const elapsed=typeof d.elapsed==='number' && Number.isFinite(d.elapsed)?Math.max(0,Math.min(86400,d.elapsed)):0;
  if(d.status==='finished' && checkpoint===chorusGates.length)
    return {status:'finished',checkpoint,elapsed,result:elapsed<=chorusTargetSeconds?'winner':'interview'};
  if(checkpoint===chorusGates.length)return empty;
  return {status:'running',checkpoint,elapsed,result:null};
}

export function startChorus(run:ChorusRun,position:{x:number;z:number},tandem:boolean) {
  if(run.status!=='idle' || !tandem || Math.hypot(position.x-chorusStart.x,position.z-chorusStart.z)>chorusStart.radius)return false;
  run.status='running';run.checkpoint=0;run.elapsed=0;run.result=null;return true;
}
export function tickChorus(run:ChorusRun,dt:number,position:{x:number;z:number},tandem:boolean) {
  if(run.status!=='running' || !tandem || !Number.isFinite(dt) || dt<=0)return null;
  run.elapsed=Math.min(86400,run.elapsed+Math.min(dt,.1));
  const gate=chorusGates[run.checkpoint];
  if(!gate || Math.hypot(position.x-gate.x,position.z-gate.z)>gate.radius)return null;
  run.checkpoint++;
  if(run.checkpoint===chorusGates.length) {
    run.status='finished';run.result=run.elapsed<=chorusTargetSeconds?'winner':'interview';return 'finish';
  }
  return 'checkpoint';
}
export function interviewChorus(run:ChorusRun) {
  if(run.status==='finished')return;
  run.status='finished';run.checkpoint=chorusGates.length;run.result='interview';
  // A walk-up interview has no race time.
  run.elapsed=chorusTargetSeconds+1;
}
