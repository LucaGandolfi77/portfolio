/* Matcha Gacha — pure economy, gacha, orders, daily and offline rules */
import {
  ITEMS, ITEM_BY_ID, CHESTS, CHEST_BY_ID, UPGRADES, UPGRADE_BY_ID, MILESTONES,
  NORMAL_ITEMS, CHAOS_ITEMS, NORMAL_CATEGORIES, CHAOS_CATEGORIES, CATEGORIES,
  TOTAL_ITEMS, NORMAL_TOTAL, CHAOS_TOTAL, CHAOS_UNLOCK_NORMAL, CHAOS_CATEGORY_STEP
} from './catalog.js';
import { seeded, hashSeed } from './rng.js';

export const SAVE_VERSION = 1;
export const ORDER_INTERVAL = 45000;
export const MAX_ORDERS = 3;
export const MIN_OFFLINE_SECONDS = 30;
export const OFFLINE_BASE_SECONDS = 2 * 3600;

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td',
  'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg', 'Uvg', 'Dvg', 'Tvg', 'Qavg', 'Qivg', 'Sxvg',
  'Spvg', 'Ocvg', 'Novg', 'Dcvg', 'Udvg', 'Ddvg', 'Tdvg', 'Qadvg', 'Qidvg', 'Sxdvg', 'Spdvg'];

export function fmt(value) {
  const n = Number(value) || 0;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (!isFinite(abs)) return sign + '∞';
  if (abs < 1000) {
    if (Number.isInteger(abs)) return sign + String(abs);
    return sign + (abs < 10 ? abs.toFixed(1) : abs.toFixed(0));
  }
  let tier = Math.floor(Math.log10(abs) / 3);
  if (tier >= SUFFIXES.length) return sign + abs.toExponential(2).replace('e+', 'e');
  let scaled = abs / Math.pow(1000, tier);
  let digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  let text = scaled.toFixed(digits);
  if (Number(text) >= 1000 && tier + 1 < SUFFIXES.length) {
    tier += 1;
    scaled = abs / Math.pow(1000, tier);
    digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    text = scaled.toFixed(digits);
  }
  return sign + text.replace(/\.?0+$/, '') + SUFFIXES[tier];
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm ' + (s % 60) + 's';
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return h + 'h' + (rm ? ' ' + rm + 'm' : '');
  const d = Math.floor(h / 24);
  return d + 'd ' + (h % 24) + 'h';
}

function emptyPity() {
  const out = {};
  for (const chest of CHESTS) out[chest.id] = { pulls: 0, sinceEpic: 0, sinceLegendary: 0, sinceNew: 0 };
  return out;
}

function emptyUpgrades() {
  const out = {};
  for (const upgrade of UPGRADES) out[upgrade.id] = 0;
  return out;
}

export function newState(now = Date.now()) {
  return {
    v: SAVE_VERSION,
    coins: 150,
    leaves: 3,
    owned: {},
    upgrades: emptyUpgrades(),
    pity: emptyPity(),
    orders: [],
    nextOrderAt: 0,
    daily: { date: '', streak: 0 },
    milestones: [],
    lastSeen: now,
    stats: { taps: 0, chests: 0, itemsBought: 0, coinsEarned: 0, duplicates: 0 },
    completed: false
  };
}

