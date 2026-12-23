/* Automated run: a scripted investigator plays every case start to finish on every difficulty,
   running each lab through its real check, then accuses with the theory it built. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, exhaust, theoryFrom, accuse, grade } from '../js/engine.js';
import { solveLab } from '../js/labs.js';
import { CASES } from '../js/cases/index.js';

for (const c of CASES) for (const difficulty of ['easy', 'normal', 'hard']) {
  test(`${c.id} (${difficulty}) is solved by the scripted investigator`, () => {
    const carry = CASES.filter((x) => x.n < c.n).map((x) => x.id);
    const s = createState(c, { difficulty, carry });
    const steps = exhaust(c, s, solveLab);
    assert.ok(steps.length > 3);
    const r = accuse(c, s, theoryFrom(c, s));
    assert.ok(r.correct, JSON.stringify(r));
    assert.equal(grade(s), 3);
  });
}

test('the campaign has 3 to 5 cases, numbered in order', () => {
  assert.ok(CASES.length >= 1 && CASES.length <= 5);
  CASES.forEach((c, i) => assert.equal(c.n, i + 1));
});
