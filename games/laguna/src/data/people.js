import { FAR_PEOPLE, FAR_DOOR, FAR_LINES, MORE_LINES } from './farfolk.js';
import { MEMORY } from './bonds.js';
/**
 * The residents. day: where they are at each bell, with overrides by water level.
 *   [place, activity] ; place 'dentro' = indoors, not in the scene.
 * need: what each of them asks of the water. The final Pact has to respect all of them.
 */
export const PEOPLE = {
  bruna: {
    name: 'Bruna', role: { it: 'salinaia', en: 'salt raker' }, colour: '#b4472f', wish: [1, 0], likes: 'sale',
    day: [{ any: ['bruna', 'idle'] }, { 0: ['saline', 'rake'], 1: ['bruna', 'look'], 2: ['pozzo', 'idle'] }, { any: ['tavolo', 'sit'], 0: ['salineNord', 'rake'] }, { any: 'dentro' }],
    need: { it: 'A mezzogiorno acqua bassa: il sole deve asciugare il sale.', en: 'Low water at noon: the sun has to dry the salt.' }
  },
  ettore: {
    name: 'Ettore', role: { it: 'postino di barca', en: 'boat postman' }, colour: '#2f6f73', wish: [0, 2], likes: 'legno',
    day: [{ any: ['molo', 'idle'] }, { any: ['posta', 'idle'], 2: ['fornoRiva', 'idle'] }, { any: ['molo', 'sit'] }, { any: 'dentro' }],
    need: { it: "All'alba acqua alta: la barca della posta deve passare gli argini.", en: 'High water at dawn: the mail boat must clear the banks.' }
  },
  olmo: {
    name: 'Olmo', role: { it: 'dieci anni, domande', en: 'ten years old, questions' }, colour: '#e0a030', wish: [2, 0], likes: 'vetro',
    day: [{ any: ['olmo', 'idle'] }, { 0: ['relitto', 'gather'], 1: ['cannetoSud', 'look'], 2: ['moloAlto', 'sit'] }, { any: ['piazza', 'idle'], 0: ['gradini', 'gather'] }, { any: 'dentro' }],
    need: { it: 'Acqua bassa almeno una volta di giorno: di notte non può uscire.', en: 'Low water at least once in daylight: no going out at night.' }
  },
  ide: {
    name: 'Ide', role: { it: 'rammenda reti', en: 'net mender' }, colour: '#7a5c86', wish: [2, 1], likes: 'rete',
    day: [{ any: ['ide', 'mend'] }, { any: ['ide', 'mend'] }, { any: ['moloAlto', 'sit'] }, { any: ['ide', 'sit'] }],
    need: { it: 'Al vespro acqua a metà: è l\'ora in cui il canneto parla.', en: 'Half water at vespers: that is when the reeds talk.' }
  },
  vasco: {
    name: 'Vasco', role: { it: 'vetraio di notte', en: 'glassmaker by night' }, colour: '#3d4a63', wish: [3, 2], likes: 'canna',
    day: [{ any: 'dentro' }, { any: 'dentro' }, { any: ['fornoRiva', 'look'] }, { any: ['forno', 'rake'] }],
    need: { it: 'Di notte mai acqua bassa: il canale raffredda il forno.', en: 'Never low water at night: the channel cools the kiln.' }
  },
  mirta: {
    name: 'Mirta', role: { it: 'orto salato e cucina', en: 'salt garden and kitchen' }, colour: '#5c7a45', wish: [0, 1], likes: 'erba',
    day: [{ any: ['orto', 'gather'] }, { any: ['barena', 'gather'], 2: ['mirta', 'idle'] }, { any: ['mirta', 'idle'] }, { any: 'dentro' }],
    need: { it: "Acqua a metà due volte al giorno: la barena vuole bere a sorsi.", en: 'Half water twice a day: the marsh likes to drink in sips.' }
  },
  nives: {
    name: 'Nives', role: { it: 'custode di prima', en: 'the keeper before you' }, colour: '#58707f', wish: null, likes: null,
    day: [{ any: ['nives', 'idle'] }, { any: ['nives', 'sit'] }, { any: ['nives', 'look'] }, { any: ['nives', 'sit'] }],
    need: null
  },
  // the outer lagoon: they have their own water and do not sign the Pact
  dora: {
    name: 'Dora', role: { it: "maestra d'ascia", en: 'boatbuilder' }, colour: '#c0703a', wish: null, likes: 'legno',
    day: [{ any: ['squeroRiva', 'look'] }, { any: ['squero', 'hammer'] }, { any: ['squeroRiva', 'sit'] }, { any: 'dentro' }], need: null
  },
  zeno: {
    name: 'Zeno', role: { it: 'guardiano del faro', en: 'lighthouse keeper' }, colour: '#46628c', wish: null, likes: 'vetro',
    day: [{ any: ['faroCasa', 'sit'] }, { any: ['faro', 'look'] }, { any: ['faroCasa', 'idle'] }, { any: ['faro', 'look'] }], need: null
  },
  tosca: {
    name: 'Tosca', role: { it: 'api e cera', en: 'bees and wax' }, colour: '#b08a2c', wish: null, likes: 'fiore',
    day: [{ any: ['arnie', 'gather'] }, { any: ['chiostro', 'idle'] }, { any: ['convento', 'look'] }, { any: 'dentro' }], need: null
  }
};
Object.assign(PEOPLE, FAR_PEOPLE);
export const FOLK = Object.keys(PEOPLE), OUTER = ['dora', 'zeno', 'tosca', ...Object.keys(FAR_PEOPLE)];
/** The people of the village itself: they gather in the square for the feast. */
export const VILLAGE = FOLK.filter((k) => !OUTER.includes(k));
/** Door each one goes home to (a key of PLACES). */
export const DOOR = { bruna: 'piazza', ettore: 'posta', olmo: 'olmo', ide: 'ide', vasco: 'forno', mirta: 'mirta', nives: 'nives', dora: 'squero', zeno: 'faroCasa', tosca: 'chiostro', ...FAR_DOOR };
/** The six who sign the Pact. */
export const SIX = ['bruna', 'ettore', 'olmo', 'ide', 'vasco', 'mirta'];

