import type { Localized } from '../data/types';

export type Habitat = 'town' | 'park' | 'bank' | 'water' | 'walls';
interface Species {
  name: Localized;
  habitat: Habitat;
  note: Localized;
  pet: boolean;
  size: number;
}
const species = (it:string,en:string,habitat:Habitat,pet:boolean,size:number,tip:string,tipEn:string):Species =>
  ({name:{it,en},habitat,pet,size,note:{it:tip,en:tipEn}});
export const fauna = {
  labrador:species('Labrador','Labrador','town',true,1.05,'Socievole, si avvicina volentieri.','Sociable and eager to approach.'),
  beagle:species('Beagle','Beagle','park',true,.78,'Curioso, segue piccoli percorsi annusando.','Curious and fond of sniffing trails.'),
  pastore:species('Pastore tedesco','German shepherd','town',true,1.16,'Vigile, osserva prima di avvicinarsi.','Watchful and cautious at first.'),
  tigrato:species('Gatto tigrato','Tabby cat','walls',true,.65,'Curioso, si ferma vicino alle persone.','Curious and fond of company.'),
  nero:species('Gatto nero','Black cat','town',true,.61,'Schivo, si allontana quando ti avvicini.','Shy and quick to retreat.'),
  calico:species('Gatto tricolore','Calico cat','park',true,.63,'Tranquillo, ama sostare al sole.','Calm and fond of sunny spots.'),
  piccione:species('Piccione','Pigeon','town',false,.44,'Cammina nelle piazze e prende il volo se disturbato.','Walks in squares and takes flight when disturbed.'),
  passero:species('Passero','Sparrow','town',false,.23,'Saltella vicino a siepi e briciole.','Hops around hedges and crumbs.'),
  rondine:species('Rondine','Swallow','bank',false,.32,'Vola basso sopra il torrente nelle stagioni miti.','Swoops over the stream in mild seasons.'),
  merlo:species('Merlo','Blackbird','park',false,.32,'Cerca cibo tra i prati e le siepi.','Forages in grass and hedges.'),
  anatra:species('Anatra germana','Mallard','water',false,.58,'Nuota in piccoli gruppi lungo lo Stirone.','Swims in small groups along the Stirone.'),
  airone:species('Airone cenerino','Grey heron','bank',false,1.1,'Resta immobile sulla riva prima di spostarsi.','Waits quietly along the bank before moving.'),
  scoiattolo:species('Scoiattolo','Squirrel','park',false,.42,'Si muove a scatti e teme gli avvicinamenti.','Moves in bursts and avoids close approaches.'),
  riccio:species('Riccio','Hedgehog','park',false,.34,'Esce soprattutto al crepuscolo.','Mostly active at dusk and at night.'),
  farfalla:species('Farfalla','Butterfly','park',false,.23,'Frequenta i prati nelle ore luminose.','Visits meadows during daylight.'),
  lucciola:species('Lucciola','Firefly','bank',false,.12,'Brilla nelle sere miti vicino all’acqua.','Glows on mild evenings near water.'),
  lucertola:species('Lucertola muraiola','Wall lizard','walls',false,.31,'Si scalda sui muri nelle ore soleggiate.','Basks on walls in sunny weather.')
} satisfies Record<string,Species>;
export type SpeciesId = keyof typeof fauna;
export const speciesIds = Object.keys(fauna) as SpeciesId[];
export const isSpecies = (v:unknown):v is SpeciesId => typeof v==='string' && Object.hasOwn(fauna,v);
export interface WildlifeRecord { first:number; last:number; photos:number; observed:boolean }
export interface EcologyState { records:Partial<Record<SpeciesId,WildlifeRecord>>; adopted:string[] }
export const adoptable = (id:SpeciesId) => fauna[id].pet;
// Each adoptable species has one named individual.
export function readEcology(raw?:Partial<EcologyState>):EcologyState {
  const records:EcologyState['records']={};
  const valid=(n:unknown)=>typeof n==='number' && Number.isFinite(n) && n>=0 ? Math.floor(n) : 0;
  for(const id of speciesIds) {
    const r=raw?.records?.[id];
    if(r && typeof r==='object')records[id]={first:valid(r.first),last:valid(r.last),photos:valid(r.photos),observed:r.observed===true};
  }
  return {records,adopted:Array.isArray(raw?.adopted)?[...new Set(raw.adopted.filter((id):id is SpeciesId=>isSpecies(id)&&adoptable(id)))].slice(0,2):[]};
}
export function observe(s:EcologyState,id:SpeciesId,minute:number,photo=false) {
  const old=s.records[id];
  s.records[id]={first:old?.first??minute,last:minute,photos:(old?.photos??0)+Number(photo),observed:true};
}
export function toggleAdoption(s:EcologyState,id:SpeciesId):boolean {
  if(!adoptable(id))return false;
  if(s.adopted.includes(id)){s.adopted=s.adopted.filter(a=>a!==id);return true;}
  if(s.adopted.length>=2)return false;
  s.adopted.push(id);return true;
}
