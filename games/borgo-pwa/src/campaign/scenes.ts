import type { Shot } from './CinematicDirector';
const shot=(title:string,subtitle:string,duration:number,frame:Shot['frame']):Shot=>({title,subtitle,duration,frame});
export const prologue:Shot[]=[
  shot('C01 · Tazzina','[Radio disturbata] Tre note e un gracidio.',3,'detail'),
  shot('C01 · Scarlet','Sara: «È la prima volta che prende così bene.»',4,'side'),
  shot('C01 · La cassetta','Sul nastro è scritto «Non mandare in onda». Sara indica il motocarro.',4,'detail'),
  shot('C01 · Partenza','Sara: «Bravo. Hai capito il paese.»',3,'wide')
];
export const sceneCuts:Record<string,Shot[]>={
  '01':[shot('C02 · Il nastro','Sara abbassa il volume. Sul nastro si legge 1986.',4,'detail'),
    shot('C02 · Magnani','Il microfono resta acceso. Dalla piazza arriva una risposta.',4,'wide')],
  '05':[shot('C03 · La fotografia','Lidia accosta il programma alla facciata del teatro.',4,'side'),
    shot('C03 · La firma','Sul retro della fotografia compare il nome Viola.',4,'detail')],
  '06':[{...shot('C04 · 1986','Una voce chiede di fermare il nastro.',12,'wide'),era:'eighties'},
    shot('C04 · La prova','Il clic del registratore riporta il teatro al presente.',12,'detail')],
  '07':[shot('C05 · Per favore','Viola: «Tutti dicono che quella sera ho spento la radio.»',5,'side'),
    shot('C05 · Ada','Ada: «L’ho chiesto io.»',5,'detail'),
    shot('C05 · Una cassetta vuota','«Se vuoi sapere come finiva la canzone, portami un caffè.»',5,'side')],
  '09':[shot('C06 · Offerta','Viola appoggia il contratto sul tavolo.',4,'detail'),
    shot('C06 · Tutto Liscio','«Una radio costa. Anche quando tace.»',5,'side')],
  '10':[shot('C07 · La ruota','Il tecnico controlla il mixer. Le luci della ruota si accendono.',4,'wide'),
    shot('C07 · Filippo','«Il gracidio è in perfetto tempo.»',4,'side')]
};
export function finaleCuts(ending:string):Shot[]{
  const text:Record<string,string>={
    'Piazza aperta':'Il microfono passa ai quartieri. La piazza risponde con un coro.',
    'Il contratto':'Viola saluta la troupe. La nuova programmazione lascia spazio alle voci locali.',
    'Lato B':'La troupe prepara un nastro indipendente. L’ultima nota resta nell’archivio.'
  };
  return [shot('C08 · In onda','Il mixer tace. Il pubblico continua a cantare.',5,'wide'),
    shot('C08 · '+ending,text[ending] ?? '',6,'side'),
    shot('C08 · A casa','La radio della cucina riprende la sigla. Filippo: «Siamo ancora in diretta?»',5,'detail')];
}

/** Alternate cuts preserve the same checkpoint and camera restoration. */
export function branchCuts(id:string,choices:Record<string,string>,detour:boolean,chorus:'winner'|'interview'|null):Shot[]|undefined {
  if(id==='01' && detour)return [
    shot('C02 · Il mercato','Il saluto del mercato accompagna la cassetta fino al Magnani.',4,'side'),...sceneCuts['01']];
  if(id==='04')return [
    shot('Coro · Stazione',chorus==='winner'?'Beppe: «Abbiamo vinto il giro! Anche il campanello è in anticipo.»':
      'Beppe: «Il vincitore ci racconta la sua pedalata.»',6,'side'),
    shot('Coro · Registrazione','Il coro ripete la sigla per la radio.',4,'detail')];
  if(id==='07' && choices['07-1']==='Ascolta prima Viola')return [
    shot('C05 · Viola','Viola: «Quella sera ho spento il microfono per una promessa.»',6,'side'),
    shot('C05 · Ada','Ada: «Confermo. L’ho chiesto io.»',5,'side'),
    shot('C05 · Una cassetta vuota','«Il prossimo finale possiamo scriverlo insieme.»',4,'detail')];
  if(id==='09' && choices['09-2']==='Improvvisa una battuta')return [
    shot('C06 · La battuta','Viola ride: «Finalmente un errore che sembra una conversazione.»',5,'side'),
    ...sceneCuts['09']];
  return undefined;
}
