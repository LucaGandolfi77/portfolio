/* Fight simulation tests: determinism, the rock-paper-scissors rules, rounds, AI. node tests/sim-test.mjs */
import assert from 'node:assert/strict';
import { createFight, step, runFight, telegraph, PERFECT_WINDOW } from '../js/sim/fight.js';
import { makeAI, POLICIES } from '../js/sim/ai.js';
import { GEAR, ROOSTERS, PLAYABLE } from '../js/content/roosters.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL', name); throw e; } };

const fresh = (a = 'pepe', b = 'pepe', extra = {}) => {
  const f = createFight({ seed: 3, a: { id: a }, b: { id: b }, gearDefs: GEAR, ...extra });
  while (f.phase !== 'fight') step(f, []);
  return f;
};
const run = (f, n, ia = () => ({}), ib = () => ({})) => { const ev = []; for (let i = 0; i < n; i++) { step(f, [ia(i), ib(i)]); ev.push(...f.events); } return ev; };

test('same seed and inputs replay the same fight', () => {
  const go = () => runFight({ seed: 42, a: { id: 'kiki' }, b: { id: 'bruno' }, gearDefs: GEAR }, makeAI({ seed: 1 }), makeAI({ seed: 2 }));
  const x = go(), y = go();
  assert.equal(x.tick, y.tick); assert.equal(x.winner, y.winner);
  assert.deepEqual(x.fighters.map((F) => F.hp), y.fighters.map((F) => F.hp));
});

test('a jab that is not answered lands', () => {
  const f = fresh(); const B = f.fighters[1];
  const ev = run(f, 20, (i) => ({ jab: i === 0 }));
  assert.ok(ev.some((e) => e.type === 'hit' && e.side === 0));
  assert.ok(B.hp < B.hpMax);
});

test('guard stops a jab and bounces the attacker', () => {
  const f = fresh(); const B = f.fighters[1];
  const ev = run(f, 20, (i) => ({ jab: i === 0 }), () => ({ guard: true }));
  assert.equal(B.hp, B.hpMax);
  assert.ok(ev.some((e) => e.type === 'block')); assert.ok(ev.some((e) => e.type === 'bounce'));
});

test('a heavy breaks the guard', () => {
  const f = fresh();
  const ev = run(f, 40, (i) => ({ heavy: i === 0 }), () => ({ guard: true }));
  assert.ok(ev.some((e) => e.type === 'guardbreak'));
  assert.ok(f.fighters[1].hp < f.fighters[1].hpMax);
});

test('a jab interrupts a heavy wind-up', () => {
  const f = fresh();
  const ev = run(f, 30, (i) => ({ heavy: i === 0 }), (i) => ({ jab: i === 2 }));
  assert.ok(ev.some((e) => e.type === 'interrupt' && e.side === 1));
  assert.equal(f.fighters[1].hp, f.fighters[1].hpMax);
});

test('dodging in the last ticks of a heavy wind-up is a Counter!, too early is a plain whiff', () => {
  const windup = fresh().fighters[0].moves.heavy.windup;
  const f = fresh();
  const at = windup - 4;  // inside the perfect window
  const ev = run(f, 60, (i) => ({ heavy: i === 0 }), (i) => ({ dodge: i === at ? 1 : 0 }));
  assert.ok(ev.some((e) => e.type === 'counter' && e.side === 1), 'counter');
  assert.equal(f.fighters[1].hp, f.fighters[1].hpMax);
  const g = fresh();
  const ev2 = run(g, 60, (i) => ({ heavy: i === 0 }), (i) => ({ dodge: i === windup - PERFECT_WINDOW - 6 ? 1 : 0 }));
  assert.ok(!ev2.some((e) => e.type === 'counter'));
});

test('the counter bonus multiplies the next hit', () => {
  const f = fresh(); const windup = f.fighters[0].moves.heavy.windup;
  const ev = run(f, 90, (i) => ({ heavy: i === 0 }), (i) => ({ dodge: i === windup - 4 ? 1 : 0, heavy: i === windup + 2 }));
  const hit = ev.find((e) => e.type === 'hit' && e.side === 1);
  assert.ok(hit && hit.counterHit, 'counter hit');
});

