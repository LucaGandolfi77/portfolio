import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../src/save.js';
import { createMatch } from '../src/sim/modes.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('fresh save owns the skiff and some sovereigns', () => { const s = new Save(mem()); assert.ok(s.d.owned.skiff); assert.ok(s.d.sov > 0); assert.equal(s.d.up.boiler, 0); });

test('buying needs currency, spends it and persists', () => {
  const st = mem(); const s = new Save(st);
  assert.ok(!s.buyShip('cruiser'), 'cannot afford the cruiser yet');
  s.d.sov = 5000; s.d.xp = 2000;
  assert.ok(s.buyShip('cruiser')); assert.equal(s.d.sov, 4100); assert.equal(s.d.xp, 1650);
  assert.ok(!s.buyShip('cruiser'), 'already owned');
  assert.ok(s.buyUpgrade('boiler')); assert.ok(s.buyUpgrade('boiler')); assert.ok(s.buyUpgrade('boiler')); assert.ok(!s.buyUpgrade('boiler'), 'max level');
  assert.ok(s.buyHead('eagle')); assert.equal(s.d.head, 'eagle');
  const again = new Save(st);
  assert.equal(again.d.up.boiler, 3); assert.ok(again.d.owned.cruiser); assert.equal(again.d.head, 'eagle');
});

test('rewards and records after a match', () => {
  const w = createMatch('domination', { seed: 2, playerClass: 'cruiser' });
  w.player.stat.dmg = 4000; w.player.stat.kills = 2; w.result = { winner: 0, reason: 'points' }; w.score[0] = 1000;
  const r = w.reward(); assert.ok(r.sov > 300 && r.xp > 100);
  const s = new Save(mem()); const before = s.d.sov; s.award(r, w);
  assert.equal(s.d.sov, before + r.sov); assert.equal(s.d.rec.wins, 1); assert.equal(s.d.rec.kills, 2);
});

test('corrupt storage falls back to a fresh save', () => { const st = { getItem: () => '{nope', setItem() {} }; const s = new Save(st); assert.ok(s.d.owned.skiff); });
