/* Arena Royale 2 — missions, daily challenge and XP progression (pure rules) */
import { hashSeed, seeded } from './rng.js';

export const MISSIONS = [
  {
    id: 'first-blood', icon: '🩸', xp: 150, skin: null,
    title: { en: 'First Blood', it: 'Primo Sangue' },
    desc: { en: 'Warm up the arena.', it: 'Scalda l’arena.' },
    objectives: [{ id: 'kills', target: 3, label: { en: 'Eliminate 3 enemies', it: 'Elimina 3 nemici' }, match: e => e.type === 'kill' }]
  },
  {
    id: 'collector', icon: '🎒', xp: 150, skin: null,
    title: { en: 'Collector', it: 'Collezionista' },
    desc: { en: 'Try every toy in the sandbox.', it: 'Prova ogni giocattolo dell’arena.' },
    objectives: [{ id: 'picks', target: 5, label: { en: 'Pick up 5 weapons', it: 'Raccogli 5 armi' }, match: e => e.type === 'pickupWeapon' }]
  },
  {
    id: 'demolition', icon: '🔨', xp: 180, skin: null,
    title: { en: 'Demolition Crew', it: 'Squadra Demolizioni' },
    desc: { en: 'Break every crate you find.', it: 'Spacca ogni cassa che trovi.' },
    objectives: [{ id: 'crates', target: 8, label: { en: 'Destroy 8 crates', it: 'Distruggi 8 casse' }, match: e => e.type === 'crateBreak' }]
  },
  {
    id: 'sharpshooter', icon: '🎯', xp: 220, skin: null,
    title: { en: 'Sharpshooter', it: 'Tiratore Scelto' },
    desc: { en: 'Long-range eliminations only.', it: 'Eliminazioni solo a lunga distanza.' },
    objectives: [{ id: 'long', target: 3, label: { en: '3 kills with long-range weapons', it: '3 eliminazioni con armi a lunga distanza' }, match: e => e.type === 'kill' && e.longRange }]
  },
  {
    id: 'storm-rider', icon: '🌪️', xp: 220, skin: 'crimson',
    title: { en: 'Storm Rider', it: 'Cavaliere della Tempesta' },
    desc: { en: 'Dance inside the closing circle.', it: 'Balla dentro il cerchio che si chiude.' },
    objectives: [{ id: 'phases', target: 3, label: { en: 'Survive 3 storm phases', it: 'Sopravvivi a 3 fasi della tempesta' }, match: e => e.type === 'stormSurvived' }]
  },
  {
    id: 'captain-slayer', icon: '👑', xp: 350, skin: 'shadow',
    title: { en: 'Captain Slayer', it: 'Ammazzacapitano' },
    desc: { en: 'The Captain only appears on Hard and Legend.', it: 'Il Capitano appare solo a Difficile e Leggenda.' },
    objectives: [{ id: 'boss', target: 1, label: { en: 'Defeat the Arena Captain', it: 'Sconfiggi il Capitano dell’Arena' }, match: e => e.type === 'bossKill' }]
  },
  {
    id: 'legend-trial', icon: '⚡', xp: 300, skin: null,
    title: { en: 'Legend Trial', it: 'Prova della Leggenda' },
    desc: { en: 'Use the hidden Legend power and win.', it: 'Usa il potere segreto Leggenda e vinci.' },
    objectives: [{ id: 'legendWin', target: 1, label: { en: 'Win with Legend Mode active', it: 'Vinci con la Modalità Leggenda attiva' }, match: e => e.type === 'win' && e.legendUsed }]
  },
  {
    id: 'secret-hunter', icon: '🕵️', xp: 300, skin: null,
    title: { en: 'Secret Hunter', it: 'Cacciatore di Segreti' },
    desc: { en: 'The arena hides more than loot.', it: 'L’arena nasconde più del loot.' },
    objectives: [{ id: 'secrets', target: 2, label: { en: 'Discover 2 secrets', it: 'Scopri 2 segreti' }, match: e => e.type === 'secret' }]
  },
  {
    id: 'hard-victory', icon: '🟠', xp: 400, skin: null,
    title: { en: 'Hard Victory', it: 'Vittoria Difficile' },
    desc: { en: 'Win on Hard or Legend.', it: 'Vinci a Difficile o Leggenda.' },
    objectives: [{ id: 'hardWin', target: 1, label: { en: 'Win on Hard or Legend', it: 'Vinci a Difficile o Leggenda' }, match: e => e.type === 'win' && (e.difficulty === 'hard' || e.difficulty === 'legend') }]
  },
  {
    id: 'arena-master', icon: '🏆', xp: 600, skin: null,
    title: { en: 'Arena Master', it: 'Maestro dell’Arena' },
    desc: { en: 'Only the boldest survive Legend.', it: 'Solo i più audaci sopravvivono a Leggenda.' },
    objectives: [{ id: 'legendWin', target: 1, label: { en: 'Win on Legend difficulty', it: 'Vinci a difficoltà Leggenda' }, match: e => e.type === 'win' && e.difficulty === 'legend' }]
  }
];
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map(m => [m.id, m]));

