/* ===== MORFALIA · 6-Chapter Story Campaign, Quests & 10 Custodian Diaries ===== */

/** A line of Orsola, the bell-keeper: the Valley sleeps because its bells are silent. */
const orsola = (text) => ({ speaker: 'Orsola', role: 'Campanaia della Valle', portrait: '🔔', text });

export const CHAPTERS = [
  {
    id: 1,
    title: 'Il Risveglio nella Landa',
    region: 'landa',
    introDialog: [
      orsola('Din... don... oh! La teca si è schiusa, e c\'è un nucleo che brilla! Erano secoli che non suonavo per qualcuno.'),
      orsola('Io sono Orsola, la Campanaia: ottone fuori, muschio dentro. E tu sei Gemma, l\'ultimo seme dei Custodi: porcellana, due foglie e un cuore che ascolta. Lo senti questo silenzio? La Valle dorme perché le sue campane sono mute.'),
      orsola('Vedi quella torre in rovina più a nord? È il Campanile del Seme. Raccogli quello che serve per ripararlo, costruisci Habitat accoglienti e i Biomini torneranno a cantare.'),
      orsola('Un segreto: chi ti vuole bene ti lascia un innesto. Un germoglio della sua amicizia cresce nel tuo nucleo, e con quello la sua arte. Comincia con rami, pietre e argilla; se ti perdi, tocca me: io sono difficile da non sentire.')
    ]
  },
  {
    id: 2,
    title: 'Le Maree di Cenere',
    region: 'costa',
    introDialog: [
      orsola('Lo senti? Il Campanile del Seme ha dato il primo rintocco, e la brezza ha aperto il passaggio verso la Costa di Cenere. Usa la Mappa per arrivarci.'),
      orsola('Un tempo quella baia era azzurra e piena di vele. Lava la cenere con Zampillo, finché torna la sabbia dorata, e fai amicizia con Ramosauro: il suo Ronzio fa cadere il legno secco senza una lama.')
    ]
  },
  {
    id: 3,
    title: 'Scintille sul Basalto',
    region: 'creste',
    introDialog: [
      orsola('Il Faro delle Maree suona e illumina! Le sue lenti hanno indicato il sentiero per le Creste di Basalto.'),
      orsola('Lassù i Custodi costruirono la Centrale Eolica, la campana più rumorosa di tutte. Cerca Ciottolaia, che apre la pietra con un Rintocco, e Grillotto, che ha la Scintilla nelle zampe: ti serviranno ferro e generatori accesi.')
    ]
  },
  {
    id: 4,
    title: 'Il Respiro della Foresta',
    region: 'foresta',
    introDialog: [
      orsola('Le turbine delle Creste girano di nuovo, e fanno un accordo bellissimo! Ora possiamo entrare nella Foresta di Nebbia, dove l\'Albero Madre dorme sotto un velo di spore viola.'),
      orsola('Costruisci una Radura della Brezza e arriverà Zefirino: il suo soffio solleva le spore e libera i sentieri nascosti.')
    ]
  },
  {
    id: 5,
    title: 'Sopra le Nuvole',
    region: 'isole',
    introDialog: [
      orsola('L\'Albero Madre ha aperto i rami fino al cielo: l\'ascensore di vento sale di nuovo alle Isole Sospese!'),
      orsola('Fu l\'ultimo rifugio dei Custodi. Trova gli ultimi Diari, fatti insegnare l\'Eco da Luminella e riaccendi il Faro di Risonanza: è la campana che si sente più lontano di tutte.')
    ]
  },
  {
    id: 6,
    title: 'La Serra delle Campane',
    region: 'landa',
    introDialog: [
      orsola('Gemma... ora conosciamo tutti i Diari. I Custodi non ci hanno abbandonati: ti hanno seminata, perché la Valle si svegliasse con gentilezza.'),
      orsola('Io ho un solo desiderio, piccolo e pieno di spifferi: una Serra delle Campane, dove i fiori suonino quando li tocca il vento. Vetro, uno Scaffale Botanico, una Fontana e un Vaso di Fiori. Se la costruirai, scenderà perfino la Lanterna Madre!')
    ]
  }
];

