/* "The Last Tide": the story mode. A single large map of six regions that open one
   after another, a linear main story, side quests, and the films. Texts live in text.js.
   Coordinates: x east, y south. */
export const WORLD = { w: 210, h: 160 };

/* rectangles [x0, y0, x1, y1]; `chapter` is the chapter that opens the region */
export const REGIONS = [
  { id: 'harbour', theme: 'shoals', rect: [-105, 0, -35, 80], chapter: 1 },
  { id: 'coast', theme: 'shoals', rect: [-35, 0, 35, 80], chapter: 2 },
  { id: 'marsh', theme: 'fogbone', rect: [35, 0, 105, 80], chapter: 3 },
  { id: 'ember', theme: 'ember', rect: [35, -80, 105, 0], chapter: 5 },
  { id: 'frost', theme: 'frostmast', rect: [-35, -80, 35, 0], chapter: 6 },
  { id: 'fortress', theme: 'fortress', rect: [-105, -80, -35, 0], chapter: 7 },
];
export const regionAt = (x, y) => REGIONS.find(r => x >= r.rect[0] && x < r.rect[2] && y >= r.rect[1] && y < r.rect[3]) || null;
export const isOpen = (region, chapter) => !!region && chapter >= region.chapter;

export const START = { x: -86, y: 56 };

/* people standing in the world. `from`/`to` are the chapters during which they are there */
export const NPCS = [
  { id: 'tobias', model: 'tobias', x: -80, y: 52, from: 1, to: 1 },
  { id: 'nonna', model: 'villager_a', x: -74, y: 64, from: 1 },
  { id: 'gino', model: 'villager_b', x: -58, y: 30, from: 1 },
  { id: 'kenji', crew: 'kenji', x: -62, y: 58, from: 1, to: 1 },
  { id: 'pip', crew: 'pip', x: -68, y: 36, from: 1, to: 1 },
  { id: 'keeper', model: 'villager_b', x: -18, y: 58, from: 2 },
  { id: 'bruno', crew: 'bruno', x: 4, y: 44, from: 2, to: 2 },
  { id: 'fisher', model: 'villager_a', x: 22, y: 18, from: 2 },
  { id: 'pipLost', crew: 'pip', x: 62, y: 58, from: 3, to: 3 },
  { id: 'brunoLost', crew: 'bruno', x: 88, y: 40, from: 3, to: 3 },
  { id: 'widow', model: 'villager_a', x: 48, y: 22, from: 3 },
  { id: 'kenjiLost', crew: 'kenji', x: 70, y: 18, from: 4, to: 4 },
  { id: 'ines', crew: 'ines', x: 80, y: -14, from: 5, to: 5 },
  { id: 'smith', model: 'villager_b', x: 52, y: -30, from: 5 },
  { id: 'otto', crew: 'otto', x: 22, y: -18, from: 6, to: 6 },
  { id: 'hunter', model: 'villager_a', x: -20, y: -58, from: 6 },
  { id: 'kenjiCamp', crew: 'kenji', x: -22, y: -30, from: 6, to: 6 },
  { id: 'sable', crew: 'sable', x: -48, y: -20, from: 7, to: 7 },
  { id: 'deserter', model: 'villager_b', x: -60, y: -44, from: 7 },
];

export const LANDMARKS = [
  { model: 'house', x: -84, y: 62 }, { model: 'house', x: -72, y: 70, turn: 0.5 }, { model: 'house', x: -92, y: 48, turn: 1.4 }, { model: 'house', x: -66, y: 68, turn: -0.4 },
  { model: 'dock', x: -97, y: 62, turn: 1.57 }, { model: 'lighthouse', x: -14, y: 66 }, { model: 'campfire', x: 8, y: 46 },
  { model: 'bridge', x: 84, y: 14 }, { model: 'campfire', x: 76, y: -12 }, { model: 'campfire', x: -20, y: -28 },
  { model: 'treasure', x: -88, y: -62 }, { model: 'lantern_post', x: -90, y: 54 },
];

/* groups of enemies that live in the world and come back when you leave */
export const CAMPS = [
  ...[[-80, 20], [-50, 14], [-48, 44]].map(([x, y]) => ({ x, y, types: ['crab', 'gull'], n: 4 })),
  ...[[-20, 30], [8, 14], [20, 56], [28, 36], [-4, 68]].map(([x, y]) => ({ x, y, types: ['crab', 'jelly', 'gull'], n: 5 })),
  ...[[50, 48], [68, 34], [90, 62], [58, 12], [94, 22]].map(([x, y]) => ({ x, y, types: ['deckhand', 'wraith'], n: 5 })),
  ...[[48, -14], [68, -44], [94, -30], [62, -66], [88, -62]].map(([x, y]) => ({ x, y, types: ['eel', 'imp', 'crab'], n: 5 })),
  ...[[10, -44], [-8, -60], [24, -66], [-14, -14], [14, -10]].map(([x, y]) => ({ x, y, types: ['walrus', 'sprite'], n: 5 })),
  ...[[-52, -36], [-72, -24], [-84, -44], [-66, -66]].map(([x, y]) => ({ x, y, types: ['soldier', 'gunner'], n: 5 })),
];

