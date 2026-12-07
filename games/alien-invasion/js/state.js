export const EVOLUTIONS = [
  { tier: 1, minLevel: 1, name: { en: 'LARVA', it: 'LARVA' }, scale: 0.92 },
  { tier: 2, minLevel: 2, name: { en: 'STALKER', it: 'PREDATORE' }, scale: 1.08 },
  { tier: 3, minLevel: 4, name: { en: 'RAVAGER', it: 'DEVASTATORE' }, scale: 1.24 },
  { tier: 4, minLevel: 6, name: { en: 'APEX', it: 'APEX' }, scale: 1.40 },
  { tier: 5, minLevel: 9, name: { en: 'LEVIATHAN', it: 'LEVIATANO' }, scale: 1.58 }
];

export const QUESTS = [
  { id: 'q1', target: 5,  type: 'devour', rewardMeat: 40,  rewardDna: 5,
    en: 'Devour 5 crew & digest at Bio-Pod', it: 'Divora 5 umani e torna al Bio-Pod' },
  { id: 'q2', target: 2,  type: 'level',  rewardMeat: 80,  rewardDna: 12,
    en: 'Evolve to Level 2 (unlocks Bio-Reactor)', it: 'Evolvi al Livello 2 (sblocca Bio-Reattore)' },
  { id: 'q3', target: 12, type: 'devour', rewardMeat: 140, rewardDna: 20,
    en: 'Hunt Hazmat & Guards in Sector 2', it: 'Caccia Hazmat e Guardie nel Settore 2' },
  { id: 'q4', target: 4,  type: 'level',  rewardMeat: 220, rewardDna: 35,
    en: 'Reach Level 4 (unlocks Command Deck)', it: 'Raggiungi Livello 4 (sblocca Ponte Comando)' },
  { id: 'q5', target: 1,  type: 'boss',   rewardMeat: 500, rewardDna: 80,
    en: 'Defeat Sector Boss & clear Chapter!', it: 'Sconfiggi il Boss e completa il Capitolo!' }
];

const SAVE_KEY = 'alien_invasion_pwa_v2';

export function createInitialState() {
  return {
    lang: 'en',
    muted: false,
    meat: 25,
    dna: 0,
    ep: 1,
    xp: 0,
    level: 1,
    chapter: 1,
    clearedChapters: [],
    totalDevoured: 0,
    bossKills: 0,
    questIndex: 0,
    questProgress: 0,
    upgrades: {
      damage: 0,
      radius: 0,
      tentacles: 0,
      capacity: 0,
      speed: 0,
      armor: 0,
      drone: 0
    },
    expTree: {},
    evoTree: {}
  };
}

export function loadSave() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      expTree: { ...(parsed.expTree || {}) },
      evoTree: { ...(parsed.evoTree || {}) },
      clearedChapters: Array.isArray(parsed.clearedChapters) ? parsed.clearedChapters : []
    };
  } catch {
    return base;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {}
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}

export function xpForNextLevel(level) {
  return Math.floor(60 * Math.pow(1.45, level - 1));
}

export function getEvolution(level) {
  let evo = EVOLUTIONS[0];
  for (const e of EVOLUTIONS) {
    if (level >= e.minLevel) evo = e;
  }
  return evo;
}

export function computeStats(save) {
  const u = save.upgrades;
  const xt = save.expTree || {};
  const et = save.evoTree || {};
  const evo = getEvolution(save.level);

  let dps = 22 + u.damage * 11 + (save.level - 1) * 4;
  let radius = 4.3 + u.radius * 0.65;
  let tentacles = 2 + u.tentacles;
  let capacity = 10 + u.capacity * 6;
  let speed = 6.8 + u.speed * 0.55;
  let maxHp = 110 + u.armor * 45 + (save.level - 1) * 20;
  let regen = 3.5 + u.armor * 1.5;
  let droneMult = 1.0;
  let ringColor = 0xffffff;

  // EXP Tree modifiers
  const xpMult = 1 + (xt.xp_surge || 0) * 0.20;
  const yieldMult = 1 + (xt.fast_digest || 0) * 0.15;
  const dashCdMax = Math.max(1.2, 3.2 - (xt.dash_master || 0) * 0.5);
  dps *= 1 + (xt.crit_lash || 0) * 0.18;
  const powerupMult = 1 + (xt.powerup_ext || 0) * 0.25;
  const vampHeal = (xt.vampiric_maw || 0) * 8;

  // Evolutionary Tree modifiers
  if (et.pred_fangs) { dps *= 1.30; radius += 1.0; ringColor = 0xff6f91; }
  if (et.pred_apex)  { dps *= 1.40; tentacles += 1; ringColor = 0xff4f7b; }
  if (et.titan_shell) { maxHp += 120; regen += 4; ringColor = 0x7cc8ff; }
  if (et.titan_behemoth) { maxHp += 250; capacity += 18; }
  if (et.hive_wings) { speed += 1.6; radius += 1.2; ringColor = 0xc9a6ff; }
  if (et.hive_overmind) { tentacles += 1; droneMult = 2.0; }

  return {
    dps,
    radius,
    tentacles: Math.min(8, tentacles),
    capacity,
    speed,
    maxHp,
    regen,
    droneLevel: u.drone,
    droneMult,
    xpMult,
    yieldMult,
    dashCdMax,
    powerupMult,
    vampHeal,
    ringColor,
    scale: evo.scale,
    evo
  };
}