/**
 * Small talk. c: conditions, all must hold (see sim/talk.js). The most specific unused line wins.
 */
export const LINES = {
  bruna: [
    { it: 'Se cerchi una chiacchierata lunga, il pozzo ascolta meglio.', en: "If you want a long chat, the well listens better." },
    { it: 'Ho contato le vasche. Sono dodici. Anche ieri.', en: 'I counted the pans. Twelve. Same as yesterday.' },
    { it: 'Il cappello è largo perché il sole è largo.', en: 'The hat is wide because the sun is wide.' },
    { c: { level: 0 }, it: 'Senti come scricchiola? È il fondo che si asciuga. Bel rumore.', en: 'Hear that crackle? The floor is drying. Good sound.' },
    { c: { level: 0, phase: 1 }, it: "Bassa a mezzogiorno. Così si lavora. Non ti ringrazio due volte, quindi ascolta bene: grazie.", en: 'Low water at noon. That is how you work. I only say it once, so listen: thank you.' },
    { c: { level: 2 }, it: 'Alta. Le mie vasche adesso sono laguna. Bello. Per i pesci.', en: 'High water. My pans are lagoon now. Lovely. For fish.' },
    { c: { level: 1 }, it: "Acqua a metà. Né sale né mare. L'ho vista per diciannove anni, so com'è fatta.", en: 'Half water. Neither salt nor sea. I looked at it for nineteen years, I know what it is.' },
    { c: { weather: 'pioggia' }, it: "Piove sul sale. È come se qualcuno ti cancellasse il quaderno.", en: 'Rain on the salt. Like somebody rubbing out your homework.' },
    { c: { weather: 'nebbia' }, it: 'Con la nebbia rastrello a memoria.', en: 'In fog I rake from memory.' },
    { c: { season: 1 }, it: "D'estate il sale fa il fiore, di notte, se non c'è vento. Dura un'ora. Non lo vendo.", en: 'In summer the salt blooms, at night, if there is no wind. It lasts an hour. That I do not sell.' },
    { c: { season: 3 }, it: "D'inverno il sale dorme. Io no.", en: 'In winter the salt sleeps. I do not.' },
    { c: { placed: 'sale' }, it: 'Hai fatto una piramide di sale. Storta. Lasciala storta, si vede che è tua.', en: 'You built a salt pyramid. Crooked. Leave it, that is how we know it is yours.' },
    { c: { placed: 'lampadasale' }, it: 'La lampada di sale piange quando è umido. Non preoccuparti: è fatta così, poi le passa.', en: 'The salt lamp weeps in damp weather. Do not worry, it gets over it.' },
    { c: { met: true }, it: "L'acqua di oggi l'avevo chiesta io. Non farci l'abitudine. Io non ce la faccio.", en: 'I asked for this water. Do not get used to it. I am trying not to.' },
    { c: { noflag: 'fratelli', aff: 2 }, it: 'Mio fratello canta. Le finestre le ho girate da quella parte apposta. Per controllare, dico.', en: 'My brother sings. I had my windows put on that side. To keep an eye on him, I mean.' },
    { c: { flag: 'fratelli' }, it: 'Ettore è venuto a cena. Ha cantato. Non ho chiuso la finestra.', en: 'Ettore came to dinner. He sang. I did not shut the window.' },
    { c: { step: 10 }, it: "Adesso a mezzogiorno l'acqua scende e nessuno deve chiederlo a nessuno. Mi manca un po' protestare.", en: 'Now the water goes down at noon and nobody has to ask. I rather miss complaining.' },
    { c: { aff: 4 }, it: "Ti ho messo da parte il primo rastrello che ho usato. È corto. Ero corta anch'io.", en: 'I kept my first rake for you. It is short. So was I.' },
    { c: { quest: 'fiorsale' }, it: 'Il fior di sale lo tengo in un barattolo. Non lo vendo. Lo guardo.', en: 'I keep the flower of salt in a jar. I do not sell it. I look at it.' },
    { c: { quest: 'suona' }, it: 'Cinque campane. Alla quinta mi giro dall\'altra parte. Ma la ascolto.', en: 'Five bells. At the fifth I roll over. But I listen.' }
  ],
  ettore: [
    { it: "Posta per te! No, scherzo. Però ho provato l'effetto e funziona.", en: 'Mail for you! No, I am joking. But I tested the feeling and it works.' },
    { it: "Oggi ho consegnato una cartolina senza indirizzo. L'ho data a chi aveva la faccia di aspettarla.", en: 'Today I delivered a postcard with no address. I gave it to whoever looked like they were waiting for one.' },
    { it: 'La strofa finisce con "remo", ma ho già usato "remo". Conosci altre parole?', en: 'The verse ends in "oar", but I already used "oar". Do you know any other words?' },
    { c: { level: 2 }, it: "Alta! Senti come fila! Con quest'acqua arrivo anche dove non mi hanno invitato.", en: 'High water! Feel her glide! With this I can reach places nobody invited me to.' },
    { c: { level: 2, phase: 0 }, it: "Alta all'alba. Hai idea? Ho finito il giro prima del caffè. Ora ho tutto un giorno e nessun piano.", en: 'High at dawn. Do you realise? I finished my round before coffee. I have a whole day and no plan.' },
    { c: { level: 0 }, it: "Bassa. La barca sta su un fianco come un cane al sole. Non la sveglio.", en: 'Low water. The boat is lying on her side like a dog in the sun. I will not wake her.' },
    { c: { level: 1 }, it: "A metà si va, ma con la chiglia che gratta. Lei non dice niente. Io la sento.", en: 'At half water we get by, with the keel scraping. She says nothing. I can tell.' },
    { c: { weather: 'vento' }, it: 'Con il vento le lettere vogliono andare per conto loro. Come dargli torto.', en: 'In this wind the letters want to go by themselves. Who can blame them.' },
    { c: { weather: 'nebbia' }, it: 'Nella nebbia canto, così so dove sono. E anche gli altri lo sanno, e si spostano.', en: 'In fog I sing so I know where I am. So does everyone else, and they move.' },
    { c: { weather: 'pioggia' }, it: "Le buste le tengo nel cappello. Il cappello lo tengo sotto la giacca. La testa si bagna, ma la testa non ha il francobollo.", en: 'I keep the letters in my hat, and the hat under my jacket. My head gets wet, but my head has no stamp on it.' },
    { c: { season: 0 }, it: 'In primavera arrivano i cataloghi di sementi. Mirta li legge come romanzi.', en: 'In spring the seed catalogues arrive. Mirta reads them like novels.' },
    { c: { placed: 'boa' }, it: 'Ho visto la boa! Ci sono girato intorno tre volte. Per la posta, eh.', en: 'I saw the buoy! I went round it three times. For the mail, of course.' },
    { c: { placed: 'panca' }, it: "Quella panca è alla distanza giusta da tutto. L'hai misurata o ti è venuta?", en: 'That bench is the right distance from everything. Did you measure it, or did it just happen?' },
    { c: { met: true }, it: "Hai girato la ruota per me! Cioè, per la posta. Cioè, per me.", en: 'You turned the wheel for me! I mean, for the mail. I mean, for me.' },
    { c: { noflag: 'fratelli', aff: 2 }, it: "Bruna non riceve posta. Io passo lo stesso davanti alla porta. Rallento, ecco.", en: 'Bruna never gets mail. I go past her door anyway. I slow down, that is all.' },
    { c: { flag: 'fratelli' }, it: 'Bruna mi ha corretto una strofa. Diciannove anni che la cantavo sbagliata e lei zitta!', en: 'Bruna corrected one of my verses. Nineteen years I sang it wrong and she never said!' },
    { c: { step: 10 }, it: "L'altro giorno ho portato una lettera a Nives. L'aveva scritta lei a se stessa per vedere se il servizio funziona.", en: 'I took Nives a letter the other day. She had written it to herself, to see if the service works.' },
    { c: { aff: 4 }, it: 'Una strofa parla di te. Non fa rima con niente, quindi è la migliore.', en: 'One verse is about you. It rhymes with nothing, so it is the best one.' },
    { c: { quest: 'posta' }, it: 'Il giro lungo! Zeno mi aspetta con l\'orologio in mano. Che uomo caloroso.', en: 'The long round! Zeno waits for me watch in hand. Such a warm man.' },
    { c: { flag: 'vela' }, it: 'Una vela rossa. Adesso ti vedono arrivare tutti. Io ho dovuto imparare a cantare.', en: 'A red sail. Now everyone can see you coming. I had to learn to sing.' }
  ],
  olmo: [
    { it: "Domanda numero 214: se l'acqua scende, dove va la parte che scende?", en: 'Question number 214: when the water goes down, where does the down part go?' },
    { it: 'Domanda 215: i granchi sanno che esiste il davanti?', en: 'Question 215: do crabs know there is such a thing as forwards?' },
    { it: "L'impermeabile è del papà. Ci cresco dentro. È come una casa, ma con le maniche.", en: "The raincoat is my dad's. I am growing into it. It is like a house, with sleeves." },
    { c: { level: 0 }, it: "È BASSA! Scusa. È bassa. Vieni, il fondo è pieno di cose che hanno perso i grandi.", en: 'IT IS LOW! Sorry. It is low. Come on, the bottom is full of things grown-ups lost.' },
    { c: { level: 2 }, it: "Con l'alta sto sul molo con i piedi dentro. I pesci pensano che siano due pesci brutti.", en: 'At high water I sit on the pier with my feet in. The fish think they are two ugly fish.' },
    { c: { level: 1 }, it: 'Mezza. Ide dice che è la più educata. Io preferisco quelle maleducate.', en: 'Half. Ide says it is the polite one. I like the rude ones.' },
    { c: { weather: 'pioggia' }, it: "Domanda 231: la pioggia che cade nel mare si sente arrivata o si sente persa?", en: 'Question 231: when rain falls in the sea, does it feel arrived or lost?' },
    { c: { weather: 'nebbia' }, it: "Oggi il paese finisce lì. No, lì. Si sposta se cammini.", en: 'Today the village ends there. No, there. It moves when you walk.' },
    { c: { season: 3 }, it: "D'inverno gli uccelli vanno in Africa. Domanda 240: gli africani lo sanno?", en: 'In winter the birds go to Africa. Question 240: has anybody told Africa?' },
    { c: { season: 1 }, it: 'Ho trovato una libellula che mi guardava. Ha ottantamila occhi piccoli. Mi sono pettinato.', en: 'I met a dragonfly that was looking at me. It has eighty thousand tiny eyes. I combed my hair.' },
    { c: { drew: 'granchio' }, it: 'Hai disegnato il granchio! Gli hai fatto il giusto numero di zampe? Io ne metto sempre una in più, per sicurezza.', en: 'You drew the crab! Did you get the legs right? I always add a spare one, to be safe.' },
    { c: { drew: 'lontra' }, it: "La LONTRA? Tu hai visto la LONTRA? Io le ho lasciato un biglietto.", en: 'The OTTER? You saw the OTTER? I left it a note.' },
    { c: { drew: 'medusa' }, it: "La medusa non ha il cervello. Domanda 252: allora chi decide?", en: 'Jellyfish have no brain. Question 252: so who decides?' },
    { c: { placed: 'posatoio' }, it: "Sul posatoio c'è venuto qualcuno! Non dico chi. Era di spalle.", en: 'Somebody came to the perch! I will not say who. It had its back turned.' },
    { c: { placed: 'banderuola' }, it: 'Il pesce banderuola guarda sempre dove va il vento. Io lo saluto quando si gira.', en: 'The weathervane fish always looks where the wind is going. I wave when it turns round.' },
    { c: { met: true }, it: "Hai scelto la mia acqua. Lo scrivo nel quaderno sotto \"giorni\".", en: 'You picked my water. I am writing it down under "days".' },
    { c: { step: 10 }, it: 'Nives ha risposto a undici domande. Alla dodicesima ha detto "non lo so". È la mia preferita.', en: 'Nives answered eleven questions. To the twelfth she said "I do not know". That one is my favourite.' },
    { c: { aff: 4 }, it: 'Domanda 300. Era importante, l\'ho tenuta per te: resti?', en: 'Question 300. An important one, I saved it for you: are you staying?' },
    { c: { quest: 'museo' }, it: 'Oggi il museo ha avuto quattro visitatori. Tre erano granchi.', en: 'The museum had four visitors today. Three were crabs.' },
    { c: { quest: 'suona' }, it: 'La quinta campana la aspetto sveglio. Poi mi addormento un secondo prima. Sempre.', en: 'I stay awake for the fifth bell. Then I fall asleep one second before. Every time.' }
  ],
  ide: [
    { it: 'Una rete è fatta quasi tutta di buchi. Il lavoro è decidere dove metterli.', en: 'A net is mostly holes. The work is deciding where they go.' },
    { it: 'Alla mia età si dimentica molto. Quasi sempre apposta.', en: 'At my age you forget a lot. Nearly always on purpose.' },
    { it: "Siediti. No, non serve che tu dica niente. Ecco, così va benissimo.", en: 'Sit down. No, you need not say anything. There, that is perfect.' },
    { c: { level: 0 }, it: "Con la bassa si vede tutto quello che abbiamo buttato. Fa bene, ogni tanto.", en: 'At low water you see everything we threw away. It does us good, now and then.' },
    { c: { level: 2 }, it: "L'alta copre tutto e pare che non sia successo niente. Riposante. Non dura.", en: 'High water covers everything as if nothing happened. Restful. It does not last.' },
    { c: { level: 1, phase: 2 }, it: 'Ascolta. Le canne. Con l\'acqua a metà parlano, e a quest\'ora hanno finito di litigare.', en: 'Listen. The reeds. At half water they talk, and by this hour they are done quarrelling.' },
    { c: { phase: 3 }, it: "Dormo poco. La notte è l'unica che non mi chiede di ricordare i nomi.", en: 'I sleep little. The night is the only one who never asks me to remember names.' },
    { c: { weather: 'nebbia' }, it: 'La nebbia rammenda il paese. Dopo si vede dove è cucito.', en: 'Fog mends the village. Afterwards you can see the stitches.' },
    { c: { weather: 'vento' }, it: 'Vento. Oggi le reti si annodano da sole, e male.', en: 'Wind. Today the nets knot themselves, and badly.' },
    { c: { season: 2 }, it: "D'autunno la barena diventa rossa. La gente viene, guarda e abbassa la voce.", en: 'In autumn the marsh turns red. People come, look, and lower their voices.' },
    { c: { placed: 'amaca' }, it: 'Un\'amaca è una rete che ha smesso di lavorare. Ti insegna più di me.', en: 'A hammock is a net that stopped working. It can teach you more than I can.' },
    { c: { placed: 'stendino' }, it: 'Hai teso le reti alla rovescia. Funziona lo stesso, sono di bocca buona.', en: 'You hung the nets the wrong way round. It still works, they are not fussy.' },
    { c: { met: true }, it: 'Bel vespro. Lo senti anche tu, si vede da come cammini.', en: 'A good evening. You feel it too, I can tell from how you walk.' },
    { c: { noflag: 'isola', aff: 3 }, it: 'Di notte, a sud, vedo una lucina. Il dottore dice che sono gli occhi. Il dottore non abita qui.', en: 'At night, to the south, I see a small light. The doctor says it is my eyes. The doctor does not live here.' },
    { c: { step: 10 }, it: "Con Nives giochiamo a carte. Bariamo tutt'e due, quindi è regolare.", en: 'Nives and I play cards. We both cheat, so it is fair.' },
    { c: { flag: 'fratelli' }, it: 'Bruna ed Ettore di nuovo a tavola insieme. Ho dovuto rifare i posti. Che bella fatica.', en: 'Bruna and Ettore at the same table again. I had to lay the places anew. What a lovely chore.' },
    { c: { aff: 4 }, it: "Sulla tua corda ci sono i miei nodi. Tirali quando non sai che fare: tengono.", en: 'Some of the knots on your cord are mine. Pull on them when you are lost: they hold.' },
    { c: { quest: 'suona' }, it: 'La sento tutte le notti e so che siamo tutti a casa. Prima contavo le finestre.', en: 'I hear it every night and I know we are all home. I used to count the windows.' },
    { c: { flag: 'vela' }, it: 'Ti ho visto passare con lo scialle di mia madre in cima all\'albero. Sarebbe stata insopportabile per una settimana.', en: 'I saw you go by with my mother\'s shawl at the top of the mast. She would have been unbearable for a week.' }
  ],
  vasco: [
    { it: "Buonasera. Attenzione: è caldo. Tutto. Anche quello che non sembra.", en: 'Good evening. Careful: it is hot. All of it. Even the things that do not look it.' },
    { it: 'Il vetro non è mai del tutto fermo. Mi fa compagnia.', en: 'Glass is never quite still. It is good company.' },
    { it: 'Di giorno ci sono troppe voci. Di notte ce n\'è una sola, e soffia.', en: 'There are too many voices by day. At night there is only one, and it blows.' },
    { c: { phase: 3, level: 2 }, it: "L'acqua arriva al muro del forno. Lo senti? Respira più piano.", en: 'The water is up to the kiln wall. Hear it? It breathes slower.' },
    { c: { phase: 3, level: 0 }, it: "Con il canale vuoto il forno scotta troppo. Stanotte faccio solo perline.", en: 'With the channel empty the kiln runs too hot. Only beads tonight.' },
    { c: { phase: 3, level: 1 }, it: "Mezza va bene. Il forno si accontenta. Io ho imparato da lui.", en: 'Half will do. The kiln is content with little. I learnt from it.' },
    { c: { phase: 2 }, it: "Mi sono alzato adesso. Il tramonto per me è un'alba che va all'indietro.", en: 'I have just got up. To me sunset is a dawn going backwards.' },
    { c: { weather: 'pioggia' }, it: 'La pioggia sul tetto del forno suona in la. Quasi sempre.', en: 'Rain on the kiln roof sounds like an A. Nearly always.' },
    { c: { season: 3 }, it: "D'inverno vengono in tanti a salutarmi. È per il forno. Va bene lo stesso.", en: 'In winter many people come to say hello. It is the kiln they want. I do not mind.' },
    { c: { placed: 'lanterna' }, it: 'Ho visto una lanterna accesa, di là. La riconosco: ha una bolla a sinistra. Grazie di averla messa fuori.', en: 'I saw a lantern lit, over there. I know it: there is a bubble on the left. Thank you for putting it out.' },
    { c: { placed: 'acchiappavento' }, it: "L'acchiappavento arriva fin qui, quando gira da nord. Accordato male. È giusto così.", en: 'The wind chime carries this far when the wind is northerly. Badly tuned. As it should be.' },
    { c: { placed: 'vetrata' }, it: 'La luce che passa dalla tua vetrata non è mia né tua. È questo il bello.', en: 'The light through your glass panel is neither mine nor yours. That is the point.' },
    { c: { met: true }, it: "Acqua buona, stanotte. Ho fatto un bicchiere dritto. Uno.", en: 'Good water tonight. I made a straight glass. One.' },
    { c: { step: 10 }, it: 'Nives ha voluto un bicchiere storto. Dice che quelli dritti li ha già visti.', en: 'Nives asked for a crooked glass. She says she has seen the straight ones.' },
    { c: { aff: 4 }, it: "Una volta ho provato a dormire di notte. Il silenzio faceva rumore. Adesso penso che potrei riprovare.", en: 'I once tried sleeping at night. The silence was loud. I think I could try again now.' },
    { c: { flag: 'faro' }, it: 'Il faro mi passa sul muro ogni ventidue secondi. Non conto più le ore. Conto lui.', en: 'The beam crosses my wall every twenty-two seconds. I no longer count the hours. I count that.' }
  ],
  mirta: [
    { it: 'Hai mangiato? Non era una domanda.', en: 'Have you eaten? That was not a question.' },
    { it: "Le persone si capiscono da cosa lasciano nel piatto. Bruna lascia il piatto pulito e la forchetta offesa.", en: 'You know people by what they leave on the plate. Bruna leaves a clean plate and an offended fork.' },
    { it: "L'orto salato è semplice: tutto quello che muore altrove, qui fa finta di niente.", en: 'A salt garden is simple: whatever dies elsewhere, here carries on as if nothing happened.' },
    { c: { level: 1 }, it: 'Mezza. La barena beve a sorsi, come una signora. Guardala.', en: 'Half water. The marsh is sipping, like a lady. Look at it.' },
    { c: { level: 2 }, it: "Troppa! Le mie piante stanno in apnea. Sono brave, ma non sono pesci.", en: 'Too much! My plants are holding their breath. They are good, but they are not fish.' },
    { c: { level: 0 }, it: "Secca. Va bene per un'ora. Per due comincio a parlare da sola, e poi mi rispondo.", en: 'Dry. Fine for an hour. After two I start talking to myself, and then I answer.' },
    { c: { season: 0 }, it: "In primavera la salicornia sa di mare e di erba tagliata. In giugno solo di mare. Sbrigati.", en: 'In spring samphire tastes of sea and cut grass. By June, only sea. Hurry up.' },
    { c: { season: 2 }, it: "È tutto rosso, di là. Le piante arrossiscono prima di addormentarsi. Beate loro.", en: 'It is all red out there. Plants blush before going to sleep. Lucky things.' },
    { c: { season: 3 }, it: "Zuppa. Domani zuppa. Dopodomani una cosa che si mangia col cucchiaio.", en: 'Soup. Tomorrow, soup. The day after, something you eat with a spoon.' },
    { c: { weather: 'pioggia' }, it: "Acqua dolce! Dal cielo! Gratis! Tira fuori tutti i secchi che hai.", en: 'Fresh water! From the sky! Free! Get out every bucket you own.' },
    { c: { weather: 'vento' }, it: 'Oggi l\'orto lo tengo giù con i sassi. E con le parole.', en: 'Today I am holding the garden down with stones. And with words.' },
    { c: { placed: 'vaso' }, it: 'Hai messo il limonio in vaso. Non annaffiarlo troppo: è abituato a cavarsela.', en: 'You potted the sea lavender. Do not water it too much: it is used to coping.' },
    { c: { placed: 'stufa' }, it: "Una stufa! Allora vengo a cena io da te. Porto tutto io. Anche la cena.", en: 'A stove! Then I am coming to yours for dinner. I will bring everything. Dinner too.' },
    { c: { placed: 'cassetta' }, it: 'Una cassetta di salicornia. Hai capito la cosa più importante: averne a portata di mano.', en: 'A box of samphire. You have grasped the main thing: always keep some within reach.' },
    { c: { met: true }, it: "Giusta, l'acqua. Giusta di sale, giusta di altezza. Stasera ti metto da parte la crosta.", en: 'The water is right. Right salt, right height. I will keep you the crust tonight.' },
    { c: { drew: 'testuggine' }, it: 'Hai disegnato la testuggine? È la mia. Cioè, io sono la sua.', en: 'You drew the terrapin? She is mine. That is, I am hers.' },
    { c: { step: 10 }, it: "Nives ha detto che la mia zuppa è cambiata. Diciannove anni per una critica. Mi mancava.", en: 'Nives says my soup has changed. Nineteen years for one bit of criticism. I had missed it.' },
    { c: { aff: 4 }, it: "A tavola adesso ho una sedia che è la tua. Non è che ci sia scritto. Però non ci si siede nessuno.", en: 'There is a chair at my table that is yours now. It is not written anywhere. But nobody else sits in it.' },
    { c: { quest: 'cena' }, it: 'Zeno mi ha chiesto la ricetta. Gliel\'ho data. Mi ha chiesto a che ora. A che ora! Una ricetta!', en: 'Zeno asked me for the recipe. I gave it to him. He asked what time. What time! A recipe!' }
  ],
  nives: [
    { it: 'Ho tenuto quella ruota per trent\'anni. Il segreto è che cigola. Se non cigola, preoccupati.', en: 'I kept that wheel for thirty years. The secret is that it creaks. If it stops creaking, worry.' },
    { it: 'Dicevo di sì a tutti. Sembrava gentilezza. Era paura con le buone maniere.', en: 'I said yes to everyone. It looked like kindness. It was fear with good manners.' },
    { it: 'Olmo mi ha chiesto se mi sono annoiata. Diciannove anni? Un martedì, sì.', en: 'Olmo asked if I was ever bored. In nineteen years? One Tuesday, yes.' },
    { c: { level: 2 }, it: "L'alta. L'aspettavo e la temevo. Adesso porta gente con la torta.", en: 'High water. I used to wait for it and dread it. Now it brings people with cake.' },
    { c: { level: 0 }, it: "Con la bassa il fango intorno all'isola fa le bolle. Chiacchiera più di Ettore.", en: 'At low water the mud round my island bubbles. It talks more than Ettore.' },
    { c: { level: 1 }, it: "La mezza. La mia vecchia bugia. Presa ogni tanto, però, è una buona acqua.", en: 'Half water. My old lie. Taken now and then, though, it is good water.' },
    { c: { phase: 3 }, it: 'La lucina la lascio accesa. Ide ci è affezionata, dice che le tiene compagnia agli occhi.', en: 'I leave the little light on. Ide is fond of it, she says it keeps her eyes company.' },
    { c: { placed: 'cannocchiale' }, it: "Il cannocchiale guardalo anche dalla parte sbagliata. Ogni tanto fa bene vedere le cose piccole.", en: 'Look through the wrong end of that spyglass too. It does you good to see things small.' }
  ],
  dora: [
    { it: "Una barca storta va dritta, se chi rema lo sa.", en: 'A crooked boat goes straight, if the rower knows it.' },
    { it: "Misuro tutto a palmi. I miei. Se la barca è per uno con le mani piccole, si arrangia.", en: 'I measure everything in hand spans. Mine. If the customer has small hands, tough.' },
    { it: "Il chiodo buono lo senti dal suono. Quello cattivo lo senti dal dito.", en: 'A good nail you can tell by the sound. A bad one you can tell by the thumb.' },
    { it: "Passami quello. No, quello. No, lascia, lo prendo io, ma apprezzo.", en: 'Pass me that. No, that. No, never mind, I will get it, but I appreciate it.' },
    { c: { level: 0 }, it: "Bassa! Tutte le mie barche sedute. Sembra una sala d'aspetto.", en: 'Low water! All my boats sitting down. It looks like a waiting room.' },
    { c: { level: 2 }, it: "Con l'alta lo scivolo se lo beve la laguna. Si vara senza spingere: è il giorno dei pigri.", en: 'At high water the lagoon drinks my slipway. You launch without pushing: a day for the lazy.' },
    { c: { weather: 'pioggia' }, it: "Il legno beve, si gonfia e chiude le fessure. Dovremmo prendere esempio.", en: 'Wood drinks, swells and closes its own cracks. We should take note.' },
    { c: { weather: 'vento' }, it: "Vento da vela. Se resti a terra oggi, ti tolgo il saluto fino a domani.", en: 'Sailing wind. Stay ashore today and I will not speak to you until tomorrow.' },
    { c: { flag: 'vela' }, it: "Come va la vela? Se tira a sinistra è colpa tua. Se tira a destra è colpa del vento.", en: 'How is the sail? If it pulls left, that is you. If it pulls right, that is the wind.' },
    { c: { quest: 'chiglie' }, it: "Ho letto i tre nomi a voce alta, stamattina. Lo scafo nuovo ha scricchiolato. Ascoltava.", en: 'I read the three names aloud this morning. The new hull creaked. It was listening.' },
    { c: { quest: 'cena' }, it: "Mirta mi ha dato il pane da portare via. Me lo sono mangiato in barca. Era lontana, la barca.", en: 'Mirta gave me bread to take home. I ate it in the boat. It is a long way, by boat.' },
    { c: { aff: 3 }, it: "Lo scafo sullo scivolo non è di nessuno. Lo faccio per vedere se mi viene. Se viene, ha il tuo nome a prua. Piccolo.", en: 'The hull on the slip is nobody\'s. I am building it to see if I can. If I can, it will have your name on the bow. Small.' }
  ],
  zeno: [
    { it: "Ore diverse dalle solite: visita. Lo annoto.", en: 'At an unusual hour: a visitor. I will make a note.' },
    { it: "Da qui si vede tutto. È il motivo per cui ci si sente poco.", en: 'From here you can see everything. That is why you hear so little.' },
    { it: "Ho contato i gradini del faro ogni giorno per dodici anni. Sono sempre novantasei. Un giorno novantasette: ero stanco.", en: 'I have counted the lighthouse steps every day for twelve years. Always ninety-six. Once, ninety-seven: I was tired.' },
    { it: "Il mare non è vuoto. È solo pieno di cose che non ti riguardano.", en: 'The sea is not empty. It is just full of things that do not concern you.' },
    { c: { level: 0 }, it: "Bassa. Il Lido cresce di quaranta metri. Lo scrivo a matita, tanto poi cambia.", en: 'Low water. The beach grows by forty metres. I write it in pencil, since it will change.' },
    { c: { level: 2 }, it: "Alta. La diga lavora. Se appoggi l'orecchio la senti pensare.", en: 'High water. The dam is working. Put your ear to it and you can hear it think.' },
    { c: { weather: 'nebbia' }, it: "Visibilità: la mia mano. Presenza della mano: confermata.", en: 'Visibility: my hand. Presence of hand: confirmed.' },
    { c: { phase: 3, noflag: 'faro' }, it: "Di notte salgo lo stesso. Il buio va sorvegliato quanto la luce.", en: 'I still go up at night. The dark needs watching as much as the light.' },
    { c: { phase: 3, flag: 'faro' }, it: "Ventidue secondi per giro. Quando passa sul forno, quel signore spegne e riaccende. Ci parliamo.", en: 'Twenty-two seconds a turn. When it passes the kiln, that gentleman switches off and on again. We talk.' },
    { c: { quest: 'censimento' }, it: "Alla voce \"animali\" ora c'è scritto sette. La guardo spesso. È una bella cifra.", en: 'Under "animals" it now says seven. I look at it often. It is a handsome figure.' },
    { c: { quest: 'cena' }, it: "Tre ore e venti di assenza. Al ritorno il faro c'era ancora. Sto rivalutando molte cose.", en: 'Three hours and twenty minutes away. When I got back the lighthouse was still here. I am reconsidering many things.' },
    { c: { aff: 3 }, it: "Ho aperto una colonna nuova nel registro. In alto c'è scritto \"visite del custode\". È la colonna che controllo per prima.", en: 'I opened a new column in the log. The heading is "keeper\'s visits". It is the one I check first.' }
  ],
  tosca: [
    { it: "Piano, piano. Non perché pungono: perché stanno raccontando.", en: 'Gently, gently. Not because they sting: because they are telling a story.' },
    { it: "Ero venuta qui per una settimana. Poi una regina ha sciamato e mi è sembrato scortese andare via.", en: 'I came here for one week. Then a queen swarmed and it seemed rude to leave.' },
    { it: "Alle api si dice tutto: chi nasce, chi parte, chi arriva. Tu eri nelle notizie di stamattina.", en: 'You tell bees everything: who is born, who leaves, who arrives. You were in this morning\'s news.' },
    { it: "Il rosmarino l'hanno piantato le suore. L'ho lasciato fare. Adesso comanda lui.", en: 'The nuns planted the rosemary. I let it get on with it. Now it is in charge.' },
    { c: { level: 0 }, it: "Con la bassa si sente l'odore del fondo. Alle ragazze non piace. A me sì: sa di verità.", en: 'At low water you can smell the bottom. The girls dislike it. I do not: it smells of truth.' },
    { c: { level: 2 }, it: "Con l'alta la mia isola diventa un cappello. Ci si sta bene, sotto un cappello.", en: 'At high water my island turns into a hat. It is nice, living under a hat.' },
    { c: { weather: 'pioggia' }, it: "Quando piove restano in casa e fanno le pulizie. Migliori di molti.", en: 'When it rains they stay in and clean the house. Better than most.' },
    { c: { season: 3 }, it: "D'inverno si stringono in una palla e a turno stanno al centro. Nessuno resta fuori due volte.", en: 'In winter they huddle in a ball and take turns in the middle. Nobody stays outside twice.' },
    { c: { quest: 'api' }, it: "Il miele di barena sa di viola e di sale. Come certe persone.", en: 'Marsh honey tastes of purple and salt. Like some people.' },
    { c: { quest: 'candele' }, it: "Ogni tanto le accendo io, adesso. Ho scoperto che la sedia ascoltava.", en: 'Now and then I light them myself. It turns out the chair was listening.' },
    { c: { quest: 'suona' }, it: "La quinta campana? Le api si fermano un secondo. Tutte. Poi riprendono.", en: 'The fifth bell? The bees stop for one second. All of them. Then they go on.' },
    { c: { aff: 3 }, it: "Le ragazze ti hanno dato un nome. Non si può dire a voce, ci vuole il sedere. Però è un bel nome.", en: 'The girls have given you a name. It cannot be said aloud, you need a behind for it. But it is a good name.' }
  ]
};
Object.assign(LINES, FAR_LINES);
for (const [k, L] of Object.entries(MORE_LINES)) LINES[k].push(...L);
for (const [k, L] of Object.entries(MEMORY)) LINES[k].push(...L); // always last: saves remember lines by number
