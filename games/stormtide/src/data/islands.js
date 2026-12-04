/* Enemy types and island spawn tables. */

export const ENEMIES = {
  crab: { hp: 18, speed: 1.7, damage: 8, radius: 0.45, xp: 1, mass: 1 },
  gull: { hp: 9, speed: 3.2, damage: 6, radius: 0.38, xp: 1, mass: 0.6, swoop: true, lunge: 4 },
  jelly: { hp: 32, speed: 1.15, damage: 10, radius: 0.55, xp: 2, mass: 1.2, splits: 'jellet' },
  jellet: { hp: 7, speed: 2.1, damage: 4, radius: 0.3, xp: 1, mass: 0.5 },
  brute: { hp: 320, speed: 1.35, damage: 18, radius: 1.05, xp: 25, mass: 6, elite: true },
};
export const ENEMY_TYPES = Object.keys(ENEMIES);

export const ISLANDS = {
  shoals: {
    id: 'shoals', icon: '🏝️', ready: true,
    /* waves: from (s), rate (spawns per second), mix weights */
    waves: [
      { from: 0, rate: 1.5, mix: { crab: 1 } },
      { from: 30, rate: 2.8, mix: { crab: 3, gull: 1 } },
      { from: 75, rate: 4.2, mix: { crab: 3, gull: 2, jelly: 1 } },
      { from: 130, rate: 8, mix: { crab: 2, gull: 2, jelly: 2 } },
      { from: 190, rate: 13, mix: { crab: 3, gull: 3, jelly: 2 } },
      { from: 240, rate: 20, mix: { crab: 3, gull: 4, jelly: 3 } },
    ],
    /* one-off events */
    events: [
      { at: 55, kind: 'ring', type: 'gull', count: 22 },
      { at: 100, kind: 'elite', type: 'brute', count: 1 },
      { at: 160, kind: 'ring', type: 'jelly', count: 18 },
      { at: 200, kind: 'elite', type: 'brute', count: 2 },
      { at: 235, kind: 'ring', type: 'crab', count: 40 },
      { at: 275, kind: 'elite', type: 'brute', count: 3 },
    ],
  },
  fogbone: { id: 'fogbone', icon: '💀', ready: false },
  ember: { id: 'ember', icon: '🌋', ready: false },
  frostmast: { id: 'frostmast', icon: '🧊', ready: false },
  fortress: { id: 'fortress', icon: '🏰', ready: false },
};
