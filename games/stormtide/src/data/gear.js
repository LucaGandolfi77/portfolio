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

Object.assign(WEAPONS, {
  crescent: { icon: '🌙', kind: 'slash', levels: [
    { cooldown: 1.1, count: 1, damage: 25, speed: 11, size: 1.15, life: 0.55 },
    { cooldown: 1.0, count: 2, damage: 25, speed: 11, size: 1.15, life: 0.55 },
    { cooldown: 0.95, count: 2, damage: 32, speed: 12, size: 1.35, life: 0.6 },
    { cooldown: 0.88, count: 3, damage: 34, speed: 12, size: 1.4, life: 0.6 },
    { cooldown: 0.8, count: 4, damage: 40, speed: 13, size: 1.55, life: 0.65 }] },
  maelstrom: { icon: '🌀', kind: 'slash', evolved: true, levels: [
    { cooldown: 0.65, count: 6, damage: 52, speed: 13, size: 1.8, life: 0.75 }] },
  spark: { icon: '⚡', kind: 'chain', levels: [
    { cooldown: 1.3, count: 1, damage: 20, jumps: 2 },
    { cooldown: 1.2, count: 1, damage: 24, jumps: 3 },
    { cooldown: 1.1, count: 2, damage: 24, jumps: 3 },
    { cooldown: 1.0, count: 2, damage: 30, jumps: 4 },
    { cooldown: 0.9, count: 3, damage: 34, jumps: 5 }] },
  tempest: { icon: '⛈️', kind: 'chain', evolved: true, levels: [
    { cooldown: 0.55, count: 4, damage: 46, jumps: 8 }] },
  pan: { icon: '🍳', kind: 'boomerang', levels: [
    { cooldown: 1.6, count: 1, damage: 22, speed: 11, size: 0.6 },
    { cooldown: 1.5, count: 2, damage: 22, speed: 11, size: 0.6 },
    { cooldown: 1.4, count: 2, damage: 30, speed: 12, size: 0.75 },
    { cooldown: 1.3, count: 3, damage: 32, speed: 12, size: 0.8 },
    { cooldown: 1.2, count: 4, damage: 40, speed: 13, size: 0.9 }] },
  banquet: { icon: '🥘', kind: 'boomerang', evolved: true, levels: [
    { cooldown: 0.8, count: 8, damage: 55, speed: 13, size: 1.1 }] },
  harpoon: { icon: '🔱', kind: 'harpoon', levels: [
    { cooldown: 1.2, count: 1, damage: 34, speed: 22, pierce: 4 },
    { cooldown: 1.1, count: 2, damage: 34, speed: 22, pierce: 5 },
    { cooldown: 1.0, count: 2, damage: 46, speed: 23, pierce: 6 },
    { cooldown: 0.95, count: 3, damage: 48, speed: 24, pierce: 8 },
    { cooldown: 0.85, count: 4, damage: 60, speed: 25, pierce: 10 }] },
  dragnet: { icon: '🕸️', kind: 'harpoon', evolved: true, levels: [
    { cooldown: 0.6, count: 7, damage: 85, speed: 27, pierce: 40 }] },
  ink: { icon: '🦑', kind: 'cloud', levels: [
    { cooldown: 2.6, count: 1, damage: 8, radius: 1.6, duration: 2.5, slow: 0.35 },
    { cooldown: 2.4, count: 2, damage: 8, radius: 1.6, duration: 2.8, slow: 0.35 },
    { cooldown: 2.3, count: 2, damage: 12, radius: 2.0, duration: 3, slow: 0.4 },
    { cooldown: 2.1, count: 3, damage: 13, radius: 2.1, duration: 3.2, slow: 0.45 },
    { cooldown: 1.9, count: 4, damage: 16, radius: 2.4, duration: 3.5, slow: 0.5 }] },
  abyss: { icon: '🌑', kind: 'cloud', evolved: true, levels: [
    { cooldown: 1.4, count: 5, damage: 26, radius: 3, duration: 4, slow: 0.6 }] },
  turret: { icon: '🔧', kind: 'turret', levels: [
    { cooldown: 3.9, count: 1, damage: 16, rate: 0.76, duration: 8 },
    { cooldown: 3.5, count: 1, damage: 20, rate: 0.66, duration: 8 },
    { cooldown: 3.3, count: 2, damage: 20, rate: 0.62, duration: 8 },
    { cooldown: 3.0, count: 2, damage: 26, rate: 0.52, duration: 9 },
    { cooldown: 2.7, count: 3, damage: 30, rate: 0.48, duration: 10 }] },
  bastion: { icon: '🏰', kind: 'turret', evolved: true, levels: [
    { cooldown: 2.2, count: 3, damage: 44, rate: 0.3, duration: 11 }] },
  wisps: { icon: '🏮', kind: 'orbit', levels: [
    { count: 2, damage: 11, radius: 1.9, spin: 4.2, size: 0.55, knock: 2 },
    { count: 3, damage: 12, radius: 2.1, spin: 4.4, size: 0.55, knock: 2 },
    { count: 4, damage: 15, radius: 2.3, spin: 4.6, size: 0.6, knock: 2 },
    { count: 5, damage: 17, radius: 2.7, spin: 4.8, size: 0.65, knock: 3 },
    { count: 6, damage: 21, radius: 3.1, spin: 5.0, size: 0.7, knock: 3 }] },
  fleet: { icon: '👻', kind: 'orbit', evolved: true, levels: [
    { count: 8, damage: 34, radius: 3.6, spin: 5.4, size: 0.9, knock: 4 }] },
  mines: { icon: '🧨', kind: 'mine', levels: [
    { cooldown: 2.2, damage: 40, blast: 1.8, duration: 12 },
    { cooldown: 1.9, damage: 48, blast: 2.0, duration: 12 },
    { cooldown: 1.6, damage: 56, blast: 2.2, duration: 14 },
    { cooldown: 1.3, damage: 66, blast: 2.4, duration: 14 },
    { cooldown: 1.0, damage: 80, blast: 2.7, duration: 16 }] },
});