test('unblockable specials go through guard', () => {
  const f = fresh('bruno', 'pepe'); f.fighters[0].meter = 100;
  const ev = run(f, 60, (i) => ({ special: i === 0 }), () => ({ guard: true }));
  assert.ok(ev.some((e) => e.type === 'hit' && e.side === 0 && e.dmg >= 20));
});

test('Calm Palm reflects a hit', () => {
  const f = fresh('ovidio', 'pepe'); f.fighters[0].meter = 100;
  const ev = run(f, 40, (i) => ({ special: i === 0 }), (i) => ({ jab: i === 4 }));
  assert.ok(ev.some((e) => e.type === 'reflect'));
  assert.ok(f.fighters[1].hp < f.fighters[1].hpMax);
});

test('Nebbia can feint a heavy into a jab', () => {
  const f = fresh('nebbia', 'pepe');
  const ev = run(f, 40, (i) => ({ heavy: i === 0, jab: i === 10 }));
  assert.ok(ev.some((e) => e.type === 'feint'));
});

test('taunting fills the special meter', () => {
  const f = fresh('rocco', 'pepe');
  run(f, 60, (i) => ({ taunt: i === 0 }));
  assert.ok(f.fighters[0].meter >= 40);
});

test('stamina runs out and the fighter gets winded', () => {
  const f = fresh();
  const ev = run(f, 400, () => ({ heavy: true }), () => ({ guard: true }));
  assert.ok(ev.some((e) => e.type === 'winded' && e.side === 0));
});

test('telegraph reports the wind-up kind and time left', () => {
  const f = fresh();
  run(f, 3, (i) => ({ heavy: i === 0 }));
  const t = telegraph(f.fighters[0]);
  assert.equal(t.kind, 'heavy'); assert.ok(t.left > 0 && t.left < t.total);
});

test('gear changes the move table', () => {
  const plain = createFight({ seed: 1, a: { id: 'pepe' }, b: { id: 'pepe' }, gearDefs: GEAR }).fighters[0];
  const wrapped = createFight({ seed: 1, a: { id: 'pepe', gear: ['wraps', 'feather'] }, b: { id: 'pepe' }, gearDefs: GEAR }).fighters[0];
  assert.ok(wrapped.moves.jab.windup < plain.moves.jab.windup);
  assert.ok(wrapped.moves.heavy.dmg < plain.moves.heavy.dmg);
  assert.ok(wrapped.perfect > plain.perfect);
});

test('training stats help but are capped', () => {
  const base = createFight({ seed: 1, a: { id: 'pepe' }, b: { id: 'pepe' }, gearDefs: GEAR }).fighters[0];
  const max = createFight({ seed: 1, a: { id: 'pepe', stats: { power: 99, stamina: 10 } }, b: { id: 'pepe' }, gearDefs: GEAR }).fighters[0];
  assert.ok(Math.abs(max.moves.jab.dmg / base.moves.jab.dmg - 1.25) < 1e-9);
  assert.ok(max.stMax > base.stMax);
});

test('a fight ends with a winner after 2 round wins, within a few minutes', () => {
  for (const r of ROOSTERS) {
    const f = runFight({ seed: 9, a: { id: r.id }, b: { id: 'pepe' }, gearDefs: GEAR }, makeAI({ seed: 3 }), makeAI({ seed: 4 }));
    assert.equal(f.phase, 'over'); assert.ok(f.winner === 0 || f.winner === 1);
    assert.equal(Math.max(...f.wins), 2); assert.ok(f.tick < 60 * 60 * 4);
  }
});

test('degenerate tactics lose to the Normal CPU', () => {
  for (const [name, mk] of Object.entries(POLICIES)) {
    let w = 0;
    for (let i = 0; i < 14; i++) { const r = PLAYABLE[i % PLAYABLE.length].id; if (runFight({ seed: 100 + i, a: { id: r }, b: { id: 'pepe' }, gearDefs: GEAR }, mk(), makeAI({ seed: i })).winner === 0) w++; }
    assert.ok(w / 14 <= 0.35, `${name} won ${w}/14`);
  }
});

console.log(`sim-test: ${passed} passed`);
