/* EN/IT text. A test checks both languages have exactly the same keys. */
export const STRINGS = {
  en: {
    title: 'Spike Sands', subtitle: 'Beach volley, two on two. Read the ball, hit the timing.',
    play: 'Play', training: 'Dig drill', settings: 'Settings', back: 'Back', lang: 'Italiano', langAria: 'Cambia lingua: italiano',
    notice: 'An original game. All athletes and beaches are invented.',
    loading: 'Raking the sand…', loadError: 'Could not load the game files.', rotate: 'Turn your phone sideways for a wider court.',
    'set.quality': 'Quality', 'set.auto': 'Auto', 'set.low': 'Low', 'set.medium': 'Medium', 'set.high': 'High',
    'set.volume': 'Volume', 'set.reduce': 'Reduce motion', 'set.on': 'On', 'set.off': 'Off',
    'hud.pause': 'Pause', 'hud.ball': 'Ball', 'hud.score': 'Score', 'hud.streak': 'Streak', 'hud.tap': 'Tap',
    'band.perfect': 'Perfect!', 'band.good': 'Good', 'band.weak': 'Weak', 'band.miss': 'Miss',
    'drill.intro': 'The coach sends 10 balls. Your athlete runs by alone: tap when the ring closes on the ball.',
    'drill.keys': 'Space or click: dig', 'drill.done': 'Drill complete', 'drill.again': 'Again', 'drill.best': 'Best', 'drill.newBest': 'New best!',
    'drill.result': '{score} points · longest streak {streak}',
    pause: 'Paused', resume: 'Resume', quit: 'Quit to title',
    'who.title': 'Choose your athlete', 'who.go': 'Start',
    'stat.power': 'Power', 'stat.touch': 'Touch', 'stat.jump': 'Jump', 'stat.speed': 'Speed',
  },
  it: {
    title: 'Spike Sands', subtitle: 'Beach volley, due contro due. Leggi la palla, prendi il tempo.',
    play: 'Gioca', training: 'Allenamento bagher', settings: 'Impostazioni', back: 'Indietro', lang: 'English', langAria: 'Change language: English',
    notice: 'Un gioco originale. Atleti e spiagge sono inventati.',
    loading: 'Rastrelliamo la sabbia…', loadError: 'Impossibile caricare i file del gioco.', rotate: 'Gira il telefono in orizzontale per un campo più ampio.',
    'set.quality': 'Qualità', 'set.auto': 'Auto', 'set.low': 'Bassa', 'set.medium': 'Media', 'set.high': 'Alta',
    'set.volume': 'Volume', 'set.reduce': 'Riduci movimento', 'set.on': 'Sì', 'set.off': 'No',
    'hud.pause': 'Pausa', 'hud.ball': 'Palla', 'hud.score': 'Punti', 'hud.streak': 'Serie', 'hud.tap': 'Tocca',
    'band.perfect': 'Perfetto!', 'band.good': 'Buono', 'band.weak': 'Debole', 'band.miss': 'Mancato',
    'drill.intro': "L'allenatore manda 10 palloni. L'atleta corre da solo: tocca quando il cerchio si chiude sulla palla.",
    'drill.keys': 'Spazio o clic: bagher', 'drill.done': 'Allenamento finito', 'drill.again': 'Ancora', 'drill.best': 'Record', 'drill.newBest': 'Nuovo record!',
    'drill.result': '{score} punti · serie migliore {streak}',
    pause: 'In pausa', resume: 'Riprendi', quit: 'Torna al titolo',
    'who.title': 'Scegli il tuo atleta', 'who.go': 'Inizia',
    'stat.power': 'Potenza', 'stat.touch': 'Tocco', 'stat.jump': 'Salto', 'stat.speed': 'Velocità',
  },
};
let lang = 'en';
export function setLang(l) { if (STRINGS[l]) lang = l; }
export function getLang() { return lang; }
export function detectLang(nav = (typeof navigator !== 'undefined' ? navigator : {})) { return String(nav.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en'; }
export const t = (key, vars) => { const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key; return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s; };
