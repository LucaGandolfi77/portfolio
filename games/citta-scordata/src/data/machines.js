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
};

for (const [id, m] of Object.entries(MACHINES)) { m.id = id; for (const [k, p] of Object.entries(m.parts)) p.id = k; }
