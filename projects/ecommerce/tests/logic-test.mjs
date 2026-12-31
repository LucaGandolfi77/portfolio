import { test, eq, ok, near, summary } from '../../../games/_kit/test-harness.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }) };
globalThis.document = { documentElement: { lang: '' }, querySelectorAll: () => [] };

const catalog = await import(join(ROOT, 'js/catalog.js'));
const econ = await import(join(ROOT, 'js/economy.js'));
const { seeded, hashSeed } = await import(join(ROOT, 'js/rng.js'));
const { STR } = catalog;

let passed = 0, total = 0;
const cases = [];
const run = (name, fn) => cases.push([name, fn]);

const DAY = new Date(2026, 11, 29, 12, 0, 0).getTime();
const makeRich = () => {
  const s = econ.newState(DAY);
  s.coins = 1e12;
  s.leaves = 500;
  return s;
};

/* ------------------------------------------------------------------ catalog */

run('catalog has 204 unique objects in 17 categories', () => {
  eq(catalog.TOTAL_ITEMS, 204);
  eq(catalog.NORMAL_TOTAL, 96);
  eq(catalog.CHAOS_TOTAL, 108);
  eq(catalog.NORMAL_CATEGORIES.length, 8);
  eq(catalog.CHAOS_CATEGORIES.length, 9);
  const ids = new Set(catalog.ITEMS.map(i => i.id));
  eq(ids.size, 204);
  catalog.CATEGORIES.forEach(cat => {
    eq(cat.items.length, 12, cat.id);
    ok(cat.name.en && cat.name.it, cat.id);
    cat.items.forEach(id => ok(catalog.ITEM_BY_ID[id], id));
  });
  catalog.ITEMS.forEach(item => {
    ok(item.price > 0 && item.income > 0, item.id);
    ok(item.emoji && item.name, item.id);
    ok(catalog.RARITIES[item.rarity], item.id);
  });
  ok(catalog.ITEMS.some(i => i.chestOnly));
  ok(catalog.ITEMS.some(i => !i.chestOnly));
  ok(catalog.ITEMS.some(i => i.art));
  const featured = catalog.ITEMS.filter(i => i.art);
  eq(featured.length, 10);
});

run('chests, upgrades, milestones and rarity names are valid', () => {
  eq(catalog.CHESTS.length, 5);
  for (const chest of catalog.CHESTS) {
    ok(chest.name.en && chest.name.it && chest.desc.en && chest.desc.it, chest.id);
    eq(chest.weights.length, 6);
    const sum = chest.weights.reduce((a, b) => a + b, 0);
    near(sum, 1, 0.0001, chest.id + ' weights');
    const pool = chest.pool === 'chaos' ? catalog.CHAOS_ITEMS : catalog.NORMAL_ITEMS;
    for (let r = chest.minRarity; r <= (chest.pool === 'chaos' ? 5 : 4); r++) {
      if (chest.weights[r] > 0) {
        ok(pool.some(item => item.rarity === r), chest.id + ' pool rarity ' + r);
      }
    }
  }
  eq(catalog.UPGRADES.length, 8);
  catalog.UPGRADES.forEach(u => {
    ok(u.max > 0 && u.base > 0 && u.mult > 1, u.id);
    ok(u.name.en && u.name.it && u.desc.en && u.desc.it, u.id);
  });
  ok(catalog.MILESTONES.length >= 8);
  catalog.RARITIES.forEach(r => ok(r.name.en && r.name.it));
});

/* ------------------------------------------------------------------ formatting */

run('fmt formats small, compact and huge numbers', () => {
  eq(econ.fmt(999), '999');
  eq(econ.fmt(1500), '1.5K');
  eq(econ.fmt(2048), '2.05K');
  eq(econ.fmt(999999), '1M');
  eq(econ.fmt(1_500_000), '1.5M');
  eq(econ.fmt(1e9), '1B');
  eq(econ.fmt(1.23e12), '1.23T');
  eq(econ.fmt(2.5e30), '2.5No');
  ok(econ.fmt(1e120).includes('e'));
  eq(econ.fmt(0), '0');
});

run('formatDuration formats seconds, minutes, hours and days', () => {
  eq(econ.formatDuration(30), '30s');
  eq(econ.formatDuration(125), '2m 5s');
  eq(econ.formatDuration(3600), '1h');
  eq(econ.formatDuration(5400), '1h 30m');
  eq(econ.formatDuration(90000), '1d 1h');
});

/* ------------------------------------------------------------------ base economy */

