/* Pocket Tails: the "living world" layer on top of sim.js. Pure data and functions (no DOM, no three.js), so it runs under `node --test`.
   Traits, the sticker album, the weekly events and seasons, the kitchen with its buffs, the egg and its hatching, and friend codes. */
import { BREEDS, breedById, WEAR, BOND_LEVELS, TRICK_XP, MAX_TRICK_LEVEL, TRICKS, DECOR, GAMES } from './data.js';

const clamp = (v, a = 0, b = 100) => (v < a ? a : v > b ? b : v);
const bondLvl = (bond) => { let l = 0; for (let i = 0; i < BOND_LEVELS.length; i++) if (bond >= BOND_LEVELS[i]) l = i + 1; return Math.max(1, l); };
const trickLvl = (xp) => { let l = 0; for (let i = 1; i < TRICK_XP.length; i++) if (xp >= TRICK_XP[i]) l = i; return Math.min(MAX_TRICK_LEVEL, l); };
export function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ============================================================================================ traits */
/* Every pet is born with two traits. They bend the numbers a little, never enough to make a pet "bad" at anything. */
export const TRAITS = {
  foodie: { icon: '🍗' }, timid: { icon: '🫣' }, athlete: { icon: '🏃' }, sleepy: { icon: '😴' }, dancer: { icon: '💃' },
};
export const TRAIT_IDS = Object.keys(TRAITS);
export function rollTraits(seed) {
  const r = mulberry(hashStr(String(seed)) ^ 0x9e3779b9), a = Math.floor(r() * TRAIT_IDS.length);
  const b = (a + 1 + Math.floor(r() * (TRAIT_IDS.length - 1))) % TRAIT_IDS.length;
  return [TRAIT_IDS[a], TRAIT_IDS[b]];
}
export const hasTrait = (pet, id) => !!(pet && Array.isArray(pet.traits) && pet.traits.includes(id));
/** Multiplier on how fast a need falls. */
export function decayMult(pet, need) {
  let m = 1;
  if (need === 'hunger' && hasTrait(pet, 'foodie')) m *= 1.2;
  if (need === 'energy' && hasTrait(pet, 'sleepy')) m *= 0.75;
  if (need === 'energy' && hasTrait(pet, 'athlete')) m *= 0.85;
  if (need === 'fun' && hasTrait(pet, 'dancer')) m *= 1.15;
  const b = pet && pet.buff;
  if (b && b.left > 0) { if (b.id === 'calm') m *= 0.4; if (b.id === 'zoom' && need === 'energy') m *= 0.5; }
  return m;
}
const ATHLETIC = ['frisbee', 'agility', 'walk', 'pond'];
const SNIFFY = ['scent', 'pond'];
/** Multiplier on a mini-game's score-based rewards. */
export function gameMult(pet, gameId) {
  let m = 1;
  if (hasTrait(pet, 'athlete') && ATHLETIC.includes(gameId)) m *= 1.2;
  if (hasTrait(pet, 'sleepy') && ATHLETIC.includes(gameId)) m *= 0.92;
  if (hasTrait(pet, 'timid') && (gameId === 'hide' || gameId === 'scent')) m *= 1.2;
  if (hasTrait(pet, 'foodie') && SNIFFY.includes(gameId)) m *= 1.2;
  if (hasTrait(pet, 'dancer') && gameId === 'concert') m *= 1.25;
  return m;
}
/** Multiplier on the bond gained from an action kind ('feed' | 'stroke' | 'trick'). */
export function bondMult(pet, kind) {
  let m = 1;
  if (kind === 'feed' && hasTrait(pet, 'foodie')) m *= 1.3;
  if (kind === 'stroke' && hasTrait(pet, 'timid')) m *= 1.3;
  if (kind === 'trick' && hasTrait(pet, 'dancer')) m *= 1.25;
  const b = pet && pet.buff;
  if (b && b.left > 0) { if (b.id === 'glow') m *= 1.5; if (b.id === 'sparkle' && kind === 'stroke') m *= 2; }
  return m;
}

/* ============================================================================================ seasons and the weekly events */
export function seasonOf(date) {
  const m = new Date(date).getMonth();
  return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}