export const QUESTS = [
  // Chapter 1
  {
    id: 'q1_gather', chapter: 1,
    title: 'Primi Passi nella Landa',
    desc: 'Raccogli almeno 4 Rami di Legno e 3 Pietre Grezze toccando le risorse nella Landa.',
    check: (s) => (s.stats.gathered.wood || 0) >= 4 && (s.stats.gathered.stone || 0) >= 3,
    progress: (s) => `Rami ${Math.min(4, s.stats.gathered.wood || 0)}/4 · Pietre ${Math.min(3, s.stats.gathered.stone || 0)}/3`,
    reward: { seed_turnip: 3, berry: 3 },
    onCompleteDialog: [
      orsola('Che bel rumore di tasche piene! Ora costruisci un Focolare: 1 Falò e 1 Panchina di Tronco, vicini. Si fanno dal menu Crea. Se invece vuoi compagnia subito, Fogliolo è qui accanto: toccalo.')
    ]
  },
  {
    id: 'q1_first_friend', chapter: 1,
    title: 'I Primi Vicini',
    desc: 'Attira e stringi amicizia con almeno 2 Biomini creando Habitat nella Landa (es. Stagno Vivo, Focolare Accogliente o Prato di Rugiada).',
    check: (s) => s.befriended.length >= 2,
    progress: (s) => `Biomini amici: ${Math.min(2, s.befriended.length)}/2`,
    reward: { wood: 4, clay: 3, seed_berry: 2 },
    onCompleteDialog: [
      orsola('Due voci nuove, e il tuo nucleo ha già i primi innesti! Li trovi nella barra in basso. Torna spesso dai Biomini: hanno sempre un dono da parte.')
    ]
  },
  {
    id: 'q1_sanctuary', chapter: 1,
    title: 'Ripara il Campanile del Seme',
    desc: 'Raggiungi il Campanile del Seme (a nord della Landa) e riparalo con 6 Rami, 4 Pietre e 3 Argilla.',
    check: (s) => !!s.regions.landa.sanctuaryRepaired,
    progress: (s) => s.regions.landa.sanctuaryRepaired ? 'Riparato!' : 'Serve: 6 Rami, 4 Pietre, 3 Argilla al Campanile',
    reward: { lumber: 3, berry_soup: 2 },
    onCompleteDialog: [
      orsola('Ooh, che voce ha ancora questa campana! Porta l\'Armonia della Landa al Livello 2 con Habitat e fiori, e si aprirà la Costa di Cenere.')
    ]
  },
  {
    id: 'q1_harmony', chapter: 1,
    title: 'Risveglio della Landa',
    desc: 'Porta la Landa Inaridita al Livello Armonia 2 (80 punti Armonia) creando Habitat e abbellendo il terreno.',
    check: (s) => s.regions.landa.harmony >= 80,
    progress: (s) => `Armonia Landa: ${Math.min(80, Math.floor(s.regions.landa.harmony))}/80`,
    unlockRegion: 'costa',
    advanceChapter: 2,
    reward: { wood: 5, stone: 5 }
  },

  // Chapter 2
  {
    id: 'q2_visit_costa', chapter: 2,
    title: 'Sulla Costa di Cenere',
    desc: 'Apri la Mappa (🗺️) e viaggia verso la Costa di Cenere.',
    check: (s) => s.visitedRegions.includes('costa'),
    progress: (s) => s.visitedRegions.includes('costa') ? 'Arrivato!' : 'Apri la Mappa e seleziona Costa di Cenere',
    reward: { sand_ore: 3, seed_wheat: 3 }
  },
  {
    id: 'q2_costa_hab', chapter: 2,
    title: 'Pulizia della Baia',
    desc: 'Crea almeno 2 Habitat nella Costa di Cenere (es. Spiaggia Dorata lavando la cenere con Zampillo, e Siepe Costiera con un Banco da Lavoro su prato).',
    check: (s) => s.regions.costa.habitatsFound.length >= 2,
    progress: (s) => `Habitat sulla Costa: ${Math.min(2, s.regions.costa.habitatsFound.length)}/2`,
    reward: { glass: 2, lumber: 3 }
  },
  {
    id: 'q2_sanctuary', chapter: 2,
    title: 'Riaccendi il Faro delle Maree',
    desc: 'Ripara il Faro delle Maree a nord-est della Costa (5 Assi di Legno, 4 Vetro, 6 Pietre) e porta la Costa a 90 Armonia.',
    check: (s) => !!s.regions.costa.sanctuaryRepaired && s.regions.costa.harmony >= 90,
    progress: (s) => `${s.regions.costa.sanctuaryRepaired ? 'Faro OK' : 'Ripara Faro'} · Armonia ${Math.min(90, Math.floor(s.regions.costa.harmony))}/90`,
    unlockRegion: 'creste',
    advanceChapter: 3,
    reward: { golden_bread: 2, iron_ore: 3 }
  },

  // Chapter 3
  {
    id: 'q3_visit_creste', chapter: 3,
    title: 'Verso le Creste di Basalto',
    desc: 'Viaggia alle Creste di Basalto usando la Mappa.',
    check: (s) => s.visitedRegions.includes('creste'),
    progress: (s) => s.visitedRegions.includes('creste') ? 'Arrivato!' : 'Viaggia alle Creste dalla Mappa',
    reward: { iron_ore: 3, spark_core: 2 }
  },
  {
    id: 'q3_powers', chapter: 3,
    title: 'Pietra e Scintilla',
    desc: 'Stringi amicizia con Ciottolaia o Grillotto creando Habitat sulle Creste (Terrazza di Basalto o Officina Elettrica).',
    check: (s) => s.befriended.includes('ciotolino') || s.befriended.includes('voltacchio'),
    progress: (s) => (s.befriended.includes('ciotolino') || s.befriended.includes('voltacchio')) ? 'Amicizia stretta!' : 'Attira Ciottolaia o Grillotto',
    reward: { iron_bar: 2, brick: 3 }
  },
  {
    id: 'q3_sanctuary', chapter: 3,
    title: 'Riattiva la Centrale Eolica',
    desc: 'Ripara la Centrale Eolica sulle Creste (5 Lingotti Ferro, 5 Mattoni, 3 Nuclei Scintilla) e raggiungi 100 Armonia sulle Creste.',
    check: (s) => !!s.regions.creste.sanctuaryRepaired && s.regions.creste.harmony >= 100,
    progress: (s) => `${s.regions.creste.sanctuaryRepaired ? 'Centrale OK' : 'Ripara Centrale'} · Armonia ${Math.min(100, Math.floor(s.regions.creste.harmony))}/100`,
    unlockRegion: 'foresta',
    advanceChapter: 4,
    reward: { strawberry_cake: 2, glow_mushroom: 3 }
  },

  // Chapter 4
  {
    id: 'q4_visit_foresta', chapter: 4,
    title: 'Nella Foresta di Nebbia',
    desc: 'Raggiungi la Foresta di Nebbia dalla Mappa.',
    check: (s) => s.visitedRegions.includes('foresta'),
    progress: (s) => s.visitedRegions.includes('foresta') ? 'Arrivato!' : 'Viaggia alla Foresta dalla Mappa',
    reward: { pollen: 3, seed_moon: 2 }
  },
  {
    id: 'q4_zefirino', chapter: 4,
    title: 'Il Soffio che Purifica',
    desc: 'Attira Zefirino (Radura della Brezza: 1 Mulino a Vento + 2 Prati Fioriti nella Foresta) o scopri 2 Habitat nella Foresta.',
    check: (s) => s.befriended.includes('zefirino') || s.regions.foresta.habitatsFound.length >= 2,
    progress: (s) => `Habitat Foresta: ${Math.min(2, s.regions.foresta.habitatsFound.length)}/2`,
    reward: { lumber: 4, glow_mushroom: 3 }
  },
  {
    id: 'q4_sanctuary', chapter: 4,
    title: 'Risveglia l\'Albero Madre',
    desc: 'Ripara l\'Albero Madre nella Foresta (6 Assi, 6 Funghi Luminosi, 5 Polline) e raggiungi 110 Armonia nella Foresta.',
    check: (s) => !!s.regions.foresta.sanctuaryRepaired && s.regions.foresta.harmony >= 110,
    progress: (s) => `${s.regions.foresta.sanctuaryRepaired ? 'Albero OK' : 'Ripara Albero'} · Armonia ${Math.min(110, Math.floor(s.regions.foresta.harmony))}/110`,
    unlockRegion: 'isole',
    advanceChapter: 5,
    reward: { mushroom_broth: 2, crystal: 3 }
  },

  // Chapter 5
  {
    id: 'q5_visit_isole', chapter: 5,
    title: 'Ascesa alle Isole Sospese',
    desc: 'Usa l\'ascensore eolico sulla Mappa per raggiungere le Isole Sospese.',
    check: (s) => s.visitedRegions.includes('isole'),
    progress: (s) => s.visitedRegions.includes('isole') ? 'Arrivato!' : 'Viaggia alle Isole Sospese',
    reward: { crystal: 3, glass: 3 }
  },
  {
    id: 'q5_sanctuary', chapter: 5,
    title: 'Il Faro di Risonanza',
    desc: 'Ripara il Faro di Risonanza sulle Isole Sospese (8 Cristalli, 6 Lingotti Ferro, 6 Vetro, 4 Nuclei Scintilla) e scopri almeno 8 Habitat totali.',
    check: (s) => !!s.regions.isole.sanctuaryRepaired && s.discoveredHabitats.length >= 8,
    progress: (s) => `${s.regions.isole.sanctuaryRepaired ? 'Faro OK' : 'Ripara Faro'} · Habitat totali ${Math.min(8, s.discoveredHabitats.length)}/8`,
    advanceChapter: 6,
    reward: { harmony_elixir: 2, crystal: 4, glass: 4 }
  },

  // Chapter 6 (Finale)
  {
    id: 'q6_greenhouse', chapter: 6,
    title: 'La Serra delle Campane',
    desc: 'Costruisci l\'Habitat finale "Serra delle Campane" (Serra di Orsola + Scaffale Botanico + Fontana + Vaso di Fiori) in qualsiasi regione!',
    check: (s) => s.discoveredHabitats.includes('hab_serra_professore'),
    progress: (s) => s.discoveredHabitats.includes('hab_serra_professore') ? 'Completata!' : 'Crea Serra + Scaffale Botanico + Fontana + Vaso di Fiori',
    reward: { harmony_elixir: 3 },
    isFinale: true,
    onCompleteDialog: [
      orsola('Oh... Gemma. Tremo tutta, e quando tremo suono: scusa il baccano. È più bella di come l\'avevo sognata in tutti questi secoli.'),
      { speaker: 'Lanterna Madre', role: 'Falena di vetro', portrait: '🕯️', text: 'Ho seguito il suono dalla costa fino alle nuvole. Una luce accesa con cura trova sempre chi la cerca.' },
      orsola('Cinque campane, un solo accordo. Chi è lontano lo sentirà e saprà la strada di casa... grazie a una piccola Gemma che ha saputo ascoltare.'),
      { speaker: 'Cronaca di Morfalia', role: 'Epilogo Sbloccato', portrait: '✨', text: 'Hai completato la storia principale di MORFALIA! Continua liberamente in modalità Epilogo per scoprire tutti i 50 Habitat, fare amicizia con tutti i 56 Biomini, raccogliere i 10 Diari e portare ogni regione al Livello Armonia 5!' }
    ]
  }
];

