// Pure, DOM-free balance rules for BOUNCER BLITZ: difficulty scaling, level/wave structure,
// ammo bookkeeping, the central drop table and between-wave upgrades. Covered by tests/balance.test.mjs.
import { WEAPONS, ENEMY_TYPES, PICKUP_TYPES } from './config.js';

// ---------------------------------------------------------------------------
// Difficulties: enemies get more health and hit harder; ammo gets scarcer.
// ---------------------------------------------------------------------------
export const DIFFICULTIES = [
  { id: 'rookie', name: 'ROOKIE', hp: 0.70, damage: 0.60, speed: 0.92, count: 0.85, ammo: 1.40, score: 0.75, elite: 0.00, color: '#4ade80' },
  { id: 'normal', name: 'NORMAL', hp: 1.00, damage: 1.00, speed: 1.00, count: 1.00, ammo: 1.00, score: 1.00, elite: 0.03, color: '#38bdf8' },
  { id: 'hard', name: 'HARD', hp: 1.35, damage: 1.30, speed: 1.05, count: 1.10, ammo: 0.90, score: 1.35, elite: 0.06, color: '#facc15' },
  { id: 'brutal', name: 'BRUTAL', hp: 1.80, damage: 1.65, speed: 1.10, count: 1.20, ammo: 0.80, score: 1.80, elite: 0.09, color: '#fb923c' },
  { id: 'nightmare', name: 'NIGHTMARE', hp: 2.40, damage: 2.10, speed: 1.15, count: 1.30, ammo: 0.70, score: 2.40, elite: 0.12, color: '#f43f5e' },
  { id: 'inferno', name: 'INFERNO', hp: 3.20, damage: 2.70, speed: 1.20, count: 1.40, ammo: 0.60, score: 3.20, elite: 0.16, color: '#c084fc' },
];
export const DEFAULT_DIFFICULTY = 'normal';

export function getDifficulty(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES.find((d) => d.id === DEFAULT_DIFFICULTY);
}

// ---------------------------------------------------------------------------
// Levels: 8 districts, 3 waves each; the third wave of each level is a boss wave.
// After the last level the run continues in endless OVERTIME.
// ---------------------------------------------------------------------------
export const WAVES_PER_LEVEL = 3;
export const LEVELS = [
  { id: 'plaza', name: 'VELVET PLAZA', sub: 'Opening night at the club', ground: '#232836', layout: 0, boss: 'titan', unlock: null, newEnemies: ['classic', 'enforcer', 'chef'] },
  { id: 'alley', name: 'NEON ALLEY', sub: 'Sprinters and bottle throwers', ground: '#241f36', layout: 1, boss: 'titan', unlock: 'shotgun', newEnemies: ['sprinter', 'thrower', 'master'] },
  { id: 'terrace', name: 'ROOFTOP TERRACE', sub: 'Bikers crash the party', ground: '#2a2a24', layout: 2, boss: 'boss', unlock: 'smg', newEnemies: ['biker', 'samurai', 'vip'] },
  { id: 'docks', name: 'HARBOR DOCKS', sub: 'Watch the barrels', ground: '#1d2a30', layout: 3, boss: 'titan', unlock: 'revolver', newEnemies: ['bomber', 'tracksuit'] },
  { id: 'garage', name: 'CASINO GARAGE', sub: 'Riot shields up front', ground: '#2b2330', layout: 4, boss: 'boss', unlock: 'launcher', newEnemies: ['riot', 'titan'] },
  { id: 'market', name: 'MIDNIGHT MARKET', sub: 'Medics keep them standing', ground: '#2c2620', layout: 5, boss: 'titan', unlock: 'flamer', newEnemies: ['medic'] },
  { id: 'storm', name: 'STORM DISTRICT', sub: 'Everyone, everywhere', ground: '#1f2632', layout: 6, boss: 'boss', unlock: null, newEnemies: [] },
  { id: 'gala', name: 'GRAND GALA', sub: 'The final door', ground: '#2a1f24', layout: 7, boss: 'boss', unlock: null, newEnemies: [] },
];

