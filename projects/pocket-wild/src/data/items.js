// Items, recipes, buildings and the technology tree. Text pairs are [italiano, english].

export const ITEMS = {
  legno: { name: ['Legno', 'Wood'], icon: '🪵', model: 'legno' },
  pietra: { name: ['Pietra', 'Stone'], icon: '🪨', model: 'pietra' },
  fibra: { name: ['Fibra', 'Fibre'], icon: '🌿', model: 'fibra' },
  bacca: { name: ['Bacche', 'Berries'], icon: '🍒', model: 'bacca', food: 12, heal: 8 },
  asse: { name: ['Assi', 'Planks'], icon: '🟫', model: 'asse' },
  argilla: { name: ['Argilla', 'Clay'], icon: '🧱', model: 'argillac' },
  rame: { name: ['Rame', 'Copper ore'], icon: '🟠', model: 'ramec' },
  carbone: { name: ['Carboncino', 'Charcoal'], icon: '⚫', model: 'carbonec' },
  lingotto: { name: ['Lingotti', 'Ingots'], icon: '🧈', model: 'lingotto' },
  grano: { name: ['Grano', 'Wheat'], icon: '🌾', model: 'spiga' },
  farina: { name: ['Farina', 'Flour'], icon: '🛍️', model: 'sacco' },
  pane: { name: ['Pane', 'Bread'], icon: '🍞', model: 'pane', food: 35, heal: 25 },
  zuppa: { name: ['Zuppa', 'Soup'], icon: '🍲', model: 'zuppa', food: 45, heal: 55 },
  stoffa: { name: ['Stoffa', 'Cloth'], icon: '🧵', model: 'stoffa' },
  cristallo: { name: ['Cristallo', 'Crystal'], icon: '💎', model: 'cristalloc' },
  foglio: { name: ['Foglio ruvido', 'Rough page'], icon: '📄', model: 'foglio', page: 1 },
  foglio2: { name: ['Foglio di cotone', 'Cotton page'], icon: '📜', model: 'foglio', page: 2 },
  foglio3: { name: ['Foglio dorato', 'Gilded page'], icon: '📔', model: 'foglio', page: 3 },
  barattolo: { name: ['Barattolo di colore', 'Paint jar'], icon: '🫙', model: 'barattolo' },
  colore: { name: ['Colore', 'Colour'], icon: '🎨', model: 'colore' }
};

// station: where it is made; job: aptitude needed; work: units (an aptitude-1 worker does about 10 a second)
export const RECIPES = {
  asse: { station: 'banco', job: 'craft', in: { legno: 2 }, out: { asse: 2 }, work: 40 },
  foglio: { station: 'banco', job: 'craft', in: { legno: 1, fibra: 2 }, out: { foglio: 2 }, work: 45 },
  barattolo: { station: 'banco', job: 'craft', in: { bacca: 3, pietra: 1 }, out: { barattolo: 2 }, work: 45 },
  zuppa: { station: 'cucina', job: 'kindle', in: { bacca: 4 }, out: { zuppa: 1 }, work: 60 },
  pane: { station: 'cucina', job: 'kindle', in: { farina: 1 }, out: { pane: 2 }, work: 60, tech: 'mulino' },
  farina: { station: 'mulino', job: 'craft', in: { grano: 3 }, out: { farina: 2 }, work: 60 },
  stoffa: { station: 'telaio', job: 'craft', in: { fibra: 4 }, out: { stoffa: 1 }, work: 70 },
  lingotto: { station: 'fornace', job: 'kindle', in: { rame: 2, legno: 1 }, out: { lingotto: 1 }, work: 90 },
  carbone: { station: 'fornace', job: 'kindle', in: { legno: 3 }, out: { carbone: 1 }, work: 60 },
  foglio2: { station: 'pressa', job: 'craft', in: { stoffa: 1, legno: 2 }, out: { foglio2: 2 }, work: 90 },
  foglio3: { station: 'pressa', job: 'craft', in: { foglio2: 1, cristallo: 1, carbone: 1 }, out: { foglio3: 1 }, work: 140, tech: 'foglio3' }
};

