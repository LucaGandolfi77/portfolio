/* Interface strings (case texts live in the case files). */
export const STR = {
  it: {
    title: 'Nebbia e Reperti',
    subtitle: 'Indagini scientifiche a Milano',
    play: 'Apri il fascicolo', resume: 'Riprendi', settings: 'Impostazioni', credits: 'Note',
    cases: 'Fascicoli', locked: 'Si apre chiudendo il fascicolo precedente', solved: 'Risolto', archived: 'Archiviato', open: 'Aperto', newCase: 'Nuovo',
    tabScene: 'Scena', tabBag: 'Reperti', tabTalk: 'Colloqui', tabBoard: 'Lavagna', tabAccuse: 'Accusa',
    cred: 'Credibilità', hint: 'Aiuto', menu: 'Menu', close: 'Chiudi', back: 'Indietro', next: 'Avanti', skip: 'Salta',
    examine: 'Esamina', examined: 'Esaminato', toLab: 'In laboratorio', analysed: 'Analizzato', noLab: 'Nessuna analisi utile per questo reperto.',
    bagEmpty: 'Nessun reperto. Esamina la scena.',
    facts: 'Fatti accertati', factsEmpty: 'Ancora nessun fatto. Analisi e colloqui li producono.',
    hear: 'Ascolta', contest: 'Contesta', contestPick: 'Quale fatto smentisce questa frase?', contested: 'Smentita',
    contestWrong: 'Il fatto non smentisce la frase.', contestCost: 'Credibilità −{n}.',
    talkPick: 'Con chi parli?', suspect: 'indiziato', witness: 'testimone', noStatements: 'Niente di nuovo da dire.',
    timeline: 'Linea del tempo', boardHelp: 'Barre: dove una persona dice di essere stata. Punti: dove un fatto la colloca. Dove si sovrappongono, qualcuno mente.',
    accuseTitle: 'Formula la teoria', who: 'Chi', presence: 'Presenza', means: 'Mezzo', time: 'Momento',
    presenceHelp: 'Un fatto che lo mette sul posto.', meansHelp: 'Un fatto che mostra come ha potuto farlo.', timeHelp: 'Un fatto che fissa quando è successo.',
    pickFact: 'Scegli un fatto', accuseGo: 'Accusa', accuseNeed: 'Scegli una persona e un fatto per ogni pilastro.',
    accuseConfirm: 'Un\'accusa sbagliata costa {n} di credibilità. Procedi?',
    wrongPillars: 'Non regge: {list}.', wrongCount: 'Non regge: {n} pilastri su 3 cedono.', wrongNone: 'La teoria non regge.', wrongWho: 'La persona è sbagliata.',
    archivedTitle: 'Fascicolo archiviato', solvedTitle: 'Caso chiuso', retry: 'Riapri il caso', toCases: 'Ai fascicoli', continue: 'Continua',
    stars: 'Valutazione', notebook: 'Quaderno rosso', notebookEmpty: 'Nessun reperto falso riconosciuto finora.', planted: 'Reperto falso riconosciuto',
    labTitle: 'Laboratorio', labWrong: 'Non torna. Guarda di nuovo.', labDone: 'Analisi conclusa',
    hintText: { examine: 'Guarda meglio: {x}.', hear: 'Parla con {x}.', lab: 'Porta in laboratorio: {x}.', contest: 'Una frase di {x} non regge: «{y}».', accuse: 'Hai fatti sufficienti. Pensa a chi, dove, come e quando.', none: 'Rileggi la lavagna.' },
    hintUsed: 'Aiuto usato (conta nella valutazione).',
    difficulty: 'Difficoltà', easy: 'Facile', normal: 'Normale', hard: 'Difficile',
    diffHelp: { easy: 'Punti evidenziati, 5 di credibilità, le contestazioni sbagliate non costano, l\'accusa ti dice quale pilastro cede.', normal: 'Punti evidenziati, 3 di credibilità, ti dice quanti pilastri cedono.', hard: 'Nessuna evidenziazione, 2 di credibilità, nessun dettaglio sugli errori.' },
    lang: 'Lingua', quality: 'Grafica', qAuto: 'Automatica', qLow: 'Bassa', qHigh: 'Alta', q2d: 'Pianta 2D (senza 3D)',
    motion: 'Movimento ridotto', music: 'Musica', sfx: 'Effetti', textSize: 'Testo grande', on: 'Sì', off: 'No',
    resetSave: 'Cancella i progressi', resetConfirm: 'Cancellare tutti i progressi di Nebbia e Reperti?',
    storageWarn: 'Il browser non salva: i progressi durano solo per questa sessione.',
    loading: 'Carico la scena…', fallback2d: 'Vista in pianta (3D non disponibile)',
    sceneHelp: 'Trascina per girare, pizzica o rotella per avvicinarti, tocca i punti per esaminare.',
    labNotes: 'Note di laboratorio',
    ending: 'Epilogo', theEnd: 'Fine', playAgain: 'Ricomincia la campagna',
    oldSave: 'I salvataggi della vecchia versione non valgono per i nuovi casi: si riparte dal primo fascicolo.',
    tut: {
      orbit: 'Questa è la scena. Trascina per girarci intorno; tocca un punto luminoso per esaminarlo.',
      bag: 'Il reperto è nella valigetta. Apri «Reperti» e portalo in laboratorio.',
      lab: 'Ogni analisi diventa un fatto. I fatti finiscono sulla lavagna.',
      talk: 'Ora i colloqui. Ascolta le persone; se un fatto smentisce una frase, contestala. Se sbagli, perdi credibilità.',
      board: 'La lavagna mette in fila chi dice di essere dove. Cerca le sovrapposizioni.',
      accuse: 'Quando sei sicuro: chi, e tre pilastri. Un\'accusa che non regge costa cara.',
      noise: 'Non tutto è un reperto. Va bene guardare; non serve portare via tutto.'
    }
  },
  en: {
    title: 'Fog & Evidence',
    subtitle: 'Forensic cases in Milan',
    play: 'Open the file', resume: 'Resume', settings: 'Settings', credits: 'Notes',
    cases: 'Case files', locked: 'Opens when the previous file is closed', solved: 'Solved', archived: 'Shelved', open: 'Open', newCase: 'New',
    tabScene: 'Scene', tabBag: 'Evidence', tabTalk: 'Interviews', tabBoard: 'Board', tabAccuse: 'Accuse',
    cred: 'Credibility', hint: 'Hint', menu: 'Menu', close: 'Close', back: 'Back', next: 'Next', skip: 'Skip',
    examine: 'Examine', examined: 'Examined', toLab: 'To the lab', analysed: 'Analysed', noLab: 'No useful analysis for this item.',
    bagEmpty: 'No evidence yet. Examine the scene.',
    facts: 'Established facts', factsEmpty: 'No facts yet. Analyses and interviews produce them.',
    hear: 'Listen', contest: 'Challenge', contestPick: 'Which fact disproves this?', contested: 'Disproved',
    contestWrong: 'That fact doesn\'t disprove it.', contestCost: 'Credibility −{n}.',
    talkPick: 'Who do you talk to?', suspect: 'suspect', witness: 'witness', noStatements: 'Nothing new to say.',
    timeline: 'Timeline', boardHelp: 'Bars: where a person says they were. Dots: where a fact puts them. Where they overlap, someone is lying.',
    accuseTitle: 'Build your theory', who: 'Who', presence: 'Presence', means: 'Means', time: 'Moment',
    presenceHelp: 'A fact that puts them there.', meansHelp: 'A fact that shows how they could do it.', timeHelp: 'A fact that fixes when it happened.',
    pickFact: 'Pick a fact', accuseGo: 'Accuse', accuseNeed: 'Pick a person and one fact for each pillar.',
    accuseConfirm: 'A wrong accusation costs {n} credibility. Go ahead?',
    wrongPillars: 'It doesn\'t hold: {list}.', wrongCount: 'It doesn\'t hold: {n} of 3 pillars give way.', wrongNone: 'The theory doesn\'t hold.', wrongWho: 'Wrong person.',
    archivedTitle: 'File shelved', solvedTitle: 'Case closed', retry: 'Reopen the case', toCases: 'To the files', continue: 'Continue',
    stars: 'Rating', notebook: 'Red notebook', notebookEmpty: 'No fake evidence spotted so far.', planted: 'Fake evidence spotted',
    labTitle: 'Lab', labWrong: 'That doesn\'t fit. Look again.', labDone: 'Analysis complete',
    hintText: { examine: 'Look closer at: {x}.', hear: 'Talk to {x}.', lab: 'Take to the lab: {x}.', contest: 'Something {x} said doesn\'t hold: "{y}".', accuse: 'You have enough. Think who, where, how and when.', none: 'Read the board again.' },
    hintUsed: 'Hint used (counts toward the rating).',
    difficulty: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard',
    diffHelp: { easy: 'Highlighted points, 5 credibility, wrong challenges are free, accusations tell you which pillar fails.', normal: 'Highlighted points, 3 credibility, tells you how many pillars fail.', hard: 'No highlights, 2 credibility, no detail on mistakes.' },
    lang: 'Language', quality: 'Graphics', qAuto: 'Automatic', qLow: 'Low', qHigh: 'High', q2d: '2D plan (no 3D)',
    motion: 'Reduced motion', music: 'Music', sfx: 'Sound effects', textSize: 'Large text', on: 'On', off: 'Off',
    resetSave: 'Erase progress', resetConfirm: 'Erase all Fog & Evidence progress?',
    storageWarn: 'This browser isn\'t saving: progress lasts for this session only.',
    loading: 'Loading the scene…', fallback2d: 'Plan view (3D not available)',
    sceneHelp: 'Drag to orbit, pinch or scroll to zoom, tap the points to examine.',
    labNotes: 'Lab notes',
    ending: 'Epilogue', theEnd: 'The End', playAgain: 'Restart the campaign',
    oldSave: 'Saves from the old version don\'t fit the new cases: you start from the first file.',
    tut: {
      orbit: 'This is the scene. Drag to walk around it; tap a glowing point to examine it.',
      bag: 'The item is in your kit. Open "Evidence" and take it to the lab.',
      lab: 'Every analysis becomes a fact. Facts go on the board.',
      talk: 'Now the interviews. Listen; when a fact disproves a line, challenge it. Get it wrong and you lose credibility.',
      board: 'The board lines up who says they were where. Look for overlaps.',
      accuse: 'When you\'re sure: who, and three pillars. A theory that doesn\'t hold costs you.',
      noise: 'Not everything is evidence. Looking is fine; you needn\'t bag it all.'
    }
  }
};

