// The island: six regions, each one a drawing material. x is east, z is south; the summit is north.
export const REGIONS = [
  { id: 'pastello', name: ['Prato dei Pastelli', 'Pastel Meadow'], c: [0, 115], size: 1.12, lvl: [1, 5], boss: 'forbicervo', music: 0,
    whisper: ['L\'erba, scriveva Lina, è il colore di una promessa mantenuta.', 'Grass, Lina wrote, is the colour of a promise kept.'],
    ground: ['#a9d977', '#86c46b', '#d8e08a'], cliff: '#c9a27a', fog: '#dff0f2', sky: ['#8fcdf0', '#fdf1d8'] },
  { id: 'carta', name: ['Bosco di Carta', 'Paper Wood'], c: [-178, 48], size: 1.0, lvl: [5, 9], boss: 'trapuntorso', music: 1,
    whisper: ['Il bosco conserva i disegni che non ha mai finito.', 'The forest keeps the drawings she never finished.'],
    ground: ['#8fbf9a', '#6ea58b', '#e3dcb4'], cliff: '#e9dcc0', fog: '#dcebdd', sky: ['#9ed4cf', '#fbf3dc'] },
  { id: 'acquerello', name: ['Laguna d\'Acquerello', 'Watercolour Lagoon'], c: [184, 62], size: 1.02, lvl: [8, 12], boss: 'lampadipo', music: 2,
    whisper: ['Il mare è solo il cielo che si è stancato di cadere.', 'The sea is just the sky that got tired of falling.'],
    ground: ['#f3e2b0', '#9fd3a6', '#ffe9c8'], cliff: '#c7b3a0', fog: '#d6f0f4', sky: ['#7fc9ea', '#ffeedd'] },
  { id: 'terracotta', name: ['Cave di Terracotta', 'Terracotta Quarries'], c: [160, -122], size: 1.0, lvl: [12, 16], boss: 'dondolo', music: 3,
    whisper: ['Le dune, diceva, sono il mondo che trattiene il fiato.', 'The dunes, she said, are the world holding its breath.'],
    ground: ['#eab277', '#dd9660', '#f4cf94'], cliff: '#c9643f', fog: '#f7e2c4', sky: ['#8cc4e0', '#ffe2b8'] },
  { id: 'carboncino', name: ['Monte Carboncino', 'Mount Charcoal'], c: [-158, -128], size: 1.0, lvl: [16, 21], boss: 'organodrago', music: 4,
    whisper: ['La rabbia della terra: paziente e calda. Non come la tua.', 'The earth\'s anger: patient and warm. Not like yours.'],
    ground: ['#6f6579', '#5a5166', '#8a7a86'], cliff: '#433c4e', fog: '#c9b7c4', sky: ['#8b86b8', '#ffc9a8'] },
  { id: 'bianco', name: ['Il Bianco', 'The White'], c: [0, -232], size: 0.95, lvl: [21, 26], boss: 'silenzio', music: 5,
    whisper: ['Attento qui. È dove abita l\'inverno.', 'Be careful here. This is where the winter lives.'],
    ground: ['#f7f9ff', '#e6ecf8', '#ffffff'], cliff: '#b9c6de', fog: '#eef3fb', sky: ['#c9dcf2', '#ffffff'] }
];
export const REGION = Object.fromEntries(REGIONS.map((r, i) => [r.id, { ...r, i }]));

// Places. `flat` = radius levelled for play.
export const PLACES = {
  casa: { x: 0, z: 118, flat: 31, model: null },
  matita: { x: 62, z: 78, flat: 5, model: 'matita', name: ['La Matita', 'The Pencil'] },
  arena_pastello: { x: -58, z: 62, flat: 17, arena: 'pastello', name: ['Radura delle Forbici', 'Scissor Glade'] },
  arena_carta: { x: -232, z: 18, flat: 18, arena: 'carta', name: ['Tana Imbottita', 'Quilted Den'] },
  arena_acquerello: { x: 238, z: 92, flat: 19, arena: 'acquerello', name: ['Cala della Barchetta', 'Paper Boat Cove'] },
  arena_terracotta: { x: 214, z: -158, flat: 18, arena: 'terracotta', name: ['Stanza dei Giochi', 'The Playroom'] },
  arena_carboncino: { x: -196, z: -172, flat: 20, arena: 'carboncino', name: ['Il Nido d\'Organo', 'The Organ Nest'] },
  arena_bianco: { x: 0, z: -268, flat: 22, arena: 'bianco', name: ['La Porta', 'The Door'] },
  barca: { x: 218, z: 128, flat: 8, model: 'barca', name: ['La Barchetta', 'The Paper Boat'], rot: 0.7 },
  calamaio: { x: 136, z: 34, flat: 8, model: 'calamaio', name: ['Il Calamaio', 'The Inkwell'] },
  anfora: { x: 122, z: -146, flat: 9, model: 'anfora', name: ['L\'Anfora', 'The Amphora'] },
  arco: { x: 168, z: -82, flat: 7, model: 'arco', name: ['L\'Arco', 'The Arch'], rot: 1.2 },
  pastelli: { x: -96, z: 128, flat: 6, model: 'pastelli', name: ['I Pastelli', 'The Crayons'] }
};

// Three specks Lina drew in the margin. `tier` = what the chest there is worth.
export const ISLETS = [{ x: 232, z: 212, tier: 2 }, { x: 34, z: 306, tier: 3 }, { x: -222, z: 226, tier: 4 }];

// Lina's Lights, one per region. The home one is the lamp itself.
export const LUMI = [
  { id: 'pastello', x: -30, z: 60 },
  { id: 'carta', x: -138, z: 62 },
  { id: 'acquerello', x: 146, z: 66 },
  { id: 'terracotta', x: 134, z: -98 },
  { id: 'carboncino', x: -122, z: -96 },
  { id: 'bianco', x: 0, z: -196 }
];

export const ROADS = [
  [[0, 90], [-14, 74], [-30, 60], [-58, 62]],
  [[-30, 60], [-62, 88], [-100, 84], [-138, 62], [-180, 44], [-232, 18]],
  [[0, 90], [34, 84], [62, 88], [104, 72], [146, 66], [190, 78], [238, 92]],
  [[146, 66], [150, 24], [138, -30], [134, -98], [168, -120], [214, -158]],
  [[-138, 62], [-146, 14], [-128, -40], [-122, -96], [-150, -136], [-196, -172]],
  [[0, 90], [4, 40], [-6, -20], [6, -80], [-4, -140], [0, -196], [0, -268]],
  [[-122, -96], [-60, -84], [6, -80], [70, -86], [134, -98]]
];
