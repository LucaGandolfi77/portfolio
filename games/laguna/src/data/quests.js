/**
 * Missions after (and beside) the letters: a second chapter and twelve side missions, as data.
 * Stages, done in order:
 *   talk   who: one or more residents; bring: goods handed over; level / phase: when it can happen; scene
 *   spots  list: ids of SPOTS to visit with the action button, any order
 *   water  level the lagoon has to reach
 *   draw   count, must: drawings in the notebook
 *   place  k, n: things of that kind standing outdoors
 *   choose who: a decision taken with somebody; options: ids
 * `do` is the line shown to the player. Everything is saved by id, so entries may be added but not renamed.
 */
import { FAR_SPOTS, FAR_QUESTS, FAR_SCENES, FAR_OPTIONS } from './far.js';

export const SPOTS = {
  // first chapter: small jobs that go with the letters
  paratoia: { x: 21.4, z: -13.4, it: 'Paratoia', en: 'Pan gate', verb: 'fix', show: 'always', do: { it: 'Raddrizza la paratoia in cima alle saline, per Bruna.', en: 'Straighten the little gate at the top of the salt pans, for Bruna.' } },
  sfiato: { x: 28.6, z: 18.4, it: 'Sfiato del forno', en: 'Kiln vent', verb: 'fix', show: 'always', do: { it: 'Libera lo sfiato dietro al forno, per Vasco.', en: 'Clear the vent behind the kiln, for Vasco.' } },
  ghebo: { x: 3.4, z: 31.4, it: 'Acqua di ghebo', en: 'Creek water', verb: 'take', levels: [1], show: 'wanted', do: { it: "Con l'acqua a metà, prendi acqua di ghebo in mezzo alla barena, per Mirta.", en: 'At half water, take creek water from the middle of the marsh, for Mirta.' } },
  // the village below
  soglia: { x: 54.6, z: 12.6, it: 'Soglia incisa', en: 'Carved doorstep', verb: 'look', levels: [0], show: 'always', scene: 'q_soglia' },
  fonte: { x: 58.4, z: 18.4, it: 'Fontana di sotto', en: 'Drowned fountain', verb: 'look', levels: [0], show: 'none', scene: 'q_fonte' },
  torre: { x: 57.6, z: 7.6, it: 'Torre senza campana', en: 'Tower with no bell', verb: 'look', levels: [0], show: 'none', scene: 'q_torre' },
  lampada: { x: 51.4, z: -52.4, it: 'Lampada del faro', en: 'Lighthouse lamp', verb: 'light', phases: [3], show: 'none', scene: 'q_lampada' },
  fango: { x: -43, z: -6.4, it: 'Qualcosa nel fango', en: 'Something in the mud', verb: 'dig', levels: [0], show: 'none', scene: 'q_fango' },
  botti: { x: -43, z: -6.4, it: 'Campana nel fango', en: 'Bell in the mud', verb: 'tie', levels: [0], show: 'none', scene: 'q_botti' },
  traino: { x: -43, z: -6.4, it: 'Campana a galla', en: 'Floating bell', verb: 'tow', levels: [2], show: 'none', scene: 'q_traino' },
  // side missions
  fior1: { x: 23.4, z: -11.6, it: 'Fior di sale', en: 'Flower of salt', verb: 'take', levels: [0], phases: [2], show: 'wanted' },
  fior2: { x: 30.4, z: -5.4, it: 'Fior di sale', en: 'Flower of salt', verb: 'take', levels: [0], phases: [2], show: 'wanted' },
  fior3: { x: 35.4, z: -12, it: 'Fior di sale', en: 'Flower of salt', verb: 'take', levels: [0], phases: [2], show: 'wanted' },
  stivale: { x: -40, z: 19, it: 'Stivale spaiato', en: 'Odd boot', verb: 'take', levels: [0], show: 'wanted', scene: 'q_stivale' },
  grammofono: { x: 40, z: -30, it: 'Grammofono', en: 'Gramophone', verb: 'take', levels: [0], show: 'wanted', scene: 'q_grammofono' },
  ancora: { x: 34, z: 36, it: 'Ancora piccola', en: 'Small anchor', verb: 'take', levels: [0], show: 'wanted', scene: 'q_ancora' },
  bambola: { x: 62, z: 27, it: 'Marionetta', en: 'Puppet', verb: 'take', levels: [0], show: 'wanted', scene: 'q_bambola' },
  strappo1: { x: 44, z: 51.6, it: 'Rete strappata', en: 'Torn net', verb: 'mend', show: 'wanted' },
  strappo2: { x: 50.2, z: 54.4, it: 'Rete strappata', en: 'Torn net', verb: 'mend', show: 'wanted' },
  strappo3: { x: 50.9, z: 60, it: 'Rete strappata', en: 'Torn net', verb: 'mend', show: 'wanted' },
  bilancia: { x: 50.8, z: 58.6, it: 'Argano della bilancia', en: 'Lift-net winch', verb: 'lift', levels: [2], show: 'none', scene: 'q_bilancia' },
  tavola: { x: -4.2, z: 0.2, it: 'Tavola apparecchiata', en: 'Laid table', verb: 'serve', phases: [2], show: 'none', scene: 'q_tavola' },
  tacca0: { x: 10.4, z: 14.2, it: 'Tacca della bassa', en: 'Low-water notch', verb: 'look', levels: [0], show: 'always', scene: 'q_tacca0' },
  tacca1: { x: -38, z: 14, it: 'Tacca della mezza', en: 'Half-water notch', verb: 'look', levels: [1], show: 'always', scene: 'q_tacca1' },
  tacca2: { x: 36, z: -28.6, it: "Tacca dell'alta", en: 'High-water notch', verb: 'look', levels: [2], show: 'always', scene: 'q_tacca2' },
  arnia1: { x: -7, z: 25, it: 'Posto per un\'arnia', en: 'Spot for a hive', verb: 'put', levels: [0, 1], show: 'after' },
  arnia2: { x: 6, z: 32.6, it: 'Posto per un\'arnia', en: 'Spot for a hive', verb: 'put', levels: [0, 1], show: 'after' },
  arnia3: { x: 12.4, z: 26.6, it: 'Posto per un\'arnia', en: 'Spot for a hive', verb: 'put', levels: [0, 1], show: 'after' },
  cero1: { x: -59.4, z: -15.4, it: 'Candela del chiostro', en: 'Cloister candle', verb: 'light', phases: [3], show: 'always' },
  cero2: { x: -54.6, z: -16.4, it: 'Candela del chiostro', en: 'Cloister candle', verb: 'light', phases: [3], show: 'always' },
  cero3: { x: -58.4, z: -11.8, it: 'Candela del chiostro', en: 'Cloister candle', verb: 'light', phases: [3], show: 'always' },
  cero4: { x: -54.8, z: -10.6, it: 'Candela del chiostro', en: 'Cloister candle', verb: 'light', phases: [3], show: 'always' },
  chiglia1: { x: 15.8, z: 18.2, it: 'Nome sulla chiglia', en: 'Name on the keel', verb: 'look', levels: [0], show: 'none', scene: 'q_chiglia1' },
  chiglia2: { x: -28.6, z: 53.4, it: 'Nome sulla chiglia', en: 'Name on the keel', verb: 'look', levels: [0], show: 'none', scene: 'q_chiglia2' },
  chiglia3: { x: 43.2, z: -19.4, it: 'Nome sulla chiglia', en: 'Name on the keel', verb: 'look', levels: [0], show: 'none', scene: 'q_chiglia3' }
};
/** Where the great bell can hang at the end: the choice stays visible (and audible) for good. */
export const BELL_AT = { piazza: [-7.4, -8.4], faro: [50, -56.6], borgo: [57.6, 4.6] };

