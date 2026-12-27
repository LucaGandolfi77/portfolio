/** Every spoken line: [who, Italian, English]. A choice: { choice: id, of: [[value, it, en, [reply lines]]] }. A line can depend on the run: a fourth field, run => boolean. */
export const WHO = { rasputin: ['Rasputin', 'Rasputin'], dunja: ['Dunja', 'Dunja'], comitato: ['Il Comitato', 'The Committee'], contessa: ['Contessa Tremolova', 'Countess Tremolova'], ammiraglio: ['Ammiraglio Stoppa', 'Admiral Stoppa'], generale: ['Generale Golubev', 'General Golubev'], ministro: ['Ministro Kolokolov', 'Minister Kolokolov'], maesta: ['Sua Maestà Perpetua', 'His Perpetual Majesty'], fuochista: ['Fuochista', 'Stoker'] };
export const STORY = {
  intro: [
    ['comitato', 'Seduta numero quarantuno. Il tè avvelenato non ha dato esito. L’imputato ha chiesto il bis.', 'Session forty-one. The poisoned tea was inconclusive. The subject asked for a second cup.'],
    ['comitato', 'Si propone di passare alle guardie a molla, più affidabili dei parenti. Approvato.', 'Motion to proceed to clockwork guards, being more reliable than relatives. Carried.'],
    ['dunja', 'Grigori, a palazzo ti aspettano. Tutti armati. Direi che è un invito.', 'Grigori, they are expecting you at the palace. All armed. I would call that an invitation.'],
    ['rasputin', 'Ho visto questa sera in sogno. C’era della musica.', 'I saw this evening in a dream. There was music.'],
    ['dunja', 'Hai visto anche chi mi paga la caldaia che porti sulla schiena?', 'Did you also see who is paying me for that boiler on your back?'],
    ['rasputin', 'I sogni sono vaghi sui dettagli.', 'Dreams are vague on details.'],
  ],
  'palazzo.boss': [
    ['contessa', 'Padre Grigori. In ritardo, spettinato, vivo. Tre scortesie in una sera.', 'Father Grigori. Late, unkempt, alive. Three discourtesies in one evening.'],
    ['rasputin', 'Contessa. Mi avevano detto che non ballate più.', 'Countess. They told me you no longer dance.'],
    ['contessa', 'Mi hanno ricaricata. In tre quarti, si vive ancora benissimo.', 'They wound me up again. In three-quarter time one lives perfectly well.'],
  ],
  'palazzo.end': [
    ['contessa', 'Che stanchezza. Quarant’anni a girare nello stesso senso.', 'How tired I am. Forty years turning the same way.'],
    ['contessa', 'Prendete la mia chiave. Senza, non mi sveglierà più nessuno. Oppure… un ultimo mezzo giro.', 'Take my key. Without it nobody will ever wake me. Or… one last half turn.'],
    { choice: 'chiave', of: [
      ['tieni', 'Tenere la chiave', 'Keep the key', [['rasputin', 'Dormite. Nessuno vi farà più ballare a comando.', 'Sleep. Nobody will make you dance on command again.'], ['contessa', 'Che gesto elegante. Cercate lo zar, padre. E ascoltate se respira.', 'What an elegant gesture. Look for the tsar, father. And listen for his breathing.']]],
      ['carica', 'Ricaricarla, libera', 'Wind her up, free', [['rasputin', 'Mezzo giro. Verso sinistra, per una volta.', 'Half a turn. To the left, for once.'], ['contessa', 'A sinistra! Nessuno me l’aveva mai chiesto. Vi sarò debitrice, e io pago i debiti a tempo.', 'To the left! No one ever asked me. I shall be in your debt, and I pay my debts on the beat.']]],
    ] },
    ['dunja', 'Bella serata. Nella sua cassa armonica c’era una mappa dei canali. E un conto della sarta.', 'Lovely evening. There was a map of the canals in her sound box. And a dressmaker’s bill.'],
  ],
};
/** what the committee writes each time it nearly succeeds */
export const MINUTES = [
  ['L’imputato risulta deceduto. Il medico chiede di non essere più chiamato finché non si è sicuri.', 'The subject appears deceased. The doctor asks not to be called again until we are sure.'],
  ['Deceduto alle 21:14. Visto a cena alle 21:40. Si corregge il verbale.', 'Deceased at 9:14 pm. Seen at dinner at 9:40. Minutes amended.'],
  ['Il Comitato brinda. Il Comitato smette di brindare.', 'The committee raises a toast. The committee puts its glasses down.'],
  ['Si allega fattura per numero 12 guardie a molla. Si allega sconforto.', 'Invoice attached for 12 clockwork guards. Dismay attached.'],
  ['Un membro propone di chiedergli gentilmente di morire. Messo ai voti. Respinto per un voto.', 'One member suggests asking him politely to die. Put to the vote. Lost by one.'],
  ['Il corpo è uscito dalla stanza da solo. Si raccomanda di chiudere a chiave.', 'The body left the room on its own. It is recommended to lock the door.'],
  ['La sezione statistica informa che siamo i peggiori assassini d’Europa. Applausi di circostanza.', 'The statistics office informs us we are the worst assassins in Europe. Polite applause.'],
];
