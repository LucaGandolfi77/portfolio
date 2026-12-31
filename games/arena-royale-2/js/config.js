/* Arena Royale 2 — constants, 20 weapons, enemies, difficulties, pickups and skins */

export const MAP_HALF = 130;
export const BOT_COUNT = 9;
export const PLAYER_SPEED = 9.5;
export const PICKUP_NEED = 1.0;
export const AMMO_NEED = 0.25;
export const PICKUP_DIST = 1.8;
export const STORM_DMG = 12;
export const STORM_PHASES = [{ r: 100 }, { r: 78 }, { r: 58 }, { r: 40 }, { r: 26 }, { r: 15 }];
export const STORM_WAIT = 10;
export const STORM_SHRINK = 8;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_SHIELD = 60;
export const DASH_COOLDOWN = 2.6;
export const DASH_TIME = 0.18;
export const MAX_GRENADES = 3;
export const MAX_MEDKITS = 3;
export const MAX_WEAPON_SLOTS = 2;

export const DIFFICULTIES = {
  easy: {
    id: 'easy', labelKey: 'diffEasy', descKey: 'diffEasyDesc', icon: '🟢',
    botHp: 0.75, botDmg: 0.7, botSpeed: 0.86, react: 1.45, spread: 1.35, storm: 0.75,
    xpMul: 0.8, lootBoost: 0.1, boss: false,
    comp: { runner: 2, bruiser: 1, sniper: 1, bomber: 1, warden: 1, captain: 0 }
  },
  normal: {
    id: 'normal', labelKey: 'diffNormal', descKey: 'diffNormalDesc', icon: '🔵',
    botHp: 1, botDmg: 1, botSpeed: 1, react: 1, spread: 1, storm: 1,
    xpMul: 1, lootBoost: 0, boss: false,
    comp: { runner: 2, bruiser: 2, sniper: 2, bomber: 2, warden: 1, captain: 0 }
  },
  hard: {
    id: 'hard', labelKey: 'diffHard', descKey: 'diffHardDesc', icon: '🟠',
    botHp: 1.25, botDmg: 1.25, botSpeed: 1.08, react: 0.8, spread: 0.75, storm: 1.2,
    xpMul: 1.5, lootBoost: 1, boss: true,
    comp: { runner: 3, bruiser: 3, sniper: 2, bomber: 2, warden: 2, captain: 1 }
  },
  legend: {
    id: 'legend', labelKey: 'diffLegend', descKey: 'diffLegendDesc', icon: '👑',
    botHp: 1.6, botDmg: 1.5, botSpeed: 1.16, react: 0.62, spread: 0.55, storm: 1.45,
    xpMul: 2.2, lootBoost: 2, boss: true,
    comp: { runner: 4, bruiser: 3, sniper: 3, bomber: 2, warden: 3, captain: 1 }
  }
};
export const DIFFICULTY_IDS = ['easy', 'normal', 'hard', 'legend'];
export function difficultyDef(id) { return DIFFICULTIES[id] || DIFFICULTIES.normal; }
export function botCountFor(diff) {
  return Object.values(diff.comp).reduce((sum, n) => sum + n, 0);
}
export function difficultyRank(id) { return Math.max(0, DIFFICULTY_IDS.indexOf(id)); }

export const ARCHETYPES = {
  runner: {
    id: 'runner', key: 'enemyRunner', icon: '🏃', color: 0xff6b5e,
    hp: 70, speed: 8.4, dmgMul: 0.9, behavior: 'rush', preferred: 5,
    weapons: ['smg', 'revolver', 'fists']
  },
  bruiser: {
    id: 'bruiser', key: 'enemyBruiser', icon: '🛡️', color: 0x7b8b5a,
    hp: 185, speed: 5.2, dmgMul: 1.1, behavior: 'tank', preferred: 6,
    weapons: ['shotgun', 'dbs', 'launcher']
  },
  sniper: {
    id: 'sniper', key: 'enemySniper', icon: '🎯', color: 0x9d5cff,
    hp: 75, speed: 5.5, dmgMul: 1.0, behavior: 'sniper', preferred: 14,
    weapons: ['sniper', 'kar99', 'crossbow']
  },
  bomber: {
    id: 'bomber', key: 'enemyBomber', icon: '💣', color: 0xffb13b,
    hp: 105, speed: 6.3, dmgMul: 1.0, behavior: 'bomber', preferred: 9,
    weapons: ['flame', 'launcher', 'smg']
  },
  warden: {
    id: 'warden', key: 'enemyWarden', icon: '⚡', color: 0x4f8fd0,
    hp: 135, speed: 5.8, dmgMul: 1.0, behavior: 'warden', preferred: 10, shield: 35,
    weapons: ['ar', 'scar', 'frost', 'laser']
  },
  captain: {
    id: 'captain', key: 'enemyCaptain', icon: '👑', color: 0xffd166,
    hp: 420, speed: 6.2, dmgMul: 1.2, behavior: 'boss', preferred: 8, shield: 60, boss: true,
    weapons: ['minigun', 'plasma', 'bazooka']
  }
};
export const ARCHETYPE_IDS = ['runner', 'bruiser', 'sniper', 'bomber', 'warden', 'captain'];