run('start state, tap and shop purchases', () => {
  const s = econ.newState(DAY);
  eq(s.coins, 150);
  eq(s.leaves, 3);
  eq(s.owned && Object.keys(s.owned).length, 0);
  eq(econ.tapValue(s), 5);
  eq(econ.tap(s), 5);
  eq(s.coins, 155);
  eq(s.stats.taps, 1);

  s.coins = 1e6;
  const item = catalog.ITEM_BY_ID['bar-0'];
  const price = econ.shopPrice(item, s);
  const r = econ.buyItem(s, item.id);
  ok(r.ok);
  eq(s.owned[item.id], 1);
  eq(s.coins, 1e6 - price);
  eq(econ.buyItem(s, item.id).reason, 'owned');
  const chestOnly = catalog.NORMAL_ITEMS.find(i => i.chestOnly);
  eq(econ.buyItem(s, chestOnly.id).reason, 'chestOnly');
  const chaosItem = catalog.CHAOS_ITEMS[0];
  eq(econ.buyItem(s, chaosItem.id).reason, 'locked');
  near(econ.incomePerSecond(s), item.income, 1e-6);
});

run('charm discount applies to shop prices', () => {
  const s = econ.newState(DAY);
  const item = catalog.NORMAL_ITEMS[3];
  const base = econ.shopPrice(item, s);
  s.upgrades.charm = 5;
  eq(econ.shopPrice(item, s), Math.ceil(item.price * 0.9));
  ok(econ.shopPrice(item, s) < base);
  s.upgrades.charm = 20;
  eq(econ.shopPrice(item, s), Math.ceil(item.price * 0.8));
});

run('upgrades cost, apply and clamp at max level', () => {
  const s = econ.newState(DAY);
  eq(econ.upgradeCost('whisk', 0), 50);
  ok(econ.upgradeCost('whisk', 2) > econ.upgradeCost('whisk', 1));
  s.coins = 0;
  eq(econ.buyUpgrade(s, 'whisk').reason, 'coins');
  s.coins = 1e9;
  ok(econ.buyUpgrade(s, 'whisk').ok);
  eq(s.upgrades.whisk, 1);
  eq(econ.tapValue(s), 10);
  ok(econ.buyUpgrade(s, 'brewer').ok);
  const item = catalog.ITEM_BY_ID['bar-0'];
  s.owned[item.id] = 1;
  near(econ.incomePerSecond(s), item.income * 1.3, 1e-6);
  ok(econ.buyUpgrade(s, 'autoWhisk').ok);
  near(econ.incomePerSecond(s), item.income * 1.3 + 5 * 1, 1e-6);
  s.upgrades.whisk = 15;
  eq(econ.buyUpgrade(s, 'whisk').reason, 'max');

  const t = econ.newState(DAY);
  t.coins = 1e9;
  ok(econ.buyUpgrade(t, 'lamp').ok);
  eq(t.upgrades.lamp, 1);
});

run('daily offers are deterministic, unique and discounted', () => {
  const s = econ.newState(DAY);
  const a = econ.dailyOffers(s, DAY);
  const b = econ.dailyOffers(s, DAY + 1000);
  eq(a.length, 3);
  eq(a.map(o => o.id).join(','), b.map(o => o.id).join(','));
  eq(new Set(a.map(o => o.id)).size, 3);
  a.forEach(o => {
    ok(o.discount >= 0.25 && o.discount <= 0.35);
    eq(o.price, econ.shopPrice(o.item, s, o.discount));
    ok(o.price < o.base);
    ok(!o.item.chestOnly);
  });
  const end = econ.offerEndsAt(DAY);
  ok(end > DAY && end <= DAY + 24 * 3600 * 1000);
  const nextDay = econ.dailyOffers(s, DAY + 24 * 3600 * 1000);
  eq(nextDay.length, 3);
});

/* ------------------------------------------------------------------ chaos progression */

run('chaos unlocks after 12 normal objects and categories chain by 3', () => {
  const s = econ.newState(DAY);
  const normals = catalog.NORMAL_ITEMS.slice(0, 12);
  eq(econ.chaosUnlocked(s), false);
  normals.slice(0, 11).forEach(i => { s.owned[i.id] = 1; });
  eq(econ.normalOwnedCount(s), 11);
  eq(econ.chaosUnlocked(s), false);
  s.owned[normals[11].id] = 1;
  eq(econ.chaosUnlocked(s), true);
  eq(econ.categoryUnlocked(s, 'persone'), true);
  eq(econ.categoryUnlocked(s, 'amici'), false);
  catalog.CHAOS_CATEGORIES[0].items.slice(0, 2).forEach(id => { s.owned[id] = 1; });
  eq(econ.categoryUnlocked(s, 'amici'), false);
  s.owned[catalog.CHAOS_CATEGORIES[0].items[2]] = 1;
  eq(econ.categoryUnlocked(s, 'amici'), true);
  eq(econ.categoryUnlocked(s, 'collaboratori'), false);
  eq(econ.previousChaosCategory('multiversi').id, 'universi');
  eq(econ.previousChaosCategory('persone'), null);
});

