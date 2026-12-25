/* Miraggio Hotel — stato di gioco (versione 2). Nessun DOM. */
import { GUEST_ORDER } from '../content/guests.js';

export const SAVE_VERSION = 2;
export const START_COINS = 40;

export function freshGuest() {
  return { pts: 0, hearts: 0, mem: [], talkDay: '', giftDay: '', emoteDay: '', momentDay: '', said: [], levelSeen: [] };
}

export function freshState(now = Date.now()) {
  const guests = {};
  for (const id of GUEST_ORDER) guests[id] = freshGuest();
  return {
    v: SAVE_VERSION,
    created: now,
    lastPlayed: now,
    nick: '',
    look: { skin: '#f2c9a0', hair: '#4a2a14', hairStyle: 'short', top: '#ff5d9e', pants: '#3a2a8f', acc: 'none' },
    room: 'atrio',
    pos: null,
    coins: START_COINS,
    earned: 0,
    owned: { hair: ['short'], acc: ['none'], furniture: { letto: 1 } },
    gifts: {},
    camera: [{ id: 'letto', c: 0, r: 0, dir: 0 }],
    cameraName: 'La mia camera',
    friendRooms: [],
    clock: { day: 1, phase: 2, t: 0 },
    guests,
    story: { chapter: 1, flags: {}, counters: {}, choices: {}, seen: {}, ending: null, mem: {}, resting: null },
    wishes: {},
    changes: {},
    collected: {},
    tapped: {},
    visited: { atrio: 1 },
    visitDays: {},
    games: { memoria: { best: 0, plays: 0 }, gabbiani: { best: 0, plays: 0 }, ritmo: { best: 0, plays: 0 } },
    playsToday: { day: '', n: 0 },
    diary: [],
    badges: {},
    tutorial: { step: 0, done: false },
    settings: { sound: true, music: true, motion: 'auto', quality: 'auto' },
    legacy: null
  };
}

/* Riempie i campi mancanti (salvataggi parziali o di versioni intermedie). */
export function normalize(s, now = Date.now()) {
  const base = freshState(now);
  const out = { ...base, ...s };
  for (const k of ['look', 'owned', 'clock', 'story', 'games', 'settings', 'tutorial', 'playsToday']) {
    out[k] = { ...base[k], ...(s && typeof s[k] === 'object' ? s[k] : {}) };
  }
  out.story = { ...base.story, ...out.story };
  for (const k of ['flags', 'counters', 'choices', 'seen', 'mem']) if (!out.story[k] || typeof out.story[k] !== 'object') out.story[k] = {};
  for (const g of Object.keys(base.games)) out.games[g] = { ...base.games[g], ...(out.games[g] || {}) };
  out.guests = { ...base.guests };
  for (const id of GUEST_ORDER) out.guests[id] = { ...freshGuest(), ...((s && s.guests && s.guests[id]) || {}) };
  for (const k of ['wishes', 'changes', 'collected', 'tapped', 'visited', 'visitDays', 'gifts', 'badges']) {
    if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {};
  }
  if (!Array.isArray(out.camera)) out.camera = base.camera;
  if (!Array.isArray(out.diary)) out.diary = [];
  if (!Array.isArray(out.friendRooms)) out.friendRooms = [];
  if (!Array.isArray(out.owned.hair)) out.owned.hair = ['short'];
  if (!Array.isArray(out.owned.acc)) out.owned.acc = ['none'];
  if (!out.owned.furniture || typeof out.owned.furniture !== 'object') out.owned.furniture = { letto: 1 };
  if (!Number.isFinite(out.coins) || out.coins < 0) out.coins = 0;
  out.v = SAVE_VERSION;
  return out;
}

export function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
