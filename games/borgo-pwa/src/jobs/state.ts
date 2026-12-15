import { isJob, type JobId, jobCatalog, jobIds } from './catalog';
import type { Localized } from '../data/types';
import { L } from './catalog';

export const jobShop={
  outfit:{
    divisa: {name:L('Giacca da portici','Arcade jacket'),cost:18},
    tramonto: {name:L('Abito tramonto','Sunset outfit'),cost:22},
    torrente: {name:L('Completo dello Stirone','Stirone outfit'),cost:24}
  },
  paint:{
    salvia:{name:L('Strisce salvia','Sage stripes'),cost:12,color:0x79a47c},
    rubino:{name:L('Strisce rubino','Ruby stripes'),cost:14,color:0xbd3842},
    zaffiro:{name:L('Strisce zaffiro','Sapphire stripes'),cost:16,color:0x397ec2}
  },
  souvenir:{
    tazza:{name:L('Tazzina dello Scarlet','Scarlet espresso cup'),cost:8,description:L('Una tazzina smaltata con il bordo rosso.','A glazed cup with a red rim.')},
    tram:{name:L('Biglietto da collezione','Collector’s ticket'),cost:10,description:L('Un vecchio biglietto del borgo, numerato a mano.','An old town ticket, numbered by hand.')},
    foglia:{name:L('Foglia dello Stirone','Stirone leaf'),cost:12,description:L('Una foglia incorniciata con una targhetta di ottone.','A framed leaf with a brass plaque.')}
  }
} satisfies Record<string,Record<string,{name:Localized;cost:number;color?:number;description?:Localized}>>;
export type ShopKind=keyof typeof jobShop;
export type JobOutfit=keyof typeof jobShop.outfit;
export type PaintId=keyof typeof jobShop.paint;
export type SouvenirId=keyof typeof jobShop.souvenir;
export interface JobsState {
  selected:JobId|null; earned:number; spent:number; shifts:Partial<Record<JobId,number>>;
  outfit:JobOutfit[]; paint:PaintId[]; souvenir:SouvenirId[];
  finish:{car:PaintId|null;bike:PaintId|null};
}
const keys=<T extends string>(map:Record<T,unknown>,raw:unknown):T[]=>
  Array.isArray(raw)?(Object.keys(map) as T[]).filter(k=>raw.includes(k)):[];
const number=(n:unknown)=>typeof n==='number' && Number.isFinite(n)&&n>=0?Math.min(1e8,Math.floor(n)):0;
export function readJobs(raw?:Partial<JobsState>):JobsState{
  const paint=keys(jobShop.paint,raw?.paint),shifts:JobsState['shifts']={};
  for(const id of jobIds)if(raw?.shifts?.[id])shifts[id]=number(raw.shifts[id]);
  const finish=(id:unknown):PaintId|null=>typeof id==='string' && paint.includes(id as PaintId)?id as PaintId:null;
  return {selected:isJob(raw?.selected)?raw.selected:null,earned:number(raw?.earned),spent:number(raw?.spent),shifts,
    outfit:keys(jobShop.outfit,raw?.outfit),paint,souvenir:keys(jobShop.souvenir,raw?.souvenir),
    finish:{car:finish(raw?.finish?.car),bike:finish(raw?.finish?.bike)}};
}
export function completeShift(s:JobsState,id:JobId,errors:number){
  const pay=Math.max(4,jobCatalog[id].pay-Math.min(4,Math.max(0,Math.floor(errors))));
  s.earned=Math.min(1e8,s.earned+pay);s.shifts[id]=Math.min(1e8,(s.shifts[id]??0)+1);return pay;
}