run('chaos items can be bought once category is unlocked', () => {
  const s = econ.newState(DAY);
  s.coins = 1e12;
  catalog.NORMAL_CATEGORIES[0].items.slice(0, 12).forEach(id => { s.owned[id] = 1; });
  catalog.CHAOS_CATEGORIES[0].items.forEach(id => { s.owned[id] = 1; });
  // Owned above means we test category unlock; remove first chaos item to buy it.
  const target = catalog.CHAOS_CATEGORIES[0].items[0];
  delete s.owned[target];
  ok(econ.categoryUnlocked(s, 'persone'));
  const r = econ.buyItem(s, target);
  ok(r.ok);
  eq(s.owned[target], 1);
  const second = catalog.CHAOS_CATEGORIES[0].items[1];
  delete s.owned[second];
  ok(econ.buyItem(s, second).ok);
});

/* ------------------------------------------------------------------ gacha */

run('chest open validates currency and chaos lock', () => {
  const s = econ.newState(DAY);
  s.coins = 0;
  eq(econ.openChest(s, 'bamboo', 1, seeded(1)).reason, 'coins');
  s.coins = 1000;
  s.leaves = 1;
  eq(econ.openChest(s, 'jade', 1, seeded(1)).reason, 'leaves');
  eq(econ.openChest(s, 'chaos', 1, seeded(1)).reason, 'locked');
  eq(econ.chestPrice(catalog.CHEST_BY_ID.bamboo, 1), 120);
  eq(econ.chestPrice(catalog.CHEST_BY_ID.bamboo, 10), 1080);
});

run('x10 chest opens 10 items and discounts 10%', () => {
  const s = makeRich();
  s.leaves = 500;
  const coinsBefore = s.coins;
  const r = econ.openChest(s, 'bamboo', 10, seeded(42));
  ok(r.ok);
  eq(r.results.length, 10);
  eq(r.price, 1080);
  eq(s.coins, coinsBefore - 1080 + r.results.reduce((sum, x) => sum + (x.duplicate ? x.duplicate.coins : 0), 0));
  eq(s.stats.chests, 10);
  ok(r.results.every(x => x.item && x.item.mode === 'normal'));
  ok(r.results.some(x => x.isNew));
});

run('pity guarantees epic+, legendary+ and a new item', () => {
  const s = econ.newState(DAY);
  s.pity.bamboo.sinceEpic = 9;
  const epic = econ.rollChest(s, 'bamboo', seeded(7));
  ok(epic.rarity >= 2, 'epic pity rarity ' + epic.rarity);
  eq(s.pity.bamboo.sinceEpic, 0);

  const t = econ.newState(DAY);
  t.pity.bamboo.sinceLegendary = 39;
  const leg = econ.rollChest(t, 'bamboo', seeded(9));
  ok(leg.rarity >= 3, 'legendary pity rarity ' + leg.rarity);
  eq(t.pity.bamboo.sinceLegendary, 0);

  const n = econ.newState(DAY);
  const unowned = catalog.NORMAL_ITEMS.find(i => i.rarity === 0 && i.id !== 'bar-0');
  catalog.NORMAL_ITEMS.forEach(item => { if (item.id !== unowned.id) n.owned[item.id] = 1; });
  n.pity.bamboo.sinceNew = 14;
  const fresh = econ.rollChest(n, 'bamboo', seeded(3));
  eq(fresh.item.id, unowned.id);
  eq(fresh.isNew, true);
  eq(fresh.forcedNew, true);
  eq(n.pity.bamboo.sinceNew, 0);

  const both = econ.newState(DAY);
  both.coins = 10000;
  const res = econ.openChest(both, 'golden', 1, seeded(2));
  // Golden requires leaves, so seed leaves instead and check min rarity.
  both.leaves = 100;
  const golden = econ.openChest(both, 'golden', 1, seeded(5));
  ok(golden.ok);
  ok(golden.results[0].rarity >= 2);
  void res;
});