export const SEASON_STYLE = {
  spring: { grass: '#a8e6a8', tree: 'tree_pink', fall: null, garland: '🌸' },
  summer: { grass: '#9fe38f', tree: 'tree', fall: null, garland: '🌞' },
  autumn: { grass: '#d8cd8c', tree: 'tree_autumn', fall: 'leaf', garland: '🍂' },
  winter: { grass: '#eef5fb', tree: 'tree_snow', fall: 'snow', garland: '❄️' },
};
/* one event per weekday (0 = Sunday): a boost on the coins of some games, or a perk */
export const EVENTS = [
  { id: 'market', icon: '🛍️', day: 0, discount: 0.15 },
  { id: 'pond', icon: '🎣', day: 1, games: ['pond'], mult: 1.5 },
  { id: 'agility', icon: '🏁', day: 2, games: ['agility'], mult: 1.5 },
  { id: 'treasure', icon: '🗺️', day: 3, games: ['scent'], mult: 1.5 },
  { id: 'bubbles', icon: '🫧', day: 4, bath: 2 },
  { id: 'concert', icon: '🎵', day: 5, games: ['concert'], mult: 1.5 },
  { id: 'party', icon: '🎉', day: 6, games: ['walk', 'frisbee'], mult: 1.5 },
];
/** Western Easter Sunday (anonymous Gregorian algorithm) as a local Date. */
export function easterOf(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1; return new Date(year, month - 1, day);
}
/* holidays replace the weekday event while they last: id, icon, a window of days, and what they give */
export const HOLIDAYS = [
  { id: 'halloween', icon: '🎃', games: ['scent', 'hide'], mult: 1.5, from: (y) => new Date(y, 9, 24), to: (y) => new Date(y, 10, 1) },
  { id: 'xmas', icon: '🎄', games: ['walk', 'frisbee', 'laser', 'agility', 'hide', 'pond', 'concert', 'scent'], mult: 1.25, discount: 0.15, from: (y) => new Date(y, 11, 20), to: (y) => new Date(y + 1, 0, 6), prev: true },
  { id: 'easter', icon: '🐰', games: ['scent', 'hide', 'pond'], mult: 1.5, from: (y) => { const e = easterOf(y); return new Date(y, e.getMonth(), e.getDate() - 6); }, to: (y) => { const e = easterOf(y); return new Date(y, e.getMonth(), e.getDate() + 1); } },
];
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function holidayOf(date) {
  const d = new Date(date), t0 = dayStart(d), y = d.getFullYear();
  for (const h of HOLIDAYS) for (const yy of h.prev ? [y, y - 1] : [y]) if (t0 >= dayStart(h.from(yy)) && t0 <= dayStart(h.to(yy))) return h;
  return null;
}
export const eventOf = (date) => holidayOf(date) || EVENTS[new Date(date).getDay()];
/** name key for a season or a holiday (the shop labels some items with either) */
export const seasonKey = (s) => (HOLIDAYS.some((h) => h.id === s) ? 'event.' : 'season.') + s;
export const seasonIcon = (s) => (SEASON_STYLE[s] ? SEASON_STYLE[s].garland : (HOLIDAYS.find((h) => h.id === s) || {}).icon || '');
export const inSeasonNow = (item, date) => !item.season || seasonOf(date) === item.season || (holidayOf(date) || {}).id === item.season;
export function eventMult(date, gameId) { const e = eventOf(date); return e.games && e.games.includes(gameId) ? e.mult : 1; }
export const shopDiscount = (date) => eventOf(date).discount || 0;
export const bathMult = (date) => eventOf(date).bath || 1;

