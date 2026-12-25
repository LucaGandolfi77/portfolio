/* The Stormtide crew. Every character, name and power is original to this game.
   `ready` marks who is playable in the current phase; the rest are shown as "coming soon". */

export const CREW = [
  {
    id: 'marla', name: 'Marla Vey', title: 'Anchorfist', icon: '⚓', ready: true,
    color: 0xc8402e, accent: 0x2b3a67,
    stats: { hp: 130, speed: 4.6, magnet: 2.2, might: 1, armor: 1, area: 1, cooldown: 1, amount: 0, regen: 0 },
    weapon: 'anchor', ult: 'slam', passive: 'hpPerLevel',
  },
  {
    id: 'kenji', name: 'Kenji Tsuru', title: 'Twin Tide', icon: '🗡️', ready: true,
    color: 0x1e6f8c, accent: 0xe8d9b0,
    stats: { hp: 112, speed: 5, magnet: 2, might: 1.14, armor: 1, area: 1, cooldown: 1, amount: 0, regen: 0 },
    weapon: 'crescent', ult: 'whirlpool', passive: 'critPuddles',
  },
  {
    id: 'pip', name: 'Pip Lantern', title: 'Storm Compass', icon: '🧭', ready: true,
    color: 0xe0a526, accent: 0x3d5a80,
    stats: { hp: 100, speed: 5.2, magnet: 3.2, might: 1, armor: 0, area: 1, cooldown: 0.95, amount: 0, regen: 0 },
    weapon: 'spark', ult: 'squall', passive: 'magnet',
  },
  {
    id: 'bruno', name: 'Bruno Cask', title: 'Iron Galley', icon: '🍳', ready: true,
    color: 0xf2efe6, accent: 0x7a4b2a,
    stats: { hp: 140, speed: 4.3, magnet: 2, might: 1, armor: 1, area: 1.1, cooldown: 1, amount: 0, regen: 0.2 },
    weapon: 'pan', ult: 'greaseRing', passive: 'stew',
  },
  {
    id: 'ines', name: 'Ines Gale', title: 'Long Harpoon', icon: '🏹', ready: true,
    color: 0x5b8c3a, accent: 0x2e2a24,
    stats: { hp: 112, speed: 4.8, magnet: 2, might: 1.22, armor: 0, area: 1, cooldown: 1, amount: 0, regen: 0 },
    weapon: 'harpoon', ult: 'volley', passive: 'stillCrit',
  },
  {
    id: 'otto', name: 'Doc Otto', title: 'Eight-Arm Surgeon', icon: '🐙', ready: true,
    color: 0xd0608a, accent: 0x2b2d42,
    stats: { hp: 118, speed: 4.4, magnet: 2, might: 1, armor: 1, area: 1.1, cooldown: 1, amount: 0, regen: 0.8 },
    weapon: 'ink', ult: 'eightArm', passive: 'regen',
  },
  {
    id: 'rhea', name: 'Rhea Coral', title: 'Shipwright', icon: '🔧', ready: true,
    color: 0xe07a3a, accent: 0x3b4a54,
    stats: { hp: 124, speed: 4.5, magnet: 2, might: 1, armor: 2, area: 1, cooldown: 1, amount: 0, regen: 0 },
    weapon: 'turret', ult: 'broadside', passive: 'turretTime',
  },
  {
    id: 'sable', name: 'Sable Moth', title: 'Lantern Ghost', icon: '🏮', ready: true,
    color: 0x7b6cd9, accent: 0x9ff3e0,
    stats: { hp: 94, speed: 5.1, magnet: 2.2, might: 1.05, armor: 0, area: 1, cooldown: 1, amount: 0, regen: 0 },
    weapon: 'wisps', ult: 'phantoms', passive: 'lifesteal',
  },
];

export const crewById = id => CREW.find(c => c.id === id) || CREW[0];

/* Ultimates: `cost` is charge points (1 per kill, 6 per elite). */
export const ULTS = {
  slam: { cost: 60, radius: 6.5, damage: 70, stun: 1.6, knock: 9 },
  whirlpool: { cost: 60, duration: 3, radius: 6, damage: 22, tick: 0.25, pull: 7 },
  squall: { cost: 55, radius: 10, damage: 55, knock: 16, stun: 0.8 },
  greaseRing: { cost: 60, duration: 6, radius: 3.6, damage: 24, count: 14 },
  volley: { cost: 55, count: 12, damage: 80 },
  eightArm: { cost: 60, duration: 1.6, radius: 5.5, damage: 26, tick: 0.2, knock: 3 },
  broadside: { cost: 65, duration: 2.2, count: 22, damage: 90, blast: 2.4 },
  phantoms: { cost: 60, duration: 8, count: 4, damage: 30 },
};
