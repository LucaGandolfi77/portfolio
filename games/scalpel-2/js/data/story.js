/* The winter of the Bonaccia. [who, it, en] — '' is the narrator.
   Each operation has a scene before, a briefing, and a scene after. */
export const PROLOGUE = { bg: 'sea_dusk', mood: 'sea', lines: [
  ['', 'Arcipelago delle Cote, dicembre. Undici isole, novemila persone, nessun ospedale. C’è una nave.', 'The Cote archipelago, December. Eleven islands, nine thousand people, no hospital. There is a ship.'],
  ['oria', 'Ardesi, giusto? Questa è la Bonaccia. Lo so. Nelle foto sembrava più grande.', 'Ardesi, right? This is the Bonaccia. I know. She looked bigger in the photos.'],
  ['nives', 'Nives. Anestesia. Tu tagli e cuci, io respiro per loro. Se vuoi che il mare si fermi, chiedi alla capitana. Se vuoi che si fermi il paziente, chiedi a me.', 'Nives. Anaesthesia. You cut and sew, I breathe for them. If you want the sea to hold still, ask the captain. If you want the patient to, ask me.'],
  ['teo', 'Io sono Teo! Strumenti. Se mi chiede una pinza, gliela passo. Di solito è una pinza.', 'I’m Teo! Instruments. Ask me for forceps and I’ll pass you forceps. Usually they are forceps.'],
  ['oria', 'Radio dal faro di Punta Lama: il guardiano è finito dentro la sua lanterna. Venti minuti. Lavatevi le mani.', 'Radio from the Blade Point lighthouse: the keeper went through his own lantern. Twenty minutes. Scrub in.'],
] };