/* Main story. Each chapter: who sails with Marla, a film that opens it, then steps.
   Step types: talk (npc), go (x, y), kill (n of types, near x, y), gather (points),
   boss (type, x, y). `join` adds a companion when the step is done. */
export const CHAPTERS = [
  { n: 1, party: [], film: 'intro', steps: [
    { type: 'talk', npc: 'tobias' },
    { type: 'gather', item: 'sail', points: [[-94, 34], [-76, 12], [-52, 66]] },
    { type: 'talk', npc: 'kenji', join: 'kenji' },
    { type: 'talk', npc: 'pip', join: 'pip' },
    { type: 'kill', x: -50, y: 20, n: 8, types: ['crab', 'gull'] },
    { type: 'go', x: -38, y: 38 },
  ] },
  { n: 2, party: ['kenji', 'pip'], film: 'sail', steps: [
    { type: 'go', x: -14, y: 58 },
    { type: 'kill', x: 8, y: 20, n: 10, types: ['crab', 'jelly', 'gull'] },
    { type: 'talk', npc: 'bruno', join: 'bruno' },
    { type: 'boss', boss: 'clawdius', x: 20, y: 44 },
  ] },
  { n: 3, party: [], film: 'storm', start: { x: 42, y: 60 }, steps: [
    { type: 'gather', item: 'lantern', points: [[44, 68], [56, 40], [78, 66]] },
    { type: 'talk', npc: 'pipLost', join: 'pip' },
    { type: 'kill', x: 80, y: 46, n: 10, types: ['deckhand', 'wraith'] },
    { type: 'talk', npc: 'brunoLost', join: 'bruno' },
  ] },
  { n: 4, party: ['pip', 'bruno'], film: 'camp', steps: [
    { type: 'talk', npc: 'kenjiLost', join: 'kenji' },
    { type: 'go', x: 84, y: 20 },
    { type: 'boss', boss: 'hollowgrin', x: 88, y: 10 },
  ] },
  { n: 5, party: ['kenji', 'pip'], film: 'farewell', steps: [
    { type: 'go', x: 76, y: -12, film: 'quarrel', leave: 'kenji' },
    { type: 'talk', npc: 'ines', join: 'ines' },
    { type: 'kill', x: 66, y: -40, n: 12, types: ['eel', 'imp'] },
    { type: 'boss', boss: 'pyrekraken', x: 84, y: -58 },
  ] },
  { n: 6, party: ['pip', 'ines'], film: 'wounded', steps: [
    { type: 'talk', npc: 'otto', join: 'otto' },
    { type: 'gather', item: 'trail', points: [[16, -34], [-6, -50], [-24, -48]] },
    { type: 'talk', npc: 'kenjiCamp', join: 'kenji', film: 'reunion' },
    { type: 'boss', boss: 'rimebound', x: -12, y: -66 },
  ] },
  { n: 7, party: ['kenji', 'pip', 'ines'], film: 'gate', steps: [
    { type: 'talk', npc: 'sable', join: 'sable' },
    { type: 'kill', x: -68, y: -40, n: 14, types: ['soldier', 'gunner'] },
    { type: 'boss', boss: 'gearheart', x: -80, y: -60 },
    { type: 'go', x: -88, y: -62, film: 'treasure' },
  ] },
  { n: 8, party: ['kenji', 'pip', 'sable'], film: 'home', start: { x: -62, y: 36 }, steps: [
    { type: 'go', x: -90, y: 54, film: 'ending' },
  ] },
];

/* side quests, given by the people of each region */
export const SIDE = [
  { id: 'shells', npc: 'nonna', type: 'gather', points: [[-88, 24], [-66, 8], [-44, 62], [-58, 74]], gold: 120, xp: 120 },
  { id: 'nets', npc: 'gino', type: 'kill', types: ['crab', 'gull'], n: 10, gold: 150, xp: 150 },
  { id: 'oil', npc: 'keeper', type: 'gather', points: [[-28, 12], [14, 74], [30, 8]], gold: 180, xp: 200 },
  { id: 'jellies', npc: 'fisher', type: 'kill', types: ['jelly', 'jellet'], n: 12, gold: 200, xp: 220 },
  { id: 'names', npc: 'widow', type: 'gather', points: [[40, 74], [70, 50], [100, 70], [100, 8]], gold: 240, xp: 300 },
  { id: 'iron', npc: 'smith', type: 'gather', points: [[40, -70], [100, -50], [58, -54]], gold: 280, xp: 350 },
  { id: 'pelts', npc: 'hunter', type: 'kill', types: ['walrus'], n: 8, gold: 300, xp: 400 },
  { id: 'letters', npc: 'deserter', type: 'gather', points: [[-96, -12], [-44, -72], [-100, -74]], gold: 400, xp: 500 },
];