export function levelForWave(wave) {
  const w = Math.max(1, Math.floor(wave));
  const idx = Math.floor((w - 1) / WAVES_PER_LEVEL);
  const waveInLevel = ((w - 1) % WAVES_PER_LEVEL) + 1;
  const endless = idx >= LEVELS.length;
  const levelIndex = endless ? LEVELS.length - 1 : idx;
  return {
    levelIndex,
    levelNumber: idx + 1,
    level: LEVELS[levelIndex],
    waveInLevel,
    isBossWave: waveInLevel === WAVES_PER_LEVEL,
    isFirstWaveOfLevel: waveInLevel === 1,
    endless,
    // Endless overtime rotates through the arena layouts.
    layout: endless ? (idx % LEVELS.length) : LEVELS[levelIndex].layout,
  };
}

/** Enemy types that may appear in a given level (everything introduced so far). */
export function enemyPoolForLevel(levelIndex) {
  const pool = [];
  const last = Math.min(levelIndex, LEVELS.length - 1);
  for (let i = 0; i <= last; i++) {
    for (const t of LEVELS[i].newEnemies) if (!pool.includes(t)) pool.push(t);
  }
  return pool;
}

export function waveEnemyCount(wave, difficultyId) {
  const d = getDifficulty(difficultyId);
  const info = levelForWave(wave);
  const base = 7 + wave * 3 + (info.isBossWave ? 3 : 0);
  return Math.max(4, Math.round(base * d.count));
}

export function maxConcurrentEnemies(wave, difficultyId) {
  const d = getDifficulty(difficultyId);
  return Math.min(40, Math.round((10 + wave * 2.5) * Math.min(1.25, d.count)));
}

// ---------------------------------------------------------------------------
// Enemy stat scaling (difficulty x wave). Health and attack both grow.
// ---------------------------------------------------------------------------
export function waveHpScale(wave) {
  return 1 + (Math.max(1, wave) - 1) * 0.11;
}

export function waveDamageScale(wave) {
  return Math.min(2.0, 1 + (Math.max(1, wave) - 1) * 0.04);
}

export const ELITE = { hp: 1.8, damage: 1.25, speed: 1.08, score: 2.5, radius: 1.12 };

export function enemyStats(typeKey, wave, difficultyId, elite = false) {
  const cfg = ENEMY_TYPES[typeKey];
  if (!cfg) throw new Error(`Unknown enemy type: ${typeKey}`);
  const d = getDifficulty(difficultyId);
  const hpScale = waveHpScale(wave);
  const speedWave = Math.min(1.28, 1 + (hpScale - 1) * 0.25);
  const e = elite ? ELITE : { hp: 1, damage: 1, speed: 1, score: 1, radius: 1 };
  return {
    hp: Math.round(cfg.hp * hpScale * d.hp * e.hp),
    damage: Math.round(cfg.damage * waveDamageScale(wave) * d.damage * e.damage * 10) / 10,
    speed: cfg.speed * speedWave * d.speed * e.speed,
    score: Math.round(cfg.score * d.score * e.score),
    radius: Math.round(cfg.radius * e.radius),
  };
}

export function eliteChance(wave, difficultyId) {
  const d = getDifficulty(difficultyId);
  const info = levelForWave(wave);
  if (d.elite <= 0) return 0;
  if (info.levelIndex < 1 && !info.endless) return d.elite * 0.5;
  return Math.min(0.35, d.elite + info.levelIndex * 0.01 + (info.endless ? 0.05 : 0));
}

// ---------------------------------------------------------------------------
// Ammo bookkeeping. Every gun has a magazine and a reserve; reserve only grows
// from ammo found in the level. Melee weapons never use ammo.
// ---------------------------------------------------------------------------
export function isGun(weaponId) {
  return WEAPONS[weaponId] && WEAPONS[weaponId].kind === 'gun';
}

export function magSizeFor(weaponId, mods = {}) {
  const w = WEAPONS[weaponId];
  if (!w || w.kind !== 'gun') return 0;
  return Math.max(1, Math.round(w.magSize * (1 + (mods.magBonus || 0))));
}

export function maxReserveFor(weaponId, mods = {}) {
  const w = WEAPONS[weaponId];
  if (!w || w.kind !== 'gun') return 0;
  return Math.round(w.maxReserve * (1 + (mods.reserveBonus || 0)));
}

/** Move rounds from the reserve into the magazine. Returns the new { mag, reserve }. */
export function reloadFromReserve(mag, reserve, magSize) {
  const need = Math.max(0, magSize - mag);
  const moved = Math.min(need, Math.max(0, reserve));
  return { mag: mag + moved, reserve: reserve - moved };
}