function number(value, fallback = 0, min = 0, max = 1e300) {
  const n = Number(value);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeState(raw, now = Date.now()) {
  const fresh = newState(now);
  if (!raw || typeof raw !== 'object') return fresh;
  const state = newState(now);
  state.coins = number(raw.coins, fresh.coins, 0);
  state.leaves = Math.floor(number(raw.leaves, fresh.leaves, 0, 1e12));
  if (raw.owned && typeof raw.owned === 'object') {
    for (const [id, count] of Object.entries(raw.owned)) {
      if (ITEM_BY_ID[id] && number(count, 0, 0, 1e9) >= 1) state.owned[id] = Math.floor(number(count, 1, 1, 1e9));
    }
  }
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const upgrade of UPGRADES) {
      state.upgrades[upgrade.id] = Math.floor(number(raw.upgrades[upgrade.id], 0, 0, upgrade.max));
    }
  }
  if (raw.pity && typeof raw.pity === 'object') {
    for (const chest of CHESTS) {
      const entry = raw.pity[chest.id];
      if (!entry || typeof entry !== 'object') continue;
      state.pity[chest.id] = {
        pulls: Math.floor(number(entry.pulls, 0, 0, 1e9)),
        sinceEpic: Math.floor(number(entry.sinceEpic, 0, 0, 1e6)),
        sinceLegendary: Math.floor(number(entry.sinceLegendary, 0, 0, 1e6)),
        sinceNew: Math.floor(number(entry.sinceNew, 0, 0, 1e6))
      };
    }
  }
  if (Array.isArray(raw.orders)) {
    state.orders = raw.orders.filter(o => o && typeof o === 'object').slice(0, MAX_ORDERS).map((o, i) => ({
      id: typeof o.id === 'string' ? o.id : 'order-restored-' + i,
      coins: number(o.coins, 0, 0),
      leaves: Math.floor(number(o.leaves, 0, 0, 1e9)),
      at: number(o.at, now, 0, 1e15)
    }));
  }
  state.nextOrderAt = number(raw.nextOrderAt, 0, 0, 1e15);
  if (raw.daily && typeof raw.daily === 'object') {
    state.daily = {
      date: typeof raw.daily.date === 'string' ? raw.daily.date.slice(0, 10) : '',
      streak: Math.floor(number(raw.daily.streak, 0, 0, 999))
    };
  }
  if (Array.isArray(raw.milestones)) {
    const valid = new Set(MILESTONES.map(m => m.id));
    state.milestones = [...new Set(raw.milestones.filter(id => valid.has(id)))];
  }
  state.lastSeen = number(raw.lastSeen, now, 0, 1e15);
  if (raw.stats && typeof raw.stats === 'object') {
    for (const key of ['taps', 'chests', 'itemsBought', 'coinsEarned', 'duplicates']) {
      state.stats[key] = number(raw.stats[key], 0, 0);
    }
  }
  state.completed = !!raw.completed;
  return state;
}

/* ------------------------------------------------------------------ collection */

export function normalOwnedCount(state) {
  let count = 0;
  for (const item of NORMAL_ITEMS) if (state.owned[item.id]) count++;
  return count;
}

export function chaosOwnedCount(state) {
  let count = 0;
  for (const item of CHAOS_ITEMS) if (state.owned[item.id]) count++;
  return count;
}

export function totalOwned(state) {
  let count = 0;
  for (const item of ITEMS) if (state.owned[item.id]) count++;
  return count;
}

export function categoryOwned(state, catId) {
  const cat = CATEGORIES.find(c => c.id === catId);
  if (!cat) return 0;
  let count = 0;
  for (const id of cat.items) if (state.owned[id]) count++;
  return count;
}

export function chaosUnlocked(state) {
  return normalOwnedCount(state) >= CHAOS_UNLOCK_NORMAL;
}

export function previousChaosCategory(catId) {
  const index = CHAOS_CATEGORIES.findIndex(c => c.id === catId);
  return index > 0 ? CHAOS_CATEGORIES[index - 1] : null;
}

export function categoryUnlocked(state, catId) {
  const cat = CATEGORIES.find(c => c.id === catId);
  if (!cat) return false;
  if (cat.mode === 'normal') return true;
  if (!chaosUnlocked(state)) return false;
  const index = CHAOS_CATEGORIES.findIndex(c => c.id === catId);
  if (index <= 0) return index === 0;
  const prev = CHAOS_CATEGORIES[index - 1];
  return categoryOwned(state, prev.id) >= CHAOS_CATEGORY_STEP;
}

export function checkMilestones(state) {
  const claimed = [];
  for (const milestone of MILESTONES) {
    if (state.milestones.includes(milestone.id)) continue;
    const count = milestone.metric === 'normal' ? normalOwnedCount(state)
      : milestone.metric === 'chaos' ? chaosOwnedCount(state) : totalOwned(state);
    if (count >= milestone.target) {
      state.milestones.push(milestone.id);
      state.leaves += milestone.leaves;
      claimed.push({ ...milestone, count });
    }
  }
  return claimed;
}

/* ------------------------------------------------------------------ economy */

export function tapValue(state) {
  return 5 * Math.pow(2, state.upgrades.whisk || 0);
}

export function incomePerSecond(state) {
  let base = 0;
  for (const item of ITEMS) if (state.owned[item.id]) base += item.income;
  const brewer = Math.pow(1.3, state.upgrades.brewer || 0);
  const auto = (state.upgrades.autoWhisk || 0) * tapValue(state) * 0.5;
  return base * brewer + auto;
}

export function tap(state) {
  const amount = tapValue(state);
  state.coins += amount;
  state.stats.taps = (state.stats.taps || 0) + 1;
  state.stats.coinsEarned = (state.stats.coinsEarned || 0) + amount;
  return amount;
}

