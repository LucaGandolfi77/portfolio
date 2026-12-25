/* Enemy types and island spawn tables. */

export const ENEMIES = {
  crab: { hp: 18, speed: 1.7, damage: 8, radius: 0.45, xp: 1, mass: 1, color: 0xff7a45 },
  gull: { hp: 9, speed: 3.2, damage: 6, radius: 0.38, xp: 1, mass: 0.6, color: 0xffffff, swoop: true, lunge: 4, fly: 0.9 },
  jelly: { hp: 32, speed: 1.15, damage: 10, radius: 0.55, xp: 2, mass: 1.2, color: 0xff9fd2, splits: 'jellet' },
  jellet: { hp: 7, speed: 2.1, damage: 4, radius: 0.3, xp: 1, mass: 0.5, color: 0xff9fd2 },
  brute: { hp: 320, speed: 1.35, damage: 18, radius: 1.05, xp: 25, mass: 6, color: 0x9b6bff, elite: true },
  /* Fogbone Isle */
  deckhand: { hp: 20, speed: 1.9, damage: 9, radius: 0.42, xp: 1, mass: 1, color: 0xe8e2cc },
  wraith: { hp: 12, speed: 2.7, damage: 7, radius: 0.4, xp: 1, mass: 0.5, color: 0x9ff3e0, swoop: true, fly: 0.55 },
  bonebrute: { hp: 340, speed: 1.35, damage: 18, radius: 1.0, xp: 25, mass: 6, color: 0xcfc7a8, elite: true },
  /* Ember Reef */
  eel: { hp: 16, speed: 2.5, damage: 9, radius: 0.42, xp: 1, mass: 0.8, color: 0xff5a2a, lunge: 3.5 },
  imp: { hp: 18, speed: 1.8, damage: 7, radius: 0.4, xp: 2, mass: 0.8, color: 0xffa02a, fly: 0.5, ranged: { every: 3.4, speed: 5.5, range: 9, keep: 5 } },
  magmabrute: { hp: 360, speed: 1.3, damage: 20, radius: 1.05, xp: 25, mass: 6, color: 0xff7a1f, elite: true },
  /* Frostmast Wreck */
  walrus: { hp: 30, speed: 1.35, damage: 11, radius: 0.55, xp: 2, mass: 2, color: 0xa88a72 },
  sprite: { hp: 11, speed: 2.9, damage: 6, radius: 0.34, xp: 1, mass: 0.4, color: 0xbdeeff, swoop: true, fly: 0.8 },
  icebrute: { hp: 340, speed: 1.25, damage: 17, radius: 1.05, xp: 25, mass: 7, color: 0x8fd4ff, elite: true },
  /* Iron Admiralty Fortress */
  soldier: { hp: 22, speed: 1.8, damage: 9, radius: 0.42, xp: 2, mass: 1.4, color: 0x9aa6b8 },
  gunner: { hp: 22, speed: 1.4, damage: 7, radius: 0.5, xp: 2, mass: 2, color: 0x6b7688, ranged: { every: 4.2, speed: 6, range: 9, keep: 6 } },
  ironbrute: { hp: 360, speed: 1.2, damage: 18, radius: 1.05, xp: 25, mass: 8, color: 0xb08d57, elite: true },
  /* bosses: one per island; `moves` are performed in order */
  clawdius: { hp: 11000, speed: 1.7, damage: 24, radius: 2.0, xp: 100, mass: 60, color: 0xd9402a, elite: true, boss: true, moves: ['charge', 'slam', 'summon'], minion: 'crab' },
  hollowgrin: { hp: 12000, speed: 1.8, damage: 22, radius: 1.3, xp: 100, mass: 40, color: 0x3a5a4a, elite: true, boss: true, moves: ['fan', 'summon', 'ring'], minion: 'deckhand' },
  pyrekraken: { hp: 14000, speed: 1.25, damage: 24, radius: 2.0, xp: 100, mass: 60, color: 0xe0482a, elite: true, boss: true, moves: ['rain', 'ring', 'slam'], minion: 'eel' },
  rimebound: { hp: 15000, speed: 1.7, damage: 25, radius: 1.4, xp: 100, mass: 50, color: 0x6fb8e8, elite: true, boss: true, moves: ['spiral', 'charge', 'rain'], minion: 'sprite' },
  gearheart: { hp: 16000, speed: 1.6, damage: 24, radius: 1.8, xp: 100, mass: 80, color: 0xc99a3d, elite: true, boss: true, moves: ['fan', 'rain', 'charge', 'spiral', 'summon'], minion: 'soldier' },
};
export const ENEMY_TYPES = Object.keys(ENEMIES);