run('duplicates convert into leaves and coins (leafPress boosts leaves)', () => {
  const s = econ.newState(DAY);
  catalog.NORMAL_ITEMS.forEach(item => { s.owned[item.id] = 1; });
  const leavesBefore = s.leaves;
  const result = econ.rollChest(s, 'bamboo', seeded(11));
  eq(result.isNew, false);
  ok(result.duplicate && result.duplicate.leaves >= 1 && result.duplicate.coins >= 1);
  eq(s.leaves, leavesBefore + result.duplicate.leaves);
  eq(s.stats.duplicates, 1);

  const t = econ.newState(DAY);
  catalog.NORMAL_ITEMS.forEach(item => { t.owned[item.id] = 1; });
  t.upgrades.leafPress = 5;
  const boosted = econ.rollChest(t, 'bamboo', seeded(11));
  ok(boosted.duplicate.leaves > result.duplicate.leaves);
});

run('chaos chest drops only chaos objects with rare minimum', () => {
  const s = makeRich();
  catalog.NORMAL_CATEGORIES[0].items.slice(0, 12).forEach(id => { s.owned[id] = 1; });
  ok(econ.chaosUnlocked(s));
  const r = econ.openChest(s, 'chaos', 10, seeded(21));
  ok(r.ok);
  eq(r.currency, 'leaves');
  eq(r.results.length, 10);
  r.results.forEach(x => {
    eq(x.item.mode, 'chaos');
    ok(x.rarity >= 1);
  });
});

run('completion is flagged when the last object is obtained', () => {
  const s = econ.newState(DAY);
  catalog.ITEMS.forEach(item => { if (item.id !== 'bar-0') s.owned[item.id] = 1; });
  const item = catalog.ITEM_BY_ID['bar-0'];
  s.coins = item.price * 2;
  const r = econ.buyItem(s, item.id);
  ok(r.ok);
  eq(r.completedNow, true);
  eq(s.completed, true);
  eq(econ.totalOwned(s), 204);
});

/* ------------------------------------------------------------------ orders, daily, offline */

run('orders queue up to 3 and claim pays coins and leaves', () => {
  const s = makeRich();
  s.owned['bar-0'] = 1;
  s.orders = [];
  s.nextOrderAt = 0;
  econ.syncOrders(s, DAY);
  eq(s.nextOrderAt, DAY + econ.ORDER_INTERVAL);
  eq(s.orders.length, 0);
  econ.syncOrders(s, DAY + econ.ORDER_INTERVAL);
  eq(s.orders.length, 1);
  econ.syncOrders(s, DAY + econ.ORDER_INTERVAL * 10);
  eq(s.orders.length, 3);
  const seconds = econ.orderSecondsLeft(s, DAY + econ.ORDER_INTERVAL * 2);
  ok(seconds > 0);
  const coinsBefore = s.coins;
  const leavesBefore = s.leaves;
  const order = econ.claimOrder(s, 0, DAY + econ.ORDER_INTERVAL * 2);
  ok(order.coins > 0 && order.leaves >= 1);
  eq(s.coins, coinsBefore + order.coins);
  eq(s.leaves, leavesBefore + order.leaves);
  eq(s.orders.length, 2);
  eq(econ.claimOrder(econ.newState(DAY), 0, DAY), null);
});

run('daily reward streaks and resets after a skipped day', () => {
  const s = econ.newState(DAY);
  const d1 = econ.claimDaily(s, DAY);
  ok(d1.ok);
  eq(d1.streak, 1);
  eq(d1.leaves, 2);
  ok(d1.coins >= 250);
  eq(econ.dailyStatus(s, DAY).canClaim, false);
  eq(econ.claimDaily(s, DAY).ok, false);
  const next = DAY + 24 * 3600 * 1000;
  const d2 = econ.claimDaily(s, next);
  ok(d2.ok);
  eq(d2.streak, 2);
  eq(d2.leaves, 3);
  const skipped = econ.claimDaily(s, next + 3 * 24 * 3600 * 1000);
  ok(skipped.ok);
  eq(skipped.streak, 1);
});

