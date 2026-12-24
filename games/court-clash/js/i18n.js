/* Italian and English text. The display title lives in one place so it can be renamed easily. */

export const TITLE = 'Dunk Deck';

const IT = {
  tagline: 'Basket tattico a carte, partite da 2 minuti',
  navPlay: 'Gioca', navDeck: 'Squadra', navLeague: 'Lega', navRoad: 'Percorso',
  coins: 'Monete', trophies: 'Coppe',
  nextOpp: 'Prossimo avversario', level: 'Liv.', play: 'Gioca!', training: 'Allenamento',
  trainingHint: 'Senza coppe, paga sempre 20 monete.',
  difficulty: 'Difficoltà', facile: 'Facile', normale: 'Normale', difficile: 'Difficile',
  stakeTitle: 'Pronostico sulla tua partita', stakeNone: 'Nessuna puntata', stakeProb: 'Probabilità stimata di vittoria',
  stakeOdds: 'Quota', stakeWin: 'Se vinci ricevi', stakeCap: 'Massimo {max} (20% del saldo, tetto 200). Margine dichiarato 5%. Pareggio = rimborso.',
  stakeOff: 'Pronostici disattivati nelle Impostazioni. La progressione resta completa.',
  stakeIntroTitle: 'Pronostici: come funzionano',
  stakeIntro: 'Puoi puntare monete di gioco sulle partite. Le monete si guadagnano solo giocando, non si comprano e non valgono nulla fuori dal gioco. Quote e probabilità sono sempre visibili, la puntata ha un tetto e puoi spegnere tutto dalle Impostazioni senza perdere nulla.',
  understood: 'Ho capito',
  roadNext: 'Prossimo premio a {at} coppe', pending: 'L\'ultima partita è stata interrotta: conta come sconfitta (puntata persa).',
  draftReady: 'Scelta al draft disponibile!', draftTitle: 'Draft: scegli un giocatore', draftHint: 'Vedi esattamente cosa prendi: nessuna sorpresa.', choose: 'Scegli',
  deckTitle: 'La tua squadra', deckHint: 'Tocca una carta per vederla. Il mazzo ha 8 carte.',
  collection: 'Collezione', locked: 'Da sbloccare', inDeck: 'Nel mazzo', addToDeck: 'Metti nel mazzo', swapWith: 'Scegli la carta da sostituire',
  upgrade: 'Migliora', upgradeCost: 'Migliora ({cost} 🪙)', cardXp: 'Esperienza', levelCapNote: 'Livello massimo in questo campo: {cap}',
  whyNo: { xp: 'Serve più esperienza: schierala in partita.', coins: 'Monete insufficienti.', cap: 'Sali di campo per superare questo livello.', max: 'Livello massimo.' },
  cost: 'Costo', shift: 'Turno', role: 'Ruolo',
  roles: { regista: 'Regista', cecchino: 'Cecchino', pivot: 'Pivot', mastino: 'Mastino', fulmine: 'Fulmine', jolly: 'Jolly' },
  roleHelp: { regista: 'Passa e migliora i tiri dei compagni.', cecchino: 'Letale da lontano.', pivot: 'Rimbalzi, stoppate, canestri vicini.', mastino: 'Ruba palloni, marca stretto.', fulmine: 'Velocissimo, attacca il ferro.', jolly: 'Un po\' di tutto.' },
  tiers: { base: 'Base', speciale: 'Speciale', stella: 'Stella' },
  tacticHelp: { speed: 'La tua squadra corre più veloce per qualche secondo.', screen: 'Il prossimo tiro della tua squadra è più libero.', press: 'Rallenta gli avversari nell\'area scelta e aiuta a rubare.', timeout: 'Azzera i 12 secondi e allunga il turno dei tuoi in campo.', lob: 'Alzata al compagno più vicino al canestro: tiro quasi sicuro. Solo quando hai la palla.' },
  stats: { spd: 'Velocità', sho: 'Tiro', thr: 'Da tre', ins: 'Vicino', pas: 'Passaggio', def: 'Difesa', stl: 'Rubate', reb: 'Rimbalzi' },
  leagueTitle: 'Lega Ombra', leagueHint: '8 squadre inventate giocano col motore del gioco. La giornata si gioca dopo {n} tue partite ({p}/{n}).',
  round: 'Giornata {r} · Stagione {s}', lastRound: 'Ultima giornata', standings: 'Classifica', replay: 'Rivedi',
  pickSide: 'Pronostica', yourPick: 'Il tuo pronostico: {team} · {stake} 🪙 a {odds}', remove: 'Annulla',
  roundBudget: 'Budget giornata: {left} di {max} 🪙', net: 'Saldo pronostici', champion: 'Campioni scorsa stagione: {team}',
  roadTitle: 'Sentiero delle coppe', seasonTitle: 'Stagione {s}', seasonHint: 'Ogni mese una stagione con obiettivi nuovi. Le coppe restano tue. A fine stagione ricevi un premio per il campo migliore, pieno se hai giocato almeno 10 partite (zero se non hai giocato).',
  claim: 'Ritira', claimed: 'Preso', goal: { play15: 'Gioca 15 partite', win8: 'Vinci 8 partite', fire5: 'Accendi 5 Fiamme', win20: 'Vinci 20 partite' },
  reward: { coins: '{n} 🪙', draft: 'Scelta al draft', card: 'Carta: {name}' },
  statsTitle: 'Statistiche', st: { matches: 'Partite', wins: 'Vittorie', bestStreak: 'Serie migliore', fires: 'Fiamme', stakeNet: 'Pronostici (tue partite)', leagueNet: 'Pronostici (Lega)' },
  settings: 'Impostazioni', language: 'Lingua', sfx: 'Effetti', music: 'Musica', staking: 'Pronostici con monete di gioco', stakingHint: 'Spento: niente puntate né quote. Coppe, giocatori e premi restano tutti raggiungibili.',
  reduceMotion: 'Riduci movimento', resetSave: 'Cancella salvataggio', resetConfirm: 'Cancellare tutti i progressi? Non si può annullare.',
  privacy: 'Privacy: nessun dato lascia il dispositivo. Nessuna pubblicità, nessun acquisto, nessun tracciamento.',
  close: 'Chiudi', help: 'Come si gioca', replayTutorial: 'Rifai il tutorial',
  helpText: [
    'Schieri giocatori sulla tua metà campo (in basso): poi giocano da soli.',
    'Ogni carta costa Carica (0-10), che si riempie da sola. Negli ultimi 30 s va 1,5 volte più veloce.',
    'Ogni stop in difesa (rubata, stoppata, rimbalzo difensivo) regala +1 Carica.',
    'Gambe fresche: per 2 secondi chi entra ruba palla molto più facilmente. Schiera un Mastino davanti a chi porta palla!',
    'Massimo 3 giocatori + il capitano ★. Ogni giocatore resta per un turno (anello bianco).',
    'Tiri da lontano valgono 3. Tre canestri di fila accendono la Fiamma: il prossimo vale +1.',
    'Pareggio a fine tempo: supplementare, vince chi segna per primo 2 punti (max 60 s).',
    'Da tastiera: 1-4 scelgono la carta, clic sul campo per giocarla, Esc annulla.'
  ],
  hud: { you: 'TU', hot: 'FINALE CALDO', ot: 'SUPPLEMENTARE: PRIMO A 2', otToast: 'SUPPLEMENTARE!', fire: 'FIAMMA!', steal: 'RUBATA!', block: 'STOPPATA!', violation: '12 SECONDI!', pause: 'Pausa', resume: 'Riprendi', forfeit: 'Abbandona', speed: 'Velocità', next: 'Poi' },
  zone: 'Schiera nella tua metà campo', needCharge: 'Carica insufficiente', needBall: 'Serve il possesso',
  result: { win: 'Vittoria!', loss: 'Sconfitta', draw: 'Pareggio' },
  res: { match: 'Partita', stake: 'Pronostico', rebound: 'Rimbalzo (saldo basso)', trophies: 'Coppe', cardXp: 'Esperienza carte', newArena: 'Nuovo campo: {name}!', road: 'Percorso: ', league: 'Lega Ombra: giornata giocata ({net} 🪙)', cont: 'Continua' },
  tut: {
    t1: 'Benvenuto! Questa è la tua Carica: si riempie da sola. Ogni carta ne costa un po\'.',
    t2: 'Tocca una carta in basso per sceglierla.',
    t3: 'Ora tocca la tua metà campo (zona illuminata) per far entrare il giocatore.',
    t4: 'Fatto! I giocatori giocano da soli: tu decidi chi, dove e quando. L\'anello bianco è il loro turno in campo.',
    t5: 'Il canestro in alto è quello da attaccare. Continua a schierare: vince chi segna di più in 2 minuti.',
    t6: 'Finale caldo! Negli ultimi 30 secondi la Carica sale 1,5 volte più veloce.',
    ok: 'OK', skip: 'Salta tutorial',
    done: 'Tutorial completato: +100 🪙 e una scelta al draft!'
  },
  migrated: 'Il gioco è stato rinnovato con personaggi originali. Dal vecchio salvataggio abbiamo tenuto monete (fino a 3000), coppe (fino a 1200) e statistiche; le vecchie carte sono diventate {d} scelte al draft.',
  offline: 'Funziona anche offline.', install: 'Installa',
  noStakingFooter: 'Solo monete di gioco: nessun acquisto, nessun premio reale.',
  vs: 'contro', spectate: 'Replay Lega',
  seasonEnd: 'Stagione {s} chiusa: premio {n} 🪙 ({p} partite giocate).'
};

