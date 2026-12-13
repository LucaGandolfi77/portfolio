import test from 'node:test';
import assert from 'node:assert/strict';
import * as SIM from '../js/sim.js';
import * as P from '../js/party.js';
import * as F from '../js/fusion.js';

const fresh = () => { const s = SIM.newGame('T', 5); P.ensureParty(s); return s; };
test('same arcana stays, different arcana mix', () => {
  assert.equal(F.resultArcana('dodgeling', 'rim_rat'), 'varsity');
  assert.notEqual(F.resultArcana('dodgeling', 'pop_quiz'), 'varsity');
});
test('remix consumes parents and creates a child with inherited skills', () => {
  const s = fresh(); P.recruit(s, 'dodgeling', 3); P.recruit(s, 'pop_quiz', 3); P.recruit(s, 'rim_rat', 4);
  const [a, b] = s.roster.filter((e) => e.uid !== s.chars.you.echo).slice(0, 2), n = s.roster.length;
  const pv = F.preview(s, a, b); assert.ok(pv.sp && pv.lv >= 3);
  const child = F.remix(s, a.uid, b.uid); assert.ok(child); assert.equal(s.roster.length, n - 1);
  assert.ok(!s.roster.includes(a) && !s.roster.includes(b));
});
test('cannot remix the Echo you have equipped', () => {
  const s = fresh(); P.recruit(s, 'dodgeling', 3);
  assert.equal(F.remix(s, s.chars.you.echo, s.roster[1].uid), null);
});