run('offline earnings respect time, minimum and upgrade cap', () => {
  const s = econ.newState(DAY);
  s.owned['bar-0'] = 1;
  const income = econ.incomePerSecond(s);
  const away = DAY + 3600 * 1000;
  const info = econ.offlineEarnings(s, away);
  eq(info.seconds, 3600);
  eq(info.coins, Math.floor(3600 * income));
  eq(info.capped, false);
  const coinsBefore = s.coins;
  const claimed = econ.claimOffline(s, away);
  eq(claimed.claimed, Math.floor(3600 * income));
  eq(s.coins, coinsBefore + claimed.claimed);
  eq(s.lastSeen, away);

  const short = econ.newState(away);
  short.owned['bar-0'] = 1;
  eq(econ.claimOffline(short, away + 10000).claimed, 0);

  const capped = econ.newState(DAY);
  capped.owned['bar-0'] = 1;
  eq(econ.offlineCapSeconds(capped), 7200);
  capped.upgrades.nightShift = 3;
  eq(econ.offlineCapSeconds(capped), 7200 + 6 * 3600);
  const long = econ.offlineEarnings(capped, DAY + 100000 * 1000);
  eq(long.capped, true);
  eq(long.countedSeconds, econ.offlineCapSeconds(capped));
});

run('milestones auto-claim once and grant leaves', () => {
  const s = econ.newState(DAY);
  const normals = catalog.NORMAL_ITEMS.slice(0, 5);
  normals.forEach(i => { s.owned[i.id] = 1; });
  const first = econ.checkMilestones(s);
  ok(first.some(m => m.id === 'first-steps'));
  const leavesAfter = s.leaves;
  const again = econ.checkMilestones(s);
  eq(again.length, 0);
  eq(s.leaves, leavesAfter);
});

/* ------------------------------------------------------------------ storage & i18n */

run('sanitizeState repairs corrupt saves', () => {
  const clean = econ.sanitizeState(null, DAY);
  eq(clean.coins, 150);
  const fixed = econ.sanitizeState({
    coins: -50, leaves: -2, owned: { 'bar-0': 2, nope: 3 },
    upgrades: { whisk: 999, brewer: -4, hack: 5 },
    pity: { bamboo: { pulls: -1, sinceNew: 99 } },
    orders: [{ coins: 10 }, null, {}, {}, {}],
    daily: { date: '2026-12-29', streak: 9999 },
    milestones: ['first-steps', 'bogus'],
    stats: { taps: 'x' },
    completed: 1
  }, DAY);
  eq(fixed.coins, 0);
  eq(fixed.leaves, 0);
  eq(fixed.owned['bar-0'], 2);
  ok(!fixed.owned.nope);
  eq(fixed.upgrades.whisk, 15);
  eq(fixed.upgrades.brewer, 0);
  ok(!('hack' in fixed.upgrades));
  eq(fixed.pity.bamboo.pulls, 0);
  eq(fixed.pity.bamboo.sinceNew, 99);
  eq(fixed.orders.length, 3);
  eq(fixed.daily.streak, 999);
  eq(fixed.milestones.join(','), 'first-steps');
  eq(fixed.stats.taps, 0);
  eq(fixed.completed, true);
});

run('EN/IT dictionary aligned and names localizable', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  eq(en.join(','), it.join(','));
  ok(en.length >= 80, 'keys ' + en.length);
  en.forEach(key => {
    ok(typeof STR.en[key] === 'string' && STR.en[key].trim().length, 'EN ' + key);
    ok(typeof STR.it[key] === 'string' && STR.it[key].trim().length, 'IT ' + key);
  });
  catalog.CATEGORIES.forEach(c => ok(c.name.en && c.name.it));
});

run('RNG helpers are deterministic', () => {
  const a = seeded(99), b = seeded(99);
  for (let i = 0; i < 6; i++) eq(a(), b());
  eq(hashSeed('matcha'), hashSeed('matcha'));
  ok(hashSeed('matcha') !== hashSeed('chaos'));
});

run('Blender assets and manifest are present', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'assets/blender/manifest.json'), 'utf8'));
  ok(manifest.blender);
  eq(manifest.chests.length, 10);
  eq(manifest.items.length, 10);
  ok(manifest.turntable.length >= 12);
  ok(manifest.hero && manifest.og);
  manifest.chests.forEach(c => ok(existsSync(join(ROOT, c.file)), c.file));
  manifest.items.forEach(c => ok(existsSync(join(ROOT, c.file)), c.file));
  manifest.turntable.forEach(f => ok(existsSync(join(ROOT, f)), f));
  ok(existsSync(join(ROOT, manifest.hero)));
  ok(existsSync(join(ROOT, manifest.og)));
  ok(existsSync(join(ROOT, 'blender/build_matcha_shop.py')));
  ok(existsSync(join(ROOT, 'models3d/matcha-chest.glb')));
});

for (const [name, fn] of cases) {
  total++;
  if (test(name, fn)) passed++;
}
summary(passed, total);