/* Every island uses the same rhythm; only the cast changes.
   a = the common one, b = the fast one, c = the tough or ranged one. Times are for a
   5-minute voyage and stretch with longer ones. */
function schedule(a, b, c, elite) {
  return {
    waves: [
      { from: 0, rate: 1.5, mix: { [a]: 1 } },
      { from: 30, rate: 2.8, mix: { [a]: 3, [b]: 1 } },
      { from: 75, rate: 4.2, mix: { [a]: 3, [b]: 2, [c]: 1 } },
      { from: 130, rate: 8, mix: { [a]: 2, [b]: 2, [c]: 2 } },
      { from: 190, rate: 13, mix: { [a]: 3, [b]: 3, [c]: 1.5 } },
      { from: 240, rate: 20, mix: { [a]: 3, [b]: 4, [c]: 1.5 } },
    ],
    events: [
      { at: 55, kind: 'ring', type: b, count: 22 },
      { at: 100, kind: 'elite', type: elite, count: 1 },
      { at: 150, kind: 'mini', type: elite, count: 1 },
      { at: 175, kind: 'ring', type: c, count: 16 },
      { at: 200, kind: 'elite', type: elite, count: 2 },
      { at: 235, kind: 'ring', type: a, count: 40 },
      { at: 275, kind: 'elite', type: elite, count: 3 },
    ],
  };
}

/* theme colours are linear-ish RGB for the ground shader; `pool` is water, mist or lava */
export const ISLANDS = {
  shoals: {
    id: 'shoals', icon: '🏝️', ready: true, boss: 'clawdius', threat: 1, tune: { hp: 1, damage: 1, rate: 1 }, ...schedule('crab', 'gull', 'jelly', 'brute'),
    theme: { sky: 0x4fc6d6, land: [[0.93, 0.83, 0.62], [0.97, 0.9, 0.72]], pool: [[0.33, 0.83, 0.82], [0.12, 0.55, 0.72]], edge: [1, 1, 1], speck: [1, 0.86, 0.82], light: 0xfff1d6, hemi: [0xcff6ff, 0xe8c78f] },
  },
  fogbone: {
    id: 'fogbone', icon: '💀', ready: true, boss: 'hollowgrin', threat: 2, tune: { hp: 1, damage: 1, rate: 1 }, ...schedule('deckhand', 'wraith', 'jelly', 'bonebrute'),
    theme: { sky: 0x39505a, land: [[0.34, 0.4, 0.38], [0.45, 0.51, 0.46]], pool: [[0.42, 0.55, 0.52], [0.2, 0.32, 0.34]], edge: [0.72, 0.85, 0.8], speck: [0.8, 0.8, 0.68], light: 0xcfe0ff, hemi: [0xb8d0d8, 0x3a4438] },
  },
  ember: {
    id: 'ember', icon: '🌋', ready: true, boss: 'pyrekraken', threat: 3, tune: { hp: 0.92, damage: 0.8, rate: 0.9 }, ...schedule('eel', 'crab', 'imp', 'magmabrute'),
    theme: { sky: 0x2a1512, land: [[0.29, 0.2, 0.19], [0.4, 0.27, 0.22]], pool: [[1.0, 0.55, 0.1], [0.85, 0.2, 0.05]], edge: [1, 0.85, 0.3], speck: [0.95, 0.45, 0.15], light: 0xffd0a0, hemi: [0xffb080, 0x3a1a14] },
  },
  frostmast: {
    id: 'frostmast', icon: '🧊', ready: true, boss: 'rimebound', threat: 4, tune: { hp: 0.96, damage: 0.9, rate: 0.95 }, ...schedule('walrus', 'sprite', 'deckhand', 'icebrute'),
    theme: { sky: 0xa9d8ee, land: [[0.82, 0.9, 0.95], [0.94, 0.97, 1.0]], pool: [[0.42, 0.72, 0.86], [0.18, 0.42, 0.62]], edge: [1, 1, 1], speck: [0.7, 0.88, 1.0], light: 0xeaf4ff, hemi: [0xd8f0ff, 0x8aa8c0] },
  },
  fortress: {
    id: 'fortress', icon: '🏰', ready: true, boss: 'gearheart', threat: 5, tune: { hp: 0.95, damage: 0.88, rate: 0.92 }, ...schedule('soldier', 'gull', 'gunner', 'ironbrute'),
    theme: { sky: 0x2f3644, land: [[0.46, 0.46, 0.5], [0.56, 0.55, 0.57]], pool: [[0.16, 0.35, 0.45], [0.08, 0.2, 0.3]], edge: [0.8, 0.65, 0.35], speck: [0.75, 0.58, 0.28], light: 0xffe8c0, hemi: [0xc8d4f0, 0x4a4038] },
  },
};