// Personal gear made once per level at the workbench by the player.
export const GEAR = {
  pennello: {
    name: ['Pennello', 'Brush'], icon: '🖌️', what: ['Danno del pennello', 'Brush power'],
    levels: [null, { in: { asse: 4, fibra: 6 } }, { in: { asse: 6, stoffa: 3, argilla: 8 }, tech: 'attrezzi2' }, { in: { lingotto: 8, stoffa: 5 }, tech: 'attrezzi3' }, { in: { lingotto: 12, cristallo: 8, carbone: 10 }, tech: 'attrezzi4' }]
  },
  ascia: {
    name: ['Ascia e piccone', 'Axe and pick'], icon: '🪓', what: ['Raccolta più rapida', 'Faster gathering'],
    levels: [null, { in: { legno: 8, pietra: 8 } }, { in: { asse: 8, argilla: 10 }, tech: 'attrezzi2' }, { in: { lingotto: 10, asse: 10 }, tech: 'attrezzi3' }]
  },
  cappotto: {
    name: ['Cappotto', 'Coat'], icon: '🧥', what: ['Difesa e calore nel Bianco', 'Defence and warmth in the White'],
    levels: [null, { in: { fibra: 14, bacca: 6 }, tech: 'cappotto' }, { in: { stoffa: 6 }, tech: 'attrezzi2' }, { in: { stoffa: 12, cristallo: 6 }, tech: 'attrezzi4' }]
  },
  ombrello: { name: ['Ombrello', 'Umbrella'], icon: '☂️', what: ['Planare: tieni premuto salto in aria', 'Glide: hold jump in the air'], levels: [null, { in: { asse: 5, fibra: 10 }, tech: 'ombrello' }] },
  sella: { name: ['Sella', 'Saddle'], icon: '🐎', what: ['Cavalcare le compagne grandi', 'Ride large companions'], levels: [null, { in: { asse: 6, fibra: 12 }, tech: 'sella' }] },
  sellaacqua: { name: ['Sella d\'acqua', 'Water saddle'], icon: '⛵', what: ['Navigare su una Carpabarca', 'Sail on a Paperkoi'], levels: [null, { in: { stoffa: 4, asse: 8 }, tech: 'sellaacqua' }] },
  imbraco: { name: ['Imbraco', 'Harness'], icon: '🪁', what: ['Volare con una compagna alata', 'Fly with a winged companion'], levels: [null, { in: { stoffa: 8, lingotto: 6 }, tech: 'imbraco' }] }
};

