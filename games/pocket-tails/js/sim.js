/* Pocket Tails: the simulation. Pure functions on plain objects (no DOM, no three.js), so everything here runs under `node --test`.
   Pets never die: when neglected they get sulky, and a bit of food, water or a cuddle brings them round. */
import { rollTraits, decayMult, bondMult, tickBuff, gameMult, eventMult, shopDiscount, seasonOf, inSeasonNow, applyBuff, DISHES, mixHex } from './life.js';
import {
  NEEDS, DECAY, SLEEP_GAIN, WEIGHTS, FOODS, WATER, TOYS, TRICKS, TRICK_XP, MAX_TRICK_LEVEL, BOND_LEVELS, MAX_BOND_LEVEL,
  STARTING_COINS, MAX_PETS, breedById, catalog, freeItems, DECOR, WEAR, TREAT, GAMES, tricksFor,
} from './data.js';

export const SAVE_VERSION = 2;
export const clamp = (v, a = 0, b = 100) => (v < a ? a : v > b ? b : v);
export const HOUR = 3600 * 1000;
export const MAX_AWAY_HOURS = 16;       // time away beyond this does not count: coming back is never a punishment

/* Small seedable RNG (mulberry32) so tests are deterministic. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.seed = () => a;
  return f;
}

/* ---- Pets -------------------------------------------------------------------------------------------------------------------- */
let idCounter = 0;
export function newPet({ species, breed, name, coat = null, now = Date.now(), id = null, traits = null, parents = null }) {
  const b = breedById(species, breed);
  const pid = id || `p${now.toString(36)}${(idCounter++).toString(36)}`;
  return {
    id: pid, traits: Array.isArray(traits) && traits.length ? traits.slice(0, 2) : rollTraits(pid), buff: null, parents: parents ? parents.slice(0, 2) : null,
    species, breed: b.id, name: String(name || (species === 'dog' ? 'Pup' : 'Kit')).slice(0, 12),
    coat: { base: (coat && coat.base) || b.coat.base, patch: (coat && coat.patch) || b.coat.patch, pattern: coat && Number.isInteger(coat.pattern) ? coat.pattern : null, cream: (coat && coat.cream) || null },
    wear: { collar: species === 'dog' ? 'collar_red' : null, hat: null, face: null },
    hunger: 70, thirst: 70, clean: 85, energy: 85, fun: 60,
    bond: 0, happiness: 70, sleeping: false, foam: 0,
    tricks: {},                      // id -> xp
    stats: { fed: 0, petted: 0, bathed: 0, brushed: 0, played: 0, walks: 0, tricksDone: 0 },
    adopted: now, updated: now,
  };
}

/* ---- Time -------------------------------------------------------------------------------------------------------------------- */
/** Advances needs by `hours`. A sleeping pet recovers energy and loses needs more slowly. Returns the pet. */
export function tick(pet, hours, { night = false } = {}) {
  if (hours <= 0) return pet;
  const slow = pet.sleeping ? 0.35 : 1;
  for (const n of NEEDS) {
    if (n === 'energy') continue;
    pet[n] = clamp(pet[n] - DECAY[n] * hours * slow * decayMult(pet, n) * (n === 'fun' && night ? 0.5 : 1));
  }
  if (pet.sleeping) {
    pet.energy = clamp(pet.energy + SLEEP_GAIN * hours);
    if (pet.energy >= 99.5) pet.sleeping = false;
  } else pet.energy = clamp(pet.energy - DECAY.energy * hours * decayMult(pet, 'energy'));
  tickBuff(pet, hours);
  const target = score(pet);
  // happiness follows the needs slowly (half-life of a bit under an hour), so one meal never flips the mood and one miss never ruins it
  const k = 1 - Math.pow(0.5, hours / 0.8);
  pet.happiness = clamp(pet.happiness + (target - pet.happiness) * k);
  return pet;
}

/** Catch-up when the game opens again: capped, and a sleeping pet that slept long enough wakes up rested. */
export function catchUp(pet, now, opts = {}) {
  const hours = Math.min(MAX_AWAY_HOURS, Math.max(0, (now - pet.updated) / HOUR));
  const before = { hunger: pet.hunger, thirst: pet.thirst, clean: pet.clean, energy: pet.energy, fun: pet.fun };
  // simulate in 30 minute slices so the sleeping/waking logic is respected
  let left = hours;
  while (left > 1e-6) { const d = Math.min(0.5, left); tick(pet, d, opts); left -= d; }
  pet.updated = now;
  const delta = {};
  for (const n of NEEDS) delta[n] = Math.round(pet[n] - before[n]);
  return { hours, delta };
}

