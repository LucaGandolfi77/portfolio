/**
 * The story as data. A scene is a list of [speaker, it, en]; speaker 'tu' = narration.
 * Player words appear as choices only where they matter.
 */
export const STEPS = ['arrivo', 'perno', 'ruota', 'relitto', 'lettera', 'bottiglie', 'ide2', 'isola', 'patto', 'festa', 'dopo'];

export const THREAD = {
  arrivo: { it: 'Parla con Ettore, sul molo.', en: 'Talk to Ettore on the pier.' },
  perno: { it: 'Cerca Ide, che rammenda reti vicino alla sua porta.', en: 'Find Ide, mending nets by her door.' },
  ruota: { it: "Segui la passerella a nord fino alla chiusa e gira la ruota su Bassa.", en: 'Follow the boardwalk north to the sluice and turn the wheel to Low.' },
  relitto: { it: 'Il fondale è scoperto! Guarda vicino al relitto, a sud-est del molo.', en: 'The lagoon floor is bare! Look near the wreck, south-east of the pier.' },
  lettera: { it: 'Porta la bottiglia a Ide.', en: 'Take the bottle to Ide.' },
  bottiglie: { it: 'Trova le altre cinque bottiglie: ognuna è finita a qualcuno del paese.', en: 'Find the other five bottles: each ended up with someone in the village.' },
  ide2: { it: 'Hai tutte e sei le bottiglie. Parlane con Ide.', en: 'You have all six bottles. Talk to Ide.' },
  isola: { it: "Con l'acqua alta, passa in barca l'anello di fango a sud-ovest.", en: 'At high water, take your boat over the ring of mud in the south-west.' },
  patto: { it: "Vai alla lavagna in piazza e scrivi il Patto dell'acqua.", en: 'Go to the board in the square and write the Water Pact.' },
  festa: { it: 'Stanotte si festeggia: vai in piazza quando suona la campana della notte.', en: 'Tonight we celebrate: go to the square at the night bell.' },
  dopo: { it: 'La storia è finita, il paese no. Resta quanto vuoi.', en: 'The story is over, the village is not. Stay as long as you like.' }
};

