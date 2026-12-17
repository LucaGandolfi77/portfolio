import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.mjs';
import { RTP } from '../js/rtp.mjs';
import { simulate } from '../sim/rtp.mjs';

// A board with no clusters: no two neighbours match.
const quiet = () => Array.from({ length: 36 }, (_, i) =>
  E.makeCell(E.CREATURES[((i % 6) + 2 * Math.floor(i / 6)) % 6]));
const put = (grid, index, kind, size = 1) => { grid[index] = E.makeCell(kind, size); return grid[index]; };

test('a quiet board has no cluster', () => {
  assert.equal(E.findClusters(quiet()).length, 0);
});

test('size counts toward the cluster, but a lone creature never wins', () => {
  const grid = quiet();
  grid.forEach((_, i) => put(grid, i, 'pearl'));
  put(grid, 30, 'jelly', 3);
  assert.equal(E.findClusters(grid).length, 0);
  put(grid, 31, 'jelly', 2);
  assert.equal(E.findClusters(grid)[0].total, 5);
});

test('the biggest creature survives, grows and falls; pearls raise the multiplier', () => {
  const grid = quiet();
  for (let i = 30; i < 35; i++) put(grid, i, 'puffer');
  const big = put(grid, 25, 'puffer', 2);
  put(grid, 24, 'pearl');
  const result = E.step(grid, 1, E.seeded(3));
  assert.equal(result.pearls, 1);
  assert.equal(result.multiplier, 2);
  assert.equal(result.win, E.pay('puffer', 7) * 2);
  const survivor = grid.find((c) => c.id === big.id);
  assert.equal(survivor.size, 3);
  assert.ok(grid.indexOf(survivor) >= 30, 'it fell to the bottom row');
  assert.ok(result.removedIds.every((id) => !grid.some((c) => c.id === id)));
  assert.equal(grid.length, 36);
});

test('a fully grown creature bursts with its cluster, so cascades end', () => {
  const grid = quiet();
  const old = put(grid, 30, 'crab', E.MAX_GROWTH);
  put(grid, 31, 'crab', 2);
  E.step(grid, 1, E.seeded(1));
  assert.ok(!grid.some((c) => c.id === old.id));
});

test('pays never decrease with a bigger cluster and whole credits come out of every bet', () => {
  for (const k of E.CREATURES) {
    for (let n = E.MIN_TOTAL + 1; n <= 40; n++) assert.ok(E.pay(k, n) >= E.pay(k, n - 1));
    for (const v of E.PAYTABLE[k]) for (const bet of E.BETS) assert.ok(Number.isInteger(v * bet / 100));
  }
});

test('rounds are consistent: totals, free spin limits and the win cap', () => {
  const rng = E.seeded(99);
  let withFree = 0;
  for (let i = 0; i < 20000; i++) {
    const r = E.playRound(rng, { record: true });
    const sum = Math.min(r.base.win, E.MAX_WIN_X * 100) + r.free.reduce((a, s) => a + s.paid, 0);
    assert.equal(r.total, sum);
    assert.ok(r.total <= E.MAX_WIN_X * 100);
    assert.ok(r.free.length <= E.FREE_LIMIT);
    assert.equal(r.base.steps.reduce((a, s) => a + s.win, 0), r.base.win);
    if (r.free.length) { withFree++; assert.ok(r.base.pearls >= E.FREE_TRIGGER); }
  }
  assert.ok(withFree > 0);
});

test('simulated RTP matches the published figure', () => {
  const sim = simulate(600000, 2026);
  assert.ok(Math.abs(sim.rtp - RTP.rtp) < 4 * sim.stderr, `rtp ${sim.rtp} ± ${sim.stderr}`);
  assert.ok(sim.rtp < 0.99 && sim.rtp > 0.93);
  assert.ok(Math.abs(sim.hitRate - RTP.hitRate) < 0.005);
});
