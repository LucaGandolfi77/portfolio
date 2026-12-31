/* Scale Puzzle — Prisma di Cristallo: configuration and bilingual strings */

export const MODES = [
  {
    id: 'classic', en: 'Classic', it: 'Classica', icon: 'classic', accent: '#4de8ff',
    desc: { en: 'Pattern visible · build it in order', it: 'Pattern visibile · ricostruisci in ordine' }
  },
  {
    id: 'memory', en: 'Memory', it: 'Memoria', icon: 'memory', accent: '#a98bff',
    desc: { en: 'Watch the path, then recall it', it: 'Guarda il percorso, poi ricordalo' }
  },
  {
    id: 'speed', en: 'Speed', it: 'Velocità', icon: 'speed', accent: '#ffd166',
    desc: { en: '60 seconds · one pattern after another', it: '60 secondi · un pattern dopo l’altro' }
  },
  {
    id: 'zen', en: 'Zen', it: 'Zen', icon: 'zen', accent: '#5ef0a8',
    desc: { en: 'No pressure, no lost lives', it: 'Senza pressione, nessuna vita persa' }
  },
  {
    id: 'daily', en: 'Daily', it: 'Giornaliera', icon: 'daily', accent: '#ff8f7a',
    desc: { en: "Today's level and seed for everyone", it: 'Livello e seed di oggi per tutti' }
  }
];

export const MODE_IDS = MODES.map(m => m.id);

export const DIFFICULTY = {
  easy: { preview: 4, penalty: 0.7, hintCost: 30 },
  normal: { preview: 3, penalty: 1, hintCost: 60 },
  hard: { preview: 2, penalty: 1.5, hintCost: 100 }
};

export const PALETTE = {
  bg: '#080a1a',
  surface: '#14112e',
  cyan: '#4de8ff',
  violet: '#a98bff',
  gold: '#ffd166',
  pink: '#ff8f7a',
  green: '#5ef0a8',
  red: '#ff5470',
  ice: '#eaf6ff'
};

export const MAX_LEVEL = 200;
export const BASE_GRID = 3;
export const MAX_GRID = 9;
export const LIVES = 3;
export const SPEED_SECONDS = 60;
export const PAGE_SIZE = 20;
export const PAGES = MAX_LEVEL / PAGE_SIZE;
export const MAX_STARS = MAX_LEVEL * 3;

export const RANKS = [
  { min: 0, key: 'rank_novice' },
  { min: 250, key: 'rank_apprentice' },
  { min: 800, key: 'rank_adept' },
  { min: 1800, key: 'rank_prism' },
  { min: 3600, key: 'rank_master' }
];

export const ACHIEVEMENTS = [
  { id: 'perfect-level', nameKey: 'ach_perfect', descKey: 'ach_perfect_desc' },
  { id: 'combo-10', nameKey: 'ach_combo', descKey: 'ach_combo_desc' },
  { id: 'level-20', nameKey: 'ach_level20', descKey: 'ach_level20_desc' },
  { id: 'all-modes', nameKey: 'ach_allmodes', descKey: 'ach_allmodes_desc' },
  { id: 'daily-first', nameKey: 'ach_daily', descKey: 'ach_daily_desc' },
  { id: 'speed-10', nameKey: 'ach_speed', descKey: 'ach_speed_desc' },
  { id: 'summit', nameKey: 'ach_summit', descKey: 'ach_summit_desc' }
];

export const SHAPES = ['diagonal', 'spiral', 'zigzag', 'cross', 'snake', 'random'];

