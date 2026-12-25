/**
 * The Scordate. Every one is a piece of the Paris street that learnt to walk.
 * voice: 0 low, 1 middle, 2 high. gauge: how far a push moves the needle (capacity 1 = small).
 * Parts: hp, voice, kind (shell = plating over something), `off` = what the machine loses when it goes.
 * pos/r are the resting sockets; src/data/sockets.js (written by Blender) refines them for each clip.
 */
export const VOICES = ['grave', 'media', 'acuta'];

export const MACHINES = {
  lampionaia: {
    size: 1, radius: 0.55, height: 4.2, walk: 1.25, run: 3.6, turn: 3.2, cap: 2.1, mood: 'guard', xp: 30,
    eye: { y: 3.5, range: 15, half: 0.42, near: 3.2, cone: true },
    hull: [{ y: 0.55, r: 0.55 }, { y: 1.5, r: 0.26 }, { y: 2.4, r: 0.24 }],
    chord: [2, 0, 1],
    parts: {
      lente: { voice: 2, hp: 46, r: 0.38, pos: [0, 3.35, 0.55], off: ['sight', 'fiammata', 'relight'], push: -8, drop: { lente: 1, vetro: 2 } },
      bombola: { voice: 0, hp: 72, r: 0.34, pos: [0, 0.75, -0.55], off: ['refill', 'relight'], push: -22, leak: 1.6, drop: { bombola: 1, ottone: 2 } },
      sfiato: { voice: 1, hp: 52, r: 0.27, pos: [0, 1.95, 0], off: ['vent'], push: 16, drop: { valvola: 1, ottone: 1 } },
    },
    attacks: [
      { id: 'fiammata', clip: 'spit', part: 'lente', min: 0, max: 7.5, shape: 'cone', len: 8, half: 0.36, wind: 0.85, act: 0.55, rec: 0.9, dmg: 22, elem: 'fire', cd: 3.4, w: 2 },
      { id: 'inchino', clip: 'slam', min: 0, max: 3.9, shape: 'spot', at: 2.7, rad: 1.7, wind: 0.7, act: 0.12, rec: 0.95, dmg: 24, knock: 6, cd: 2.4, w: 2 },
    ],
    loot: { ottone: [2, 4], ferro: [1, 3], carbone: [0, 2] },
  },
  lavandaia: {
    size: 1, radius: 0.95, height: 1.9, walk: 1.5, run: 6.4, turn: 2.6, cap: 2.3, mood: 'shy', xp: 25,
    eye: { y: 1.4, range: 13, half: 1.15, near: 4 },
    hull: [{ y: 0.95, r: 0.72 }, { y: 0.95, z: 0.55, r: 0.6 }, { y: 0.95, z: -0.55, r: 0.6 }],
    chord: [0, 1, 0],
    parts: {
      tappo: { voice: 0, hp: 62, r: 0.36, pos: [0, 1.15, -1.12], off: ['refill', 'getto'], push: -26, leak: 1.2, drop: { valvola: 1, ottone: 1 } },
      rulloS: { voice: 1, hp: 62, r: 0.46, pos: [0.98, 0.5, 0.15], off: ['spazzata', 'fast'], push: -6, drop: { setole: 2, ferro: 1 } },
      rulloD: { voice: 1, hp: 62, r: 0.46, pos: [-0.98, 0.5, 0.15], off: ['spazzata', 'fast'], push: -6, drop: { setole: 2, ferro: 1 } },
      tromba: { voice: 2, hp: 44, r: 0.3, pos: [0, 1.75, 0.75], off: ['getto', 'vent', 'call'], push: 12, drop: { ottone: 2, canna: 1 } },
    },
    attacks: [
      { id: 'spazzata', clip: 'charge', part: 'rulloS', part2: 'rulloD', min: 3.5, max: 12, shape: 'charge', speed: 10.5, wind: 0.75, act: 1.15, rec: 1.1, dmg: 24, knock: 8, cd: 4.5, w: 2 },
      { id: 'getto', clip: 'spray', part: 'tromba', part2: 'tappo', any: true, min: 0, max: 9, shape: 'cone', len: 9.5, half: 0.24, wind: 0.6, act: 0.8, rec: 0.6, dmg: 12, knock: 5, elem: 'wet', cd: 3.6, w: 2 },
      { id: 'scrollata', clip: 'shake', min: 0, max: 2.4, shape: 'circle', rad: 2.5, wind: 0.5, act: 0.2, rec: 0.7, dmg: 14, knock: 5, cd: 3, w: 1 },
    ],
    loot: { ottone: [1, 3], ferro: [1, 3], gomma: [1, 2], setole: [0, 1] },
  },
  strillona: {
    size: 1, radius: 0.72, height: 3.7, walk: 1.1, run: 2.6, turn: 3.4, cap: 2.4, mood: 'alarm', xp: 35, still: true, keep: 8,
    eye: { y: 2.9, range: 17, half: 3.2, near: 5 },
    hull: [{ y: 0.9, r: 0.66 }, { y: 1.8, r: 0.66 }, { y: 2.7, r: 0.66 }],
    chord: [2, 2, 1],
    parts: {
      megafono: { voice: 2, hp: 48, r: 0.36, pos: [0, 3.0, 0.72], off: ['call', 'grido'], push: 10, drop: { canna: 1, ottone: 2 } },
      caldaia: { voice: 0, hp: 74, r: 0.36, pos: [0, 0.95, -0.72], off: ['refill', 'fast'], push: -24, leak: 1.6, drop: { bombola: 1, ferro: 2 } },
      torchio: { voice: 1, hp: 56, r: 0.32, pos: [0.72, 1.75, 0], off: ['volantini', 'vent'], push: 16, drop: { carta: 3, valvola: 1 } },
    },
    attacks: [
      { id: 'grido', clip: 'shout', part: 'megafono', min: 0, max: 5.5, shape: 'circle', rad: 5.2, tall: 3, wind: 0.95, act: 0.2, rec: 1.0, dmg: 18, knock: 9, cd: 4.6, w: 2 },
      { id: 'volantini', clip: 'throw', part: 'torchio', min: 4, max: 20, shape: 'shots', shot: 'paper', count: 5, speed: 17, spread: 0.13, wind: 0.65, act: 0.8, rec: 0.8, dmg: 8, cd: 2.6, w: 2 },
      { id: 'piroetta', clip: 'spin', min: 0, max: 2.6, shape: 'circle', rad: 2.2, wind: 0.5, act: 0.25, rec: 0.7, dmg: 16, knock: 6, cd: 2.6, w: 1 },
    ],
    loot: { carta: [2, 4], ferro: [1, 3], ottone: [1, 2] },
  },
  staffetta: {
    size: 1, radius: 0.55, height: 2.3, walk: 2.6, run: 8.6, turn: 2.3, cap: 1.9, mood: 'shy', xp: 30, ride: true,
    eye: { y: 1.9, range: 16, half: 1.0, near: 4 },
    hull: [{ y: 0.85, z: 0.3, r: 0.5 }, { y: 1.35, z: -0.2, r: 0.36 }, { y: 0.5, z: -0.85, r: 0.34 }],
    chord: [1, 2, 0],
    parts: {
      campanello: { voice: 2, hp: 34, r: 0.28, pos: [0, 2.05, 0.52], off: ['call', 'vent'], push: 12, drop: { ottone: 2 } },
      borsa: { voice: 1, hp: 44, r: 0.34, pos: [0, 1.32, -0.62], off: ['lettere'], push: -4, drop: { carta: 3, gomma: 1 } },
      pistone: { voice: 0, hp: 50, r: 0.32, pos: [0.36, 0.85, 0.3], off: ['fast', 'carica', 'refill'], push: -26, leak: 1.8, drop: { valvola: 1, ferro: 1 } },
    },
    attacks: [
      { id: 'carica', clip: 'charge', part: 'pistone', min: 4, max: 16, shape: 'charge', speed: 13, wind: 0.7, act: 1.1, rec: 0.8, dmg: 22, knock: 8, cd: 3.4, w: 3 },
      { id: 'lettere', clip: 'spit', part: 'borsa', min: 3, max: 15, shape: 'shots', shot: 'paper', count: 3, speed: 19, spread: 0.08, wind: 0.5, act: 0.45, rec: 0.6, dmg: 8, cd: 2.8, w: 2 },
      { id: 'impennata', clip: 'rear', min: 0, max: 2.8, shape: 'spot', at: 1.7, rad: 1.3, wind: 0.6, act: 0.12, rec: 0.7, dmg: 18, knock: 5, cd: 2.4, w: 1 },
    ],
    loot: { gomma: [1, 3], ferro: [1, 2], carta: [1, 3] },
  },
  spazzacamino: {
    size: 1, radius: 0.6, height: 1.7, walk: 2.2, run: 5.2, turn: 3, cap: 1.7, mood: 'guard', xp: 35, fly: 3.7, keep: 5.5,
    eye: { y: 0.6, range: 17, half: 1.2, near: 4 },
    hull: [{ y: 1.15, r: 0.62 }, { y: 0.55, r: 0.3 }],
    chord: [1, 0, 2],
    parts: {
      bruciatore: { voice: 2, hp: 44, r: 0.32, pos: [0, 0.95, 0], off: ['fly', 'vent'], push: 14, drop: { carbone: 2, valvola: 1 } },
      serbatoio: { voice: 0, hp: 50, r: 0.3, pos: [0, 0.5, -0.32], off: ['refill', 'fuliggine'], push: -24, leak: 1.6, drop: { bombola: 1 } },
      riccio: { voice: 1, hp: 48, r: 0.34, pos: [0, -0.05, 0.06], off: ['picchiata'], push: -5, drop: { setole: 2, ferro: 1 } },
    },
    attacks: [
      { id: 'picchiata', clip: 'dive', part: 'riccio', min: 2, max: 11, shape: 'dive', rad: 1.9, wind: 0.8, act: 0.3, rec: 1.2, dmg: 24, knock: 6, cd: 3.4, w: 3 },
      { id: 'fuliggine', clip: 'spit', part: 'serbatoio', min: 3, max: 13, shape: 'lob', shot: 'coal', count: 2, rad: 2.1, fly: 1.0, elem: 'steam', wind: 0.6, act: 0.2, rec: 0.7, dmg: 13, cd: 3.4, w: 2 },
      { id: 'mulinello', clip: 'spin', min: 0, max: 3, shape: 'circle', rad: 2.2, tall: 5, wind: 0.5, act: 0.3, rec: 0.6, dmg: 13, knock: 6, cd: 3, w: 1 },
    ],
    loot: { setole: [1, 2], seta: [1, 2], carbone: [1, 2] },
  },
  serra: {
    size: 3, radius: 1.75, height: 4.5, walk: 1.0, run: 3.2, turn: 0.7, cap: 5.2, mood: 'calm', xp: 90, keep: 3.4, rank: 'serra',
    eye: { y: 3, range: 12, half: 1.4, near: 5 },
    hull: [{ y: 2.4, r: 1.35 }, { y: 2.4, z: 0.9, r: 1.15 }, { y: 2.4, z: -0.9, r: 1.15 }, { y: 0.9, r: 0.7 }],
    chord: [0, 1, 2, 0], sealed: ['cuore'],
    parts: {
      vetroS: { voice: 2, hp: 95, r: 0.8, pos: [1.35, 2.55, 0], kind: 'shell', opens: 'cuore', off: [], push: 0, drop: { vetro: 4 } },
      vetroD: { voice: 2, hp: 95, r: 0.8, pos: [-1.35, 2.55, 0], kind: 'shell', opens: 'cuore', off: [], push: 0, drop: { vetro: 4 } },
      cuore: { voice: 0, hp: 170, r: 0.55, pos: [0, 2.2, 0], off: ['refill', 'pestone'], push: -120, leak: 7, drop: { bombola: 2, ottone: 3 } },
      lucernario: { voice: 1, hp: 110, r: 0.45, pos: [0, 4.35, -0.2], off: ['vent'], push: 40, drop: { valvola: 2, vetro: 2 } },
      annaffiatoio: { voice: 2, hp: 100, r: 0.45, pos: [0, 2.0, 2.15], off: ['vapore', 'schegge'], push: -14, drop: { canna: 1, ottone: 2 } },
    },
    attacks: [
      { id: 'pestone', clip: 'slam', part: 'cuore', any: true, part2: 'lucernario', min: 0, max: 4.8, shape: 'circle', rad: 4.4, wind: 1.05, act: 0.2, rec: 1.2, dmg: 32, knock: 10, cd: 4, w: 2 },
      { id: 'vapore', clip: 'spray', part: 'annaffiatoio', min: 0, max: 10, shape: 'cone', len: 11, half: 0.36, wind: 0.9, act: 1.1, rec: 0.9, dmg: 22, knock: 4, elem: 'wet', cd: 5, w: 2 },
      { id: 'schegge', clip: 'throw', part: 'annaffiatoio', min: 6, max: 22, shape: 'shots', shot: 'glass', count: 6, speed: 18, spread: 0.12, wind: 0.8, act: 0.9, rec: 0.9, dmg: 11, cd: 4.4, w: 2 },
    ],
    loot: { vetro: [3, 5], salvia: [3, 6], ferro: [3, 5], ottone: [2, 4] },
  },
  barberia: {
    size: 2, radius: 1.15, height: 2.9, walk: 1.0, run: 2.8, turn: 0.95, cap: 3.6, mood: 'guard', xp: 70, keep: 9, conductor: 17,
    eye: { y: 2.1, range: 15, half: 1.1, near: 4.5 },
    hull: [{ y: 1.45, r: 0.95 }, { y: 1.45, x: 0.55, r: 0.8 }, { y: 1.45, x: -0.55, r: 0.8 }, { y: 2.3, r: 0.6 }],
    chord: [0, 2, 1, 2],
    parts: {
      canne: { voice: 2, hp: 90, r: 0.55, pos: [0, 2.35, 0.55], off: ['note', 'vent'], push: 26, drop: { canna: 2, ottone: 2 } },
      rullo: { voice: 1, hp: 80, r: 0.42, pos: [0, 1.25, 0.95], off: ['conduct', 'fortissimo'], push: -10, drop: { carta: 3, legno: 2 } },
      mantice: { voice: 0, hp: 105, r: 0.55, pos: [0, 1.45, -1.0], off: ['refill', 'fast'], push: -62, leak: 3.2, drop: { gomma: 3, valvola: 1 } },
    },
    attacks: [
      { id: 'note', clip: 'throw', part: 'canne', min: 3, max: 22, shape: 'shots', shot: 'note', count: 4, speed: 12, spread: 0.18, wind: 0.7, act: 1.1, rec: 0.7, dmg: 12, cd: 3, w: 3 },
      { id: 'fortissimo', clip: 'shout', part: 'rullo', min: 0, max: 6.5, shape: 'circle', rad: 6.2, tall: 3, wind: 1.1, act: 0.2, rec: 1.1, dmg: 24, knock: 10, cd: 5.5, w: 2 },
      { id: 'spallata', clip: 'slam', min: 0, max: 3.2, shape: 'spot', at: 1.8, rad: 1.6, wind: 0.65, act: 0.12, rec: 0.9, dmg: 20, knock: 6, cd: 3, w: 1 },
    ],
    loot: { legno: [2, 4], ottone: [2, 4], carta: [1, 3], seta: [0, 2] },
  },
  imperiale: {
    size: 3, radius: 1.45, height: 4.5, walk: 2.2, run: 5.4, turn: 0.72, cap: 6.2, mood: 'guard', xp: 110, keep: 6, rank: 'imperiale',
    eye: { y: 2.4, range: 20, half: 0.62, near: 5, cone: true },
    hull: [{ y: 1.9, r: 1.25 }, { y: 1.9, z: 1.5, r: 1.2 }, { y: 1.9, z: -1.5, r: 1.2 }, { y: 3.2, z: 0.4, r: 1.0 }, { y: 3.2, z: -1.1, r: 1.0 }],
    chord: [0, 0, 1, 2], sealed: ['caldaia'],
    parts: {
      fanale: { voice: 2, hp: 110, r: 0.45, pos: [0, 2.0, 2.6], off: ['sight', 'abbaglio'], push: -12, drop: { lente: 2, vetro: 2 } },
      ruotaS: { voice: 1, hp: 135, r: 0.6, pos: [1.35, 0.7, -1.35], off: ['fast', 'investe'], push: -16, drop: { gomma: 3, legno: 2 } },
      ruotaD: { voice: 1, hp: 135, r: 0.6, pos: [-1.35, 0.7, -1.35], off: ['fast', 'investe'], push: -16, drop: { gomma: 3, legno: 2 } },
      portello: { voice: 1, hp: 120, r: 0.6, pos: [0, 1.7, -2.65], kind: 'shell', opens: 'caldaia', off: [], push: 0, drop: { ferro: 4 } },
      caldaia: { voice: 0, hp: 190, r: 0.55, pos: [0, 1.7, -2.3], off: ['refill'], push: -150, leak: 8, drop: { bombola: 2, carbone: 3 } },
      ciminiera: { voice: 2, hp: 100, r: 0.42, pos: [0, 4.4, 1.5], off: ['vent', 'bracia'], push: 46, drop: { valvola: 2, ottone: 2 } },
    },
    attacks: [
      { id: 'investe', clip: 'charge', part: 'ruotaS', part2: 'ruotaD', min: 6, max: 26, shape: 'charge', speed: 12.5, wind: 1.1, act: 1.7, rec: 1.4, dmg: 38, knock: 12, cd: 6, w: 3 },
      { id: 'bracia', clip: 'spit', part: 'ciminiera', min: 4, max: 20, shape: 'lob', shot: 'coal', count: 4, rad: 2.3, fly: 1.3, wind: 0.8, act: 0.3, rec: 0.9, dmg: 17, cd: 4.6, w: 2 },
      { id: 'sgasata', clip: 'slam', min: 0, max: 5, shape: 'circle', rad: 4.6, wind: 0.95, act: 0.25, rec: 1.0, dmg: 24, knock: 10, cd: 4.2, w: 2 },
      { id: 'abbaglio', clip: 'shout', part: 'fanale', min: 3, max: 14, shape: 'cone', len: 15, half: 0.3, wind: 0.9, act: 0.4, rec: 0.8, dmg: 14, elem: 'light', cd: 6, w: 1 },
    ],
    loot: { legno: [3, 5], gomma: [2, 4], ferro: [4, 7], carbone: [2, 4] },
  },
  // ── the three that nobody dismantles at the first try ──
  melma: {
    boss: true, size: 4, radius: 2.6, height: 7, walk: 1.6, run: 3.2, turn: 0.62, cap: 5.2, mood: 'guard', xp: 260, keep: 7, phases: 3,
    eye: { y: 4, range: 40, half: 3.2, near: 40 },
    hull: [{ y: 1.6, r: 2.0 }, { y: 1.6, z: 1.6, r: 1.6 }, { y: 1.6, z: -1.6, r: 1.6 }, { y: 4, r: 1.1 }, { y: 5.0, z: 0.9, r: 0.6 }],
    chord: [0, 1, 2], sealed: ['caldaia'],
    parts: {
      catena: { voice: 1, hp: 210, r: 0.7, pos: [0, 4.4, 3.0], off: ['secchiata'], push: -40, drop: { ferro: 5, legno: 3 } },
      argano: { voice: 2, hp: 170, r: 0.6, pos: [0, 6.6, 0.6], off: ['fango', 'vent'], push: 60, drop: { canna: 2, valvola: 2 } },
      pompaS: { voice: 0, hp: 150, r: 0.6, pos: [2.0, 1.7, -0.6], kind: 'shell', opens: 'caldaia', off: [], push: 0, drop: { gomma: 3, bombola: 1 } },
      pompaD: { voice: 0, hp: 150, r: 0.6, pos: [-2.0, 1.7, -0.6], kind: 'shell', opens: 'caldaia', off: [], push: 0, drop: { gomma: 3, bombola: 1 } },
      caldaia: { voice: 0, hp: 260, r: 0.7, pos: [0, 2.3, -2.3], off: ['refill'], push: -120, leak: 8, drop: { bombola: 3 } },
    },
    attacks: [
      { id: 'secchiata', clip: 'slam', part: 'catena', min: 0, max: 9, shape: 'spot', at: 5.4, rad: 2.7, wind: 1.0, act: 0.15, rec: 1.0, dmg: 30, knock: 9, cd: 2.6, w: 3 },
      { id: 'fango', clip: 'throw', part: 'argano', min: 5, max: 30, shape: 'lob', shot: 'mud', count: 5, rad: 2.3, fly: 1.35, wind: 0.8, act: 0.3, rec: 0.9, dmg: 16, elem: 'mud', cd: 3.8, w: 3 },
      { id: 'risucchio', clip: 'spray', min: 2, max: 13, shape: 'cone', len: 13, half: 0.42, wind: 1.0, act: 1.2, rec: 1.0, dmg: 20, elem: 'wet', knock: 7, cd: 6, w: 2, phase: 1 },
      { id: 'giravolta', clip: 'spin', min: 0, max: 6, shape: 'circle', rad: 5.6, wind: 1.0, act: 0.3, rec: 1.1, dmg: 28, knock: 12, cd: 5, w: 2 },
    ],
    loot: { ferro: [8, 12], ottone: [6, 9], gomma: [4, 6] },
  },
  bordone: {
    boss: true, size: 4, radius: 2.1, height: 6.6, walk: 1.5, run: 4.2, turn: 0.8, cap: 6, mood: 'guard', xp: 320, keep: 5, phases: 3,
    eye: { y: 4, range: 45, half: 3.2, near: 45 },
    hull: [{ y: 3.0, r: 1.9 }, { y: 4.3, r: 1.5 }, { y: 5.6, r: 0.9 }],
    chord: [0, 0, 0], sealed: ['battaglio'],
    parts: {
      battaglio: { voice: 0, hp: 300, r: 0.75, pos: [0, 1.5, 0], off: [], push: -90, leak: 5, drop: { ottone: 6 } },
      giogoS: { voice: 1, hp: 190, r: 0.55, pos: [1.35, 5.7, 0], off: ['rotola'], push: -40, drop: { legno: 4, valvola: 1 } },
      giogoD: { voice: 1, hp: 190, r: 0.55, pos: [-1.35, 5.7, 0], off: ['rotola'], push: -40, drop: { legno: 4, valvola: 1 } },
      corona: { voice: 2, hp: 160, r: 0.55, pos: [0, 6.5, 0], off: ['vent'], push: 60, drop: { canna: 2, lente: 1 } },
    },
    attacks: [
      { id: 'rintocco', clip: 'shout', min: 0, max: 14, shape: 'wave', rad: 15, speed: 13, wind: 1.1, act: 1.15, rec: 0.8, dmg: 26, knock: 9, cd: 4.6, w: 3 },
      { id: 'calata', clip: 'slam', min: 0, max: 7, shape: 'spot', at: 3.4, rad: 3.0, wind: 1.0, act: 0.15, rec: 1.2, dmg: 34, knock: 10, cd: 3.2, w: 3 },
      { id: 'rotola', clip: 'charge', part: 'giogoS', part2: 'giogoD', any: true, min: 7, max: 30, shape: 'charge', speed: 11.5, wind: 1.1, act: 1.6, rec: 1.3, dmg: 34, knock: 12, cd: 6, w: 2 },
      { id: 'carillonata', clip: 'throw', part: 'corona', min: 6, max: 30, shape: 'lob', shot: 'note', count: 6, rad: 2.2, fly: 1.5, wind: 0.9, act: 0.3, rec: 0.9, dmg: 17, cd: 5, w: 2, phase: 1 },
    ],
    loot: { ottone: [10, 14], legno: [5, 8], ferro: [5, 8] },
  },
  organo: {
    boss: true, size: 5, radius: 3.0, height: 9.5, walk: 0, run: 0, turn: 0.55, cap: 12, mood: 'guard', xp: 500, keep: 0, phases: 3, rooted: true,
    eye: { y: 5, range: 60, half: 3.2, near: 60 },
    hull: [{ y: 1.8, r: 2.6 }, { y: 4.6, r: 2.2 }, { y: 7.2, r: 1.8 }],
    chord: [0, 1, 2], sealed: ['cuore'],
    parts: {
      grave: { voice: 0, hp: 280, r: 0.95, pos: [2.9, 4.6, 0.8], kind: 'shell', opens: 'cuore', all: true, off: ['terremoto'], push: 0, drop: { canna: 3 } },
      media: { voice: 1, hp: 280, r: 0.95, pos: [0, 7.6, 1.2], kind: 'shell', opens: 'cuore', all: true, off: ['pioggia'], push: 0, drop: { canna: 3 } },
      acuta: { voice: 2, hp: 280, r: 0.95, pos: [-2.9, 4.6, 0.8], kind: 'shell', opens: 'cuore', all: true, off: ['raggiera'], push: 0, drop: { canna: 3 } },
      cuore: { voice: 1, hp: 380, r: 0.8, pos: [0, 3.2, 1.9], off: [], push: -10, leak: 0, drop: { ottone: 8 } },
    },
    attacks: [
      { id: 'terremoto', clip: 'slam', part: 'grave', min: 0, max: 60, shape: 'wave', rad: 26, speed: 13, wind: 1.2, act: 2.0, rec: 0.6, dmg: 22, knock: 8, cd: 5, w: 3 },
      { id: 'raggiera', clip: 'throw', part: 'acuta', min: 0, max: 60, shape: 'shots', shot: 'note', count: 9, speed: 14, spread: 0.3, wind: 0.8, act: 1.6, rec: 0.7, dmg: 11, cd: 4.6, w: 3 },
      { id: 'pioggia', clip: 'shout', part: 'media', min: 0, max: 60, shape: 'lob', shot: 'note', count: 8, rad: 2.3, fly: 1.7, wind: 0.9, act: 0.3, rec: 0.9, dmg: 15, cd: 5, w: 3 },
      { id: 'soffio', clip: 'spray', min: 0, max: 16, shape: 'cone', len: 17, half: 0.36, wind: 1.1, act: 1.2, rec: 0.9, dmg: 24, knock: 9, elem: 'wet', cd: 6, w: 2 },
    ],
    loot: { ottone: [12, 16] },
  },
};

for (const [id, m] of Object.entries(MACHINES)) { m.id = id; for (const [k, p] of Object.entries(m.parts)) p.id = k; }