/** Team members appear in every case. */
export const TEAM = {
  brivio:   { name: 'Ada Brivio', role: { it: 'commissaria', en: 'chief inspector' }, model: 'c_brivio' },
  sangalli: { name: 'Teo Sangalli', role: { it: 'chimico del Nucleo', en: 'Unit chemist' }, model: 'c_sangalli' },
  colombo:  { name: 'Nives Colombo', role: { it: 'vice ispettrice', en: 'deputy inspector' }, model: 'c_colombo' },
  narr:     { name: '', role: { it: '', en: '' } }
};

export const LAB_NOTES = {
  it: [
    'I tempi di laboratorio sono compressi: un\'analisi vera richiede ore o giorni.',
    'Impronte digitali: il gioco confronta tipo di figura e tre minuzie; una vera identificazione ne usa molte di più ed è verificata da un secondo esperto.',
    'Impronte di suola: si confrontano disegno e misura; un calco vero mostra anche usura e tagli unici.',
    'Fibre: un confronto al microscopio indica compatibilità, non identità.',
    'Inchiostri: la cromatografia su strato sottile separa i coloranti; la stessa marca di penna dà lo stesso profilo.',
    'Vetro: il metodo dell\'immersione in olio a temperatura variabile esiste davvero; i valori qui sono semplificati.',
    'Test colorimetrici: sono solo orientativi e vanno confermati in laboratorio con strumenti.',
    'Niente DNA: sarebbe una scorciatoia che risolve ogni caso senza ragionare.'
  ],
  en: [
    'Lab times are compressed: a real analysis takes hours or days.',
    'Fingerprints: the game compares pattern type and three minutiae; a real identification uses many more and is verified by a second examiner.',
    'Shoe prints: tread and size are compared; a real cast also shows wear and unique cuts.',
    'Fibres: a microscope comparison shows consistency, not identity.',
    'Inks: thin-layer chromatography separates the dyes; the same pen model gives the same profile.',
    'Glass: hot-stage oil immersion is a real method; the values here are simplified.',
    'Spot tests are only presumptive and must be confirmed with instruments.',
    'No DNA: it would be a shortcut that solves every case without thinking.'
  ]
};
