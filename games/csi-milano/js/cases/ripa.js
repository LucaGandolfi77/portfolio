/* Case 1 — Ripa, all'alba nella nebbia. Invented workshop, invented people.
   Times are minutes from midnight of the night of the theft (Tuesday); next morning = 1440 + h*60. */
const H = (h, m = 0) => h * 60 + m;

export default {
  id: 'ripa', n: 1,
  title: { it: 'La liuteria di Ripa', en: 'The Ripa Workshop' },
  place: { it: 'Ripa di Porta Ticinese · alba, nebbia', en: 'Ripa di Porta Ticinese · dawn, fog' },
  scene: 'scene_ripa', weather: 'fog', hour: 'dawn', music: 'ripa',
  tutorial: true,
  brief: {
    it: 'Nella notte è sparito un violoncello del 1791 dalla Liuteria Ferrandi, sul Naviglio. La porta sul retro è forzata.',
    en: 'Overnight a 1791 cello vanished from the Ferrandi workshop on the canal. The back door has been forced.'
  },
  intro: [
    { who: 'narr', it: 'Mercoledì, 6:50. La nebbia sale dal Naviglio e si mangia le case di ringhiera.', en: 'Wednesday, 6:50. Fog rises off the canal and swallows the old balcony houses.' },
    { who: 'brivio', it: 'Ricci. Primo giorno, primo caso. Non tocchi niente senza guanti e non creda a niente senza prove.', en: 'Ricci. First day, first case. Touch nothing without gloves, believe nothing without proof.' },
    { who: 'colombo', it: 'Liuteria Ferrandi. Manca un violoncello vecchio di duecento e passa anni. La titolare l\'ha scoperto alle sei e mezza.', en: 'Ferrandi workshop. A cello more than two hundred years old is gone. The owner found out at half past six.' },
    { who: 'sangalli', it: 'Io sono in laboratorio. Portatemi roba buona: se mi portate un caffè freddo, analizzo il caffè freddo.', en: 'I\'m in the lab. Bring me good stuff: bring me cold coffee and I\'ll analyse cold coffee.' },
    { who: 'brivio', it: 'Prima guardi. Poi pensi. Poi accusa. In quest\'ordine.', en: 'First you look. Then you think. Then you accuse. In that order.' }
  ],
  people: {
    gemma:    { name: 'Gemma Ferrandi', role: { it: 'liutaia, titolare', en: 'luthier, owner' }, model: 'c_gemma' },
    ilenia:   { name: 'Ilenia Cortesi', role: { it: 'restauratrice di vernici', en: 'varnish restorer' }, model: 'c_ilenia' },
    dario:    { name: 'Dario Lunetti', role: { it: 'apprendista', en: 'apprentice' }, model: 'c_dario' },
    ziliani:  { name: 'Corrado Ziliani', role: { it: 'commerciante di strumenti', en: 'instrument dealer' }, model: 'c_ziliani' },
    bassi:    { name: 'Aurelio Bassi', role: { it: 'portinaio', en: 'concierge' }, model: 'c_bassi' },
    valtorta: { name: 'Ermes Valtorta', role: { it: 'perito dell\'assicurazione', en: 'insurance assessor' }, model: 'c_valtorta' }
  },
  suspects: ['ilenia', 'dario', 'ziliani'],
  places: { bottega: { it: 'bottega', en: 'workshop' }, cortile: { it: 'cortile', en: 'courtyard' }, casa_ilenia: { it: 'casa di Ilenia (Isola)', en: 'Ilenia\'s flat (Isola)' }, casa_dario: { it: 'casa di Dario (Giambellino)', en: 'Dario\'s flat (Giambellino)' }, bergamo: { it: 'Bergamo', en: 'Bergamo' } },

  items: [
    { id: 'i_case', icon: 'case', name: { it: 'Astuccio vuoto', en: 'Empty case' },
      desc: { it: 'L\'astuccio del violoncello è aperto, non forzato. Sul fermaglio c\'è un\'impronta lucida, impressa in qualcosa di appiccicoso.', en: 'The cello case is open, not forced. On the latch there is a glossy print, pressed into something tacky.' },
      evidence: 'ev_latch', fallback: [0.46, 0.55] },
    { id: 'i_door', icon: 'door', name: { it: 'Porta sul retro', en: 'Back door' },
      desc: { it: 'I segni di leva sono sul lato interno dello stipite. Da fuori il legno è intatto.', en: 'The pry marks are on the inner side of the frame. From outside the wood is untouched.' },
      facts: ['f_door_inside'], fallback: [0.86, 0.5] },
    { id: 'i_yard', icon: 'shoe', name: { it: 'Impronta nel cortile', en: 'Print in the courtyard' },
      desc: { it: 'Nel fango sottile del cortile, un\'impronta netta che punta verso la porta. Ne fai un calco.', en: 'In the thin mud of the courtyard, a clean print pointing at the door. You take a cast.' },
      evidence: 'ev_cast', fallback: [0.78, 0.8] },
    { id: 'i_log', icon: 'book', name: { it: 'Registro dei lavori', en: 'Work log' },
      desc: { it: 'Appeso al muro, scritto a mano. Ultima riga di ieri: «20:30 — seconda mano di vernice al violoncello Bossi. I.C.»', en: 'Hanging on the wall, handwritten. Yesterday\'s last line: "20:30 — second coat of varnish on the Bossi cello. I.C."' },
      facts: ['f_varnish_log'], fallback: [0.2, 0.32] },
    { id: 'i_sensor', icon: 'lamp', name: { it: 'Sensore del cortile', en: 'Courtyard sensor' },
      desc: { it: 'La lampada a sensore tiene in memoria gli scatti: uno solo stanotte, alle 23:40.', en: 'The motion lamp keeps a record of triggers: just one tonight, at 23:40.' },
      facts: ['f_lamp'], fallback: [0.66, 0.22] },
    { id: 'i_visitors', icon: 'book', name: { it: 'Libro dei visitatori', en: 'Visitors\' book' },
      desc: { it: 'Sul bancone. Lunedì, 17:10: «C. Ziliani — per il Bossi».', en: 'On the counter. Monday, 17:10: "C. Ziliani — re: the Bossi".' },
      facts: ['f_visit_ziliani'], fallback: [0.34, 0.62] },
    { id: 'i_glove', icon: 'glove', name: { it: 'Guanto in busta', en: 'Bagged glove' },
      desc: { it: 'Il perito dell\'assicurazione lo ha già messo in busta: un guanto da lavoro con scritto DARIO.', en: 'The insurance assessor has already bagged it: a work glove with DARIO written on it.' },
      evidence: 'ev_glove', fallback: [0.58, 0.68] },
    { id: 'i_coffee', icon: 'cup', name: { it: 'Tazzina', en: 'Coffee cup' }, noise: true,
      desc: { it: 'Caffè freddo di ieri pomeriggio. Non tutto è un reperto.', en: 'Cold coffee from yesterday afternoon. Not everything is evidence.' }, fallback: [0.12, 0.7] },
    { id: 'i_window', icon: 'window', name: { it: 'Finestra sul Naviglio', en: 'Canal window' }, noise: true,
      desc: { it: 'Chiusa dall\'interno, vetro intatto, polvere uniforme sul davanzale.', en: 'Latched from inside, glass intact, even dust on the sill.' }, fallback: [0.08, 0.4] }
  ],

  evidence: {
    ev_latch: { icon: 'print', name: { it: 'Impronta sul fermaglio', en: 'Print on the latch' }, desc: { it: 'Impressa nella vernice ancora fresca.', en: 'Pressed into still-tacky varnish.' } },
    ev_cast:  { icon: 'shoe', name: { it: 'Calco della suola', en: 'Sole cast' }, desc: { it: 'Suola a rombi, misura da stabilire.', en: 'Diamond tread, size to be measured.' } },
    ev_glove: { icon: 'glove', name: { it: 'Guanto con nome', en: 'Named glove' }, desc: { it: 'Consegnato dal perito Valtorta.', en: 'Handed over by assessor Valtorta.' }, surface: 'f_glove_dario' }
  },

  labs: [
    { id: 'l_print', type: 'prints', input: 'ev_latch', gives: ['f_varnish_print'],
      params: {
        latent: { pattern: 'loop', minutiae: [[0.38, 0.42, 'ending'], [0.55, 0.6, 'fork'], [0.62, 0.35, 'dot']] },
        cards: [
          { id: 'ilenia', label: 'Ilenia Cortesi', pattern: 'loop', minutiae: [[0.38, 0.42, 'ending'], [0.55, 0.6, 'fork'], [0.62, 0.35, 'dot']] },
          { id: 'gemma', label: 'Gemma Ferrandi', pattern: 'whorl', minutiae: [[0.4, 0.5, 'fork'], [0.6, 0.3, 'ending'], [0.5, 0.7, 'dot']] },
          { id: 'dario', label: 'Dario Lunetti', pattern: 'loop', minutiae: [[0.38, 0.42, 'ending'], [0.5, 0.66, 'dot'], [0.62, 0.35, 'fork']] }
        ],
        match: 'ilenia'
      } },
    { id: 'l_sole', type: 'sole', input: 'ev_cast', gives: ['f_sole_ilenia'],
      params: {
        print: { tread: 'diamond', size: 38 },
        shoes: [
          { id: 'ilenia', label: { it: 'Ilenia — zoccoli da laboratorio', en: 'Ilenia — workshop clogs' }, tread: 'diamond', size: 38 },
          { id: 'dario', label: { it: 'Dario — scarpe da ginnastica', en: 'Dario — trainers' }, tread: 'wave', size: 43 },
          { id: 'ziliani', label: { it: 'Ziliani — scarpe di cuoio', en: 'Ziliani — leather shoes' }, tread: 'smooth', size: 44 },
          { id: 'gemma', label: { it: 'Gemma — stivaletti', en: 'Gemma — ankle boots' }, tread: 'diamond', size: 40 }
        ],
        match: 'ilenia'
      } },
    { id: 'l_ink', type: 'ink', input: 'ev_glove', gives: ['f_glove_planted'],
      params: {
        bands: [0.18, 0.64],
        refs: [
          { id: 'silver', label: { it: 'Pennarello argento della bottega', en: 'Workshop silver marker' }, bands: [0.42] },
          { id: 'pencil', label: { it: 'Matita da falegname', en: 'Carpenter\'s pencil' }, bands: [] },
          { id: 'tech', label: { it: 'Pennarello tecnico nero (non della bottega)', en: 'Black technical marker (not from the workshop)' }, bands: [0.18, 0.64] }
        ],
        match: 'tech'
      } }
  ],

  facts: {
    f_door_inside: { text: { it: 'La porta sul retro è stata forzata dall\'interno: l\'effrazione è una messinscena.', en: 'The back door was forced from the inside: the break-in was staged.' } },
    f_varnish_log: { text: { it: 'Il registro dice che Ilenia ha steso la vernice alle 20:30, dopo la chiusura.', en: 'The log says Ilenia varnished the cello at 20:30, after closing.' },
      who: 'ilenia', claim: { kind: 'seen', who: 'ilenia', where: 'bottega', from: H(20, 30), to: H(20, 30) }, board: H(20, 30) },
    f_varnish_print: { text: { it: 'L\'impronta nella vernice fresca sul fermaglio è di Ilenia: ha aperto l\'astuccio dopo le 20:30.', en: 'The print in fresh varnish on the latch is Ilenia\'s: she opened the case after 20:30.' },
      who: 'ilenia', pillar: 'means', claim: { kind: 'seen', who: 'ilenia', where: 'bottega', from: H(20, 30), to: H(30, 30) }, board: H(20, 30) },
    f_sole_ilenia: { text: { it: 'Il calco è una suola a rombi n. 38: gli zoccoli da laboratorio di Ilenia. Non le scarpe di Dario né di Ziliani.', en: 'The cast is a size 38 diamond tread: Ilenia\'s workshop clogs. Not Dario\'s or Ziliani\'s shoes.' },
      who: 'ilenia', pillar: 'presence', excludes: ['dario', 'ziliani'], claim: { kind: 'seen', who: 'ilenia', where: 'cortile', from: H(22), to: H(30, 30) }, board: H(22) },
    f_washed: { text: { it: 'Il portinaio ha lavato il cortile alle 22: ogni impronta nel fango è successiva.', en: 'The concierge washed the courtyard at 22:00: any print in the mud is later than that.' }, board: H(22) },
    f_lamp: { text: { it: 'Il sensore del cortile è scattato una volta sola, alle 23:40.', en: 'The courtyard sensor fired just once, at 23:40.' }, pillar: 'time', board: H(23, 40) },
    f_keys: { text: { it: 'Solo Gemma e Ilenia hanno le chiavi della vetrina e degli astucci.', en: 'Only Gemma and Ilenia have keys to the display and the cases.' }, who: 'ilenia', pillar: 'means' },
    f_visit_ziliani: { text: { it: 'Ziliani è stato in bottega lunedì alle 17:10, «per il Bossi».', en: 'Ziliani was in the workshop on Monday at 17:10, "re: the Bossi".' },
      who: 'ziliani', claim: { kind: 'seen', who: 'ziliani', where: 'bottega', from: H(17, 10) - 1440, to: H(17, 10) - 1440 } },
    f_zil_alibi: { text: { it: 'Ziliani era a cena a Bergamo fino all\'una: c\'è la ricevuta.', en: 'Ziliani was at dinner in Bergamo until 1 a.m.: there is a receipt.' }, excludes: ['ziliani'],
      claim: { kind: 'at', who: 'ziliani', where: 'bergamo', from: H(20), to: H(25) } },
    f_ilenia_admits: { text: { it: 'Ilenia ammette di essere stata nel cortile dopo le 22.', en: 'Ilenia admits she was in the courtyard after 22:00.' }, who: 'ilenia', pillar: 'presence' },
    f_motive: { text: { it: 'Ilenia ha un debito di trentamila euro; sapeva quanto valeva il violoncello.', en: 'Ilenia owes thirty thousand euros; she knew what the cello was worth.' }, who: 'ilenia' },
    f_glove_dario: { false: true, text: { it: 'Un guanto con scritto DARIO era vicino alla porta.', en: 'A glove marked DARIO was by the door.' }, who: 'dario', pillar: 'presence',
      claim: { kind: 'seen', who: 'dario', where: 'bottega', from: H(19, 30), to: H(30, 30) }, invalidatedBy: 'f_glove_planted' },
    f_glove_planted: { planted: true, excludes: ['dario'], text: { it: 'Il nome sul guanto è scritto con un pennarello che in bottega non esiste. Il guanto è nuovo: qualcuno lo ha messo lì.', en: 'The name on the glove is in a marker the workshop doesn\'t own. The glove is new: someone put it there.' } }
  },

  statements: {
    s_gemma_1: { who: 'gemma', it: 'Ho chiuso io alle sette e mezza. Ilenia è uscita con me. Stamattina la porta dietro era così.', en: 'I locked up at half seven. Ilenia left with me. This morning the back door was like that.' },
    s_gemma_2: { who: 'gemma', it: 'Le chiavi della vetrina e degli astucci? Io e Ilenia. Nessun altro.', en: 'Keys to the display and the cases? Me and Ilenia. No one else.', gives: ['f_keys'] },
    s_bassi_1: { who: 'bassi', it: 'Il martedì lavo il cortile alle dieci. Alle dieci e mezza ero a letto, con la radio.', en: 'Tuesdays I wash the courtyard at ten. By half ten I was in bed with the radio on.', gives: ['f_washed'] },
    s_valtorta_1: { who: 'valtorta', it: 'Ermes Valtorta, per l\'assicurazione. Sono arrivato alle sette meno un quarto. Il guanto era vicino alla porta: ve l\'ho già imbustato. Prego.', en: 'Ermes Valtorta, for the insurer. I got here at a quarter to seven. The glove was by the door: I\'ve bagged it for you. You\'re welcome.' },
    s_il_1: { who: 'ilenia', lie: true, it: 'Sono uscita con Gemma alle sette e mezza e sono andata a casa, all\'Isola. Non sono più uscita.', en: 'I left with Gemma at half seven and went home to Isola. I didn\'t go out again.',
      claim: { kind: 'at', who: 'ilenia', where: 'casa_ilenia', from: H(19, 45), to: H(30, 30) }, contradictedBy: ['f_varnish_log', 'f_varnish_print'], reveals: ['s_il_2'],
      broken: { it: '…Va bene. Sono tornata per la seconda mano. Gemma non lo sa: non voleva straordinari.', en: '…All right. I came back for the second coat. Gemma doesn\'t know: she didn\'t want overtime.' } },
    s_il_2: { who: 'ilenia', lie: true, hidden: true, it: 'Ho finito alle nove e alle nove e un quarto ero sul tram. Il violoncello era al suo posto.', en: 'I finished at nine and by quarter past I was on the tram. The cello was where it belonged.',
      claim: { kind: 'at', who: 'ilenia', where: 'casa_ilenia', from: H(21, 45), to: H(30, 30) }, contradictedBy: ['f_sole_ilenia'], reveals: ['s_il_3'],
      broken: { it: 'Il cortile lavato… non ci avevo pensato.', en: 'The washed courtyard… I hadn\'t thought of that.' } },
    s_il_3: { who: 'ilenia', hidden: true, it: 'Ero nel cortile, sì. Lunedì Ziliani ha detto «ottantamila». Io ne devo trenta a gente che non aspetta. Non dico altro senza avvocato.', en: 'I was in the courtyard, yes. On Monday Ziliani said "eighty thousand". I owe thirty to people who don\'t wait. I\'m saying nothing else without a lawyer.', gives: ['f_ilenia_admits', 'f_motive'] },
    s_dario_1: { who: 'dario', it: 'Ho staccato alle sei. Dalle undici ero a casa al Giambellino, mia sorella era sveglia con il bambino.', en: 'I clocked off at six. From eleven I was home in Giambellino; my sister was up with the baby.',
      claim: { kind: 'at', who: 'dario', where: 'casa_dario', from: H(23), to: H(30, 30) } },
    s_dario_2: { who: 'dario', requires: ['f_glove_dario'], it: 'È il mio tipo di guanto, sì. Ma io il nome lo scrivo col pennarello argento, quello appeso al banco. Guardate gli altri.', en: 'It\'s my kind of glove, sure. But I write my name with the silver marker hanging by the bench. Look at the others.' },
    s_zil_1: { who: 'ziliani', lie: true, it: 'In quella bottega? Mai messo piede. Compro da collezionisti, non da artigiani.', en: 'That workshop? Never set foot in it. I buy from collectors, not craftsmen.',
      claim: { kind: 'never', who: 'ziliani', where: 'bottega' }, contradictedBy: ['f_visit_ziliani'], reveals: ['s_zil_2'],
      broken: { it: 'Lunedì. Una visita di cortesia. Non è un reato.', en: 'Monday. A courtesy call. That\'s not a crime.' } },
    s_zil_2: { who: 'ziliani', hidden: true, it: 'Ho offerto ottantamila per il Bossi e la signora Ferrandi ha detto no. Ieri sera ero a Bergamo, a cena, fino all\'una. Ecco la ricevuta.', en: 'I offered eighty thousand for the Bossi and Ms Ferrandi said no. Last night I was in Bergamo at dinner until one. Here\'s the receipt.', gives: ['f_zil_alibi'] }
  },

  solution: { culprit: 'ilenia', presence: ['f_sole_ilenia', 'f_ilenia_admits'], means: ['f_varnish_print', 'f_keys'], time: ['f_lamp'] },
  planted: 'f_glove_planted',

  outro: {
    solved: [
      { who: 'brivio', it: 'Il violoncello era in un furgone a Corsico, avvolto in una coperta. Intero.', en: 'The cello was in a van in Corsico, wrapped in a blanket. In one piece.' },
      { who: 'colombo', it: 'Ilenia non ha detto chi doveva comprarlo. Ma ha guardato Ziliani come si guarda un tram perso.', en: 'Ilenia didn\'t say who was meant to buy it. But she looked at Ziliani the way you look at a missed tram.' },
      { who: 'brivio', it: 'Buon primo giorno, Ricci.', en: 'Good first day, Ricci.' }
    ],
    archived: [
      { who: 'brivio', it: 'Il pubblico ministero ha archiviato. Non avevamo una teoria che stesse in piedi.', en: 'The prosecutor has shelved it. We didn\'t have a theory that stood up.' }
    ],
    planted: [
      { who: 'sangalli', it: 'Quel guanto è nuovo di zecca e scritto con un pennarello che qui non c\'è. È come trovare il parmigiano sul risotto al nero: qualcuno ce l\'ha messo.', en: 'That glove is brand new and marked with a pen nobody here owns. Like parmesan on squid-ink risotto: somebody put it there.' },
      { who: 'brivio', it: 'Lo segni sul quaderno rosso. E si ricordi chi ce l\'ha consegnato.', en: 'Write it in the red notebook. And remember who handed it to us.' }
    ]
  }
};
