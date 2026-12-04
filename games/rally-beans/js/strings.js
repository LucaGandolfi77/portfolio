/* All UI text in one place: English (base) and Italian. `S` is rebound by setLang(), so read it as S.x at call time. */
const EN = {
  title: 'Rally Beans',
  subtitle: 'Air Tennis',
  tagline: 'Your hand is the racket.',
  you: 'You',
  privacy: 'The camera never leaves your device: nothing is recorded or uploaded.',
  startCamera: 'Play with the camera',
  startPointer: 'Play without a camera (swipe)',
  loadingCamera: 'Starting the camera…',
  loadingModel: 'Loading the body tracker (about 15 MB the first time)…',
  back: 'Back',
  hints: {
    step_in: 'Step into the frame',
    show_hips: 'Step back a little: show your hips too',
    step_back: 'Take a step back',
    step_closer: 'Come a bit closer',
    hold_still: 'Perfect. Hold still…',
    raise_hand: 'Raise the hand you want to play with',
    one_hand: 'Just one hand, please',
    hold_up: 'Keep it up!',
    practice_swing: 'Now swing once, like a forehand!',
    ready: 'Ready!',
    pointer: 'Swipe across the screen like a racket (or press Space)',
    too_dark: 'It is quite dark here: the tracker works better with more light'
  },
  errors: {
    denied: 'The camera is blocked. Allow it in the browser settings, or play with swipes.',
    none: 'No camera found. You can play with swipes instead.',
    busy: 'The camera is busy in another app. Close it and try again, or play with swipes.',
    insecure: 'The camera needs a secure (https) connection. You can play with swipes instead.',
    model: 'The body tracker could not be loaded. Check your connection and try again, or play with swipes.',
    generic: 'The camera could not be started. You can play with swipes instead.'
  },
  play: 'Wall Marathon',
  quick: 'Quick Match',
  menu: 'Menu',
  youWin: (a, b) => `You win ${a}–${b}!`,
  youLose: (a, b) => `You lose ${a}–${b}`,
  playAgain: 'Again',
  best: 'Best',
  tempo: 'Tempo',
  grades: { perfect: 'Perfect!', good: 'Good', ok: 'OK', early: 'Too early', late: 'Too late' },
  over: { late: 'You missed it', low: 'Too low: under the line', out: 'Out!' },
  rally: (n) => `${n} in a row`,
  loadingCourt: 'Setting up the court…',
  shot: {
    forehand: 'Forehand', backhand: 'Backhand',
    topspin: 'Topspin', slice: 'Slice', flat: 'Flat',
    drive: '', smash: 'Smash', lob: 'Lob', drop: 'Drop shot'
  },
  tutorial: {
    banner: 'New here?', start: 'Start the tutorial', later: 'Skip', open: 'Tutorial', skip: 'Skip tutorial',
    welcome: 'Welcome! Your hand is the racket. Tap OK, then swing once like a forehand.', ok: 'OK',
    swing: 'Swing once, like a forehand!', rally: (n) => `Hit the ball back to the wall: ${n} of 3. Swing when the ring closes.`,
    serve: 'Now the serve: swing when the ring closes and land it in the box.',
    spin: (n) => `Try both: swing upwards for topspin, then chop downwards for a slice (${n} of 2).`, done: 'Tutorial done. You are ready: try the World Tour!'
  },
  diff: { label: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  party: { off: 'Off', hot: 'Hot Ball', power: 'Power-ups', gravity: 'Gravity', chaos: 'Chaos' },
  vsWin: (n, a, b) => `Player ${n} wins ${a}–${b}!`,
  power: { wide: 'Big racket', slow: 'Slow motion', turbo: 'Turbo balls', ghost: 'Ghost ball' },
  gear: {
    title: 'Wardrobe', skin: 'Colour', hat: 'Hat', racket: 'Racket', none: 'None', locked: 'Locked', unlockedBy: 'Unlocked by',
    items: { 'skin:orange': 'Orange', 'skin:sky': 'Sky', 'skin:mint': 'Mint', 'skin:lilac': 'Lilac', 'skin:rose': 'Rose', 'skin:gold': 'Gold', 'skin:snow': 'Snow', 'skin:ink': 'Ink',
      'hat:cap': 'Cap', 'hat:band': 'Headband', 'hat:crown': 'Crown', 'hat:helmet': 'Moon helmet', 'hat:headphones': 'Headphones', 'hat:shades': 'Sunglasses',
      'racket:classic': 'Classic', 'racket:wood': 'Wooden', 'racket:neon': 'Neon' }
  },
  toast: (name) => `Achievement: ${name}`, achTitle: 'Achievements',
  ach: {
    first_win: ['First win', 'Win any match.'],
    first_ace: ['Ace!', 'Serve an ace.'],
    perfect_50: ['Sharp eye', 'Hit 50 perfect timings.'],
    perfect_250: ['Metronome', 'Hit 250 perfect timings.'],
    wall_25: ['Wall warrior', '25 in a row at the wall.'],
    wall_50: ['Wall legend', '50 in a row at the wall.'],
    target_40: ['Sharpshooter', 'Score 40 in Target Rally.'],
    serve_130: ['Big serve', 'Serve at 130 km/h.'],
    serve_150: ['Cannon', 'Serve at 150 km/h.'],
    serve_10: ['Serve machine', 'Land 10 of 10 serves in Serve Lab.'],
    beat_nonna_clean: ['Respect your elders', 'Beat Nonna Pina without losing a game.'],
    all_beans: ['Bean slayer', 'Beat all six Beans.'],
    daily_3: ['Daily habit', 'Win 3 daily challenges.'],
    streak_7: ['Week streak', 'Play the daily 7 days in a row.'],
    stars_12: ['Rising star', 'Collect 12 Tour stars.'],
    stars_all: ['Perfect tour', 'Collect all 39 Tour stars.'],
    six_courts: ['World traveller', 'Win a match on every court.'],
    final_won: ['Champion', 'Win the Final against The Boss.'],
    rating_silver: ['Silver rank', 'Reach 1180 rating.'],
    matches_20: ['Regular', 'Play 20 matches.'],
    tutorial_done: ['Student', 'Finish the tutorial.']
  },
  ui: {
    tour: 'World Tour', quickT: 'Quick Match', train: 'Training', daily: 'Daily', bean: 'Bean', players: 'Players', solo: '1 player', duo: '2 players', party: 'Party mode', p2zone: 'Player 2: swipe here',
    opp: 'Opponent', court: 'Court', length: 'Match length', len1: '1 game', len3: '3 games', len6: 'Full set',
    retry: 'Try again', errorPointer: 'Play with swipes', recal: 'Recalibrate', seated: 'Seated', replay: '▶ Replay',
    target: 'Target Rally', serve: 'Serve Lab', playDaily: "Play today's challenge", left: 'Left', right: 'Right', handWord: 'hand',
    courtAria: 'Tennis court', stageAria: 'Camera view with your tracked body and tennis racket', swap: 'Swap racket hand', backAria: 'Back',
    swing: 'Swing speed', soundAria: 'Sound on or off', judgeAria: 'Line judge voice on or off', lang: 'Italiano', langAria: 'Cambia lingua in italiano'
  },
  hub: {
    stat: (tier, r, lv, st, max) => `${tier} ${r} · Lv ${lv} · ★ ${st}/${max}`,
    bestRally: (n) => `Best rally: ${n}`, bestTarget: (n) => `Best score: ${n} (rally + 4 per target)`, bestServe: (k, n) => `Fastest serve: ${k} km/h · most in: ${n}/10`,
    streak: (n) => `Streak: ${n} day(s)`, final: 'The Final', locked: 'locked'
  },
  stage: { rooftop: 'Rooftop Open', piazza: 'Piazza Clay Cup', beach: 'Beach Breeze Classic', neon: 'Neon Night Series', chalet: 'Snowy Chalet Masters', moon: 'Moon Base Invitational' },
  courts: { hard: 'Rooftop Hard Court', clay: 'Clay Piazza', beach: 'Beach Court', neon: 'Neon Night Arcade', chalet: 'Snowy Chalet', moon: 'Moon Base' },
  courtChip: { hard: 'Rooftop (hard)', clay: 'Clay Piazza', beach: 'Beach (wind)', neon: 'Neon Night', chalet: 'Snowy Chalet', moon: 'Moon (low g)' },
  opps: {
    wall: ['The Wall', 'Steady and patient. Returns everything, attacks nothing.'],
    tito: ['Turbo Tito', 'Fast legs, fast balls, wild aim.'],
    nonna: ['Nonna Pina', 'Sneaky lobs and drop shots. Never underestimate her.'],
    spin: ['Captain Spin', 'Heavy topspin that kicks away from you.'],
    mirror: ['The Mirror', 'Plays your own shot back at you.'],
    boss: ['The Boss', 'The final boss. Does everything well.']
  },
  rules: {
    slice: ['Slice only', 'Every return must be a slice (a chop down through the ball).'],
    soft: ['No power shots', 'Keep your swings gentle: a hard smash loses the point.'],
    sharp: ['Good timing only', 'Only Perfect or Good timing counts: an OK hit loses the point.'],
    free: ['Anything goes', 'No restriction: just beat them.']
  },
  msg: {
    target: 'Target! +4', score: (s, h) => `Score ${s} (${h} targets)`, serveIn: (a, b) => `${a}/${b} in`, serveAvg: (k) => `avg ${k} km/h`, left: (n) => `${n} left`,
    newBean: 'New Bean unlocked!', dailyDone: 'Daily challenge done!', rule: 'Not allowed today!'
  },
  say: {}
};
;

const IT = {
  tagline: 'La tua mano è la racchetta.',
  you: 'Tu',
  subtitle: 'Air Tennis',
  privacy: 'La fotocamera non lascia mai il tuo dispositivo: nulla viene registrato o caricato.',
  startCamera: 'Gioca con la fotocamera',
  startPointer: 'Gioca senza fotocamera (swipe)',
  loadingCamera: 'Avvio della fotocamera…',
  loadingModel: 'Caricamento del tracker del corpo (circa 15 MB la prima volta)…',
  back: 'Indietro',
  hints: {
    step_in: 'Entra nell’inquadratura', show_hips: 'Fai un passo indietro: mostra anche i fianchi', step_back: 'Fai un passo indietro',
    step_closer: 'Avvicinati un po’', hold_still: 'Perfetto. Resta fermo…', raise_hand: 'Alza la mano con cui vuoi giocare',
    one_hand: 'Una mano sola, per favore', hold_up: 'Tienila su!', practice_swing: 'Ora fai un colpo, come un dritto!', ready: 'Pronto!',
    pointer: 'Fai scorrere il dito sullo schermo come una racchetta (o premi Spazio)', too_dark: 'Qui è piuttosto buio: il tracker funziona meglio con più luce'
  },
  errors: {
    denied: 'La fotocamera è bloccata. Consentila nelle impostazioni del browser, oppure gioca con gli swipe.',
    none: 'Nessuna fotocamera trovata. Puoi giocare con gli swipe.',
    busy: 'La fotocamera è usata da un’altra app. Chiudila e riprova, oppure gioca con gli swipe.',
    insecure: 'La fotocamera richiede una connessione sicura (https). Puoi giocare con gli swipe.',
    model: 'Impossibile caricare il tracker del corpo. Controlla la connessione e riprova, oppure gioca con gli swipe.',
    generic: 'Impossibile avviare la fotocamera. Puoi giocare con gli swipe.'
  },
  play: 'Maratona al muro', quick: 'Partita veloce', menu: 'Menu',
  youWin: (a, b) => `Hai vinto ${a}–${b}!`, youLose: (a, b) => `Hai perso ${a}–${b}`,
  playAgain: 'Ancora', best: 'Record', tempo: 'Ritmo',
  grades: { perfect: 'Perfetto!', good: 'Bene', ok: 'OK', early: 'Troppo presto', late: 'Troppo tardi' },
  over: { late: 'Non l’hai presa', low: 'Troppo bassa: sotto la linea', out: 'Fuori!' },
  rally: (n) => `${n} di fila`,
  loadingCourt: 'Preparo il campo…',
  shot: { forehand: 'Dritto', backhand: 'Rovescio', topspin: 'Topspin', slice: 'Slice', flat: 'Piatto', drive: '', smash: 'Smash', lob: 'Pallonetto', drop: 'Smorzata' },
  tutorial: {
    banner: 'Nuovo qui?', start: 'Avvia il tutorial', later: 'Salta', open: 'Tutorial', skip: 'Salta il tutorial',
    welcome: 'Benvenuto! La tua mano è la racchetta. Tocca OK, poi fai un colpo come un dritto.', ok: 'OK',
    swing: 'Fai un colpo, come un dritto!', rally: (n) => `Rimanda la palla al muro: ${n} su 3. Colpisci quando l’anello si chiude.`,
    serve: 'Ora il servizio: colpisci quando l’anello si chiude e mettila nel box.',
    spin: (n) => `Prova entrambi: colpo verso l’alto per il topspin, poi taglio verso il basso per lo slice (${n} su 2).`, done: 'Tutorial finito. Sei pronto: prova il World Tour!'
  },
  diff: { label: 'Difficoltà', easy: 'Facile', normal: 'Normale', hard: 'Difficile' },
  party: { off: 'No', hot: 'Palla calda', power: 'Potenziamenti', gravity: 'Gravità', chaos: 'Caos' },
  vsWin: (n, a, b) => `Vince il giocatore ${n} ${a}–${b}!`,
  power: { wide: 'Racchetta gigante', slow: 'Rallentatore', turbo: 'Palle turbo', ghost: 'Palla fantasma' },
  gear: {
    title: 'Guardaroba', skin: 'Colore', hat: 'Cappello', racket: 'Racchetta', none: 'Nessuno', locked: 'Bloccato', unlockedBy: 'Si sblocca con',
    items: { 'skin:orange': 'Arancio', 'skin:sky': 'Cielo', 'skin:mint': 'Menta', 'skin:lilac': 'Lilla', 'skin:rose': 'Rosa', 'skin:gold': 'Oro', 'skin:snow': 'Neve', 'skin:ink': 'Inchiostro',
      'hat:cap': 'Cappellino', 'hat:band': 'Fascia', 'hat:crown': 'Corona', 'hat:helmet': 'Casco lunare', 'hat:headphones': 'Cuffie', 'hat:shades': 'Occhiali da sole',
      'racket:classic': 'Classica', 'racket:wood': 'Di legno', 'racket:neon': 'Neon' }
  },
  toast: (name) => `Traguardo: ${name}`, achTitle: 'Traguardi',
  ach: {
    first_win: ['Prima vittoria', 'Vinci una partita.'],
    first_ace: ['Ace!', 'Fai un ace al servizio.'],
    perfect_50: ['Occhio di falco', '50 tempismi perfetti.'],
    perfect_250: ['Metronomo', '250 tempismi perfetti.'],
    wall_25: ['Guerriero del muro', '25 di fila al muro.'],
    wall_50: ['Leggenda del muro', '50 di fila al muro.'],
    target_40: ['Cecchino', 'Fai 40 punti nel Target Rally.'],
    serve_130: ['Gran servizio', 'Servi a 130 km/h.'],
    serve_150: ['Cannone', 'Servi a 150 km/h.'],
    serve_10: ['Macchina da servizio', 'Metti 10 servizi su 10 nel laboratorio.'],
    beat_nonna_clean: ['Rispetta gli anziani', 'Batti Nonna Pina senza perdere un game.'],
    all_beans: ['Cacciatore di Bean', 'Batti tutti e sei i Bean.'],
    daily_3: ['Abitudine', 'Vinci 3 sfide del giorno.'],
    streak_7: ['Serie di una settimana', 'Gioca la sfida del giorno 7 giorni di fila.'],
    stars_12: ['Stella nascente', 'Raccogli 12 stelle del Tour.'],
    stars_all: ['Tour perfetto', 'Raccogli tutte le 39 stelle.'],
    six_courts: ['Giramondo', 'Vinci su ogni campo.'],
    final_won: ['Campione', 'Vinci la Finale contro Il Boss.'],
    rating_silver: ['Rango Argento', 'Raggiungi 1180 di rating.'],
    matches_20: ['Habitué', 'Gioca 20 partite.'],
    tutorial_done: ['Studente', 'Finisci il tutorial.']
  },
  ui: {
    tour: 'World Tour', quickT: 'Partita veloce', train: 'Allenamento', daily: 'Del giorno', bean: 'Bean', players: 'Giocatori', solo: '1 giocatore', duo: '2 giocatori', party: 'Modalità party', p2zone: 'Giocatore 2: scorri qui',
    opp: 'Avversario', court: 'Campo', length: 'Durata', len1: '1 game', len3: '3 game', len6: 'Set intero',
    retry: 'Riprova', errorPointer: 'Gioca con gli swipe', recal: 'Ricalibra', seated: 'Seduto', replay: '▶ Replay',
    target: 'Target Rally', serve: 'Laboratorio servizio', playDaily: 'Gioca la sfida di oggi', left: 'Sinistra', right: 'Destra', handWord: 'mano',
    courtAria: 'Campo da tennis', stageAria: 'Vista della fotocamera con il tuo corpo tracciato e la racchetta', swap: 'Cambia mano della racchetta', backAria: 'Indietro',
    swing: 'Velocità del colpo', soundAria: 'Suono acceso o spento', judgeAria: 'Voce dell’arbitro accesa o spenta', lang: 'English', langAria: 'Switch language to English'
  },
  hub: {
    stat: (tier, r, lv, st, max) => `${tier} ${r} · Lv ${lv} · ★ ${st}/${max}`,
    bestRally: (n) => `Miglior scambio: ${n}`, bestTarget: (n) => `Miglior punteggio: ${n} (scambio + 4 per bersaglio)`, bestServe: (k, n) => `Servizio più veloce: ${k} km/h · più dentro: ${n}/10`,
    streak: (n) => `Serie: ${n} giorno/i`, final: 'La Finale', locked: 'bloccato'
  },
  stage: { rooftop: 'Rooftop Open', piazza: 'Coppa Piazza in terra', beach: 'Classico Brezza di Spiaggia', neon: 'Serie Neon Night', chalet: 'Masters Chalet Innevato', moon: 'Invitational Base Lunare' },
  courts: { hard: 'Campo in cemento sul tetto', clay: 'Piazza in terra battuta', beach: 'Campo in spiaggia', neon: 'Sala giochi Neon Night', chalet: 'Chalet innevato', moon: 'Base lunare' },
  courtChip: { hard: 'Tetto (cemento)', clay: 'Piazza in terra', beach: 'Spiaggia (vento)', neon: 'Neon Night', chalet: 'Chalet innevato', moon: 'Luna (poca gravità)' },
  opps: {
    wall: ['Il Muro', 'Paziente e costante. Ribatte tutto, non attacca mai.'],
    tito: ['Turbo Tito', 'Gambe veloci, palle veloci, mira ballerina.'],
    nonna: ['Nonna Pina', 'Pallonetti e smorzate furbe. Non sottovalutarla.'],
    spin: ['Capitan Spin', 'Topspin pesante che ti scappa via.'],
    mirror: ['Lo Specchio', 'Ti rimanda il tuo stesso colpo.'],
    boss: ['Il Boss', 'Il boss finale. Fa tutto bene.']
  },
  rules: {
    slice: ['Solo slice', 'Ogni risposta deve essere uno slice (un taglio dall’alto in basso).'],
    soft: ['Niente colpi di potenza', 'Colpi gentili: uno smash forte fa perdere il punto.'],
    sharp: ['Solo tempismo buono', 'Contano solo Perfetto o Bene: un OK fa perdere il punto.'],
    free: ['Tutto libero', 'Nessuna restrizione: batti l’avversario.']
  },
  msg: {
    target: 'Bersaglio! +4', score: (s, h) => `Punti ${s} (${h} bersagli)`, serveIn: (a, b) => `${a}/${b} dentro`, serveAvg: (k) => `media ${k} km/h`, left: (n) => `${n} rimasti`,
    newBean: 'Nuovo Bean sbloccato!', dailyDone: 'Sfida del giorno completata!', rule: 'Oggi non si può!'
  },
  say: {
    'Your serve: swing when the ring closes': 'Il tuo servizio: colpisci quando l’anello si chiude', 'Second serve': 'Seconda di servizio', Fault: 'Fallo', 'Fault: net': 'Fallo: rete',
    'Ace!': 'Ace!', 'Winner!': 'Vincente!', 'Net!': 'Rete!', 'Out!': 'Fuori!', 'Double fault': 'Doppio fallo', 'Missed it': 'Mancata', Deuce: 'Parità', 'Tiebreak!': 'Tiebreak!',
    'One game decides it': 'Un game decide tutto', 'First to 6 games': 'Il primo a 6 game', 'Advantage you': 'Vantaggio a te', 'Game: you!': 'Game: tuo!', 'broken rule': 'Regola infranta'
  },
  sayPat: [
    [/^First to (\d+) games$/, (n) => `Il primo a ${n} game`], [/^(.+) serves$/, (n) => `${n} serve`],
    [/^Advantage (.+)$/, (n) => `Vantaggio ${n}`], [/^Game: (.+)$/, (n) => `Game: ${n}`], [/^In! (\d+) km\/h$/, (k) => `Dentro! ${k} km/h`]
  ]
};

/* ---------- language ---------- */
const merge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b || {})) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && !(b[k] instanceof RegExp) ? merge(a[k] || {}, b[k]) : b[k]; return o; };
const detect = () => { try { const v = localStorage.getItem('lang') || localStorage.getItem('site_lang'); if (v === 'it' || v === 'en') return v; } catch (e) { /* ignore */ } return (typeof navigator !== 'undefined' && /^it/i.test(navigator.language || '')) ? 'it' : 'en'; };
let lang = detect();
export let S = lang === 'it' ? merge(EN, IT) : EN;
export const getLang = () => lang;
export function setLang(l, persist = true) {
  lang = l === 'it' ? 'it' : 'en'; S = lang === 'it' ? merge(EN, IT) : EN;
  if (persist) { try { localStorage.setItem('lang', lang); localStorage.setItem('site_lang', lang); } catch (e) { /* ignore */ } }
  applyDom();
}
/** Opponent / court / rule display text (names stay readable in either language). */
export const oppName = (id) => (S.opps[id] || [id, ''])[0];
export const oppBlurb = (id) => (S.opps[id] || [id, ''])[1];
/** Translates the English announcement texts the match engine emits (the engine stays language-free in tests). */
export function say(text) {
  if (typeof text !== 'string') return text;
  let m = /^Power-up: (\w+)$/.exec(text); if (m) return `${lang === 'it' ? 'Potenziamento' : 'Power-up'}: ${(S.power[m[1]] || m[1])}`;
  m = /^Gravity: ([\d.]+)$/.exec(text); if (m) return `${lang === 'it' ? 'Gravità' : 'Gravity'}: ${m[1]}`;
  if (lang !== 'it') return text;
  if (S.say[text]) return S.say[text];
  for (const [re, f] of IT.sayPat) { const m = re.exec(text); if (m) return f(...m.slice(1)); }
  return text;
}
/** Applies data-i18n (text), data-i18n-aria and data-i18n-title attributes from the dictionary. */
export function applyDom(root) {
  if (typeof document === 'undefined') return;
  const r = root || document, get = (k) => k.split('.').reduce((o, p) => (o == null ? o : o[p]), S);
  r.querySelectorAll('[data-i18n]').forEach((el) => { const v = get(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
  r.querySelectorAll('[data-i18n-aria]').forEach((el) => { const v = get(el.dataset.i18nAria); if (typeof v === 'string') el.setAttribute('aria-label', v); });
  r.querySelectorAll('[data-i18n-title]').forEach((el) => { const v = get(el.dataset.i18nTitle); if (typeof v === 'string') el.title = v; });
  document.documentElement.lang = lang;
  document.title = lang === 'it' ? 'Rally Beans: Tennis in Aria' : 'Rally Beans: Air Tennis';
}
