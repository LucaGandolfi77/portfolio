/* Pinball — 24 uniquely laid-out tables, 6 game modes, Blender 3D boards, abilities and EN/IT strings */
export const VERSION = 1;
export const PHYSICS = Object.freeze({
  SUBSTEPS:4, GRAVITY:0.21, FRICTION:0.9955, WALL_REST:0.55,
  MAX_SPEED:22, FLIPPER_SPEED:0.32, MULT_STEPS:[1,2,3,5,10]
});

export const GAME_MODES = [
  { id: 'classic',     icon: '🎯', en: 'Classic',         it: 'Classica',        descEn: '3 balls · standard arcade rules',               descIt: '3 palline · regole arcade classiche' },
  { id: 'timeattack',  icon: '⏱️', en: 'Time Attack',     it: 'Corsa al Tempo',  descEn: '2:00 clock · unlimited balls · +8s jackpots',   descIt: '2:00 minuti · palline infinite · +8s jackpot' },
  { id: 'multiball',   icon: '🔥', en: 'Multiball Chaos', it: 'Caos Multiball',  descEn: 'Start with 3 balls · up to 5 simultaneous!',    descIt: 'Parti con 3 palline · fino a 5 insieme!' },
  { id: 'suddendeath', icon: '💀', en: 'Sudden Death',    it: 'Morte Improvvisa',descEn: '1 ball · no save · starts at ×3 multiplier',    descIt: '1 pallina · no save · moltiplicatore ×3' },
  { id: 'lowgrav',     icon: '🌕', en: 'Lunar Zen',       it: 'Zen Lunare',      descEn: '0.55× moon gravity · floaty precision shots',   descIt: 'Gravità lunare 0.55× · tiri di precisione' },
  { id: 'bossrush',    icon: '👾', en: 'Boss Rush',       it: 'Boss Rush',       descEn: 'Armored 3D Boss Core on every table · level up',descIt: 'Boss 3D corazzato su ogni tavolo · sali di livello' }
];