export const SCENES = {
  arrivo: [
    ['ettore', 'Piano con quel piede... ecco. Terra! Più o meno.', 'Mind that foot... there. Land! More or less.'],
    ['ettore', 'Ettore, posta e passeggeri. Tu sei il nuovo custode della chiusa. Lo so perché la lettera l\'ho consegnata io. E l\'ho letta un po\'.', 'Ettore, mail and passengers. You are the new sluice keeper. I know because I delivered the letter. And read it, a little.'],
    ['ettore', "La vedi l'acqua? Ferma a metà. Diciannove anni che sta così. Da quando Nives, quella di prima, se n'è andata.", 'See the water? Stuck at half. Nineteen years like that. Ever since Nives, the one before you, left.'],
    ['ettore', "Nessuno si lamenta. È questo che preoccupa. Va' da Ide, vicino alla sua porta, sempre dritto e poi a destra: ha una cosa per te.", 'Nobody complains. That is the worrying part. Go to Ide, by her door, straight on and then right: she has something for you.']
  ],
  perno: [
    ['ide', 'Ah. Hai le mani di chi aggiusta o di chi chiede permesso?', 'Ah. Are those the hands of someone who fixes things, or someone who asks first?'],
    ['ide', 'Non importa, servono tutt\'e due. Tieni.', 'Never mind, we need both. Here.'],
    ['tu', 'Ide ti mette in mano un perno di ferro, lucido come se qualcuno lo avesse tenuto in tasca per anni.', 'Ide puts an iron pin in your hand, polished as if someone had carried it in a pocket for years.'],
    ['ide', 'È il perno della ruota. Nives me lo lasciò sulla sedia, la notte che sparì. Senza, la ruota non gira.', 'It is the pin of the wheel. Nives left it on my chair the night she vanished. Without it the wheel will not turn.'],
    ['ide', "Prendi la passerella a nord. Falla scendere, l'acqua. Tutta. Voglio rivedere il fondo, prima di dimenticare com'era.", 'Take the boardwalk north. Let the water down. All the way. I want to see the bottom again before I forget what it was like.']
  ],
  ruotaPrima: [
    ['tu', "La ruota cigola, si ferma, ci ripensa. Poi cede.", 'The wheel creaks, stops, thinks it over. Then it gives.'],
    ['tu', "Per la prima volta in diciannove anni la laguna si ritira.", 'For the first time in nineteen years, the lagoon draws back.'],
    ['tu', "Al mozzo della ruota è legata una campanella, con un biglietto: \"Suonala, ovunque sei. La ruota ti sente.\" Da adesso l'acqua la cambi quando vuoi.", 'A little handbell is tied to the hub, with a note: "Ring it, wherever you are. The wheel will hear you." From now on you change the water whenever you like.']
  ],
  relitto: [
    ['tu', "Tra le costole del relitto, incastrata nel legno, c'è una bottiglia. Dentro, un foglio arrotolato.", 'Between the ribs of the wreck, wedged in the wood, there is a bottle. Inside, a rolled sheet of paper.'],
    ['nives', '"A chi gira la ruota dopo di me. Se leggi, vuol dire che l\'hai fatta scendere. Bene: io non ne ho avuto più il coraggio.', '"To whoever turns the wheel after me. If you are reading this, you let the water down. Good: I no longer had the courage.'],
    ['nives', 'Ho scritto sei lettere e le ho affidate all\'acqua. Le ho messe in bottiglia perché a voce non ci riuscivo. N."', 'I wrote six letters and gave them to the water. I put them in bottles because I could not say it aloud. N."']
  ],
  lettera: [
    ['ide', 'La sua scrittura. Le "enne" storte, come sempre.', 'Her writing. Crooked "n"s, as always.'],
    ['ide', 'Sei lettere. Le bottiglie galleggiano, e la gente raccoglie. Scommetto che gli altri le hanno in casa e non dicono niente.', 'Six letters. Bottles float, and people pick things up. I bet the others have them at home and keep quiet about it.'],
    ['ide', "Aiutali e te le daranno. E intanto ascolta che acqua chiedono. Io, per me, la vorrei a metà al vespro: è l'ora in cui il canneto parla.", 'Help them and they will hand them over. And meanwhile listen to what water they ask for. For my part, I like it half-way at vespers: that is when the reeds talk.'],
    ['ide', 'Ogni favore, qui, è un nodo su una corda. Questa è la tua. Il primo nodo te lo faccio io.', 'Here every favour is a knot on a cord. This one is yours. I will tie the first knot.'],
    ['tu', "I nodi si usano per farsi insegnare come si costruisce qualcosa. Ogni mattina, sulla lavagna in piazza, ci sono i desideri d'acqua del giorno.", 'You spend knots to be taught how to build things. Every morning the board in the square lists the water wishes of the day.']
  ],
  bruna1: [
    ['bruna', 'Custode. Vasche piene per diciannove anni. Io non so nemmeno più se fanno il sale.', 'Keeper. The pans have been full for nineteen years. I no longer even know if they make salt.'],
    ['bruna', "Portamene quattro mucchietti. Quando l'acqua è bassa. Se scricchiola, è buono.", 'Bring me four heaps. When the water is low. If it crunches, it is good.'],
    ['bruna', "E già che ci sei, la paratoia in cima alle vasche è bloccata. Raddrizzala, o l'acqua non esce tutta.", 'And while you are there, the little gate at the top of the pans is jammed. Straighten it, or the water never drains.']
  ],
  bruna2: [
    ['bruna', '...', '...'],
    ['bruna', 'Scricchiola.', 'It crunches.'],
    ['bruna', "A mezzogiorno. È a mezzogiorno che l'acqua deve stare bassa, quando il sole picchia. Il resto del giorno non m'importa. Ricordatelo.", 'At noon. Noon is when the water has to be low, when the sun is beating down. The rest of the day I do not care. Remember that.'],
    ['bruna', 'Questa era sotto la terza vasca. Non l\'ho aperta. Sapevo di chi era.', 'This was under the third pan. I never opened it. I knew whose it was.'],
    ['nives', '"Quella sera Bruna mi chiese la bassa: aveva sulle vasche il sale di un anno. Aveva ragione. N."', '"That evening Bruna asked me for low water: she had a year of salt on the pans. She was right. N."']
  ],
  ettore1: [
    ['ettore', "Guarda i remi: pieni di rete vecchia. È quella appesa ai pali, con la corrente si stacca e mi si arrotola addosso.", 'Look at my oars: full of old net. It hangs from the mooring posts, and when the current pulls it loose it wraps itself round me.'],
    ['ettore', "Me ne togli due? Ci si arriva solo in barca e solo con l'acqua alta. I pali sono quelli dritti in mezzo ai canali.", 'Would you take two down? You can reach them only by boat and only at high water. The posts are the tall ones in the channels.']
  ],
  ettore2: [
    ['ettore', 'Due! E una ha pescato qualcosa... una bottiglia. Diciannove anni a remarci intorno!', 'Two! And one of them caught something... a bottle. Nineteen years rowing round it!'],
    ['ettore', "Sai cosa sarebbe bello? L'alta all'alba. Solo all'alba. Il tempo di passare gli argini con la posta, poi l'acqua può fare quello che vuole.", 'You know what would be nice? High water at dawn. Only at dawn. Just time to clear the banks with the mail, and then the water can do as it likes.'],
    ['nives', '"Quella sera Ettore mi chiese l\'alta: doveva portare a terra i vetri di Vasco, il lavoro della sua vita. Aveva ragione anche lui. N."', '"That evening Ettore asked me for high water: he had to take Vasco\'s glass to the mainland, the work of a lifetime. He was right too. N."']
  ],
  olmo1: [
    ['olmo', 'Tu sai disegnare? Io sì ma mi vengono tutti granchio. Anche la nonna.', 'Can you draw? I can, but everything comes out as a crab. Even my gran.'],
    ['olmo', "Se disegni tre animali ti faccio vedere una cosa. Però uno dev'essere il fenicottero! Viene nelle saline con l'acqua a metà, all'alba o al vespro. Devi andare piano e poi stare senza muovere un dito. Loro lo sentono se hai fretta.", ('If you draw three animals I will show you something. But one has to be the flamingo! It comes to the salt pans at half water, at dawn or vespers. You have to go slowly and then keep perfectly still. They can tell when you are in a hurry.')]
  ],
  olmo2: [
    ['olmo', 'Tre! E nessuno è un granchio! Cioè, può essere un granchio, ma un granchio voluto.', 'Three! And none of them is a crab! I mean, it can be a crab, but on purpose.'],
    ['olmo', "Ecco la cosa: una bottiglia con una lettera. L'ho trovata nelle canne. È il mio tesoro numero uno, quindi è un regalo vero.", 'Here is the thing: a bottle with a letter. I found it in the reeds. It is my number one treasure, so this is a real present.'],
    ['olmo', "Mi basta la bassa una volta al giorno, ma di giorno! Di notte non mi lasciano uscire. È un'ingiustizia, domanda 219.", 'All I need is low water once a day, but in daytime! At night they do not let me out. It is unfair, question 219.'],
    ['nives', '"Non volevo fare un torto a nessuno. Così fermai l\'acqua a metà. N."', '"I did not want to wrong anybody. So I stopped the water half-way. N."']
  ],
  mirta1: [
    ['mirta', "Fammi vedere le mani. Vuote. Male. Tre mazzi di salicornia e due di sale, e ti insegno cos'è una cena.", 'Show me your hands. Empty. Not good. Three bunches of samphire and two of salt, and I will teach you what dinner is.'],
    ['mirta', "La salicornia sta sulla barena, a sud. Non strapparla: chiedile.", 'The samphire is on the marsh, south of here. Do not tear it: ask it.'],
    ['mirta', "E una bottiglia d'acqua di ghebo, dal canaletto in mezzo alla barena. Quando è a metà, che è viva.", 'And a bottle of creek water, from the little channel in the middle of the marsh. At half water, when it is alive.']
  ],
  mirta2: [
    ['mirta', 'Assaggia. Non parlare. Assaggia ancora.', 'Taste. Hush. Taste again.'],
    ['mirta', "La barena vuole l'acqua a metà due volte al giorno. Due sorsi. Con uno ha sete, con tre annega. Come noi col vino.", 'The marsh wants half water twice a day. Two sips. One and it is thirsty, three and it drowns. Like us with wine.'],
    ['mirta', "L'aceto lo tenevo in questa bottiglia qui. C'era dentro un foglio, l'ho messo ad asciugare e poi ho dimenticato di essere curiosa.", 'I kept my vinegar in this bottle. There was a paper inside, I hung it to dry and then forgot to be curious.'],
    ['nives', '"A metà la barca di Ettore si incagliò, e i vetri si ruppero. A metà il sale di Bruna si sciolse. Con una sola acqua li ho delusi tutti. N."', '"At half water Ettore\'s boat ran aground, and the glass broke. At half water Bruna\'s salt dissolved. With one single water I let everyone down. N."']
  ],
  vasco1: [
    ['vasco', "Lei è... tu sei il custode. Scusa. Non parlo molto, di notte. Di giorno non ci sono.", 'You are... you are the keeper. Forgive me. I do not talk much at night. By day I am not here.'],
    ['vasco', "Mi servirebbero quattro vetri di mare. Quelli del fondale. Li ha già levigati qualcun altro, io devo solo finire la frase.", 'I could use four pieces of sea glass. From the lagoon floor. Someone else has polished them already, I only have to finish the sentence.'],
    ['vasco', "E... se passi dietro al forno, lo sfiato è tappato dalla sabbia. Io non ci arrivo più, con la schiena.", 'And... if you go round the back of the kiln, the vent is blocked with sand. I cannot reach it any more, with this back.']
  ],
  vasco2: [
    ['vasco', 'Il verde è di bottiglia. Il blu è di farmacia. Questo... questo è mio. Di allora.', 'The green is from a bottle. The blue is from a chemist. This one... this one is mine. From back then.'],
    ['vasco', "Il forno di notte ha bisogno d'acqua nel canale. Mezza o alta, non importa. Bassa no: si crepa. Te lo dico piano, perché non sembri una pretesa.", 'At night the kiln needs water in the channel. Half or high, either will do. Not low: it cracks. I say it quietly, so it does not sound like a demand.'],
    ['vasco', "Una bottiglia non l'ho mai fusa. Aveva qualcosa da dire. Tieni.", 'There is one bottle I never melted. It had something to say. Here.'],
    ['nives', '"Il giorno dopo mi ringraziarono tutti per la prudenza. Tutti. È stato quello che non ho sopportato. N."', '"The next day they all thanked me for being careful. Every one of them. That was what I could not bear. N."']
  ],
  sale: [
    ['bruna', "Hai letto anche tu, allora. La sera dell'acqua a metà. Io ho sempre creduto che l'avesse chiesta Ettore.", 'So you have read them too. The evening of the half water. I always thought Ettore had asked for it.'],
    ['bruna', 'E lui avrà creduto che l\'avessi chiesta io. Diciannove anni. Che due teste.', 'And he must have thought it was me. Nineteen years. What a pair of blockheads.'],
    ['bruna', "Portagli questo sacchetto di sale. Non dire che è da parte mia. Lo capisce dal nodo.", 'Take him this bag of salt. Do not say it is from me. He will know from the knot.']
  ],
  saleDato: [
    ['ettore', 'Sale? Io non ho ordinato... Questo nodo. Questo nodo lo faceva nostro padre.', 'Salt? I never ordered... This knot. Our father tied it like this.'],
    ['ettore', "Le ho scritto ogni Natale. Diciannove lettere. Non le ho mai consegnate: sono il postino, e avevo paura della posta. Gliele porti tu?", 'I wrote to her every Christmas. Nineteen letters. I never delivered them: I am the postman, and I was afraid of the mail. Would you take them?']
  ],
  lettereDate: [
    ['bruna', "Diciannove. Tutte con l'indirizzo. Come se non sapesse dove abito.", 'Nineteen. All of them addressed. As if he did not know where I live.'],
    ['tu', 'Bruna ne apre una. Legge. Ride, una volta sola, come un tappo che salta.', 'Bruna opens one. Reads. Laughs, just once, like a cork popping.'],
    ['bruna', 'C\'è una strofa. Orribile. Stasera glielo dico di persona. Tu... grazie. E sono due.', 'There is a verse in it. Dreadful. I will tell him so in person tonight. You... thank you. That makes two.']
  ],
  ide2: [
    ['ide', 'Sei su sei. Allora lo sai anche tu, adesso: non è scappata da noi. È scappata dai nostri grazie.', 'Six out of six. So now you know too: she did not run from us. She ran from our thank-yous.'],
    ['ide', "E ti dico una cosa che non ho detto a nessuno. Di notte, a sud-ovest, c'è una lucina. Un'isola con intorno un anello di fango.", 'And I will tell you something I have told nobody. At night, to the south-west, there is a small light. An island with a ring of mud round it.'],
    ['ide', "Con l'acqua a metà non ci si arriva: troppo fango per la barca, troppo molle per i piedi. Per diciannove anni non ci si poteva arrivare. Capisci?", 'At half water you cannot get there: too much mud for a boat, too soft for feet. For nineteen years nobody could. Do you see?'],
    ['ide', "Ma con l'alta ci si passa sopra. Vai. Portale i miei saluti, e dille che le ho tenuto la sedia.", 'But at high water you can float right over. Go. Give her my regards, and tell her I kept her chair.']
  ],
  isola: [
    ['nives', "Una barca. Dunque l'acqua è alta. Dunque qualcuno ha avuto il coraggio di scontentare metà paese.", 'A boat. So the water is high. So somebody had the courage to disappoint half the village.'],
    ['nives', "Piacere, custode. Nives. Non sono mai andata lontano: tre colpi di remo e un anello di fango. Scelsi quest'isola perché con l'acqua a metà nessuno poteva venire.", 'Pleased to meet you, keeper. Nives. I never went far: a few strokes of the oar and a ring of mud. I chose this island because at half water nobody could come.'],
    ['nives', 'Per diciannove anni ho pensato di aver sbagliato acqua. Poi, l\'altra mattina, l\'ho vista scendere. E dopo risalire.', 'For nineteen years I thought I had chosen the wrong water. Then the other morning I saw it go down. And come up again.'],
    ['nives', "Non era sbagliata l'acqua. Era sbagliato sceglierne una sola, e sceglierla da sola.", 'The water was not wrong. It was wrong to choose only one, and to choose it alone.'],
    ['nives', "Quattro campane al giorno. Una per ognuna. Scrivete un patto sulla lavagna, tutti insieme: tu ormai sai cosa serve a ciascuno. Se tiene, vengo alla festa.", 'Four bells a day. One water for each. Write a pact on the board, all of you together: by now you know what everyone needs. If it holds, I will come to the party.']
  ],
  pattoOk: [
    ['tu', "Alta all'alba, bassa a mezzogiorno, mezza al vespro e nella notte. Leggete a voce alta. Nessuno dice grazie. Uno dopo l'altro, firmano.", 'High at dawn, low at noon, half at vespers and through the night. You read it aloud. Nobody says thank you. One after another, they sign.'],
    ['mirta', "Allora stanotte si mangia in piazza. Tutti. Non era una domanda.", 'Then tonight we eat in the square. Everyone. That was not a question.']
  ],
  festa: [
    ['tu', "Le lanterne di Vasco vanno sull'acqua a una a una. Qualcuno accorda qualcosa. Poi un remo, piano, dal buio.", "Vasco's lanterns go out on the water one by one. Someone is tuning something. Then an oar, slowly, out of the dark."],
    ['ide', 'Sei in ritardo.', 'You are late.'],
    ['nives', "C'era bassa marea.", 'The tide was out.'],
    ['tu', 'Ide spinge verso di lei una sedia. È la stessa di allora, si vede da quanto è lucida.', 'Ide pushes a chair towards her. It is the same one, you can tell by the shine.'],
    ['ettore', 'Ho una strofa nuova!', 'I have a new verse!'],
    ['bruna', "L'ho corretta io.", 'I corrected it.'],
    ['olmo', "Domanda 299: ma allora adesso di chi è la ruota?", 'Question 299: so whose wheel is it now?'],
    ['nives', 'Di chi la gira. E domani tocca a qualcun altro.', "Whoever is turning it. And tomorrow it is someone else's turn."],
    ['vasco', "Scusate. Volevo dire... è bello, qui, con la luce.", 'Excuse me. I wanted to say... it is nice here, with the light on.'],
    ['tu', "Da stanotte la ruota è di tutti: il paese segue il Patto, e tu puoi cambiarla quando vuoi. Nessuno conta più i giorni di acqua ferma.", 'From tonight the wheel belongs to everyone: the village keeps the Pact, and you can turn it whenever you like. Nobody counts the days of still water any more.']
  ],
  dono: [
    ['nives', 'Questo lo usavo per guardarvi. Adesso posso venire a vedere di persona. Tienilo tu.', 'I used this to watch you all. Now I can come and look for myself. You keep it.']
  ]
};