export function upgradeCost(upgradeId, level) {
  const upgrade = UPGRADE_BY_ID[upgradeId];
  if (!upgrade) return Infinity;
  return Math.ceil(upgrade.base * Math.pow(upgrade.mult, level));
}

export function buyUpgrade(state, upgradeId) {
  const upgrade = UPGRADE_BY_ID[upgradeId];
  if (!upgrade) return { ok: false, reason: 'missing' };
  const level = state.upgrades[upgradeId] || 0;
  if (level >= upgrade.max) return { ok: false, reason: 'max', cost: 0 };
  const cost = upgradeCost(upgradeId, level);
  if (state.coins < cost) return { ok: false, reason: 'coins', cost };
  state.coins -= cost;
  state.upgrades[upgradeId] = level + 1;
  return { ok: true, cost, level: level + 1, upgrade };
}

export function shopPrice(item, state, discount = 0) {
  const charm = Math.min(0.2, 0.02 * (state.upgrades.charm || 0));
  const totalDiscount = Math.min(0.8, charm + (discount || 0));
  return Math.max(1, Math.ceil(item.price * (1 - totalDiscount)));
}

export function buyItem(state, itemId, priceOverride = null) {
  const item = ITEM_BY_ID[itemId];
  if (!item) return { ok: false, reason: 'missing' };
  if (state.owned[itemId]) return { ok: false, reason: 'owned' };
  if (item.chestOnly) return { ok: false, reason: 'chestOnly' };
  if (item.mode === 'chaos' && !categoryUnlocked(state, item.cat)) return { ok: false, reason: 'locked' };
  const price = priceOverride != null ? priceOverride : shopPrice(item, state);
  if (state.coins < price) return { ok: false, reason: 'coins', price };
  const chaosBefore = chaosUnlocked(state);
  state.coins -= price;
  state.owned[itemId] = 1;
  state.stats.itemsBought = (state.stats.itemsBought || 0) + 1;
  const milestones = checkMilestones(state);
  const chaosNow = chaosUnlocked(state);
  let completedNow = false;
  if (!state.completed && totalOwned(state) >= TOTAL_ITEMS) { state.completed = true; completedNow = true; }
  return {
    ok: true, price, item, milestones,
    chaosUnlockedNow: !chaosBefore && chaosNow, completedNow
  };
}

/* ------------------------------------------------------------------ date & offers */

export function dateKey(now = Date.now()) {
  const d = new Date(now);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function dateStamp(key) {
  const parts = String(key || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !isFinite(n))) return NaN;
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
}

