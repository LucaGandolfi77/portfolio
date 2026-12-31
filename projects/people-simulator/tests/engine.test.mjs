import test from 'node:test';
import assert from 'node:assert/strict';

import { Simulator } from '../js/engine.js';
import { seeded, dailySeed } from '../js/rng.js';
import { USA } from '../js/model.js';
import { EVENTS } from '../js/config.js';

test('engine: simulator starts at the afternoon and steps one hour', () => {
  const sim = new Simulator();
  assert.equal(sim.time.getHours(), 17);
  const before = new Date(sim.time);
  sim.step();
  assert.equal(sim.time.getTime() - before.getTime(), 3600000);
  assert.ok(sim.state);
  assert.equal(sim.state.name, null);
  assert.ok(sim.state.population > 300e6);
  assert.equal(sim.state.population, USA.pop);
});

test('engine: stepDay advances 24 hours', () => {
  const sim = new Simulator();
  const before = new Date(sim.time);
  sim.stepDay();
  assert.equal(sim.time.getTime() - before.getTime(), 24 * 3600000);
});

test('engine: pause stops updates and toggle resumes', () => {
  const sim = new Simulator();
  assert.equal(sim.toggle(), false);
  const before = sim.time.getTime();
  sim.update(100);
  assert.equal(sim.time.getTime(), before);
  assert.equal(sim.toggle(), true);
  sim.update(1.2);
  assert.ok(sim.time.getTime() > before);
});

test('engine: speed scales simulated hours', () => {
  const sim = new Simulator();
  sim.setSpeed(20);
  const before = sim.time.getTime();
  sim.update(0.5);
  assert.equal(sim.time.getTime() - before, 10 * 3600000);
});

test('engine: jumpTo sets the hour and recomputes', () => {
  const sim = new Simulator();
  sim.jumpTo(11);
  assert.equal(sim.time.getHours(), 11);
  assert.ok(sim.state && sim.state.mix);
});

test('engine: recompute selects state population and triggers onChange hook', () => {
  const calls = [];
  const sim = new Simulator({ onChange: (s) => calls.push(s) });
  assert.equal(calls.length, 0);
  const state = sim.recompute('California');
  assert.equal(calls.length, 1);
  assert.equal(state.name, 'California');
  assert.equal(state.dominant, Object.entries(state.mix).sort((a, b) => b[1] - a[1])[0][0]);
  assert.equal(Object.values(state.mix).reduce((a, b) => a + b, 0), 100);
  assert.equal(state.population, 38965193);
  assert.deepEqual(sim.snapshot('Texas').name, 'Texas');
  assert.equal(calls.length, 2);
});

test('engine: setEvent updates event and recomputes; setTime jumps', () => {
  const sim = new Simulator();
  sim.jumpTo(11);
  sim.recompute('Florida');
  const normalWork = sim.state.mix.work;
  sim.setEvent('holiday');
  assert.equal(sim.event, 'holiday');
  assert.ok(sim.state.mix.work < normalWork);
  for (const ev of EVENTS) {
    sim.setEvent(ev.id);
    assert.equal(sim.event, ev.id);
    assert.equal(Object.values(sim.state.mix).reduce((a, b) => a + b, 0), 100);
  }
  const target = new Date('2026-06-01T12:00:00Z');
  sim.setTime(target);
  assert.equal(sim.time.toISOString(), target.toISOString());
  assert.ok(sim.tickCount > 0);
});

test('engine: deterministic RNG and dailySeed', () => {
  const a = seeded(777);
  const b = seeded(777);
  for (let i = 0; i < 5; i += 1) assert.equal(a(), b());
  const c = seeded(778);
  assert.notEqual(seeded(777)(), c());
  assert.equal(seeded(0)(), seeded(1)());
  assert.notEqual(dailySeed(new Date(2026, 0, 15)), dailySeed(new Date(2026, 0, 16)));
  assert.equal(dailySeed(new Date(2026, 4, 3)), 20260503);
});
