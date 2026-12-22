/* The campaign ending depends on the last case, on how many planted items went into the red notebook
   and on how many files were shelved. */
export const EPILOGUES = {
  clean: {
    title: { it: 'Il Nucleo resta aperto', en: 'The Unit stays open' },
    paras: [
      { it: 'Il quaderno rosso finisce sul tavolo del pubblico ministero. Tre reperti falsi, una sola mano: Ermes Valtorta va a processo per frode processuale, e due fascicoli vengono riaperti.', en: 'The red notebook lands on the prosecutor\'s desk. Three fake items, one hand: Ermes Valtorta goes to trial for tampering with evidence, and two files are reopened.' },
      { it: 'Teo torna al suo bancone il lunedì dopo, con una torta di riso che nessuno gli ha chiesto. Brivio ne mangia due fette e dice solo: «Si lavora».', en: 'Teo is back at his bench the Monday after, with a rice cake nobody asked for. Brivio eats two slices and only says: "Back to work."' },
      { it: 'A marzo la nebbia torna sul Naviglio. Nel cortile di via Ciovasso c\'è una targhetta nuova accanto alla porta, con il tuo cognome.', en: 'In March the fog returns to the canal. In the courtyard on via Ciovasso there is a new nameplate by the door, with your surname on it.' }
    ]
  },
  partial: {
    title: { it: 'Una vittoria a metà', en: 'Half a victory' },
    paras: [
      { it: 'Valtorta viene condannato per il furto all\'archivio, ma i reperti falsi dei casi passati restano senza firma: nessuno può dimostrare chi li ha messi.', en: 'Valtorta is convicted for the archive break-in, but the fake evidence in the earlier cases stays unsigned: no one can prove who planted it.' },
      { it: 'Il Nucleo resta aperto con un ispettore della Procura seduto in fondo alla stanza, per sei mesi. Teo non scherza più con le ricette.', en: 'The Unit stays open with an inspector from the prosecutor\'s office sitting at the back of the room for six months. Teo has stopped joking about recipes.' },
      { it: 'Brivio ti lascia un biglietto sulla scrivania: «La prossima volta, guardi chi le consegna le prove. Non solo le prove».', en: 'Brivio leaves a note on your desk: "Next time, look at who hands you the evidence. Not just at the evidence."' }
    ]
  },
  closed: {
    title: { it: 'Il cortile vuoto', en: 'The empty courtyard' },
    paras: [
      { it: 'Il fascicolo dell\'archivio viene chiuso senza colpevoli. A gennaio la Procura affida le perizie a uno studio privato: lo Studio Valtorta.', en: 'The archive file is closed with no culprit. In January the prosecutor\'s office hands forensic work to a private firm: Studio Valtorta.' },
      { it: 'Il Nucleo Tracce smonta i banconi. Teo va a insegnare chimica in un istituto tecnico di Sesto; Colombo torna alla strada.', en: 'The Trace Unit takes down its benches. Teo goes off to teach chemistry at a technical school in Sesto; Colombo goes back to the street.' },
      { it: 'Brivio ti stringe la mano sotto il portone: «Non era una questione di talento, Ricci. Era una questione di tempo». Puoi riaprire i fascicoli e riprovare.', en: 'Brivio shakes your hand under the archway: "It wasn\'t a question of talent, Ricci. It was a question of time." You can reopen the files and try again.' }
    ]
  }
};

export function epilogueFor(save, cases) {
  const last = cases[cases.length - 1];
  const status = save.cases[last.id]?.status;
  const exposed = cases.filter((c) => c.planted && save.cases[c.id]?.exposed).length;
  if (status !== 'solved') return EPILOGUES.closed;
  return exposed >= Math.max(2, cases.filter((c) => c.planted).length - 1) ? EPILOGUES.clean : EPILOGUES.partial;
}