export function score(pet) {
  let s = 0;
  for (const n of NEEDS) s += WEIGHTS[n] * pet[n];
  return clamp(s + Math.min(8, bondLevel(pet.bond)));       // a loved pet is a little more forgiving
}

export function lowest(pet, skipEnergy = false) {
  let k = null, v = 101;
  for (const n of NEEDS) { if (skipEnergy && n === 'energy') continue; if (pet[n] < v) { v = pet[n]; k = n; } }
  return { need: k, value: v };
}

/** The mood the pet shows: a key for the animation and the thought bubble, plus a 0..1 energy of smiling. */
export function mood(pet) {
  const low = lowest(pet, true);
  const s = pet.happiness;
  if (pet.sleeping) return { key: 'asleep', need: null, score: s };
  if (low.value < 14 || s < 24) return { key: 'sulky', need: low.need, score: s };
  if (pet.energy < 12) return { key: 'sleepy', need: 'energy', score: s };
  if (low.value < 35) return { key: 'wants', need: low.need, score: s };
  if (s >= 85) return { key: 'ecstatic', need: null, score: s };
  if (s >= 62) return { key: 'happy', need: null, score: s };
  return { key: 'content', need: null, score: s };
}

/* ---- Bond -------------------------------------------------------------------------------------------------------------------- */
export function bondLevel(bond) {
  let l = 0;
  for (let i = 0; i < BOND_LEVELS.length; i++) if (bond >= BOND_LEVELS[i]) l = i + 1;
  return Math.max(1, Math.min(MAX_BOND_LEVEL, l));
}
export function bondProgress(bond) {
  const l = bondLevel(bond);
  if (l >= MAX_BOND_LEVEL) return 1;
  const a = BOND_LEVELS[l - 1], b = BOND_LEVELS[l];
  return clamp((bond - a) / (b - a), 0, 1);
}
/** Adds bond; returns true when that made the level go up. */
export function addBond(pet, amount) {
  const before = bondLevel(pet.bond);
  pet.bond = Math.min(BOND_LEVELS[MAX_BOND_LEVEL - 1] + 200, pet.bond + amount * (pet.happiness < 25 ? 0.5 : 1));
  return bondLevel(pet.bond) > before;
}