export const TABLES = [
  /* ==================== ARCADE / FANTASY / ZEN / RETRO ==================== */
  {
    id: 'space', name: 'NEON SPACE CADET', category: 'Arcade', tag: 'Deep space training program', icon: '🚀',
    board: 'board_space',
    features: ['SKILL SHOT', 'WARP PORTALS', 'TURBO BOOST', 'DEFLECTOR SHIELD', '×10 MULT'],
    bumperStyle: 'neon', ballStyle: 'chrome', ability: { type: 'shield', name: 'DEFLECTOR SHIELD', duration: 600, chargeNeeded: 6 },
    palette: {
      bg: ['#0b1030', '#080618', '#050310'],
      neb: [['rgba(64,26,120,0.34)', 0.25, 0.22, 0.55], ['rgba(10,70,110,0.32)', 0.78, 0.55, 0.5], ['rgba(120,20,80,0.18)', 0.5, 0.9, 0.5]],
      grid: 'rgba(0,229,255,0.06)',
      wall: 'rgba(0,229,255,0.85)', soft: 'rgba(255,43,214,0.55)',
      flipper: '#ff2bd6', trail: '#00e5ff', accent: '#00e5ff'
    },
    // Classic triangle upper-center
    bumpers: [[0.30, 0.28, 0.058, '#ff2bd6'], [0.62, 0.26, 0.058, '#ff2bd6'], [0.46, 0.17, 0.058, '#57ff9a']],
    targets: { letters: 'NEON', y: 0.45, r: 0.032, layout: 'row', x0: 0.26, x1: 0.68 },
    star: { x: 0.17, y: 0.21, r: 0.035, color: '#00e5ff', points: 750, trigger: 0, jackpotName: '', jackpot: 0 },
    portals: { entry: [0.11, 0.68], exit: [0.74, 0.30], color: '#b78bff' },
    spinner: { x: 0.46, y: 0.61, len: 0.115, color: '#b78bff' },
    boosters: [{ x: 0.12, y: 0.44, r: 0.042, vx: 1.5, vy: -12, color: '#00e5ff' }],
    bankName: 'NEON JACKPOT', rageCount: 0, rageName: '', special: null
  },
  {
    id: 'dragon', name: 'DRAGON FORGE', category: 'Fantasy', tag: 'Forge the runes, wake the wyrm', icon: '🐉',
    board: 'board_gothic',
    features: ['RUNE RITUAL', 'FIRE CANNON', 'FIREBALL', 'DRAGON BREATH', 'DRAGON BONUS'],
    bumperStyle: 'magma', ballStyle: 'gold', ability: { type: 'frenzy', name: 'DRAGON BREATH', duration: 480, chargeNeeded: 6 },
    palette: {
      bg: ['#200a06', '#140705', '#080302'],
      neb: [['rgba(160,60,10,0.32)', 0.3, 0.25, 0.55], ['rgba(120,20,40,0.28)', 0.75, 0.55, 0.5], ['rgba(240,180,60,0.12)', 0.5, 0.9, 0.55]],
      grid: 'rgba(255,150,60,0.06)',
      wall: 'rgba(255,140,50,0.85)', soft: 'rgba(255,200,80,0.5)',
      flipper: '#ff8a3d', trail: '#ff5b3d', accent: '#ffb84d'
    },
    // Diagonal rising forge cluster on left + high-right star + V-shaped RUNE bank
    bumpers: [[0.22, 0.34, 0.056, '#b84dff'], [0.40, 0.25, 0.056, '#ff8a3d'], [0.59, 0.19, 0.056, '#57ff9a']],
    targets: { letters: 'RUNE', y: 0.48, r: 0.032, layout: 'v', x0: 0.22, x1: 0.66 },
    star: { x: 0.77, y: 0.22, r: 0.035, color: '#ffd166', points: 1000, trigger: 5, jackpotName: 'FIREBALL', jackpot: 25000 },
    portals: { entry: [0.13, 0.66], exit: [0.28, 0.19], color: '#ffb84d' },
    spinner: { x: 0.45, y: 0.62, len: 0.125, color: '#ffd166' },
    cannon: { x: 0.77, y: 0.58, r: 0.050 },
    bankName: 'DRAGON BONUS', rageCount: 6, rageName: 'POTION MADNESS', special: null
  },
  {
    id: 'sakura', name: 'SAKURA GARDEN', category: 'Zen', tag: 'Bloom the petals, wake the koi', icon: '🌸',
    board: 'board_nautilus',
    features: ['FULL BLOOM', 'KOI POND', 'ZEN SLOW-MO', 'FESTIVAL ×2', 'PETAL RAIN'],
    bumperStyle: 'sakura', ballStyle: 'chrome', ability: { type: 'slowmo', name: 'ZEN FLOW', duration: 480, chargeNeeded: 5 },
    palette: {
      bg: ['#1c0f1e', '#140a18', '#08040c'],
      neb: [['rgba(200,90,150,0.30)', 0.28, 0.2, 0.55], ['rgba(90,140,200,0.22)', 0.75, 0.6, 0.5], ['rgba(255,180,200,0.10)', 0.5, 0.9, 0.5]],
      grid: 'rgba(255,150,190,0.05)',
      wall: 'rgba(255,140,180,0.8)', soft: 'rgba(120,200,255,0.45)',
      flipper: '#ff8fc2', trail: '#ffb3d1', accent: '#ffd6e8'
    },
    // Inverted wide lotus triangle + arched PETAL bank + lower koi pond
    bumpers: [[0.25, 0.21, 0.056, '#ff8fc2'], [0.69, 0.21, 0.056, '#7fd4ff'], [0.47, 0.32, 0.058, '#b8ffb0']],
    targets: { letters: 'PETAL', y: 0.49, r: 0.030, layout: 'arc', x0: 0.19, x1: 0.75 },
    star: { x: 0.47, y: 0.16, r: 0.034, color: '#ffd6e8', points: 1000, trigger: 4, jackpotName: 'MOONLIT', jackpot: 20000 },
    portals: { entry: [0.12, 0.64], exit: [0.76, 0.36], color: '#ff9ec7' },
    spinner: { x: 0.34, y: 0.61, len: 0.115, color: '#b8ffb0' },
    bankName: 'FULL BLOOM', rageCount: 8, rageName: 'FESTIVAL',
    special: { type: 'koi', x: 0.50, y: 0.76, r: 0.052, bonus: 1500, jackpot: 15000, jackpotName: 'KOI SPLASH' }
  },
  {
    id: 'arcade', name: 'NEON ARCADE', category: 'Retro', tag: 'Eat pellets, bust ghosts', icon: '👾',
    board: 'board_cinema',
    features: ['PAC-MODE', 'GHOST BUST', 'TRACTOR BEAM', 'ELECTRO ×2', 'MEGA PELLET'],
    bumperStyle: 'neon', ballStyle: 'gold', ability: { type: 'magnet', name: 'TRACTOR BEAM', duration: 480, chargeNeeded: 5 },
    palette: {
      bg: ['#06060f', '#0a0a18', '#020208'],
      neb: [['rgba(20,80,220,0.28)', 0.3, 0.25, 0.55], ['rgba(220,20,80,0.22)', 0.75, 0.5, 0.5], ['rgba(240,220,60,0.08)', 0.5, 0.9, 0.5]],
      grid: 'rgba(80,160,255,0.05)',
      wall: 'rgba(80,160,255,0.8)', soft: 'rgba(255,60,120,0.5)',
      flipper: '#ff4d6d', trail: '#ffd166', accent: '#ffd166'
    },
    // Vertical arcade column of bumpers + high PAC bank + roaming Ghost mid-field
    bumpers: [[0.24, 0.24, 0.056, '#ff4d6d'], [0.70, 0.24, 0.056, '#4dc9ff'], [0.47, 0.37, 0.056, '#ffd166']],
    targets: { letters: 'PAC', y: 0.21, r: 0.034, layout: 'row', x0: 0.38, x1: 0.56 },
    star: { x: 0.47, y: 0.13, r: 0.032, color: '#ffd166', points: 800, trigger: 3, jackpotName: 'MEGA PELLET', jackpot: 18000 },
    portals: null,
    spinner: { x: 0.60, y: 0.63, len: 0.12, color: '#4dc9ff' },
    bankName: 'PAC-MODE', rageCount: 6, rageName: 'ELECTRO',
    special: { type: 'ghost', x: 0.48, y: 0.54, r: 0.048, range: 0.24, bonus: 8000, name: 'GHOST BUST' }
  },

  /* ==================== HISTORY TABLES (5) ==================== */
  {
    id: 'rome', name: 'IMPERIUM: ROME', category: 'History', tag: 'Conquer the Colosseum, claim the laurel', icon: '🏛️',
    board: 'board_rome',
    features: ['SPQR BANK', 'GLADIATOR SHIELD', 'UPPER FLIPPER', 'CHARIOT BOOST', 'TRIUMPH ×2'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'shield', name: 'GLADIATOR SHIELD', duration: 660, chargeNeeded: 6 },
    palette: {
      bg: ['#221308', '#150b04', '#090502'],
      neb: [['rgba(212,160,55,0.28)', 0.25, 0.25, 0.55], ['rgba(165,35,45,0.26)', 0.78, 0.5, 0.52], ['rgba(255,215,120,0.10)', 0.5, 0.9, 0.5]],
      grid: 'rgba(255,205,100,0.05)',
      wall: 'rgba(255,196,86,0.85)', soft: 'rgba(220,60,70,0.55)',
      flipper: '#e63946', trail: '#ffd166', accent: '#ffd166'
    },
    // Colosseum 4-bumper diamond + slanted SPQR + right upper flipper
    bumpers: [[0.23, 0.28, 0.052, '#ffd166'], [0.71, 0.28, 0.052, '#ffd166'], [0.47, 0.16, 0.054, '#e63946'], [0.47, 0.39, 0.052, '#ff9f1c']],
    targets: { letters: 'SPQR', y: 0.51, r: 0.032, layout: 'diagL', x0: 0.20, x1: 0.62 },
    star: { x: 0.16, y: 0.19, r: 0.034, color: '#ffd166', points: 1200, trigger: 4, jackpotName: 'CAESAR TRIUMPH', jackpot: 30000 },
    portals: { entry: [0.11, 0.68], exit: [0.76, 0.19], color: '#ffd166' },
    spinner: { x: 0.36, y: 0.63, len: 0.125, color: '#e63946' },
    upperFlippers: [{ side: 1, x: 0.79, y: 0.55, len: 0.10 }],
    boosters: [{ x: 0.12, y: 0.41, r: 0.042, vx: 2.0, vy: -12, color: '#ffd166' }],
    bankName: 'IMPERIUM JACKPOT', rageCount: 7, rageName: 'GLADIATOR FURY', special: null
  },
  {
    id: 'davinci', name: "DA VINCI'S WORKSHOP", category: 'History', tag: 'Spin the gears, fly the ornithopter', icon: '⚙️',
    board: 'board_nautilus',
    features: ['CODEX BANK', 'DUAL SPINNERS', 'VITRUVIAN GEAR', 'PENDULUM BOSS', 'CHRONO SLOW'],
    bumperStyle: 'gold', ballStyle: 'chrome', ability: { type: 'slowmo', name: 'CHRONO GEAR', duration: 500, chargeNeeded: 5 },
    palette: {
      bg: ['#18130c', '#100c08', '#060503'],
      neb: [['rgba(180,130,60,0.26)', 0.3, 0.22, 0.55], ['rgba(60,130,150,0.22)', 0.72, 0.55, 0.5], ['rgba(240,190,90,0.10)', 0.5, 0.88, 0.5]],
      grid: 'rgba(220,180,110,0.06)',
      wall: 'rgba(224,176,96,0.85)', soft: 'rgba(90,195,210,0.5)',
      flipper: '#f4a261', trail: '#72efdd', accent: '#f4d35e'
    },
    // Vitruvian horizontal trio + lower CODEX arc + dual spinners
    bumpers: [[0.23, 0.24, 0.054, '#f4d35e'], [0.47, 0.24, 0.056, '#f4a261'], [0.71, 0.24, 0.054, '#72efdd']],
    targets: { letters: 'CODEX', y: 0.44, r: 0.029, layout: 'arc', x0: 0.20, x1: 0.74 },
    star: { x: 0.47, y: 0.14, r: 0.034, color: '#72efdd', points: 1100, trigger: 4, jackpotName: 'ORNITHOPTER', jackpot: 26000 },
    portals: { entry: [0.12, 0.67], exit: [0.75, 0.35], color: '#72efdd' },
    spinner: { x: 0.30, y: 0.62, len: 0.11, color: '#f4d35e' },
    extraSpinner: { x: 0.64, y: 0.62, len: 0.11, color: '#72efdd' },
    bankName: 'CODEX COMPLETE', rageCount: 6, rageName: 'RENAISSANCE',
    special: { type: 'ghost', x: 0.47, y: 0.54, r: 0.045, range: 0.23, bonus: 9000, name: 'PENDULUM' }
  },
  {
    id: 'egypt', name: "PHARAOH'S CURSE", category: 'History', tag: 'Awaken the pyramid, survive the sandstorm', icon: '🏺',
    board: 'board_egypt',
    features: ['SCARAB BANK', 'SANDSTORM VORTEX', 'TOMB CANNON', 'ANUBIS GOLD', 'PYRAMID ×2'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'frenzy', name: 'PHARAOH CURSE', duration: 520, chargeNeeded: 6 },
    palette: {
      bg: ['#211505', '#150d03', '#080501'],
      neb: [['rgba(235,175,45,0.28)', 0.5, 0.28, 0.55], ['rgba(25,120,210,0.24)', 0.25, 0.62, 0.5], ['rgba(255,210,80,0.12)', 0.75, 0.85, 0.5]],
      grid: 'rgba(255,200,70,0.06)',
      wall: 'rgba(255,195,65,0.88)', soft: 'rgba(40,165,245,0.58)',
      flipper: '#ffd166', trail: '#ff9f1c', accent: '#ffd166'
    },
    // Pyramid apex bumpers + central vortex + left Tomb Cannon + high-mid SCARAB
    bumpers: [[0.47, 0.16, 0.056, '#ff9f1c'], [0.24, 0.30, 0.054, '#ffd166'], [0.70, 0.30, 0.054, '#38bdf8']],
    targets: { letters: 'SCARAB', y: 0.48, r: 0.027, layout: 'row', x0: 0.18, x1: 0.76 },
    star: { x: 0.77, y: 0.18, r: 0.034, color: '#ffd166', points: 1300, trigger: 4, jackpotName: 'SUN GOD RA', jackpot: 32000 },
    portals: { entry: [0.77, 0.66], exit: [0.17, 0.20], color: '#38bdf8' },
    spinner: { x: 0.47, y: 0.63, len: 0.125, color: '#ffd166' },
    wells: [{ x: 0.47, y: 0.34, r: 0.085, strength: 0.34, color: '#ffd166' }],
    cannon: { x: 0.15, y: 0.57, r: 0.048 },
    bankName: 'PHARAOH TREASURE', rageCount: 6, rageName: 'SANDSTORM', special: null
  },
  {
    id: 'vikings', name: 'VALHALLA FJORD', category: 'History', tag: 'Ride the Bifrost, summon Mjolnir', icon: '⚔️',
    board: 'board_vikings',
    features: ['ODIN BANK', 'MJOLNIR LIGHTNING', 'KRAKEN BOSS', 'BIFROST WARP', 'FROST BOOST'],
    bumperStyle: 'ice', ballStyle: 'plasma', ability: { type: 'lightning', name: 'MJOLNIR STRIKE', duration: 240, chargeNeeded: 5 },
    palette: {
      bg: ['#081520', '#050d15', '#02060a'],
      neb: [['rgba(60,185,245,0.28)', 0.28, 0.22, 0.55], ['rgba(255,140,45,0.22)', 0.74, 0.58, 0.5], ['rgba(120,230,255,0.12)', 0.5, 0.88, 0.5]],
      grid: 'rgba(110,220,255,0.06)',
      wall: 'rgba(95,215,255,0.85)', soft: 'rgba(255,155,60,0.55)',
      flipper: '#38bdf8', trail: '#7dd3fc', accent: '#7dd3fc'
    },
    // Asymmetric Norse shield wall on right + slanted ODIN on left + Kraken mid
    bumpers: [[0.54, 0.18, 0.054, '#e0f2fe'], [0.73, 0.26, 0.054, '#ff9f1c'], [0.58, 0.35, 0.052, '#38bdf8'], [0.24, 0.22, 0.054, '#38bdf8']],
    targets: { letters: 'ODIN', y: 0.44, r: 0.032, layout: 'diagR', x0: 0.22, x1: 0.66 },
    star: { x: 0.76, y: 0.15, r: 0.032, color: '#7dd3fc', points: 1200, trigger: 4, jackpotName: 'VALHALLA CALLS', jackpot: 30000 },
    portals: { entry: [0.12, 0.67], exit: [0.38, 0.15], color: '#7dd3fc' },
    spinner: { x: 0.35, y: 0.62, len: 0.12, color: '#ff9f1c' },
    boosters: [{ x: 0.76, y: 0.44, r: 0.042, vx: -1.8, vy: -12.5, color: '#7dd3fc' }],
    boss: { x: 0.48, y: 0.55, r: 0.048, hp: 5, range: 0.22, bonus: 18000, name: 'KRAKEN' },
    bankName: 'RAGNAROK JACKPOT', rageCount: 6, rageName: 'BERSERKER', special: null
  },
  {
    id: 'apollo', name: 'APOLLO 11: MOONSHOT', category: 'History', tag: '1969 Lunar orbit — eagle has landed', icon: '🌕',
    board: 'board_space',
    features: ['EAGLE BANK', 'LUNAR GRAVITY', 'CRATER WELL', 'SATURN V BOOST', 'TRANQUILITY'],
    bumperStyle: 'ice', ballStyle: 'chrome', ability: { type: 'lowgrav', name: 'MOON WALK', duration: 600, chargeNeeded: 5 },
    palette: {
      bg: ['#0a0f1c', '#060912', '#020308'],
      neb: [['rgba(180,200,235,0.22)', 0.3, 0.24, 0.55], ['rgba(255,190,65,0.20)', 0.72, 0.52, 0.5], ['rgba(70,150,255,0.14)', 0.5, 0.88, 0.5]],
      grid: 'rgba(190,215,255,0.06)',
      wall: 'rgba(210,225,255,0.85)', soft: 'rgba(255,195,70,0.58)',
      flipper: '#f8fafc', trail: '#38bdf8', accent: '#ffd166'
    },
    // Twin orbital bumpers flanking central lunar crater well + high EAGLE bank
    bumpers: [[0.22, 0.29, 0.056, '#93c5fd'], [0.72, 0.29, 0.056, '#ffd166'], [0.47, 0.14, 0.054, '#f8fafc']],
    targets: { letters: 'EAGLE', y: 0.49, r: 0.030, layout: 'v', x0: 0.22, x1: 0.72 },
    star: { x: 0.16, y: 0.19, r: 0.033, color: '#ffd166', points: 1200, trigger: 4, jackpotName: 'ONE GIANT LEAP', jackpot: 30000 },
    portals: { entry: [0.11, 0.69], exit: [0.75, 0.18], color: '#93c5fd' },
    spinner: { x: 0.47, y: 0.62, len: 0.125, color: '#ffd166' },
    wells: [{ x: 0.47, y: 0.32, r: 0.085, strength: 0.32, color: '#93c5fd' }],
    boosters: [
      { x: 0.12, y: 0.43, r: 0.040, vx: 1.6, vy: -13, color: '#ffd166' },
      { x: 0.78, y: 0.43, r: 0.040, vx: -1.6, vy: -13, color: '#38bdf8' }
    ],
    bankName: 'EAGLE HAS LANDED', rageCount: 6, rageName: 'ORBITAL ×2', special: null
  },

  /* ==================== BOOKS TABLES (5) ==================== */
  {
    id: 'wonderland', name: 'ALICE IN WONDERLAND', category: 'Books', tag: 'Down the rabbit hole, mad tea party', icon: '🎩',
    board: 'board_gothic',
    features: ['QUEEN BANK', 'EAT ME (GIANT BALL)', 'RABBIT HOLE', 'CHESHIRE CAT', 'TEA PARTY ×2'],
    bumperStyle: 'sakura', ballStyle: 'chrome', ability: { type: 'giant', name: 'EAT ME!', duration: 540, chargeNeeded: 5 },
    palette: {
      bg: ['#190b28', '#11061c', '#06020b'],
      neb: [['rgba(180,60,220,0.32)', 0.28, 0.22, 0.55], ['rgba(40,180,170,0.24)', 0.75, 0.55, 0.5], ['rgba(255,100,180,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(210,120,255,0.06)',
      wall: 'rgba(210,110,255,0.85)', soft: 'rgba(64,224,208,0.55)',
      flipper: '#ff66b3', trail: '#40e0d0', accent: '#ff99cc'
    },
    // Topsy-turvy staggered bumpers + slanted QUEEN + Rabbit Hole center-top
    bumpers: [[0.23, 0.36, 0.056, '#ff66b3'], [0.68, 0.24, 0.056, '#40e0d0'], [0.38, 0.17, 0.056, '#ffd166']],
    targets: { letters: 'QUEEN', y: 0.45, r: 0.030, layout: 'diagL', x0: 0.24, x1: 0.74 },
    star: { x: 0.17, y: 0.21, r: 0.034, color: '#40e0d0', points: 1000, trigger: 4, jackpotName: 'MAD TEA PARTY', jackpot: 24000 },
    portals: { entry: [0.76, 0.64], exit: [0.54, 0.15], color: '#40e0d0' },
    spinner: { x: 0.42, y: 0.63, len: 0.12, color: '#ff66b3' },
    bankName: 'OFF WITH THEIR HEADS!', rageCount: 6, rageName: 'WONDERLAND',
    special: { type: 'ghost', x: 0.48, y: 0.55, r: 0.046, range: 0.24, bonus: 8500, name: 'CHESHIRE CAT' }
  },
  {
    id: 'sherlock', name: '221B BAKER STREET', category: 'Books', tag: 'Elementary deductions, catch Moriarty', icon: '🔍',
    board: 'board_gothic',
    features: ['CLUE BANK', 'BULLET TIME', 'SECRET PASSAGE', 'MORIARTY BOSS', 'DEDUCTION ×2'],
    bumperStyle: 'gold', ballStyle: 'chrome', ability: { type: 'slowmo', name: 'BULLET TIME', duration: 540, chargeNeeded: 5 },
    palette: {
      bg: ['#0d1821', '#081018', '#03070b'],
      neb: [['rgba(45,110,145,0.28)', 0.25, 0.25, 0.55], ['rgba(175,130,55,0.24)', 0.78, 0.5, 0.5], ['rgba(90,170,190,0.10)', 0.5, 0.9, 0.5]],
      grid: 'rgba(130,190,220,0.05)',
      wall: 'rgba(130,200,230,0.8)', soft: 'rgba(230,180,90,0.55)',
      flipper: '#e09f3e', trail: '#8ecae6', accent: '#ffd166'
    },
    // Mid-low CLUE bank above Moriarty + upper-left cluster + right secret passage
    bumpers: [[0.24, 0.21, 0.056, '#e09f3e'], [0.47, 0.29, 0.056, '#8ecae6'], [0.70, 0.21, 0.056, '#ffd166']],
    targets: { letters: 'CLUE', y: 0.42, r: 0.032, layout: 'row', x0: 0.24, x1: 0.68 },
    star: { x: 0.47, y: 0.14, r: 0.033, color: '#ffd166', points: 1100, trigger: 4, jackpotName: 'ELEMENTARY!', jackpot: 25000 },
    portals: { entry: [0.12, 0.66], exit: [0.76, 0.34], color: '#8ecae6' },
    spinner: { x: 0.58, y: 0.62, len: 0.12, color: '#e09f3e' },
    boss: { x: 0.47, y: 0.53, r: 0.046, hp: 5, range: 0.24, bonus: 16000, name: 'MORIARTY' },
    bankName: 'CASE SOLVED!', rageCount: 6, rageName: 'MIND PALACE', special: null
  },
  {
    id: 'nautilus', name: '20,000 LEAGUES: NAUTILUS', category: 'Books', tag: 'Dive the abyss, fire the torpedo cannon', icon: '🐙',
    board: 'board_nautilus',
    features: ['NEMO BANK', 'WHIRLPOOL WELL', 'TORPEDO CANNON', 'GIANT SQUID BOSS', 'SONAR MAGNET'],
    bumperStyle: 'ice', ballStyle: 'plasma', ability: { type: 'magnet', name: 'SONAR MAGNET', duration: 540, chargeNeeded: 5 },
    palette: {
      bg: ['#041a20', '#021015', '#01070a'],
      neb: [['rgba(20,185,175,0.28)', 0.28, 0.24, 0.55], ['rgba(230,155,45,0.22)', 0.74, 0.52, 0.5], ['rgba(0,229,255,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(30,220,210,0.06)',
      wall: 'rgba(45,225,210,0.85)', soft: 'rgba(240,175,65,0.58)',
      flipper: '#f4a261', trail: '#2ec4b6', accent: '#2ec4b6'
    },
    // Left-flank Whirlpool Well + right-side bumper triad + arched NEMO + Torpedo Cannon
    bumpers: [[0.54, 0.19, 0.054, '#00e5ff'], [0.72, 0.27, 0.054, '#f4a261'], [0.56, 0.36, 0.054, '#2ec4b6']],
    targets: { letters: 'NEMO', y: 0.46, r: 0.032, layout: 'arc', x0: 0.22, x1: 0.70 },
    star: { x: 0.18, y: 0.19, r: 0.034, color: '#2ec4b6', points: 1200, trigger: 4, jackpotName: 'ABYSSAL DIVE', jackpot: 28000 },
    portals: { entry: [0.12, 0.67], exit: [0.74, 0.16], color: '#2ec4b6' },
    spinner: { x: 0.34, y: 0.62, len: 0.12, color: '#f4a261' },
    wells: [{ x: 0.26, y: 0.33, r: 0.082, strength: 0.34, color: '#2ec4b6' }],
    cannon: { x: 0.76, y: 0.58, r: 0.048 },
    boss: { x: 0.47, y: 0.55, r: 0.046, hp: 5, range: 0.20, bonus: 17000, name: 'GIANT SQUID' },
    bankName: 'CAPTAIN NEMO!', rageCount: 6, rageName: 'DEEP PRESSURE', special: null
  },
  {
    id: 'dracula', name: 'CASTLE DRACULA', category: 'Books', tag: 'Blood moon rises over Transylvania', icon: '🦇',
    board: 'board_gothic',
    features: ['FANG BANK', 'COFFIN CANNON', 'BLOOD MOON ×2', 'VAMPIRE LORD', 'GARLIC SHIELD'],
    bumperStyle: 'magma', ballStyle: 'chrome', ability: { type: 'frenzy', name: 'BLOOD MOON', duration: 520, chargeNeeded: 6 },
    palette: {
      bg: ['#1c040b', '#120207', '#060103'],
      neb: [['rgba(210,20,55,0.32)', 0.3, 0.25, 0.55], ['rgba(120,30,175,0.25)', 0.74, 0.55, 0.5], ['rgba(255,40,75,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(240,45,85,0.06)',
      wall: 'rgba(240,45,85,0.86)', soft: 'rgba(175,90,255,0.55)',
      flipper: '#e63946', trail: '#ff4d6d', accent: '#ff4d6d'
    },
    // Gothic cathedral V-formation bumpers + slanted FANG + left Coffin Cannon
    bumpers: [[0.24, 0.22, 0.056, '#e63946'], [0.47, 0.33, 0.058, '#ffd166'], [0.70, 0.22, 0.056, '#b78bff']],
    targets: { letters: 'FANG', y: 0.46, r: 0.032, layout: 'diagR', x0: 0.26, x1: 0.72 },
    star: { x: 0.47, y: 0.16, r: 0.034, color: '#ff4d6d', points: 1200, trigger: 4, jackpotName: 'MIDNIGHT BITE', jackpot: 28000 },
    portals: { entry: [0.77, 0.66], exit: [0.16, 0.28], color: '#b78bff' },
    spinner: { x: 0.56, y: 0.62, len: 0.12, color: '#e63946' },
    cannon: { x: 0.15, y: 0.57, r: 0.048 },
    boss: { x: 0.48, y: 0.55, r: 0.048, hp: 6, range: 0.22, bonus: 19000, name: 'DRACULA' },
    bankName: 'DAWN BREAKS!', rageCount: 6, rageName: 'CRIMSON STORM', special: null
  },
  {
    id: 'arrakis', name: 'SPICE PLANET: ARRAKIS', category: 'Books', tag: 'The spice must flow — summon the worm', icon: '🏜️',
    board: 'board_egypt',
    features: ['SPICE BANK', '5 THUMPER BUMPERS', 'SANDWORM BOSS', 'FOLDSPACE WELL', 'HOLTZMAN SHIELD'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'shield', name: 'HOLTZMAN SHIELD', duration: 640, chargeNeeded: 6 },
    palette: {
      bg: ['#261406', '#180c03', '#0a0501'],
      neb: [['rgba(245,150,40,0.30)', 0.28, 0.22, 0.55], ['rgba(30,140,255,0.24)', 0.75, 0.52, 0.5], ['rgba(255,195,80,0.12)', 0.5, 0.88, 0.5]],
      grid: 'rgba(255,175,70,0.06)',
      wall: 'rgba(255,165,60,0.86)', soft: 'rgba(56,189,248,0.58)',
      flipper: '#fb923c', trail: '#38bdf8', accent: '#fbbf24'
    },
    // 5-bumper wide desert ring + V-bank SPICE + Shai-Hulud boss
    bumpers: [
      [0.21, 0.25, 0.046, '#fbbf24'], [0.73, 0.25, 0.046, '#fbbf24'],
      [0.47, 0.14, 0.048, '#38bdf8'], [0.34, 0.36, 0.046, '#fb923c'], [0.60, 0.36, 0.046, '#fb923c']
    ],
    targets: { letters: 'SPICE', y: 0.49, r: 0.029, layout: 'v', x0: 0.20, x1: 0.74 },
    star: { x: 0.47, y: 0.26, r: 0.032, color: '#38bdf8', points: 1300, trigger: 4, jackpotName: 'KWISATZ HADERACH', jackpot: 35000 },
    portals: { entry: [0.11, 0.68], exit: [0.77, 0.17], color: '#38bdf8' },
    spinner: { x: 0.47, y: 0.64, len: 0.125, color: '#fbbf24' },
    boss: { x: 0.47, y: 0.56, r: 0.050, hp: 6, range: 0.24, bonus: 22000, name: 'SHAI-HULUD' },
    bankName: 'THE SPICE FLOWS!', rageCount: 7, rageName: 'DESERT POWER', special: null
  },

  /* ==================== MOVIES TABLES (4) ==================== */
  {
    id: 'cinema', name: 'BLOCKBUSTER REEL', category: 'Movies', tag: 'Lights, camera, multiball action!', icon: '🎬',
    board: 'board_cinema',
    features: ['ACTION BANK', 'DIRECTOR CUT', 'UPPER FLIPPER', 'STUNT BOOST', 'OSCAR JACKPOT'],
    bumperStyle: 'neon', ballStyle: 'gold', ability: { type: 'frenzy', name: "DIRECTOR'S CUT", duration: 500, chargeNeeded: 6 },
    palette: {
      bg: ['#1b0816', '#12050f', '#070206'],
      neb: [['rgba(230,50,90,0.30)', 0.26, 0.24, 0.55], ['rgba(255,190,40,0.22)', 0.76, 0.52, 0.5], ['rgba(0,210,255,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(255,210,80,0.05)',
      wall: 'rgba(255,200,70,0.85)', soft: 'rgba(255,60,120,0.55)',
      flipper: '#ff2e63', trail: '#ffd166', accent: '#ffd166'
    },
    // Sunburst upper-right bumpers + central Oscar Star + left upper flipper
    bumpers: [[0.27, 0.20, 0.056, '#ff2e63'], [0.66, 0.20, 0.056, '#08d9d6'], [0.47, 0.29, 0.058, '#ffd166']],
    targets: { letters: 'ACTION', y: 0.46, r: 0.027, layout: 'arc', x0: 0.20, x1: 0.74 },
    star: { x: 0.47, y: 0.15, r: 0.033, color: '#ffd166', points: 1200, trigger: 4, jackpotName: 'OSCAR WIN!', jackpot: 30000 },
    portals: { entry: [0.12, 0.68], exit: [0.76, 0.33], color: '#ff2e63' },
    spinner: { x: 0.56, y: 0.61, len: 0.125, color: '#08d9d6' },
    upperFlippers: [{ side: -1, x: 0.14, y: 0.54, len: 0.10 }],
    boosters: [{ x: 0.77, y: 0.43, r: 0.042, vx: -1.8, vy: -12, color: '#ffd166' }],
    bankName: 'BOX OFFICE HIT!', rageCount: 6, rageName: 'PREMIERE', special: null
  },
  {
    id: 'jurassic', name: 'JURASSIC EXPEDITION', category: 'Movies', tag: 'Hold onto your butts, T-Rex incoming', icon: '🦖',
    board: 'board_jungle',
    features: ['DINO BANK', 'T-REX STAMPEDE', 'AMBER ORB', 'RAPTOR BOSS', 'ELECTRIC FENCE'],
    bumperStyle: 'magma', ballStyle: 'gold', ability: { type: 'shield', name: 'ELECTRIC FENCE', duration: 600, chargeNeeded: 6 },
    palette: {
      bg: ['#0d1c0c', '#071206', '#030802'],
      neb: [['rgba(60,170,60,0.28)', 0.28, 0.22, 0.55], ['rgba(230,140,30,0.26)', 0.74, 0.54, 0.5], ['rgba(220,50,40,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(110,240,100,0.05)',
      wall: 'rgba(110,235,95,0.82)', soft: 'rgba(255,175,55,0.55)',
      flipper: '#ff9f1c', trail: '#57ff9a', accent: '#ffd166'
    },
    // Paddock diagonal bumpers + high DINO row + T-Rex boss
    bumpers: [[0.62, 0.19, 0.056, '#ff4d5e'], [0.74, 0.30, 0.056, '#ff9f1c'], [0.43, 0.28, 0.056, '#57ff9a']],
    targets: { letters: 'DINO', y: 0.44, r: 0.032, layout: 'diagL', x0: 0.22, x1: 0.68 },
    star: { x: 0.22, y: 0.21, r: 0.034, color: '#ff9f1c', points: 1100, trigger: 4, jackpotName: 'T-REX STAMPEDE', jackpot: 28000 },
    portals: { entry: [0.12, 0.69], exit: [0.40, 0.15], color: '#57ff9a' },
    spinner: { x: 0.38, y: 0.62, len: 0.12, color: '#ff9f1c' },
    boosters: [{ x: 0.12, y: 0.41, r: 0.042, vx: 1.8, vy: -12, color: '#57ff9a' }],
    boss: { x: 0.48, y: 0.55, r: 0.050, hp: 5, range: 0.24, bonus: 18000, name: 'T-REX' },
    bankName: 'LIFE FINDS A WAY', rageCount: 6, rageName: 'APEX PREDATOR', special: null
  },
  {
    id: 'matrix', name: 'CYBER GRID: 1999', category: 'Movies', tag: 'Dodge bullets, bend the digital code', icon: '🕶️',
    board: 'board_cyber',
    features: ['NEO BANK', 'RED PILL SLOW-MO', 'UPPER FLIPPER', 'SENTINEL BOSS', 'PHONE PORTAL'],
    bumperStyle: 'cyber', ballStyle: 'emerald', ability: { type: 'slowmo', name: 'BULLET DODGE', duration: 600, chargeNeeded: 5 },
    palette: {
      bg: ['#03150a', '#020c05', '#010502'],
      neb: [['rgba(20,210,95,0.28)', 0.3, 0.24, 0.55], ['rgba(0,229,255,0.18)', 0.74, 0.55, 0.5], ['rgba(40,255,120,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(30,255,110,0.08)',
      wall: 'rgba(35,255,115,0.85)', soft: 'rgba(0,229,255,0.55)',
      flipper: '#22c55e', trail: '#4ade80', accent: '#4ade80'
    },
    // Grid-aligned bumpers + high NEO targets + Sentinel mid + right upper flipper
    bumpers: [[0.26, 0.28, 0.056, '#22c55e'], [0.66, 0.28, 0.056, '#00e5ff'], [0.46, 0.16, 0.056, '#4ade80']],
    targets: { letters: 'NEO', y: 0.41, r: 0.034, layout: 'row', x0: 0.30, x1: 0.62 },
    star: { x: 0.17, y: 0.19, r: 0.034, color: '#4ade80', points: 1200, trigger: 4, jackpotName: 'THE ONE!', jackpot: 32000 },
    portals: { entry: [0.12, 0.67], exit: [0.76, 0.19], color: '#4ade80' },
    spinner: { x: 0.40, y: 0.63, len: 0.12, color: '#00e5ff' },
    upperFlippers: [{ side: 1, x: 0.79, y: 0.54, len: 0.10 }],
    boss: { x: 0.46, y: 0.53, r: 0.046, hp: 5, range: 0.23, bonus: 19000, name: 'SENTINEL' },
    bankName: 'FREE YOUR MIND', rageCount: 6, rageName: 'CODE OVERDRIVE', special: null
  },
  {
    id: 'pirates', name: 'CURSED CARIBBEAN', category: 'Movies', tag: 'Load the broadside, plunder the gold', icon: '🏴‍☠️',
    board: 'board_vikings',
    features: ['GOLD BANK', 'BROADSIDE CANNON', 'MAELSTROM WELL', 'STORM LIGHTNING', 'UPPER FLIPPER'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'lightning', name: 'TEMPEST STRIKE', duration: 240, chargeNeeded: 5 },
    palette: {
      bg: ['#091722', '#050d15', '#02060a'],
      neb: [['rgba(25,140,180,0.28)', 0.28, 0.25, 0.55], ['rgba(240,180,50,0.24)', 0.72, 0.54, 0.5], ['rgba(0,229,255,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(90,200,235,0.05)',
      wall: 'rgba(245,190,65,0.86)', soft: 'rgba(56,189,248,0.58)',
      flipper: '#f59e0b', trail: '#ffd166', accent: '#ffd166'
    },
    // Maelstrom well center-left + twin upper-right bumpers + Broadside Cannon + upper flipper
    bumpers: [[0.52, 0.17, 0.054, '#ff4d5e'], [0.71, 0.24, 0.054, '#38bdf8'], [0.24, 0.24, 0.054, '#ffd166']],
    targets: { letters: 'GOLD', y: 0.47, r: 0.032, layout: 'diagR', x0: 0.24, x1: 0.66 },
    star: { x: 0.76, y: 0.15, r: 0.032, color: '#ffd166', points: 1300, trigger: 4, jackpotName: 'BLACK PEARL', jackpot: 30000 },
    portals: { entry: [0.76, 0.66], exit: [0.16, 0.35], color: '#ffd166' },
    spinner: { x: 0.46, y: 0.62, len: 0.125, color: '#38bdf8' },
    wells: [{ x: 0.44, y: 0.33, r: 0.082, strength: 0.34, color: '#38bdf8' }],
    cannon: { x: 0.15, y: 0.57, r: 0.048 },
    upperFlippers: [{ side: 1, x: 0.79, y: 0.53, len: 0.10 }],
    bankName: 'DEAD MANS CHEST', rageCount: 6, rageName: 'BROADSIDE ×2', special: null
  },

  /* ==================== TV SERIES TABLES (4) ==================== */
  {
    id: 'stranger', name: 'STRANGE SIGNALS', category: 'TV Series', tag: '1983 Hawkins — survive the Upside Down', icon: '📺',
    board: 'board_cyber',
    features: ['SIGNAL BANK', 'UPSIDE DOWN (LOW-G)', 'RIFT WELL', 'DEMOGORGON BOSS', 'SYNTH RAGE'],
    bumperStyle: 'magma', ballStyle: 'chrome', ability: { type: 'lowgrav', name: 'UPSIDE DOWN', duration: 500, chargeNeeded: 5 },
    palette: {
      bg: ['#160512', '#0c030c', '#050106'],
      neb: [['rgba(220,25,65,0.34)', 0.25, 0.24, 0.55], ['rgba(20,90,190,0.28)', 0.78, 0.55, 0.5], ['rgba(255,40,90,0.14)', 0.5, 0.9, 0.5]],
      grid: 'rgba(255,45,85,0.06)',
      wall: 'rgba(255,50,90,0.85)', soft: 'rgba(60,150,255,0.55)',
      flipper: '#ff2a5f', trail: '#4cc9f0', accent: '#ff4d6d'
    },
    // Rift well on right + twin left bumpers + SIGNAL arc + Demogorgon
    bumpers: [[0.23, 0.23, 0.056, '#ff2a5f'], [0.42, 0.17, 0.056, '#ff9f1c'], [0.29, 0.36, 0.054, '#4cc9f0']],
    targets: { letters: 'SIGNAL', y: 0.47, r: 0.027, layout: 'arc', x0: 0.18, x1: 0.76 },
    star: { x: 0.77, y: 0.19, r: 0.034, color: '#ff4d6d', points: 1100, trigger: 4, jackpotName: 'CLOSE THE RIFT', jackpot: 27000 },
    portals: { entry: [0.12, 0.67], exit: [0.68, 0.15], color: '#ff2a5f' },
    spinner: { x: 0.46, y: 0.63, len: 0.125, color: '#4cc9f0' },
    wells: [{ x: 0.66, y: 0.33, r: 0.082, strength: 0.32, color: '#ff2a5f' }],
    boss: { x: 0.48, y: 0.55, r: 0.048, hp: 6, range: 0.24, bonus: 19000, name: 'DEMOGORGON' },
    bankName: 'HAWKINS SAVED!', rageCount: 6, rageName: 'SYNTHWAVE ×2', special: null
  },
  {
    id: 'heist', name: 'THE HEIST: VAULT 7', category: 'TV Series', tag: 'Crack the code, empty the vault', icon: '💰',
    board: 'board_cinema',
    features: ['VAULT BANK', 'EMP MAGNET', 'GETAWAY BOOST', 'LASER DRONE', 'GOLD FEVER'],
    bumperStyle: 'neon', ballStyle: 'gold', ability: { type: 'magnet', name: 'EMP MAGNET', duration: 540, chargeNeeded: 5 },
    palette: {
      bg: ['#150808', '#0d0505', '#060202'],
      neb: [['rgba(220,30,45,0.30)', 0.26, 0.22, 0.55], ['rgba(245,195,55,0.24)', 0.76, 0.55, 0.5], ['rgba(255,215,0,0.10)', 0.5, 0.9, 0.5]],
      grid: 'rgba(255,70,80,0.06)',
      wall: 'rgba(255,70,80,0.85)', soft: 'rgba(255,215,90,0.55)',
      flipper: '#ffd166', trail: '#ff4d5e', accent: '#ffd166'
    },
    // Vault combination horizontal upper cluster + V-bank VAULT + Laser Drone
    bumpers: [[0.25, 0.26, 0.056, '#ff4d5e'], [0.47, 0.17, 0.056, '#00e5ff'], [0.69, 0.26, 0.056, '#ffd166']],
    targets: { letters: 'VAULT', y: 0.45, r: 0.030, layout: 'v', x0: 0.22, x1: 0.72 },
    star: { x: 0.47, y: 0.30, r: 0.033, color: '#ffd166', points: 1200, trigger: 4, jackpotName: 'GOLD FEVER!', jackpot: 32000 },
    portals: { entry: [0.12, 0.68], exit: [0.76, 0.18], color: '#ffd166' },
    spinner: { x: 0.42, y: 0.63, len: 0.125, color: '#ff4d5e' },
    boosters: [{ x: 0.77, y: 0.42, r: 0.042, vx: -1.8, vy: -12, color: '#ff4d5e' }],
    bankName: 'VAULT CRACKED!', rageCount: 6, rageName: 'BELLA CIAO ×2',
    special: { type: 'ghost', x: 0.48, y: 0.54, r: 0.046, range: 0.24, bonus: 9000, name: 'LASER DRONE' }
  },
  {
    id: 'timelord', name: 'CHRONO BOX: 1963', category: 'TV Series', tag: 'Bigger on the inside — rewind time itself', icon: '⏳',
    board: 'board_space',
    features: ['TIME BANK', 'TIME REWIND', 'VORTEX WELL', 'DALEK BOSS', 'TWIN PORTALS'],
    bumperStyle: 'ice', ballStyle: 'plasma', ability: { type: 'rewind', name: 'TIME REWIND', duration: 660, chargeNeeded: 5 },
    palette: {
      bg: ['#06112b', '#040a1c', '#02040d'],
      neb: [['rgba(35,110,255,0.34)', 0.3, 0.25, 0.55], ['rgba(255,195,55,0.22)', 0.74, 0.55, 0.5], ['rgba(0,229,255,0.14)', 0.5, 0.9, 0.5]],
      grid: 'rgba(80,165,255,0.07)',
      wall: 'rgba(70,165,255,0.88)', soft: 'rgba(255,209,102,0.58)',
      flipper: '#3b82f6', trail: '#38bdf8', accent: '#60a5fa'
    },
    // Time-Vortex central well + wide corner bumpers + slanted TIME + Dalek Boss
    bumpers: [[0.22, 0.25, 0.056, '#3b82f6'], [0.72, 0.25, 0.056, '#ffd166'], [0.47, 0.14, 0.054, '#00e5ff']],
    targets: { letters: 'TIME', y: 0.45, r: 0.032, layout: 'diagL', x0: 0.24, x1: 0.68 },
    star: { x: 0.16, y: 0.17, r: 0.032, color: '#60a5fa', points: 1300, trigger: 4, jackpotName: 'REGENERATION!', jackpot: 32000 },
    portals: { entry: [0.12, 0.68], exit: [0.76, 0.17], color: '#38bdf8' },
    spinner: { x: 0.48, y: 0.63, len: 0.125, color: '#ffd166' },
    wells: [{ x: 0.47, y: 0.31, r: 0.085, strength: 0.35, color: '#60a5fa' }],
    boss: { x: 0.47, y: 0.55, r: 0.046, hp: 5, range: 0.22, bonus: 18000, name: 'DALEK DRONE' },
    bankName: 'ALLONS-Y!', rageCount: 6, rageName: 'TIME VORTEX ×2', special: null
  },
  {
    id: 'westworld', name: 'FRONTIER SYNTH', category: 'TV Series', tag: 'Find the center of the maze at high noon', icon: '🤠',
    board: 'board_rome',
    features: ['MAZE BANK', 'REVOLVER CANNON', 'DUAL SPINNERS', 'HIGH NOON ×2', 'SALOON BONUS'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'frenzy', name: 'HIGH NOON', duration: 500, chargeNeeded: 6 },
    palette: {
      bg: ['#221108', '#150a04', '#090402'],
      neb: [['rgba(235,120,45,0.30)', 0.28, 0.25, 0.55], ['rgba(255,210,110,0.20)', 0.72, 0.54, 0.5], ['rgba(120,220,255,0.12)', 0.5, 0.9, 0.5]],
      grid: 'rgba(245,165,80,0.06)',
      wall: 'rgba(245,158,66,0.86)', soft: 'rgba(120,225,255,0.52)',
      flipper: '#f97316', trail: '#ffd166', accent: '#fbbf24'
    },
    // Saloon triangle + high-center MAZE + Revolver Cannon + dual spinners
    bumpers: [[0.26, 0.26, 0.056, '#f97316'], [0.68, 0.26, 0.056, '#fbbf24'], [0.47, 0.36, 0.056, '#38bdf8']],
    targets: { letters: 'MAZE', y: 0.49, r: 0.032, layout: 'row', x0: 0.24, x1: 0.68 },
    star: { x: 0.47, y: 0.16, r: 0.034, color: '#fbbf24', points: 1200, trigger: 4, jackpotName: 'CENTER OF MAZE', jackpot: 30000 },
    portals: { entry: [0.12, 0.67], exit: [0.76, 0.18], color: '#f97316' },
    spinner: { x: 0.30, y: 0.62, len: 0.11, color: '#fbbf24' },
    extraSpinner: { x: 0.62, y: 0.62, len: 0.11, color: '#38bdf8' },
    cannon: { x: 0.76, y: 0.56, r: 0.048 },
    bankName: 'AWAKENED HOST', rageCount: 6, rageName: 'QUICK DRAW ×2', special: null
  },

  /* ==================== GIANT FOLLOW-CAM TABLES (2) ==================== */
  {
    id: 'colossus', name: 'THE COLOSSUS (GIANT)', category: 'Giant', tag: 'Massive 2.4× vertical odyssey — camera follows the ball', icon: '🌌',
    board: 'board_space',
    features: ['GIANT 2.4× TABLE', 'FOLLOW CAM', '6 POP BUMPERS', 'UPPER FLIPPERS', 'GRAVITY WELL'],
    bumperStyle: 'neon', ballStyle: 'plasma', ability: { type: 'shield', name: 'TITAN SHIELD', duration: 720, chargeNeeded: 6 },
    giant: { wScale: 1.45, hScale: 2.35 },
    palette: {
      bg: ['#081028', '#06081a', '#02030a'],
      neb: [['rgba(0,229,255,0.26)', 0.25, 0.18, 0.45], ['rgba(255,43,214,0.24)', 0.75, 0.48, 0.45], ['rgba(255,209,102,0.16)', 0.5, 0.82, 0.45]],
      grid: 'rgba(0,229,255,0.05)',
      wall: 'rgba(0,229,255,0.85)', soft: 'rgba(255,43,214,0.55)',
      flipper: '#00e5ff', trail: '#ffd166', accent: '#00e5ff'
    },
    bumpers: [
      [0.26, 0.18, 0.046, '#ff2bd6'], [0.66, 0.18, 0.046, '#00e5ff'], [0.46, 0.11, 0.048, '#ffd166'],
      [0.24, 0.41, 0.046, '#57ff9a'], [0.68, 0.41, 0.046, '#b78bff'], [0.46, 0.36, 0.046, '#ff4d5e']
    ],
    targets: { letters: 'TITAN', y: 0.57, r: 0.025, layout: 'arc', x0: 0.24, x1: 0.70 },
    star: { x: 0.46, y: 0.24, r: 0.028, color: '#ffd166', points: 1500, trigger: 4, jackpotName: 'COLOSSUS NOVA', jackpot: 50000 },
    portals: { entry: [0.11, 0.71], exit: [0.76, 0.15], color: '#00e5ff' },
    spinner: { x: 0.46, y: 0.67, len: 0.11, color: '#ffd166' },
    wells: [{ x: 0.46, y: 0.48, r: 0.072, strength: 0.36, color: '#b78bff' }],
    upperFlippers: [
      { side: -1, x: 0.16, y: 0.52, len: 0.092 },
      { side: 1,  x: 0.76, y: 0.52, len: 0.092 }
    ],
    boosters: [
      { x: 0.12, y: 0.64, r: 0.035, vx: 1.5, vy: -15, color: '#00e5ff' },
      { x: 0.79, y: 0.34, r: 0.035, vx: -1.5, vy: -14, color: '#ff2bd6' }
    ],
    boss: { x: 0.46, y: 0.29, r: 0.038, hp: 6, range: 0.22, bonus: 25000, name: 'SENTINEL' },
    bankName: 'TITAN AWAKENED!', rageCount: 7, rageName: 'HYPERDRIVE ×2', special: null
  },
  {
    id: 'olympus', name: 'MOUNT OLYMPUS (GIANT)', category: 'Giant', tag: '2.5× Mythic climb from Underworld to Zeus Summit', icon: '⚡',
    board: 'board_olympus',
    features: ['GIANT 2.5× CLIMB', '7 POP BUMPERS', 'ZEUS LIGHTNING', 'DUAL UPPER FLIPPERS', 'TITAN CANNON'],
    bumperStyle: 'gold', ballStyle: 'gold', ability: { type: 'lightning', name: 'ZEUS THUNDERBOLT', duration: 260, chargeNeeded: 5 },
    giant: { wScale: 1.50, hScale: 2.50 },
    palette: {
      bg: ['#0d122c', '#090b1d', '#03040b'],
      neb: [['rgba(255,205,70,0.28)', 0.5, 0.16, 0.48], ['rgba(56,189,248,0.24)', 0.25, 0.5, 0.46], ['rgba(235,65,95,0.20)', 0.75, 0.82, 0.46]],
      grid: 'rgba(255,215,95,0.06)',
      wall: 'rgba(255,205,75,0.88)', soft: 'rgba(56,189,248,0.60)',
      flipper: '#ffd166', trail: '#38bdf8', accent: '#ffd166'
    },
    bumpers: [
      [0.24, 0.16, 0.044, '#ffd166'], [0.69, 0.16, 0.044, '#ffd166'], [0.47, 0.09, 0.046, '#38bdf8'],
      [0.23, 0.36, 0.044, '#38bdf8'], [0.70, 0.36, 0.044, '#ff4d6d'], [0.47, 0.28, 0.046, '#ffd166'],
      [0.47, 0.45, 0.042, '#57ff9a']
    ],
    targets: { letters: 'OLYMPUS', y: 0.59, r: 0.021, layout: 'v', x0: 0.22, x1: 0.72 },
    star: { x: 0.47, y: 0.18, r: 0.028, color: '#ffd166', points: 1800, trigger: 4, jackpotName: 'WRATH OF ZEUS', jackpot: 60000 },
    portals: { entry: [0.11, 0.74], exit: [0.78, 0.13], color: '#ffd166' },
    spinner: { x: 0.32, y: 0.67, len: 0.095, color: '#ffd166' },
    extraSpinner: { x: 0.61, y: 0.67, len: 0.095, color: '#38bdf8' },
    wells: [
      { x: 0.24, y: 0.48, r: 0.066, strength: 0.34, color: '#38bdf8' },
      { x: 0.69, y: 0.48, r: 0.066, strength: 0.34, color: '#ffd166' }
    ],
    cannon: { x: 0.76, y: 0.63, r: 0.042 },
    upperFlippers: [
      { side: -1, x: 0.16, y: 0.53, len: 0.092 },
      { side: 1,  x: 0.76, y: 0.53, len: 0.092 }
    ],
    boosters: [
      { x: 0.12, y: 0.65, r: 0.035, vx: 1.6, vy: -16, color: '#ffd166' },
      { x: 0.79, y: 0.29, r: 0.035, vx: -1.6, vy: -15, color: '#38bdf8' }
    ],
    boss: { x: 0.47, y: 0.23, r: 0.040, hp: 7, range: 0.22, bonus: 35000, name: 'TITAN KRONOS' },
    bankName: 'GODS OF OLYMPUS!', rageCount: 7, rageName: 'THUNDERSTORM ×2', special: null
  }
];

export const STR = {
  it:{
    skip:'Vai al contenuto', title:'SPACE CADET PINBALL', tagline:'24 tavoli 3D Blender · 6 modalità · Boss, Cannoni & Colossi',
    score:'Punteggio', best:'Record', balls:'Palline', mult:'Moltiplicatore', table:'Tavolo',
    launch:'Lancia la missione', again:'Gioca ancora', pause:'Pausa', resume:'Riprendi',
    settings:'Impostazioni', sound:'Suono', vibration:'Vibrazione', motion:'Effetti ridotti',
    quality:'Qualità', low:'Bassa', high:'Alta', lang:'IT / EN', theme:'Tema', close:'Chiudi',
    achievements:'Obiettivi', stats:'Statistiche', games:'Partite', challenge:'Sfida',
    challengeDesc:'Una sola pallina, punteggio target, seed deterministica.', start:'Inizia',
    records:'Classifica locale', empty:'Nessun punteggio', reset:'Cancella dati',
    help:'Guida', helpText:'Tieni premuto SPAZIO, Freccia Giù (↓) o trascina il plunger a destra e rilascia per lanciare. Usa ←/A/Z e →/D///M (o tocca metà sinistra/destra) per i flipper (inclusi i flipper superiori!). Premi MAIUSC/W o ⚡ per dare una scossa (attento al TILT!). Carica l’abilità del tavolo, entra nei cannoni 3D, sfrutta i vortici gravitazionali e sconfiggi i Boss! P pausa · AUTO gioca al tuo posto.',
    launchLabel:'Lancio', launchKeys:'SPAZIO / ↓ o trascina il plunger',
    flipLabel:'Flipper', flipKeys:'←/A/Z · →/D// · MAIUSC: Scossa',
    newRecord:'Nuovo record galattico!', auto:'Auto', on:'Attivo', off:'Disattivo', win:'Sfida completata!', confirmReset:'Conferma cancellazione?',
    ability:'Abilità', nudge:'Scossa', resetGame:'Reset', unstickBall:'Sblocca pallina',
    mode:'Modalità', allTables:'Tutti i 24 tavoli', filterAll:'Tutti'
  },
  en:{
    skip:'Skip to content', title:'SPACE CADET PINBALL', tagline:'24 Blender 3D tables · 6 modes · Bosses, Cannons & Giants',
    score:'Score', best:'Best', balls:'Balls', mult:'Multiplier', table:'Table',
    launch:'Launch mission', again:'Play again', pause:'Pause', resume:'Resume',
    settings:'Settings', sound:'Sound', vibration:'Vibration', motion:'Reduced motion',
    quality:'Quality', low:'Low', high:'High', lang:'IT / EN', theme:'Theme', close:'Close',
    achievements:'Achievements', stats:'Statistics', games:'Games', challenge:'Challenge',
    challengeDesc:'One ball, a target score and a deterministic seed.', start:'Start',
    records:'Local leaderboard', empty:'No scores yet', reset:'Delete data',
    help:'Help', helpText:'Hold SPACE, Down Arrow (↓), or click/drag the right plunger and release to launch. Use ←/A/Z and →/D///M (or tap left/right halves) for flippers (including upper flippers!). Press SHIFT/W or tap ⚡ to nudge (watch for TILT!). Charge table abilities, fire 3D cannons, slingshot gravity wells, and defeat Bosses! P pauses · AUTO lets AI play.',
    launchLabel:'Launch', launchKeys:'SPACE / ↓ or click/drag plunger',
    flipLabel:'Flippers', flipKeys:'←/A/Z · →/D// · SHIFT: Nudge',
    newRecord:'New galactic record!', auto:'Auto', on:'On', off:'Off', win:'Challenge complete!', confirmReset:'Confirm delete?',
    ability:'Ability', nudge:'Nudge', resetGame:'Reset', unstickBall:'Unstick ball',
    mode:'Mode', allTables:'All 24 tables', filterAll:'All'
  }
};

export const OBJECTIVES = [
  {id:'games10', en:'Ten missions', it:'Dieci missioni', goal:10},
  {id:'score100k', en:'Century club', it:'Club del cento', goal:100000},
  {id:'tables4', en:'Table explorer (4+)', it:'Esploratore (4+)', goal:4},
  {id:'tablesAll', en:'Grand tour (all 24)', it:'Gran tour (tutti 24)', goal:24}
];