/* ============================================================================================ kitchen */
export const INGREDIENTS = { berry: { icon: '🫐' }, fish: { icon: '🐟' }, herb: { icon: '🌿' }, honey: { icon: '🍯' }, carrot: { icon: '🥕' } };
export const BUFFS = { lucky: { icon: '🍀', hours: 2 }, glow: { icon: '✨', hours: 2 }, zoom: { icon: '⚡', hours: 2 }, calm: { icon: '🍵', hours: 1.5 }, sparkle: { icon: '💫', hours: 1.5 } };
/* a dish is eaten like food: { hunger, thirst, fun, energy, bond, buff }. `needs` is the recipe. */
export const DISHES = {
  berry_mash: { icon: '🥣', needs: { berry: 2 }, hunger: 40, thirst: 0, fun: 10, energy: 0, bond: 1.5, buff: 'sparkle' },
  fish_stew: { icon: '🍲', needs: { fish: 2, herb: 1 }, hunger: 60, thirst: 5, fun: 8, energy: 0, bond: 2, buff: 'lucky' },
  honey_cake: { icon: '🍰', needs: { honey: 1, berry: 1 }, hunger: 30, thirst: 0, fun: 45, energy: 0, bond: 3, buff: 'glow' },
  carrot_crunch: { icon: '🥗', needs: { carrot: 2 }, hunger: 35, thirst: 5, fun: 12, energy: 10, bond: 1.5, buff: 'zoom' },
  herb_tea: { icon: '🍵', needs: { herb: 2, honey: 1 }, hunger: 5, thirst: 50, fun: 5, energy: 25, bond: 1.5, buff: 'calm' },
  berry_pie: { icon: '🥧', needs: { berry: 3, honey: 1 }, hunger: 50, thirst: 0, fun: 40, energy: 0, bond: 4, buff: 'glow' },
};
export const dishDef = (id) => DISHES[id] || null;
export const canCook = (state, id) => { const d = DISHES[id]; return !!d && Object.entries(d.needs).every(([k, n]) => (state.ingredients[k] || 0) >= n); };
export function cook(state, id) {
  if (!canCook(state, id)) return { ok: false };
  for (const [k, n] of Object.entries(DISHES[id].needs)) state.ingredients[k] -= n;
  state.inventory[id] = (state.inventory[id] || 0) + 1; state.stats.cooked = (state.stats.cooked || 0) + 1;
  return { ok: true };
}
export function applyBuff(pet, id) { const b = BUFFS[id]; if (b) pet.buff = { id, left: b.hours }; return pet.buff || null; }
/** Time passes: the buff runs down. */
export function tickBuff(pet, hours) { if (pet.buff) { pet.buff.left -= hours; if (pet.buff.left <= 0) pet.buff = null; } }
/* What a finished mini-game drops into the pantry. Everyone finds something; a good run finds more. */
const DROPS = { frisbee: ['carrot', 'berry'], laser: ['fish', 'honey'], agility: ['carrot', 'herb'], hide: ['honey', 'berry'], walk: ['herb', 'berry'], pond: ['fish', 'herb'], concert: ['honey', 'berry'], scent: ['herb', 'honey', 'carrot'] };
export function ingredientDrops(gameId, stars, rnd = Math.random) {
  const list = DROPS[gameId] || ['berry'], out = {};
  const n = stars >= 3 ? 3 : stars >= 1 ? 2 : 1;
  for (let i = 0; i < n; i++) { const k = list[Math.floor(rnd() * list.length)]; out[k] = (out[k] || 0) + 1; }
  return out;
}
export function addIngredients(state, drops) { for (const [k, n] of Object.entries(drops)) if (INGREDIENTS[k]) state.ingredients[k] = Math.min(99, (state.ingredients[k] || 0) + n); }