/* ---- Care actions ------------------------------------------------------------------------------------------------------------ */
export function feed(pet, foodId) {
  const f = FOODS[foodId] || DISHES[foodId];
  if (!f) return null;
  if (pet.hunger > 97 && !(f.thirst || f.energy)) return { refused: true };
  if (pet.hunger > 97 && f.hunger > 0 && !(f.thirst > 20 || f.energy > 10)) return { refused: true };
  pet.hunger = clamp(pet.hunger + f.hunger);
  pet.fun = clamp(pet.fun + f.fun);
  if (f.thirst) pet.thirst = clamp(pet.thirst + f.thirst);
  if (f.energy) pet.energy = clamp(pet.energy + f.energy);
  pet.happiness = clamp(pet.happiness + 4 + f.fun * 0.2);
  pet.stats.fed++;
  const up = addBond(pet, f.bond * bondMult(pet, 'feed'));
  let buff = null; if (f.buff) buff = applyBuff(pet, f.buff);
  return { hunger: f.hunger, levelUp: up, buff };
}
export function drink(pet) {
  if (pet.thirst > 97) return { refused: true };
  pet.thirst = clamp(pet.thirst + WATER.amount);
  pet.happiness = clamp(pet.happiness + 2);
  return { levelUp: addBond(pet, WATER.bond) };
}
/** One brushing stroke segment (call repeatedly while the finger moves). `amount` is 0..1 of a full stroke. */
export function brush(pet, amount) {
  pet.clean = clamp(pet.clean + 14 * amount);
  pet.happiness = clamp(pet.happiness + 3 * amount);
  pet.fun = clamp(pet.fun + 2 * amount);
  pet.stats.brushed += amount;
  return { levelUp: addBond(pet, 0.6 * amount * bondMult(pet, 'groom')) };
}
/** Bathing in two phases. lather(): foam grows 0..1. rinse(): foam shrinks; when it reaches 0 after a full lather the bath counts. */
export function lather(pet, amount) {
  if (pet.foam >= 1) return { full: true };
  pet.foam = Math.min(1, pet.foam + amount);
  pet.fun = clamp(pet.fun + 1.5 * amount);
  return { full: pet.foam >= 1 };
}
export function rinse(pet, amount, mult = 1) {
  if (pet.foam <= 0) return { done: false };
  const had = pet.foam;
  pet.foam = Math.max(0, pet.foam - amount);
  if (pet.foam <= 0 && had > 0) {
    pet.clean = clamp(pet.clean + 70);
    pet.happiness = clamp(pet.happiness + 6);
    pet.stats.bathed++;
    return { done: true, levelUp: addBond(pet, 2 * mult) };
  }
  return { done: false };
}
/** Stroking: region is 'head' | 'ears' | 'back' | 'belly' | 'chin'. Returns happiness gained; belly rubs need a trusting pet. */
export function stroke(pet, region, amount) {
  const bl = bondLevel(pet.bond);
  let k = 1;
  if (region === 'belly') k = bl >= 2 ? 2.2 : 0.3;
  else if (region === 'ears') k = 1.4;
  else if (region === 'chin') k = 1.7;
  const g = 6 * amount * k * (pet.sleeping ? 0.3 : 1);
  pet.happiness = clamp(pet.happiness + g);
  pet.fun = clamp(pet.fun + 1.2 * amount * k);
  pet.stats.petted += amount;
  const up = addBond(pet, 0.45 * amount * k * bondMult(pet, 'stroke'));
  return { gain: g, levelUp: up };
}
export function play(pet, toyId) {
  const t = TOYS[toyId];
  if (!t) return null;
  if (pet.energy < 8) return { tired: true };
  const like = t.for === 'both' || t.for === pet.species ? 1 : 0.5;
  pet.fun = clamp(pet.fun + t.fun * like);
  pet.energy = clamp(pet.energy - 4);
  pet.happiness = clamp(pet.happiness + 5 * like);
  pet.stats.played++;
  return { levelUp: addBond(pet, 1.2 * like) };
}
export function sleep(pet, on) {
  pet.sleeping = !!on;
  return pet;
}
export function wake(pet) { pet.sleeping = false; return pet; }

/** Finishing a mini-game: spends a little energy, gives fun and bond. */
export function afterGame(pet, gameId, stars) {
  const g = GAMES[gameId];
  pet.energy = clamp(pet.energy - g.energy * (pet.buff && pet.buff.left > 0 && pet.buff.id === 'zoom' ? 0.5 : 1));
  pet.fun = clamp(pet.fun + 18 + stars * 8);
  pet.happiness = clamp(pet.happiness + 4 + stars * 3);
  pet.thirst = clamp(pet.thirst - 4);
  pet.stats[gameId === 'walk' ? 'walks' : 'played']++;
  return { levelUp: addBond(pet, g.bond + stars) };
}

/* ---- Training ---------------------------------------------------------------------------------------------------------------- */
export function trickLevel(xp) {
  let l = 0;
  for (let i = 1; i < TRICK_XP.length; i++) if (xp >= TRICK_XP[i]) l = i;
  return Math.min(MAX_TRICK_LEVEL, l);
}
export function trickProgress(xp) {
  const l = trickLevel(xp);
  if (l >= MAX_TRICK_LEVEL) return 1;
  return clamp((xp - TRICK_XP[l]) / (TRICK_XP[l + 1] - TRICK_XP[l]), 0, 1);
}
export function trickUnlocked(pet, trick) { return bondLevel(pet.bond) >= trick.bond; }

/** Probability that the pet performs a trick when asked. Level 0 is "still learning": it tries but often gets it wrong. */
export function trickChance(pet, xp) {
  const l = trickLevel(xp);
  let p = [0.38, 0.6, 0.78, 0.9, 0.96, 0.99][l];
  if (pet.energy < 20) p -= 0.2;
  if (pet.happiness < 25) p -= 0.25;
  else if (pet.happiness > 70) p += 0.04;
  return clamp(p, 0.05, 0.99);
}

