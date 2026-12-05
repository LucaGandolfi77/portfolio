/* "Tide War": two crews, three lanes, towers and a keep each. Everything here is data. */
export const HALF = 36;
export const TEAM = { blue: 0, red: 1 };
export const BASES = [[-30, 30], [30, -30]];
/* lanes as waypoints from the blue keep to the red one */
export const LANES = [
  [[-30, 30], [-30, -23], [-23, -30], [30, -30]],
  [[-30, 30], [30, -30]],
  [[-30, 30], [23, 30], [30, 23], [30, -30]],
];
/* how far along its lane (from the owner's keep) each tower stands: tier 0 is the outer one */
export const TOWER_AT = [0.37, 0.19];

export const UNITS = {
  melee: { hp: 220, damage: 12, range: 1.3, cooldown: 1, speed: 2.6, radius: 0.45, sight: 6, gold: 16, xp: 22 },
  ranged: { hp: 150, damage: 17, range: 5, cooldown: 1.2, speed: 2.6, radius: 0.4, sight: 6.5, gold: 20, xp: 28, shot: true },
  tower: { hp: 1500, damage: 75, range: 7, cooldown: 1.1, radius: 1.2, gold: 130, xp: 120, shot: true, structure: true },
  keep: { hp: 3200, damage: 90, range: 8, cooldown: 1, radius: 2.2, gold: 0, xp: 0, shot: true, structure: true },
};
export const WAVE = { first: 6, every: 24, melee: 3, ranged: 1, grow: 0.07 };

/* basic attacks, and how sturdy each captain is in a war */
export const HERO = {
  marla: { hp: 760, damage: 48, range: 1.7, cooldown: 1.05, armor: 4 },
  kenji: { hp: 620, damage: 56, range: 1.7, cooldown: 0.9, armor: 2 },
  pip: { hp: 500, damage: 42, range: 5.5, cooldown: 1, armor: 0 },
  bruno: { hp: 800, damage: 46, range: 1.7, cooldown: 1.15, armor: 4 },
  ines: { hp: 500, damage: 54, range: 7, cooldown: 1.2, armor: 0 },
  otto: { hp: 640, damage: 40, range: 4.5, cooldown: 1, armor: 1 },
  rhea: { hp: 600, damage: 44, range: 5, cooldown: 1, armor: 3 },
  sable: { hp: 480, damage: 46, range: 5.5, cooldown: 0.95, armor: 0 },
};

/* The war's Ultimates use the same effect system as abilities; `id` picks the model. */
export const WAR_ULTS = {
  marla: { id: 'roar', type: 'strike', mana: 60, cd: 50, damage: 190, radius: 4.5, delay: 0.35, stun: 1.8, count: 1 },
  kenji: { id: 'bladestorm', type: 'field', mana: 60, cd: 48, at: 'self', follow: true, time: 4, radius: 4, damage: 55, tick: 0.3, pull: 4, spin: 14 },
  pip: { id: 'thunderbuoy', type: 'strike', mana: 80, cd: 52, damage: 130, radius: 2.4, delay: 0.5, stun: 0.6, count: 5, spread: 3.5, every: 0.18 },
  bruno: { id: 'pepper', type: 'field', mana: 60, cd: 50, at: 'self', time: 6, radius: 4.5, damage: 42, tick: 0.4, slow: 0.5, spin: 1.5 },
  ines: { id: 'greatharpoon', type: 'proj', mana: 70, cd: 45, damage: 300, speed: 28, range: 30, radius: 1.5, knock: 6, stun: 1 },
  otto: { id: 'tentacles', type: 'strike', mana: 80, cd: 55, damage: 170, radius: 4.8, delay: 0.5, stun: 2.4, count: 1 },
  rhea: { id: 'sentry', type: 'field', mana: 70, cd: 50, at: 'ahead', time: 12, radius: 1.8, damage: 70, tick: 0.22, shoot: 12 },
  sable: { id: 'gravebloom', type: 'strike', mana: 80, cd: 52, damage: 260, radius: 4.2, delay: 0.7, stun: 1.2, count: 1 },
};
export const WAR_UNLOCK = [1, 2, 4, 6];

/* bought with gold; a hero carries at most `SLOTS` */
export const SLOTS = 6;
export const ITEMS = [
  { id: 'cutlass', icon: '🗡️', cost: 450, stat: 'damage', value: 18 },
  { id: 'boots', icon: '👢', cost: 350, stat: 'speed', value: 0.5 },
  { id: 'cuirass', icon: '🛡️', cost: 400, stat: 'armor', value: 5 },
  { id: 'figurehead', icon: '❤️', cost: 500, stat: 'hp', value: 220 },
  { id: 'pearl', icon: '🔮', cost: 400, stat: 'mana', value: 3 },
  { id: 'astrolabe', icon: '⏳', cost: 550, stat: 'haste', value: 0.1 },
];

export const DIFFICULTY = {
  easy: { power: 0.75, think: 0.55 },
  normal: { power: 1, think: 0.3 },
  hard: { power: 1.2, think: 0.15 },
};
export const heroXp = level => 90 + (level - 1) * 60;
export const MAX_LEVEL = 18;