/* ============================================================================================ the sticker album */
const sum = (s, k) => s.pets.reduce((a, p) => a + (p.stats[k] || 0), 0);
const maxBond = (s) => Math.max(0, ...s.pets.map((p) => bondLvl(p.bond)));
const maxTrick = (s) => Math.max(0, ...s.pets.flatMap((p) => Object.values(p.tricks || {}).map(trickLvl)));
export const ACHIEVEMENTS = [
  { id: 'first_meal', icon: '🍖', coins: 10, test: (s) => sum(s, 'fed') >= 1 },
  { id: 'first_bath', icon: '🛁', coins: 10, test: (s) => sum(s, 'bathed') >= 1 },
  { id: 'first_brush', icon: '🪮', coins: 10, test: (s) => sum(s, 'brushed') >= 1 },
  { id: 'first_cuddle', icon: '🤚', coins: 10, test: (s) => sum(s, 'petted') >= 1 },
  { id: 'first_trick', icon: '🎓', coins: 15, test: (s) => sum(s, 'tricksDone') >= 1 },
  { id: 'trick_master', icon: '🏅', coins: 40, test: (s) => maxTrick(s) >= MAX_TRICK_LEVEL },
  { id: 'first_game', icon: '🎮', coins: 10, test: (s) => s.state.stats.games >= 1 },
  { id: 'all_games', icon: '🎪', coins: 50, test: (s) => Object.keys(GAMES).every((g) => (s.state.stats.playedGames[g] || 0) >= 1) },
  { id: 'three_stars', icon: '⭐', coins: 25, test: (s) => s.state.stats.threeStars >= 1 },
  { id: 'bond5', icon: '💞', coins: 25, test: (s) => maxBond(s) >= 5 },
  { id: 'bond10', icon: '💖', coins: 80, test: (s) => maxBond(s) >= 10 },
  { id: 'family', icon: '🏡', coins: 30, test: (s) => s.pets.length >= 3 },
  { id: 'streak7', icon: '📅', coins: 40, test: (s) => s.state.daily.streak >= 7 },
  { id: 'weather', icon: '🌦️', coins: 20, test: (s) => Object.keys(s.state.seen.weather || {}).length >= 3 },
  { id: 'night_owl', icon: '🦉', coins: 15, test: (s) => !!s.state.seen.night },
  { id: 'chef', icon: '🍳', coins: 15, test: (s) => s.state.stats.cooked >= 1 },
  { id: 'gourmet', icon: '👩‍🍳', coins: 40, test: (s) => s.state.stats.cooked >= 10 },
  { id: 'egg', icon: '🥚', coins: 40, test: (s) => s.state.stats.eggs >= 1 },
  { id: 'visitor', icon: '🤝', coins: 20, test: (s) => s.state.stats.visits >= 1 },
  { id: 'photographer', icon: '📷', coins: 15, test: (s) => s.state.stats.photos >= 1 },
  { id: 'stylist', icon: '🎨', coins: 15, test: (s) => s.state.stats.styled >= 1 },
  { id: 'angler', icon: '🎣', coins: 25, test: (s) => s.state.stats.fishCaught >= 10 },
  { id: 'treasure', icon: '🗺️', coins: 25, test: (s) => s.state.stats.treasures >= 5 },
  { id: 'rhythm', icon: '🎵', coins: 25, test: (s) => s.state.stats.concertPerfect >= 20 },
  { id: 'lullaby', icon: '🌙', coins: 15, test: (s) => s.state.stats.lullabies >= 1 },
  { id: 'rich', icon: '🪙', coins: 30, test: (s) => s.state.stats.coinsEarned >= 500 },
  { id: 'decorator', icon: '🛋️', coins: 25, test: (s) => s.state.owned.decor.length >= 12 },
  { id: 'wardrobe', icon: '👑', coins: 25, test: (s) => s.state.owned.wear.length >= 10 },
  { id: 'trait_set', icon: '🌈', coins: 30, test: (s) => new Set(s.pets.flatMap((p) => p.traits || [])).size >= 4 },
];
/** Unlocks every sticker whose condition is now true. Returns the newly unlocked ones (and pays their coins). */
export function checkAchievements(state, dayKey = '') {
  const ctx = { state, pets: state.pets }, out = [];
  for (const a of ACHIEVEMENTS) {
    if (state.album.stickers[a.id]) continue;
    let ok = false; try { ok = !!a.test(ctx); } catch (e) { ok = false; }
    if (ok) { state.album.stickers[a.id] = dayKey || 'x'; state.coins += a.coins; out.push(a); }
  }
  return out;
}