/** Replies when the pact does not hold: who objects and why. */
export const OBJECTIONS = {
  bruna: { it: "Bruna scuote il cappello: «A mezzogiorno così il sale non asciuga.»", en: 'Bruna shakes her hat: "The salt will not dry like that at noon."' },
  ettore: { it: "Ettore guarda la barca: «All'alba non passo gli argini.»", en: 'Ettore looks at his boat: "I cannot clear the banks at dawn."' },
  olmo: { it: 'Olmo alza la mano: «E io quando ci vado, sul fondale? Di giorno, dico.»', en: 'Olmo raises a hand: "And when do I get to see the bottom? In daytime, I mean."' },
  ide: { it: 'Ide non alza gli occhi dalla rete: «Al vespro non sentirei le canne.»', en: 'Ide does not look up from her net: "I would not hear the reeds at vespers."' },
  vasco: { it: 'Vasco tossisce: «Di notte... il forno... scusate.»', en: 'Vasco coughs: "At night... the kiln... sorry."' },
  mirta: { it: 'Mirta conta sulle dita: «Due sorsi al giorno. Io qui non ne vedo due.»', en: 'Mirta counts on her fingers: "Two sips a day. I do not see two here."' }
};
export const pactObjections = (p) => [
  p[1] !== 0 && 'bruna', p[0] !== 2 && 'ettore', !(p[0] === 0 || p[1] === 0 || p[2] === 0) && 'olmo',
  p[2] !== 1 && 'ide', p[3] === 0 && 'vasco', p.filter((l) => l === 1).length !== 2 && 'mirta'
].filter(Boolean);

