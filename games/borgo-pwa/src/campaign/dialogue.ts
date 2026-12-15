import type { Localized } from '../data/types';
const L=(it:string,en:string):Localized=>({it,en});
const lines:Record<string,Localized[]>={
 '01-0':[L('Sara · «Questa cassetta è arrivata con quasi quarant’anni di ritardo. Filippo dice che suona ancora.»',
   'Sara · “This tape arrived nearly forty years late. Filippo says it still plays.”')],
 '01-2':[L('Beppe · «Il microfono è aperto. Ti sentono perfino al mercato!»','Beppe · “The microphone is live. They can hear you at the market!”')],
 '02-0':[L('Beppe · «È un piano da passeggio. Ogni dosso ha il suo accompagnamento.»','Beppe · “It’s a walking piano. Every bump has its own accompaniment.”')],
 '03-0':[L('Pendolare · «La sigla la sentivo ogni mattina. Se mi registri, cita anche mia sorella.»','Commuter · “I heard the theme every morning. If you record me, mention my sister too.”')],
 '03-1':[L('Mercante · «Ricordo il ritornello. Posso raccontarti come lo cantavamo qui.»','Market trader · “I remember the chorus. I can tell you how we sang it here.”')],
 '04-0':[L('Beppe · «Il coro va piano. È un’ottima occasione per vincere con calma.»','Beppe · “The choir rides slowly. A fine chance to win at a leisurely pace.”')],
 '05-0':[L('Lidia · «Conservo il programma dal 1986. Guarda bene il nome sul retro.»','Lidia · “I’ve kept the programme since 1986. Look at the name on the back.”')],
 '05-2':[L('Lidia · «Eccola, la firma. Viola era già alla radio allora.»','Lidia · “There’s the signature. Viola was already at the radio then.”')],
 '06-1':[L('Ada · «Un momento, lasciate finire la frase. Poi ricominciamo.»','Ada · “One moment, let me finish the sentence. Then we start again.”')],
 '06-2':[L('Nino · «Quelle quattro note le riconoscerei anche dalle campane.»','Nino · “I’d recognise those four notes even on the bells.”')],
 '07-1':[L('Ada · «Il nastro era una prova privata. Per favore, lasciatelo qui.»','Ada · “The tape was a private rehearsal. Please leave it here.”')],
 '08-0':[L('Sara · «Il temporale ci ha tolto il segnale. La voce dello Scarlet è ancora qui.»','Sara · “The storm took out the signal. The Scarlet’s voice is still here.”')],
 '08-1':[L('Marta · «Sotto i portici il coro si sente benissimo. Prova ora.»','Marta · “The choir sounds wonderful under the arcades. Try now.”')],
 '09-0':[L('Viola · «Posso pagare le spese della radio. Ti lascio l’offerta da leggere con calma.»','Viola · “I can cover the radio’s bills. Take your time reading the offer.”')],
 '09-2':[L('Viola · «Abbiamo sbagliato una battuta. Il pubblico aspetta.»','Viola · “We missed a beat. The audience is waiting.”')],
 '10-0':[L('Tecnico · «Il mixer è qui in sala giochi. Ho scambiato il suo gettone con quello della ruota.»',
   'Technician · “The mixer is here in the arcade. I swapped its token with the wheel’s.”')],
 '11-0':[L('Marta · «La troupe è pronta. Scegli come raggiungere la festa e avviso tutti.»','Marta · “The crew is ready. Choose how to reach the fair and I’ll let everyone know.”')],
 '12-1':[L('Sara · «Il microfono è tuo. A chi lasciamo l’ultima ora?»','Sara · “The microphone is yours. Who gets the last hour?”')]
};
export function campaignDialogue(id:string,step:number):Localized[]{return lines[id+'-'+step] ?? [];}