export const STORY = {
  vetro: {
    chart: ['Caduto nella lanterna del faro durante una riparazione. Schegge nel fianco: due si vedono. Pressione buona, umore pessimo.', 'Fell into the lighthouse lantern during a repair. Glass in his side: two pieces show. Good pressure, terrible mood.'],
    idea: ['Una scheggia si toglie seguendo la strada da cui è entrata.', 'A shard leaves by the road it came in.'],
    after: { bg: 'ward', lines: [
      ['baldo', 'Stanotte il faro resta spento. Non succedeva da quando avevo i capelli.', 'The light stays dark tonight. That hasn’t happened since I had hair.'],
      ['nives', 'Hai sentito com’è, quando lo fermo? Quel silenzio non è mio e non è tuo. È suo. Glielo chiediamo in prestito.', 'Did you feel it, when I hold him? That silence isn’t mine and isn’t yours. It’s his. We borrow it.'],
      ['', 'Poi tossisce, e resta un momento con la mano sullo stipite.', 'Then she coughs, and stays a moment with her hand on the doorframe.'],
      ['teo', 'Tutto bene?', 'You all right?'], ['nives', 'È il sale.', 'It’s the salt.'],
    ] } },
  nodo: {
    before: { bg: 'sea_dusk', lines: [
      ['teo', 'Pino del ponte è piegato in due da ieri. Dice che è il pesce. Il pesce l’ho mangiato anch’io e sto benissimo, quindi non è il pesce.', 'Pino from the deck has been bent double since yesterday. He says it was the fish. I ate the same fish and I’m fine, so it isn’t the fish.'],
      ['pino', 'Ero di turno. Non si molla il turno per la pancia.', 'I was on shift. You don’t drop a shift over a bellyache.'],
    ] },
    chart: ['Dolore in basso a destra, febbre, addome teso. Va aperto a strati, senza fretta: sotto la pelle non c’è spazio per gli errori grossi.', 'Pain low on the right, fever, tense belly. Open it layer by layer, no hurry: there is no room for big mistakes under the skin.'],
    idea: ['Ogni strato ha la sua mano. E un nodo stretto troppo si spezza.', 'Every layer wants its own hand. And a knot pulled too tight will snap.'],
    after: { bg: 'ward', lines: [
      ['pino', 'Quando torno in coperta?', 'When do I go back on deck?'], ['nives', 'Quando ridi senza tenerti la pancia. Teo, raccontagli qualcosa: è un collaudo.', 'When you can laugh without holding your belly. Teo, tell him something: call it a test.'],
      ['', 'A mezzogiorno sale a bordo un uomo con una cartella impermeabile e scarpe che non lo sono.', 'At noon a man comes aboard with a waterproof folder and shoes that aren’t.'],
      ['frisia', 'Corrado Frisia, autorità portuale. Sono qui per una valutazione. La nave ha trentotto anni e costa come un ponte.', 'Corrado Frisia, harbour authority. I am here for an assessment. This ship is thirty-eight years old and costs as much as a bridge.'],
      ['oria', 'E lei lo costruisca, un ponte.', 'Then go ahead and build a bridge.'],
      ['frisia', 'A fine inverno deciderò se la Bonaccia resta in servizio. Fate come se non ci fossi.', 'At the end of winter I decide whether the Bonaccia stays in service. Pretend I’m not here.'],
    ] } },
  gatta: {
    before: { bg: 'sea_dawn', lines: [
      ['oria', 'Ho un’emergenza. Membro dell’equipaggio. Non mangia da due giorni.', 'I have an emergency. Crew member. Hasn’t eaten in two days.'], ['teo', 'Capitana, è il gatto.', 'Captain, it’s the cat.'], ['oria', 'Gòmena ha più anni di mare di te.', 'Gòmena has more sea time than you do.'],
      ['frisia', 'Mi scusi. State per operare un gatto. In una sala operatoria pubblica.', 'Excuse me. You are about to operate on a cat. In a public operating theatre.'], ['nives', 'Scriva pure. Con due t.', 'Write it down. C, A, T.'],
    ] },
    chart: ['Tre chili e due. Ha ingoiato qualcosa di tondo che non passa. Tutto è un quarto del solito: spazio, sangue, pazienza.', 'Three point two kilos. She swallowed something round and it won’t move on. Everything is a quarter size: room, blood, patience.'],
    idea: ['Respira in fretta: la quiete dura un attimo. Fatti trovare al posto giusto.', 'She breathes fast: stillness lasts an instant. Learn to be there when it comes.'],
    after: { bg: 'ward', lines: [
      ['teo', 'Lavato e asciugato. C’è inciso: «Al largo, sempre. L.»', 'Washed and dried. It’s engraved: “Out at sea, always. L.”'], ['oria', '…', '…'],
      ['oria', 'L’ho cercato per sei anni. Ho fatto smontare la doccia.', 'I looked for that for six years. I had them take the shower apart.'],
      ['', 'Frisia sfoglia la cartella, trova una pagina, e alla voce «gatto» scrive: manutenzione ordinaria.', 'Frisia leafs through his folder, finds a page and, beside “cat”, writes: routine maintenance.'],
    ] } },
  buio: {
    before: { bg: 'sea_storm', lines: [
      ['oria', 'Mare sette. La squadra del relitto ha una persona giù: schiacciata tra lo scafo e il pontone.', 'Force seven. The wreck team has someone hurt: crushed between hull and barge.'], ['ines', 'Sto bene. Ho solo… freddo.', 'I’m fine. I’m just… cold.'],
      ['nives', 'Non sta bene. Quando dicono «freddo» con quella voce, stanno perdendo sangue in un posto che non si vede.', 'She isn’t. When they say “cold” in that voice, they’re bleeding somewhere you can’t see.'],
    ] },
    chart: ['Colpo al fianco sinistro, pressione che cala da sola. Il generatore ha già tossito due volte.', 'Blow to the left side, pressure falling by itself. The generator has coughed twice already.'],
    idea: ['Quando non puoi vedere dove perde, ascolta.', 'When you can’t see where it bleeds, listen.'],
    after: { bg: 'theatre_dark', lines: [
      ['ines', 'Giù a quaranta metri è uguale. Vedi solo quello che illumini. E ti convinci che il resto non esista.', 'It’s the same forty metres down. You only see what you light. And you talk yourself into thinking the rest isn’t there.'],
      ['teo', 'Io ho tenuto la torcia!', 'I held the torch!'], ['nives', 'Con i denti. L’ho scritto nel registro.', 'In your teeth. It’s in the log.'],
      ['', 'Nives si siede sui gradini della sala. Dice che aspetta che passi il rollio. Il rollio è passato da un’ora.', 'Nives sits on the theatre steps. She says she’s waiting for the roll to ease. It eased an hour ago.'],
    ] } },
  ago: {
    before: { bg: 'sea_dusk', lines: [
      ['zita', 'Una sciocchezza. Ho perso un ago tre settimane fa. L’ho ritrovato stamattina: è qui, sotto la spalla. Ieri era più in basso.', 'It’s silly. I lost a needle three weeks ago. I found it this morning: it’s here, under my shoulder. Yesterday it was lower.'],
      ['teo', 'In che senso «era più in basso»?', 'What do you mean, “it was lower”?'], ['nives', 'Nel senso che cammina, Teo.', 'She means it’s walking, Teo.'],
    ] },
    chart: ['Un ago da ricamo che si sposta a ogni respiro, verso il polmone. La lastra di stamattina è già vecchia.', 'An embroidery needle that shifts with every breath, towards the lung. This morning’s X-ray is already out of date.'],
    idea: ['Non cercarlo dov’era. Il taglio si apre dove lo hai trovato tu.', 'Don’t look where it was. The cut opens where you found it.'],
    after: { bg: 'ward', lines: [
      ['zita', 'Punti dritti. Il quarto l’avrei fatto meno stretto.', 'Straight stitches. I’d have made the fourth a touch looser.'],
      ['zita', 'La sua collega, invece. Quella tiene sempre una mano qui, come chi nasconde una lettera.', 'Your colleague, though. She always keeps a hand here, like someone hiding a letter.'],
      ['', 'Zita le ha ricucito un bottone del camice. Nives ha detto grazie senza alzare il braccio.', 'Zita sewed a button back on her coat. Nives said thank you without lifting her arm.'],
    ] } },
  bolle: {
    before: { bg: 'sea_dawn', lines: [
      ['elio', 'Era un do. Un do altissimo. Per scommessa. L’ho tenuto fino a…', 'It was a C. A very high C. For a bet. I held it until…'], ['teo', 'Fino al pavimento.', 'Until the floor.'],
      ['nives', 'Teo, oggi il pallone lo tieni tu. Solo per un minuto. Voglio che tu senta quanto pesa un respiro.', 'Teo, today you hold the bag. Just a minute. I want you to feel what a breath weighs.'],
    ] },
    chart: ['Un polmone sgonfio che perde aria da un forellino. A occhio nudo è invisibile.', 'A collapsed lung, leaking air through a pinhole. To the naked eye it’s invisible.'],
    idea: ['Stavolta la quiete nasconde la risposta: lascialo respirare e guarda l’acqua.', 'This time stillness hides the answer: let him breathe and watch the water.'],
    after: { bg: 'ward', lines: [
      ['elio', 'La scommessa l’ho vinta, però.', 'I did win the bet, though.'],
      ['teo', 'Pesa pochissimo. Un respiro. Pensavo di più.', 'It weighs almost nothing. A breath. I thought it’d be more.'], ['nives', 'Pesa quando manca.', 'It weighs when it’s missing.'],
      ['frisia', 'Domanda tecnica. Se questa nave non ci fosse stata, quanto ci metteva il ragazzo ad arrivare a terra?', 'A technical question. Without this ship, how long would the boy have taken to reach the mainland?'], ['oria', 'Con questo mare? Quattro ore.', 'In this sea? Four hours.'],
      ['', 'Frisia scrive il numero. Poi lo cerchia.', 'Frisia writes the number down. Then he circles it.'],
    ] } },
  letti: {
    before: { bg: 'sea_storm', mood: 'storm', lines: [
      ['', 'La notte del diciannove il mare entra dal boccaporto di prua e si porta via metà del corridoio.', 'On the night of the nineteenth the sea comes in through the forward hatch and takes half the corridor with it.'],
      ['teo', 'L’ispettore ha un pezzo di legno nel fianco! E la capitana ha preso la porta in pieno ma dice che…', 'The inspector has a piece of wood in his side! And the captain took the door full on, but she says…'], ['oria', 'Prima lui.', 'Him first.'],
      ['nives', 'Due letti, e io sono una. Quello che lasci, lo tiene Teo con le mani. Non dimenticarti di nessuno.', 'Two beds, and there’s one of me. Whoever you leave, Teo holds with his hands. Don’t forget anyone.'],
    ] },
    chart: ['Frisia: scheggia nel fianco, un vaso aperto. Capitana Oria: addome teso, dice di stare bene.', 'Frisia: splinter in his side, an open vessel. Captain Oria: tense belly, says she’s fine.'],
    idea: ['Tocca il volto in alto per cambiare letto. Chi resta solo peggiora.', 'Tap the face at the top to change beds. Whoever is left alone gets worse.'],
    after: { bg: 'ward', lines: [
      ['frisia', 'Mi dicono che mentre operavate me, la capitana perdeva sangue. E che lo sapeva.', 'They tell me that while you were operating on me the captain was bleeding. And that she knew.'], ['oria', 'Lei era l’ospite.', 'You were the guest.'],
      ['frisia', 'Nel modulo non c’è una casella per questo.', 'There is no box on the form for that.'],
    ] } },
  cantante: {
    before: { bg: 'sea_dusk', mood: 'night', lines: [
      ['amalia', 'Mi hanno detto in tre di smettere di cantare. Lei è la quarta porta a cui busso.', 'Three people have told me to stop singing. Yours is the fourth door I’ve knocked on.'],
      ['nives', 'Non smetta. Anzi, canti mentre lavoriamo. Finché la voce è pulita, sappiamo di essere lontani dal nervo.', 'Don’t stop. In fact, sing while we work. As long as your voice is clean, we know we’re clear of the nerve.'],
      ['nives', 'Questa volta non posso fermare niente, Ardesi. Dovrai aspettare la nota.', 'I can’t hold anything this time, Ardesi. You’ll have to wait for the note.'],
    ] },
    chart: ['Un nodulo nel collo, appoggiato al nervo della voce. La paziente resta sveglia e canta. Il pulsante Fermo non serve.', 'A lump in the neck, leaning on the nerve of the voice. The patient stays awake and sings. The Hold button is no use.'],
    idea: ['La nota lunga è la quiete. Se la voce trema, sei troppo vicino.', 'The long note is the stillness. If the voice shakes, you are too close.'],
    after: { bg: 'ward', lines: [
      ['', 'Amalia prova una scala, a mezza voce. Poi intera. In corsia nessuno parla. Frisia, nel suo letto, ha chiuso la cartella.', 'Amalia tries a scale, half-voiced. Then full. Nobody in the ward speaks. In his bed, Frisia has closed his folder.'],
      ['nives', 'Questa la cantavano sulla vecchia nave. La notte che…', 'They used to sing this on the old ship. The night that…'],
      ['', 'Non finisce la frase. Il registro le scivola dalle mani, e lei dietro.', 'She doesn’t finish. The log slips from her hands, and she follows it.'], ['teo', 'NIVES!', 'NIVES!'],
    ] } },
  nives: {
    before: { bg: 'theatre_dark', mood: 'last', lines: [
      ['oria', 'Trentun anni fa la prima Bonaccia si è spezzata sugli scogli di Lama. Eravamo in undici sulla scialuppa. Lei aveva sangue sulla maglia e ha detto: non è mio.', 'Thirty-one years ago the first Bonaccia broke up on the Blade rocks. Eleven of us in the lifeboat. She had blood on her jersey and she said: it isn’t mine.'],
      ['teo', 'È un pezzo di legno. Nella lastra si vede. È appoggiato al cuore da trentun anni e lei lo sapeva.', 'It’s a piece of wood. You can see it on the film. It’s been leaning on her heart for thirty-one years, and she knew.'],
      ['nives', 'Teo. Il pallone. Conta piano. E non guardarmi in faccia, che ti distrai.', 'Teo. The bag. Count slowly. And don’t look at my face, you’ll lose count.'],
      ['teo', 'Uno di mare. Due di mare.', 'One of sea. Two of sea.'],
    ] },
    chart: ['Una scheggia di fasciame contro il cuore, vecchia di trentun anni. Il respiro lo tiene Teo: sarà irregolare.', 'A splinter of planking against the heart, thirty-one years old. Teo holds the breath: it will be uneven.'],
    idea: ['Tutto quello che hai imparato, senza chi te l’ha insegnato.', 'Everything you have learned, without the one who taught you.'],
  },
};

