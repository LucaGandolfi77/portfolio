/* Weapons, relics and evolutions. Level arrays are indexed by level - 1. */

export const MAX_WEAPONS = 4;
export const MAX_RELICS = 4;

export const WEAPONS = {
  anchor: {
    icon: '⚓', kind: 'orbit',
    levels: [
      { count: 1, damage: 20, radius: 2.4, spin: 3.2, size: 0.8, knock: 5 },
      { count: 2, damage: 20, radius: 2.4, spin: 3.2, size: 0.8, knock: 5 },
      { count: 2, damage: 26, radius: 2.6, spin: 3.4, size: 0.85, knock: 6 },
      { count: 3, damage: 28, radius: 2.7, spin: 3.5, size: 0.9, knock: 6 },
      { count: 4, damage: 34, radius: 2.9, spin: 3.7, size: 0.95, knock: 7 },
    ],
  },
  leviathan: {
    icon: '🐉', kind: 'orbit', evolved: true,
    levels: [{ count: 4, damage: 42, radius: 3.2, spin: 3.6, size: 1.1, knock: 9, quake: 3, quakeRadius: 4.2, quakeDamage: 30 }],
  },
  flintlock: {
    icon: '💥', kind: 'shot',
    levels: [
      { cooldown: 1.05, count: 1, damage: 13, speed: 15, pierce: 1, life: 1.2 },
      { cooldown: 0.95, count: 2, damage: 13, speed: 15, pierce: 1, life: 1.2 },
      { cooldown: 0.9, count: 2, damage: 17, speed: 16, pierce: 2, life: 1.2 },
      { cooldown: 0.8, count: 3, damage: 17, speed: 16, pierce: 2, life: 1.3 },
      { cooldown: 0.7, count: 4, damage: 21, speed: 17, pierce: 3, life: 1.3 },
    ],
  },
  stormpistol: {
    icon: '⚡', kind: 'shot', evolved: true,
    levels: [{ cooldown: 0.45, count: 5, damage: 26, speed: 19, pierce: 5, life: 1.4 }],
  },
  cannon: {
    icon: '💣', kind: 'lob',
    levels: [
      { cooldown: 2.4, count: 1, damage: 26, blast: 1.6, flight: 0.7 },
      { cooldown: 2.2, count: 1, damage: 32, blast: 1.8, flight: 0.7 },
      { cooldown: 2.1, count: 2, damage: 32, blast: 1.8, flight: 0.7 },
      { cooldown: 1.9, count: 2, damage: 40, blast: 2.1, flight: 0.65 },
      { cooldown: 1.7, count: 3, damage: 46, blast: 2.3, flight: 0.65 },
    ],
  },
  halo: {
    icon: '🌊', kind: 'aura',
    levels: [
      { radius: 1.9, damage: 6, tick: 0.55, slow: 0.3 },
      { radius: 2.2, damage: 7, tick: 0.5, slow: 0.3 },
      { radius: 2.4, damage: 9, tick: 0.5, slow: 0.35 },
      { radius: 2.7, damage: 10, tick: 0.45, slow: 0.4 },
      { radius: 3.0, damage: 13, tick: 0.4, slow: 0.45 },
    ],
  },
};

export const RELICS = {
  heart: { icon: '❤️', stat: 'maxHp', per: 0.15 },
  feather: { icon: '🪶', stat: 'speed', per: 0.08 },
  compass: { icon: '🧭', stat: 'magnet', per: 0.3 },
  keg: { icon: '🛢️', stat: 'might', per: 0.1 },
  barnacle: { icon: '🐚', stat: 'armor', per: 1 },
  hourglass: { icon: '⏳', stat: 'cooldown', per: -0.07 },
  spyglass: { icon: '🔭', stat: 'area', per: 0.1 },
};
export const RELIC_MAX = 5;

/* A weapon at max level plus the relic evolves into `into`. */
export const EVOLUTIONS = [
  { weapon: 'anchor', relic: 'barnacle', into: 'leviathan' },
  { weapon: 'flintlock', relic: 'hourglass', into: 'stormpistol' },
];

/* Fillers when nothing else can be offered. */
export const FILLERS = { grog: { icon: '🍺', heal: 40 }, pouch: { icon: '💰', gold: 25 } };