// size in metres (cells of 1 m); slots: how many creatures can work at once
const B = (o) => ({ w: 2, d: 2, hp: 120, slots: 1, max: 9, cat: 'lavoro', cost: {}, ...o });
export const BUILDINGS = {
  banco: B({ name: ['Banco da lavoro', 'Workbench'], cost: { legno: 6, pietra: 2 }, d: 1, max: 3, what: ['Assi, fogli, barattoli e attrezzi', 'Planks, pages, jars and tools'] }),
  cassa: B({ name: ['Cassa', 'Chest'], cost: { legno: 6 }, w: 1, d: 1, max: 4, what: ['Le creature portano qui i materiali', 'Creatures bring materials here'] }),
  ceppaia: B({ name: ['Ceppaia', 'Logging yard'], cost: { legno: 8, fibra: 4 }, tech: 'ceppaia', job: 'chop', yields: { legno: 3 }, work: 60, slots: 2, max: 3, what: ['Legno senza fine', 'Endless wood'] }),
  cava: B({ name: ['Cava', 'Quarry'], cost: { legno: 6, pietra: 10 }, tech: 'cava', job: 'mine', yields: { pietra: 3 }, work: 60, slots: 2, max: 3, what: ['Pietra, e a volte rame', 'Stone, and sometimes copper'] }),
  orto: B({ name: ['Orto', 'Field'], cost: { legno: 6, fibra: 6 }, w: 4, d: 3, tech: 'orto', max: 5, slots: 2, solid: false, what: ['Semina, acqua, raccolto', 'Sow, water, harvest'] }),
  cisterna: B({ name: ['Vasca', 'Bathtub'], cost: { pietra: 10, argilla: 2 }, tech: 'cisterna', job: 'water', max: 2, what: ['Riserva d\'acqua: gli orti si bagnano due volte più in fretta', 'Water store: fields are watered twice as fast'] }),
  cuccia: B({ name: ['Cuccia', 'Bed'], cost: { legno: 5, fibra: 6 }, cat: 'casa', max: 14, what: ['Chi dorme bene lavora meglio', 'Well rested, well worked'] }),
  ciotola: B({ name: ['Ciotola', 'Food bowl'], cost: { pietra: 4, legno: 2 }, w: 1, d: 1, cat: 'casa', max: 3, what: ['Le creature mangiano dalle scorte', 'Creatures eat from the stores'] }),
  cucina: B({ name: ['Pentolone', 'Cooking pot'], cost: { pietra: 12, legno: 6 }, tech: 'cucina', max: 2, what: ['Zuppa e pane', 'Soup and bread'] }),
  carillon: B({ name: ['Carillon', 'Music box'], cost: { asse: 8, pietra: 4 }, w: 1, d: 1, tech: 'carillon', job: 'sing', cat: 'casa', max: 2, what: ['Umore più alto per tutti', 'Better mood for everyone'] }),
  telaio: B({ name: ['Telaio', 'Loom'], cost: { asse: 10, fibra: 8 }, d: 1, tech: 'telaio', max: 2, what: ['Fibra in stoffa', 'Fibre into cloth'] }),
  mulino: B({ name: ['Mulino', 'Mill'], cost: { asse: 12, pietra: 16 }, tech: 'mulino', max: 1, what: ['Grano in farina', 'Wheat into flour'] }),
  fornace: B({ name: ['Fornace', 'Kiln'], cost: { pietra: 20, argilla: 14 }, tech: 'fornace', max: 2, what: ['Lingotti e carboncino', 'Ingots and charcoal'] }),
  pressa: B({ name: ['Pressa', 'Paper press'], cost: { asse: 12, lingotto: 4 }, tech: 'pressa', max: 1, what: ['Fogli migliori', 'Better pages'] }),
  campana: B({ name: ['Campana', 'Watchtower'], cost: { asse: 10, pietra: 8 }, tech: 'difesa', job: 'guard', cat: 'difesa', hp: 260, max: 3, what: ['Posto di guardia: avvisa e difende', 'Guard post: warns and defends'] }),
  palizzata: B({ name: ['Palizzata', 'Pencil fence'], cost: { legno: 3 }, d: 1, edge: true, tech: 'difesa', cat: 'difesa', hp: 220, max: 80, what: ['Rallenta le Macchie', 'Slows the Blots'] }),
  cancello: B({ name: ['Cancello', 'Gate'], cost: { legno: 4 }, d: 1, edge: true, solid: false, tech: 'difesa', cat: 'difesa', hp: 200, max: 8, what: ['Passano solo gli amici', 'Only friends pass'] }),
  lanterna: B({ name: ['Lanterna', 'Lantern'], cost: { legno: 3, pietra: 2 }, w: 1, d: 1, cat: 'casa', max: 16, solid: false, what: ['Luce calda di notte', 'Warm light at night'] }),
  pavimento: B({ name: ['Pavimento', 'Floor'], cost: { asse: 1 }, cat: 'muri', tech: 'muri', solid: false, max: 90, floor: true, what: ['Base per una casa', 'Ground for a house'] }),
  muro: B({ name: ['Parete', 'Wall'], cost: { asse: 2 }, d: 1, edge: true, cat: 'muri', tech: 'muri', max: 90, what: ['Si aggancia ai bordi', 'Snaps to edges'] }),
  finestra: B({ name: ['Finestra', 'Window'], cost: { asse: 2 }, d: 1, edge: true, cat: 'muri', tech: 'muri', max: 60, what: ['Una parete che guarda fuori', 'A wall that looks out'] }),
  porticina: B({ name: ['Porta', 'Doorway'], cost: { asse: 2 }, d: 1, edge: true, solid: false, cat: 'muri', tech: 'muri', max: 30, what: ['Ci passano tutti', 'Everyone fits'] }),
  colmo: B({ name: ['Tetto', 'Roof'], cost: { asse: 2 }, cat: 'muri', tech: 'muri', solid: false, roof: true, max: 60, what: ['Chi dorme al coperto è più felice', 'Sleeping under a roof is happier'] })
};

export const CROPS = {
  bacca: { yields: { bacca: 9 }, grow: 60, model: 'cespo' },
  grano: { yields: { grano: 8 }, grow: 80, model: 'grano', tech: 'mulino' },
  fibra: { yields: { fibra: 9 }, grow: 70, model: 'cotone' }
};

export const LAMP = [
  null,
  { crew: 3, r: 16 },
  { crew: 5, r: 19, colour: 30, in: { asse: 8, pietra: 12 } },
  { crew: 7, r: 22, colour: 90, in: { asse: 16, argilla: 12, stoffa: 2 } },
  { crew: 10, r: 25, colour: 220, in: { lingotto: 8, stoffa: 8 } },
  { crew: 13, r: 25, colour: 420, in: { lingotto: 16, cristallo: 8 } }
];

