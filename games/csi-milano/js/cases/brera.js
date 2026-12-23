/* Case 4 — Brera, neve di sera. The Unit's own evidence archive is broken into. Invented archive and people.
   carry: red-notebook entries from earlier cases become facts here (the case is solvable without them). */
const H = (h, m = 0) => h * 60 + m;

export default {
  id: 'brera', n: 4,
  title: { it: 'Il deposito di Brera', en: 'The Brera Archive' },
  place: { it: 'Brera · sera, neve', en: 'Brera · evening, snow' },
  scene: 'scene_brera', weather: 'snow', hour: 'evening', music: 'brera',
  brief: {
    it: 'Qualcuno è entrato nel deposito reperti del Nucleo. Mancano i rapporti dei tre casi precedenti. Al loro posto, un rapporto firmato da uno di noi.',
    en: 'Someone got into the Unit\'s evidence archive. The reports on the last three cases are gone. In their place, a report signed by one of us.'
  },
  intro: [
    { who: 'narr', it: 'Martedì, 23:30. Ha nevicato su Brera. Il cortile del deposito è bianco e zitto.', en: 'Tuesday, 23:30. Snow has fallen on Brera. The archive courtyard is white and silent.' },
    { who: 'brivio', it: 'Stavolta tocca a casa nostra, Ricci. La porta del deposito era accostata, le scatole dei nostri ultimi tre fascicoli aperte.', en: 'This time it\'s our own house, Ricci. The archive door was ajar, the boxes for our last three files open.' },
    { who: 'colombo', it: 'Hanno lasciato un regalo: un rapporto che dice che i reperti «falsi» erano autentici. Firmato Teo Sangalli.', en: 'They left a present: a report saying the "fake" items were genuine. Signed Teo Sangalli.' },
    { who: 'sangalli', it: 'Io quel rapporto non l\'ho mai scritto. Lo giuro su mia nonna e sul suo ragù.', en: 'I never wrote that report. I swear on my grandmother and her ragù.' },
    { who: 'brivio', it: 'Lo tratti come un caso qualunque. Anche lui.', en: 'Treat it like any other case. Him included.' }
  ],
  carryIntro: [
    { who: 'brivio', it: 'Apra il quaderno rosso. Quello che ha segnato nei casi passati, adesso conta.', en: 'Open the red notebook. What you wrote down in the past cases counts now.' }
  ],
  people: {
    valtorta: { name: 'Ermes Valtorta', role: { it: 'perito privato, ex tecnico del Nucleo', en: 'private assessor, former Unit technician' }, model: 'c_valtorta' },
    sangalli: { name: 'Teo Sangalli', role: { it: 'chimico del Nucleo', en: 'Unit chemist' }, model: 'c_sangalli' },
    ottavio:  { name: 'Ottavio Re', role: { it: 'custode del deposito', en: 'archive keeper' }, model: 'c_ottavio' },
    lucia:    { name: 'Lucia Ferrario', role: { it: 'portinaia di notte', en: 'night porter' }, model: 'c_lucia' },
    brivio:   { name: 'Ada Brivio', role: { it: 'commissaria', en: 'chief inspector' }, model: 'c_brivio' }
  },
  suspects: ['valtorta', 'sangalli', 'ottavio'],
  places: { deposito: { it: 'deposito', en: 'archive' }, ristorante: { it: 'ristorante (corso Garibaldi)', en: 'restaurant (corso Garibaldi)' }, laboratorio: { it: 'laboratorio del Nucleo', en: 'Unit lab' }, casa_ottavio: { it: 'casa di Ottavio', en: 'Ottavio\'s flat' }, portineria: { it: 'portineria', en: 'porter\'s lodge' } },
  boardFrom: H(19), boardTo: H(24),

  items: [
    { id: 'i_snow', icon: 'snow', name: { it: 'Impronte nella neve', en: 'Prints in the snow' },
      desc: { it: 'Un solo paio di impronte, nette, dal portone alla porta del deposito e ritorno. Fai un calco.', en: 'A single set of prints, crisp, from the gate to the archive door and back. You take a cast.' },
      evidence: 'ev_snowcast', fallback: [0.5, 0.78] },
    { id: 'i_window', icon: 'window', name: { it: 'Finestrella del deposito', en: 'Archive window' },
      desc: { it: 'Il vetro della finestrella accanto alla porta è rotto verso l\'interno, all\'altezza della maniglia. Qualcuno ha infilato un braccio.', en: 'The small pane beside the door is broken inwards, level with the handle. Someone reached in.' },
      facts: ['f_window'], fallback: [0.72, 0.42] },
    { id: 'i_coat', icon: 'coat', name: { it: 'Cappotto di Valtorta', en: 'Valtorta\'s coat' },
      desc: { it: 'Valtorta è arrivato «per aiutare» e ha appeso il cappotto in portineria. Nel risvolto della manica brillano due schegge di vetro.', en: 'Valtorta turned up "to help" and hung his coat in the lodge. Two glass splinters glint in the sleeve cuff.' },
      evidence: 'ev_cuff', fallback: [0.2, 0.55] },
    { id: 'i_webcam', icon: 'cam', name: { it: 'Telecamera del cortile', en: 'Courtyard camera' },
      desc: { it: 'La telecamera condominiale registra il cortile. L\'orologio, dice Lucia, non lo ha mai regolato nessuno.', en: 'The building camera records the courtyard. Nobody has ever set its clock, Lucia says.' },
      evidence: 'ev_footage', fallback: [0.86, 0.2] },
    { id: 'i_report', icon: 'paper', name: { it: 'Rapporto firmato Sangalli', en: 'Report signed Sangalli' },
      desc: { it: 'Tre pagine: i reperti di Ripa, Isola e Città Studi sarebbero «autentici e correttamente repertati». Firma: T. Sangalli.', en: 'Three pages: the Ripa, Isola and Città Studi items are "genuine and properly collected". Signed: T. Sangalli.' },
      evidence: 'ev_report', fallback: [0.4, 0.3] },
    { id: 'i_mat', icon: 'key', name: { it: 'Zerbino', en: 'Doormat' },
      desc: { it: 'Sotto lo zerbino del deposito, un rettangolo asciutto della forma di una chiave. La chiave non c\'è.', en: 'Under the archive doormat, a dry rectangle the shape of a key. The key is gone.' },
      facts: ['f_mat'], fallback: [0.62, 0.62] },
    { id: 'i_boxes', icon: 'box', name: { it: 'Scatole aperte', en: 'Opened boxes' }, noise: true,
      desc: { it: 'Tre scatole aperte con ordine, le altre trecento intatte. Chi è entrato sapeva cosa cercare.', en: 'Three boxes opened neatly, the other three hundred untouched. Whoever came in knew what to look for.' }, fallback: [0.3, 0.2] },
    { id: 'i_bike', icon: 'box', name: { it: 'Bicicletta innevata', en: 'Snowed-in bicycle' }, noise: true,
      desc: { it: 'Coperta da cinque centimetri di neve. Non si muove da prima delle nove e mezza.', en: 'Under five centimetres of snow. It hasn\'t moved since before half nine.' }, fallback: [0.1, 0.8] }
  ],

  evidence: {
    ev_snowcast: { icon: 'shoe', name: { it: 'Calco nella neve', en: 'Snow cast' }, desc: { it: 'Suola liscia, tacco netto.', en: 'Smooth sole, sharp heel.' } },
    ev_cuff:     { icon: 'glass', name: { it: 'Schegge dal risvolto', en: 'Splinters from the cuff' }, desc: { it: 'Dal cappotto di Valtorta.', en: 'From Valtorta\'s coat.' } },
    ev_footage:  { icon: 'cam', name: { it: 'Registrazione del cortile', en: 'Courtyard footage' }, desc: { it: 'L\'orologio è sbagliato.', en: 'The clock is wrong.' } },
    ev_report:   { icon: 'paper', name: { it: 'Firma «T. Sangalli»', en: '"T. Sangalli" signature' }, desc: { it: 'Inchiostro da confrontare.', en: 'Ink to compare.' }, surface: 'f_report_teo' }
  },

  labs: [
    { id: 'l_sole', type: 'sole', input: 'ev_snowcast', gives: ['f_sole_valtorta'],
      params: { print: { tread: 'smooth', size: 43 }, shoes: [
        { id: 'valtorta', label: { it: 'Valtorta — scarpe di cuoio', en: 'Valtorta — leather shoes' }, tread: 'smooth', size: 43 },
        { id: 'sangalli', label: { it: 'Sangalli — scarpe da ginnastica', en: 'Sangalli — trainers' }, tread: 'wave', size: 42 },
        { id: 'ottavio', label: { it: 'Ottavio — pantofole', en: 'Ottavio — slippers' }, tread: 'grid', size: 41 },
        { id: 'lucia', label: { it: 'Lucia — stivali', en: 'Lucia — boots' }, tread: 'lug', size: 39 } ], match: 'valtorta' } },
    { id: 'l_glass', type: 'glass', input: 'ev_cuff', gives: ['f_glass_cuff'],
      params: { fragment: 1.5166, refs: [
        { id: 'archive', label: { it: 'Finestrella del deposito', en: 'Archive window' }, ri: 1.5166 },
        { id: 'glasses', label: { it: 'Lenti degli occhiali di Valtorta', en: 'Valtorta\'s spectacle lenses' }, ri: 1.5230 },
        { id: 'car', label: { it: 'Finestrino di un\'auto', en: 'Car window' }, ri: 1.5190 } ], match: 'archive' } },
    { id: 'l_clock', type: 'clock', input: 'ev_footage', gives: ['f_cam'],
      params: { knownReal: H(21, 30), knownCam: H(20, 52), eventCam: H(21, 37),
        knownCaption: { it: 'Smette di nevicare: Lucia spegne la luce del portone (alle 21:30, dice)', en: 'The snow stops: Lucia switches off the gate light (at 21:30, she says)' },
        eventCaption: { it: 'Un uomo in cappotto lungo grigio, fazzoletto giallo nel taschino, alla porta del deposito', en: 'A man in a long grey coat, yellow pocket square, at the archive door' } } },
    { id: 'l_ink', type: 'ink', input: 'ev_report', gives: ['f_report_forged'],
      params: { bands: [0.18, 0.64], refs: [
        { id: 'teo', label: { it: 'Stilografica di Teo (firme sui registri)', en: 'Teo\'s fountain pen (log signatures)' }, bands: [0.35, 0.5] },
        { id: 'office', label: { it: 'Biro del Nucleo', en: 'Unit ballpoint' }, bands: [0.55] },
        { id: 'tech', label: { it: 'Pennarello tecnico nero (lo stesso del guanto di Ripa)', en: 'Black technical marker (the same as the Ripa glove)' }, bands: [0.18, 0.64] } ], match: 'tech' } }
  ],

  facts: {
    f_snowstop: { text: { it: 'Ha smesso di nevicare alle 21:30: le impronte nel cortile sono tutte successive.', en: 'The snow stopped at 21:30: every print in the courtyard is later.' }, board: H(21, 30) },
    f_window: { text: { it: 'La finestrella è stata rotta da fuori per arrivare alla maniglia.', en: 'The small pane was broken from outside to reach the handle.' } },
    f_mat: { text: { it: 'La chiave di riserva stava sotto lo zerbino. Adesso non c\'è.', en: 'The spare key was kept under the mat. It\'s gone now.' } },
    f_sole_valtorta: { text: { it: 'Il calco è una suola liscia di cuoio, misura 43: le scarpe di Valtorta. Non quelle di Teo né di Ottavio.', en: 'The cast is a smooth leather sole, size 43: Valtorta\'s shoes. Not Teo\'s or Ottavio\'s.' },
      who: 'valtorta', pillar: 'presence', excludes: ['sangalli', 'ottavio'], claim: { kind: 'seen', who: 'valtorta', where: 'deposito', from: H(21, 30), to: H(23, 30) } },
    f_glass_cuff: { text: { it: 'Le schegge nel risvolto di Valtorta vengono dalla finestrella del deposito: è lui che ha infilato il braccio.', en: 'The splinters in Valtorta\'s cuff come from the archive window: he\'s the one who reached in.' }, who: 'valtorta', pillar: 'means' },
    f_cam: { text: { it: 'Telecamera corretta: alle 22:15 l\'uomo con il fazzoletto giallo è alla porta del deposito. Valtorta porta un fazzoletto giallo.', en: 'Corrected camera: at 22:15 the man with the yellow pocket square is at the archive door. Valtorta wears a yellow pocket square.' },
      who: 'valtorta', pillar: 'time', claim: { kind: 'seen', who: 'valtorta', where: 'deposito', from: H(22, 15), to: H(22, 15) }, board: H(22, 15) },
    f_key_known: { text: { it: 'Della chiave sotto lo zerbino sapevano in pochi: Ottavio, Brivio e chi lavorava al Nucleo quindici anni fa. Valtorta.', en: 'Few knew about the key under the mat: Ottavio, Brivio and whoever worked at the Unit fifteen years ago. Valtorta.' }, who: 'valtorta', pillar: 'means' },
    f_history: { text: { it: 'Brivio cacciò Valtorta dal Nucleo quindici anni fa: aggiustava i risultati. Oggi vende perizie private.', en: 'Brivio threw Valtorta out of the Unit fifteen years ago: he adjusted results. Now he sells private assessments.' }, who: 'valtorta' },
    f_teo_lab: { text: { it: 'Teo ha timbrato l\'uscita dal laboratorio alle 22:00; Lucia lo ha visto andare verso il tram.', en: 'Teo clocked out of the lab at 22:00; Lucia saw him head for the tram.' }, board: H(22) },
    f_ottavio_home: { text: { it: 'Lucia ha chiamato Ottavio alle 22:40 per la porta accostata: è arrivato da casa in pantofole alle 22:50.', en: 'Lucia called Ottavio at 22:40 about the door being ajar: he came over from home in his slippers at 22:50.' }, excludes: ['ottavio'], board: H(22, 40),
      claim: { kind: 'seen', who: 'ottavio', where: 'deposito', from: H(22, 50), to: H(22, 50) } },
    f_report_teo: { false: true, text: { it: 'Un rapporto firmato da Teo dichiara autentici i tre reperti contestati.', en: 'A report signed by Teo declares the three disputed items genuine.' }, who: 'sangalli', pillar: 'means',
      claim: { kind: 'seen', who: 'sangalli', where: 'deposito', from: H(19), to: H(23, 30) }, invalidatedBy: 'f_report_forged' },
    f_report_forged: { planted: true, excludes: ['sangalli'], text: { it: 'La firma di Teo è falsa: scritta con lo stesso pennarello tecnico nero del guanto di Ripa.', en: 'Teo\'s signature is forged: written with the same black technical marker as the Ripa glove.' },
      claim: { kind: 'is', who: 'valtorta_items', what: 'authentic', value: 'no' } },
    f_valtorta_dinner: { text: { it: 'Il ristorante conferma: Valtorta ha pagato il conto alle 21:50 e se n\'è andato.', en: 'The restaurant confirms: Valtorta paid at 21:50 and left.' }, who: 'valtorta', board: H(21, 50) },
    /* red-notebook entries carried from earlier cases */
    f_nb_ripa:  { text: { it: 'Quaderno rosso — Ripa: il guanto falso, scritto a pennarello tecnico, lo consegnò Valtorta.', en: 'Red notebook — Ripa: the fake glove, marked in technical marker, was handed over by Valtorta.' }, who: 'valtorta', pillar: 'means',
      claim: { kind: 'is', who: 'valtorta_items', what: 'authentic', value: 'no' } },
    f_nb_isola: { text: { it: 'Quaderno rosso — Isola: il gemello lavato lo «trovò» Valtorta.', en: 'Red notebook — Isola: the washed cufflink was "found" by Valtorta.' }, who: 'valtorta', pillar: 'means',
      claim: { kind: 'is', who: 'valtorta_items', what: 'authentic', value: 'no' } },
    f_nb_studi: { text: { it: 'Quaderno rosso — Città Studi: sul blister c\'era solo l\'impronta di Valtorta.', en: 'Red notebook — Città Studi: the blister bore only Valtorta\'s print.' }, who: 'valtorta', pillar: 'means',
      claim: { kind: 'is', who: 'valtorta_items', what: 'authentic', value: 'no' } }
  },
  carry: [{ fromCase: 'ripa', fact: 'f_nb_ripa' }, { fromCase: 'isola', fact: 'f_nb_isola' }, { fromCase: 'studi', fact: 'f_nb_studi' }],

  statements: {
    s_lucia_1: { who: 'lucia', it: 'Ha smesso di nevicare alle nove e mezza: ho spento la luce del portone, come sempre. Quella telecamera è indietro da anni.', en: 'The snow stopped at half nine: I switched off the gate light, as always. That camera has been slow for years.', gives: ['f_snowstop'] },
    s_lucia_2: { who: 'lucia', it: 'Il dottor Sangalli è uscito alle dieci, è andato al tram. Alle dieci e quaranta ho visto la porta accostata e ho chiamato il signor Re.', en: 'Dr Sangalli left at ten and went for the tram. At twenty to eleven I saw the door ajar and called Mr Re.', gives: ['f_teo_lab', 'f_ottavio_home'] },
    s_brivio_1: { who: 'brivio', it: 'Valtorta è stato dei nostri, quindici anni fa. L\'ho mandato via io: aggiustava i risultati per chi pagava. Adesso lo pagano le assicurazioni.', en: 'Valtorta was one of us, fifteen years ago. I\'m the one who threw him out: he adjusted results for whoever paid. Now the insurers pay him.', gives: ['f_history'] },
    s_valtorta_1: { who: 'valtorta', lie: true, it: 'Stasera ero a cena in corso Garibaldi, fino alle undici e mezza. Sono venuto appena ho saputo: per aiutare, come sempre.', en: 'Tonight I was at dinner on corso Garibaldi until half eleven. I came as soon as I heard: to help, as always.',
      claim: { kind: 'at', who: 'valtorta', where: 'ristorante', from: H(20), to: H(23, 30) }, contradictedBy: ['f_cam', 'f_sole_valtorta'], reveals: ['s_valtorta_2'], breakGives: ['f_valtorta_dinner'],
      broken: { it: 'Sono passato a vedere. Da fuori. Un ex collega ha il diritto di preoccuparsi.', en: 'I stopped by to look. From outside. A former colleague is entitled to worry.' } },
    s_valtorta_2: { who: 'valtorta', lie: true, hidden: true, it: 'I reperti che vi ho consegnato erano autentici, tutti. Se il vostro chimico dice il contrario, il problema è il vostro chimico.', en: 'Every item I handed you was genuine. If your chemist says otherwise, your chemist is the problem.',
      claim: { kind: 'is', who: 'valtorta_items', what: 'authentic', value: 'yes' }, contradictedBy: ['f_report_forged', 'f_nb_ripa', 'f_nb_isola', 'f_nb_studi'], reveals: ['s_valtorta_3'],
      broken: { it: 'Lo stesso pennarello… Che sciocchezza. Che sciocchezza da principiante.', en: 'The same marker… How stupid. A beginner\'s mistake.' } },
    s_valtorta_3: { who: 'valtorta', hidden: true, it: 'Un Nucleo pubblico che sbaglia tre casi di fila lo chiudono, e le perizie le danno a chi le sa fare. Io le so fare, Brivio. Le ho sempre sapute fare.', en: 'A public Unit that botches three cases in a row gets shut, and the work goes to people who know how. I know how, Brivio. I always did.' },
    s_sangalli_1: { who: 'sangalli', it: 'Alle dieci ho timbrato e sono andato al tram. Io scrivo con la stilografica, lo sanno tutti: quel rapporto è a pennarello.', en: 'At ten I clocked out and went for the tram. I write with a fountain pen, everybody knows: that report is in marker.',
      claim: { kind: 'at', who: 'sangalli', where: 'laboratorio', from: H(19), to: H(22) } },
    s_ottavio_1: { who: 'ottavio', lie: true, it: 'Ho chiuso alle sette e non sono più tornato. A casa, con il televisore.', en: 'I locked up at seven and never came back. At home, with the telly.',
      claim: { kind: 'at', who: 'ottavio', where: 'casa_ottavio', from: H(19), to: H(23, 30) }, contradictedBy: ['f_ottavio_home'], reveals: ['s_ottavio_2'],
      broken: { it: 'Sì, sono venuto. In pantofole. Mi vergognavo.', en: 'Yes, I came. In my slippers. I was ashamed.' } },
    s_ottavio_2: { who: 'ottavio', hidden: true, it: 'La chiave sotto lo zerbino… da trent\'anni. La sapevamo in quattro. Uno era Valtorta, quando lavorava qui.', en: 'The key under the mat… for thirty years. Four of us knew. One was Valtorta, when he worked here.', gives: ['f_key_known'] }
  },

  solution: { culprit: 'valtorta', presence: ['f_sole_valtorta', 'f_cam'], means: ['f_glass_cuff', 'f_key_known', 'f_nb_ripa', 'f_nb_isola', 'f_nb_studi'], time: ['f_cam'] },
  planted: 'f_report_forged',

  outro: {
    solved: [
      { who: 'brivio', it: 'Ermes Valtorta, furto aggravato e frode processuale. Le scatole erano nel bagagliaio, con i rapporti originali di Teo.', en: 'Ermes Valtorta, aggravated theft and tampering with evidence. The boxes were in his boot, with Teo\'s original reports.' },
      { who: 'sangalli', it: 'Grazie, Ricci. Domani porto la torta di riso. Non è un ringraziamento, è una minaccia.', en: 'Thanks, Ricci. Tomorrow I\'m bringing rice cake. It\'s not a thank-you, it\'s a threat.' }
    ],
    archived: [
      { who: 'brivio', it: 'Archiviato. In casa nostra. Domani la Procura vuole parlarmi.', en: 'Shelved. In our own house. Tomorrow the prosecutor wants a word.' }
    ],
    planted: [
      { who: 'colombo', it: 'Il pennarello di Ripa sulla firma di Teo. Si è fregato da solo.', en: 'The Ripa marker on Teo\'s signature. He tripped himself up.' }
    ]
  }
};
