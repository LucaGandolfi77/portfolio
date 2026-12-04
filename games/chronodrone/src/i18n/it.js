export default {
  tagline: 'Un drone corriere del 2089 ha trovato una crepa nel tempo. Pilotalo tra epoche e universi.',
  home: '← Portfolio', back: '← Menu', lang: 'EN', lookHint: 'Trascina per guardarti intorno nell’hangar',
  soon: 'In arrivo', preview: 'L’Hangar 2089 è aperto: prova il Volo libero.',
  fly: {
    practice: 'prova, non registrata', theme: 'Colore OSD', palette: 'Colori dei cancelli', contrast: 'OSD ad alto contrasto', calm: 'Movimento ridotto', slow: 'Prova al rallentatore', tier: 'Grafica',
    themes: { classic: 'Classico', amber: 'Ambra', mint: 'Menta', rose: 'Rosa' }, palettes: { standard: 'Standard', safe: 'Per daltonici' }, tiers: { auto: 'Automatica', low: 'Bassa', medium: 'Media', high: 'Alta' },
    radio: { start: 'CALIBRA RADIO', next: 'PASSO SEGUENTE', reset: 'DIMENTICA RADIO', none: 'Nessuna radio o gamepad: muovi uno stick e riprova.', rest: 'Stick al centro, gas tutto giù, poi SEGUENTE.', throttle: 'Tieni il gas tutto su, poi SEGUENTE.', yaw: 'Tieni l’imbardata tutta a destra, poi SEGUENTE.', pitch: 'Tieni il beccheggio tutto avanti, poi SEGUENTE.', roll: 'Tieni il rollio tutto a destra, poi SEGUENTE.', done: 'Radio calibrata.' },
    arm: 'ARMA', disarm: 'DISARMA', reset: 'RIPARTI', phase: 'FASE', replay: 'REPLAY', clip: 'SALVA CLIP', stopClip: 'STOP', closeReplay: 'CHIUDI', camera: 'CAMERA', pause: 'Pausa', resume: 'RIPRENDI', menu: 'MENU PRINCIPALE',
    paused: 'Pausa', mode: 'Modalità di volo', rates: 'Rates', tilt: 'Inclinazione camera', fov: 'Campo visivo', lens: 'Lente fisheye', music: 'Musica',
    armed: 'ARMATO', disarmed: 'DISARMATO', gates: 'CANCELLI', alt: 'ALT', speed: 'VEL', thr: 'GAS',
    crash: 'SCHIANTO. Premi RIPARTI.', empty: 'BATTERIA SCARICA. Premi RIPARTI.', lowThr: 'Porta il gas tutto in basso per armare.',
    pressArm: 'Premi ARMA per decollare', rotate: 'Gira il telefono in orizzontale per volare',
    keys: 'Tasti: W/S gas · A/D imbardata · frecce beccheggio/rollio · Spazio arma · R riparti · M modalità · C camera · Esc pausa',
    modes: { assist: 'ASSISTITO', angle: 'ANGLE', horizon: 'HORIZON', acro: 'ACRO' },
    presets: { beginner: 'Principiante', freestyle: 'Freestyle', race: 'Gara', cinematic: 'Cinema' }
  },
  noWebgl: 'Questo dispositivo non può mostrare la grafica 3D (WebGL non disponibile).',
  build: {
    title: 'Editor di piste', weekly: 'Pista della settimana', daily: 'Anomalia del giorno', world: 'Mondo', add: '+ Cancello', remove: 'Elimina', next: 'Seguente', clear: 'Nuova', up: 'Più su', down: 'Più giù',
    fly: 'VOLA', save: 'Salva', share: 'Condividi', import: 'Importa', track: 'Pista', info: 'Cancello {n}/{of} · quota {h} m · {laps} giri',
    full: 'Una pista non può avere più cancelli di così.', few: 'Servono almeno due cancelli.', saved: 'Salvata su questo dispositivo.', copied: 'Codice copiato.', copiedGhost: 'Codice copiato, con il tuo fantasma.',
    copyByHand: 'Copia il codice dal riquadro.', imported: 'Pista importata.', importedGhost: 'Pista importata con un fantasma da battere.', badCode: 'Codice non valido.'
  },
  quest: {
    atlas: 'Atlante dei tempi', landmark: 'luogo', encounter: 'incontro', boss: 'boss',
    school: 'Scuola di volo', map: 'Mappa del tempo', rank: 'Grado', shards: 'Frammenti', licences: 'Brevetti', none: 'ancora nessuno',
    locked: 'Finisci quella prima', needLicence: 'Gli incarichi di Ada si aprono col brevetto Hovering: finisci le prime cinque lezioni.',
    finish: 'finita', under: 'sotto {s} s', clean: 'senza urti', go: 'VOLA', demo: 'GUARDA LA DEMO', close: 'INDIETRO',
    next: 'AVANTI', retry: 'RIPROVA', tryIt: 'TOCCA A ME', done: 'Missione compiuta', demoOver: 'Fine della demo',
    arcade: 'Modalità di gioco', needArcade: 'Le modalità si aprono col brevetto Hovering: finisci le prime cinque lezioni.',
    era: { past: 'PASSATO', future: 'FUTURO' },
    kind: { race: 'Gara', freestyle: 'Freestyle', cinema: 'Cineoperatore', courier: 'Corriere', skydive: 'Inseguimento parà', ball: 'Drone Ball', echo: 'Eco', paradox: 'Anelli del paradosso' },
    needShards: 'Servono ◆ {n} Frammenti', roam: 'VOLO LIBERO QUI',
    fail: { hits: 'Troppi colpi', echo: 'Hai toccato il tuo passato', broken: 'Il carico si è rotto', crash: 'Schianto', battery: 'Batteria scarica', time: 'Tempo scaduto' },
    goal: { race: 'Cancelli di gara', echo: 'Cancelli eco', score: 'Punti', frame: 'Inquadrato (s)', pickup: 'Prendi il pacco', drop: 'Posalo', canopy: 'Raggiungi la vela', ball: 'Gol', paradox: 'Cerchi', reach: 'Raggiungi l’anello', hold: 'Resta nell’anello (s)', land: 'Atterra nel cerchio', gates: 'Cancelli', collect: 'Scintille', roll: 'Rollii', follow: 'Resta vicino (s)', flip: 'Flip' },
    licence: { hover: 'Hovering', angle: 'Angle', acro1: 'Acro I', acro2: 'Acro II', acro3: 'Acro III' }
  },
  modes: {
    hangar: { name: 'Hangar 2089', desc: 'Esplora la base e la crepa nel tempo' },
    free: { name: 'Volo libero', desc: 'Acro, horizon, angle e assistito' },
    missions: { name: 'Mappa del tempo', desc: 'Missioni tra epoche e multiversi' },
    school: { name: 'Scuola di volo', desc: 'Dall’hovering al power loop' },
    arcade: { name: 'Modalità di gioco', desc: 'Gara, freestyle, cinema e altre cinque' },
    builder: { name: 'Editor di piste', desc: 'Crea e condividi le tue piste' }
  }
};