const T = (tier, cost, name, req = [], icon = '✏️') => ({ tier, cost, name, req, icon });
export const TECH = {
  ceppaia: T(1, 1, ['Ceppaia', 'Logging yard'], [], '🪵'),
  cava: T(1, 1, ['Cava', 'Quarry'], [], '🪨'),
  orto: T(1, 1, ['Orto', 'Field'], [], '🌱'),
  cucina: T(1, 1, ['Pentolone', 'Cooking pot'], [], '🍲'),
  cappotto: T(1, 1, ['Cappotto imbottito', 'Padded coat'], [], '🧥'),
  sella: T(2, 2, ['Sella', 'Saddle'], ['ceppaia'], '🐎'),
  ombrello: T(2, 2, ['Ombrello di Lina', 'Lina\'s umbrella'], ['cappotto'], '☂️'),
  muri: T(2, 1, ['Casa: muri e tetti', 'House: walls and roofs'], ['ceppaia'], '🏠'),
  difesa: T(2, 1, ['Campana e palizzate', 'Bell and fences'], ['cava'], '🔔'),
  carillon: T(2, 1, ['Carillon', 'Music box'], ['cucina'], '🎶'),
  cisterna: T(2, 1, ['Vasca', 'Bathtub'], ['orto'], '🛁'),
  telaio: T(3, 2, ['Telaio', 'Loom'], ['cisterna'], '🧵'),
  mulino: T(3, 2, ['Mulino e pane', 'Mill and bread'], ['cisterna'], '🍞'),
  attrezzi2: T(3, 2, ['Attrezzi di terracotta', 'Terracotta tools'], ['sella'], '🖌️'),
  sellaacqua: T(3, 2, ['Sella d\'acqua', 'Water saddle'], ['sella'], '⛵'),
  fornace: T(3, 2, ['Fornace', 'Kiln'], ['difesa'], '🔥'),
  attrezzi3: T(4, 3, ['Attrezzi di rame', 'Copper tools'], ['attrezzi2', 'fornace'], '🔨'),
  pressa: T(4, 3, ['Pressa per fogli', 'Paper press'], ['telaio', 'fornace'], '📜'),
  imbraco: T(4, 3, ['Imbraco da volo', 'Flying harness'], ['telaio', 'fornace'], '🪁'),
  foglio3: T(5, 3, ['Foglio dorato', 'Gilded page'], ['pressa'], '📔'),
  attrezzi4: T(5, 4, ['Attrezzi di cristallo', 'Crystal tools'], ['attrezzi3'], '💎')
};

// Harvestable things in the world.
export const NODES = {
  albero1: { kind: 'tree', hp: 30, drop: { legno: 6 }, r: 0.35 }, albero2: { kind: 'tree', hp: 26, drop: { legno: 5 }, r: 0.3 }, albero3: { kind: 'tree', hp: 28, drop: { legno: 5, fibra: 1 }, r: 0.3 },
  pino: { kind: 'tree', hp: 34, drop: { legno: 7 }, r: 0.3 }, pino2: { kind: 'tree', hp: 28, drop: { legno: 5 }, r: 0.26 }, betulla: { kind: 'tree', hp: 30, drop: { legno: 4, fibra: 4 }, r: 0.26 },
  palma: { kind: 'tree', hp: 30, drop: { legno: 5, fibra: 2 }, r: 0.28 }, salice: { kind: 'tree', hp: 34, drop: { legno: 6, fibra: 3 }, r: 0.38 },
  cactus: { kind: 'tree', hp: 30, drop: { fibra: 5, bacca: 2 }, r: 0.5 }, tizzone: { kind: 'tree', hp: 32, drop: { carbone: 3, legno: 2 }, r: 0.34 }, abetebianco: { kind: 'tree', hp: 36, drop: { legno: 6 }, r: 0.3 },
  sasso1: { kind: 'rock', hp: 28, drop: { pietra: 5 }, r: 0.7 }, sasso2: { kind: 'rock', hp: 40, drop: { pietra: 8 }, r: 1 }, origami: { kind: 'rock', hp: 36, drop: { fibra: 5, pietra: 3 }, r: 0.95 },
  argilla: { kind: 'rock', hp: 32, drop: { argilla: 5 }, r: 0.9 }, rame: { kind: 'rock', hp: 48, drop: { rame: 5, pietra: 2 }, r: 0.95, tier: 1 }, carbone: { kind: 'rock', hp: 44, drop: { carbone: 5 }, r: 0.9, tier: 1 },
  cristallo: { kind: 'rock', hp: 56, drop: { cristallo: 3 }, r: 0.6, tier: 2 }, ghiaccio: { kind: 'rock', hp: 56, drop: { cristallo: 2, pietra: 3 }, r: 0.8, tier: 2 }, conchiglia: { kind: 'rock', hp: 26, drop: { argilla: 4, pietra: 2 }, r: 0.5 },
  cespuglio: { kind: 'bush', hp: 1, drop: { bacca: 4 }, r: 0 }, canne: { kind: 'bush', hp: 1, drop: { fibra: 4 }, r: 0 }, fungo: { kind: 'bush', hp: 1, drop: { bacca: 3, fibra: 1 }, r: 0 }, ciuffo: { kind: 'bush', hp: 1, drop: { fibra: 3 }, r: 0 }
};
