/* Miraggio Hotel — i desideri degli ospiti. Esaudirne uno cambia l'hotel (change) e lo ricordano.

   unlock: condizioni (stesso linguaggio delle scene) perché l'ospite lo chieda
   steps: { kind, ... , text }
     sit     { near }                       sederti accanto a un ospite
     game    { game, score }                fare almeno quel punteggio a un minigioco
     emote   { emote, near, tod }           fare un'emote vicino a un ospite (in quelle fasi)
     swim    { room, tod }                  nuotare in quella stanza (in quelle fasi)
     tap     { room, prop, n }              toccare oggetti di scena (n diversi)
     collect { items:[{id, room, c, r, tod?, name}] }  raccogliere oggetti che luccicano
     gift    { who, item }                  regalare quell'oggetto
     flag    { flag }                       un evento della storia
     visit   { room, tod, days }            esserci in giorni diversi
     hearts  { n, count }                   avere almeno count ospiti a n cuori
   Poi si torna da chi l'ha chiesto: parte la scena `done`, arrivano ricompensa e cambiamento.
*/
import { SD } from './story-data.js';

const scene = SD.scene;

export const WISHES = [
  {
    id: 'pino_lampada', who: 'pino', title: 'La lampada che trema', ch: 1,
    unlock: ['flag.c1_pino'], auto: true,
    steps: [{ kind: 'sit', near: 'pino', text: 'Siediti sul divano accanto a Pino' }],
    reward: { coins: 10, aff: 3 }, change: 'atrio_lampada', done: 'w_pino_lampada', doneOnStep: true
  },
  {
    id: 'leo_cabinato', who: 'leo', title: 'Space Blaster si è spento', ch: 2,
    unlock: ['flag.c2_leo_a'], auto: true,
    steps: [{ kind: 'game', game: 'memoria', score: 1, text: 'Finisci una partita a Memoria, al tavolo di Leo' }],
    reward: { coins: 15, aff: 3 }, change: 'cabinato_acceso', done: 'w_leo_cabinato'
  },
  {
    id: 'bibi_pubblico', who: 'guest2', title: 'Un pubblico vero', ch: 2,
    unlock: ['flag.c2_bibi'],
    steps: [{ kind: 'emote', emote: 'clap', near: 'guest2', tod: ['sera', 'notte'], text: 'Applaudi Bibi quando si esibisce, di sera' }],
    reward: { coins: 20, aff: 3 }, change: 'riflettore', done: 'w_bibi_pubblico'
  },
  {
    id: 'lola_penna', who: 'lola', title: 'La penna blu', ch: 2,
    unlock: ['chapter>=2'],
    steps: [{ kind: 'collect', items: [{ id: 'penna', room: 'bar', c: 10, r: 7, name: 'la penna blu di Lola' }], text: 'Cerca la penna blu: Lola l\'ha lasciata dove si brinda' }],
    reward: { coins: 15, aff: 3 }, change: 'registro_luce', done: 'w_lola_penna'
  },
  {
    id: 'rigo_luci', who: 'rigo', title: 'Le luci del fondo', ch: 3,
    unlock: ['flag.c3_rigo'],
    steps: [{ kind: 'swim', room: 'piscina', tod: ['sera', 'notte'], text: 'Fai un tuffo in piscina di notte (o di sera)' }],
    reward: { coins: 20, aff: 3 }, change: 'piscina_luci', done: 'w_rigo_luci'
  },
  {
    id: 'nina_aiuole', who: 'nina', title: 'Aiuole addormentate', ch: 3,
    unlock: ['chapter>=3'], auto: true,
    steps: [{ kind: 'tap', room: 'giardino', prop: 'aiuola', n: 4, text: 'Annaffia le quattro aiuole del giardino (toccale)' }],
    reward: { coins: 15, aff: 3 }, change: 'giardino_fiori', done: 'w_nina_aiuole'
  },
  {
    id: 'ugo_cuscino', who: 'guest1', title: 'Un cuscino per sognare', ch: 3,
    unlock: ['flag.c3_ugo'],
    steps: [{ kind: 'gift', who: 'guest1', item: 'cuscino', text: 'Regala a Ugo un cuscino a margherita (si compra al Bar)' }],
    reward: { coins: 10, aff: 2 }, change: 'lucciole', done: 'w_ugo_cuscino', doneOnStep: true
  },
  {
    id: 'sergio_cucina', who: 'sergio', title: 'La cucina senza profumo', ch: 4,
    unlock: ['chapter>=4'],
    steps: [{ kind: 'flag', flag: 'c4_sergio', text: 'Porta a Sergio l\'oliva, il basilico e la patatina' }],
    reward: { coins: 20, aff: 2 }, change: 'cucina_aperta', silent: true
  },
  {
    id: 'gigi_giradischi', who: 'gigi', title: 'Il giradischi muto', ch: 4,
    unlock: ['chapter>=4'],
    steps: [
      { kind: 'game', game: 'ritmo', score: 1, text: 'Fai una partita a Ritmo con Max, per imparare il giro' },
      { kind: 'gift', who: 'gigi', item: 'vinile', text: 'Porta a Gigi un vinile raro' }
    ],
    reward: { coins: 20, aff: 3 }, change: 'bar_musica', done: 'w_gigi_giradischi', doneOnStep: true
  },
  {
    id: 'tino_nido', who: 'tino', title: 'Il nido sopra la cucina', ch: 4,
    unlock: ['flag.c4_patatina'],
    steps: [{ kind: 'game', game: 'gabbiani', score: 18, text: 'Fai almeno 18 punti ai Gabbiani' }],
    reward: { coins: 20, aff: 3 }, change: 'nido', done: 'w_tino_nido'
  },
  {
    id: 'stella_telescopio', who: 'stella', title: 'La lente appannata', ch: 5,
    unlock: ['flag.c5_a'], auto: true,
    steps: [{ kind: 'collect', items: [{ id: 'lente', room: 'sala_giochi', c: 10, r: 6, name: 'la lente del telescopio' }], text: 'Ritrova la lente: Tino l\'ha portata in Sala Giochi' }],
    reward: { coins: 20, aff: 3 }, change: 'telescopio', done: 'w_stella_telescopio'
  },
  {
    id: 'pino_valigia', who: 'pino', title: 'I tre lucchetti', ch: 6,
    unlock: ['flag.c6_lola'], auto: true,
    steps: [{
      kind: 'collect', text: 'Trova i tre bigliettini del Professore',
      items: [
        { id: 'bigl_acqua', room: 'piscina', c: 12, r: 8, tod: ['sera', 'notte'], name: 'un bigliettino a bordo vasca' },
        { id: 'bigl_cucina', room: 'cucina', c: 4, r: 1, name: 'un bigliettino sotto il mestolo' },
        { id: 'bigl_stelle', room: 'terrazza', c: 12, r: 9, name: 'un bigliettino legato al parapetto' }
      ]
    }],
    reward: { coins: 15, aff: 2 }, change: 'valigia_aperta', silent: true
  },
  {
    id: 'max_palla', who: 'max', title: 'Il battito', ch: 7,
    unlock: ['flag.c7_max'], auto: true,
    steps: [{ kind: 'game', game: 'ritmo', score: 60, text: 'Fai almeno 60 punti a Ritmo' }],
    reward: { coins: 25, aff: 3 }, change: 'palla_specchi', done: 'w_max_palla'
  },
  /* fuori dall'hotel */
  {
    id: 'lola_insegna', who: 'lola', title: 'L\'insegna storta', ch: 3,
    unlock: ['chapter>=3', 'wish.lola_penna'],
    steps: [{
      kind: 'collect', text: 'Ritrova le tre lettere dell\'insegna: Piazzale, Giardino e Spiaggia',
      items: [
        { id: 'lettera_m', room: 'piazzale', c: 3, r: 13, name: 'la M dell\'insegna' },
        { id: 'lettera_g', room: 'giardino', c: 14, r: 13, name: 'la G dell\'insegna' },
        { id: 'lettera_o', room: 'spiaggia', c: 17, r: 3, name: 'la O dell\'insegna' }
      ]
    }],
    reward: { coins: 25, aff: 3 }, change: 'insegna', done: 'w_lola_insegna'
  },
  {
    id: 'rigo_conchiglie', who: 'rigo', title: 'Cinque conchiglie', ch: 4,
    unlock: ['chapter>=4', 'wish.rigo_luci'],
    steps: [{
      kind: 'collect', text: 'Raccogli cinque conchiglie in Spiaggia',
      items: [
        { id: 'conchiglia_1', room: 'spiaggia', c: 2, r: 9, name: 'una conchiglia a ventaglio' },
        { id: 'conchiglia_2', room: 'spiaggia', c: 7, r: 3, name: 'una conchiglia rosa' },
        { id: 'conchiglia_3', room: 'spiaggia', c: 12, r: 10, name: 'una conchiglia che fischia' },
        { id: 'conchiglia_4', room: 'spiaggia', c: 16, r: 2, name: 'una conchiglia minuscola' },
        { id: 'conchiglia_5', room: 'spiaggia', c: 17, r: 9, name: 'una conchiglia grande come una mano' }
      ]
    }],
    reward: { coins: 25, aff: 3 }, change: 'spiaggia_falo', done: 'w_rigo_conchiglie'
  },
  {
    id: 'stella_faro', who: 'stella', title: 'Il faro spento', ch: 6,
    unlock: ['chapter>=6', 'wish.stella_telescopio'],
    steps: [
      { kind: 'collect', items: [{ id: 'lampada_faro', room: 'piazzale', c: 15, r: 4, name: 'la lampada del faro, avvolta in un giornale' }], text: 'Recupera la lampada del faro: è arrivata per posta, in Piazzale' },
      { kind: 'tap', room: 'faro', prop: 'faro', n: 1, text: 'Monta la lampada nel faro, sulla Scogliera' }
    ],
    reward: { coins: 30, aff: 3 }, change: 'faro_acceso', done: 'w_stella_faro'
  },
  /* dopo il finale: gioco libero */
  {
    id: 'sergio_tavolata', who: 'sergio', title: 'La tavolata', post: true,
    unlock: ['flag.ending_seen'],
    steps: [{ kind: 'hearts', n: 3, count: 6, text: 'Diventa amico (3 cuori) di almeno 6 ospiti' }],
    reward: { coins: 60, aff: 3 }, change: 'tavolata', done: 'w_sergio_tavolata'
  },
  {
    id: 'leo_continua', who: 'leo', title: 'Il livello «Continua»', post: true,
    unlock: ['flag.ending_seen'],
    steps: [
      { kind: 'game', game: 'memoria', score: 3, text: 'Vinci una Memoria difficile (3 stelle)' },
      { kind: 'game', game: 'gabbiani', score: 25, text: 'Fai 25 punti ai Gabbiani' },
      { kind: 'game', game: 'ritmo', score: 90, text: 'Fai 90 punti a Ritmo' }
    ],
    reward: { coins: 60, aff: 3 }, change: 'continua', done: 'w_leo_continua'
  },
  {
    id: 'bibi_debutto', who: 'guest2', title: 'La prima vera', post: true,
    unlock: ['flag.ending_seen', 'wish.bibi_pubblico'],
    steps: [{ kind: 'emote', emote: 'dance', near: 'guest2', tod: ['notte'], text: 'Balla con Bibi in Discoteca, di notte' }],
    reward: { coins: 40, aff: 3 }, change: 'debutto', done: 'w_bibi_debutto'
  },
  {
    id: 'stella_cometa', who: 'stella', title: 'Tre notti di cielo', post: true,
    unlock: ['flag.ending_seen'],
    steps: [{ kind: 'visit', room: 'terrazza', tod: ['notte'], days: 3, text: 'Sali in Terrazza di notte, in tre giorni diversi' }],
    reward: { coins: 50, aff: 3 }, change: 'cometa', done: 'w_stella_cometa'
  },
  {
    id: 'pino_ultimo', who: 'pino', title: 'Un posto per tutti', post: true,
    unlock: ['flag.ending_seen'],
    steps: [{ kind: 'hearts', n: 5, count: 1, text: 'Diventa il migliore amico (5 cuori) di qualcuno' }],
    reward: { coins: 40, aff: 3 }, change: 'foto_gruppo', done: 'w_pino_ultimo'
  }
];

