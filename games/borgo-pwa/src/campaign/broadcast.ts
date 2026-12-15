import type { CampaignProgress } from './campaign';
export const programmes = {
  borgo:{name:'Traffico e tortelli', lines:[
    'Radio Borgo: traffico scorrevole, tortelli in cottura.',
    'Un furgoncino cerca parcheggio. Il parcheggio cerca un furgoncino.',
    'Dalla piazza arriva una richiesta di musica. Il maestro chiede anche un caffè.',
    'A chi ha lasciato una bici sotto i portici, suona il campanello.',
    'Filippo Scarlius ricorda che lo Scarlet ha una vista eccellente sulle pozzanghere.',
    'Le botteghe vi aspettano. Portate una storia, se ne avete una.',
    'Qui Radio Borgo. La prossima svolta è tutta da scoprire.',
    'Il bollettino del giorno termina con un saluto a chi sta tornando a casa.'
  ]},
  jazz:{name:'Lato B', lines:[
    'Lato B: una melodia di quattro note, con un giro di basso immaginario.',
    'Un ascoltatore ricorda il teatro del 1986.',
    'La prossima dedica va a chi colleziona cassette.',
    'Un pianoforte attraversa il paese su un motocarro.',
    'Ada ci invita a lasciare spazio al silenzio.',
    'Una bici in tandem è un ottimo strumento a percussione.',
    'La sigla torna in tonalità di caffè.',
    'Lato B vi saluta. Girate pure il nastro.'
  ]},
  night:{name:'Linea aperta', lines:[
    'Linea aperta: quale voce vorreste sentire in piazza?',
    'Un ascoltatore propone un concerto al prossimo mercato.',
    'Filippo è in linea dalla sua foglia preferita.',
    'Una chiamata dalla stazione: qualcuno ha riconosciuto la sigla.',
    'Beppe prende appunti. Dice che stavolta li leggerà prima di pubblicare.',
    'Viola ricorda che anche le radio hanno una bolletta.',
    'Sara saluta chi ci ascolta in viaggio.',
    'La linea resta aperta fino all’ultima nota.'
  ]}
} as const;
export type Programme=keyof typeof programmes;
export function news(p:CampaignProgress):string[] {
  const lines=['Radio Borgo prepara l’ultima ora di trasmissione locale.'];
  if(p.done.includes('01')) lines.push('Una cassetta del 1986 è arrivata al Teatro Magnani.');
  if(p.done.includes('01')) lines.push(p.choices['01-2']==='Un saluto alla piazza' ?
    'Il saluto dal Magnani ha raggiunto la piazza.' : 'La sigla del Magnani è diventata il motivo del giorno.');
  if(p.scarletDetour)lines.push('Il mercato ha salutato la troupe durante il viaggio al Magnani.');
  if(p.done.includes('04') && p.chorusRun.status==='finished')lines.push(p.chorusRun.result==='winner' ?
    'Il coro di Beppe ha vinto il giro in tandem.' : 'Il vincitore del giro racconta la sua pedalata alla radio.');
  if(p.done.includes('03')) lines.push(p.choices['03-2']==='Due voci insieme' ?
    'Le due interviste andranno in onda insieme, con il consenso degli ospiti.' :
    'Le interviste saranno presentate una voce alla volta.');
  if(p.done.includes('07')) lines.push(p.choices['07-1']==='Parla con Ada' ?
    'Ada ha raccontato per prima la sua versione della prova.' : 'Viola ha condiviso il suo ricordo della prova.');
  if(p.done.includes('05')) lines.push('Una fotografia riapre il ricordo del teatro.');
  if(p.done.includes('08')) lines.push('Dopo il temporale il coro ha riacceso la radio.');
  if(p.done.includes('10')) lines.push('Il mixer della festa è pronto in Via Emanuelli.');
  if(p.ending) lines.push('Epilogo in onda · '+p.ending);
  return lines;
}

export const spots=[
 'Caffè Scarlet: una tazzina, due chiacchiere e un saluto da Filippo.',
 'Forno Giacomazzi: il pane croccante incontra il tuo aperitivo.',
 'Edicola Nina: il giornale di oggi, piegato come piace a te.',
 'Biciclette del Borgo: anche il campanello merita una bella giornata.',
 'Fiori di Marta: un mazzo per ogni balcone.',
 'Cinema del Borgo: questa sera il finale lo scegli tu.',
 'Garage del Centro: qui trovi il colore della tua prossima gita.',
 'Luna Park di San Donnino: la ruota gira, la festa continua.'
];
export function radioLine(programme:Programme,index:number) {
  const turn=index%16;
  return turn%2===0 ? programmes[programme].lines[turn/2] : spots[(turn-1)/2];
}


export function campaignRadioLine(p:CampaignProgress,programme:Programme,index:number) {
  const end:Record<string,string>={
    'Piazza aperta':'Radio Borgo: il microfono di oggi passa al mercato. Le dediche arrivano da tutti i quartieri.',
    'Il contratto':'Radio Borgo: lo studio itinerante di Viola riparte dalla stazione con una nuova programmazione.',
    'Lato B':'Radio Borgo: l’archivio indipendente dello Scarlet presenta un nuovo nastro della troupe.'
  };
  if(p.ending && index%8===0 && end[p.ending])return end[p.ending];
  if(p.done.includes('09') && index%8===2)return p.choices['09-2']==='Improvvisa una battuta' ?
    'Viola ricorda la battuta improvvisata durante la prova di studio.' :
    'La prova di studio è andata in onda seguendo la scaletta di Viola.';
  return radioLine(programme,index);
}