/**
 * The player draws the gesture of a trick. Returns what happened:
 *  { ok:false, reason } when the pet cannot (asleep, locked, sulky...), else { ok:true, success, rewarded, levelUp, level }.
 * `treat` true means the clicker was used with a treat after the trick: that is what actually teaches (xp), a plain command only
 * gives a little xp for an already known trick.
 */
export function attemptTrick(pet, trickId, { treat = false, rnd = Math.random } = {}) {
  const trick = tricksFor(pet.species).find((t) => t.id === trickId);
  if (!trick) return { ok: false, reason: 'unknown' };
  if (pet.sleeping) return { ok: false, reason: 'asleep' };
  if (!trickUnlocked(pet, trick)) return { ok: false, reason: 'locked', need: trick.bond };
  if (pet.energy < 6) return { ok: false, reason: 'tired' };
  const xp = pet.tricks[trickId] || 0;
  const chance = trickChance(pet, xp);
  const success = rnd() < chance;
  pet.energy = clamp(pet.energy - 1.5);
  const res = { ok: true, success, trick: trickId, chance };
  if (success) {
    pet.stats.tricksDone++;
    const before = trickLevel(xp);
    // a treat right after the trick is what teaches it; showing off a known trick without one is worth a fraction
    const gain = treat ? 1 * bondMult(pet, 'trick') : (before >= 1 ? 0.25 : 0);
    pet.tricks[trickId] = xp + gain;
    res.levelUp = trickLevel(pet.tricks[trickId]) > before;
    res.level = trickLevel(pet.tricks[trickId]);
    pet.happiness = clamp(pet.happiness + (treat ? 4 : 1.5));
    pet.fun = clamp(pet.fun + 3);
    if (treat) { pet.hunger = clamp(pet.hunger + 3); addBond(pet, 0.8); }
    res.coins = res.levelUp ? 5 + res.level * 3 : 0;
  } else {
    res.level = trickLevel(xp);
  }
  return res;
}

/** The clicker + treat after a successful trick: this is what teaches it. */
export function rewardTrick(pet, trickId) {
  const xp = pet.tricks[trickId] || 0, before = trickLevel(xp);
  pet.tricks[trickId] = xp + bondMult(pet, 'trick');
  const level = trickLevel(pet.tricks[trickId]);
  pet.happiness = clamp(pet.happiness + 4); pet.fun = clamp(pet.fun + 3); pet.hunger = clamp(pet.hunger + 3);
  addBond(pet, 0.8);
  return { levelUp: level > before, level, coins: level > before ? 5 + level * 3 : 0 };
}

/* ---- Economy ----------------------------------------------------------------------------------------------------------------- */
/** Coins for a finished game. `opts.pet` brings its traits and buff, `opts.date` the weekday event. */
export function coinsForGame(gameId, score, stars, opts = {}) {
  const base = { frisbee: 3, laser: 4, agility: 3, hide: 5, walk: 2, pond: 3, concert: 0.5, scent: 4 }[gameId] || 3;
  let c = score * base * 0.1 + stars * 6;
  if (opts.pet) { c *= gameMult(opts.pet, gameId); if (opts.pet.buff && opts.pet.buff.left > 0 && opts.pet.buff.id === 'lucky') c *= 1.25; }
  if (opts.date) c *= eventMult(opts.date, gameId);
  return Math.max(0, Math.round(c));
}
export function starsFor(gameId, score) {
  const t = { frisbee: [3, 6, 9], laser: [4, 8, 12], agility: [6, 12, 18], hide: [5, 9, 13], walk: [8, 16, 26], pond: [6, 12, 18], concert: [40, 80, 115], scent: [8, 14, 20] }[gameId] || [3, 6, 9];
  return score >= t[2] ? 3 : score >= t[1] ? 2 : score >= t[0] ? 1 : 0;
}

/* ---- Daily reward ------------------------------------------------------------------------------------------------------------ */
export const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayIndex = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export function dailyReward(state, now) {
  const key = dayKey(now);
  const d = state.daily;
  if (d.last === key) return { available: false, streak: d.streak };
  const gap = d.last ? dayIndex(key) - dayIndex(d.last) : 99;
  const streak = gap === 1 ? Math.min(7, d.streak + 1) : 1;      // a missed day only resets the streak, nothing is taken away
  const coins = 15 + streak * 5;
  const treats = streak === 7 ? 5 : streak >= 4 ? 2 : 0;
  return { available: true, streak, coins, treats, key };
}
export function claimDaily(state, now) {
  const r = dailyReward(state, now);
  if (!r.available) return r;
  state.daily = { last: r.key, streak: r.streak };
  state.coins += r.coins;
  state.inventory.treat = (state.inventory.treat || 0) + r.treats;
  return r;
}

