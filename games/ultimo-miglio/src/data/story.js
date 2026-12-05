/* Story of Ultimo Miglio: people, chapters, missions and the logbook pages. */
import { curb } from '../sim/city.js';

export const PEOPLE = {
  nina: 'Nina', samira: 'Samira', oreste: 'Oreste', dario: 'Dario', ermanno: { it: 'Vigile Quagliotti', en: 'Officer Quagliotti' },
  vera: { it: 'Comandante Lanza', en: 'Captain Lanza' }, adele: { it: 'Nonna Adele', en: 'Grandma Adele' }
};

export const PLACES = {
  trattoria: curb(2, 6, 's', 0),
  garage: curb(1, 2, 's', -3),
  police: curb(4, 4, 's', 0),
  home: curb(3, 7, 's', 0),
  piazza: curb(3, 3, 'n', 0),
  market: curb(4, 2, 'n', 4),
  parkW: curb(2, 4, 'w', 0),
  school: curb(0, 4, 'e', -4),
  tower: curb(7, 3, 'w', 0),
  depot: curb(7, 8, 'n', 0),
  docks: curb(6, 0, 's', 2),
  villa: curb(0, 8, 'n', 3),
  club: { x: 398, z: 150 }
};
const P = PLACES;
const L = (who, it, en) => ({ who, it, en });

export const CHAPTERS = [
  { it: 'La sella', en: 'The saddle', vehicle: 'bike' },
  { it: 'Due tempi', en: 'Two strokes', vehicle: 'scooter' },
  { it: 'Quattro ruote', en: 'Four wheels', vehicle: 'car' },
  { it: 'Carico pesante', en: 'Heavy load', vehicle: 'van' },
  { it: 'Decollo', en: 'Take-off', vehicle: 'plane' },
  { it: 'L’ultimo miglio', en: 'The last mile', vehicle: 'plane' }
];

const go = (at, it, en, extra) => ({ type: 'go', at, it, en, r: 5, ...extra });