export const DAILY_POOL = [
  { id: 'daily-kills', icon: '💀', xp: 100, title: { en: 'Daily Hunt', it: 'Caccia Quotidiana' }, desc: { en: 'Eliminate 4 enemies today.', it: 'Elimina 4 nemici oggi.' }, event: 'kill', target: 4 },
  { id: 'daily-crates', icon: '📦', xp: 100, title: { en: 'Daily Smash', it: 'Spacca Quotidiano' }, desc: { en: 'Destroy 5 crates today.', it: 'Distruggi 5 casse oggi.' }, event: 'crateBreak', target: 5 },
  { id: 'daily-pickups', icon: '🎒', xp: 100, title: { en: 'Daily Shopper', it: 'Shopping Quotidiano' }, desc: { en: 'Pick up 4 weapons today.', it: 'Raccogli 4 armi oggi.' }, event: 'pickupWeapon', target: 4 },
  { id: 'daily-storm', icon: '🌪️', xp: 120, title: { en: 'Daily Storm', it: 'Tempesta Quotidiana' }, desc: { en: 'Survive 2 storm phases today.', it: 'Sopravvivi a 2 fasi della tempesta oggi.' }, event: 'stormSurvived', target: 2 }
];

export const XP_LEVELS = [0, 150, 400, 800, 1400, 2200, 3300, 4700, 6500, 9000, 12000, 16000, 21000, 28000];

export function levelForXp(xp) {
  const value = Math.max(0, Number(xp) || 0);
  let level = 1;
  for (let i = 0; i < XP_LEVELS.length; i++) if (value >= XP_LEVELS[i]) level = i + 1;
  return level;
}

export function xpProgress(xp) {
  const value = Math.max(0, Number(xp) || 0);
  const level = levelForXp(value);
  const current = XP_LEVELS[level - 1] || 0;
  const next = XP_LEVELS[level] ?? null;
  return {
    level, current, next,
    ratio: next == null ? 1 : Math.max(0, Math.min(1, (value - current) / (next - current))),
    into: value - current,
    needed: next == null ? 0 : next - value
  };
}

export function createMissionsState() {
  const out = {};
  for (const mission of MISSIONS) {
    const counters = {};
    for (const objective of mission.objectives) counters[objective.id] = 0;
    out[mission.id] = { counters, done: false };
  }
  return out;
}

export function sanitizeMissionsState(raw) {
  const fresh = createMissionsState();
  if (!raw || typeof raw !== 'object') return fresh;
  for (const mission of MISSIONS) {
    const entry = raw[mission.id];
    if (!entry || typeof entry !== 'object') continue;
    const target = fresh[mission.id];
    for (const objective of mission.objectives) {
      const n = Number(entry.counters && entry.counters[objective.id]);
      target.counters[objective.id] = Number.isFinite(n) ? Math.min(objective.target, Math.max(0, Math.floor(n))) : 0;
    }
    target.done = !!entry.done || mission.objectives.every(o => target.counters[o.id] >= o.target);
  }
  return fresh;
}

export function missionProgress(mission, progress) {
  const entry = progress && progress[mission.id];
  const counters = (entry && entry.counters) || {};
  const objectives = mission.objectives.map(o => ({
    ...o,
    count: Math.min(o.target, Math.max(0, Number(counters[o.id]) || 0))
  }));
  const done = !!(entry && entry.done) || objectives.every(o => o.count >= o.target);
  const targetTotal = objectives.reduce((sum, o) => sum + o.target, 0);
  const currentTotal = objectives.reduce((sum, o) => sum + o.count, 0);
  return { mission, objectives, done, ratio: targetTotal ? currentTotal / targetTotal : 1 };
}

export function applyMissionEvent(progress, event) {
  const completed = [];
  if (!progress) return completed;
  for (const mission of MISSIONS) {
    const entry = progress[mission.id] || (progress[mission.id] = { counters: {}, done: false });
    if (entry.done) continue;
    let changed = false;
    for (const objective of mission.objectives) {
      const current = Number(entry.counters[objective.id]) || 0;
      if (current >= objective.target) continue;
      if (objective.match(event)) {
        entry.counters[objective.id] = Math.min(objective.target, current + 1);
        changed = true;
      }
    }
    if (changed && mission.objectives.every(o => (Number(entry.counters[o.id]) || 0) >= o.target)) {
      entry.done = true;
      completed.push(mission);
    }
  }
  return completed;
}

export function firstIncompleteMission(progress, activeId) {
  if (activeId && MISSION_BY_ID[activeId] && !(progress[activeId] && progress[activeId].done)) return activeId;
  const next = MISSIONS.find(m => !(progress[m.id] && progress[m.id].done));
  return next ? next.id : MISSIONS[MISSIONS.length - 1].id;
}

export function completedMissionCount(progress) {
  return MISSIONS.filter(m => progress && progress[m.id] && progress[m.id].done).length;
}

export function dailyFor(dateStr) {
  const rng = seeded(hashSeed('ar2-daily|' + dateStr));
  const index = Math.floor(rng() * DAILY_POOL.length) % DAILY_POOL.length;
  return DAILY_POOL[index];
}

export function normalizeDaily(raw, dateStr) {
  const template = dailyFor(dateStr);
  const base = { date: dateStr, missionId: template.id, count: 0, done: false };
  if (!raw || typeof raw !== 'object' || raw.date !== dateStr || raw.missionId !== template.id) return base;
  return {
    date: dateStr,
    missionId: template.id,
    count: Math.min(template.target, Math.max(0, Math.floor(Number(raw.count) || 0))),
    done: !!raw.done || (Number(raw.count) || 0) >= template.target
  };
}

export function dailyTemplate(missionId) {
  return DAILY_POOL.find(m => m.id === missionId) || DAILY_POOL[0];
}

export function applyDailyEvent(daily, dateStr, event) {
  const current = normalizeDaily(daily, dateStr);
  if (current.done) return { daily: current, completed: false };
  const template = dailyTemplate(current.missionId);
  if (event.type !== template.event) return { daily: current, completed: false };
  current.count = Math.min(template.target, current.count + 1);
  if (current.count >= template.target) {
    current.done = true;
    return { daily: current, completed: true, template };
  }
  return { daily: current, completed: false };
}