export const CHANGES = {
  atrio_lampada: 'La lampada dell\'Atrio smette di tremare',
  cabinato_acceso: 'Space Blaster si riaccende in Sala Giochi',
  riflettore: 'Un riflettore segue Bibi in Discoteca',
  registro_luce: 'Il Registro sul bancone brilla di blu',
  piscina_luci: 'Di notte la piscina si illumina dal fondo',
  giardino_fiori: 'Le aiuole del giardino fioriscono',
  lucciole: 'Di notte in giardino arrivano le lucciole',
  cucina_aperta: 'La cucina riapre: profumo, vapore e cornetti',
  bar_musica: 'Il giradischi del Bar torna a suonare',
  nido: 'Sulla terrazza c\'è un nido con due pulcini',
  telescopio: 'Dal telescopio si vedono le stelle (e la stella Caffè)',
  valigia_aperta: 'La valigia di Pino è aperta',
  palla_specchi: 'La palla a specchi gira in Discoteca',
  tavolata: 'In giardino, la sera, c\'è una tavolata per tutti',
  continua: 'Il cabinato di Leo mostra la scritta CONTINUA',
  debutto: 'Bibi ha un palco vero in Discoteca',
  cometa: 'Una cometa passa sopra la terrazza',
  insegna: 'L\'insegna MIRAGGIO si accende sul Piazzale',
  spiaggia_falo: 'La sera, in Spiaggia, si accende il falò',
  faro_acceso: 'Di notte il faro torna a girare',
  foto_gruppo: 'Nell\'Atrio è appesa una foto di gruppo'
};