export const RELICS = {
  heart: { icon: '❤️', stat: 'maxHp', per: 0.15 },
  feather: { icon: '🪶', stat: 'speed', per: 0.08 },
  compass: { icon: '🧭', stat: 'magnet', per: 0.3 },
  keg: { icon: '🛢️', stat: 'might', per: 0.1 },
  barnacle: { icon: '🐚', stat: 'armor', per: 1 },
  hourglass: { icon: '⏳', stat: 'cooldown', per: -0.07 },
  spyglass: { icon: '🔭', stat: 'area', per: 0.1 },
  tonic: { icon: '🧪', stat: 'regen', per: 0.35 },
  candle: { icon: '🕯️', stat: 'duration', per: 0.12 },
  coin: { icon: '🪙', stat: 'greed', per: 0.25 },
};
export const RELIC_MAX = 5;

/* A weapon at max level plus the relic evolves into `into`. */
export const EVOLUTIONS = [
  { weapon: 'anchor', relic: 'barnacle', into: 'leviathan' },
  { weapon: 'flintlock', relic: 'hourglass', into: 'stormpistol' },
  { weapon: 'crescent', relic: 'keg', into: 'maelstrom' },
  { weapon: 'spark', relic: 'compass', into: 'tempest' },
  { weapon: 'pan', relic: 'heart', into: 'banquet' },
  { weapon: 'harpoon', relic: 'spyglass', into: 'dragnet' },
  { weapon: 'ink', relic: 'tonic', into: 'abyss' },
  { weapon: 'turret', relic: 'coin', into: 'bastion' },
  { weapon: 'wisps', relic: 'candle', into: 'fleet' },
];

/* Fillers when nothing else can be offered. */
export const FILLERS = { grog: { icon: '🍺', heal: 40 }, pouch: { icon: '💰', gold: 25 } };