/** Add found ammo to a reserve, capped. Returns { reserve, added }. */
export function addAmmo(reserve, amount, cap) {
  const next = Math.min(cap, reserve + Math.max(0, Math.round(amount)));
  return { reserve: next, added: next - reserve };
}

export function ammoPickupAmount(weaponId, difficultyId, mods = {}) {
  const w = WEAPONS[weaponId];
  if (!w || w.kind !== 'gun') return 0;
  const d = getDifficulty(difficultyId);
  return Math.max(1, Math.round(w.ammoPerPickup * Math.max(0.75, d.ammo) * (1 + (mods.ammoFind || 0))));
}

/** Weapon order used to pick the fallback when guns run dry: best melee you own. */
export function bestMelee(owned) {
  let best = null;
  for (const id of owned) {
    const w = WEAPONS[id];
    if (w && w.kind === 'melee' && (!best || w.tier > WEAPONS[best].tier)) best = id;
  }
  return best || 'bat';
}

// ---------------------------------------------------------------------------
// Central drop table (enemy KO, broken props). rng() returns [0,1).
// ctx: { source: 'enemy'|'prop'|'boss'|'elite', difficultyId, hpRatio, ownedGuns: [ids], lowAmmoGun: id|null, ammoFind }
// Returns null or { type, weaponId? }.
// ---------------------------------------------------------------------------
export const BASE_DROP_CHANCE = { enemy: 0.17, heavy: 0.36, prop: 0.40, boss: 1.0, elite: 1.0 };
export const POWERUP_WEIGHTS = { overdrive: 14, piercing: 12, speed: 10, shield: 10, magnet: 8, double: 8, slowmo: 6, bomb: 5 };

export function weightedPick(weights, rng) {
  let total = 0;
  for (const k of Object.keys(weights)) total += Math.max(0, weights[k]);
  let r = rng() * total;
  for (const k of Object.keys(weights)) {
    r -= Math.max(0, weights[k]);
    if (r < 0) return k;
  }
  return Object.keys(weights)[0];
}

export function rollDrop(ctx, rng = Math.random) {
  const d = getDifficulty(ctx.difficultyId);
  const owned = ctx.ownedGuns || [];
  const chance = BASE_DROP_CHANCE[ctx.source] ?? BASE_DROP_CHANCE.enemy;
  if (rng() >= chance) return null;

  // Bosses and elites may hand out a gun you do not own yet.
  if ((ctx.source === 'boss' || ctx.source === 'elite') && ctx.lockedGuns && ctx.lockedGuns.length && rng() < (ctx.source === 'boss' ? 0.6 : 0.25)) {
    return { type: 'weapon', weaponId: ctx.lockedGuns[Math.floor(rng() * ctx.lockedGuns.length)] };
  }

  const hpRatio = ctx.hpRatio ?? 1;
  const weights = { medkit: hpRatio < 0.4 ? 34 : (hpRatio < 0.7 ? 20 : 9) };
  if (owned.length) {
    // Ammo is the most common drop when you carry guns; more so when you are running low.
    const pity = ctx.lowAmmoGun ? 1.8 : 1;
    weights.ammo = 30 * d.ammo * pity * (1 + (ctx.ammoFind || 0));
  }
  for (const [k, v] of Object.entries(POWERUP_WEIGHTS)) weights[k] = v;
  const type = weightedPick(weights, rng);
  if (type === 'ammo') return { type, weaponId: pickAmmoWeapon(ctx, rng) };
  return { type };
}

/** Which gun an ammo box is for: favour the one running low, else any owned gun (AK-47 a bit more often). */
export function pickAmmoWeapon(ctx, rng = Math.random) {
  const owned = ctx.ownedGuns || [];
  if (!owned.length) return 'ak47';
  if (ctx.lowAmmoGun && owned.includes(ctx.lowAmmoGun) && rng() < 0.6) return ctx.lowAmmoGun;
  const weights = {};
  for (const id of owned) weights[id] = id === 'ak47' ? 2 : 1;
  return weightedPick(weights, rng);
}

/** Interval (s) between ammo caches appearing on the ground around the level. */
export function worldAmmoInterval(difficultyId) {
  const d = getDifficulty(difficultyId);
  return 9 / Math.max(0.4, d.ammo);
}

