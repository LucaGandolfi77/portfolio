import test from 'node:test';
import assert from 'node:assert/strict';
import * as SIM from '../js/sim.js';
import * as D from '../js/daily.js';
import { genFloor } from '../js/dungeon.js';
import { DUNGEONS } from '../js/data/dungeons.js';

test('daily: the same date gives the same run, different dates differ', () => {
  const a = D.dailyConfig('2027-03-05', 10), b = D.dailyConfig('2027-03-05', 10);
  assert.deepEqual(a, b);
  const seen = new Set(); for (let d = 1; d <= 28; d++) seen.add(D.dailyConfig(`2027-03-${String(d).padStart(2, '0')}`, 10).modId);
  assert.ok(seen.size >= 4, 'modifiers vary across a month');
  assert.equal(D.dailyConfig('2027-03-05', 20).lvl > a.lvl, true);
  assert.equal(D.yesterdayOf('2027-03-01'), '2027-02-28'); assert.equal(D.yesterdayOf('2027-01-01'), '2026-12-31');
});
test('daily: floors are identical for everybody and modifiers change them', () => {
  const cfg = D.dailyConfig('2027-04-04', 12); D.applyDaily(cfg);
  const f1 = genFloor('daily', 1, cfg.seed), f2 = genFloor('daily', 1, cfg.seed);
  assert.deepEqual([...f1.tiles], [...f2.tiles]); assert.deepEqual(f1.enemies.map((e) => e.group), f2.enemies.map((e) => e.group));
  assert.equal(genFloor('daily', 5, cfg.seed).bossdoor !== null, true); assert.equal(genFloor('daily', 4, cfg.seed).stairs !== null, true);
  const base = { ...cfg, mods: {} }, crowd = { ...cfg, mods: { enemies: 2 } }, calm = { ...cfg, mods: { enemies: -2 } };
  D.applyDaily(base); const n0 = genFloor('daily', 3, cfg.seed).enemies.length;
  D.applyDaily(crowd); const n1 = genFloor('daily', 3, cfg.seed).enemies.length;
  D.applyDaily(calm); const n2 = genFloor('daily', 3, cfg.seed).enemies.length;
  assert.ok(n1 > n0 && n2 < n0 && n2 >= 2);
  D.applyDaily({ ...cfg, mods: { chests: 2 } }); assert.ok(genFloor('daily', 2, cfg.seed).chests.length >= 3);
  D.applyDaily(cfg); for (const e of genFloor('daily', 2, cfg.seed).enemies) for (const g of e.group) assert.ok(g.lv >= 1);
  assert.equal(DUNGEONS.daily.floors, 5);
});
test('daily: one prize per day, streak counts consecutive winning days', () => {
  const s = SIM.newGame('D', 1), out = [];
  let c = D.dailyConfig('2027-05-01', 8);
  assert.equal(D.recordDaily(s, c, { floors: 3, won: false }), null); assert.equal(D.dailyDone(s, '2027-05-01'), false);
  const p1 = D.recordDaily(s, c, { floors: 5, won: true }, out); assert.equal(p1.streak, 1); assert.equal(D.dailyDone(s, '2027-05-01'), true); assert.ok(s.money > 60);
  const m = s.money; assert.equal(D.recordDaily(s, c, { floors: 5, won: true }), null); assert.equal(s.money, m);     // no second payout the same day
  const p2 = D.recordDaily(s, D.dailyConfig('2027-05-02', 8), { floors: 5, won: true }); assert.equal(p2.streak, 2); assert.ok(p2.money > p1.money);
  const p3 = D.recordDaily(s, D.dailyConfig('2027-05-05', 8), { floors: 5, won: true }); assert.equal(p3.streak, 1);   // gap: streak restarts
  assert.equal(s.daily.log.length, 5); assert.equal(s.daily.best, 5);
});
test('daily: the activity is offered after the Gym and disappears once today is won', () => {
  const s = SIM.newGame('D', 2); s.flags.afterhours = true; assert.equal(SIM.availableActivities(s, '2027-05-01').some((a) => a.dungeon === 'daily'), false);
  s.flags.gym_done = true; assert.equal(SIM.availableActivities(s, '2027-05-01').some((a) => a.dungeon === 'daily'), true);
  D.recordDaily(s, D.dailyConfig('2027-05-01', 8), { floors: 5, won: true });
  assert.equal(SIM.availableActivities(s, '2027-05-01').some((a) => a.dungeon === 'daily'), false); assert.equal(SIM.availableActivities(s, '2027-05-02').some((a) => a.dungeon === 'daily'), true);
});