export const WEAPONS = {
  fists:      { name: "PUGNI",           dmgMin: 15, dmgMax: 15, pellets: 1, range: 4.2, reload: 0.30, projSpeed: 0,  ammo: Infinity, head: false, supply: false, melee: true,  spread: 0,    color: 0xcccccc, legDmg: null },
  peacemaker: { name: "PEACEMAKER",      dmgMin: 7,  dmgMax: 7,  pellets: 1, range: 15, reload: 0.50, projSpeed: 24, ammo: 60, ammoPickup: 20, head: true,  supply: false, melee: false, spread: 0.015, color: 0xc8a06a, legDmg: [8, 8] },
  ar:         { name: "ASSAULT RIFLE",   dmgMin: 6,  dmgMax: 9,  pellets: 1, range: 19, reload: 0.20, projSpeed: 26, ammo: 60, ammoPickup: 20, head: false, supply: false, melee: false, spread: 0.03,  color: 0x5f8fd0, legDmg: [7, 10] },
  smg:        { name: "SMG",             dmgMin: 5,  dmgMax: 7,  pellets: 1, range: 22, reload: 0.10, projSpeed: 26, ammo: 90, ammoPickup: 30, head: false, supply: false, melee: false, spread: 0.07,  color: 0xb06ad0, legDmg: [6, 8] },
  shotgun:    { name: "SHOTGUN",         dmgMin: 5,  dmgMax: 10, pellets: 4, range: 9,  reload: 1.40, projSpeed: 20, ammo: 30, ammoPickup: 10, head: false, supply: false, melee: false, spread: 0.16,  color: 0xe0863a, legDmg: [6, 12] },
  sniper:     { name: "SNIPER",          dmgMin: 15, dmgMax: 30, pellets: 1, range: 17, reload: 0.83, projSpeed: 36, ammo: 12, ammoPickup: 5,  head: false, supply: false, melee: false, spread: 0,     color: 0x3fc0b0, legDmg: null, longRange: true },
  dbs:        { name: "D. SHOTGUN",      dmgMin: 7,  dmgMax: 14, pellets: 2, range: 17, reload: 0.66, projSpeed: 20, ammo: 20, ammoPickup: 8,  head: false, supply: false, melee: false, spread: 0.14,  color: 0xd85a5a, legDmg: null },
  scar:       { name: "SCAR",            dmgMin: 9,  dmgMax: 15, pellets: 1, range: 15, reload: 0.35, projSpeed: 28, ammo: 60, ammoPickup: 20, head: false, supply: false, melee: false, spread: 0.04,  color: 0x5fc06a, legDmg: null },
  kar99:      { name: "KAR99",           dmgMin: 25, dmgMax: 50, pellets: 1, range: 17, reload: 1.77, projSpeed: 40, ammo: 12, ammoPickup: 5,  head: false, supply: false, melee: false, spread: 0,     color: 0x9a7a4a, legDmg: [26, 52], longRange: true },
  minigun:    { name: "MINIGUN",         dmgMin: 9,  dmgMax: 15, pellets: 1, range: 16, reload: 0.09, projSpeed: 30, ammo: 300, ammoPickup: 100, head: false, supply: true, melee: false, spread: 0.11, color: 0x8a92a8, legDmg: null },
  bazooka:    { name: "BAZOOKA",         dmgMin: 70, dmgMax: 70, pellets: 1, range: 18, reload: 2.20, projSpeed: 14, ammo: 6,  ammoPickup: 3,  head: false, supply: true, melee: false, spread: 0,     color: 0x8aa05a, legDmg: [75, 75], explosive: true, blastRadius: 3.6 },
  quadzooka:  { name: "QUADZOOKA",       dmgMin: 20, dmgMax: 20, pellets: 4, range: 19, reload: 0.90, projSpeed: 16, ammo: 16, ammoPickup: 6,  head: false, supply: true, melee: false, spread: 0.1,   color: 0x5ac8c0, legDmg: [25, 25], explosive: true, blastRadius: 2.4 },
  revolver:   { name: "REVOLVER",        dmgMin: 18, dmgMax: 28, pellets: 1, range: 16, reload: 0.55, projSpeed: 32, ammo: 24, ammoPickup: 8,  head: true,  supply: false, melee: false, spread: 0.01,  color: 0xc9a24a, legDmg: [20, 30] },
  burst:      { name: "BURST RIFLE",     dmgMin: 5,  dmgMax: 8,  pellets: 3, range: 18, reload: 0.45, projSpeed: 28, ammo: 72, ammoPickup: 24, head: false, supply: false, melee: false, spread: 0.035, color: 0x4ea8ff, legDmg: [7, 10] },
  crossbow:   { name: "CROSSBOW",        dmgMin: 22, dmgMax: 36, pellets: 1, range: 20, reload: 1.10, projSpeed: 44, ammo: 8,  ammoPickup: 3,  head: false, supply: false, melee: false, spread: 0,     color: 0x7d6a4a, legDmg: [26, 40], pierce: 2, silent: true, longRange: true },
  flame:      { name: "FLAMETHROWER",    dmgMin: 2,  dmgMax: 4,  pellets: 1, range: 4.8, reload: 0.06, projSpeed: 13, ammo: 240, ammoPickup: 80, head: false, supply: false, melee: false, spread: 0.28, color: 0xd8652f, legDmg: [3, 5], burn: 3, flame: true },
  launcher:   { name: "GRENADE LAUNCHER", dmgMin: 45, dmgMax: 45, pellets: 1, range: 17, reload: 1.40, projSpeed: 15, ammo: 8, ammoPickup: 3, head: false, supply: false, melee: false, spread: 0.02, color: 0x6f8a4a, legDmg: [48, 48], explosive: true, blastRadius: 3.1 },
  laser:      { name: "LASER RIFLE",     dmgMin: 10, dmgMax: 16, pellets: 1, range: 24, reload: 0.28, projSpeed: 60, ammo: 60, ammoPickup: 20, head: false, supply: false, melee: false, spread: 0,     color: 0x58b8ff, legDmg: null, pierce: 1, longRange: true },
  frost:      { name: "FROST BLASTER",   dmgMin: 6,  dmgMax: 10, pellets: 1, range: 15, reload: 0.42, projSpeed: 22, ammo: 40, ammoPickup: 14, head: false, supply: false, melee: false, spread: 0.03, color: 0x6fd6ff, legDmg: null, slow: 2.6 },
  plasma:     { name: "PLASMA CANNON",   dmgMin: 30, dmgMax: 38, pellets: 1, range: 18, reload: 1.15, projSpeed: 16, ammo: 10, ammoPickup: 4, head: false, supply: true, melee: false, spread: 0.04, color: 0x9b62e8, legDmg: [34, 42], explosive: true, blastRadius: 2.7 }
};
export const WEAPON_KEYS = Object.keys(WEAPONS);