const EN = {
  tagline: 'Tactical card basketball, 2-minute matches',
  navPlay: 'Play', navDeck: 'Team', navLeague: 'League', navRoad: 'Road',
  coins: 'Coins', trophies: 'Trophies',
  nextOpp: 'Next opponent', level: 'Lv.', play: 'Play!', training: 'Practice',
  trainingHint: 'No trophies, always pays 20 coins.',
  difficulty: 'Difficulty', facile: 'Easy', normale: 'Normal', difficile: 'Hard',
  stakeTitle: 'Predict your own match', stakeNone: 'No stake', stakeProb: 'Estimated win probability',
  stakeOdds: 'Odds', stakeWin: 'If you win you get', stakeCap: 'Max {max} (20% of balance, cap 200). Declared margin 5%. Draw = refund.',
  stakeOff: 'Predictions are off in Settings. Progression stays complete.',
  stakeIntroTitle: 'Predictions: how they work',
  stakeIntro: 'You can stake in-game coins on matches. Coins are earned only by playing, cannot be bought and are worth nothing outside the game. Odds and probabilities are always shown, stakes are capped and you can turn it all off in Settings without losing anything.',
  understood: 'Got it',
  roadNext: 'Next reward at {at} trophies', pending: 'Your last match was interrupted: it counts as a loss (stake lost).',
  draftReady: 'Draft pick available!', draftTitle: 'Draft: pick a player', draftHint: 'You see exactly what you get: no surprises.', choose: 'Pick',
  deckTitle: 'Your team', deckHint: 'Tap a card to inspect it. The deck holds 8 cards.',
  collection: 'Collection', locked: 'Locked', inDeck: 'In deck', addToDeck: 'Add to deck', swapWith: 'Choose the card to replace',
  upgrade: 'Upgrade', upgradeCost: 'Upgrade ({cost} 🪙)', cardXp: 'Experience', levelCapNote: 'Max level on this court: {cap}',
  whyNo: { xp: 'Needs more experience: deploy it in matches.', coins: 'Not enough coins.', cap: 'Reach a higher court to go past this level.', max: 'Max level.' },
  cost: 'Cost', shift: 'Shift', role: 'Role',
  roles: { regista: 'Playmaker', cecchino: 'Sharpshooter', pivot: 'Big', mastino: 'Stopper', fulmine: 'Slasher', jolly: 'All-rounder' },
  roleHelp: { regista: 'Passes and boosts teammates\' shots.', cecchino: 'Deadly from deep.', pivot: 'Rebounds, blocks, close shots.', mastino: 'Steals and tight marking.', fulmine: 'Very fast, attacks the rim.', jolly: 'A bit of everything.' },
  tiers: { base: 'Base', speciale: 'Special', stella: 'Star' },
  tacticHelp: { speed: 'Your team runs faster for a few seconds.', screen: 'Your next shot is more open.', press: 'Slows opponents in the chosen area and helps steals.', timeout: 'Resets the 12-second clock and extends your players\' shift.', lob: 'Lob to the teammate nearest the hoop: an almost sure shot. Only with the ball.' },
  stats: { spd: 'Speed', sho: 'Shooting', thr: 'Three', ins: 'Inside', pas: 'Passing', def: 'Defense', stl: 'Steals', reb: 'Rebounds' },
  leagueTitle: 'Shadow League', leagueHint: '8 invented clubs play on the game engine. A round is played after {n} of your matches ({p}/{n}).',
  round: 'Round {r} · Season {s}', lastRound: 'Last round', standings: 'Standings', replay: 'Watch',
  pickSide: 'Predict', yourPick: 'Your pick: {team} · {stake} 🪙 at {odds}', remove: 'Cancel',
  roundBudget: 'Round budget: {left} of {max} 🪙', net: 'Prediction balance', champion: 'Last season champions: {team}',
  roadTitle: 'Cup trail', seasonTitle: 'Season {s}', seasonHint: 'Each month is a season with new goals. Your trophies stay. At season end you get a reward for your best court, full if you played at least 10 matches (none if you did not play).',
  claim: 'Claim', claimed: 'Claimed', goal: { play15: 'Play 15 matches', win8: 'Win 8 matches', fire5: 'Light 5 Fires', win20: 'Win 20 matches' },
  reward: { coins: '{n} 🪙', draft: 'Draft pick', card: 'Card: {name}' },
  statsTitle: 'Stats', st: { matches: 'Matches', wins: 'Wins', bestStreak: 'Best streak', fires: 'Fires', stakeNet: 'Predictions (own)', leagueNet: 'Predictions (League)' },
  settings: 'Settings', language: 'Language', sfx: 'Effects', music: 'Music', staking: 'Predictions with in-game coins', stakingHint: 'Off: no stakes and no odds. Trophies, players and rewards all stay reachable.',
  reduceMotion: 'Reduce motion', resetSave: 'Delete save', resetConfirm: 'Delete all progress? This cannot be undone.',
  privacy: 'Privacy: no data leaves your device. No ads, no purchases, no tracking.',
  close: 'Close', help: 'How to play', replayTutorial: 'Replay tutorial',
  helpText: [
    'Deploy players on your half (bottom): then they play on their own.',
    'Each card costs Charge (0-10), which refills by itself. In the last 30 s it refills 1.5× faster.',
    'Every defensive stop (steal, block, defensive rebound) gives +1 Charge.',
    'Fresh legs: for 2 seconds a new player steals much more easily. Drop a Stopper in front of the ball carrier!',
    'Up to 3 players + your captain ★. Each player stays for one shift (white ring).',
    'Long shots are worth 3. Three baskets in a row light the Fire: the next one is worth +1.',
    'Tied at the buzzer: overtime, first to score 2 points wins (max 60 s).',
    'Keyboard: 1-4 pick a card, click the court to play it, Esc cancels.'
  ],
  hud: { you: 'YOU', hot: 'HOT FINISH', ot: 'OVERTIME: FIRST TO 2', otToast: 'OVERTIME!', fire: 'FIRE!', steal: 'STEAL!', block: 'BLOCKED!', violation: 'SHOT CLOCK!', pause: 'Pause', resume: 'Resume', forfeit: 'Forfeit', speed: 'Speed', next: 'Next' },
  zone: 'Deploy on your half', needCharge: 'Not enough charge', needBall: 'Needs possession',
  result: { win: 'Victory!', loss: 'Defeat', draw: 'Draw' },
  res: { match: 'Match', stake: 'Prediction', rebound: 'Rebound (low balance)', trophies: 'Trophies', cardXp: 'Card experience', newArena: 'New court: {name}!', road: 'Road: ', league: 'Shadow League: round played ({net} 🪙)', cont: 'Continue' },
  tut: {
    t1: 'Welcome! This is your Charge: it refills by itself. Every card costs some.',
    t2: 'Tap a card at the bottom to select it.',
    t3: 'Now tap your half of the court (lit zone) to bring the player in.',
    t4: 'Done! Players play on their own: you choose who, where and when. The white ring is their shift.',
    t5: 'You attack the hoop at the top. Keep deploying: most points in 2 minutes wins.',
    t6: 'Hot finish! In the last 30 seconds Charge refills 1.5× faster.',
    ok: 'OK', skip: 'Skip tutorial',
    done: 'Tutorial complete: +100 🪙 and a draft pick!'
  },
  migrated: 'The game was rebuilt with original characters. From your old save we kept coins (up to 3000), trophies (up to 1200) and stats; your old cards became {d} draft picks.',
  offline: 'Works offline too.', install: 'Install',
  noStakingFooter: 'In-game coins only: no purchases, no real prizes.',
  vs: 'vs', spectate: 'League replay',
  seasonEnd: 'Season {s} closed: reward {n} 🪙 ({p} matches played).'
};

const DICTS = { it: IT, en: EN };
let lang = 'it';
export function setLang(l) { lang = DICTS[l] ? l : 'en'; document.documentElement.lang = lang; }
export function getLang() { return lang; }
export function t(path, vars = {}) {
  let v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), DICTS[lang]);
  if (v == null) v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), EN);
  if (typeof v !== 'string') return v ?? path;
  return v.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
export const DICTIONARIES = DICTS;
