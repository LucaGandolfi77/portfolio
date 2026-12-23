import test from 'node:test'; import assert from 'node:assert/strict'; import * as E from '../js/engine.js'; import { CASES } from '../js/cases/index.js';
const c = CASES[0], fresh = (o) => E.createState(c, o);
test('nothing can be examined, heard or tested before its time', () => {
  const s = fresh(); for (const f of c.finds.filter((f) => f.needs)) assert.equal(E.examine(c, s, f.id).ok, false); for (const l of c.labs) assert.equal(E.lab(c, s, l.id).ok, false); for (const [id, t] of Object.entries(c.talk)) if (t.hidden || t.needs) assert.equal(E.hear(c, s, id).ok, false);
});
test('a wrong Stop costs patience, a new fact brings the witness back', () => {
  const s = fresh({ difficulty: 'normal' }); E.exhaust(c, s); s.broken = []; const id = s.heard.find((x) => !c.talk[x].lie), who = c.talk[id].who, f = s.facts[0];
  assert.equal(E.stop(c, s, id, f).reason, 'wrong'); assert.equal(E.stop(c, s, id, f).onBreak, true); assert.equal(E.stop(c, s, id, f).reason, 'break'); assert.ok(E.onBreak(c, s, who));
  s.facts = s.facts.slice(0, -1); const lost = Object.keys(c.facts).find((x) => !s.facts.includes(x)); E.gain(c, s, [lost]); assert.equal(E.onBreak(c, s, who), false);
});
test('a closed case accepts no more moves', () => { const s = fresh(); E.exhaust(c, s); E.solve(c, s); assert.equal(s.status, 'closed'); assert.equal(E.examine(c, s, c.finds[0].id).ok, false); assert.equal(E.submit(c, s).ok, false); });
test('stars go down with burned takes, wrong stops and hints, never below one', () => { assert.equal(E.grade({ result: 'true', burned: 0, wrongStops: 0, hints: 0 }), 3); assert.equal(E.grade({ result: 'true', burned: 1, wrongStops: 0, hints: 0 }), 2); assert.equal(E.grade({ result: 'true', burned: 2, wrongStops: 9, hints: 9 }), 1); assert.equal(E.grade({ result: 'staged', burned: 0, wrongStops: 0, hints: 0 }), 0); });
test('how earlier cases ended changes what can be known in the last one', () => {
  const l = CASES.at(-1); assert.ok((l.pastFacts || []).length); const all = (r) => { const s = E.createState(l, { past: Object.fromEntries(CASES.slice(0, 3).map((x) => [x.id, { result: r }])) }); E.exhaust(l, s); return s; };
  assert.notDeepEqual([...all('true').facts].sort(), [...all('staged').facts].sort());
});
