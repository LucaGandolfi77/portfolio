import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { indexCatalog } from '../src/logic/catalog.js';
import { makeRng } from '../src/logic/rng.js';
import { newState, loadState, serialize, SAVE_VERSION, makeStore, SAVE_KEY } from '../src/logic/save.js';
import { refreshCharges, spendRip, msToNextCharge, canRip, addXp, crateForLevel, addCards, HOUR } from '../src/logic/economy.js';
import { ensureDaily, track, claim, dayKey } from '../src/logic/missions.js';
import { collectorPacks, refreshRaffle, rafflePick, shuffleForPick, raffleSlot } from '../src/logic/raffle.js';
import { newBattle, playRound, outcome, recordBattle, power, opponentOfDay, autoPick, suggestLineup, ROUNDS, STREAK_BONUS } from '../src/logic/battle.js';
import { unlockFlair, toggleFlair } from '../src/logic/flair.js';
import { ShakeDetector, hasUv, leagueFine, isDoubleTap } from '../src/logic/eggs.js';
import { place, swap, cycleLed, filled } from '../src/logic/wall.js';
import { unlock, checkCollection } from '../src/logic/achievements.js';

const cat = indexCatalog(JSON.parse(fs.readFileSync(new URL('../data/sneakers.json', import.meta.url))));
const T0 = new Date(2026, 11, 7, 9, 0, 0).getTime();   // a Monday morning

test('two charges, one back every twelve hours, never more than two', () => {
  const s = newState(cat, T0);
  assert.equal(s.charges, 2);
  assert.equal(spendRip(s, cat, T0), 'charge');
  assert.equal(spendRip(s, cat, T0 + 1000), 'charge');
  assert.equal(s.charges, 0);
  assert.equal(spendRip(s, cat, T0 + 2000), 'token');      // the starting Drop Token
  assert.equal(spendRip(s, cat, T0 + 3000), null);
  assert.equal(canRip(s), false);
  assert.equal(msToNextCharge(s, cat, T0 + 6 * HOUR), 6 * HOUR);
  refreshCharges(s, cat, T0 + 12 * HOUR);
  assert.equal(s.charges, 1);
  refreshCharges(s, cat, T0 + 23 * HOUR);
  assert.equal(s.charges, 1);
  refreshCharges(s, cat, T0 + 24 * HOUR);
  assert.equal(s.charges, 2);
  refreshCharges(s, cat, T0 + 300 * HOUR);
  assert.equal(s.charges, 2);
});

test('the recharge timer starts with the first missing charge, and a clock going backwards gives nothing', () => {
  const s = newState(cat, T0);
  refreshCharges(s, cat, T0 + 50 * HOUR);
  spendRip(s, cat, T0 + 50 * HOUR);
  assert.equal(msToNextCharge(s, cat, T0 + 50 * HOUR), 12 * HOUR);
  refreshCharges(s, cat, T0);                               // clock moved back two days
  assert.equal(s.charges, 1);
  refreshCharges(s, cat, T0 + 11 * HOUR);
  assert.equal(s.charges, 1);
});

test('XP levels hand out milestone crates, then the cycle', () => {
  const s = newState(cat, T0);
  s.crates = [];
  const got = addXp(s, cat, 800);
  assert.equal(s.level, 9);
  assert.deepEqual(got, ['cardboard', 'cardboard', 'acrylic', 'cardboard', 'flight', 'acrylic', 'vault', 'cardboard']);
  assert.equal(crateForLevel(cat, 1), null);
  assert.equal(crateForLevel(cat, 16), 'vault');
});

test('duplicates become lace points and unlock flair', () => {
  const s = newState(cat, T0);
  const gr = cat.sneakers.find((x) => x.rarity === 'GR').sku;
  const fnf = cat.sneakers.find((x) => x.rarity === 'FNF').sku;
  assert.deepEqual(addCards(s, cat, [gr, gr, fnf, fnf]).fresh, [gr, fnf]);
  assert.equal(s.lacePoints, 1 + 8);
  assert.equal(unlockFlair(s, cat, 'icy').ok, true);
  assert.equal(s.lacePoints, 3);
  assert.equal(unlockFlair(s, cat, 'patina').reason, 'points');
  assert.equal(toggleFlair(s, gr, 'icy'), true);
  assert.deepEqual(s.collection[gr].flair, ['icy']);
  assert.equal(toggleFlair(s, gr, 'icy'), false);
  assert.equal(toggleFlair(s, gr, 'sail'), null);
});