export const QUESTS = {
  /* ---------- second chapter: the fifth bell ---------- */
  quinta: {
    main: 1, who: 'olmo', need: { step: 10 }, it: 'La quinta campana', en: 'The fifth bell',
    about: { it: 'Di campane ce ne sono quattro. Di notte, però, se ne sente una quinta.', en: 'There are four bells. At night, though, you can hear a fifth.' }, start: 'q_quinta',
    stages: [
      { t: 'talk', who: ['ide'], scene: 'q_quintaIde', do: { it: 'Chiedi a Ide della campana che suona di notte.', en: 'Ask Ide about the bell that rings at night.' } },
      { t: 'spots', list: ['soglia', 'fonte', 'torre'], do: { it: "Con l'acqua bassa, esplora Borgo Sotto, a est del forno.", en: 'At low water, explore the Village Below, east of the kiln.' } },
      { t: 'talk', who: ['nives'], scene: 'q_quintaNives', do: { it: 'Racconta a Nives della torre vuota.', en: 'Tell Nives about the empty tower.' } }
    ], reward: { knots: 3 }
  },
  faro: {
    main: 1, who: 'zeno', need: { quest: 'quinta' }, it: 'Il faro spento', en: 'The dark lighthouse',
    about: { it: 'Il registro del faro sa dov\'è finita la campana. Ma si legge solo con la sua luce.', en: 'The lighthouse log knows where the bell went. But it can only be read by its own light.' }, start: 'q_faro',
    stages: [
      { t: 'talk', who: ['vasco'], bring: { vetro: 5, conchiglia: 3 }, scene: 'q_lente', do: { it: 'Porta a Vasco vetro di mare (5) e conchiglie (3) per una lente nuova.', en: 'Take Vasco sea glass (5) and shells (3) for a new lens.' }, wait: ['Per una lente ci vuole tanto vetro. E conchiglie, per lucidarlo. Sul Lido ce ne sono.', 'A lens takes a lot of glass. And shells to polish it. There are some on the Shell Beach.'] },
      { t: 'talk', who: ['zeno'], scene: 'q_lenteZeno', do: { it: 'Porta la lente a Zeno, al faro.', en: 'Take the lens to Zeno at the lighthouse.' } },
      { t: 'spots', list: ['lampada'], flag: 'faro', do: { it: 'Di notte, accendi la lampada del faro.', en: 'At night, light the lighthouse lamp.' } }
    ], reward: { knots: 3, like: { zeno: 5 } }
  },
  fango: {
    main: 1, who: 'tosca', need: { quest: 'faro' }, it: 'Quello che dorme nel fango', en: 'What sleeps in the mud',
    about: { it: "Quattrocento chili di bronzo. Nessuno in paese può alzarli. L'acqua sì.", en: 'Four hundred kilos of bronze. Nobody in the village can lift that. The water can.' }, start: 'q_tosca',
    stages: [
      { t: 'spots', list: ['fango'], do: { it: "Con l'acqua bassa, scava dove brillava il faro, a est dell'Isola delle Arnie.", en: 'At low water, dig where the beam glinted, east of the Isle of Hives.' } },
      { t: 'talk', who: ['dora'], bring: { legno: 5, rete: 2 }, scene: 'q_dora', do: { it: 'Porta a Dora legno (5) e reti (2) per fare quattro galleggianti.', en: 'Take Dora driftwood (5) and nets (2) to make four floats.' }, wait: ['Cinque legni, due reti. Senza, ti do solo consigli, e quelli affondano.', 'Five of wood, two of net. Without them I can only give advice, and advice sinks.'] },
      { t: 'spots', list: ['botti'], do: { it: "Con l'acqua bassa, lega i galleggianti alla campana.", en: 'At low water, tie the floats to the bell.' } },
      { t: 'water', level: 2, scene: 'q_sale', do: { it: "Ora lascia fare all'acqua: gira la ruota su Alta.", en: 'Now let the water do it: turn the wheel to High.' } },
      { t: 'spots', list: ['traino'], do: { it: 'La campana galleggia! Raggiungila in barca e agganciala.', en: 'The bell is afloat! Row out and hitch it up.' } }
    ], reward: { knots: 3, like: { tosca: 4, dora: 4 } }
  },
  suona: {
    main: 1, who: 'ide', need: { quest: 'fango' }, it: 'A chi suona', en: 'For whom it rings',
    about: { it: 'La campana è a galla. Adesso bisogna decidere dove appenderla.', en: 'The bell is afloat. Now somebody has to decide where it hangs.' }, start: 'q_suona',
    stages: [
      { t: 'talk', who: ['olmo', 'zeno', 'tosca'], scenes: { olmo: 'q_pareOlmo', zeno: 'q_pareZeno', tosca: 'q_pareTosca' }, do: { it: 'Chiedi un parere a Olmo, Zeno e Tosca.', en: 'Ask Olmo, Zeno and Tosca what they think.' } },
      { t: 'choose', who: ['ide'], options: ['piazza', 'faro', 'borgo'], ask: ['Allora, custode. Dove la appendiamo?', 'Well then, keeper. Where do we hang it?'], do: { it: 'Di\' a Ide dove deve stare la campana.', en: 'Tell Ide where the bell belongs.' } }
    ], end: 'q_fine', reward: { knots: 6, like: { ide: 4, olmo: 3 }, store: { conchigliera: 1 } }
  },
  /* ---------- side missions ---------- */
  posta: {
    who: 'ettore', need: { step: 5 }, it: 'Tre lettere in ritardo', en: 'Three late letters', about: { it: 'Tre lettere per la laguna di fuori, ferme da quando è ferma l\'acqua.', en: 'Three letters for the outer lagoon, stuck for as long as the water was.' }, start: 'q_posta',
    stages: [
      { t: 'talk', who: ['dora', 'zeno', 'tosca'], scenes: { dora: 'q_postaDora', zeno: 'q_postaZeno', tosca: 'q_postaTosca' }, do: { it: 'Consegna le lettere: Dora allo Squero (sud), Zeno al faro (nord-est), Tosca alle Arnie (ovest).', en: 'Deliver the letters: Dora at the Boatyard (south), Zeno at the lighthouse (north-east), Tosca at the Hives (west).' } },
      { t: 'talk', who: ['ettore'], scene: 'q_postaFine', flag: 'posta', do: { it: 'Torna da Ettore a dirgli com\'è andata.', en: 'Go back and tell Ettore how it went.' } }
    ], reward: { knots: 3, like: { ettore: 3 } }
  },
  vela: {
    who: 'dora', need: { step: 5 }, it: 'Una vela per la tua', en: 'A sail for yours', about: { it: 'La barca del custode va a remi e a pazienza. Dora ha finito la pazienza.', en: "The keeper's boat runs on oars and patience. Dora is out of patience." }, start: 'q_vela',
    stages: [
      { t: 'talk', who: ['dora'], bring: { legno: 4, canna: 4 }, scene: 'q_vela2', do: { it: "Porta a Dora legno (4) e canne (4) per l'albero.", en: 'Take Dora driftwood (4) and reeds (4) for the mast.' }, wait: ['Quattro legni e quattro canne. Le ho contate io, quindi sono quattro.', 'Four wood and four reeds. I did the counting, so it is four.'] },
      { t: 'talk', who: ['ide'], bring: { rete: 1 }, scene: 'q_vela3', do: { it: 'Porta una rete vecchia (1) a Ide: ne farà una vela.', en: 'Take an old net (1) to Ide: she will turn it into a sail.' }, wait: ['Una vela è una rete senza buchi. Portami la rete, ai buchi penso io.', 'A sail is a net without holes. Bring me the net, I will see to the holes.'] },
      { t: 'talk', who: ['dora'], scene: 'q_vela4', flag: 'vela', do: { it: 'Torna da Dora con la vela.', en: 'Take the sail back to Dora.' } }
    ], reward: { knots: 1, like: { dora: 5 } }
  },
  fiorsale: {
    who: 'bruna', need: { arc: 'bruna' }, it: 'Fior di sale', en: 'Flower of salt', about: { it: 'Una crosta sottile che nasce al vespro e muore al primo vento.', en: 'A thin crust born at vespers and gone with the first wind.' }, start: 'q_fior',
    stages: [
      { t: 'spots', list: ['fior1', 'fior2', 'fior3'], do: { it: "Al vespro, con l'acqua bassa, raccogli il fior di sale in tre vasche.", en: 'At vespers, at low water, gather flower of salt in three pans.' } },
      { t: 'talk', who: ['bruna'], scene: 'q_fior2', do: { it: 'Portalo a Bruna prima che si sciolga.', en: 'Take it to Bruna before it melts.' } }
    ], reward: { knots: 3, like: { bruna: 4 }, store: { lampadasale: 1 } }
  },
  museo: {
    who: 'olmo', need: { arc: 'olmo' }, it: 'Il museo delle cose perse', en: 'The museum of lost things', about: { it: 'Ingresso gratis. Uscita da concordare.', en: 'Free entry. Exit by arrangement.' }, start: 'q_museo',
    stages: [
      { t: 'spots', list: ['stivale', 'ancora', 'bambola', 'grammofono'], do: { it: "Con l'acqua bassa, trova quattro cose perse sui fondali lontani.", en: 'At low water, find four lost things on the far lagoon floor.' } },
      { t: 'talk', who: ['olmo'], scene: 'q_museo2', do: { it: 'Porta i pezzi al direttore del museo: Olmo.', en: 'Take the pieces to the museum director: Olmo.' } }
    ], reward: { knots: 4, like: { olmo: 5 }, store: { scaffale: 1 } }
  },
  rete: {
    who: 'ide', need: { bottles: 3 }, it: 'La rete grande', en: 'The great net', about: { it: 'A Valle Storta c\'è una rete larga come una casa. Ide sa che cosa ci è rimasto dentro.', en: 'At Crooked Valley there is a net as wide as a house. Ide knows what was left in it.' }, start: 'q_rete',
    stages: [
      { t: 'spots', list: ['strappo1', 'strappo2', 'strappo3'], do: { it: 'Ricuci tre strappi sulle passerelle di Valle Storta, a sud-est.', en: 'Mend three tears along the walkways of Crooked Valley, in the south-east.' } },
      { t: 'spots', list: ['bilancia'], do: { it: "Con l'acqua alta, gira l'argano e alza la rete.", en: 'At high water, turn the winch and lift the net.' } },
      { t: 'talk', who: ['ide'], scene: 'q_rete2', do: { it: 'Porta a Ide quello che hai pescato.', en: 'Take Ide what you caught.' } }
    ], reward: { knots: 3, like: { ide: 5 }, store: { amaca: 1 } }
  },
  lumi: {
    who: 'vasco', need: { arc: 'vasco' }, it: 'Lumi per chi rientra', en: 'Lights for the way home', about: { it: 'Vasco non esce di giorno. Ma gli piacerebbe che di notte ci si vedesse.', en: 'Vasco does not go out by day. But he would like people to see at night.' }, start: 'q_lumi', learn: ['lanterna'],
    stages: [
      { t: 'place', k: 'lanterna', n: 3, do: { it: 'Costruisci e posa tre lanterne di vetro all\'aperto.', en: 'Build and place three glass lanterns outdoors.' } },
      { t: 'talk', who: ['vasco'], phase: [3], scene: 'q_lumi2', do: { it: 'Di notte, invita Vasco a guardarle.', en: 'At night, invite Vasco to look at them.' }, wait: ['Di notte. Si vedono di notte. Scusa, è un difetto delle lanterne.', 'At night. They show at night. Sorry, lanterns are like that.'] }
    ], reward: { knots: 3, like: { vasco: 5 }, store: { vetrata: 1 } }
  },
  cena: {
    who: 'mirta', need: { arc: 'mirta', quest: 'posta' }, it: 'La cena lunga', en: 'The long dinner', about: { it: 'Una tavola, dieci sedie, tre che non vengono in paese da vent\'anni.', en: 'One table, ten chairs, three people who have not come to the village for twenty years.' }, start: 'q_cena',
    stages: [
      { t: 'talk', who: ['mirta'], bring: { erba: 3, miele: 2, sale: 2 }, scene: 'q_cena2', do: { it: 'Porta a Mirta salicornia (3), miele (2) e sale (2).', en: 'Take Mirta samphire (3), honey (2) and salt (2).' }, wait: ['Salicornia, miele, sale. In quest\'ordine nel piatto, in qualunque ordine nella borsa.', 'Samphire, honey, salt. In that order on the plate, in any order in your bag.'] },
      { t: 'talk', who: ['dora', 'zeno', 'tosca'], scenes: { dora: 'q_cenaDora', zeno: 'q_cenaZeno', tosca: 'q_cenaTosca' }, do: { it: 'Invita Dora, Zeno e Tosca.', en: 'Invite Dora, Zeno and Tosca.' } },
      { t: 'spots', list: ['tavola'], do: { it: 'Al vespro, servi in tavola, in piazza.', en: 'At vespers, serve dinner at the table in the square.' } }
    ], reward: { knots: 4, like: { mirta: 5, dora: 2, zeno: 2, tosca: 2 }, store: { stufa: 1 } }
  },
  tacche: {
    who: 'nives', need: { step: 10 }, it: 'Le tre tacche', en: 'The three notches', about: { it: 'Prima della ruota, il livello si leggeva sui pali. Qualcuno ci scriveva anche altro.', en: 'Before the wheel, people read the level off the posts. Some wrote other things there too.' }, start: 'q_tacche',
    stages: [
      { t: 'spots', list: ['tacca0', 'tacca1', 'tacca2'], do: { it: 'Trova le tre tacche: una si legge con la bassa, una con la mezza, una con l\'alta.', en: 'Find the three notches: one shows at low water, one at half, one at high.' } },
      { t: 'talk', who: ['nives'], scene: 'q_tacche2', do: { it: 'Racconta a Nives che cosa c\'era scritto.', en: 'Tell Nives what was written there.' } }
    ], reward: { knots: 4, like: { nives: 6 } }
  },
  censimento: {
    who: 'zeno', need: { step: 5 }, it: 'Il censimento', en: 'The census', about: { it: 'Zeno conta tutto quello che passa. Dodici anni di righe vuote alla voce "animali".', en: 'Zeno counts everything that goes by. Twelve years of blank lines under "animals".' }, start: 'q_censo',
    stages: [
      { t: 'draw', count: 7, must: ['delfino', 'stella'], do: { it: 'Disegna sette animali, fra cui un delfino (oltre la diga) e una stella marina (al Lido).', en: 'Draw seven animals, including a dolphin (beyond the dam) and a starfish (on Shell Beach).' } },
      { t: 'talk', who: ['zeno'], scene: 'q_censo2', do: { it: 'Fai vedere il quaderno a Zeno.', en: 'Show Zeno your notebook.' } }
    ], reward: { knots: 4, like: { zeno: 5 }, store: { posatoio: 1 } }
  },
  api: {
    who: 'tosca', need: { step: 5 }, it: 'Le api vanno al mare', en: 'The bees go to sea', about: { it: 'Il miele migliore viene dal limonio di barena. Le api però non sanno nuotare.', en: 'The best honey comes from sea lavender. Bees, however, cannot swim.' }, start: 'q_api',
    stages: [
      { t: 'talk', who: ['tosca'], bring: { fiore: 3 }, scene: 'q_api2', do: { it: 'Porta a Tosca tre mazzi di limonio dalla barena.', en: 'Take Tosca three bunches of sea lavender from the marsh.' }, wait: ['Tre mazzi di limonio. Le ragazze vogliono annusare prima di traslocare.', 'Three bunches of sea lavender. The girls want a sniff before they move house.'] },
      { t: 'spots', list: ['arnia1', 'arnia2', 'arnia3'], do: { it: "Con l'acqua bassa o mezza, sistema tre arnie sulla barena.", en: 'At low or half water, set three hives on the marsh.' } },
      { t: 'talk', who: ['tosca'], scene: 'q_api3', do: { it: 'Torna da Tosca.', en: 'Go back to Tosca.' } }
    ], reward: { knots: 2, like: { tosca: 5 }, inv: { miele: 3 }, learn: ['arnia'] }
  },
  candele: {
    who: 'tosca', need: { quest: 'api' }, it: 'Il chiostro di notte', en: 'The cloister at night', about: { it: 'Quattro candele, una per campana. Nessuno le accende da quando le suore se ne sono andate.', en: 'Four candles, one for each bell. Nobody has lit them since the nuns left.' }, start: 'q_candele',
    stages: [
      { t: 'spots', list: ['cero1', 'cero2', 'cero3', 'cero4'], do: { it: "Di notte, accendi le quattro candele sull'Isola delle Arnie.", en: 'At night, light the four candles on the Isle of Hives.' } },
      { t: 'talk', who: ['tosca'], scene: 'q_candele2', do: { it: 'La mattina dopo, parla con Tosca.', en: 'The next morning, talk to Tosca.' } }
    ], reward: { knots: 3, like: { tosca: 4 }, store: { arco: 1 } }
  },
  chiglie: {
    who: 'dora', need: { quest: 'vela' }, it: 'Nomi sulle chiglie', en: 'Names on the keels', about: { it: 'Tre barche sul fondo. Dora vuole sapere come si chiamavano.', en: 'Three boats on the bottom. Dora wants to know what they were called.' }, start: 'q_chiglie',
    stages: [
      { t: 'spots', list: ['chiglia1', 'chiglia2', 'chiglia3'], do: { it: "Con l'acqua bassa, leggi i nomi sui tre relitti: vicino al molo, a sud-ovest, a nord-est.", en: 'At low water, read the names on three wrecks: near the pier, south-west, north-east.' } },
      { t: 'talk', who: ['dora'], scene: 'q_chiglie2', do: { it: 'Riferisci i nomi a Dora.', en: 'Tell Dora the names.' } }
    ], reward: { knots: 3, like: { dora: 5 }, store: { altalena: 1 } }
  }
};
Object.assign(QUESTS, FAR_QUESTS); Object.assign(SPOTS, FAR_SPOTS);
const all = Object.keys(QUESTS);
/** Chapters two and three; the village missions; the small jobs that live inside a mission: { mission: [ids] }. */
export const MAIN = all.filter((k) => QUESTS[k].main === 1), MAIN3 = all.filter((k) => QUESTS[k].main === 2), SIDE = all.filter((k) => !QUESTS[k].main && !QUESTS[k].sub), SUBS = {};
for (const k of all) if (QUESTS[k].sub) (SUBS[QUESTS[k].sub] ||= []).push(k);