/* ============================================================================================ the egg */
export const EGG = { hours: 8, warmMax: 6, warmHours: 0.5, minBondLevel: 5, minHappy: 55, cooldownHours: 12 };
const HOURMS = 3600 * 1000;
export function breedCheck(state, a, b, now = Date.now()) {
  if (!a || !b || a === b) return { ok: false, reason: 'pair' };
  if (state.egg) return { ok: false, reason: 'egg' };
  if (now < (state.eggReadyAt || 0)) return { ok: false, reason: 'cooldown' };
  if (state.pets.length >= 4) return { ok: false, reason: 'full' };
  if (bondLvl(a.bond) < EGG.minBondLevel || bondLvl(b.bond) < EGG.minBondLevel) return { ok: false, reason: 'bond' };
  if (a.happiness < EGG.minHappy || b.happiness < EGG.minHappy) return { ok: false, reason: 'happy' };
  return { ok: true };
}
export function startEgg(state, a, b, now = Date.now()) {
  const c = breedCheck(state, a, b, now); if (!c.ok) return c;
  const snap = (p) => ({ name: p.name, species: p.species, breed: p.breed, base: p.coat.base, patch: p.coat.patch, traits: (p.traits || []).slice() });
  state.egg = { a: snap(a), b: snap(b), start: now, hatchAt: now + EGG.hours * HOURMS, warm: 0, seed: (now ^ hashStr(a.id + b.id)) >>> 0 };
  return { ok: true, egg: state.egg };
}
export function warmEgg(egg) { if (!egg || egg.warm >= EGG.warmMax) return false; egg.warm++; egg.hatchAt -= EGG.warmHours * HOURMS; return true; }
export const eggProgress = (egg, now) => (egg ? clamp((now - egg.start) / Math.max(1, egg.hatchAt - egg.start), 0, 1) : 0);
export const eggReady = (egg, now) => !!egg && now >= egg.hatchAt;
export function mixHex(a, b, t) { const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
/** What hatches: a species and breed from one of the parents, a blend of both coats, and one trait from each parent. */
export function eggBaby(egg) {
  const r = mulberry(egg.seed), from = r() < 0.5 ? egg.a : egg.b, other = from === egg.a ? egg.b : egg.a;
  const t = 0.3 + r() * 0.4;
  const traits = [];
  const pick = (list) => { const l = list.filter((x) => !traits.includes(x)); return l.length ? l[Math.floor(r() * l.length)] : null; };
  const t1 = pick(from.traits), t2 = pick(other.traits); if (t1) traits.push(t1); if (t2) traits.push(t2);
  while (traits.length < 2) traits.push(TRAIT_IDS.filter((x) => !traits.includes(x))[Math.floor(r() * (TRAIT_IDS.length - traits.length))]);
  return { species: from.species, breed: from.breed, coat: { base: mixHex(from.base, other.base, t), patch: from.patch }, traits, parents: [egg.a.name, egg.b.name] };
}

/* ============================================================================================ friend codes */
/* A pet travels as a short text: PT1-<base64url json>-<check>. Nothing is sent anywhere; people swap the text themselves. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64enc(bytes) { let o = ''; for (let i = 0; i < bytes.length; i += 3) { const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0); o += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : ''); } return o; }
function b64dec(s) { const out = []; let buf = 0, bits = 0; for (const ch of s) { const v = B64.indexOf(ch); if (v < 0) return null; buf = (buf << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); } } return new Uint8Array(out); }
const check = (s) => (hashStr('pt1' + s) % 1679616).toString(36).padStart(4, '0');       // 4 base-36 characters
const HEX = /^#[0-9a-f]{6}$/i;
export function cleanName(n) { return String(n || '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12); }
export function makeCode(pet) {
  const body = JSON.stringify([pet.species, pet.breed, pet.coat.base, pet.coat.patch, cleanName(pet.name), (pet.traits || []).slice(0, 2), pet.wear.hat || '', pet.wear.collar || '']);
  const enc = b64enc(new TextEncoder().encode(body));
  return `PT1-${enc}-${check(enc)}`;
}
/** Returns a guest description, or null when the text is not a valid code. Everything is validated: this is untrusted input. */
export function parseCode(text) {
  const m = /^\s*PT1-([A-Za-z0-9_-]{8,400})-([0-9a-z]{4})\s*$/.exec(String(text || ''));
  if (!m || check(m[1]) !== m[2]) return null;
  let a; try { const bytes = b64dec(m[1]); if (!bytes) return null; a = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch (e) { return null; }
  if (!Array.isArray(a) || a.length !== 8) return null;
  const [species, breed, base, patch, name, traits, hat, collar] = a;
  if (species !== 'dog' && species !== 'cat') return null;
  if (!BREEDS[species].some((b) => b.id === breed)) return null;
  if (typeof base !== 'string' || typeof patch !== 'string' || !HEX.test(base) || !HEX.test(patch)) return null;
  const nm = cleanName(name); if (!nm) return null;
  const tr = Array.isArray(traits) ? traits.filter((x) => TRAIT_IDS.includes(x)).slice(0, 2) : []; if (tr.length < 1) return null;
  const okWear = (id, slot) => (id && WEAR[id] && WEAR[id].slot === slot ? id : null);
  return { species, breed, coat: { base, patch }, name: nm, traits: tr, wear: { hat: okWear(hat, 'hat') || okWear(hat, 'face'), collar: okWear(collar, 'collar') }, code: `PT1-${m[1]}-${m[2]}`, id: 'g' + hashStr(m[1]).toString(36) };
}
/** A visit pays once per guest per day. Returns { ok, first, coins, already }. */
export function recordVisit(state, guest, dayKey) {
  const first = !state.friends.some((f) => f.code === guest.code);
  if (first) { state.friends.unshift({ code: guest.code, name: guest.name, species: guest.species }); state.friends = state.friends.slice(0, 8); }
  if (state.visitLog[guest.id] === dayKey) return { ok: true, first, already: true, coins: 0 };
  state.visitLog[guest.id] = dayKey; state.stats.visits++;
  const coins = first ? 25 : 12; state.coins += coins;
  return { ok: true, first, already: false, coins };
}

/* ============================================================================================ photos */
export const FRAMES = ['sticker', 'polaroid', 'hearts', 'stars', 'paws'];

export { DECOR };
export { breedById };