/* Scene: richiesta (ask) e chiusura (done). La richiesta parte da sola parlando con l'ospite
   quando il desiderio si sblocca (se non è `auto`, che invece si attiva con la scena di storia). */
scene('ask_bibi_pubblico', [
  ['guest2', "Posso confessarti un'altra cosa? Stasera provo il numero nuovo in Discoteca. Se c'è anche un solo applauso vero, giuro che non conto più gli sguardi confusi."],
  ['?', [["Ci sarò, in prima fila", { fx: { aff: 1 } }], ["Applaudo anche se sbagli", { r: [['guest2', "Soprattutto se sbaglio. Gli applausi agli errori sono quelli che contano."]] }]]],
  ['guest2', "Di sera, in Discoteca. Sipario alle… quando arrivi tu.", { fx: { wish: 'bibi_pubblico' } }]
]);
scene('ask_lola_penna', [
  ['lola', "*ding* Situazione grave: ho perso la penna blu. Quella dei giorni importanti. Il Registro si rifiuta di essere scritto a matita."],
  ['lola', "L'ultima volta l'ho usata per firmare la ricevuta di un brindisi. Annoto: «indagine in corso». A matita, purtroppo.", { fx: { wish: 'lola_penna' } }]
]);
scene('ask_rigo_luci', [
  ['rigo', "Fischio. Da quando ti ho parlato della porta sul fondo, di notte la piscina mi sembra più scura. Le luci si sono spente da sole."],
  ['rigo', "Fammi un favore: fai un tuffo quando è buio. Se qualcuno nuota senza paura, il fondo si riaccende. È una regola che ho appena inventato, ma ci credo.", { fx: { wish: 'rigo_luci' } }]
]);
scene('ask_ugo_cuscino', [
  ['guest1', "…zzz… il cuscino… è diventato una pietra… sogno solo sassi… zzz…"],
  ['_', "Ugo si gira sulla panchina. Il cuscino a margherita è spelacchiato. Gigi, al Bar, ne vende di nuovi.", { fx: { wish: 'ugo_cuscino' } }]
]);
scene('ask_gigi_giradischi', [
  ['gigi', "Spritzettino? Il giradischi del Bar si è ammutolito. Gira, ma non suona. Come certi clienti alle tre di notte."],
  ['gigi', "Max dice che serve un giro di basso imparato bene, e un vinile che abbia voglia di farsi ascoltare. Io ho la pazienza, tu hai le mani.", { fx: { wish: 'gigi_giradischi' } }]
]);
scene('ask_tino_nido', [
  ['tino', "Squaw. Te lo dico perché ormai sei di casa: sopra la cucina ho un nido. Vuoto. Da anni. Il gabbiano capo è un capo solo."],
  ['tino', "Se mi dimostri che il gioco dei Gabbiani si può vincere davvero, diciotto punti almeno, magari qualcuno capisce che questo è un posto sicuro per covare.", { fx: { wish: 'tino_nido' } }]
]);
scene('ask_lola_insegna', [
  ['lola', "*ding* Oggetto: insegna. Il vento di stanotte si è portato via tre lettere. Adesso sul Piazzale c'è scritto «IRA IO». Un hotel non può chiamarsi così, {nick}."],
  ['?', [
    ["Sembra un nome da cattivo", { r: [['lola', "Esatto. E noi siamo un tre stelle. Con riserva."]] }],
    ["Dove saranno finite?", { r: [['lola', "Una è rimasta in Piazzale, pesava troppo. Una brilla in Giardino. L'ultima voleva vedere il mare: succede anche alle lettere."]] }]
  ]],
  ['lola', "Le annoto come «ospiti in ritardo»: una M, una G e una O.", { fx: { wish: 'lola_insegna' } }]
]);
scene('ask_rigo_conchiglie', [
  ['rigo', "Fischio. Lo sai che dalla Spiaggia, la sera, non passa mai nessuno? È buia. La gente ha paura dei posti bui, non dell'acqua."],
  ['rigo', "Da ragazzo facevamo un cerchio di conchiglie e in mezzo il falò. Me ne servono cinque, belle. Io intanto cerco la legna asciutta.", { fx: { wish: 'rigo_conchiglie' } }]
]);
scene('ask_stella_faro', [
  ['stella', "Fascinante. Dalla Scogliera ho contato le navi che non ci vedono: tutte. Il faro è spento da prima che arrivassi."],
  ['stella', "Ho ordinato una lampada nuova sette anni fa. Lola dice che è arrivata stamattina, in Piazzale. La montiamo? Ipotesi: qualcuno, da qualche parte, la sta aspettando.", { fx: { wish: 'stella_faro' } }]
]);
scene('ask_sergio_tavolata', [
  ['sergio', "Mamma mia, adesso che il Registro è chiuso mi è venuta un'idea enorme. Una tavolata. In giardino. Tutti insieme."],
  ['sergio', "Ma la gente si siede vicina solo se si vuole bene. Fai amicizia vera con almeno sei ospiti, e io apparecchio.", { fx: { wish: 'sergio_tavolata' } }]
]);
scene('ask_leo_continua', [
  ['leo', "GG. Ho disegnato l'ultimo livello: si chiama CONTINUA. Ma per sbloccarlo serve qualcuno che abbia finito tutti i giochi del Miraggio al massimo."],
  ['leo', "Memoria difficile, Gabbiani e Ritmo. Niente trucchi. Il boss finale sei tu contro te.", { fx: { wish: 'leo_continua' } }]
]);
scene('ask_bibi_debutto', [
  ['guest2', "Sipario! Max mi ha dato la pista per una notte intera. La mia prima vera. Ma ballare da sola su un palco vero…"],
  ['guest2', "Balli con me? Di notte, in Discoteca. Poi il resto viene da sé.", { fx: { wish: 'bibi_debutto' } }]
]);
scene('ask_stella_cometa', [
  ['stella', "Fascinante. Secondo i miei calcoli, una cometa passerà sopra il Miraggio. Ma solo se qualcuno la aspetta tre notti di fila. Non di fila: tre notti qualsiasi. Le comete sono indulgenti."],
  ['stella', "Sali in terrazza di notte, quando vuoi. Io tengo il conto.", { fx: { wish: 'stella_cometa' } }]
]);
scene('ask_pino_ultimo', [
  ['pino', "Eh. Ho un ultimo desiderio, piccolo. Vorrei appendere nell'Atrio una foto di tutti. Ma una foto vera si fa solo quando qualcuno è diventato davvero amico di qualcun altro."],
  ['pino', "Non c'è fretta. Io aspetto. Sono bravo.", { fx: { wish: 'pino_ultimo' } }]
]);

