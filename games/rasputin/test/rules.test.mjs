/** The central rule, the second life and the choices, measured on the real simulation. */
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, NO_INPUT } from '../src/sim/sim.js'; import { WEAPONS, SPELLS, DIFF } from '../src/data/arms.js'; import { newRun } from '../src/app/run.js'; import { Bot } from './_bot.mjs';
const room = (o = {}, run = {}) => { const S = new Sim({ place: 'palazzo', zone: 0, run: { ...newRun('normale'), ...run }, seed: 5, ...o }); S.hold = true; S.drain(); return S; };
const go = (S, n, i = {}) => { const all = []; for (let k = 0; k < n; k++) { S.step({ ...NO_INPUT, ...i }); all.push(...S.drain()); } return all; };
test('shooting raises the pressure, a spell vents it and blesses the gun', () => { const S = room(), p0 = S.p.press; go(S, 60, { fire: true, aim: 0 }); assert.ok(S.p.press > p0 + 10); const ev = go(S, 40, { cast: 0 }); assert.ok(ev.some((e) => e.type === 'cast')); assert.ok(S.p.press < p0 + 10); assert.ok(S.p.blessT > 0); });
test('in the red a spell is a prodigy; below it is not', () => { for (const [press, want] of [[40, false], [88, true]]) { const S = room(); S.p.press = press; S.p.since = 0; const c = go(S, 30, { cast: 0 }).find((e) => e.type === 'cast'); assert.equal(!!c.prodigy, want, `${press}`); } });
test('past the end of the gauge every gun jams, and comes back', () => { for (const id of Object.keys(WEAPONS)) { const S = room({}, { arms: [id, 'olga'] }); S.p.press = 97; S.p.since = 0; const ev = go(S, 90, { fire: true, aim: 0 }); assert.ok(ev.some((e) => e.type === 'jam'), id); go(S, 240); assert.equal(S.p.jam <= 0, true, id); } });
test('every spell works and leaves its own blessing', () => { const seen = new Set(); for (const id of Object.keys(SPELLS)) { const S = room({}, { spells: [id, ...Object.keys(SPELLS).filter((x) => x !== id).slice(0, 2)] }); S.p.press = 60; S.p.since = 0; const ev = go(S, 60, { cast: 0 }); assert.ok(ev.some((e) => e.type === 'cast' && e.spell === id), id); seen.add(S.p.bless); } assert.equal(seen.size, Object.keys(SPELLS).length); });
test('“No.” costs life, runs out, and is not offered at the hardest level', () => {
  for (const d of Object.keys(DIFF)) { const S = room({}, { diff: d }); let n = 0; while (S.over !== 'dead' && n < 9) { S.p.safe = 0; S.p.hp = 0; S.p.down = 4; const cap = S.p.cap; go(S, 20, { no: true }); if (S.p.down <= 0 && !S.over) { n++; assert.ok(S.p.cap < cap); assert.ok(S.p.hp > 0); } else go(S, 400); } assert.equal(n, DIFF[d].refusals, d); }
});
test('the same seed and the same hands give the same fight', () => { const run = () => { const S = room(); S.hold = false; const b = new Bot(S, { seed: 4 }); for (let i = 0; i < 1500; i++) S.step(b.input()); return JSON.stringify([S.p.x, S.p.z, S.p.hp, S.foes.map((f) => [f.kind, f.x, f.hp])]); }; assert.equal(run(), run()); });
test('what you did for others comes back in the last place, and only there', () => {
  const at = (place, choice) => new Sim({ place, zone: place === 'caldaia' ? 0 : 0, run: { ...newRun('normale'), choice }, seed: 2 }); const base = { ...DIFF.normale };
  assert.equal(at('caldaia', { campana: 'suona' }).refusals, base.refusals + 1); assert.ok(at('caldaia', { campana: 'ferma' }).diff.tell > base.tell); assert.equal(at('torre', { campana: 'suona' }).refusals, base.refusals); assert.deepEqual(DIFF.normale, base, 'the shared numbers are never touched');
  const foes = (c) => { const S = at('caldaia', c); for (let i = 0; i < 100; i++) S.step(NO_INPUT); return S.foes.length; }; assert.equal(foes({ fuochisti: 'libera' }), foes({}) - 1);
  const boss = (c, refusals = 0) => { const S = new Sim({ place: 'caldaia', zone: 3, run: { ...newRun('normale'), choice: c, refusals }, seed: 2 }); for (let i = 0; i < 120; i++) S.step(NO_INPUT); return S.boss.max; }; assert.ok(boss({ chiave: 'tieni' }) < boss({})); assert.ok(boss({}, 8) > boss({}));
});

test('each level is harder than the one before, in every number', () => {
  const L = ['facile', 'normale', 'difficile', 'comitato'].map((k) => DIFF[k]); for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; for (const k of ['tell', 'heal', 'pace', 'refusals']) assert.ok(b[k] < a[k], k); for (const k of ['hurt', 'hp', 'speed', 'tokens']) assert.ok(b[k] > a[k], k); assert.ok(b.grow >= a.grow); }
  const healed = (diff) => { const S = room({}, { diff }); S.p.hp = 10; S.p.press = 60; go(S, 1, { cast: 2 }); return S.p.hp - 10; }; assert.ok(healed('comitato') > 0 && healed('comitato') < healed('facile') * .6);
});
test('the boss is on stage before it speaks, and only once', () => {
  const S = new Sim({ place: 'palazzo', zone: 3, run: newRun('normale'), seed: 3 }); S.raise(); S.raise(); assert.equal(S.foes.filter((f) => f.boss).length, 1); assert.equal(S.drain().filter((e) => e.type === 'boss').length, 1); assert.ok(S.boss.safe); for (let i = 0; i < 300; i++) S.step(NO_INPUT); assert.equal(S.foes.filter((f) => f.boss).length, 1);
  const R = new Sim({ place: 'palazzo', zone: 0, run: newRun('normale'), seed: 3 }); R.raise(); assert.ok(!R.boss);
});