export const LORE_LOGS = [
  {
    id: 'log_1', region: 'landa', pos: { x: 10, y: 9 },
    title: 'Diario #1 — Il Giorno del Silenzio',
    author: 'Dott.ssa Elena, Archivio della Valle',
    text: '«Il vento si è fermato tre settimane fa. Non è stata una guerra: la Terra aveva semplicemente finito il fiato dopo troppo rumore. Abbiamo deciso di lasciare le città e concedere alla valle un lungo sonno rigenerante.»'
  },
  {
    id: 'log_2', region: 'landa', pos: { x: 49, y: 36 },
    title: 'Diario #2 — Progetto Gemma',
    author: 'Ingegnere Marco',
    text: '«Abbiamo chiuso l\'ultimo seme in una teca vicino al Campanile. Non sa combattere: sa ascoltare. Ogni amicizia le lascerà un innesto. Quando il suolo sarà pronto si sveglierà, e imparerà di nuovo il canto dei Biomini.»'
  },
  {
    id: 'log_3', region: 'costa', pos: { x: 14, y: 34 },
    title: 'Diario #3 — L\'Ultima Marea',
    author: 'Guardiana del Faro',
    text: '«Prima di imbarcarci sulle chiatte solari, ho lasciato le chiavi del Faro delle Maree tra le conchiglie. Orsola ha promesso di restare sveglia finché la piccola Gemma non avesse aperto gli occhi.»'
  },
  {
    id: 'log_4', region: 'costa', pos: { x: 49, y: 28 },
    title: 'Diario #4 — Arca di Clorofilla',
    author: 'Botanica Chiara',
    text: '«Ogni specie di Biomino torna spontaneamente non appena ritrova l\'equilibrio del proprio Habitat. Non serve chiamarli: basta costruire un luogo dove qualcuno si senta atteso.»'
  },
  {
    id: 'log_5', region: 'creste', pos: { x: 10, y: 12 },
    title: 'Diario #5 — Le Turbine Addormentate',
    author: 'Capo Tecnico Leo',
    text: '«Abbiamo spento la Centrale Eolica in modalità riposo. Basterà una sola Scintilla gentile — non la forza bruta — per far ripartire i condensatori senza spaventare gli uccelli del vento.»'
  },
  {
    id: 'log_6', region: 'creste', pos: { x: 50, y: 26 },
    title: 'Diario #6 — Il Giuramento d\'Acciaio',
    author: 'Ingegnere Marco',
    text: '«Sulle Creste abbiamo imparato che pietra e fiori non sono nemici: una fornace calda e un giardino fiorito possono dividere lo stesso sentiero.»'
  },
  {
    id: 'log_7', region: 'foresta', pos: { x: 12, y: 9 },
    title: 'Diario #7 — Il Velo di Spore',
    author: 'Guardaboschi Silvia',
    text: '«L\'Albero Madre ha avvolto il bosco in spore soporifere per proteggere i semi più rari. Solo una brezza amica potrà sollevare il velo senza spezzare un solo ramo.»'
  },
  {
    id: 'log_8', region: 'foresta', pos: { x: 49, y: 36 },
    title: 'Diario #8 — Luci nel Crepuscolo',
    author: 'Botanica Chiara',
    text: '«Di notte i Lumifunghi illuminano i sentieri meglio di qualsiasi lampione. Ho disegnato per Orsola una Serra piena di campanule: spero che un giorno qualcuno la costruisca per lei.»'
  },
  {
    id: 'log_9', region: 'isole', pos: { x: 11, y: 24 },
    title: 'Diario #9 — L\'Osservatorio tra le Nuvole',
    author: 'Dott.ssa Elena',
    text: '«Dalle Isole Sospese abbiamo lanciato le navi-nido verso l\'orizzonte lontano. Il Faro di Risonanza è la nostra promessa: quando tornerà a cantare, sapremo che casa nostra ci sta chiamando.»'
  },
  {
    id: 'log_10', region: 'isole', pos: { x: 49, y: 14 },
    title: 'Diario #10 — Lettera alla Piccola Gemma',
    author: 'I Custodi di Morfalia',
    text: '«Se stai leggendo queste righe, significa che ce l\'hai fatta. Ogni innesto che porti è un amico: sei il cuore di questo mondo. Tieni accesa la Serra... stiamo già volgendo le vele verso casa.»'
  }
];
