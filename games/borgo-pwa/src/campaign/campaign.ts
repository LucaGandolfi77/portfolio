import { readChorus, type ChorusRun } from './storyState';
import type { Clamor } from './clamor';
import { encounters } from './encounters';
import { ZONES } from '../data/town';
import { shops } from '../data/shops';
import { fairRoadPose, fairLocal } from '../data/fairground';

export type StepKind = 'meet' | 'drive' | 'photo' | 'echo' | 'choice' | 'rhythm' | 'record';
export interface Step { kind: StepKind; place: string; text: string; choices?: string[] }
export interface Episode { id: string; title: string; requires: string[]; steps: Step[]; scene: string; reward: string }
const s = (kind: StepKind, place: string, text: string, choices?: string[]): Step => ({kind,place,text,choices});
export const episodes: Episode[] = [
  {id:'01',title:'Il solito',requires:[],steps:[
    s('meet','scarlet','Ritira da Sara la cassetta «Non mandare in onda». Filippo sorveglia il banco.'),
    s('drive','teatro','Porta la cassetta al Magnani. Puoi anche proseguire a piedi con il carico.'),
    s('choice','teatro','Il microfono è aperto. Che cosa mandi in onda?',['Un saluto alla piazza','Solo le quattro note'])
  ],scene:'Sara abbassa la radio. Sul nastro si legge 1986. «Bravo. Hai capito il paese.»',reward:'Radio portatile'},
  {id:'02',title:'Piano, piano',requires:['01'],steps:[
    s('meet','garibaldi','Ritira il pianoforte su ruote. Ogni dosso aggiunge una nota.'),
    s('drive','teatro','Consegna il piano al teatro con un veicolo o a piedi.'),
    s('rhythm','teatro','Suona le quattro note del Biglietto di domani.')
  ],scene:'Il pianoforte conclude da solo. Beppe annota: «Trasporto musicale, senza sovrapprezzo.»',reward:'Registrazione del piano'},
  {id:'03',title:'Scusi, è in onda',requires:['02'],steps:[
    s('record','stazione','Intervista un pendolare sulla vecchia sigla. Registra la sua voce.'),
    s('record','garibaldi','Raccogli una seconda voce al mercato.'),
    s('choice','garibaldi','Chiedi il permesso prima di pubblicare. Quale taglio proponi?',['Due voci insieme','Una voce alla volta'])
  ],scene:'Due accenti diversi raccontano la stessa serata. Beppe promette di citare entrambi.',reward:'Due voci'},
  {id:'04',title:'Il giro più lento',requires:['02'],steps:[
    s('meet','garibaldi','Beppe organizza una pedalata con il coro dei ciclisti.'),
    s('drive','stazione','Raggiungi la stazione con il coro. Bici consigliata, percorso libero.'),
    s('rhythm','stazione','Ripeti il ritmo del coro per registrarlo.')
  ],scene:'Il vincitore rallenta per salutare Beppe. Il coro continua anche da fermo.',reward:'Coro dei ciclisti'},
  {id:'05',title:'Una foto di troppo',requires:['02'],steps:[
    s('meet','garibaldi','Lidia ti mostra il programma del teatro del 1986.'),
    s('photo','teatro','Inquadra il Teatro Magnani e scatta una foto.'),
    s('meet','teatro','Confronta la foto con il programma. Sul retro compare il nome Viola.')
  ],scene:'La fotografia combacia con il programma. Una firma apre una nuova pista.',reward:'Pass del teatro'},
  {id:'06',title:'Riavvolgi',requires:['03','04','05'],steps:[
    s('echo','teatro','Usa uno specchio temporale e raggiungi il teatro negli anni Ottanta.'),
    s('meet','teatro','Ascolta la prova del 1986 davanti al Magnani.'),
    s('meet','garibaldi','Segui la melodia fino a Piazza Garibaldi.'),
    s('echo','teatro','Torna al presente attraverso uno specchio temporale.')
  ],scene:'Il clic del registratore riporta il teatro al presente. La voce era quella di Ada.',reward:'Memoria del 1986'},
  {id:'07',title:'La prova generale',requires:['06'],steps:[
    s('rhythm','teatro','Dirigi le quattro note della prova generale.'),
    s('choice','teatro','Ada interrompe la prova. Da chi vuoi ascoltare la storia?',['Parla con Ada','Ascolta prima Viola'])
  ],scene:'Ada porge una cassetta vuota. «Il finale possiamo ancora scriverlo.»',reward:'Cassetta vuota'},
  {id:'08',title:'Il paese muto',requires:['07'],steps:[
    s('record','scarlet','Il temporale interrompe la diretta. Raccogli la voce dello Scarlet.'),
    s('record','garibaldi','Porta la registrazione sotto i portici e raccogli il coro.'),
    s('rhythm','garibaldi','Ricomponi il segnale con le quattro note.')
  ],scene:'La piazza torna a sentirsi. La radio itinerante ringrazia chi ha prestato una voce.',reward:'Radio itinerante'},
  {id:'09',title:'Tutto Liscio',requires:['07'],steps:[
    s('meet','stazione','Viola ti consegna l’offerta per l’ultima ora di trasmissione.'),
    s('rhythm','stazione','Esegui la sigla di prova dello studio.'),
    s('choice','stazione','La prova ha un errore. Come lo presenti?',['Improvvisa una battuta','Segui la scaletta'])
  ],scene:'Viola appoggia il contratto sul tavolo. «Una radio costa. Anche quando tace.»',reward:'Offerta di Viola'},
  {id:'10',title:'Un gettone soltanto',requires:['08','09'],steps:[
    s('meet','fair','Trova il tecnico tra la sala giochi e la ruota di Via Emanuelli.'),
    s('rhythm','fair','Prova il mixer con la sequenza di quattro tasti.'),
    s('choice','fair','Il tecnico ha trovato il mixer. Quale suono conservi?',['Il campanello della ruota','Il gracidio di Filippo'])
  ],scene:'Le luci della ruota si accendono. Filippo giura di avere il ritmo nel sangue.',reward:'Mixer del luna park'},
  {id:'11',title:'Tutti a bordo',requires:['10'],steps:[
    s('choice','garibaldi','Scegli il trasporto per la troupe.',['Bus di gruppo','Staffetta di motorini']),
    s('drive','fair','Accompagna la troupe in Via Emanuelli. È possibile arrivare a piedi.'),
    s('choice','fair','Scegli chi apre lo spettacolo.',['Sara e Beppe','Ada e Filippo'])
  ],scene:'La troupe arriva in ordine sparso. Un passeggero chiede se il concerto ferma anche a metà.',reward:'Pass della troupe'},
  {id:'12',title:'Fuori onda',requires:['11'],steps:[
    s('rhythm','fair','Coordina il palco e la ruota con il pubblico.'),
    s('choice','fair','A chi affidi l’ultima ora di Radio Borgo?',['Piazza aperta','Il contratto','Lato B'])
  ],scene:'La musica si ferma. Per un istante si sente tutta la piazza. Poi qualcuno ride, e la radio riparte.',reward:'Ricordo di Fuori Onda'}
];

