import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, examine, hear, contest, runLab, accuse, hint, grade, exhaust, theoryFrom } from '../js/engine.js';
import { solveLab, checkLab, LAB_TYPES, oilIndex, tempForIndex } from '../js/labs.js';
import { CASES } from '../js/cases/index.js';

const ripa = CASES.find((c) => c.id === 'ripa');

test('examining an evidence item bags it and its surface fact', () => {
  const s = createState(ripa);
  examine(ripa, s, 'i_glove');
  assert.ok(s.evidence.includes('ev_glove'));
  assert.ok(s.facts.includes('f_glove_dario'));
});

test('noise items give nothing', () => {
  const s = createState(ripa);
  const r = examine(ripa, s, 'i_coffee');
  assert.ok(r.ok); assert.equal(s.evidence.length, 0); assert.equal(s.facts.length, 0);
});

test('a lab needs its evidence and the right answer', () => {
  const s = createState(ripa);
  const lab = ripa.labs.find((l) => l.id === 'l_sole');
  assert.equal(runLab(ripa, s, 'l_sole', 'ilenia', checkLab(lab)).ok, false);
  examine(ripa, s, 'i_yard');
  assert.equal(runLab(ripa, s, 'l_sole', 'dario', checkLab(lab)).reason, 'wrong');
  assert.ok(runLab(ripa, s, 'l_sole', 'ilenia', checkLab(lab)).ok);
  assert.ok(s.facts.includes('f_sole_ilenia'));
});

test('contesting with the right fact reveals the next statement; a wrong one costs credibility', () => {
  const s = createState(ripa, { difficulty: 'normal' });
  hear(ripa, s, 's_il_1'); examine(ripa, s, 'i_visitors');
  const bad = contest(ripa, s, 's_il_1', 'f_visit_ziliani');
  assert.equal(bad.ok, false); assert.equal(s.cred, 2);
  examine(ripa, s, 'i_log');
  assert.ok(contest(ripa, s, 's_il_1', 'f_varnish_log').ok);
  assert.ok(s.revealed.includes('s_il_2'));
  assert.ok(hear(ripa, s, 's_il_2').ok);
});

test('easy mode does not charge for a wrong contest', () => {
  const s = createState(ripa, { difficulty: 'easy' });
  hear(ripa, s, 's_il_1'); examine(ripa, s, 'i_visitors');
  contest(ripa, s, 's_il_1', 'f_visit_ziliani');
  assert.equal(s.cred, 5);
});

test('a planted fact cannot hold a pillar, and wrong accusations end in an archived case', () => {
  const s = createState(ripa, { difficulty: 'hard' });
  examine(ripa, s, 'i_glove'); examine(ripa, s, 'i_sensor'); hear(ripa, s, 's_gemma_2');
  const r = accuse(ripa, s, { culprit: 'dario', presence: 'f_glove_dario', means: 'f_keys', time: 'f_lamp' });
  assert.equal(r.correct, false); assert.equal(r.culpritOk, false);
  assert.equal(s.status, 'archived');
  assert.equal(accuse(ripa, s, { culprit: 'ilenia' }).ok, false, 'closed cases refuse accusations');
});

test('the right culprit with a weak pillar still fails and says which pillar', () => {
  const s = createState(ripa, { difficulty: 'easy' });
  examine(ripa, s, 'i_sensor'); examine(ripa, s, 'i_log'); hear(ripa, s, 's_gemma_2');
  const r = accuse(ripa, s, { culprit: 'ilenia', presence: 'f_varnish_log', means: 'f_keys', time: 'f_lamp' });
  assert.equal(r.correct, false); assert.equal(r.culpritOk, true);
  assert.deepEqual(r.pillars, { presence: false, means: true, time: true });
  assert.equal(s.status, 'open');
});

test('hints always point somewhere and end at "accuse"', () => {
  const s = createState(ripa);
  assert.notEqual(hint(ripa, s).type, 'none');
  exhaust(ripa, s, solveLab);
  assert.equal(hint(ripa, s).type, 'accuse');
});

test('grade rewards a clean solve', () => {
  const s = createState(ripa); exhaust(ripa, s, solveLab);
  accuse(ripa, s, theoryFrom(ripa, s));
  assert.equal(s.status, 'solved'); assert.equal(grade(s), 3);
});

test('exposing the planted item is recorded', () => {
  const s = createState(ripa); exhaust(ripa, s, solveLab);
  assert.equal(s.exposed, true);
});

test('glass lab: oil index model round-trips', () => {
  assert.ok(Math.abs(oilIndex(tempForIndex(1.5182)) - 1.5182) < 1e-9);
  assert.ok(LAB_TYPES.glass.check({ fragment: 1.5182, match: 'a' }, { temp: tempForIndex(1.5182) + 1, ref: 'a' }));
  assert.ok(!LAB_TYPES.glass.check({ fragment: 1.5182, match: 'a' }, { temp: tempForIndex(1.5182) + 5, ref: 'a' }));
});

test('clock lab: corrects a frame by the known offset', () => {
  const p = { knownReal: 600, knownCam: 612, eventCam: 700 };
  assert.equal(LAB_TYPES.clock.solve(p), 688);
  assert.ok(LAB_TYPES.clock.check(p, 688)); assert.ok(!LAB_TYPES.clock.check(p, 700));
});
