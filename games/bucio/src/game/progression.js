import { store, makeRng } from '../core/utils.js';
import { TIERS } from './hole.js';

/**
 * Progressione locale di BUCIO: XP, livelli, skin del buco e sfide
 * giornaliere. Tutto vive in localStorage (nessuna rete, funziona offline)
 * ed è fatto di funzioni pure più due sole operazioni di salvataggio:
 * `recordRun()` a fine partita e `setSkin()` dal menu.
 *
 * Il piano completo (account, cloud, classifiche) è in PLAN-ACCOUNTS-LIVELLI.md:
 * questa è la Fase 3 lato client, pronta a sincronizzarsi con Supabase.
 */

/* ------------------------------------------------------------- livelli */

/** XP per passare dal livello L a L+1 (curva del piano: 100, 145, 190…). */
export const xpForLevel = (level) => 100 + (Math.max(1, level) - 1) * 45;

/** Da XP totale a livello, XP nel livello e frazione di barra. */
export function levelFromXp(xp) {
  let rest = Math.max(0, Math.round(xp));
  let level = 1;
  let need = xpForLevel(level);
  while (rest >= need && level < 99) {
    rest -= need;
    level++;
    need = xpForLevel(level);
  }
  return { level, xpInto: rest, xpNeed: need, progress: Math.min(1, rest / need) };
}

/** XP guadagnati in una partita (formula del piano, senza bonus sfide). */
export function xpForRun(result) {
  const p = result?.player ?? {};
  const score = Math.max(0, Number(p.score) || 0);
  const maxR = Math.max(1.15, Number(p.maxR) || 1.15);
  const base = Math.round(score / 10) + Math.round((maxR - 1.15) * 10);
  const record = result?.record ? 25 : 0;
  return { base, record, total: base + record };
}

/* --------------------------------------------------------------- skin */

/**
 * Skin del buco: cambiano il colore del bordo, il vortice e l'anello di
 * accrescimento. Le prime due si sbloccano giocando (vedi `minLevel`).
 */
export const SKINS = [
  {
    id: 'classico',
    name: 'Classico',
    minLevel: 1,
    rim: 0x4a3b30,
    accent: 0xffc93c,
    accent2: 0xef7d6b,
    desc: 'Terra smossa e polvere di Portomarina.',
  },
  {
    id: 'oro',
    name: 'Oro',
    minLevel: 2,
    rim: 0xcf9a1c,
    accent: 0xffe27a,
    accent2: 0xff9a3c,
    desc: 'Cintura d’oro massiccio attorno all’orizzonte.',
  },
  {
    id: 'nebulosa',
    name: 'Nebulosa',
    minLevel: 4,
    rim: 0x6a3fa0,
    accent: 0xc08bff,
    accent2: 0x6fd8ff,
    desc: 'Vortici viola e azzurri da spazio profondo.',
  },
  {
    id: 'smeraldo',
    name: 'Smeraldo',
    minLevel: 6,
    rim: 0x2f8f5a,
    accent: 0x8ff0a8,
    accent2: 0x39c7a0,
    desc: 'Accrescimento verde menta, fresco anche d’estate.',
  },
  {
    id: 'fuoco',
    name: 'Fuoco',
    minLevel: 9,
    rim: 0xa83a1e,
    accent: 0xffb04a,
    accent2: 0xff5a2a,
    desc: 'Un anello di brace che non smette di girare.',
  },
  {
    id: 'singolarita',
    name: 'Singolarità',
    minLevel: 12,
    rim: 0x221c46,
    accent: 0xbfe8ff,
    accent2: 0xff7ae0,
    desc: 'Luce quantica ai bordi dell’orizzonte degli eventi.',
  },
];

export const skinById = (id) => SKINS.find((s) => s.id === id) ?? SKINS[0];

/* ----------------------------------------------------- profilo salvato */

const PROFILE_KEY = 'bucio.profile.v1';
const DAILY_KEY = 'bucio.daily.v1';

const EMPTY_PROFILE = {
  xp: 0,
  runs: 0,
  bestScore: 0,
  totalEaten: 0,
  totalKills: 0,
  totalGold: 0,
  bestCombo: 0,
  bestTier: 0,
  lastPlayed: 0,
  skin: 'classico',
};

