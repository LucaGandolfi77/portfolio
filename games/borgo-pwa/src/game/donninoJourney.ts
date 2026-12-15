import type { Localized } from '../data/types';

export type JourneyMemory = 'arte' | 'cammino';
export interface DonninoJourney { stage: number; memory: JourneyMemory | null }
const l=(it:string,en:string):Localized=>({it,en});

/** Artistic landmarks in the compact historical scene, in visiting order. */
export const journeyStops = [
  { id:'corte', x:-286,z:6, title:l('La corona di Massimiano','Maximian’s crown'),
    text:l('La tradizione presenta Donnino come servitore di Massimiano. Una versione lo lega alla corona imperiale. Il piccolo diorama immagina la corte romana.',
      'Tradition presents Donnino as a servant of Maximian. One version links him to the imperial crown. This miniature imagines the Roman court.'), hint:l('Cerca la corona presso la corte immaginata.','Look for the crown at the imagined court.') },
  { id:'partenza', x:-282,z:-7, title:l('La scelta e il viaggio','The choice and the journey'),
    text:l('Secondo il racconto, Donnino abbracciò il cristianesimo e lasciò il servizio imperiale. Il viaggio verso la Gallia appartiene alla tradizione; il bagaglio qui esposto è immaginario.',
      'The story says Donnino embraced Christianity and left imperial service. His journey toward Gaul belongs to tradition. The travel kit shown here is imagined.'), hint:l('Segui il bagaglio del viandante.','Follow the traveller’s belongings.') },
  { id:'stirone', x:-315,z:1, title:l('Le rive dello Stirone','The banks of the Stirone'),
    text:l('La tradizione colloca presso lo Stirone il martirio di Donnino. Le fonti tramandano versioni diverse dei dettagli. Il ponte in miniatura rappresenta il passaggio verso Fidentia.',
      'Tradition places Donnino’s martyrdom near the Stirone. Accounts differ in their details. The miniature bridge represents the crossing toward Fidentia.'), hint:l('Raggiungi il modellino del ponte sullo Stirone.','Reach the miniature bridge over the Stirone.') },
  { id:'memoria', x:-311,z:-14, title:l('Il luogo della memoria','The place of remembrance'),
    text:l('Il racconto del martirio diede origine a una memoria religiosa. Una chiesa e il culto del santo contribuirono alla crescita del borgo. Il segno di pietra è una rappresentazione simbolica.',
      'The martyrdom story inspired a religious memory. A church and the saint’s cult helped the settlement grow. The stone marker is a symbolic representation.'), hint:l('Trova il memoriale di pietra.','Find the stone memorial.') },
  { id:'rilievi', x:-295,z:-16, title:l('La storia scolpita','The story in stone'),
    text:l('La facciata romanica del Duomo racconta episodi della vita del santo nei suoi rilievi. Nel Medioevo la memoria di Donnino divenne parte dell’identità di Borgo San Donnino. Scegli cosa conservare nel diario.',
      'The cathedral’s Romanesque façade tells episodes of the saint’s life in relief. In the Middle Ages Donnino’s memory became part of the borough’s identity. Choose what to remember in your journal.'), hint:l('Cerca il rilievo scolpito.','Look for the carved relief.') }
] as const;

export function readDonninoJourney(raw:unknown):DonninoJourney {
  const d=raw && typeof raw==='object' ? raw as Partial<DonninoJourney> : {};
  const stage=Number.isInteger(d.stage) && d.stage! >= 0 && d.stage! <= journeyStops.length ? d.stage! : 0;
  const memory=d.memory==='arte'||d.memory==='cammino' ? d.memory : null;
  return {stage:stage===journeyStops.length && !memory ? stage-1 : stage,
    memory:stage===journeyStops.length ? memory : null};
}

export function advanceDonninoJourney(progress:DonninoJourney,id:string,memory?:string):boolean {
  if(journeyStops[progress.stage]?.id!==id) return false;
  if(progress.stage===journeyStops.length-1) {
    if(memory!=='arte' && memory!=='cammino') return false;
    progress.memory=memory;
  }
  progress.stage++;
  return true;
}