/** Closing pages. `c` is a set of choice flags, `q` the mean score of the winter. */
export function ending(c, q) {
  const has = (k) => c.includes(k), back = q >= 80; const S = [];
  S.push(['', 'Il cuore di Nives riprende il suo passo alle quattro e undici. Teo continua a contare per altri venti minuti. Nessuno glielo fa notare.', 'Nives’s heart finds its pace again at eleven minutes past four. Teo keeps counting for another twenty minutes. Nobody tells him to stop.']);
  S.push(has('heart_stop') ? ['nives', 'Mi hai fermato il cuore. Senza chiedere.', 'You stopped my heart. Without asking.'] : ['nives', 'L’hai cucito mentre batteva. Presuntuosi, tutti quanti.', 'You sewed it while it was beating. Show-offs, the lot of you.']);
  S.push(['nives', 'Fammi vedere i punti. …Va bene. Va bene, Ardesi.', 'Show me the stitches. …All right. All right, Ardesi.']);
  const shore = [
    ['', 'Marzo. La Bonaccia entra a Porto Alto con le luci accese in pieno giorno, perché Baldo ha acceso il faro in pieno giorno e non si poteva essere da meno.', 'March. The Bonaccia comes into Porto Alto with her lights on in broad daylight, because Baldo has lit the lighthouse in broad daylight and she couldn’t be outdone.'],
    has('rest_leave') ? ['amalia', 'Torno ogni anno, mi avete detto. Bene. Ogni anno canto.', 'Come back every year, you said. Fine. Every year, I sing.'] : ['amalia', 'Mi avete tolto tutto quello che non era voce.', 'You took away everything that wasn’t voice.'],
    has('how_patch') ? ['elio', 'Io suono piano. La toppa tiene, ma ci siamo messi d’accordo.', 'I play softly. The patch holds, but we have an understanding.'] : ['elio', 'Do. Per tutti. Uno solo, promesso.', 'A high C. For everyone. Just the one, I promise.'],
    has('thread_cut') ? ['oria', 'La gatta sta bene. Il filo da pesca è uscito da solo, non chiedetemi altro.', 'The cat is fine. The fishing line came out by itself, and that’s all I’ll say.'] : ['oria', 'La gatta sta bene. L’anello ora sta al dito, dove i gatti non arrivano.', 'The cat is fine. The ring is on my finger now, where cats can’t reach.'],
    has('who_frisiaFirst') || has('who_frisia') ? ['frisia', 'Per primo avete operato me. La capitana avrebbe dovuto dirlo, che stava peggio. L’ho messo a verbale: «ostinazione».', 'You operated on me first. The captain should have said she was worse off. I put it on record: “obstinacy”.'] : ['frisia', 'Per prima avete operato la capitana. Avete fatto bene. L’ho messo a verbale, e l’ho firmato.', 'You operated on the captain first. You were right to. I put it on record, and I signed it.'],
    ['frisia', 'Relazione finale. Quattro ore di mare tra queste isole e un letto. La nave resta. Ho scritto anche del gatto.', 'Final report. Four hours of sea between these islands and a bed. The ship stays. I wrote about the cat, too.'],
  ];
  S.push(...shore);
  if (back) S.push(['nives', 'Sei settimane di riposo, mi hanno detto. Ne ho fatte cinque. Chi c’è in lista?', 'Six weeks’ rest, they told me. I did five. Who’s on the list?'], ['teo', 'Il pallone è suo. Però il giovedì lo tengo io.', 'The bag’s yours. But Thursdays are mine.']);
  else S.push(['nives', 'Le mie mani tremano ancora. Il pallone lo tiene Teo, d’ora in poi. Io sto qui dietro a dire che sbaglia.', 'My hands still shake. Teo holds the bag from now on. I’ll stand right here and tell him he’s doing it wrong.'], ['teo', 'Uno di mare. Due di mare. …Sbaglio?', 'One of sea. Two of sea. …Am I doing it wrong?'], ['nives', 'No.', 'No.']);
  S.push(['', 'Fuori il mare è piatto come un lenzuolo tirato. I marinai hanno una parola per questo. L’hanno dipinta sulla prua.', 'Outside the sea is flat as a drawn sheet. Sailors have a word for that. They painted it on the bow.']);
  return { bg: 'sea_dawn', mood: 'last', lines: S, back };
}
export const FACES = { baldo: ['Baldo', 'Baldo'], pino: ['Pino', 'Pino'], ines: ['Ines', 'Ines'], zita: ['Zita', 'Zita'], elio: ['Elio', 'Elio'], amalia: ['Amalia', 'Amalia'], gomena: ['Gòmena', 'Gòmena'] };