/* ---- Whole state ------------------------------------------------------------------------------------------------------------- */
export function newState(now = Date.now()) {
  const free = freeItems();
  return {
    v: SAVE_VERSION, created: now, lastSeen: now,
    lang: null, coins: STARTING_COINS,
    pets: [], active: null,
    inventory: { treat: 5, biscuit: 2 },
    owned: { toys: free.toys.slice(), wear: free.wear.slice(), decor: free.decor.slice() },
    room: { wall: 'wall_peach', floor: 'floor_oak', rug: null, bed: null, post: null, plant: null, lamp: null, art: null, shelf: null, box: null },
    daily: { last: null, streak: 0 },
    settings: { sound: true, music: true, quality: 'auto', reduceMotion: false, hints: true, haptics: true, relaxed: false, bigText: false, latency: 0 },
    stats: { games: 0, coinsEarned: 0, best: {}, playedGames: {}, threeStars: 0, cooked: 0, eggs: 0, visits: 0, photos: 0, styled: 0, lullabies: 0, fishCaught: 0, treasures: 0, concertPerfect: 0 },
    seen: {},
    album: { stickers: {} }, ingredients: {}, egg: null, eggReadyAt: 0, friends: [], visitLog: {},
  };
}

/** Bookkeeping when a mini-game ends. */
export function recordGame(state, gameId, stars) {
  state.stats.playedGames[gameId] = (state.stats.playedGames[gameId] || 0) + 1;
  if (stars >= 3) state.stats.threeStars++;
}
/** Items with a season are only sold in it. Market Sundays take 15% off. */
export function priceOf(item, now = Date.now()) { return Math.max(1, Math.round(item.price * (1 - shopDiscount(now)))); }
export function inSeason(item, now = Date.now()) { return inSeasonNow(item, now); }

export function ownedHas(state, kind, id) {
  const list = kind === 'toy' ? state.owned.toys : kind === 'wear' ? state.owned.wear : state.owned.decor;
  return list.includes(id);
}