export function offerEndsAt(now = Date.now()) {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

export function dailyOffers(state, now = Date.now()) {
  const key = dateKey(now);
  const pool = NORMAL_ITEMS.filter(item => !item.chestOnly);
  const rng = seeded(hashSeed('offers|' + key));
  const picked = [];
  const used = new Set();
  let guard = 0;
  while (picked.length < 3 && picked.length < pool.length && guard++ < 200) {
    const index = Math.floor(rng() * pool.length);
    if (used.has(index)) continue;
    used.add(index);
    const item = pool[index];
    const discount = [0.25, 0.3, 0.35][picked.length];
    picked.push({ id: item.id, item, discount, price: shopPrice(item, state, discount), base: item.price });
  }
  return picked;
}

/* ------------------------------------------------------------------ chests & pity */

export function chestPrice(chest, count = 1) {
  return Math.ceil(chest.cost * count * (count >= 10 ? 0.9 : 1));
}

export function rollChest(state, kind, rng = Math.random) {
  const chest = CHEST_BY_ID[kind];
  if (!chest) throw new Error('Unknown chest: ' + kind);
  const pool = chest.pool === 'chaos' ? CHAOS_ITEMS : NORMAL_ITEMS;
  const maxRarity = chest.pool === 'chaos' ? 5 : 4;
  if (!state.pity[kind]) state.pity[kind] = { pulls: 0, sinceEpic: 0, sinceLegendary: 0, sinceNew: 0 };
  const p = state.pity[kind];
  const newEvery = Math.max(5, chest.pity.newEvery - (state.upgrades.lamp || 0));
  let forceMin = chest.minRarity;
  if (chest.pity.legendaryEvery && p.sinceLegendary + 1 >= chest.pity.legendaryEvery) {
    forceMin = Math.max(forceMin, Math.min(3, maxRarity));
  } else if (chest.pity.epicEvery && p.sinceEpic + 1 >= chest.pity.epicEvery) {
    forceMin = Math.max(forceMin, 2);
  }
  const forceNew = p.sinceNew + 1 >= newEvery;
  let item = null;
  let forcedNewUsed = false;

  if (forceNew) {
    const unowned = pool.filter(it => !state.owned[it.id] && it.rarity >= chest.minRarity);
    if (unowned.length) {
      const weights = unowned.map(it => chest.weights[it.rarity] > 0 ? chest.weights[it.rarity] : 0.001);
      const total = weights.reduce((a, b) => a + b, 0);
      let roll = rng() * total;
      let chosen = unowned[0];
      for (let i = 0; i < unowned.length; i++) {
        roll -= weights[i];
        if (roll <= 0) { chosen = unowned[i]; break; }
      }
      item = chosen;
      forcedNewUsed = true;
    }
  }

  if (!item) {
    const allowed = [];
    let total = 0;
    for (let r = forceMin; r <= maxRarity; r++) {
      const w = chest.weights[r] || 0;
      if (w > 0) { allowed.push([r, w]); total += w; }
    }
    if (!allowed.length) {
      for (let r = maxRarity; r >= chest.minRarity; r--) {
        const w = chest.weights[r];
        if (w > 0) { allowed.push([r, w]); total += w; break; }
      }
    }
    let roll = rng() * total;
    let chosenRarity = allowed.length ? allowed[0][0] : chest.minRarity;
    for (const [r, w] of allowed) {
      roll -= w;
      if (roll <= 0) { chosenRarity = r; break; }
    }
    let candidates = pool.filter(it => it.rarity === chosenRarity);
    if (!candidates.length) candidates = pool.filter(it => it.rarity >= chest.minRarity);
    const weights = candidates.map(it => state.owned[it.id] ? 1 : 3);
    const sum = weights.reduce((a, b) => a + b, 0);
    let pick = rng() * sum;
    let chosen = candidates[0];
    for (let i = 0; i < candidates.length; i++) {
      pick -= weights[i];
      if (pick <= 0) { chosen = candidates[i]; break; }
    }
    item = chosen;
  }

  const isNew = !state.owned[item.id];
  let duplicate = null;
  if (isNew) {
    state.owned[item.id] = 1;
  } else {
    state.owned[item.id] = (state.owned[item.id] || 0) + 1;
    state.stats.duplicates = (state.stats.duplicates || 0) + 1;
    const leafMult = 1 + 0.2 * (state.upgrades.leafPress || 0);
    const baseLeaves = 1 + (item.rarity >= 2 ? 1 : 0) + (item.rarity >= 4 ? 1 : 0) + (item.rarity >= 5 ? 1 : 0);
    const leaves = Math.max(1, Math.round(baseLeaves * leafMult));
    const coins = Math.max(1, Math.round(item.price * 0.12));
    state.leaves += leaves;
    state.coins += coins;
    state.stats.coinsEarned = (state.stats.coinsEarned || 0) + coins;
    duplicate = { leaves, coins };
  }

  p.pulls += 1;
  p.sinceEpic = item.rarity >= 2 ? 0 : p.sinceEpic + 1;
  p.sinceLegendary = item.rarity >= 3 ? 0 : p.sinceLegendary + 1;
  p.sinceNew = isNew ? 0 : p.sinceNew + 1;
  return { item, isNew, duplicate, forcedNew: forcedNewUsed, rarity: item.rarity };
}

export function openChest(state, kind, count = 1, rng = Math.random) {
  const chest = CHEST_BY_ID[kind];
  if (!chest) return { ok: false, reason: 'missing' };
  if (chest.chaosOnly && !chaosUnlocked(state)) return { ok: false, reason: 'locked' };
  count = count >= 10 ? 10 : 1;
  const price = chestPrice(chest, count);
  if (chest.currency === 'leaves') {
    if (state.leaves < price) return { ok: false, reason: 'leaves', price };
    state.leaves -= price;
  } else {
    if (state.coins < price) return { ok: false, reason: 'coins', price };
    state.coins -= price;
  }
  const chaosBefore = chaosUnlocked(state);
  const results = [];
  for (let i = 0; i < count; i++) results.push(rollChest(state, kind, rng));
  state.stats.chests = (state.stats.chests || 0) + count;
  const milestones = checkMilestones(state);
  const chaosNow = chaosUnlocked(state);
  let completedNow = false;
  if (!state.completed && totalOwned(state) >= TOTAL_ITEMS) {
    state.completed = true;
    completedNow = true;
  }
  return {
    ok: true, price, currency: chest.currency, results, milestones,
    chaosUnlockedNow: !chaosBefore && chaosNow, completedNow
  };
}

/* ------------------------------------------------------------------ orders & offline */

function makeOrder(state, at) {
  const aroma = 1 + 0.2 * (state.upgrades.aroma || 0);
  const baseCoins = Math.max(60, incomePerSecond(state) * 20);
  const coins = Math.max(60, Math.round(baseCoins * aroma));
  const n = Math.floor(at / ORDER_INTERVAL);
  const leaves = Math.max(1, Math.round((1 + (n % 2)) * aroma));
  return { id: 'order-' + at, coins, leaves, at };
}

export function syncOrders(state, now = Date.now()) {
  if (!state.nextOrderAt) state.nextOrderAt = now + ORDER_INTERVAL;
  if (state.orders.length >= MAX_ORDERS) {
    state.nextOrderAt = Math.max(state.nextOrderAt, now + ORDER_INTERVAL);
    return state.orders;
  }
  let guard = 0;
  while (state.orders.length < MAX_ORDERS && state.nextOrderAt <= now && guard++ < MAX_ORDERS) {
    state.orders.push(makeOrder(state, state.nextOrderAt));
    state.nextOrderAt += ORDER_INTERVAL;
  }
  if (state.orders.length >= MAX_ORDERS) state.nextOrderAt = Math.max(state.nextOrderAt, now + ORDER_INTERVAL);
  return state.orders;
}

export function claimOrder(state, index = 0, now = Date.now()) {
  syncOrders(state, now);
  const order = state.orders[index];
  if (!order) return null;
  state.orders.splice(index, 1);
  state.coins += order.coins;
  state.leaves += order.leaves;
  state.stats.coinsEarned = (state.stats.coinsEarned || 0) + order.coins;
  return order;
}

export function orderSecondsLeft(state, now = Date.now()) {
  if (state.orders.length >= MAX_ORDERS) return ORDER_INTERVAL / 1000;
  return Math.max(0, Math.ceil((state.nextOrderAt - now) / 1000));
}

export function dailyStatus(state, now = Date.now()) {
  const today = dateKey(now);
  if (state.daily.date === today) {
    return { canClaim: false, streak: state.daily.streak || 0, leaves: 0, coins: 0, today };
  }
  let streak = 1;
  if (state.daily.date) {
    const diff = dateStamp(today) - dateStamp(state.daily.date);
    if (diff === 1) streak = Math.min(30, (state.daily.streak || 0) + 1);
  }
  const leaves = 2 + Math.min(streak - 1, 6);
  const coins = Math.max(250, Math.round(incomePerSecond(state) * 180 * (1 + 0.15 * (streak - 1))));
  return { canClaim: true, streak, leaves, coins, today };
}

export function claimDaily(state, now = Date.now()) {
  const status = dailyStatus(state, now);
  if (!status.canClaim) return { ok: false, ...status };
  state.leaves += status.leaves;
  state.coins += status.coins;
  state.stats.coinsEarned = (state.stats.coinsEarned || 0) + status.coins;
  state.daily = { date: status.today, streak: status.streak };
  return { ok: true, ...status };
}

export function offlineCapSeconds(state) {
  return OFFLINE_BASE_SECONDS + 2 * 3600 * (state.upgrades.nightShift || 0);
}

export function offlineEarnings(state, now = Date.now()) {
  const last = Number(state.lastSeen) || now;
  const elapsed = Math.max(0, (now - last) / 1000);
  const cap = offlineCapSeconds(state);
  const counted = Math.min(elapsed, cap);
  const coins = Math.floor(counted * incomePerSecond(state));
  return {
    seconds: Math.floor(elapsed),
    countedSeconds: Math.floor(counted),
    coins,
    capped: elapsed > cap,
    cap
  };
}

export function claimOffline(state, now = Date.now()) {
  const info = offlineEarnings(state, now);
  const claimable = info.seconds >= MIN_OFFLINE_SECONDS ? info.coins : 0;
  if (claimable > 0) {
    state.coins += claimable;
    state.stats.coinsEarned = (state.stats.coinsEarned || 0) + claimable;
  }
  state.lastSeen = now;
  return { ...info, claimed: claimable };
}

export { ITEMS, ITEM_BY_ID, CHESTS, CHEST_BY_ID, UPGRADES, UPGRADE_BY_ID, MILESTONES,
  NORMAL_ITEMS, CHAOS_ITEMS, NORMAL_CATEGORIES, CHAOS_CATEGORIES, CATEGORIES,
  TOTAL_ITEMS, NORMAL_TOTAL, CHAOS_TOTAL, CHAOS_UNLOCK_NORMAL, CHAOS_CATEGORY_STEP };
