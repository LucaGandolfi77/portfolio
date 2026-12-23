/* Case 3 — Città Studi, pomeriggio di sole. Invented institute, invented people. Times: minutes from midnight. */
const H = (h, m = 0) => h * 60 + m;

export default {
  id: 'studi', n: 3,
  title: { it: 'Il tè di Città Studi', en: 'The Città Studi Tea' },
  place: { it: 'Città Studi · pomeriggio, sole', en: 'Città Studi · afternoon, sun' },
  scene: 'scene_studi', weather: 'sun', hour: 'afternoon', music: 'studi',
  brief: {
    it: 'Una dottoranda si è addormentata sul bancone del laboratorio dopo un sorso di tè. In ospedale hanno trovato un sedativo. Sta bene; la sua tesi doveva essere consegnata alle cinque.',
    en: 'A PhD student fell asleep at her lab bench after a sip of tea. The hospital found a sedative. She\'s fine; her thesis was due at five.'
  },
  intro: [
    { who: 'narr', it: 'Giovedì, 17:20. Il sole basso entra di traverso dalle finestre dell\'Istituto Ventura e accende la polvere.', en: 'Thursday, 17:20. Low sun slants through the windows of the Ventura Institute and lights up the dust.' },
    { who: 'colombo', it: 'Elisa Marchetti, terzo anno di dottorato. Alle tre e quaranta beve il tè dal suo thermos e crolla sul bancone. Si è svegliata in ambulanza.', en: 'Elisa Marchetti, third-year PhD. At twenty to four she drinks tea from her flask and slumps on the bench. Woke up in the ambulance.' },
    { who: 'sangalli', it: 'Un sedativo nel tè. Roba da laboratorio, non da farmacia. Qui dentro ci sono tre armadi pieni.', en: 'A sedative in the tea. Lab stock, not pharmacy stuff. There are three cabinets full of it in here.' },
    { who: 'brivio', it: 'L\'università ha già mandato un consulente. Indovini chi.', en: 'The university has already sent a consultant. Guess who.' }
  ],
  people: {
    matteo:   { name: 'Matteo Rinaldi', role: { it: 'dottorando', en: 'PhD student' }, model: 'c_matteo' },
    sormani:  { name: 'Adele Sormani', role: { it: 'professoressa, relatrice', en: 'professor, supervisor' }, model: 'c_sormani' },
    basile:   { name: 'Ruggero Basile', role: { it: 'tecnico di laboratorio', en: 'lab technician' }, model: 'c_basile' },
    elisa:    { name: 'Elisa Marchetti', role: { it: 'dottoranda, la vittima', en: 'PhD student, the victim' }, model: 'c_elisa' },
    valtorta: { name: 'Ermes Valtorta', role: { it: 'consulente dell\'università', en: 'university\'s consultant' }, model: 'c_valtorta' }
  },
  suspects: ['matteo', 'sormani', 'basile'],
  places: { cucina: { it: 'cucinetta', en: 'kitchenette' }, strumenti: { it: 'sala strumenti', en: 'instrument room' }, armadio: { it: 'armadio farmaci', en: 'drug cabinet' }, commissione: { it: 'commissione (2° piano)', en: 'committee (2nd floor)' }, laboratorio: { it: 'laboratorio', en: 'lab' } },

  items: [
    { id: 'i_thermos', icon: 'flask', name: { it: 'Thermos di Elisa', en: 'Elisa\'s flask' },
      desc: { it: 'Un thermos verde con un adesivo «E.M.». Dentro, due dita di tè freddo. Ne prelevi un campione.', en: 'A green flask with an "E.M." sticker. Two fingers of cold tea inside. You take a sample.' },
      evidence: 'ev_tea', fallback: [0.45, 0.5] },
    { id: 'i_register', icon: 'book', name: { it: 'Registro dell\'armadio farmaci', en: 'Drug cabinet log' },
      desc: { it: 'Ogni prelievo va firmato. Alle 14:10: «2 cp. sedativo — per prova — R.B.». L\'inchiostro è diverso dalle righe sopra.', en: 'Every withdrawal must be signed. At 14:10: "2 tabs sedative — for a test — R.B.". The ink differs from the lines above.' },
      evidence: 'ev_register', fallback: [0.82, 0.4] },
    { id: 'i_instrument', icon: 'box', name: { it: 'Cromatografo', en: 'Chromatograph' },
      desc: { it: 'Il registro della macchina: sessione di Matteo aperta alle 14:00 e chiusa alle 16:00. Nessun comando dalle 14:05 alle 14:40.', en: 'The machine log: Matteo\'s session opened at 14:00, closed at 16:00. No commands from 14:05 to 14:40.' },
      facts: ['f_idle_gap'], fallback: [0.18, 0.4] },
    { id: 'i_sink', icon: 'cup', name: { it: 'Lavello della cucinetta', en: 'Kitchenette sink' },
      desc: { it: 'Una tazza con una grande M dipinta, sciacquata da poco: ancora gocce sul fondo. Matteo la usa ogni giorno, dicono.', en: 'A mug with a big painted M, recently rinsed: drops still in the bottom. Matteo uses it every day, they say.' },
      facts: ['f_mug'], fallback: [0.62, 0.75] },
    { id: 'i_printout', icon: 'paper', name: { it: 'Mail stampata', en: 'Printed email' },
      desc: { it: 'Sul bancone di Elisa, una mail della professoressa a entrambi i dottorandi: «Un solo posto. Lo prende chi consegna prima.»', en: 'On Elisa\'s bench, the professor\'s email to both students: "One position. Whoever submits first gets it."' },
      facts: ['f_email'], fallback: [0.32, 0.62] },
    { id: 'i_minutes', icon: 'paper', name: { it: 'Verbale della commissione', en: 'Committee minutes' },
      desc: { it: 'Riunione al secondo piano, 14:00–16:10. Cinque firme, tra cui quella di Sormani, che non è mai uscita.', en: 'Meeting on the second floor, 14:00–16:10. Five signatures, Sormani\'s among them; she never left.' },
      facts: ['f_commission'], fallback: [0.12, 0.75] },
    { id: 'i_blister', icon: 'box', name: { it: 'Blister in busta', en: 'Bagged blister pack' },
      desc: { it: 'Il consulente Valtorta lo ha trovato nell\'armadietto di Basile. Mancano due compresse.', en: 'Consultant Valtorta found it in Basile\'s locker. Two tablets are missing.' },
      evidence: 'ev_blister', fallback: [0.7, 0.25] },
    { id: 'i_plant', icon: 'plant', name: { it: 'Pianta sul davanzale', en: 'Plant on the sill' }, noise: true,
      desc: { it: 'Un basilico che qualcuno annaffia con l\'acqua distillata. Sta benissimo.', en: 'A basil plant somebody waters with distilled water. It\'s thriving.' }, fallback: [0.92, 0.7] }
  ],

  evidence: {
    ev_tea:      { icon: 'flask', name: { it: 'Campione di tè', en: 'Tea sample' }, desc: { it: 'Dal thermos di Elisa.', en: 'From Elisa\'s flask.' } },
    ev_register: { icon: 'book', name: { it: 'Firma «R.B.»', en: '"R.B." signature' }, desc: { it: 'Inchiostro da confrontare.', en: 'Ink to compare.' } },
    ev_blister:  { icon: 'box', name: { it: 'Blister', en: 'Blister pack' }, desc: { it: 'Consegnato dal consulente Valtorta.', en: 'Handed over by consultant Valtorta.' }, surface: 'f_blister_basile' }
  },

  labs: [
    { id: 'l_tox', type: 'tox', input: 'ev_tea', gives: ['f_tea_sedative'],
      params: {
        reagents: [{ id: 'mar', label: { it: 'Reagente A', en: 'Reagent A' } }, { id: 'zim', label: { it: 'Reagente B', en: 'Reagent B' } }, { id: 'dra', label: { it: 'Reagente C', en: 'Reagent C' } }],
        results: { mar: '#e9e4da', zim: '#c46a9a', dra: '#d98a2a' },
        table: [
          { id: 'none', label: { it: 'Solo tè (caffeina)', en: 'Just tea (caffeine)' }, colors: { mar: '#e9e4da', zim: '#e9e4da', dra: '#e9e4da' } },
          { id: 'benzo', label: { it: 'Sedativo (classe benzodiazepine)', en: 'Sedative (benzodiazepine class)' }, colors: { mar: '#e9e4da', zim: '#c46a9a', dra: '#d98a2a' } },
          { id: 'antihist', label: { it: 'Antistaminico', en: 'Antihistamine' }, colors: { mar: '#8a5a2a', zim: '#e9e4da', dra: '#d98a2a' } } ],
        match: 'benzo' } },
    { id: 'l_ink', type: 'ink', input: 'ev_register', gives: ['f_register_forged'],
      params: { bands: [0.3, 0.71], refs: [
        { id: 'basile', label: { it: 'Biro nera di Basile (le sue firme vere)', en: 'Basile\'s black ballpoint (his real signatures)' }, bands: [0.55] },
        { id: 'sormani', label: { it: 'Stilografica blu di Sormani', en: 'Sormani\'s blue fountain pen' }, bands: [0.12, 0.4] },
        { id: 'matteo', label: { it: 'Penna gel verde di Matteo', en: 'Matteo\'s green gel pen' }, bands: [0.3, 0.71] } ], match: 'matteo' } },
    { id: 'l_print', type: 'prints', input: 'ev_blister', gives: ['f_blister_planted'],
      params: {
        latent: { pattern: 'whorl', minutiae: [[0.42, 0.38, 'fork'], [0.6, 0.55, 'ending'], [0.36, 0.66, 'dot']] },
        cards: [
          { id: 'basile', label: 'Ruggero Basile', pattern: 'arch', minutiae: [[0.42, 0.38, 'fork'], [0.6, 0.55, 'ending'], [0.36, 0.66, 'dot']] },
          { id: 'matteo', label: 'Matteo Rinaldi', pattern: 'loop', minutiae: [[0.5, 0.4, 'ending'], [0.6, 0.6, 'fork'], [0.3, 0.6, 'dot']] },
          { id: 'valtorta', label: { it: 'Ermes Valtorta (impronte di esclusione)', en: 'Ermes Valtorta (elimination prints)' }, pattern: 'whorl', minutiae: [[0.42, 0.38, 'fork'], [0.6, 0.55, 'ending'], [0.36, 0.66, 'dot']] },
          { id: 'sormani', label: 'Adele Sormani', pattern: 'whorl', minutiae: [[0.42, 0.38, 'ending'], [0.6, 0.55, 'fork'], [0.36, 0.66, 'dot']] } ],
        match: 'valtorta' } }
  ],

  facts: {
    f_tea_sedative: { text: { it: 'Nel tè di Elisa c\'è un sedativo della classe delle benzodiazepine, lo stesso che sta nell\'armadio del laboratorio.', en: 'Elisa\'s tea contains a benzodiazepine-class sedative, the same one kept in the lab cabinet.' }, pillar: 'means' },
    f_register_forged: { text: { it: 'La firma «R.B.» delle 14:10 è scritta con la penna gel verde di Matteo: ha prelevato lui le due compresse, firmando come Basile.', en: 'The 14:10 "R.B." signature is in Matteo\'s green gel pen: he took the two tablets, signing as Basile.' },
      who: 'matteo', pillar: 'means', claim: { kind: 'seen', who: 'matteo', where: 'armadio', from: H(14, 10), to: H(14, 10) }, board: H(14, 10) },
    f_idle_gap: { text: { it: 'Al cromatografo nessun comando dalle 14:05 alle 14:40: la sessione di Matteo era aperta, ma lui non c\'era per forza.', en: 'No commands on the chromatograph from 14:05 to 14:40: Matteo\'s session was open, but he wasn\'t necessarily there.' }, who: 'matteo', pillar: 'time', board: H(14, 5) },
    f_mug: { text: { it: 'La tazza di Matteo è stata sciacquata da poco nella cucinetta, dove stava il thermos.', en: 'Matteo\'s mug was recently rinsed in the kitchenette, where the flask was.' }, who: 'matteo', pillar: 'presence',
      claim: { kind: 'seen', who: 'matteo', where: 'cucina', from: H(13), to: H(17) } },
    f_thermos_window: { text: { it: 'Dalle 14:30 alle 14:40 il thermos è rimasto da solo in cucinetta.', en: 'From 14:30 to 14:40 the flask sat alone in the kitchenette.' }, pillar: 'time', board: H(14, 30) },
    f_email: { text: { it: 'Sormani ha scritto ai due dottorandi: un solo posto, a chi consegna prima.', en: 'Sormani wrote to both students: one position, for whoever submits first.' },
      claim: { kind: 'is', who: 'position', what: 'competition', value: 'yes' } },
    f_commission: { text: { it: 'Dalle 14:00 alle 16:10 Sormani era in commissione al secondo piano, con quattro colleghi.', en: 'From 14:00 to 16:10 Sormani sat on a committee on the second floor with four colleagues.' }, excludes: ['sormani'],
      claim: { kind: 'at', who: 'sormani', where: 'commissione', from: H(14), to: H(16, 10) } },
    f_matteo_admits: { text: { it: 'Matteo ammette di essere andato in cucinetta mentre Elisa era al telefono.', en: 'Matteo admits he went to the kitchenette while Elisa was on the phone.' }, who: 'matteo', pillar: 'presence' },
    f_motive_matteo: { text: { it: 'Senza quel posto, Matteo perde la borsa e il permesso di restare in Italia.', en: 'Without that position, Matteo loses his grant and his permit to stay in Italy.' }, who: 'matteo' },
    f_blister_basile: { false: true, text: { it: 'Nell\'armadietto di Basile c\'era un blister di sedativo con due compresse mancanti.', en: 'A sedative blister pack with two tablets missing was in Basile\'s locker.' }, who: 'basile', pillar: 'means',
      claim: { kind: 'seen', who: 'basile', where: 'armadio', from: H(14), to: H(15) }, invalidatedBy: 'f_blister_planted' },
    f_blister_planted: { planted: true, excludes: ['basile'], text: { it: 'Sul blister c\'è una sola impronta: quella di Valtorta, che dice di averlo preso con i guanti. Nessuna di Basile, che i guanti non li porta mai.', en: 'The blister has a single print: Valtorta\'s, though he says he wore gloves. None of Basile\'s, and Basile never wears gloves.' },
      claim: { kind: 'is', who: 'blister', what: 'touched_by_valtorta', value: 'yes' } }
  },

  statements: {
    s_elisa_1: { who: 'elisa', it: 'Alle due e mezza ho riempito il thermos in cucinetta. È squillato il telefono: era la professoressa. Sono stata dieci minuti in corridoio.', en: 'At half two I filled the flask in the kitchenette. The phone rang: it was the professor. I spent ten minutes in the corridor.', gives: ['f_thermos_window'] },
    s_elisa_2: { who: 'elisa', it: 'Matteo scrive solo con la penna verde. È una fissa, ne ha una scatola. Io lo prendevo in giro.', en: 'Matteo only writes in green pen. It\'s a fixation, he has a box of them. I used to tease him.' },
    s_valtorta_1: { who: 'valtorta', lie: true, it: 'Il blister era nell\'armadietto di Basile, dietro le scarpe. L\'ho preso con i guanti, ovviamente. Sono del mestiere.', en: 'The blister was in Basile\'s locker, behind his shoes. I picked it up with gloves, obviously. I know the job.',
      claim: { kind: 'is', who: 'blister', what: 'touched_by_valtorta', value: 'no' }, contradictedBy: ['f_blister_planted'],
      broken: { it: 'Un guanto si sarà strappato. Succede. Vuole insegnarmi il mestiere, lei?', en: 'A glove must have torn. It happens. Are you going to teach me the job?' } },
    s_matteo_1: { who: 'matteo', lie: true, it: 'Dalle due alle quattro sono stato al cromatografo. Non mi sono mosso: guardate il registro della macchina.', en: 'From two to four I was at the chromatograph. I didn\'t move: check the machine log.',
      claim: { kind: 'at', who: 'matteo', where: 'strumenti', from: H(14), to: H(16) }, contradictedBy: ['f_register_forged'], reveals: ['s_matteo_2'],
      broken: { it: 'La penna verde. Certo. La penna verde.', en: 'The green pen. Of course. The green pen.' } },
    s_matteo_2: { who: 'matteo', hidden: true, it: 'Volevo solo che dormisse un pomeriggio. Che consegnasse domani. Se non prendo quel posto devo tornare a casa, e a casa hanno venduto la terra per mandarmi qui.', en: 'I just wanted her to sleep one afternoon. To submit tomorrow. If I don\'t get that position I have to go home, and back home they sold the land to send me here.', gives: ['f_matteo_admits', 'f_motive_matteo'] },
    s_sormani_1: { who: 'sormani', lie: true, it: 'Elisa e Matteo sono due ottimi ricercatori. Non li ho mai messi in competizione: non è il mio metodo.', en: 'Elisa and Matteo are both excellent researchers. I never set them against each other: that\'s not my way.',
      claim: { kind: 'is', who: 'position', what: 'competition', value: 'no' }, contradictedBy: ['f_email'], reveals: ['s_sormani_2'],
      broken: { it: '…È l\'università. Un posto, due bravi. Non l\'ho inventata io, la matematica.', en: '…That\'s the university. One post, two good people. I didn\'t invent the arithmetic.' } },
    s_sormani_2: { who: 'sormani', hidden: true, it: 'Dalle due alle quattro e dieci ero in commissione al secondo piano. Ho telefonato a Elisa da lì, alle due e mezza, per i dati.', en: 'From two to ten past four I was on a committee on the second floor. I phoned Elisa from there at half two about the data.' },
    s_basile_1: { who: 'basile', it: 'I guanti? Io no, mai: sono allergico al nitrile, ho le mani a pezzi. E quella firma non è mia: io scrivo «Basile», intero.', en: 'Gloves? Not me, never: I\'m allergic to nitrile, my hands are wrecked. And that signature isn\'t mine: I write "Basile" in full.' }
  },

  solution: { culprit: 'matteo', presence: ['f_mug', 'f_matteo_admits'], means: ['f_register_forged', 'f_matteo_admits'], time: ['f_thermos_window', 'f_idle_gap'] },
  planted: 'f_blister_planted',

  outro: {
    solved: [
      { who: 'brivio', it: 'Lesioni e somministrazione di sostanze. Il giudice terrà conto di tutto, anche della mail.', en: 'Injury and administering a substance. The judge will weigh everything, the email too.' },
      { who: 'colombo', it: 'Elisa ha consegnato la tesi con tre giorni di proroga. Ha chiesto di non togliere a Matteo la borsa. Non dipende da lei.', en: 'Elisa submitted her thesis with a three-day extension. She asked that Matteo keep his grant. It isn\'t up to her.' },
      { who: 'sangalli', it: 'Ci sono giorni in cui il colpevole è uno, e la colpa è di tanti.', en: 'Some days the culprit is one person and the blame belongs to many.' }
    ],
    archived: [
      { who: 'brivio', it: 'Ignoti. Elisa continua a bere il tè dal thermos, ma lo tiene nello zaino.', en: 'Person unknown. Elisa still drinks tea from her flask, but she keeps it in her backpack.' }
    ],
    planted: [
      { who: 'sangalli', it: 'Un blister con un\'impronta sola, e indovina di chi. Il quaderno rosso si allunga.', en: 'A blister with a single print on it, and guess whose. The red notebook grows.' },
      { who: 'brivio', it: 'Basta così. Questa settimana chiediamo i registri del deposito.', en: 'That\'s enough. This week we ask for the archive logs.' }
    ]
  }
};