scene('w_lola_insegna', [
  ['_', "Lola sale sulla scala con la M sotto braccio. La O entra per ultima, un po' storta."],
  ['lola', "*ding* La raddrizzo? …No. Nel disegno era storta. Annoto: «insegna corretta così»."],
  ['_', "Quando cala la sera, sul Piazzale si accende una scritta rosa: MIRAGGIO."]
]);
scene('w_rigo_conchiglie', [
  ['rigo', "Fischio! Questa la conosco: la senti? Fischia pure lei. Apprendista bagnina."],
  ['_', "Rigo sistema le conchiglie in cerchio, una alla volta, come se contasse qualcuno."],
  ['rigo', "Da stasera il falò resta acceso. Chi arriva dal mare, così, sa da che parte è la riva. Anche chi arriva dall'hotel."]
]);
scene('w_stella_faro', [
  ['stella', "La lampada è montata. Ho controllato tre volte. La quarta per emozione, non per metodo."],
  ['_', "Lassù qualcosa scatta. Un braccio di luce si stende sul mare, gira, torna."],
  ['stella', "Fascinante. Adesso ci sono due cose che indicano la strada: Caffè per chi guarda in alto, e questo per chi guarda avanti."]
]);
scene('w_pino_lampada', [
  ['_', "Ti siedi accanto a Pino. Per un po' nessuno dei due dice niente."],
  ['_', "La lampada tremola un'ultima volta, poi si accende piena e calda. Una luce d'ambra si allarga sul tappeto dell'Atrio."],
  ['pino', "Eh. Visto? Bastava sedersi. Lo dico da vent'anni e nessuno mi crede."],
  ['?', [
    ["Torno a sedermi qui, ogni tanto", { fx: { aff: 1 }, r: [['pino', "Il cuscino a destra è tuo. Lo tengo caldo."]] }],
    ["E adesso cosa faccio?", { r: [['pino', "Fai un giro. Tre stanze almeno. Poi torna da Lola: il Registro vorrà sapere."]] }]
  ]]
]);
scene('w_leo_cabinato', [
  ['_', "Lo schermo di Space Blaster si accende con un accordo a otto bit. In alto lampeggia: 9.999."],
  ['leo', "Partito al primo colpo! GG, {nick}. La barra di solidità sale. Quel cabinato era spento da quando ho smesso di giocare per divertirmi."]
]);
scene('w_bibi_pubblico', [
  ['_', "Un riflettore si accende da solo e segue Bibi mentre fa l'inchino. Il tuo applauso rimbalza sulle pareti."],
  ['guest2', "Uno. Un applauso vero. Sipario… no, niente sipario. Bis!"]
]);
scene('w_lola_penna', [
  ['lola', "*ding* La penna blu! Dov'era? No, non me lo dica: dietro il bancone del Bar, accanto a Oliviero. Annoto: «complicità dell'oliva»."],
  ['_', "Lola scrive una riga nel Registro e l'inchiostro si accende di un blu leggero, come un'insegna."]
]);
scene('w_rigo_luci', [
  ['_', "Mentre torni a bordo vasca, una luce turchese si accende sul fondo. Poi un'altra. Poi tutta la piscina brilla come un acquario."],
  ['rigo', "Fischio… guarda. La porta sul fondo non fa più paura, adesso che si vede. È solo una porta. Con una bella luce."]
]);
scene('w_nina_aiuole', [
  ['_', "Le aiuole bevono l'acqua con un fruscio. Poi, una dopo l'altra, si aprono: margherite, papaveri, una calendula sfacciata."],
  ['nina', "Shh, ascolta. Ti stanno ringraziando. Non tutte insieme, per favore… ecco. Mario approva."]
]);
scene('w_ugo_cuscino', [
  ['guest1', "…zzz… morbido… sogno una strada… con un fornaio… e un numero sette sulla porta… zzz…"],
  ['_', "Intorno alla panchina si accendono piccole luci gialle: lucciole. Di notte, d'ora in poi, il giardino brilla."]
]);
scene('w_gigi_giradischi', [
  ['_', "Gigi appoggia la puntina. Un crepitio, poi un contrabbasso caldo riempie il Bar."],
  ['gigi', "Spritzettino! Senti? Il Bar ha di nuovo la voce. Questo brindisi è per te, analcolico ma sentito."]
]);
scene('w_tino_nido', [
  ['tino', "SQUAW! Diciotto! Il gabbiano capo è senza parole, che per un gabbiano è grave."],
  ['_', "Il giorno dopo, sul parapetto della terrazza, nel nido una volta vuoto pigolano due pulcini grigi."],
  ['tino', "Non sono miei. Cioè, adesso sì. Li ho adottati. Si chiamano Patatina e Crosta."]
]);
scene('w_stella_telescopio', [
  ['stella', "La lente! Tino l'aveva usata come specchio per pavoneggiarsi, vero? Fascinante, e irritante."],
  ['_', "Stella rimonta la lente. Il telescopio adesso mostra stelle nitide, e tre dita a destra della luna, una macchiolina color espresso."]
]);
scene('w_max_palla', [
  ['_', "Sull'ultima battuta la palla a specchi si sblocca e comincia a girare. Cento puntini di luce corrono sulle pareti."],
  ['max', "DROP! Il battito è tornato! Senti il pavimento? Vibra. Il Miraggio balla con noi."]
]);
scene('w_sergio_tavolata', [
  ['sergio', "Mamma mia, guarda: sei ospiti che ti chiamano amico. Apparecchio subito!"],
  ['_', "In giardino compare una tavola lunghissima con tovaglia a quadri. Di sera, chi passa si siede. Nessuno chiede il conto."]
]);
scene('w_leo_continua', [
  ['_', "Il cabinato di Leo si spegne, si riaccende, e invece di GAME OVER scrive: CONTINUA."],
  ['leo', "GG, {nick}. L'ultimo livello non finisce. È questo il punto."]
]);
scene('w_bibi_debutto', [
  ['_', "La pista si illumina. Balli con Bibi finché la musica finisce, e anche un po' dopo."],
  ['guest2', "Niente sipario stavolta. Il palco resta. Venite tutti, ogni sera: la prima vera continua."]
]);
scene('w_stella_cometa', [
  ['_', "Una scia lenta attraversa il cielo sopra la terrazza, da destra a sinistra, senza fretta."],
  ['stella', "Fascinante. Non era nei calcoli che fosse così bella. Grazie di averla aspettata con me."]
]);
scene('w_pino_ultimo', [
  ['pino', "Eh. Ci siamo. Tutti in posa nell'Atrio, anche Tino, che si mette davanti apposta."],
  ['_', "Lola scatta. Il giorno dopo la foto è appesa accanto alla reception, un po' storta, come l'insegna del disegno di Pino."]
]);
