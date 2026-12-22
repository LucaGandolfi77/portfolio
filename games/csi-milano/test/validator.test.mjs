import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAll, validateCase, claimsConflict } from '../js/validator.js';
import { CASES } from '../js/cases/index.js';

test('every shipped case is solvable, fair, free of dead ends and of contradictory evidence', () => {
  const r = validateAll(CASES);
  assert.deepEqual(r.errors, []);
});

const clone = (c) => structuredClone(c);
const ripa = CASES.find((c) => c.id === 'ripa');
const errorsOf = (c) => validateCase(c, { walksPerCase: 5 }).errors.join('\n');

test('claims: alibi vs sighting inside it conflicts, outside it does not', () => {
  const at = { kind: 'at', who: 'a', where: 'home', from: 100, to: 200 };
  assert.ok(claimsConflict(at, { kind: 'seen', who: 'a', where: 'shop', from: 120, to: 150 }));
  assert.ok(!claimsConflict(at, { kind: 'seen', who: 'a', where: 'shop', from: 50, to: 150 }));
  assert.ok(!claimsConflict(at, { kind: 'seen', who: 'b', where: 'shop', from: 120, to: 150 }));
  assert.ok(claimsConflict({ kind: 'never', who: 'a', where: 'shop' }, { kind: 'seen', who: 'a', where: 'shop', from: 0, to: 0 }));
});

test('validator catches an unsolvable case', () => {
  const c = clone(ripa); c.labs = c.labs.filter((l) => l.id !== 'l_sole');
  c.solution.presence = ['f_sole_ilenia'];
  assert.match(errorsOf(c), /unreachable|not solvable/);
});

test('validator catches an innocent suspect who can never be ruled out', () => {
  const c = clone(ripa); c.facts.f_sole_ilenia.excludes = ['dario']; delete c.facts.f_zil_alibi.excludes;
  assert.match(errorsOf(c), /suspect ziliani is never ruled out/);
});

test('validator catches two true facts that contradict each other', () => {
  const c = clone(ripa);
  c.facts.f_keys.claim = { kind: 'at', who: 'ilenia', where: 'casa_ilenia', from: 0, to: 2000 };
  assert.match(errorsOf(c), /contradict each other/);
});

test('validator catches a lie that its "contradicting" fact does not actually contradict', () => {
  const c = clone(ripa); c.statements.s_zil_1.contradictedBy = ['f_lamp'];
  assert.match(errorsOf(c), /do not clash/);
});

test('validator catches a lab whose candidates are ambiguous', () => {
  const c = clone(ripa); c.labs[1].params.shoes[3].size = 38;
  assert.match(errorsOf(c), /exactly the intended answer/);
});

test('validator catches a dead end (an item gated behind a fact nobody can reach)', () => {
  const c = clone(ripa); c.items.find((i) => i.id === 'i_yard').requires = ['f_ilenia_admits'];
  c.statements.s_il_2.contradictedBy = []; c.statements.s_il_2.lie = false; delete c.statements.s_il_2.claim;
  assert.match(errorsOf(c), /never becomes available|not solvable|dead end|unreachable/);
});

test('validator catches missing translations', () => {
  const c = clone(ripa); delete c.statements.s_gemma_1.en;
  assert.match(errorsOf(c), /s_gemma_1 text/);
});