export const LOOT_WEIGHTS = [
  ['peacemaker', 1.2], ['ar', 1.0], ['smg', 0.9], ['shotgun', 0.75],
  ['sniper', 0.45], ['dbs', 0.55], ['scar', 0.5], ['kar99', 0.22],
  ['revolver', 0.9], ['burst', 0.8], ['crossbow', 0.5], ['flame', 0.45],
  ['launcher', 0.32], ['laser', 0.3], ['frost', 0.42], ['plasma', 0.16]
];
export const LEG_CHANCE = 0.18;
export const BOT_WEAPONS = [["ar", 3], ["smg", 3], ["shotgun", 2], ["scar", 1.5], ["sniper", 0.6]];
export const BOT_COLORS = [0xff6b5e, 0xffb13b, 0x9d5cff, 0x58d66b, 0xff5ec4, 0x41c8e0, 0xffa94d, 0x8a9a5a, 0xe87a3a];

export const PICKUPS = {
  ammo:      { color: 0x7ce08a, amount: 1, key: 'pickupAmmo' },
  medkit:    { color: 0xff4d5e, heal: 40, key: 'pickupMedkit' },
  shield:    { color: 0x5ee0ff, shield: 40, key: 'pickupShield' },
  adrenaline:{ color: 0xffd166, speed: 8, key: 'pickupAdrenaline' },
  overclock: { color: 0xff7a3a, damage: 10, key: 'pickupOverclock' },
  grenade:   { color: 0x9bff6b, count: 1, key: 'pickupGrenade' }
};
export const LOOT_PICKUPS = ['medkit', 'shield', 'adrenaline', 'overclock', 'grenade'];

export const SKINS = {
  standard: { id: 'standard', key: 'skinStandard', main: '#3fb8e8', accent: '#f2f6ff', dark: '#1c2740', visor: '#7ff4ff', unlock: null },
  crimson:  { id: 'crimson',  key: 'skinCrimson',  main: '#ff5e52', accent: '#ffd166', dark: '#2a1620', visor: '#ffb13b', unlock: 'storm-rider' },
  shadow:   { id: 'shadow',   key: 'skinShadow',   main: '#7a6cff', accent: '#d7d0ff', dark: '#14122a', visor: '#b06ad0', unlock: 'captain-slayer' },
  gold:     { id: 'gold',     key: 'skinGold',     main: '#ffd166', accent: '#fff3c4', dark: '#4a3212', visor: '#ff9f3a', unlock: 'duck' }
};
export const SKIN_IDS = Object.keys(SKINS);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);

export function rollWeapon(table) {
  let total = 0;
  for (const [, w] of table) total += w;
  let t = Math.random() * total;
  for (const [k, w] of table) { t -= w; if (t <= 0) return k; }
  return table[0][0];
}

export function weaponStats(w, leg) {
  if (leg && w.legDmg) return { dmgMin: w.legDmg[0], dmgMax: w.legDmg[1], ammo: w.ammo };
  return { dmgMin: w.dmgMin, dmgMax: w.dmgMax, ammo: w.ammo };
}

export function isLongRangeWeapon(key) {
  const w = WEAPONS[key];
  return !!(w && (w.longRange || w.range >= 16));
}