export function loadProfile() {
  const raw = store.get(PROFILE_KEY, null) ?? {};
  const profile = { ...EMPTY_PROFILE };
  for (const key of Object.keys(EMPTY_PROFILE)) {
    if (key === 'skin') continue;
    const value = Number(raw[key]);
    profile[key] = Number.isFinite(value) && value >= 0 ? value : EMPTY_PROFILE[key];
  }
  profile.skin = typeof raw.skin === 'string' && skinById(raw.skin).id === raw.skin ? raw.skin : 'classico';
  // una skin non ancora sbloccata non può restare selezionata
  const skin = skinById(profile.skin);
  if (levelFromXp(profile.xp).level < skin.minLevel) profile.skin = 'classico';
  return profile;
}

export function saveProfile(profile) {
  store.set(PROFILE_KEY, profile);
  return profile;
}

/** Skin selezionata e sbloccate per il profilo corrente. */
export function skinState(profile = loadProfile()) {
  const level = levelFromXp(profile.xp).level;
  return {
    active: skinById(profile.skin).id,
    skins: SKINS.map((s) => ({ ...s, unlocked: level >= s.minLevel })),
  };
}

/** Cambia skin (solo se sbloccata). Restituisce true se è stata applicata. */
export function setSkin(id, profile = loadProfile()) {
  const skin = SKINS.find((s) => s.id === id);
  if (!skin) return false;
  if (levelFromXp(profile.xp).level < skin.minLevel) return false;
  profile.skin = skin.id;
  saveProfile(profile);
  return true;
}

/* ----------------------------------------------------- sfide giornaliere */

const DAILY_TEMPLATES = [
  {
    id: 'eaten',
    group: 'easy',
    stat: 'eaten',
    mode: 'sum',
    targets: [100, 160, 220],
    text: (n) => `Divora ${n} oggetti`,
  },
  {
    id: 'score',
    group: 'easy',
    stat: 'score',
    mode: 'max',
    targets: [1200, 2000, 3200],
    text: (n) => `Totalizza ${n} punti in una partita`,
  },
  {
    id: 'powers',
    group: 'easy',
    stat: 'powers',
    mode: 'sum',
    targets: [2, 3, 5],
    text: (n) => `Raccogli ${n} potenziamenti`,
  },
  {
    id: 'combo',
    group: 'action',
    stat: 'bestCombo',
    mode: 'max',
    targets: [8, 12, 16],
    text: (n) => `Raggiungi una combo x${n}`,
  },
  {
    id: 'kills',
    group: 'action',
    stat: 'kills',
    mode: 'sum',
    targets: [1, 2, 3],
    text: (n) => (n === 1 ? 'Divora un rivale' : `Divora ${n} rivali`),
  },
  {
    id: 'gold',
    group: 'action',
    stat: 'gold',
    mode: 'sum',
    targets: [1, 2, 3],
    text: (n) => (n === 1 ? 'Cattura un tesoro dorato' : `Cattura ${n} tesori dorati`),
  },
  {
    id: 'tier',
    group: 'action',
    stat: 'tier',
    mode: 'max',
    targets: [2, 3, 4],
    text: (n) => `Crescita: raggiungi il livello ${TIERS[n]?.name ?? n}`,
  },
  {
    id: 'win',
    group: 'action',
    stat: 'wins',
    mode: 'sum',
    targets: [1, 1, 2],
    text: (n) => (n === 1 ? 'Vinci una partita' : `Vinci ${n} partite`),
  },
];