export interface CampaignProgress {
  active: string | null;
  done: string[];
  step: number;
  choices: Record<string,string>;
  rewards: string[];
  ending: string | null;
  encounters: string[];
  encounterChoices: Record<string,string>;
  encounterHistory: string[];
  encounterSeed: number;
  lastEncounter: number;
  weekly: number[];
  clamor: Clamor;
  radioVoice: boolean;
  theatrePhoto: string | null;
  chorusRun: ChorusRun;
  scarletDetour: boolean;
}
export function readCampaign(raw?: unknown): CampaignProgress {
  const d = raw && typeof raw === 'object' ? raw as Partial<CampaignProgress> : {};
  const done: string[] = [];
  if(Array.isArray(d.done)) for(const ep of episodes) {
    if(d.done.includes(ep.id) && ep.requires.every(id=>done.includes(id))) done.push(ep.id);
  }
  const active = episodes.find(e=>e.id===d.active && !done.includes(e.id) && e.requires.every(id=>done.includes(id)));
  const choices: Record<string,string> = {};
  if(d.choices && typeof d.choices==='object') for(const ep of episodes) ep.steps.forEach((step,i)=>{
    const key=ep.id+'-'+i, value=d.choices?.[key];
    if(step.choices && typeof value==='string' && step.choices.includes(value)) choices[key]=value;
  });
  const encounterChoices:Record<string,string>={};
  if(d.encounterChoices && typeof d.encounterChoices==='object') for(const e of encounters) {
    const value=d.encounterChoices[e.id];
    if(e.choices.some(c=>c===value)) encounterChoices[e.id]=value;
  }
  return {active:active?.id ?? null,done,step:active && Number.isInteger(d.step) ? Math.max(0,Math.min(active.steps.length-1,d.step!)) : 0,
    choices,rewards:episodes.filter(e=>done.includes(e.id)).map(e=>e.reward),
    ending:done.includes('12') ? choices['12-1'] ?? null : null,
    encounters:Array.isArray(d.encounters) ? [...new Set(d.encounters.filter(x=>encounters.some(e=>e.id===x)))] : [],
    encounterChoices,
    radioVoice:d.radioVoice===true,
    chorusRun:readChorus(d.chorusRun,done.includes('04') || (active?.id==='04' && (d.step??0)>=1)),
    scarletDetour:(done.includes('01') || (active?.id==='01' && (d.step??0)>=1)) && d.scarletDetour===true,
    theatrePhoto:(done.includes('05') || (active?.id==='05' && (d.step??0)>=2)) &&
      typeof d.theatrePhoto==='string' && d.theatrePhoto.length<=100000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.theatrePhoto) ? d.theatrePhoto : null,
    encounterHistory:Array.isArray(d.encounterHistory) ? d.encounterHistory.filter(x=>encounters.some(e=>e.id===x)).slice(-3) : [],
    encounterSeed:typeof d.encounterSeed==='number' && Number.isSafeInteger(d.encounterSeed) ? d.encounterSeed>>>0 : 1986,
    clamor:{score:typeof d.clamor?.score==='number' && Number.isFinite(d.clamor.score) ?
      Math.max(0,Math.min(100,d.clamor.score)) : 0,reported:d.clamor?.reported===true},
    weekly:Array.isArray(d.weekly) ? [...new Set(d.weekly.filter(n=>Number.isSafeInteger(n) && n>=0))] : [],
    lastEncounter:typeof d.lastEncounter==='number' && Number.isFinite(d.lastEncounter) ? Math.max(0,d.lastEncounter) : 0};
}
export function available(p:CampaignProgress, e:Episode) {
  return !p.done.includes(e.id) && e.requires.every(id=>p.done.includes(id));
}
export function startEpisode(p:CampaignProgress,id:string):boolean {
  const e=episodes.find(x=>x.id===id);
  if(!e || p.active || !available(p,e)) return false;
  p.active=id;p.step=0;return true;
}
export function advance(p:CampaignProgress,choice?:string): 'step'|'complete'|null {
  const ep=episodes.find(e=>e.id===p.active), step=ep?.steps[p.step];
  if(!ep || !step || (step.kind==='choice' && !step.choices?.includes(choice ?? ''))) return null;
  if(step.kind==='choice' && choice) p.choices[ep.id+'-'+p.step]=choice;
  if(p.step+1<ep.steps.length){p.step++;return 'step';}
  if(!p.done.includes(ep.id)) {
    p.done.push(ep.id);
    // Canonical order keeps the archive and shelf stable after a reload,
    // including when parallel episodes were completed in a different order.
    p.done=episodes.filter(e=>p.done.includes(e.id)).map(e=>e.id);
    p.rewards=episodes.filter(e=>p.done.includes(e.id)).map(e=>e.reward);
  }
  if(ep.id==='12') p.ending=choice ?? null;
  p.active=null;p.step=0;return 'complete';
}
export function campaignPlace(id:string): {x:number;z:number;radius:number;name:string} {
  if(id==='scarlet') {
    const shop=shops.find(x=>x.id==='scarlet')!;
    return {x:shop.x,z:shop.z,radius:22,name:'Bar Scarlet'};
  }
  if(id==='fair') {
    const p=fairLocal(fairRoadPose(228),0,0);
    return {...p,radius:30,name:'Via Emanuelli · Sala giochi'};
  }
  const zone=ZONES.find(x=>x.id===id)!;
  return {x:zone.x,z:zone.z,radius:Math.min(zone.r,38),name:zone.name.it};
}
export function nearPlace(id:string,p:{x:number;z:number}) {
  const t=campaignPlace(id);return Math.hypot(t.x-p.x,t.z-p.z)<=t.radius;
}
export const melody = [0,2,4,2] as const;