// ---------------------------------------------------------------------------
// Between-wave upgrades: pick 1 of 3 after each cleared wave.
// ---------------------------------------------------------------------------
export const UPGRADES = [
  { id: 'vitality', name: 'IRON LUNGS', desc: '+20 max HP and heal 20', icon: '❤', max: 5 },
  { id: 'swift', name: 'QUICK FEET', desc: '+7% move speed', icon: '👟', max: 4 },
  { id: 'brawler', name: 'BRAWLER', desc: '+15% melee damage', icon: '🏏', max: 5 },
  { id: 'marksman', name: 'MARKSMAN', desc: '+12% gun damage', icon: '🎯', max: 5 },
  { id: 'hands', name: 'FAST HANDS', desc: '-15% reload time', icon: '✋', max: 3 },
  { id: 'mags', name: 'EXTENDED MAGS', desc: '+20% magazine size', icon: '▮', max: 3 },
  { id: 'pouch', name: 'AMMO POUCH', desc: '+30% max reserve ammo', icon: '🎒', max: 3 },
  { id: 'scavenger', name: 'SCAVENGER', desc: '+30% ammo found, more ammo drops', icon: '🔎', max: 3 },
  { id: 'dash', name: 'SLIPPERY', desc: '-15% dash cooldown', icon: '💨', max: 3 },
  { id: 'vamp', name: 'SECOND WIND', desc: 'Heal 2 HP per knockout', icon: '✚', max: 3 },
  { id: 'crit', name: 'LUCKY HITS', desc: '+8% chance of double damage', icon: '★', max: 4 },
  { id: 'armor', name: 'KEVLAR VEST', desc: '-8% damage taken', icon: '🛡', max: 4 },
  { id: 'magnet', name: 'STICKY FINGERS', desc: '+60% pickup reach', icon: '🧲', max: 3 },
  { id: 'focus', name: 'LONG HAUL', desc: '+25% power-up duration', icon: '⏱', max: 3 },
];

export function emptyMods() {
  return {
    maxHpBonus: 0, speedBonus: 0, meleeDmg: 0, gunDmg: 0, reloadCut: 0, magBonus: 0,
    reserveBonus: 0, ammoFind: 0, dashCut: 0, lifesteal: 0, crit: 0, armor: 0,
    reachBonus: 0, buffBonus: 0, ranks: {},
  };
}

export function applyUpgrade(mods, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return mods;
  const rank = mods.ranks[id] || 0;
  if (rank >= up.max) return mods;
  mods.ranks[id] = rank + 1;
  switch (id) {
    case 'vitality': mods.maxHpBonus += 20; break;
    case 'swift': mods.speedBonus += 0.07; break;
    case 'brawler': mods.meleeDmg += 0.15; break;
    case 'marksman': mods.gunDmg += 0.12; break;
    case 'hands': mods.reloadCut += 0.15; break;
    case 'mags': mods.magBonus += 0.20; break;
    case 'pouch': mods.reserveBonus += 0.30; break;
    case 'scavenger': mods.ammoFind += 0.30; break;
    case 'dash': mods.dashCut += 0.15; break;
    case 'vamp': mods.lifesteal += 2; break;
    case 'crit': mods.crit += 0.08; break;
    case 'armor': mods.armor += 0.08; break;
    case 'magnet': mods.reachBonus += 0.60; break;
    case 'focus': mods.buffBonus += 0.25; break;
    default: break;
  }
  return mods;
}

export function rollUpgradeChoices(mods, rng = Math.random, count = 3) {
  const avail = UPGRADES.filter((u) => (mods.ranks[u.id] || 0) < u.max);
  const out = [];
  while (out.length < count && avail.length) {
    const i = Math.floor(rng() * avail.length);
    out.push(avail.splice(i, 1)[0]);
  }
  return out;
}

/** Damage a player takes after armor (never below 35% of the hit). */
export function damageTaken(amount, mods = {}) {
  return amount * Math.max(0.35, 1 - (mods.armor || 0));
}

export function powerupDuration(type, mods = {}) {
  const base = PICKUP_TYPES[type] ? PICKUP_TYPES[type].duration : 0;
  return base * (1 + (mods.buffBonus || 0));
}