export const STR = {
  it: {
    title: 'SCALE PUZZLE', tagline: 'Ricostruisci il pattern. Allena la memoria. Scala i livelli.',
    titleMeta: '200 livelli · 5 modalità · 7 traguardi',
    kicker: 'Prisma di Cristallo · puzzle di luce', skip: 'Vai al contenuto',
    dioramaAlt: 'Diorama in vetro e ottone: una scalinata di piastrelle luminose sale verso un prisma faro',
    versionBadge: 'Diorama Blender · vetro vivo', dragRotate: 'Trascina per orbitare',
    titleHint: 'Frecce sulla griglia · Invio conferma · Ctrl+Z annulla · H suggerimento',
    titleFoot: 'Un puzzle di luce in un prisma di vetro', footerProjects: 'Tutti i progetti',
    game: 'Gioco', levels: 'Livelli', stats: 'Statistiche', mode: 'Modalità', settings: 'Impostazioni',
    objective: 'Obiettivo', targetPattern: 'pattern', undo: 'Annulla', hint: 'Suggerimento',
    next: 'Prossimo', moves: 'Mosse', time: 'Tempo', sequence: 'Sequenza', level: 'Livello',
    lives: 'Vite', combo: 'Combo', score: 'Punteggio', stars: 'Stelle', best: 'Record',
    watch: 'Guarda il percorso…', go: 'Ora tocca le celle!', correct: 'Corretto!', wrong: 'Sbagliato',
    levelComplete: 'Livello completato', gameOver: 'Fine partita', retry: 'Riprova',
    menu: 'Menu', how: 'Come giocare',
    howText: 'All’inizio viene mostrato un percorso luminoso: memorizzalo e riproducilo toccando le celle nell’ordine giusto. In Classica il percorso resta visibile; in Memoria e Giornaliera sparisce dopo la preview. In Velocità hai 60 secondi per concatenare più pattern; in Zen gli errori non tolgono vite. Usa Annulla e Suggerimento con parsimonia: costano punti.',
    perfect: 'PERFETTO', great: 'OTTIMO', good: 'BUONO', hintUsed: 'Suggerimento usato',
    totalScore: 'Punteggio totale', levelsDone: 'Livelli completati', accuracy: 'Precisione',
    played: 'Partite', wins: 'Vittorie', unlocked: 'Sbloccati', achievements: 'Traguardi', daily: 'Sfida giornaliera',
    difficulty: 'Difficoltà', easy: 'Facile', normal: 'Normale', hard: 'Difficile',
    lang: 'IT / EN', sound: 'Audio', soundOn: 'Audio attivo', soundOff: 'Audio muto',
    reset: 'Azzera progressi', close: 'Chiudi', cancel: 'Annulla', ok: 'OK', confirm: 'Conferma',
    continue: 'Continua', newGame: 'Nuova partita', tapToStart: 'Tocca per iniziare',
    noLives: 'Hai esaurito le vite', hintLeft: 'Suggerimenti rimasti',
    play: 'Gioca', continueLevel: 'Continua · Liv. {level}', backToTitle: 'Torna al titolo',
    dailyChallenge: 'Sfida giornaliera', dailyLevel: 'Livello del giorno', dailyBest: 'Record giornaliero',
    dailyDone: 'Sfida di oggi completata', dailyNext: 'Prossima sfida tra {time}',
    speedOver: 'Tempo scaduto', patternsCleared: 'Pattern completati', patternClear: 'Pattern {n}!',
    newRecord: 'Nuovo record!', record: 'Record', xp: 'Esperienza', rank: 'Rango',
    xpGain: '+{n} XP', objectiveReach: 'Completa il livello {level}',
    objectivePreview: 'Guarda la sequenza, poi riproducila', objectivePlay: 'Tocca le celle nell’ordine giusto',
    objectiveDone: 'Livello completato', objectiveFailed: 'Vite esaurite', objectiveSpeed: 'Catena più pattern possibile',
    objectiveZen: 'Respira e ricostruisci il percorso', objectiveDaily: 'Sfida del giorno: {n} celle',
    shape: 'Forma', shape_diagonal: 'Diagonale', shape_spiral: 'Spirale', shape_zigzag: 'Zigzag',
    shape_cross: 'Croce', shape_snake: 'Serpente', shape_random: 'Casuale',
    statusReady: 'Pronto', statusPreview: 'Osserva', statusPlaying: 'Gioca', statusComplete: 'Completato',
    statusGameOver: 'Fine', statusSpeed: 'Velocità', statusZen: 'Zen',
    progress: 'Progresso', totalStars: 'Stelle', pageOf: 'Pagina {page} / {total}',
    jumpCurrent: 'Vai al livello', prevPage: 'Pagina precedente', nextPage: 'Pagina successiva',
    locked: 'Bloccato', completed: 'Completato',
    effects: 'Riduci effetti', highContrast: 'Alto contrasto', reduceFx: 'Effetti particellari',
    volume: 'Volume', fxOn: 'Effetti attivi', fxOff: 'Effetti ridotti', contrastOn: 'Contrasto alto', contrastOff: 'Contrasto normale',
    keyboardHelp: 'Tastiera: frecce per muoverti sulla griglia, Invio o Spazio per confermare, Ctrl+Z annulla, H suggerimento.',
    boardLabel: 'Griglia del puzzle: tocca o usa le frecce per selezionare le celle',
    resetConfirm: 'Azzerare tutti i progressi, stelle, XP e traguardi?', resetDone: 'Progressi azzerati',
    cellLabel: 'Cella {r}, {c}',
    announcePreview: 'Sequenza di {n} celle. Guarda il percorso.', announceGo: 'Ora riproduci la sequenza.',
    announceHit: 'Cella {n} di {total}.', announceMiss: 'Cella sbagliata. Vite rimaste: {lives}.',
    announceWin: 'Livello {level} completato con {stars} stelle.',
    announceLose: 'Fine partita. Riprova il livello {level}.',
    announceSpeed: 'Tempo scaduto: {patterns} pattern completati.',
    announceHint: 'La prossima cella è evidenziata.',
    rank_novice: 'Novizio', rank_apprentice: 'Apprendista', rank_adept: 'Adepto',
    rank_prism: 'Prisma', rank_master: 'Maestro',
    ach_perfect: 'Prisma perfetto', ach_perfect_desc: '3 stelle in un livello',
    ach_combo: 'Catena di luce', ach_combo_desc: 'Raggiungi combo ×10',
    ach_level20: 'Scalata', ach_level20_desc: 'Raggiungi il livello 20',
    ach_allmodes: 'Cinque sfaccettature', ach_allmodes_desc: 'Gioca tutte le modalità',
    ach_daily: 'Alba quotidiana', ach_daily_desc: 'Completa la sfida giornaliera',
    ach_speed: 'Velocista', ach_speed_desc: '10 pattern in una run Velocità',
    ach_summit: 'Vetta di cristallo', ach_summit_desc: 'Sblocca il livello 200'
  },
  en: {
    title: 'SCALE PUZZLE', tagline: 'Rebuild the pattern. Train memory. Climb the levels.',
    titleMeta: '200 levels · 5 modes · 7 achievements',
    kicker: 'Crystal prism · light puzzle', skip: 'Skip to content',
    dioramaAlt: 'Glass and brass diorama: a staircase of glowing tiles rising toward a beacon prism',
    versionBadge: 'Blender diorama · live glass', dragRotate: 'Drag to orbit',
    titleHint: 'Arrows on the grid · Enter confirm · Ctrl+Z undo · H hint',
    titleFoot: 'A light puzzle inside a glass prism', footerProjects: 'All projects',
    game: 'Game', levels: 'Levels', stats: 'Stats', mode: 'Mode', settings: 'Settings',
    objective: 'Objective', targetPattern: 'pattern', undo: 'Undo', hint: 'Hint',
    next: 'Next', moves: 'Moves', time: 'Time', sequence: 'Sequence', level: 'Level',
    lives: 'Lives', combo: 'Combo', score: 'Score', stars: 'Stars', best: 'Best',
    watch: 'Watch the path…', go: 'Now tap the cells!', correct: 'Correct!', wrong: 'Wrong',
    levelComplete: 'Level complete', gameOver: 'Game over', retry: 'Retry',
    menu: 'Menu', how: 'How to play',
    howText: 'A glowing path appears at the start: memorize it and reproduce it by tapping cells in the right order. Classic keeps the path visible; Memory and Daily hide it after the preview. Speed gives you 60 seconds to chain as many patterns as you can; Zen never takes lives for mistakes. Use Undo and Hint sparingly: they cost points.',
    perfect: 'PERFECT', great: 'GREAT', good: 'GOOD', hintUsed: 'Hint used',
    totalScore: 'Total score', levelsDone: 'Levels cleared', accuracy: 'Accuracy',
    played: 'Runs', wins: 'Wins', unlocked: 'Unlocked', achievements: 'Achievements', daily: 'Daily challenge',
    difficulty: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard',
    lang: 'IT / EN', sound: 'Sound', soundOn: 'Sound on', soundOff: 'Sound off',
    reset: 'Reset progress', close: 'Close', cancel: 'Cancel', ok: 'OK', confirm: 'Confirm',
    continue: 'Continue', newGame: 'New game', tapToStart: 'Tap to start',
    noLives: 'Out of lives', hintLeft: 'Hints left',
    play: 'Play', continueLevel: 'Continue · Lv. {level}', backToTitle: 'Back to title',
    dailyChallenge: 'Daily challenge', dailyLevel: 'Level of the day', dailyBest: 'Daily best',
    dailyDone: 'Today’s challenge complete', dailyNext: 'Next challenge in {time}',
    speedOver: 'Time is up', patternsCleared: 'Patterns cleared', patternClear: 'Pattern {n}!',
    newRecord: 'New record!', record: 'Best', xp: 'Experience', rank: 'Rank',
    xpGain: '+{n} XP', objectiveReach: 'Clear level {level}',
    objectivePreview: 'Watch the sequence, then reproduce it', objectivePlay: 'Tap the cells in the right order',
    objectiveDone: 'Level complete', objectiveFailed: 'Out of lives', objectiveSpeed: 'Chain as many patterns as you can',
    objectiveZen: 'Breathe and rebuild the path', objectiveDaily: 'Daily challenge: {n} cells',
    shape: 'Shape', shape_diagonal: 'Diagonal', shape_spiral: 'Spiral', shape_zigzag: 'Zigzag',
    shape_cross: 'Cross', shape_snake: 'Snake', shape_random: 'Random',
    statusReady: 'Ready', statusPreview: 'Watch', statusPlaying: 'Play', statusComplete: 'Complete',
    statusGameOver: 'Over', statusSpeed: 'Speed', statusZen: 'Zen',
    progress: 'Progress', totalStars: 'Stars', pageOf: 'Page {page} / {total}',
    jumpCurrent: 'Go to level', prevPage: 'Previous page', nextPage: 'Next page',
    locked: 'Locked', completed: 'Completed',
    effects: 'Reduce effects', highContrast: 'High contrast', reduceFx: 'Particle effects',
    volume: 'Volume', fxOn: 'Effects on', fxOff: 'Effects reduced', contrastOn: 'High contrast on', contrastOff: 'Normal contrast',
    keyboardHelp: 'Keyboard: arrows move the grid cursor, Enter or Space confirms, Ctrl+Z undoes, H gives a hint.',
    boardLabel: 'Puzzle grid: tap or use arrow keys to select cells',
    resetConfirm: 'Reset all progress, stars, XP and achievements?', resetDone: 'Progress reset',
    cellLabel: 'Cell {r}, {c}',
    announcePreview: 'Sequence of {n} cells. Watch the path.', announceGo: 'Now reproduce the sequence.',
    announceHit: 'Cell {n} of {total}.', announceMiss: 'Wrong cell. Lives left: {lives}.',
    announceWin: 'Level {level} cleared with {stars} stars.',
    announceLose: 'Game over. Retry level {level}.',
    announceSpeed: 'Time is up: {patterns} patterns cleared.',
    announceHint: 'The next cell is highlighted.',
    rank_novice: 'Novice', rank_apprentice: 'Apprentice', rank_adept: 'Adept',
    rank_prism: 'Prism', rank_master: 'Master',
    ach_perfect: 'Perfect prism', ach_perfect_desc: '3 stars on a level',
    ach_combo: 'Light chain', ach_combo_desc: 'Reach a ×10 combo',
    ach_level20: 'Climb', ach_level20_desc: 'Reach level 20',
    ach_allmodes: 'Five facets', ach_allmodes_desc: 'Play every mode',
    ach_daily: 'Daily dawn', ach_daily_desc: 'Complete the daily challenge',
    ach_speed: 'Speed runner', ach_speed_desc: '10 patterns in one Speed run',
    ach_summit: 'Crystal summit', ach_summit_desc: 'Unlock level 200'
  }
};
