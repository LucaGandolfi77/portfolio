import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/core/rules.js';
import * as E from '../js/core/engine.js';
import { chooseMove, PERSONAS } from '../js/core/ai.js';
import { explain, turningPoint, gifts, movesToWin } from '../js/core/explain.js';
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const why = (moves, col, variant) => { const s = R.replay({ variant }, moves); E.clearTable(); return explain(s, E.analyse(s, { depth: 10 }), col); };

test('every opponent plays legal games to the end in both variants', () => {
  const rnd = rng(4);
  for (const variant of ['classic', 'thaw']) for (const p of PERSONAS) {
    let s = R.newGame({ variant });
    while (!s.over) { const n = R.play(s, s.turn === 1 ? chooseMove(s, p.id, { rnd, ms: 15 }).move : R.legalMoves(s)[(rnd() * R.legalMoves(s).length) | 0]); assert.ok(n); s = n; }
  }
});
test('from the marmot up, straight wins are taken and straight threats blocked', () => {
  for (const p of PERSONAS.slice(1)) for (let k = 0; k < 10; k++) {
    assert.equal(chooseMove(R.replay({}, [0, 1, 0, 1, 0, 1]), p.id, { rnd: rng(k), ms: 60 }).move, 0);
    assert.equal(chooseMove(R.replay({}, [0, 6, 0, 5, 0]), p.id, { rnd: rng(k), ms: 60 }).move, 0);
  }
});
test('the first opponent misses some diagonal threats but not all', () => {
  const r = R.fromCells('1221020' + '0121000' + '0012000' + '0'.repeat(21), 2); let hit = 0;
  assert.deepEqual([R.winningCells(r.cells, 1).filter(i => R.isPlayable(r.cells, i)), R.winningCells(r.cells, 2).filter(i => R.isPlayable(r.cells, i))], [[24], []]);
  for (let k = 0; k < 200; k++) if (chooseMove(r, 'ghiro', { rnd: rng(k * 31 + 1) }).move === 3) hit++;
  assert.ok(hit > 50 && hit < 170, String(hit));
});
test('hints name the real reason', () => {
  assert.equal(why([0, 1, 0, 1, 0, 1], 0).key, 'win');
  assert.deepEqual(why([0, 6, 0, 5, 0], 0), { key: 'block', col: 0, cells: [0, 7, 14, 21], n: 0, cols: [] });
  const fork = why([2, 2, 3, 3], 4); assert.equal(fork.key, 'fork'); assert.deepEqual([...fork.cells].sort((a, b) => a - b), [1, 4, 5]);
  assert.equal(why([], 3).key, 'centre');
  const press = why([0, 6, 0, 5], 0); assert.deepEqual([press.key, press.cells], ['press', [14, 21]]);
  assert.equal(why([2, 2, 3, 3, 4], 0).key, 'lost');
});
test('gifts are the columns that hand over the cell above', () => {
  // player 2 would win at the second cell of column 3
  const s = R.fromCells('1122000' + '2220000' + '0'.repeat(28).slice(0, 28), 1);
  assert.deepEqual(gifts(s).includes(3), R.winningCells(s.cells, 2).includes(10) && !R.isPlayable(s.cells, 10) ? true : false);
});
test('the turning point is the move that made the loss certain', () => {
  const moves = [3, 3, 2, 2, 4, 1, 5]; const steps = []; let s = R.newGame();
  for (const m of moves) { E.clearTable(); steps.push({ state: s, move: m, analysis: E.analyse(s, { depth: 8 }) }); s = R.play(s, m); }
  assert.equal(s.winner, 1);
  const t = turningPoint(steps, 2); assert.ok(t); assert.equal(t.who, 2);
  const after = R.replay({}, moves.slice(0, t.index + 1)); E.clearTable();
  assert.ok(E.isWin(E.analyse(after, { depth: 10 }).moves[0].score));
  const better = R.play(R.replay({}, moves.slice(0, t.index)), t.better); E.clearTable();
  assert.ok(!E.isWin(E.analyse(better, { depth: 7 }).moves[0].score));
});
test('movesToWin counts the winner’s own moves', () => {
  const s = R.replay({}, [2, 2, 3, 3]); E.clearTable();
  const best = E.analyse(s, { depth: 8 }).moves[0]; assert.equal(movesToWin(s, best.score), 2);
});
