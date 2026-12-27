import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES } from '../js/puzzles.js';
import { fromCells, winningCells, isPlayable, lineAt } from '../js/core/rules.js';
import { analyse, isWin, WIN } from '../js/core/engine.js';
test(`all ${PUZZLES.length} puzzles: valid board, win in exactly N, one winning first move`, () => {
  assert.ok(PUZZLES.length >= 100); assert.equal(new Set(PUZZLES.map(p => p[1])).size, PUZZLES.length);
  for (const [n, cells] of PUZZLES) {
    assert.match(cells, /^[012]{42}$/);
    const s = fromCells(cells, 1), ones = [...cells].filter(c => c === '1').length, twos = [...cells].filter(c => c === '2').length;
    assert.ok(ones === twos || twos === ones + 1);
    for (let i = 7; i < 42; i++) assert.ok(cells[i] === '0' || cells[i - 7] !== '0', 'floating piece');
    for (let i = 0; i < 42; i++) assert.equal(lineAt(s.cells, i), null);
    assert.ok(!winningCells(s.cells, 1).some(i => isPlayable(s.cells, i)));
    const a = analyse(s); assert.ok(a.exact);
    assert.equal(a.moves[0].score, WIN - s.base - (2 * n - 1)); assert.ok(!isWin(a.moves[1].score));
  }
});