/* films: shots played over the live world. cam: [x, y, zoom] from -> to; cast: [who, x, y];
   `mood` tints the picture; each shot shows the caption `films.<id>.<i>` */
const shot = (from, to, cast = [], mood = '') => ({ from, to, cast, mood });
export const FILMS = {
  intro: [
    shot([0, 0, 5], [-40, 20, 4], [], 'dusk'),
    shot([-10, -40, 2.6], [-60, -50, 2], [], 'storm'),
    shot([-98, 66, 1.6], [-84, 58, 1.2], [['tobias', -82, 54], ['marla', -84, 56]], 'dusk'),
    shot([-82, 54, 0.7], [-82, 54, 0.8], [['tobias', -81, 54], ['marla', -83, 55]], 'dusk'),
    shot([-88, 58, 0.9], [-70, 44, 1.8], [['marla', -84, 56]], ''),
  ],
  sail: [shot([-36, 38, 1.4], [-14, 56, 1.8], [['marla', -30, 42], ['kenji', -32, 44], ['pip', -31, 40]]), shot([-14, 64, 1.4], [0, 40, 2.2], [])],
  storm: [shot([20, 44, 1.6], [44, 56, 1.4], [['marla', 22, 44], ['kenji', 24, 45], ['pip', 20, 46], ['bruno', 23, 42]], 'dusk'), shot([40, 50, 1], [56, 60, 2], [], 'storm'), shot([44, 58, 0.8], [44, 58, 0.9], [['marla', 44, 58]], 'fog')],
  camp: [shot([66, 56, 0.9], [74, 40, 1.2], [['marla', 70, 44], ['pip', 72, 45], ['bruno', 69, 46]], 'fog'), shot([70, 18, 1.4], [84, 16, 1.6], [], 'fog')],
  farewell: [shot([84, 16, 1.2], [86, 10, 0.8], [['bruno', 86, 10], ['marla', 80, 14], ['pip', 78, 16], ['kenji', 80, 17]], 'storm'), shot([86, 10, 0.7], [86, 10, 1.1], [['bruno', 86, 10]], 'storm'), shot([86, 12, 1], [86, 0, 2.4], [['marla', 84, 6]], 'sad')],
  quarrel: [shot([76, -12, 0.8], [76, -12, 0.7], [['marla', 75, -12], ['kenji', 78, -13], ['pip', 74, -10]], 'dusk'), shot([78, -13, 0.7], [90, -8, 1.4], [['kenji', 83, -11], ['marla', 75, -12]], 'dusk'), shot([75, -12, 0.9], [75, -12, 1.6], [['marla', 75, -12], ['pip', 74, -10]], 'sad')],
  wounded: [shot([34, -12, 1.2], [22, -18, 0.9], [['marla', 28, -16], ['pip', 29, -14], ['ines', 30, -17]], 'sad'), shot([0, -40, 2], [-20, -30, 1.6], [], 'fog')],
  reunion: [shot([-20, -28, 0.8], [-20, -28, 0.7], [['kenji', -22, -30], ['marla', -17, -27]], 'dusk'), shot([-20, -29, 0.6], [-20, -29, 0.9], [['kenji', -21, -29], ['marla', -19, -28], ['pip', -17, -30], ['ines', -23, -26]], 'dusk')],
  gate: [shot([-36, -24, 1.4], [-70, -50, 2.4], [['marla', -40, -22], ['kenji', -39, -20], ['pip', -41, -25], ['ines', -38, -23]], 'dusk')],
  treasure: [shot([-80, -56, 1.4], [-88, -62, 0.8], [['marla', -86, -60]], 'dusk'), shot([-88, -62, 0.8], [-88, -62, 0.6], [['marla', -87, -60], ['kenji', -85, -61], ['pip', -89, -59], ['sable', -90, -62]], 'glory'), shot([-88, -62, 0.7], [-88, -62, 0.7], [['sable', -89, -61], ['marla', -87, -60]], 'sad'), shot([-88, -62, 1], [-70, -40, 3], [['marla', -86, -60], ['kenji', -85, -61], ['pip', -89, -59]], 'glory')],
  home: [shot([-70, 20, 3], [-86, 52, 1.6], [], 'dusk')],
  ending: [shot([-90, 54, 0.9], [-90, 54, 0.7], [['marla', -88, 55], ['kenji', -92, 56], ['pip', -89, 57], ['sable', -91, 52]], 'dusk'), shot([-90, 54, 0.8], [-96, 62, 1.8], [['marla', -88, 55], ['kenji', -92, 56], ['pip', -89, 57]], 'dusk'), shot([-96, 62, 2], [0, 0, 5.5], [], 'glory')],
};
