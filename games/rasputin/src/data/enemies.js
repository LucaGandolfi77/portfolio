/** hp, speed m/s, r body radius, keep = distance it likes, and its attacks.
 *  attack: shape on the floor, tell = seconds of warning, rec = seconds of rest afterwards, cd = pause before the next */
export const ENEMIES = {
  guardia:   { hp: 62, speed: 3.3, r: 0.42, keep: 1.7, gold: 4, atk: [{ id: 'fendente', shape: 'cone', reach: 2.7, wide: 0.75, tell: 0.62, dmg: 13, rec: 0.75, cd: 0.9, near: 2.4, step: 1.0 }] },
  fuciliere: { hp: 46, speed: 2.8, r: 0.40, keep: 8.5, gold: 5, atk: [{ id: 'mira', shape: 'line', reach: 15, wide: 0.42, tell: 0.95, dmg: 15, rec: 0.7, cd: 1.7, near: 13, lock: 0.28 }] },
  valletto:  { hp: 50, speed: 3.0, r: 0.42, keep: 7, gold: 5, atk: [{ id: 'teiera', shape: 'circle', reach: 1.75, tell: 1.1, dmg: 14, rec: 0.6, cd: 2.1, near: 11, at: 'target', puddle: 2.6 }] },
  mastino:   { hp: 32, speed: 5.6, r: 0.45, keep: 3.2, gold: 3, atk: [{ id: 'balzo', shape: 'line', reach: 4.8, wide: 0.75, tell: 0.5, dmg: 10, rec: 0.7, cd: 1.2, near: 4.4, dash: 4.4 }] },
  corazziere:{ hp: 190, speed: 2.1, r: 0.68, keep: 2.2, gold: 12, shield: 0.2, atk: [{ id: 'schianto', shape: 'circle', reach: 3.1, tell: 0.95, dmg: 22, rec: 1.2, cd: 1.0, near: 2.8, at: 'self' }, { id: 'carica', shape: 'line', reach: 8.5, wide: 1.1, tell: 0.85, dmg: 20, rec: 1.5, cd: 2.2, near: 8.5, far: 3.6, dash: 7.8 }] },
  velata:    { hp: 58, speed: 3.1, r: 0.40, keep: 8, gold: 9, ward: 9, blink: 3.2, atk: [{ id: 'sfere', shape: 'none', tell: 0.7, dmg: 10, rec: 0.6, cd: 2.4, near: 12, orbs: 3, speed: 5.4, home: 1.1 }] },
  corvo:     { hp: 24, speed: 4.6, r: 0.38, keep: 6, gold: 3, fly: 2.0, atk: [{ id: 'picchiata', shape: 'line', reach: 6.2, wide: 0.6, tell: 0.6, dmg: 9, rec: 0.9, cd: 1.7, near: 6.4, dash: 6 }, { id: 'arco', shape: 'none', tell: 0.55, dmg: 8, rec: 0.4, cd: 1.9, near: 10, orbs: 1, speed: 7.5 }] },
  palombaro: { hp: 115, speed: 2.4, r: 0.55, keep: 5, gold: 9, dive: 1, atk: [{ id: 'arpione', shape: 'line', reach: 10, wide: 0.5, tell: 0.85, dmg: 14, rec: 1.0, cd: 1.6, near: 9.5, pull: 5, lock: 0.2 }, { id: 'emersione', shape: 'circle', reach: 2.2, tell: 0.9, dmg: 16, rec: 0.9, cd: 1.5, near: 99, at: 'target', dive: true }] },
};
/** bosses: life per phase threshold; behaviour lives in sim/bosses.js */
export const BOSSES = {
  contessa:  { hp: 3800, r: 0.8, speed: 3.4, phases: [1, 0.66, 0.33], gold: 90 },
  ammiraglio:{ hp: 2500, r: 1.9, speed: 2.0, phases: [1, 0.6, 0.28], gold: 100 },
  generale:  { hp: 2500, r: 1.7, speed: 0,   phases: [1, 0.62, 0.3], gold: 110 },
  ministro:  { hp: 2700, r: 0.9, speed: 3.0, phases: [1, 0.66, 0.33], gold: 120 },
  maesta:    { hp: 3300, r: 1.6, speed: 2.4, phases: [1, 0.68, 0.34], gold: 0 },
};
