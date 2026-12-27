/** Every spoken line: [who, Italian, English]. A choice: { choice: id, of: [[value, it, en, [reply lines], condition?]] }. A line can depend on the run: a fourth field, run => boolean. */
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
    ['contessa', 'Prendete la mia chiave: apre tutto ciò che il Comitato ha chiuso. Senza, non mi sveglierà più nessuno. Oppure… un ultimo mezzo giro.', 'Take my key: it opens everything the committee ever locked. Without it nobody will ever wake me. Or… one last half turn.'],
    { choice: 'chiave', of: [
      ['tieni', 'Tenere la chiave', 'Keep the key', [['rasputin', 'Dormite. Nessuno vi farà più ballare a comando.', 'Sleep. Nobody will make you dance on command again.'], ['contessa', 'Che gesto elegante. Cercate lo zar, padre. E ascoltate se respira.', 'What an elegant gesture. Look for the tsar, father. And listen for his breathing.']]],
      ['carica', 'Ricaricarla, libera', 'Wind her up, free', [['rasputin', 'Mezzo giro. Verso sinistra, per una volta.', 'Half a turn. To the left, for once.'], ['contessa', 'A sinistra! Nessuno me l’aveva mai chiesto. Vi sarò debitrice, e io pago i debiti a tempo.', 'To the left! No one ever asked me. I shall be in your debt, and I pay my debts on the beat.']]],
    ] },
    ['dunja', 'Bella serata. Nella sua cassa armonica c’era una mappa dei canali. E un conto della sarta.', 'Lovely evening. There was a map of the canals in her sound box. And a dressmaker’s bill.'],
  ],
  'canali.start': [
    ['comitato', 'Seduta quarantadue. La Contessa non ha dato esito. Si passa alla Marina.', 'Session forty-two. The Countess was inconclusive. We proceed to the Navy.'],
    ['dunja', 'L’ammiraglio Stoppa ha messo le gambe al suo rompighiaccio. Dice che il mare lo annoiava.', 'Admiral Stoppa has put legs on his icebreaker. He says the sea bored him.'],
    ['rasputin', 'E i palombari?', 'And the divers?'],
    ['dunja', 'Sotto il ghiaccio. Se vedi le bolle, spostati. Se non le vedi, spostati prima.', 'Under the ice. If you see bubbles, move. If you don’t, move sooner.'],
  ],
  'canali.boss': [
    ['ammiraglio', 'Rasputin! Ho affondato undici navi, e nove erano nemiche!', 'Rasputin! I have sunk eleven ships, and nine were the enemy’s!'],
    ['rasputin', 'Ammiraglio, siete fermo nel ghiaccio da novembre.', 'Admiral, you have been stuck in the ice since November.'],
    ['ammiraglio', 'Fermo? FERMO? Macchine avanti! Anzi, zampe avanti!', 'Stuck? STUCK? Engines ahead! Or rather, legs ahead!'],
  ],
  'canali.end': [
    ['ammiraglio', 'Sto affondando in quaranta centimetri d’acqua. Non lo scriva nessuno.', 'I am sinking in sixteen inches of water. Nobody write that down.'],
    ['rasputin', 'Chi dà gli ordini, ammiraglio? Lo zar?', 'Who gives the orders, Admiral? The tsar?'],
    ['ammiraglio', 'Gli ordini arrivano timbrati. Sempre alla stessa ora. Lo zar non lo vedo da un anno: sento solo ticchettare dietro la porta.', 'The orders come stamped. Always at the same hour. I have not seen the tsar in a year. I only hear ticking behind the door.'],
    ['dunja', 'Un treno corazzato porta carbone alla torre del Ministero, ogni notte. Tanto carbone. Per scaldare cosa?', 'An armoured train takes coal to the Ministry tower every night. A great deal of coal. To heat what?'],
  ],
  'treno.start': [
    ['comitato', 'Seduta quarantatré. L’Ammiraglio chiede un paio di stivali asciutti. Il Generale chiede un bersaglio.', 'Session forty-three. The Admiral requests dry boots. The General requests a target.'],
    ['dunja', 'Sei sul vagone bestiame. Non è un commento.', 'You are in the cattle car. That is not a comment.'],
    ['rasputin', 'E i corvi?', 'And the crows?'],
    ['dunja', 'Ottone e cattivo carattere. Quando si alzano dritti, stanno per scendere storti.', 'Brass and bad temper. When they rise straight up, they are about to come down crooked.'],
  ],
  'treno.boss': [
    ['generale', 'Piano! La Nonna dorme. Ha il calibro sensibile.', 'Quiet! Granny is asleep. She has a delicate calibre.'],
    ['rasputin', 'Avete dato un nome a un cannone.', 'You gave a cannon a name.'],
    ['generale', 'Un nome, uno scialle e ogni domenica una torta. Nonna, il signore è venuto per te!', 'A name, a shawl, and cake every Sunday. Granny, the gentleman is here for you!'],
  ],
  'treno.end': [
    ['generale', 'Nonna… ha detto “basta”. Non aveva mai detto niente.', 'Granny… said “enough”. She had never said anything.'],
    ['fuochista', 'Padre, siamo in dodici, giù in sala macchine. Spaliamo da un anno senza scendere. Il carbone va sotto il palazzo, non al fronte.', 'Father, there are twelve of us down in the engine room. We have shovelled for a year without stepping off. The coal goes under the palace, not to the front.'],
    ['fuochista', 'Se ci lasciate andare, il treno si ferma e fate gli ultimi chilometri a piedi. Se restiamo, prima dell’alba siete alla torre. E nella cassa del generale ci sono molle d’oro.', 'Let us go and the train stops, and you walk the last miles. If we stay, you reach the tower before dawn. And there are gold springs in the General’s safe.'],
    { choice: 'fuochisti', of: [
      ['libera', 'Farli scendere', 'Let them off', [['rasputin', 'Spegnete tutto. Andate a casa.', 'Put it all out. Go home.'], ['fuochista', 'Quella caldaia l’abbiamo montata noi, padre. Sappiamo quali bulloni non stringere.', 'We built that boiler, father. We know which bolts not to tighten.'], ['dunja', 'Dieci chilometri nella neve. Bravo. Io porto le molle di ricambio, tu porti me.', 'Six miles in the snow. Well done. I carry the spare springs, you carry me.']]],
      ['tieni', 'Tenerli al lavoro (+150 molle)', 'Keep them working (+150 springs)', [['rasputin', 'Ancora una notte. Poi è finita.', 'One more night. Then it is over.'], ['fuochista', 'È quello che ci dicono ogni notte.', 'That is what they tell us every night.'], ['dunja', 'Centocinquanta molle. Le conto io. Tu guarda dalla finestra e non dire niente.', 'A hundred and fifty springs. I will count them. You look out of the window and say nothing.']]],
    ] },
  ],
  'torre.start': [
    ['comitato', 'Seduta quarantaquattro. Il Generale è inconsolabile. Il Ministro chiede che si muoia in orario.', 'Session forty-four. The General is inconsolable. The Minister asks that dying be done on time.'],
    ['dunja', 'In questa torre c’è un archivio. Un cassetto per ogni persona della città, con l’ora in cui deve dormire.', 'There is an archive in this tower. One drawer for everyone in the city, with the hour they must sleep.'],
    ['rasputin', 'E il mio?', 'And mine?'],
    ['dunja', 'Il tuo occupa una stanza.', 'Yours takes up a room.'],
  ],
  'torre.boss': [
    ['ministro', 'Rasputin. Decesso previsto: ore ventuno. Sono le ventuno e quattro. Mi state costando la puntualità.', 'Rasputin. Death scheduled for nine o’clock. It is four minutes past. You are costing me my punctuality.'],
    ['rasputin', 'Ministro. Cosa tiene in funzione lo zar?', 'Minister. What keeps the tsar running?'],
    ['ministro', 'Voi, naturalmente. Non ve l’hanno detto? Che comitato trascurato.', 'You do, naturally. Did they not tell you? What a careless committee.'],
  ],
  'torre.end': [
    ['ministro', 'Lo zar Vsevolod è morto un anno fa, di raffreddore. Imbarazzante. Così ne abbiamo costruito uno che non prende freddo.', 'Tsar Vsevolod died a year ago, of a cold. Embarrassing. So we built one that does not catch cold.'],
    ['ministro', 'Va a morti rifiutate. Ogni volta che dite «No.», quella morte deve pur andare da qualche parte.', 'He runs on refused deaths. Every time you say “No.”, that death has to go somewhere.'],
    ['rasputin', 'Quindi non volevate uccidermi.', 'Then you never meant to kill me.'],
    ['ministro', 'Volevamo continuare a provarci.', 'We meant to keep trying.'],
    ['dunja', 'La campana grande regola la città: a ogni rintocco, dormono tutti. Possiamo fermarla. O suonarla a distesa, e svegliarli.', 'The great bell rules the city: at each stroke, everybody sleeps. We can stop it. Or ring it wild, and wake them.'],
    { choice: 'campana', of: [
      ['suona', 'Suonarla e svegliare tutti', 'Ring it and wake everyone', [['dunja', 'Senti? Finestre. Migliaia di finestre che si aprono.', 'Hear that? Windows. Thousands of windows opening.'], ['rasputin', 'Quando mi rialzerò, stavolta qualcuno guarderà.', 'When I get up again, this time someone will be watching.']]],
      ['ferma', 'Fermarla e guadagnare tempo', 'Stop it and buy time', [['dunja', 'Fermo. L’intera città crede che siano le ventuno e quattro.', 'Stopped. The whole city thinks it is four minutes past nine.'], ['rasputin', 'Bene. A me serve solo un minuto più lungo.', 'Good. All I need is a longer minute.']]],
    ] },
  ],
  'caldaia.start': [
    ['comitato', 'Seduta quarantacinque. Il soggetto conosce la verità. Si chiede chi l’abbia messa a verbale.', 'Session forty-five. The subject knows the truth. The committee asks who put it in the minutes.'],
    ['fuochista', 'Padre, siamo noi. Abbiamo allentato mezza cantina: troverete meno gente ad aspettarvi.', 'Father, it is us. We have loosened half the cellar: you will find fewer people waiting.', (r) => r.choice.fuochisti === 'libera'],
    ['dunja', 'Qui sotto si lavora a pieno ritmo. Il carbone è arrivato puntuale. Grazie a noi.', 'They are working at full steam down here. The coal came on time. Thanks to us.', (r) => r.choice.fuochisti === 'tieni'],
    ['dunja', 'La città è sveglia. Se cadi, ti tireranno su: un «No.» in più lo offrono loro.', 'The city is awake. If you fall, they will pull you up: one extra “No.” is on them.', (r) => r.choice.campana === 'suona'],
    ['dunja', 'Con la campana ferma sono tutti in ritardo. Vedrai i colpi un po’ prima.', 'With the bell stopped they are all running late. You will see the blows a little sooner.', (r) => r.choice.campana === 'ferma'],
    ['dunja', 'E, Grigori. Ogni volta che ti rifiuti di morire, lui diventa più forte. Prova a non essere te stesso.', 'And, Grigori. Every time you refuse to die, he gets stronger. Try not to be yourself.'],
  ],
  'caldaia.boss': [
    ['maesta', 'PADRE. GRIGORI. LA. CORTE. VI. RINGRAZIA. PER. IL. COMBUSTIBILE.', 'FATHER. GRIGORI. THE. COURT. THANKS. YOU. FOR. THE. FUEL.'],
    ['rasputin', 'Quante sono, là dentro?', 'How many are in there?'],
    ['maesta', 'TUTTE. LE. VOLTE. CHE. AVETE. DETTO. NO.', 'EVERY. TIME. YOU. SAID. NO.'],
    ['rasputin', 'La chiave della Contessa entra in ogni serratura fatta da voi. Compresa la sua.', 'The Countess’s key fits every lock you people ever made. His too.', (r) => r.choice.chiave === 'tieni'],
    ['contessa', 'Permettete un ballo, Maestà? Conduco io.', 'May I have this dance, Majesty? I shall lead.', (r) => r.choice.chiave === 'carica'],
  ],
  'caldaia.end': [
    ['maesta', 'MANCA. SOLO. L’ULTIMA. MORTE. LA. PIÙ. GRANDE.', 'ONLY. THE. LAST. DEATH. IS. MISSING. THE. GREATEST.'],
    ['comitato', 'Seduta quarantasei, straordinaria. Il Comitato è presente al completo e, lo si metta a verbale, ha paura.', 'Session forty-six, extraordinary. The full committee is present and, let it be recorded, afraid.'],
    ['dunja', 'Si sta fermando. Vuole sapere cosa fai adesso, Grigori. A dire il vero, anch’io.', 'He is running down. He wants to know what you do now, Grigori. To be honest, so do I.'],
    ['rasputin', 'Sono solo, quaggiù. Per dire No. a tutto questo servirebbero più voci della mia.', 'I am alone down here. Saying No. to all of this would take more voices than mine.', (r) => friends(r) < 2],
    ['rasputin', 'Li sentite? Sulle scale. Non sono venuti per me: sono venuti con me.', 'Hear them? On the stairs. They have not come for me. They have come with me.', (r) => friends(r) >= 2],
    { choice: 'fine', of: [
      ['no', 'Dire «No.» tutti insieme', 'Say “No.” all together', [], (r) => friends(r) >= 2],
      ['si', 'Dire «Sì», una volta sola', 'Say “Yes”, just this once', []],
      ['trono', 'Sedersi sul trono', 'Sit on the throne', []],
    ] },
  ],
  'fine.no': [
    ['rasputin', 'No.', 'No.'],
    ['fuochista', 'No.', 'No.'],
    ['contessa', 'No. In tre quarti: no, no, no.', 'No. In three-quarter time: no, no, no.', (r) => r.choice.chiave === 'carica'],
    ['dunja', 'No. E chi rompe paga.', 'No. And breakages must be paid for.'],
    ['maesta', 'TROPPE. VOCI. NON. HO. ABBASTANZA. MORTI. PER.', 'TOO. MANY. VOICES. I. HAVE. NOT. ENOUGH. DEATHS. FOR.'],
  ],
  'fine.si': [
    ['rasputin', 'L’ho detto tante volte che mi è venuto a noia. Sì.', 'I have said the other word so often that it bores me. Yes.'],
    ['dunja', 'Grigori. Non fare lo spiritoso.', 'Grigori. Do not be funny.'],
    ['rasputin', 'Una morte accettata non si può bruciare. Guarda: si spegne.', 'A death that is accepted cannot be burned. Look: he is going out.'],
    ['maesta', 'GRAZIE. ERO. STANCO.', 'THANK. YOU. I. WAS. TIRED.'],
  ],
  'fine.trono': [
    ['rasputin', 'È più comodo di quanto sembri.', 'It is more comfortable than it looks.'],
    ['comitato', 'Il Comitato propone di giurare fedeltà. Approvato all’unanimità, in ginocchio.', 'Motion to swear allegiance. Carried unanimously, kneeling.'],
    ['dunja', 'Lo hai visto in sogno, questo?', 'Did you see this one in a dream?'],
    ['rasputin', 'Sì. È per questo che dormo poco.', 'I did. That is why I sleep so little.'],
  ],
};
/** how many people you left better than you found them */
export const friends = (r) => (r.choice.chiave === 'carica') + (r.choice.fuochisti === 'libera') + (r.choice.campana === 'suona');
/** the last page: [title, paragraphs]; each paragraph [Italian, English, condition] */
export const ENDINGS = {
  no: { title: ['Il paese che non dormiva', 'The country that would not sleep'], text: [
    ['La macchina si fermò alle ventuno e quattro. Nessuno la ricaricò. La mattina dopo la gente entrò a palazzo, si tolse gli stivali per rispetto del parquet e cominciò a discutere. Non ha ancora smesso.', 'The machine stopped at four minutes past nine. Nobody wound it again. Next morning people walked into the palace, took off their boots out of respect for the parquet, and began to argue. They have not stopped since.'],
    ['Rasputin tornò a essere un uomo con una pessima reputazione e una buona armaiola. Morì molto vecchio, nel suo letto, al terzo tentativo.', 'Rasputin went back to being a man with a dreadful reputation and a good gunsmith. He died very old, in his own bed, at the third attempt.'],
  ] },
  si: { title: ['Una morte in orario', 'A death on time'], text: [
    ['Il Comitato della Buonanotte chiuse il verbale con una sola parola: «Finalmente». Poi, dopo una pausa, ne aggiunse un’altra: «Purtroppo».', 'The Goodnight Committee closed its minutes with a single word: “Finally”. Then, after a pause, it added another: “Unfortunately”.'],
    ['Senza la morte che gli mancava, lo zar a molla si spense e con lui la torre, il treno e tutti gli ordini timbrati. Dunja smontò la caldaia che portavi sulla schiena. Dentro, dice, era ancora tiepida.', 'Without the death it needed, the clockwork tsar went out, and with him the tower, the train and all the stamped orders. Dunja took apart the boiler you carried on your back. Inside, she says, it was still warm.'],
  ] },
  trono: { title: ['Sua Maestà Rasputin', 'His Majesty Rasputin'], text: [
    ['Il nuovo zar non dorme, non mangia e prevede tutto con un quarto d’ora d’anticipo. I treni sono puntualissimi. Nessuno ci sale volentieri.', 'The new tsar does not sleep, does not eat, and foresees everything fifteen minutes ahead. The trains are perfectly punctual. Nobody boards them gladly.'],
    ['Ogni notte alle ventuno, in una stanza sotto il palazzo, si riunisce un nuovo comitato. Verbale numero uno: «Provare con il tè». Lo presiede Dunja.', 'Every night at nine, in a room under the palace, a new committee meets. Minutes number one: “Try the tea”. Dunja is in the chair.'],
  ] },
};
/** what became of the others, whatever you decided */
export const AFTERMATH = [
  ['La Contessa Tremolova apre una scuola di ballo. Si gira solo verso sinistra.', 'Countess Tremolova opens a dancing school. One turns only to the left.', (r) => r.choice.chiave === 'carica'],
  ['La Contessa dorme. La sua chiave è in un cassetto senza numero.', 'The Countess sleeps. Her key lies in a drawer without a number.', (r) => r.choice.chiave === 'tieni'],
  ['Dodici fuochisti scendono dal treno e scoprono che è primavera.', 'Twelve stokers step off the train and find out it is spring.', (r) => r.choice.fuochisti === 'libera'],
  ['Dei dodici fuochisti non si trova traccia nei documenti. Dunja continua a cercare.', 'The records hold no trace of the twelve stokers. Dunja keeps looking.', (r) => r.choice.fuochisti === 'tieni'],
  ['La campana grande suona ancora, ogni tanto, a orari sbagliati. Piace a tutti.', 'The great bell still rings now and then, at the wrong hours. Everyone likes it.', (r) => r.choice.campana === 'suona'],
  ['In città sono ancora le ventuno e quattro. Gli abitanti dicono che si cena benissimo.', 'In the city it is still four minutes past nine. The residents say dinner is excellent.', (r) => r.choice.campana === 'ferma'],
];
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