/** The first chapter seen as missions, for the notebook: [title, from step, done when this step is reached]. */
export const CHAPTER1 = [
  { it: "L'acqua ferma", en: 'Still water', from: 'arrivo', to: 'relitto' }, { it: 'Sei bottiglie', en: 'Six bottles', from: 'relitto', to: 'isola' },
  { it: "L'isola nel fango", en: 'The island in the mud', from: 'isola', to: 'patto' }, { it: "Il Patto dell'acqua", en: 'The Water Pact', from: 'patto', to: 'dopo' }
];

/** [speaker, it, en], as in story.js */
export const QSCENES = {
  q_quinta: [
    ['olmo', 'Domanda 301, urgente. Quante campane ci sono in un giorno?', 'Question 301, urgent. How many bells are there in a day?'],
    ['olmo', "Quattro! Lo sanno tutti! Allora perché stanotte ne ho contate cinque?", 'Four! Everybody knows that! So why did I count five last night?'],
    ['olmo', "La quinta è piano piano, e viene da sotto. Nonna Ide ha fatto finta di dormire. Lei non dorme MAI.", 'The fifth is very, very quiet, and it comes from below. Granny Ide pretended to be asleep. She is NEVER asleep.']
  ],
  q_quintaIde: [
    ['ide', 'La senti anche tu. Allora non sono le mie orecchie. Peccato, speravo di sì.', 'You hear it too. So it is not my ears. Pity, I was hoping it was.'],
    ['ide', "Prima di questo paese ce n'era un altro, più basso. A est, dopo il forno. Mia nonna ci era nata. Lo chiamavano solo \"casa\".", 'Before this village there was another one, lower down. To the east, past the kiln. My grandmother was born there. They just called it "home".'],
    ['ide', "Un anno l'acqua salì e non scese più. Presero le porte, le pentole e i nomi, e vennero qui. Noi diciamo Borgo Sotto, quando lo diciamo.", 'One year the water rose and did not go down again. They took the doors, the pots and the names, and came here. We call it the Village Below, when we call it anything.'],
    ['ide', "Vai a vederlo, con la bassa. E togliti il cappello. Io lo farei.", 'Go and see it, at low water. And take your hat off. I would.']
  ],
  q_soglia: [
    ['tu', "Sulla soglia di pietra ci sono dei nomi, uno per ogni bambino, all'altezza che aveva. L'ultimo arriva al ginocchio.", 'There are names on the stone doorstep, one for each child, carved at the height they were. The last comes up to your knee.'],
    ['tu', 'Accanto, una mano piccola ha inciso: "torno".', 'Next to it a small hand has carved: "back soon".']
  ],
  q_fonte: [
    ['tu', 'La fontana ha quattro bocche e quattro tacche: alba, mezzogiorno, vespro, notte. Sotto, consumata dalle dita, una quinta.', 'The fountain has four spouts and four notches: dawn, noon, vespers, night. Below them, worn by fingers, a fifth.'],
    ['tu', 'Vicino alla quinta c\'è scritto: "per chi manca".', 'Beside the fifth is written: "for whoever is missing".']
  ],
  q_torre: [
    ['tu', 'La torre è in piedi, coperta di cozze fino a metà. In alto si vede la trave, con i segni delle corde. La campana non c\'è.', 'The tower still stands, mussels halfway up. At the top you can see the beam, with rope marks. There is no bell.'],
    ['tu', "Non è caduta: è stata calata, con cura. Qualcuno voleva portarla via.", 'It did not fall: it was lowered, carefully. Somebody meant to take it away.']
  ],
  q_quintaNives: [
    ['nives', "La quinta tacca. Per chi manca. Sì. La suonava il custode, a metà della notte, così chi era ancora in acqua sapeva da che parte era casa.", 'The fifth notch. For whoever is missing. Yes. The keeper rang it in the middle of the night, so that anyone still out on the water knew which way was home.'],
    ['nives', "La sera del trasloco la caricarono su una barca. La barca non arrivò. L'acqua era torbida e nessuno ebbe cuore di cercare. O nessuno lo disse.", 'On the night of the move they loaded it on a boat. The boat never arrived. The water was cloudy and nobody had the heart to look. Or nobody said so.'],
    ['nives', "C'è uno che scrive tutto: il guardiano del faro. Zeno, a nord-est, oltre la diga. Il suo registro è più vecchio di me. Non è facile.", 'There is someone who writes everything down: the lighthouse man. Zeno, to the north-east, beyond the dam. His log is older than I am. Not easily done.']
  ],
  q_faro: [
    ['zeno', 'Ore undici e quattro: arrivo del custode. Un momento che lo scrivo.', 'Eleven oh four: arrival of the keeper. One moment while I write that down.'],
    ['zeno', "La campana di Borgo Sotto? Certo che è nel registro. Il mio bisnonno lo scriveva con un inchiostro suo, per non farlo leggere al vento. Si vede solo con la luce del faro.", 'The bell of the Village Below? Of course it is in the log. My great-grandfather wrote with an ink of his own, so the wind could not read it. It only shows in the light of the lamp.'],
    ['zeno', "Il guaio è che la lampada è spenta da dodici anni. La lente è rotta. L'ho segnalato. A me stesso, sono io l'ufficio.", 'The trouble is that the lamp has been dark for twelve years. The lens is broken. I reported it. To myself: I am the office.'],
    ['zeno', "C'è un vetraio, dicono, che lavora di notte. Anch'io lavoro di notte. In dodici anni non ci siamo mai incontrati.", 'They say there is a glassmaker who works at night. So do I. In twelve years we have never met.']
  ],
  q_lente: [
    ['vasco', 'Una lente. Per il faro. Io... l\'ho visto spegnersi, quel faro. Ho pensato: ecco, adesso sono solo io, con la luce accesa.', 'A lens. For the lighthouse. I... saw it go out. I thought: well, now I am the only one with a light on.'],
    ['tu', "Vasco lavora senza parlare. Il vetro di mare diventa un occhio grande, verde ai bordi. Lo lucida con polvere di conchiglia, a lungo.", 'Vasco works without speaking. The sea glass becomes one great eye, green at the edges. He polishes it with powdered shell, for a long time.'],
    ['vasco', "C'è una bolla, qui a sinistra. Non è un errore. È la firma. Digli... digli che lo saluto ogni notte.", 'There is a bubble, here on the left. It is not a mistake. It is the signature. Tell him... tell him I say good night to him every night.']
  ],
  q_lenteZeno: [
    ['zeno', 'Con la bolla a sinistra. Annotato.', 'With the bubble on the left. Noted.'],
    ['zeno', 'Mi saluta ogni notte? Io... anch\'io. Quel puntino arancione a sud. Lo scrivevo nel registro: "Forno acceso. Tutto bene".', 'He says good night to me every night? I... so do I. That small orange dot to the south. I wrote it in the log: "Kiln lit. All well."'],
    ['zeno', "La lente è a posto. Accendila tu, stanotte: io ho le mani che tremano. Per l'umidità.", 'The lens is in. You light it, tonight: my hands are shaking. It is the damp.']
  ],
  q_lampada: [
    ['tu', 'La fiamma prende. La lente la raccoglie e la butta lontano: un braccio di luce che gira sulla laguna, piano, come chi cerca qualcuno.', 'The flame takes. The lens gathers it and throws it far out: an arm of light turning over the lagoon, slowly, like someone searching.'],
    ['zeno', "Ecco la pagina! \"Notte. Barca con campana. Passa la diga. Bassa. Vira a ovest. Più niente.\"", 'There is the page! "Night. Boat with bell. Passes the dam. Low water. Turns west. Nothing more."'],
    ['tu', "Il raggio passa a ovest e qualcosa, nel fango, risponde con un lampo giallo. Vicino all'Isola delle Arnie.", 'The beam crosses the west, and something in the mud answers with a yellow flash. Near the Isle of Hives.'],
    ['zeno', "Laggiù c'è Tosca, con le sue api. Lei le cose le sente prima di vederle.", 'Tosca is over there, with her bees. She hears things before she sees them.']
  ],
  q_tosca: [
    ['tosca', "Zitto un attimo. No, non tu, lui. Ecco. Adesso puoi parlare.", 'Hush a moment. No, not you, him. There. Now you can speak.'],
    ['tosca', "La campana? Ma io la sento tutte le notti! Quando l'acqua si muove le entra sotto e la dondola. Credevo la sentissero tutti. Le api la sentono.", 'The bell? But I hear it every night! When the water moves it gets underneath and rocks it. I thought everyone could. The bees can.'],
    ['tosca', "Finché l'acqua era ferma taceva. Hai ricominciato a girare la ruota, e lei ha ricominciato a suonare. L'hai svegliata tu, sai.", 'While the water was still, it was silent. You started turning the wheel, and it started ringing. You woke it, you know.'],
    ['tosca', "Sta di là, a est della mia riva. Con la bassa ci si arriva a piedi. Porta qualcosa per scavare. Le mani vanno bene.", 'It is over there, east of my shore. At low water you can walk. Bring something to dig with. Hands will do.']
  ],
  q_fango: [
    ['tu', "Sotto un palmo di fango c'è il bronzo, freddo e liscio. Scavi fino al bordo. È più alta di Olmo.", 'Under a hand of mud there is bronze, cold and smooth. You dig down to the rim. It is taller than Olmo.'],
    ['tu', 'Corre una scritta tutto intorno: "SUONO PER CHI MANCA, FINCHÉ TORNA".', 'An inscription runs all the way round: "I RING FOR WHOEVER IS MISSING, UNTIL THEY RETURN".'],
    ['tu', "Provi a spingerla. Non si muove di un capello. Ci vorrebbero venti persone. O una maestra d'ascia: Dora, allo Squero.", 'You try pushing. It does not move a hair. It would take twenty people. Or a boatbuilder: Dora, at the Boatyard.']
  ],
  q_dora: [
    ['dora', "Quattrocento chili? E tu volevi alzarli con la schiena? La schiena serve per dormirci sopra!", 'Four hundred kilos? And you meant to lift that with your back? Backs are for sleeping on!'],
    ['dora', "Mio nonno alzava le barche così: con la bassa ci leghi le botti, poi vai a pranzo. L'acqua sale, le botti vogliono salire, la barca viene su. Il lavoro lo fa la laguna. Tu fai il pranzo.", 'My grandfather raised boats like this: at low water you tie barrels to them, then you go to lunch. The water rises, the barrels want to rise, the boat comes up. The lagoon does the work. You do the lunch.'],
    ['tu', 'In un\'ora Dora fa quattro galleggianti con il legno e le reti. Li prova tutti sedendocisi sopra.', 'Within the hour Dora makes four floats out of the wood and nets. She tests every one by sitting on it.']
  ],
  q_botti: [
    ['tu', 'Quattro galleggianti, quattro nodi: quello di Ide, quello di Bruna, quello di Dora. Il quarto è tuo.', "Four floats, four knots: Ide's, Bruna's, Dora's. The fourth is your own."],
    ['tu', "Adesso tocca all'acqua.", 'Now it is up to the water.']
  ],
  q_sale: [
    ['tu', "L'acqua sale. Le corde si tendono, scricchiolano. Il fango non vuole mollare. Poi fa un rumore come un bacio, e la campana viene su.", 'The water rises. The ropes tighten and creak. The mud does not want to let go. Then it makes a sound like a kiss, and the bell comes up.'],
    ['tu', 'Dondola tra i galleggianti e suona una volta, da sola. In tutta la laguna la gente si ferma.', 'It rocks between the floats and rings once, by itself. All over the lagoon, people stop.']
  ],
  q_traino: [
    ['tu', "Agganci la corda alla poppa e remi. Pesa come una domanda, ma viene. Quando arrivi al molo ci sono già tutti.", 'You hitch the rope to the stern and row. It is as heavy as a question, but it follows. By the time you reach the pier, everyone is there.'],
    ['ettore', "Pacco voluminoso. Chi firma?", 'Bulky parcel. Who is signing for it?']
  ],
  q_suona: [
    ['ide', "Mia nonna la descriveva così bene che la riconosco. Ha una botta sul bordo: fu mio zio, con un sasso. Aveva sei anni.", 'My grandmother described it so well that I recognise it. There is a dent in the rim: that was my uncle, with a stone. He was six.'],
    ['ide', "Tutti hanno un\'idea su dove metterla, e ognuno pensa che sia l\'unica. Senti Olmo, Zeno e Tosca. Poi vieni a dirmi cosa hai deciso.", 'Everyone has an idea where to put it, and each thinks theirs is the only one. Hear out Olmo, Zeno and Tosca. Then come and tell me what you have decided.'],
    ['ide', 'Tu, sì. Uno solo non deve decidere l\'acqua. Ma una campana, qualcuno deve pur appenderla.', 'You, yes. Nobody should decide the water alone. But somebody does have to hang a bell.']
  ],
  q_pareOlmo: [
    ['olmo', "In PIAZZA! Così la suono io! Cioè, la suoniamo a turno. Cioè, io un po' di più.", 'In the SQUARE! So I can ring it! I mean, we take turns. I mean, a bit more for me.'],
    ['olmo', "Però sul serio: chi manca torna in piazza, no? È lì che uno torna.", 'But seriously: when people come back, they come back to the square, right? That is where you come back to.']
  ],
  q_pareZeno: [
    ['zeno', 'Al faro. Dal punto di vista acustico non c\'è discussione: ho fatto un grafico.', 'At the lighthouse. Acoustically there is no contest: I made a chart.'],
    ['zeno', "Chi si perde, si perde in mare. Una luce si vede solo se si guarda. Una campana la senti anche se hai smesso di guardare.", 'People who get lost get lost at sea. You see a light only if you are looking. A bell you hear even when you have given up looking.']
  ],
  q_pareTosca: [
    ['tosca', "A casa sua, a Borgo Sotto. Nella torre. L'acqua la dondolerà, e suonerà quando vuole lei.", 'In its own home, in the Village Below. In the tower. The water will rock it, and it will ring when it likes.'],
    ['tosca', "Dicono: ma lì non c'è più nessuno. Appunto. È la campana di chi manca.", 'They say: but nobody is there any more. Exactly. It is the bell for whoever is missing.']
  ],
  q_fine: [
    ['tu', "Ci vogliono tutte le corde del paese e tutte le mani della laguna. Dora comanda, Ettore canta il tempo, Bruna gli dice che è sbagliato.", 'It takes every rope in the village and every hand in the lagoon. Dora gives the orders, Ettore sings the time, Bruna tells him it is wrong.'],
    ['tu', "A metà della notte, la quinta campana suona. Non piano, e non da sotto.", 'In the middle of the night the fifth bell rings. Not softly, and not from below.'],
    ['ide', '"Finché torna". Mia nonna diceva: non è triste, è un appuntamento.', '"Until they return." My grandmother used to say: it is not sad, it is an appointment.'],
    ['olmo', 'Domanda 302: allora adesso le campane sono cinque?', 'Question 302: so are there five bells now?'],
    ['nives', 'Quattro per l\'acqua. Una per noi.', 'Four for the water. One for us.']
  ],
  q_posta: [
    ['ettore', "Ascolta, adesso che l'acqua si muove. Ho tre lettere per la laguna di fuori. Sono... un po' in ritardo.", 'Listen, now that the water moves again. I have three letters for the outer lagoon. They are... a little late.'],
    ['ettore', "Con l'acqua a metà la mia barca non passava. Così le ho tenute qui. All'asciutto. Per diciannove anni.", 'At half water my boat could not get through. So I kept them here. Dry. For nineteen years.'],
    ['ettore', "Dora allo Squero, dritto a sud del molo. Zeno al faro, a nord-est: passa dalla porta nella diga. Tosca all'Isola delle Arnie, a ovest dopo le canne. Io ci andrei, ma mi vergogno.", 'Dora at the Boatyard, straight south from the pier. Zeno at the lighthouse, north-east: go through the gate in the dam. Tosca on the Isle of Hives, west past the reeds. I would go myself, but I am ashamed.']
  ],
  q_postaDora: [
    ['dora', 'Posta? A me? Qui la posta non arriva da quando avevo tutti i denti!', 'Mail? For me? No mail has come here since I had all my teeth!'],
    ['dora', '"Il preventivo per la sua barca è scaduto." Ah! Diciannove anni fa! Ma io quella barca l\'ho finita lo stesso. Chi sei, il custode? Hai le braccia da remo e la barca da vasca da bagno.', '"The quote for your boat has expired." Ha! Nineteen years ago! And I finished that boat anyway. Who are you, the keeper? You have rowing arms and a bathtub for a boat.']
  ],
  q_postaZeno: [
    ['zeno', 'Una lettera. Timbro di diciannove anni fa. Ritardo: diciannove anni. Rientra nella norma.', 'A letter. Postmarked nineteen years ago. Delay: nineteen years. Within tolerance.'],
    ['zeno', '"La informiamo che il faro sarà presto automatico." Presto. Bene. Allora continuo ancora un po\'.', '"We inform you that the lighthouse will soon be automatic." Soon. Good. Then I will carry on a while longer.']
  ],
  q_postaTosca: [
    ['tosca', "Dammi, dammi. No, non aprirla tu, che le api poi vogliono sapere tutto.", 'Give it here. No, do not open it, or the bees will want to know everything.'],
    ['tosca', '"Le suore torneranno a primavera." Ah. Ne sono passate un po\', di primavere. Va bene: vorrà dire che le aspettiamo con il miele.', '"The nuns will be back in spring." Ah. Quite a few springs have gone by. Never mind: we shall wait for them with honey.']
  ],
  q_postaFine: [
    ['ettore', 'E? Erano arrabbiati?', 'Well? Were they angry?'],
    ['ettore', "No? Neanche un po'? Zeno ha detto \"nella norma\"? Quell'uomo è un poeta.", 'No? Not even a little? Zeno said "within tolerance"? That man is a poet.'],
    ['ettore', "Senti: rimetto in piedi il giro lungo. Ai pontili con la bandierina ocra la mia barca ti porta da uno all'altro. Solo quelli che hai già visto, e solo se l'acqua lo permette. Biglietto: nessuno.", 'Listen: I am bringing back the long round. At landings with an ochre flag my boat will take you from one to another. Only those you have already seen, and only if the water allows it. Fare: none.']
  ],
  q_vela: [
    ['dora', "Ti ho visto arrivare. Ho fatto in tempo a pranzare, sparecchiare e invecchiare.", 'I saw you coming. I had time for lunch, the washing-up and growing old.'],
    ['dora', "Ti ci vuole una vela. Quattro legni e quattro canne buone, e l'albero te lo faccio io. La tela è un altro discorso: per quella ci vuole una con le mani d'oro. Ce l'avete, in paese.", 'You need a sail. Four pieces of wood and four good reeds, and I will make you the mast. The cloth is another matter: for that you need golden hands. You have a pair in the village.']
  ],
  q_vela2: [
    ['dora', "Senti com'è dritto. Se lo picchi fa una nota. È un re. Gli alberi buoni fanno re.", 'Feel how straight. Knock on it and it gives a note. That is a D. Good masts give a D.'],
    ['dora', "Adesso porta una rete a Ide. Dille che te la manda Dora, e che le devo ancora una sedia.", 'Now take a net to Ide. Tell her Dora sent you, and that I still owe her a chair.']
  ],
  q_vela3: [
    ['ide', "Dora. Mi deve una sedia dal millenovecento e qualcosa.", 'Dora. She has owed me a chair since nineteen something.'],
    ['ide', "Una vela è una rete che ha imparato a trattenere. Ecco. Il rosso è un avanzo dello scialle di mia madre: si vede da lontano.", 'A sail is a net that has learnt to hold on. There. The red is left over from my mother\'s shawl: you can see it from afar.']
  ],
  q_vela4: [
    ['dora', "Rosso! Quella donna non ha mai fatto una cosa discreta in vita sua. Bellissima.", 'Red! That woman never did a discreet thing in her life. Beautiful.'],
    ['dora', 'Monta, monta. Con questa ci metti metà del tempo, e arrivi con la faccia di uno che ha capito qualcosa.', 'Up it goes. With this you will take half the time, and arrive looking like someone who has understood something.']
  ],
  q_fior: [
    ['bruna', "Il sale lo sanno fare tutti. Il fior di sale lo fa solo la sera.", 'Anyone can make salt. Flower of salt is made only by the evening.'],
    ['bruna', "Al vespro, acqua bassa. Tre vasche: una crosta che brilla rosa. Si prende con due dita. Se respiri forte, è già sparita.", 'Vespers, low water. Three pans: a crust that shines pink. You take it with two fingers. Breathe too hard and it is gone.']
  ],
  q_fior2: [
    ['bruna', 'Mostra. Non soffiare.', 'Show me. Do not blow.'],
    ['bruna', "Ventun anni che lavoro qui, e la prima volta l'ho calpestato. Tu no. Tieni questa lampada: è fatta con il primo blocco che ho tagliato. Piange un po'. Come tutti.", 'Twenty-one years I have worked here, and the first time I stepped on it. You did not. Take this lamp: it is made from the first block I ever cut. It weeps a little. Like everyone.']
  ],
  q_museo: [
    ['olmo', "Ho aperto un museo! Ha già un pezzo. È una pigna. Non so come sia arrivata qui, quindi è un mistero, quindi vale.", 'I opened a museum! It already has one piece. It is a pine cone. I do not know how it got here, so it is a mystery, so it counts.'],
    ['olmo', 'Servono altri quattro pezzi. Cose perse, dal fondo, ma lontano: i fondali vicini li ho finiti. Io non posso, ho il limite del molo.', 'I need four more pieces. Lost things, from the bottom, but far away: I have finished the near bits. I cannot go, I have a pier limit.'],
    ['olmo', "Uno a ovest prima degli aironi, uno sotto il forno, uno dietro Borgo Sotto, uno vicino alla diga. Li ho visti luccicare con il cannocchiale di... non importa di chi.", 'One in the west before the herons, one below the kiln, one behind the Village Below, one near the dam. I saw them glint through the spyglass of... never mind whose.']
  ],
  q_stivale: [['tu', 'Uno stivale sinistro. Dentro ci abitava un granchio, che si trasferisce senza protestare.', 'A left boot. A crab was living in it, and moves out without complaint.']],
  q_ancora: [['tu', "Un'ancora lunga un palmo. O era di una barca molto piccola, o di qualcuno molto prudente.", 'An anchor the length of your hand. Either it belonged to a very small boat, or to someone very careful.']],
  q_bambola: [['tu', 'Una marionetta di legno senza fili. Ha la faccia di chi stava per dire una cosa.', 'A wooden puppet with no strings. It has the face of someone about to say something.']],
  q_grammofono: [['tu', 'Un grammofono. Nella tromba c\'è un nido di anguilla. Giri la manovella: fa una bolla.', 'A gramophone. There is an eel\'s nest in the horn. You turn the handle: it makes a bubble.']],
  q_museo2: [
    ['olmo', 'OH. Oh. Oh! No aspetta, un direttore non urla. Oh.', 'OH. Oh. Oh! No, wait, a director does not shout. Oh.'],
    ['olmo', "Lo stivale è il SINISTRO! Il destro è in casa di Ettore! Lo usa per i fiori! Domanda 260: glielo diciamo?", 'The boot is the LEFT one! The right one is at Ettore\'s! He keeps flowers in it! Question 260: do we tell him?'],
    ['olmo', "La marionetta la metto davanti, così guarda chi entra. Le ho messo nome Domani. Questo scaffale è doppio, prendilo tu: anche tu trovi cose.", 'The puppet goes in front, to see who comes in. I named it Tomorrow. I have two of these shelves, take one: you find things too.']
  ],
  q_rete: [
    ['ide', "A Valle Storta, a sud-est, c'è una rete grande appesa a quattro pali. La bilancia. L'ho cucita io con mio marito. Litigando.", 'At Crooked Valley, to the south-east, there is a big net hung from four poles. A lift net. My husband and I sewed it. Quarrelling.'],
    ['ide', "Sarà piena di strappi. Ricuciscili: tieni ago e filo, i buchi li sai già riconoscere. Poi, con l'alta, girale l'argano. Vediamo se tiene ancora.", 'It must be full of tears by now. Mend them: here is needle and thread, you know a hole when you see one. Then, at high water, turn the winch. Let us see if it still holds.']
  ],
  q_bilancia: [
    ['tu', "L'argano geme, la rete sale gocciolando come una nuvola. Dentro ci sono due cefali offesi e una scatola di latta.", 'The winch groans and the net rises, dripping like a cloud. Inside there are two offended mullet and a tin box.'],
    ['tu', 'I cefali tornano a casa. La scatola è legata con il nodo di Ide.', "The mullet go home. The box is tied with Ide's knot."]
  ],
  q_rete2: [
    ['ide', 'La scatola dei bottoni. Gliela tirai dietro. Un martedì. Non mi ricordo nemmeno perché.', 'The button box. I threw it at him. On a Tuesday. I do not even remember why.'],
    ['ide', "Il giorno dopo ne arrivò una uguale. Disse che l'aveva trovata. Bugiardo. L'aveva comprata a terra, remando tutta la notte.", 'The next day another just like it turned up. He said he had found it. Liar. He had bought it on the mainland, rowing all night.'],
    ['ide', "Adesso ne ho due. Prendi l'amaca, era la nostra. È larga: chi litiga dorme ai bordi.", 'Now I have two. Take the hammock, it was ours. It is wide: people who quarrel sleep at the edges.']
  ],
  q_lumi: [
    ['vasco', "Pensavo... la gente di notte rientra al buio. Io li sento inciampare. Non dico niente, ma li sento.", 'I was thinking... people come home in the dark. I hear them stumble. I say nothing, but I hear them.'],
    ['vasco', "Se ti insegno a fare una lanterna, ne metteresti tre in giro? Dove vuoi tu. Dove inciampi tu.", 'If I teach you to make a lantern, would you put three of them around? Wherever you like. Wherever you stumble.']
  ],
  q_lumi2: [
    ['vasco', "Si vedono da qui. Tre. Sembrano... finestre di case dove non ho ancora bussato.", 'You can see them from here. Three. They look like... windows of houses where I have not knocked yet.'],
    ['vasco', "Ieri Mirta mi ha portato la zuppa di notte. Ha detto: \"adesso ci si vede\". È rimasta un'ora. Ho parlato io, per venti minuti. Di vetro. Non si è addormentata.", 'Yesterday Mirta brought me soup at night. She said: "now one can see". She stayed an hour. I talked for twenty minutes. About glass. She did not fall asleep.']
  ],
  q_cena: [
    ['mirta', "Ho contato le sedie. Sono dieci. Ho contato noi. Siamo otto con te. Una tavola con due sedie vuote è una tavola offesa.", 'I counted the chairs. Ten. I counted us. Eight with you. A table with empty chairs is an offended table.'],
    ['mirta', "Quelli di fuori: Dora, Zeno, Tosca. Sì, fanno undici. Qualcuno starà stretto: è così che si diventa amici.", 'The ones from outside: Dora, Zeno, Tosca. Yes, that makes eleven. Someone will be squeezed: that is how friends are made.'],
    ['mirta', "Mi servono salicornia, sale e miele. Il miele lo trovi solo da Tosca, sulla sua isola.", 'I need samphire, salt and honey. Honey you will find only at Tosca\'s, on her island.']
  ],
  q_cena2: [
    ['mirta', "Bene. Adesso esci dalla mia cucina e va' a invitarli. Non dire \"se vi va\". Di' \"alle sette\".", 'Good. Now get out of my kitchen and go and invite them. Do not say "if you feel like it". Say "at seven".']
  ],
  q_cenaDora: [['dora', "Cena? In piazza? Con le tovaglie? Mi lavo le mani. Tutt'e due!", 'Dinner? In the square? With tablecloths? I shall wash my hands. Both of them!']],
  q_cenaZeno: [['zeno', "Dovrei lasciare il faro per tre ore e venti. Non è mai successo. Lo scrivo... ecco. Adesso è successo.", 'I would have to leave the lighthouse for three hours and twenty minutes. It has never happened. I write it down... there. Now it has happened.']],
  q_cenaTosca: [['tosca', "Vengo, vengo. Le ragazze restano a casa, in piazza si emozionano. Porto le candele di cera. Profumano di luglio.", 'I am coming. The girls stay at home, squares get them excited. I will bring beeswax candles. They smell of July.']],
  q_tavola: [
    ['mirta', 'Seduti. Tutti. Non era una domanda.', 'Sit. All of you. That was not a question.'],
    ['tu', "Dora racconta di una barca nata al contrario. Zeno annota le portate. Tosca versa il miele sul sale, e per un po' nessuno parla.", 'Dora tells of a boat that was born backwards. Zeno logs the courses. Tosca pours honey over salt, and for a while nobody speaks.'],
    ['zeno', 'Ore venti e dodici. Il registro dice: "tutto bene". Sottolineato.', 'Eight twelve in the evening. The log says: "all well". Underlined.'],
    ['mirta', "Undici persone, dieci sedie. Hai visto? Nessuno si è alzato per primo.", 'Eleven people, ten chairs. Did you see? Nobody got up first.']
  ],
  q_tacche: [
    ['nives', "Prima della ruota si andava a occhio. Un custode, tanti anni fa, incise tre tacche: la bassa, la mezza, l'alta. E accanto a ognuna una frase.", 'Before the wheel we went by eye. A keeper, many years ago, carved three notches: low, half and high. And beside each one, a sentence.'],
    ['nives', "In trent'anni ne ho lette due. La terza non l'ho mai trovata. Una è vicino al relitto del molo. Una a sud del canneto. L'altra, credo, a nord-est, sotto la diga.", 'In thirty years I read two. I never found the third. One is near the wreck by the pier. One is south of the reeds. The other, I think, is north-east, below the dam.']
  ],
  q_tacca0: [['tu', 'Una tacca profonda, vicino al fondo. Accanto: "Quando va via tutto, si vede cosa resta".', 'A deep notch, close to the floor. Beside it: "When everything leaves, you see what stays".']],
  q_tacca1: [['tu', 'La tacca di mezzo, consumata. Accanto: "Qui stanno bene quelli che non chiedono. Chiedi tu per loro".', 'The middle notch, worn smooth. Beside it: "Here those who never ask are comfortable. Ask on their behalf".']],
  q_tacca2: [['tu', 'La tacca più alta. Per leggerla devi alzarti in piedi sulla barca: "Se arrivi fin qui, torna a raccontarlo".', 'The highest notch. You have to stand up in the boat to read it: "If you get this far, come back and tell it".']],
  q_tacche2: [
    ['nives', '"Torna a raccontarlo." Diciannove anni su un\'isola, e la risposta era su un palo.', '"Come back and tell it." Nineteen years on an island, and the answer was on a post.'],
    ['nives', "Grazie. Lo so, è una parola che ho evitato per un pezzo. Adesso che la dico io, non pesa.", 'Thank you. I know, I avoided that word for quite a while. Now that I am the one saying it, it weighs nothing.']
  ],
  q_censo: [
    ['zeno', "Navi: zero. Balene: zero. Nuvole: quattordicimila e due. Animali: riga vuota. Da quassù vedo che si muovono, ma non so chi sono.", 'Ships: zero. Whales: zero. Clouds: fourteen thousand and two. Animals: blank line. From up here I can see them move, but not who they are.'],
    ['zeno', "Me ne servono sette, disegnati bene. Devono esserci il delfino, che passa oltre la diga, e una stella marina. Le stelle le conto, ma solo quelle in alto.", 'I need seven, nicely drawn. They must include the dolphin, which goes by beyond the dam, and a starfish. I do count stars, but only the ones above.']
  ],
  q_censo2: [
    ['zeno', 'Sette. Con il delfino. Sorride, il delfino? O è fatto così?', 'Seven. With the dolphin. Is it smiling? Or is it just made that way?'],
    ['zeno', 'Riga compilata. Dodici anni. Ora la guardo un momento, prima di voltare pagina.', 'Line completed. Twelve years. I will look at it a moment before I turn the page.']
  ],
  q_api: [
    ['tosca', "Vedi le ragazze? Annoiate. Qui hanno il rosmarino e tre malve. A sud c'è una barena intera di limonio e loro lo sanno, gliel'ha detto il vento.", 'See the girls? Bored. Here they have rosemary and three mallows. To the south there is a whole marsh of sea lavender and they know it, the wind told them.'],
    ['tosca', "Portami tre mazzi. Se approvano, traslochiamo.", 'Bring me three bunches. If they approve, we move house.']
  ],
  q_api2: [
    ['tosca', "Guarda come ballano! Quello vuol dire \"sì\". Anche quello. Quello vuol dire \"chi è questo con la borsa\".", 'Look at them dance! That one means "yes". So does that. That one means "who is this with the bag".'],
    ['tosca', "Tre arnie leggere, le tieni sulla barca. Mettile sulla barena dove è più alta. E vai piano sulle curve, che soffrono.", 'Three light hives, they fit in your boat. Set them on the marsh where it is highest. And go easy on the turns, they get queasy.']
  ],
  q_api3: [
    ['tosca', "Una è già tornata a raccontare. Ha ballato per dieci minuti. Non ho capito tutto, ma piangevamo in due.", 'One has already come back to tell us. She danced for ten minutes. I did not follow all of it, but we were both in tears.'],
    ['tosca', "Il primo miele è tuo. E ti insegno a dipingere un'arnia: loro riconoscono casa dal colore. Anche noi, se ci pensi.", 'The first honey is yours. And I will teach you to paint a hive: they know their home by the colour. So do we, come to think of it.']
  ],
  q_candele: [
    ['tosca', "Le suore accendevano quattro candele, una per campana. Quando se ne sono andate ho smesso. Accenderle da sola mi sembrava parlare a una sedia.", 'The nuns used to light four candles, one for each bell. When they left I stopped. Lighting them alone felt like talking to a chair.'],
    ['tosca', "Ma se lo fa un altro, di notte, mentre dormo... io la mattina trovo la cera sciolta e penso: è passato qualcuno.", 'But if someone else does it, at night, while I sleep... in the morning I find the melted wax and I think: someone came by.']
  ],
  q_candele2: [
    ['tosca', "È passato qualcuno.", 'Someone came by.'],
    ['tosca', "Tieni, l'arco era del chiostro vecchio. Dove lo metti, si passa sotto più piano. Prova.", 'Here, this arch is from the old cloister. Wherever you put it, people walk through more slowly. Try it.']
  ],
  q_chiglie: [
    ['dora', "Una barca affondata senza nome è solo legno. Con il nome è una che ha smesso di lavorare.", 'A sunken boat without a name is just wood. With a name, she is retired.'],
    ['dora', "Ce ne sono tre, là sotto. Una vicino al vostro molo, una a sud-ovest, una a nord-est sotto la diga. Con la bassa il nome si legge ancora, sulla chiglia. Leggili forte, che a loro piace.", 'There are three down there. One by your pier, one to the south-west, one north-east below the dam. At low water you can still read the name on the keel. Read them aloud, they like it.']
  ],
  q_chiglia1: [['tu', '"PAZIENZA". Le lettere sono piene di sabbia, ma si leggono tutte.', '"PATIENCE". The letters are full of sand, but you can read them all.']],
  q_chiglia2: [['tu', '"DUE FRATELLI". Il secondo nome è stato aggiunto dopo, con un altro coltello.', '"TWO SIBLINGS". The second word was added later, with a different knife.']],
  q_chiglia3: [['tu', '"QUASI ARRIVATA". Sotto, più piccolo: "varata a Borgo Sotto".', '"NEARLY THERE". Below, smaller: "launched at the Village Below".']],
  q_chiglie2: [
    ['dora', "Pazienza. Due Fratelli. Quasi Arrivata. Oh, senti che belle. Quella del mezzo la fece il padre di Bruna ed Ettore.", 'Patience. Two Siblings. Nearly There. Oh, listen to that. The middle one was built by Bruna and Ettore\'s father.'],
    ['dora', "Le ho scritte sulla trave del cantiere. Così sono di nuovo in lista. Prendi: ho fatto un'altalena con un sedile di barca. Chi ci sale, un po' naviga.", 'I wrote them on the yard beam. So they are back on the list. Here: I made a swing out of a boat seat. Whoever sits on it sails a little.']
  ]
};
export const OPTIONS = {
  piazza: { it: 'In piazza: è lì che si torna', en: 'In the square: that is where people come back to' },
  faro: { it: 'Al faro: per chi è ancora in mare', en: 'At the lighthouse: for those still at sea' },
  borgo: { it: 'A Borgo Sotto: è casa sua', en: 'In the Village Below: it is its home' }
};
Object.assign(QSCENES, FAR_SCENES); Object.assign(OPTIONS, FAR_OPTIONS);