/** What each resident asks for before handing over a bottle. */
export const ARCS = {
  bruna: { bring: { sale: 4 }, spot: 'paratoia', todo: ["Il sale c'è. Manca la paratoia: è lì, in fondo alle vasche. Finché resta aperta, l'acqua me lo rimangia.", 'The salt is there. The sluice board is not: over there, at the end of the pans. While it stays open, the water eats my salt.'] }, ettore: { bring: { rete: 2 } }, olmo: { draw: 3, must: 'fenicottero' },
  mirta: { bring: { erba: 3, sale: 2 }, spot: 'ghebo', todo: ["La roba c'è. Ma l'orto è a secco: prima libera il ghebo, qui in barena. Poi si cucina.", 'You have the lot. But the garden is dry: clear the creek first, here on the marsh. Then we cook.'],
    level: [1], say: ["Hai tutto? Bene. Ma si cucina con l'acqua a metà: la barena deve bere, prima di mangiare noi.", 'Got everything? Good. But we cook at half water: the marsh drinks before we eat.'] },
  vasco: { bring: { vetro: 4 }, spot: 'sfiato', todo: ["Il vetro va benissimo. È lo sfiato che... è tappato. Dietro al forno. Se lo liberi, accendo.", 'The glass is just right. It is the vent that... it is blocked. Behind the kiln. If you clear it, I will light up.'],
    level: [1, 2], say: ["Sono... sono proprio quelli. Ma il canale è vuoto, e senz'acqua il forno non lo accendo. Mezza, o alta. Quando puoi.", 'These are... these are the ones. But the channel is empty, and I will not light the kiln without water. Half, or high. When you can.'] }
};