test('daily missions: same three for a day, progress, claim once', () => {
  const s = newState(cat, T0);
  ensureDaily(s, cat, T0);
  assert.equal(s.missions.list.length, 3);
  const again = newState(cat, T0);
  ensureDaily(again, cat, T0 + HOUR);
  assert.deepEqual(again.missions.list.map((m) => m.id), s.missions.list.map((m) => m.id));
  const m = cat.missions.find((x) => x.id === s.missions.list[0].id);
  const tokens = s.tokens + (m.reward.tokens ?? 0);
  assert.equal(claim(s, cat, m.id), null);
  for (let i = 0; i < m.goal; i++) track(s, cat, m.event);
  assert.ok(claim(s, cat, m.id));
  assert.equal(s.tokens, tokens);
  assert.equal(claim(s, cat, m.id), null);
  assert.equal(ensureDaily(s, cat, T0 + 24 * HOUR), true);
  assert.notEqual(s.missions.day, dayKey(T0));
});

test('raffle: same packs for everyone in a window, one ticket per pick, one pick per pack', () => {
  const slot = raffleSlot(T0);
  const a = collectorPacks(cat, slot);
  assert.deepEqual(a, collectorPacks(cat, slot));
  assert.equal(a.length, 4);
  for (const p of a) assert.equal(p.cards.length, 5);
  const s = newState(cat, T0);
  refreshRaffle(s, T0);
  const order = shuffleForPick(a[0].cards, makeRng(1));
  assert.deepEqual([...order].sort(), [...a[0].cards].sort());
  const tickets = s.tickets;
  const res = rafflePick(s, a[0].key, order, 2);
  assert.equal(res.sku, order[2]);
  assert.equal(s.tickets, tickets - 1);
  assert.equal(rafflePick(s, a[0].key, order, 1).reason, 'used');
  s.tickets = 0;
  assert.equal(rafflePick(s, a[1].key, order, 1).reason, 'no-ticket');
});

test('battle power: arena buff, synergy streak, spotlight', () => {
  const card = cat.sneakers.find((x) => x.synergy === 'Luxury');
  const runway = cat.arenas.find((a) => a.id === 'runway');
  const plain = power(card, 'craft', null, null);
  assert.equal(plain, card.stats.craft);
  assert.equal(power(card, 'craft', runway, null), Math.round(card.stats.craft * 1.15 * 10) / 10);
  assert.equal(power(card, 'craft', null, card), card.stats.craft + STREAK_BONUS);
  assert.equal(power(card, 'craft', null, null, true), Math.round(card.stats.craft * 1.25 * 10) / 10);
});

test('a battle has five rounds, each card once, and a result', () => {
  const opp = opponentOfDay(cat, T0);
  assert.equal(opp.day, 1);
  assert.equal(opponentOfDay(cat, T0 + 5 * 24 * HOUR), null);      // Saturday
  const lineup = suggestLineup(cat, cat.sneakers.map((s) => s.sku), null);
  const b = newBattle(cat, { lineup, opponent: opp, seed: 'x' });
  assert.equal(b.calls.length, ROUNDS);
  let spotUsed = 0;
  while (!b.over) {
    const r = playRound(cat, b, autoPick(cat, b), { spotlight: true });
    if (r.you.spotlight) spotUsed++;
  }
  assert.equal(spotUsed, 1);
  assert.equal(b.you.hand.length, 0);
  assert.equal(new Set(b.you.played).size, ROUNDS);
  assert.ok(['win', 'loss', 'draw'].includes(outcome(b)));
  assert.throws(() => playRound(cat, b, lineup[0]));
});

test('beating Monday to Friday in one week gives one flight case', () => {
  const s = newState(cat, T0);
  s.crates = [];
  const fake = (day) => ({ opponent: { day }, you: { score: 3, total: 1 }, ai: { score: 1, total: 0 } });
  for (let d = 1; d <= 5; d++) recordBattle(s, cat, fake(d), T0 + (d - 1) * 24 * HOUR);
  assert.deepEqual(s.crates, ['flight']);
  recordBattle(s, cat, fake(5), T0 + 4 * 24 * HOUR);
  assert.deepEqual(s.crates, ['flight']);
  recordBattle(s, cat, fake(1), T0 + 7 * 24 * HOUR);              // next week starts over
  assert.deepEqual(s.battle.beaten, [1]);
});

