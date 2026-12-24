// Profile persistence with migration from Aetherstorm: Dominion 0.x.
// Storage is injected so the logic runs in Node tests.
import { NIGHTS, SHOP } from './data.js';

export const SAVE_KEY = 'aetherstorm_stormweaver_v1';
export const OLD_KEY = 'aetherstorm_dominion_profile_v2';
export const SAVE_VERSION = 1;

export function defaultProfile() {
  return {
    v: SAVE_VERSION,
    lang: null,
    difficulty: 'wind',
    unlocked: 1,                       // nights available in the campaign
    stars: Array(NIGHTS.length).fill(0),
    sparks: 0,
    perks: [],
    seenIntro: false,
    finished: false,
    endlessBest: 0,
    daily: { date: 0, best: 0 },
    stats: { kills: 0, strikes: 0, moves: 0, nights: 0, losses: 0 },
    settings: { quality: 'auto', reducedMotion: null, master: 0.8, music: 0.6, sfx: 0.9, haptics: true, hints: true },
    veteran: null,                     // filled when migrating an old Dominion profile
  };
}

function safeParse(raw) {
  try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

function sanitize(p) {
  const d = defaultProfile();
  const out = { ...d, ...p, settings: { ...d.settings, ...(p.settings || {}) }, stats: { ...d.stats, ...(p.stats || {}) }, daily: { ...d.daily, ...(p.daily || {}) } };
  out.stars = Array.from({ length: NIGHTS.length }, (_, i) => Math.max(0, Math.min(3, Number(out.stars?.[i]) || 0)));
  out.unlocked = Math.max(1, Math.min(NIGHTS.length, Number(out.unlocked) || 1));
  out.sparks = Math.max(0, Number(out.sparks) || 0);
  const shopIds = new Set(SHOP.map((s) => s.id));
  out.perks = Array.isArray(out.perks) ? out.perks.filter((x) => shopIds.has(x)) : [];
  if (!['breeze', 'wind', 'tempest', 'maelstrom'].includes(out.difficulty)) out.difficulty = 'wind';
  out.v = SAVE_VERSION;
  return out;
}

// Old Dominion profile → veteran bonus. Its battles, factions and campaign
// sectors have no counterpart in the new game, so only the record survives.
export function migrateDominion(old) {
  const p = defaultProfile();
  if (old.lang === 'it' || old.lang === 'en') p.lang = old.lang;
  const wins = Math.max(0, Number(old.wins) || 0);
  const losses = Math.max(0, Number(old.losses) || 0);
  const syncKills = Math.max(0, Number(old.totalSyncKills) || 0);
  p.veteran = { wins, losses, syncKills };
  p.sparks = Math.min(20, 3 + wins * 2);
  return p;
}

export function loadProfile(storage) {
  let raw = null;
  try { raw = storage.getItem(SAVE_KEY); } catch { /* blocked storage */ }
  const cur = raw && safeParse(raw);
  if (cur) return sanitize(cur);
  let oldRaw = null;
  try { oldRaw = storage.getItem(OLD_KEY); } catch { /* ignore */ }
  const old = oldRaw && safeParse(oldRaw);
  const p = old ? migrateDominion(old) : defaultProfile();
  saveProfile(storage, p);   // write the new key first; the old one is left untouched
  return p;
}

export function saveProfile(storage, p) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(p)); return true; } catch { return false; }
}

// Rewards for finishing a night.
export function nightReward(nightIndex, stars, diffSparks) {
  return Math.round((4 + nightIndex * 1.5) * (0.6 + stars * 0.2) * diffSparks);
}

export function glyphTierFor(p) {
  return p.unlocked > 6 ? 2 : p.unlocked > 3 ? 1 : 0;
}

export function buy(p, id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item || p.perks.includes(id) || p.sparks < item.cost) return false;
  if (item.needs && !p.perks.includes(item.needs)) return false;
  p.sparks -= item.cost;
  p.perks.push(id);
  return true;
}

export function perkBonuses(perks) {
  return {
    beaconBonus: (perks.includes('heart1') ? 4 : 0) + (perks.includes('heart2') ? 6 : 0),
    startCharge: 3 + (perks.includes('charge1') ? 2 : 0) + (perks.includes('charge2') ? 3 : 0),
    rerolls: perks.includes('reroll') ? 1 : 0,
  };
}
