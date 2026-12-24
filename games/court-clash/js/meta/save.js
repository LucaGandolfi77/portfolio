/* Versioned save. v4 is the original-content rework; v1-v3 (NBA card version) are migrated, never lost silently. */

import { STARTER_DECK, STARTER_OWNED, CARD_BY_ID } from '../data/cards.js';
import { START_COINS } from './economy.js';

export const KEY = 'pf.courtclash.v4';
export const LEGACY_KEYS = ['pf.courtclash.v3', 'pf.courtclash.v2', 'pf.courtclash.v1'];
export const VERSION = 4;

export function defaults(lang = 'it') {
  return {
    version: VERSION,
    coins: START_COINS, trophies: 0, bestTrophies: 0,
    owned: Object.fromEntries(STARTER_OWNED.map(id => [id, { level: 1, xp: 0 }])),
    deck: STARTER_DECK.slice(),
    drafts: 0, draftOffer: null, draftCount: 0,
    roadClaimed: [],
    seasonKey: null, season: { plays: 0, wins: 0, fires: 0, claimed: [] }, seasonHistory: [],
    stats: { matches: 0, wins: 0, losses: 0, draws: 0, points: 0, fires: 0, streak: 0, bestStreak: 0, coinsEarned: 0, coinsSpent: 0, staked: 0, stakeNet: 0, stakeCount: 0, leagueNet: 0 },
    history: [],
    league: null,
    opponentIndex: 0,
    settings: { lang, sfx: 0.8, music: 0.5, staking: true, difficulty: 'normale', reduceMotion: false, stakeIntroSeen: false },
    tutorial: { done: false },
    migratedFrom: null,
    pendingMatch: null
  };
}

/** Accepts any parsed v1/v2/v3 object of the old NBA version. */
export function migrateLegacy(old, lang) {
  const s = defaults(old?.settings?.lang || lang || 'it');
  if (!old || typeof old !== 'object') return s;
  const oldCoins = Number(old.wallet?.coins ?? old.coins ?? 0) || 0;
  const oldTrophies = Number(old.trophies ?? 0) || 0;
  const cards = old.collection && typeof old.collection === 'object' ? Object.keys(old.collection).length : 0;
  s.coins = Math.max(START_COINS, Math.min(3000, Math.round(oldCoins)));
  s.trophies = Math.max(0, Math.min(1200, Math.round(oldTrophies)));
  s.bestTrophies = s.trophies;
  s.drafts = 1 + Math.min(3, Math.floor(cards / 25));
  const st = old.stats || {};
  s.stats.matches = Number(st.matches) || 0; s.stats.wins = Number(st.wins) || 0; s.stats.losses = Number(st.losses) || 0;
  s.stats.bestStreak = Number(st.bestStreak) || 0;
  // Road rewards below the carried trophies are NOT pre-claimed: they are granted on the first match, as compensation for the old cards.
  s.migratedFrom = { version: Number(old.version) || 1, coins: oldCoins, trophies: oldTrophies, cards };
  if (old.settings) { s.settings.sfx = old.settings.sound === false ? 0 : 0.8; }
  s.tutorial.done = false; // the game is new: show the tutorial once
  return s;
}

export function sanitize(s) {
  const d = defaults(s?.settings?.lang);
  const out = { ...d, ...s, settings: { ...d.settings, ...(s?.settings || {}) }, stats: { ...d.stats, ...(s?.stats || {}) }, season: { ...d.season, ...(s?.season || {}) }, tutorial: { ...d.tutorial, ...(s?.tutorial || {}) } };
  out.owned = {};
  for (const [id, o] of Object.entries(s?.owned || d.owned)) if (CARD_BY_ID[id]) out.owned[id] = { level: Math.max(1, Math.min(9, o.level | 0 || 1)), xp: Math.max(0, o.xp | 0) };
  for (const id of STARTER_OWNED) if (!out.owned[id]) out.owned[id] = { level: 1, xp: 0 };
  out.deck = (Array.isArray(s?.deck) ? s.deck : d.deck).filter(id => out.owned[id]);
  for (const id of Object.keys(out.owned)) { if (out.deck.length >= 8) break; if (!out.deck.includes(id)) out.deck.push(id); }
  out.deck = [...new Set(out.deck)].slice(0, 8);
  out.coins = Math.max(0, Math.round(Number(out.coins) || 0));
  out.trophies = Math.max(0, Math.round(Number(out.trophies) || 0));
  out.history = Array.isArray(out.history) ? out.history.slice(0, 30) : [];
  out.version = VERSION;
  return out;
}

export function load(storage = globalThis.localStorage, lang) {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    for (const k of LEGACY_KEYS) {
      const old = storage?.getItem(k);
      if (old) { const s = migrateLegacy(JSON.parse(old), lang); save(s, storage); return s; }
    }
  } catch { /* corrupted save: start fresh but keep the old key untouched */ }
  return defaults(lang);
}

export function save(state, storage = globalThis.localStorage) {
  try { storage?.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export function wipe(storage = globalThis.localStorage) {
  try { storage?.removeItem(KEY); for (const k of LEGACY_KEYS) storage?.removeItem(k); } catch { /* ignore */ }
}
