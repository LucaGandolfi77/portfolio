import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSave, writeSave, defaultSave, KEY } from '../js/core/save.js';
import { TROPHIES, newTrophies, foldRun, emptyTotals } from '../js/core/trophies.js';

const mem = (init = {}) => { const m = { ...init }; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; };

test('a fresh save is the default; writing and reading round-trips', () => {
  const st = mem(); const s = loadSave(st); assert.deepEqual(s, defaultSave());
  s.best = 1200; s.totals.rings = 7; s.trophies = ['first']; s.opts.invYaw = true; s.opts.sensitivity = 1.2;
  assert.ok(writeSave(st, s)); const r = loadSave(st);
  assert.equal(r.best, 1200); assert.equal(r.totals.rings, 7); assert.deepEqual(r.trophies, ['first']); assert.equal(r.opts.invYaw, true); assert.equal(r.opts.sensitivity, 1.2);
});

test('0.1.0 keys are migrated (options, trophies, best) once', () => {
  const st = mem({ vola_opts_v1: JSON.stringify({ invYaw: true, invClimb: false, invRoll: true }), vola_trophies_v1: JSON.stringify(['first', 'alt']), vola_best_v1: '2300' });
  const s = loadSave(st);
  assert.equal(s.best, 2300); assert.deepEqual(s.trophies, ['first', 'alt']); assert.equal(s.opts.invYaw, true); assert.equal(s.opts.invRoll, true); assert.equal(s.opts.invClimb, false); assert.ok(s.seen);
  writeSave(st, s); st.setItem('vola_best_v1', '999999'); assert.equal(loadSave(st).best, 2300, 'the v2 save wins');
});

test('corrupt or hostile saves cannot break the game', () => {
  assert.deepEqual(loadSave(mem({ [KEY]: '{not json' })), defaultSave());
  const s = loadSave(mem({ [KEY]: JSON.stringify({ best: 'lots', totals: { rings: -5, dist: null }, trophies: [1, 'x', null], opts: { sensitivity: 99, mode: 'evil', sound: 'yes' } }) }));
  assert.equal(s.best, 0); assert.equal(s.totals.rings, 0); assert.deepEqual(s.trophies, ['x']); assert.equal(s.opts.sensitivity, 1.6); assert.equal(s.opts.mode, 'touch'); assert.equal(s.opts.sound, true);
  assert.equal(loadSave(null).best, 0); assert.equal(writeSave(null, s), false);
  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } }; assert.equal(writeSave(full, s), false);
});

test('trophies: ids are unique, thresholds fire once, and the "alt" one is no longer free at take-off', () => {
  assert.equal(new Set(TROPHIES.map((t) => t.id)).size, TROPHIES.length);
  const totals = emptyTotals(), un = new Set();
  assert.deepEqual(newTrophies(totals, un), [], 'nothing at the start (0.1.0 gave ALTA QUOTA for free)');
  totals.time = 31; totals.rings = 5;
  assert.deepEqual(newTrophies(totals, un).map((t) => t.id).sort(), ['first', 'rings5']);
  assert.deepEqual(newTrophies(totals, un), [], 'only once');
  totals.maxAlt = 171; totals.bestLevel = 5; totals.thermalT = 31; totals.skims = 3;
  assert.deepEqual(newTrophies(totals, un).map((t) => t.id).sort(), ['alt', 'level5', 'skim', 'thermal']);
});

test('foldRun accumulates deltas and keeps the bests', () => {
  const t = emptyTotals();
  foldRun(t, { time: 10, rings: 2, dist: 300 }, { maxAlt: 120, time: 10, level: 1 });
  foldRun(t, { time: 20, rings: 4, dist: 500, dives: 1 }, { maxAlt: 90, time: 30, level: 2 });
  assert.equal(t.time, 30); assert.equal(t.rings, 6); assert.equal(t.dist, 800); assert.equal(t.dives, 1); assert.equal(t.maxAlt, 120); assert.equal(t.bestRunTime, 30); assert.equal(t.bestLevel, 2);
});