/** Chiave locale del giorno (AAAA-MM-GG), usata come seed delle sfide. */
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDay(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Le tre sfide del giorno: deterministiche a partire dalla data. */
export function dailyMissions(key = dayKey()) {
  const rng = makeRng(hashDay(key));
  const easy = DAILY_TEMPLATES.filter((t) => t.group === 'easy');
  const action = DAILY_TEMPLATES.filter((t) => t.group === 'action');
  const picked = [rng.pick(easy)];
  let second = rng.pick(action);
  while (picked.includes(second)) second = rng.pick(action);
  picked.push(second);
  let third = rng.pick(action);
  while (picked.includes(third)) third = rng.pick(action);
  picked.push(third);
  return picked.map((t) => {
    const tier = rng.int(0, t.targets.length - 1);
    const target = t.targets[tier];
    return {
      id: `${t.id}`,
      stat: t.stat,
      mode: t.mode,
      target,
      xp: 15 + tier * 5,
      text: t.text(target),
    };
  });
}

export function loadDaily(key = dayKey()) {
  const raw = store.get(DAILY_KEY, null);
  if (!raw || raw.date !== key || typeof raw.progress !== 'object') {
    return { date: key, progress: {}, done: {} };
  }
  return { date: key, progress: { ...raw.progress }, done: { ...raw.done } };
}

export function missionState(key = dayKey()) {
  const saved = loadDaily(key);
  return dailyMissions(key).map((m) => {
    const value = Math.min(m.target, Number(saved.progress[m.id]) || 0);
    const done = Boolean(saved.done[m.id]) || value >= m.target;
    return { ...m, value, done };
  });
}

function statOf(mission, result) {
  const p = result?.player ?? {};
  if (mission.stat === 'wins') {
    return p.place === 1 && !p.out ? 1 : 0;
  }
  return Math.max(0, Number(p[mission.stat]) || 0);
}

export function emptySummary(profile = loadProfile()) {
  const level = levelFromXp(profile.xp);
  return {
    xp: { base: 0, record: 0, missions: 0, total: 0 },
    levelBefore: level.level,
    levelAfter: level.level,
    leveledUp: false,
    unlocked: [],
    missions: missionState().map((m) => ({ ...m, justCompleted: false })),
    profile,
  };
}

/**
 * Registra una partita: aggiorna statistiche, XP, sfide del giorno e skin
 * sbloccate. `result` è l'oggetto passato a `onEnd` dal regista, più
 * eventualmente `record: true` se è un nuovo record.
 */
export function recordRun(result, { key = dayKey(), now = new Date() } = {}) {
  const profile = loadProfile();
  const before = levelFromXp(profile.xp);
  const p = result?.player ?? {};

  // sfide: prima le vecchie, poi aggiorna le statistiche del giorno
  const missions = dailyMissions(key);
  const saved = loadDaily(key);
  let bonus = 0;
  const detailed = missions.map((m) => {
    const beforeValue = Math.min(m.target, Number(saved.progress[m.id]) || 0);
    const wasDone = Boolean(saved.done[m.id]) || beforeValue >= m.target;
    const raw = statOf(m, result);
    const afterValue =
      m.mode === 'sum'
        ? Math.min(m.target, beforeValue + raw)
        : Math.min(m.target, Math.max(beforeValue, raw));
    const done = wasDone || afterValue >= m.target;
    const justCompleted = !wasDone && done;
    if (justCompleted) bonus += m.xp;
    saved.progress[m.id] = afterValue;
    if (done) saved.done[m.id] = true;
    return { ...m, value: afterValue, done, justCompleted };
  });
  saved.date = key;
  store.set(DAILY_KEY, saved);

  const xp = xpForRun(result);
  const gained = xp.base + xp.record + bonus;
  profile.xp += gained;
  profile.runs += 1;
  profile.bestScore = Math.max(profile.bestScore, Math.round(Number(p.score) || 0));
  profile.totalEaten += Math.round(Number(p.eaten) || 0);
  profile.totalKills += Math.round(Number(p.kills) || 0);
  profile.totalGold += Math.round(Number(p.gold) || 0);
  profile.bestCombo = Math.max(profile.bestCombo, Math.round(Number(p.bestCombo) || 0));
  profile.bestTier = Math.max(profile.bestTier, Math.round(Number(p.tier) || 0));
  profile.lastPlayed = now.getTime ? now.getTime() : Date.now();

  const after = levelFromXp(profile.xp);
  const unlocked = SKINS.filter((s) => s.minLevel > before.level && s.minLevel <= after.level);
  saveProfile(profile);

  return {
    xp: { base: xp.base, record: xp.record, missions: bonus, total: gained },
    levelBefore: before.level,
    levelAfter: after.level,
    leveledUp: after.level > before.level,
    unlocked,
    missions: detailed,
    profile,
  };
}

/** Solo per i test: azzera i salvataggi di progressione. */
export function resetProgression() {
  store.set(PROFILE_KEY, { ...EMPTY_PROFILE });
  store.set(DAILY_KEY, { date: '', progress: {}, done: {} });
}