test('a strong lineup beats the weakest rival most of the time', () => {
  const opp = cat.opponents[0];
  const lineup = suggestLineup(cat, cat.sneakers.map((s) => s.sku), cat.arenas.find((a) => a.id === opp.arena));
  let wins = 0;
  for (let i = 0; i < 200; i++) {
    const b = newBattle(cat, { lineup, opponent: opp, seed: i });
    while (!b.over) playRound(cat, b, autoPick(cat, b), { spotlight: b.round === 2 });
    if (outcome(b) === 'win') wins++;
  }
  assert.ok(wins > 150, `wins ${wins}`);
});

test('easter egg rules', () => {
  const banned = cat.sneakers.find((s) => s.banned);
  assert.ok(leagueFine(banned));
  assert.ok(!leagueFine(cat.sneakers.find((s) => !s.banned)));
  assert.ok(hasUv(cat.sneakers.find((s) => s.rarity === 'COLLAB')));
  assert.ok(hasUv(cat.sneakers.find((s) => s.rarity === 'FNF')));
  assert.ok(!hasUv(cat.sneakers.find((s) => s.rarity === 'GRAIL')));
  const d = new ShakeDetector();
  let t = 0;
  assert.equal(d.push(0, 9.8, 0, t), false);
  for (let i = 0; i < 20; i++) assert.equal(d.push(0.1, 9.8, 0.1, (t += 16)), false);  // walking around
  const hits = [];
  for (let i = 0; i < 6; i++) hits.push(d.push(i % 2 ? 18 : -18, 9.8, 0, (t += 60)));
  assert.equal(hits.filter(Boolean).length, 1, 'one shake, then cooldown');
  assert.ok(isDoubleTap({ x: 0, y: 0, t: 0 }, { x: 5, y: 3, t: 200 }));
  assert.ok(!isDoubleTap({ x: 0, y: 0, t: 0 }, { x: 5, y: 3, t: 600 }));
});

test('wall layout: place, swap, LED colours', () => {
  const s = newState(cat, T0);
  const [a, b] = cat.sneakers.map((x) => x.sku);
  assert.equal(place(s, 0, a), false);                              // not owned
  addCards(s, cat, [a, b]);
  assert.ok(place(s, 0, a));
  assert.ok(place(s, 5, b));
  assert.ok(swap(s, 0, 5));
  assert.equal(s.walls[0].slots[0].sku, b);
  const led = s.walls[0].slots[0].led;
  assert.notEqual(cycleLed(s, 0), led);
  assert.equal(filled(s), 2);
  s.activeWall = 1;
  assert.equal(filled(s), 0);
});

test('achievements unlock once; secret ones exist', () => {
  const s = newState(cat, T0);
  assert.equal(unlock(s, 'silica', T0), true);
  assert.equal(unlock(s, 'silica', T0), false);
  addCards(s, cat, [cat.sneakers.find((x) => x.rarity === 'GRAIL').sku]);
  assert.deepEqual(checkCollection(s, cat, T0), ['first-grail']);
});

test('save data: round trip, migration from v1, corrupt data, future data', () => {
  const s = newState(cat, T0);
  addCards(s, cat, [cat.sneakers[0].sku]);
  const back = loadState(serialize(s), cat, T0);
  assert.equal(back.status, 'ok');
  assert.deepEqual(back.state, s);

  const v1 = { v: 1, collection: { [cat.sneakers[0].sku]: { n: 1, at: 1, flair: [] } }, wall: [cat.sneakers[0].sku, null], charges: 1, lastTick: 5, tokens: 0 };
  const mig = loadState(JSON.stringify(v1), cat, T0);
  assert.equal(mig.status, 'migrated');
  assert.equal(mig.state.v, SAVE_VERSION);
  assert.equal(mig.state.walls.length, 3);
  assert.equal(mig.state.walls[0].slots[0].sku, cat.sneakers[0].sku);
  assert.equal(mig.state.charges, 1);
  assert.equal(mig.state.lacePoints, 0);
  assert.ok(mig.state.settings.theme);

  assert.equal(loadState('{not json', cat, T0).status, 'corrupt');
  assert.equal(loadState(JSON.stringify({ v: 99, collection: {} }), cat, T0).status, 'corrupt');

  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const store = makeStore(storage, cat);
  storage.setItem(SAVE_KEY, '{broken');
  assert.equal(store.load(T0).status, 'corrupt');
  assert.equal(mem.get(`${SAVE_KEY}.corrupt`), '{broken');
  assert.ok(store.save(s));
  assert.equal(store.load(T0).status, 'ok');
});