export const MISSIONS = [
  {
    chapter: 0, id: 'first', giver: 'samira', at: P.trattoria, pay: 12,
    it: 'La prima consegna', en: 'First delivery',
    intro: [
      L('samira', 'Hai una bici, due gambe e un sogno che costa. Io ho zuppe che si raffreddano. Affare?', 'You have a bike, two legs and an expensive dream. I have soup going cold. Deal?'),
      L('nina', 'Affare. Il brevetto di volo non si paga con i complimenti.', 'Deal. A pilot licence is not paid for with compliments.'),
      L('samira', 'Piazza del campanile, poi casa tua: tua nonna ha ordinato di nuovo.', 'The bell-tower square, then your house: your grandma ordered again.')
    ],
    steps: [go(P.piazza, 'Porta la zuppa in piazza', 'Take the soup to the square'), go(P.home, 'Consegna a nonna Adele', 'Deliver to Grandma Adele')],
    outro: [
      L('adele', 'La zuppa la so fare. Volevo vederti. Tieni: è il libretto di volo di tuo nonno Libero.', 'I can make soup. I wanted to see you. Here: your grandfather Libero’s flight log.'),
      L('nina', 'Mancano le ultime pagine.', 'The last pages are missing.'),
      L('adele', 'Le piegava ad aeroplanino e le lanciava dai tetti. Sono ancora in giro per Ponteviva.', 'He folded them into paper planes and threw them off rooftops. They are still around Ponteviva.')
    ]
  },
  {
    chapter: 0, id: 'lunch', giver: 'samira', at: P.trattoria, pay: 20, time: 150,
    it: 'Il giro di pranzo', en: 'The lunch round',
    intro: [L('samira', 'Tre ordini, una pausa pranzo. Pedala!', 'Three orders, one lunch break. Pedal!')],
    steps: [go(P.parkW, 'Ordine 1: il parco', 'Order 1: the park'), go(P.market, 'Ordine 2: il mercato', 'Order 2: the market'), go(P.school, 'Ordine 3: la scuola', 'Order 3: the school')],
    outro: [L('samira', 'Tutto caldo. Quasi tutto. Brava.', 'All still warm. Almost all. Nice work.')]
  },
  {
    chapter: 0, id: 'envelope', giver: 'oreste', at: P.garage, pay: 18,
    it: 'La busta a piedi', en: 'The envelope, on foot',
    intro: [
      L('oreste', 'Tu sei la nipote di Libero. Volavo con lui. Cioè: io riparavo, lui rompeva.', 'You are Libero’s granddaughter. I flew with him. I mean: I repaired, he broke.'),
      L('oreste', 'Porta questa busta alla fontana del parco. Là non si pedala: scendi con il tasto 🚶.', 'Take this envelope to the park fountain. No cycling there: get off with the 🚶 button.')
    ],
    steps: [go({ x: 100, z: 173 }, 'Scendi e vai alla fontana', 'Get off and walk to the fountain', { foot: true, r: 4 }), go(P.garage, 'Torna in officina', 'Go back to the garage')],
    outro: [
      L('oreste', 'Era la ricevuta del vecchio aereo di Libero. È smontato, a pezzi per tutta la città.', 'That was the receipt for Libero’s old plane. It was taken apart, bits all over town.'),
      L('oreste', 'Prima però ti serve un motore sotto il sedere. Ho uno scooter.', 'First, though, you need an engine under you. I have a scooter.')
    ]
  },
  {
    chapter: 1, id: 'rush', giver: 'samira', at: P.trattoria, pay: 35, time: 150,
    it: 'L’ora di punta', en: 'Rush hour',
    intro: [L('samira', 'Venerdì sera. Quattro focacce, quattro indirizzi.', 'Friday night. Four focaccias, four addresses.')],
    steps: [go(P.villa, 'La villa in fondo', 'The far villa'), go(P.police, 'Il comando dei vigili', 'The wardens’ station'), go(P.tower, 'I palazzi oltre il fiume', 'The towers across the river'), go(P.depot, 'Il deposito', 'The depot')],
    outro: [
      L('ermanno', 'Signorina. Ho misurato il suo scooter: 3 decibel di entusiasmo di troppo.', 'Miss. I have measured your scooter: 3 decibels of excess enthusiasm.'),
      L('nina', 'Ha ordinato una focaccia, agente.', 'You ordered a focaccia, officer.'),
      L('ermanno', 'La cosa non è collegata.', 'The two things are unrelated.')
    ]
  },
  {
    chapter: 1, id: 'race', giver: 'dario', at: P.market, pay: 45,
    it: 'La sfida di Dario', en: 'Dario’s challenge',
    intro: [
      L('dario', 'Questa zona è mia. Chi arriva primo al deposito se la tiene.', 'This patch is mine. First to the depot keeps it.'),
      L('nina', 'E se vinco io?', 'And if I win?'), L('dario', 'Non succede.', 'Not happening.')
    ],
    steps: [{ type: 'race', it: 'Batti Dario ai traguardi', en: 'Beat Dario through the gates', speed: 10.5, points: [P.piazza, P.tower, P.docks, P.depot] }],
    outro: [L('dario', 'Va bene, vola. Lo dicevo per scherzo, che volavi.', 'Fine, go and fly. I only meant it as a joke, that you would.')]
  },
  {
    chapter: 1, id: 'quiet', giver: 'oreste', at: P.garage, pay: 40, noWhistle: true,
    it: 'Senza fischietto', en: 'Not one whistle',
    intro: [L('oreste', 'Ritira le carte del motore al comando. Se Quagliotti fischia anche una volta, le sequestra.', 'Pick up the engine papers at the station. One whistle from Quagliotti and he keeps them.')],
    steps: [go(P.police, 'Ritira le carte (guida con calma)', 'Collect the papers (ride calmly)'), go(P.garage, 'Riportale a Oreste', 'Bring them to Oreste')],
    outro: [
      L('oreste', 'Immacolate. E tu hai messo da parte abbastanza per la patente.', 'Spotless. And you have saved enough for a driving licence.'),
      L('samira', 'Prendi la mia auto. Torna intera, o lavi piatti fino a Pasqua.', 'Take my car. Bring it back whole, or you wash dishes till Easter.')
    ]
  },
  {
    chapter: 2, id: 'cake', giver: 'samira', at: P.trattoria, pay: 60, fragile: true,
    it: 'La torta a tre piani', en: 'The three-tier cake',
    intro: [L('samira', 'È per gli ottant’anni di tua nonna. Una botta e diventa un budino.', 'For your grandma’s eightieth. One bump and it is pudding.')],
    steps: [go(P.tower, 'Ritira le candeline oltre il fiume', 'Fetch the candles across the river'), go(P.home, 'Porta la torta senza urti', 'Deliver the cake without bumps')],
    outro: [L('adele', 'Tre piani, tutti al loro posto. Libero guidava peggio.', 'Three tiers, all in place. Libero drove worse.')]
  },
  {
    chapter: 2, id: 'captain', giver: 'vera', at: P.piazza, pay: 80, time: 140,
    it: 'Un passaggio per la Comandante', en: 'A lift for the Captain',
    intro: [
      L('vera', 'Mi si è fermata l’auto. Aeroclub, e in fretta.', 'My car died. Aeroclub, and quickly.'),
      L('nina', 'Salga. Intanto mi spiega come si diventa pilota?', 'Get in. Meanwhile, how does one become a pilot?')
    ],
    steps: [go(P.club, 'Porta la Comandante all’aeroclub', 'Drive the Captain to the aeroclub', { r: 7 })],
    outro: [
      L('vera', 'Guidi guardando lontano. Si impara a volare così.', 'You drive looking far ahead. That is how flying is learnt.'),
      L('vera', 'Portami un aereo e le lezioni te le faccio a metà prezzo.', 'Bring me an aeroplane and your lessons are half price.')
    ]
  },
  {
    chapter: 2, id: 'parts', giver: 'oreste', at: P.garage, pay: 50,
    it: 'Le cassette sparse', en: 'Scattered boxes',
    intro: [L('oreste', 'Tre cassette di strumenti dell’aereo, sparse in giro. Dove serve, scendi a piedi.', 'Three boxes of cockpit instruments. Go on foot where you have to.')],
    steps: [
      { type: 'items', it: 'Recupera le tre cassette', en: 'Recover the three boxes', points: [{ x: 300, z: 92 }, { x: 175, z: 110 }, { x: 100, z: 187 }] },
      go(P.garage, 'Scarica in officina', 'Unload at the garage')
    ],
    outro: [L('oreste', 'Altimetro, bussola, orizzonte. Adesso i pezzi grossi. Prendi il furgone.', 'Altimeter, compass, horizon. Now the big parts. Take the van.')]
  },
  {
    chapter: 3, id: 'wing', giver: 'oreste', at: P.garage, pay: 90,
    it: 'Elica e ala', en: 'Propeller and wing',
    intro: [L('oreste', 'L’elica fa da attaccapanni in trattoria. L’ala è la tettoia di un magazzino. Non chiedere.', 'The propeller is a coat rack at the diner. The wing roofs a warehouse. Do not ask.')],
    steps: [
      go(P.trattoria, 'Ritira l’elica da Samira', 'Collect the propeller from Samira'),
      go(P.docks, 'Smonta la tettoia ai magazzini', 'Take the roof off at the warehouses'),
      go(P.club, 'Consegna tutto all’aeroclub', 'Deliver it all to the aeroclub', { r: 7 })
    ],
    outro: [L('vera', 'Un’ala vera. Un po’ arrugginita, ma vera.', 'A real wing. A bit rusty, but real.')]
  },
  {
    chapter: 3, id: 'engine', giver: 'dario', at: P.depot, pay: 100, fragile: true,
    it: 'Il motore in deposito', en: 'The engine in storage',
    intro: [
      L('dario', 'Ho trovato il motore. Qui lavoro di notte. Siamo soci, adesso?', 'I found your engine. I work nights here. Partners now?'),
      L('nina', 'Soci. Tu tieni la tua zona.', 'Partners. You keep your patch.')
    ],
    steps: [go(P.garage, 'Porta il motore in officina, piano', 'Take the engine to the garage, gently')],
    outro: [L('oreste', 'Gira. Tossisce, ma gira.', 'It turns. It coughs, but it turns.')]
  },
  {
    chapter: 3, id: 'chase', giver: 'oreste', at: P.garage, pay: 110,
    it: 'Il carico sospetto', en: 'The suspicious load',
    intro: [
      L('ermanno', 'Alt! Un furgone con un timone che sporge! Fermi tutti!', 'Halt! A van with a tail fin sticking out! Everybody stop!'),
      L('oreste', 'Il permesso è all’aeroclub. Seminalo, poi porta lì la coda.', 'The permit is at the aeroclub. Shake him off, then get the tail there.')
    ],
    steps: [{ type: 'lose', it: 'Semina i vigili', en: 'Lose the wardens' }, go(P.club, 'Porta la coda all’aeroclub', 'Take the tail to the aeroclub', { r: 7 })],
    outro: [
      L('vera', 'L’aereo è intero. Si chiama come l’aveva chiamato Libero: Adele.', 'The aeroplane is whole. It keeps the name Libero gave it: Adele.'),
      L('nina', 'Domani si vola.', 'Tomorrow we fly.')
    ]
  },
  {
    chapter: 4, id: 'takeoff', giver: 'vera', at: P.club, pay: 60,
    it: 'Primo volo', en: 'First flight',
    intro: [
      L('vera', 'Tieni il gas fino a 90, poi spingi la leva in su. Dolcemente.', 'Hold the throttle to 90, then push the stick up. Gently.'),
      L('vera', 'Su sale, giù scende, ai lati vira.', 'Up climbs, down descends, sideways turns.')
    ],
    steps: [{ type: 'takeoff', it: 'Decolla', en: 'Take off' }, { type: 'rings', it: 'Attraversa i cerchi', en: 'Fly through the rings', rings: [[450, 35, -60], [370, 45, -150], [240, 45, -120]] }],
    outro: [L('vera', 'Hai sorriso per tutto il tempo. È l’unico voto che do.', 'You smiled the whole way. That is the only mark I give.')]
  },
  {
    chapter: 4, id: 'river', giver: 'vera', at: P.club, pay: 90, time: 150,
    it: 'I cerchi sul fiume', en: 'Rings over the river',
    intro: [L('vera', 'Segui il fiume e gira intorno al campanile. Intorno, non dentro.', 'Follow the river and go around the bell tower. Around, not into.')],
    steps: [{ type: 'takeoff', it: 'Decolla', en: 'Take off' }, { type: 'rings', it: 'Il circuito del fiume', en: 'The river circuit', rings: [[450, 35, -40], [220, 32, 20], [220, 30, 180], [220, 36, 330], [100, 40, 300], [100, 45, 120]] }],
    outro: [L('adele', 'Ti ho vista dal balcone. Ho salutato con la tovaglia.', 'I saw you from the balcony. I waved the tablecloth.')]
  },
  {
    chapter: 4, id: 'landing', giver: 'vera', at: P.club, pay: 120,
    it: 'Rimettere le ruote a terra', en: 'Wheels back down',
    intro: [L('vera', 'Per il brevetto devi anche tornare: allineati alla pista, gas al minimo, scendi piano.', 'For the licence you must also come back: line up, ease the throttle, sink gently.')],
    steps: [
      { type: 'takeoff', it: 'Decolla', en: 'Take off' },
      { type: 'rings', it: 'Il circuito di atterraggio', en: 'The landing circuit', rings: [[450, 30, -80], [560, 35, 0], [560, 35, 380], [450, 26, 470], [450, 12, 365]] },
      { type: 'land', it: 'Atterra e fermati sulla pista', en: 'Land and stop on the runway', runway: 'home' }
    ],
    outro: [
      L('vera', 'Brevetto firmato. Pilota Ferraro.', 'Licence signed. Pilot Ferraro.'),
      L('dario', 'Ehi, pilota! Temporale su Colle Alto, la strada è franata.', 'Hey, pilot! Storm over Colle Alto, the road has collapsed.')
    ]
  },
  {
    chapter: 5, id: 'lastmile', giver: 'ermanno', at: P.club, pay: 250, storm: true,
    it: 'L’ultimo miglio', en: 'The last mile',
    intro: [
      L('ermanno', 'Mia madre vive a Colle Alto. Le sue medicine finiscono stasera. La strada non c’è più.', 'My mother lives in Colle Alto. Her medicine runs out tonight. The road is gone.'),
      L('ermanno', 'Le ho fatto trentadue multe, Ferraro. Non ho diritto di chiederlo.', 'I have given you thirty-two fines, Ferraro. I have no right to ask.'),
      L('nina', 'Io consegno. È il mio mestiere.', 'I deliver. It is what I do.')
    ],
    steps: [
      { type: 'takeoff', it: 'Decolla nel vento', en: 'Take off into the wind' },
      { type: 'rings', it: 'Supera le colline', en: 'Cross the hills', rings: [[450, 40, -80], [330, 60, -250], [200, 55, -430], [200, 40, -590]] },
      { type: 'land', it: 'Atterra a Colle Alto', en: 'Land at Colle Alto', runway: 'colle' }
    ],
    outro: [
      L('ermanno', 'Alla radio: «Le ha prese. Dice che sei troppo magra». Le multe… risultano smarrite.', 'On the radio: “She has them. She says you are too thin.” The fines… appear to be lost.'),
      L('adele', 'L’ultima pagina di tuo nonno diceva: «Si vola per arrivare da qualcuno».', 'Your grandfather’s last page said: “You fly to get to someone.”'),
      L('nina', 'Allora ero pilota già in bicicletta.', 'Then I was already a pilot on the bicycle.')
    ]
  }
];

export const LOGBOOK = [
  { it: 'Giorno 1. Oreste dice che l’aereo non volerà. L’aereo non lo ha sentito.', en: 'Day 1. Oreste says the plane will not fly. The plane did not hear him.' },
  { it: 'Giorno 19. Da quassù la trattoria sembra una pentola vera.', en: 'Day 19. From up here the diner looks like a real pot.' },
  { it: 'Giorno 40. Ho portato il pane a Colle Alto. Mi hanno pagato in formaggio.', en: 'Day 40. Flew bread to Colle Alto. Got paid in cheese.' },
  { it: 'Giorno 88. Adele ha detto sì. Ho fatto due giri intorno al campanile.', en: 'Day 88. Adele said yes. I circled the bell tower twice.' },
  { it: 'Giorno 301. Smonto l’aereo: arriva una bambina, e qualcuno deve restare a terra.', en: 'Day 301. Taking the plane apart: a baby is coming, and someone must stay on the ground.' },
  { it: 'Ultima pagina. Non si vola per andare via. Si vola per arrivare da qualcuno.', en: 'Last page. You do not fly to get away. You fly to get to someone.' }
];
