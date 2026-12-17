import type { Localized } from '../data/types';

export const epochOrder = ['bronze','iron','roman','donnino','medieval','ottocento','ww2','fifties','seventies','eighties','nineties','present','future'] as const;
export type Epoch = typeof epochOrder[number];
export type AlternateEpoch = Exclude<Epoch, 'present' | 'eighties'>;
export const epochNames: Record<Epoch, Localized> = {
  bronze: {it:'Età del Bronzo · Terramara',en:'Bronze Age · Terramara'},
  iron: {it:'Età del Ferro · Culture celtiche',en:'Iron Age · Celtic cultures'},
  roman: {it:'Fidentia romana',en:'Roman Fidentia'},
  donnino: {it:'San Donnino · Alto Medioevo',en:'Saint Donnino · Early Middle Ages'},
  medieval: {it:'Borgo medievale',en:'Medieval Borgo'},
  ottocento: {it:'Fine Ottocento',en:'Late 1800s'},
  ww2: {it:'Seconda guerra mondiale · 1944',en:'Second World War · 1944'},
  fifties: {it:'Anni Cinquanta',en:'The 1950s'},
  seventies: {it:'Anni Settanta',en:'The 1970s'},
  eighties: {it:'Anni Ottanta',en:'The 1980s'},
  nineties: {it:'Anni Novanta',en:'The 1990s'},
  present: {it:'Oggi',en:'Today'},
  future: {it:'Fidenza del futuro',en:'Future Fidenza'}
};
export function isAlternateEpoch(value: Epoch): value is AlternateEpoch { return value !== 'present' && value !== 'eighties'; }
export const timeGates = [
  { id: 'duomo', x: -313, z: 18, name: { it: 'Piazza Duomo', en: 'Cathedral Square' } },
  { id: 'teatro', x: -57, z: 101, name: { it: 'Teatro Magnani', en: 'Magnani Theatre' } },
  { id: 'garibaldi', x: -9, z: 22, name: { it: 'Piazza Garibaldi', en: 'Garibaldi Square' } }
] as const;
export const gateRadius = 3;
export const mirrorRadius = 25;
export function nearestGate(p: {x:number; z:number}) {
  return timeGates.reduce((best, gate) =>
    Math.hypot(gate.x-p.x,gate.z-p.z) < Math.hypot(best.x-p.x,best.z-p.z) ? gate : best);
}
export function gateDistance(p: {x:number; z:number}) {
  const g=nearestGate(p); return Math.hypot(g.x-p.x,g.z-p.z);
}
export function inHistoricCentre(p: {x:number; z:number}) {
  return p.x >= -385 && p.x <= 75 && p.z >= -110 && p.z <= 155;
}
export function readEpoch(raw: unknown): Epoch {
  return epochOrder.find(e=>e===raw) ?? 'present';
}
export interface EpochReturn { x:number; z:number; rot:number; yaw:number; pitch:number }
export function readEpochReturn(raw:unknown):EpochReturn|null {
  if(!raw || typeof raw!=='object')return null;
  const r=raw as EpochReturn;
  if(![r.x,r.z,r.rot,r.yaw,r.pitch].every(Number.isFinite) || !inHistoricCentre(r))return null;
  return {x:r.x,z:r.z,rot:r.rot,yaw:r.yaw,pitch:r.pitch};
}