/** Buy something from the catalog. Returns { ok, reason? }. Food and treats stack in the inventory; the rest is owned once. */
export function buy(state, id, now = Date.now()) {
  const item = catalog().find((c) => c.id === id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (item.kind !== 'food' && item.kind !== 'treat' && ownedHas(state, item.kind, id)) return { ok: false, reason: 'owned' };
  if (!inSeason(item, now)) return { ok: false, reason: 'season' };
  const price = priceOf(item, now);
  if (state.coins < price) return { ok: false, reason: 'coins' };
  state.coins -= price;
  if (item.kind === 'food' || item.kind === 'treat') state.inventory[id] = (state.inventory[id] || 0) + (item.pack || 1);
  else (item.kind === 'toy' ? state.owned.toys : item.kind === 'wear' ? state.owned.wear : state.owned.decor).push(id);
  return { ok: true, item };
}
export function useFood(state, id) {
  if (FOODS[id] && FOODS[id].free) return true;
  if (!FOODS[id] && !DISHES[id]) return false;
  if ((state.inventory[id] || 0) <= 0) return false;
  state.inventory[id]--;
  return true;
}
export function useTreat(state) {
  if ((state.inventory.treat || 0) <= 0) return false;
  state.inventory.treat--;
  return true;
}
/** Puts an owned decor item into its slot (or clears the slot with null). */
export function place(state, slot, id) {
  if (id === null) { if (slot !== 'wall' && slot !== 'floor') state.room[slot] = null; return true; }
  const d = DECOR[id];
  if (!d || d.slot !== slot || !state.owned.decor.includes(id)) return false;
  state.room[slot] = id;
  return true;
}
export function dress(pet, state, slot, id) {
  if (id === null) { pet.wear[slot] = null; return true; }
  const w = WEAR[id];
  if (!w || w.slot !== slot || !state.owned.wear.includes(id)) return false;
  pet.wear[slot] = id;
  return true;
}
export function adopt(state, pet) {
  if (state.pets.length >= MAX_PETS) return false;
  state.pets.push(pet);
  state.active = pet.id;
  return true;
}
export const activePet = (state) => state.pets.find((p) => p.id === state.active) || state.pets[0] || null;

/** What changed while the player was away, for the "welcome back" scene. */
export function welcomeBack(state, now) {
  const away = Math.min(MAX_AWAY_HOURS, Math.max(0, (now - state.lastSeen) / HOUR));
  const pets = [];
  let gift = 0;
  for (const p of state.pets) {
    const res = catchUp(p, now, { night: false });
    pets.push({ id: p.id, name: p.name, delta: res.delta, mood: mood(p).key });
  }
  if (away >= 3 && state.pets.length) gift = Math.min(20, Math.round(away * 1.5));
  state.coins += gift;
  state.lastSeen = now;
  return { hours: away, pets, gift, show: away >= 1 && state.pets.length > 0 };
}

/** Validates and repairs a loaded save so a damaged or older file never crashes the game. */
export function sanitize(raw, now = Date.now()) {
  const base = newState(now);
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  s.owned = { ...base.owned, ...(raw.owned || {}) };
  s.room = { ...base.room, ...(raw.room || {}) };
  s.daily = { ...base.daily, ...(raw.daily || {}) };
  s.settings = { ...base.settings, ...(raw.settings || {}) };
  s.inventory = { ...base.inventory, ...(raw.inventory || {}) };
  s.stats = { ...base.stats, ...(raw.stats || {}) }; s.stats.playedGames = { ...(raw.stats && raw.stats.playedGames || {}) };
  s.album = { stickers: { ...((raw.album && raw.album.stickers) || {}) } };
  s.ingredients = {}; for (const [k, v] of Object.entries(raw.ingredients || {})) if (Number.isFinite(v) && v > 0) s.ingredients[k] = Math.min(99, Math.floor(v));
  s.friends = (Array.isArray(raw.friends) ? raw.friends : []).filter((f) => f && typeof f.code === 'string' && typeof f.name === 'string').slice(0, 8).map((f) => ({ code: f.code.slice(0, 500), name: String(f.name).slice(0, 12), species: f.species === 'cat' ? 'cat' : 'dog' }));
  s.visitLog = { ...(raw.visitLog || {}) }; s.eggReadyAt = Number(raw.eggReadyAt) || 0;
  const e = raw.egg; s.egg = e && e.a && e.b && Number.isFinite(e.hatchAt) && Number.isFinite(e.start) ? { ...e, warm: Math.max(0, Math.min(6, e.warm | 0)), seed: e.seed >>> 0 } : null;
  s.seen = { ...(raw.seen || {}) };
  s.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
  s.pets = (Array.isArray(raw.pets) ? raw.pets : []).slice(0, MAX_PETS).filter((p) => p && (p.species === 'dog' || p.species === 'cat')).map((p) => {
    const f = newPet({ species: p.species, breed: p.breed, name: p.name, coat: p.coat, now, id: p.id });
    const q = { ...f, ...p, coat: { ...f.coat, ...(p.coat || {}) }, wear: { ...f.wear, ...(p.wear || {}) }, tricks: { ...(p.tricks || {}) }, stats: { ...f.stats, ...(p.stats || {}) } };
    q.traits = Array.isArray(p.traits) && p.traits.length ? p.traits.slice(0, 2) : f.traits;
    q.buff = p.buff && Number(p.buff.left) > 0 ? { id: String(p.buff.id), left: Math.min(4, Number(p.buff.left)) } : null;
    if (q.wear.hat && WEAR[q.wear.hat] && WEAR[q.wear.hat].slot === 'face') { q.wear.face = q.wear.face || q.wear.hat; q.wear.hat = null; }
    for (const n of NEEDS) q[n] = clamp(Number(q[n]) || 0);
    q.happiness = clamp(Number(q.happiness) || 0); q.bond = Math.max(0, Number(q.bond) || 0); q.foam = 0;
    if (!q.updated || q.updated > now) q.updated = now;
    return q;
  });
  if (!s.pets.find((p) => p.id === s.active)) s.active = s.pets[0] ? s.pets[0].id : null;
  if (s.lastSeen > now) s.lastSeen = now;
  return s;
}

export { TREAT, DECOR, mixHex };