/** Bottles needed before each resident brings the matter up: the story opens over several mornings. */
export const OPENS = { bruna: 1, olmo: 1, mirta: 2, ettore: 3, vasco: 4 };

/** Openers for small errands, one is picked for each request. {x} = what is asked. */
export const ERRANDS = {
  bring: {
    bruna: ['Mi serve {x}. Non chiedere perché. Va bene, chiedi: il tetto.', 'I need {x}. Do not ask why. Fine, ask: the roof.'],
    ettore: ['Se ti avanza {x}, ho un\'idea. Mirta dice che è una pessima idea, quindi è buona.', 'If you can spare {x}, I have an idea. Mirta says it is a terrible one, so it must be good.'],
    olmo: ['Per il mio esperimento ci vuole {x}. L\'esperimento è segreto anche a me.', 'My experiment needs {x}. It is so secret that I do not know what it is either.'],
    ide: ['Mi porteresti {x}? Ho le mani occupate e i piedi pure.', 'Would you bring me {x}? My hands are busy and so are my feet.'],
    vasco: ['Se capita... {x}. Senza fretta. Davvero.', 'If you happen to... {x}. No hurry. Really.'],
    mirta: ['{x}, e stasera si mangia bene. Senza, si mangia lo stesso.', '{x}, and tonight we eat well. Without it, we eat anyway.']
  },
  draw: {
    bruna: ['Disegnami questo: {x}. Per contarli bene devo sapere com\'è fatto.', 'Draw me this: {x}. To count them properly I need to know what one looks like.'],
    ettore: ['Mi serve un francobollo nuovo. Soggetto: {x}. Me lo disegni?', 'I need a new stamp. Subject: {x}. Would you draw it?'],
    olmo: ['{x}! Mi manca nel quaderno! Lo disegni tu, che non ti viene granchio?', '{x}! It is missing from my notebook! Will you draw it, since yours do not come out as crabs?'],
    ide: ['Non vedo più bene lontano. Portami un disegno: {x}.', 'I no longer see well at a distance. Bring me a drawing: {x}.'],
    vasco: ['Vorrei farlo in vetro. Questo: {x}. Ma di giorno dormo. Me lo disegneresti?', 'I would like to make one in glass. This: {x}. But I sleep by day. Would you draw it?'],
    mirta: ['Dicono che si è visto questo: {x}. Io ci credo se lo vedo su carta.', 'They say this was seen: {x}. I will believe it when I see it on paper.']
  },
  thanks: {
    bruna: ['Preciso. Tieni, un nodo.', 'Exactly right. Here, a knot.'], ettore: ['Magnifico! Te lo annodo con il nodo bello.', 'Splendid! I am tying you the fancy knot.'],
    olmo: ['Nodo! L\'ho fatto io, se si scioglie lo rifaccio.', 'A knot! I tied it myself, if it comes undone I will do it again.'], ide: ['Bravi quei piedi. Un nodo per ciascuno.', 'Good feet, those. One knot each.'],
    vasco: ['Oh. È... sì. Grazie. Il nodo è un po\' tiepido.', 'Oh. That is... yes. Thank you. The knot is a little warm.'], mirta: ['Ecco. Un nodo, e un pezzo di pane. Il pane è gratis.', 'There. A knot, and a piece of bread. The bread is free.']
  }
};
