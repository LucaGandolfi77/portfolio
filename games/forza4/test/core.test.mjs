import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/core/rules.js';
import * as E from '../js/core/engine.js';

const rng = seed => () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
function randomGame(variant, plies, rnd) {
  for (;;) {
    let s = R.newGame({ variant });
    while (s.moves.length < plies && !s.over) { const l = R.legalMoves(s); s = R.play(s, l[(rnd() * l.length) | 0]); }
    if (!s.over) return s;
  }
}
// Slow, obvious reference solver: no pruning tricks shared with the engine.
function brute(s, depth) {
  if (s.winner) return -(E.WIN - R.pieceCount(s));
  if (s.over || !depth) return 0;
  let best = -9999;
  for (const m of R.legalMoves(s)) best = Math.max(best, -brute(R.play(s, m), depth - 1));
  return best;
}

test('there are 69 lines and pieces stack from the bottom', () => {
  assert.equal(R.LINES.length, 69);
  let s = R.newGame();
  for (const m of [3, 3, 3]) s = R.play(s, m);
  assert.deepEqual([s.cells[3], s.cells[10], s.cells[17]], [1, 2, 1]);
});
test('wins in all four directions, and the game stops', () => {
  for (const [moves, line] of [
    [[0, 1, 0, 1, 0, 1, 0], [0, 7, 14, 21]],
    [[0, 0, 1, 1, 2, 2, 3], [0, 1, 2, 3]],
    [[0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [0, 8, 16, 24]],
    [[6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], [6, 12, 18, 24]],
  ]) {
    const s = R.replay({}, moves);
    assert.equal(s.winner, 1); assert.deepEqual(s.line, line);
    assert.equal(R.play(s, 6), null); assert.deepEqual(R.legalMoves(s), []);
  }
});
test('a full column, a bad column and a bad list are refused', () => {
  const s = R.replay({}, [0, 0, 0, 0, 0, 0]);
  assert.equal(R.play(s, 0), null); assert.equal(R.play(s, 7), null); assert.equal(R.play(s, 1.5), null);
  assert.equal(R.replay({}, [0, 0, 0, 0, 0, 0, 0]), null);
});
test('a full board without a line is a draw', () => {
  const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
  const s = R.replay({}, order);
  assert.equal(s.over, true); assert.equal(s.winner, 0);
});
test('thaw: a full bottom row melts, everything comes down, no chain', () => {
  let s = R.replay({ variant: 'thaw' }, [0, 1, 2, 3, 4, 5, 0]);
  assert.equal(s.melted, null);
  const up = s.cells[7];
  s = R.play(s, 6);
  assert.deepEqual(s.melted, [1, 2, 1, 2, 1, 2, 2]);
  assert.equal(s.cells[0], up); assert.equal(s.cells.filter(Boolean).length, 1);
  assert.equal(R.replay({}, [0, 1, 2, 3, 4, 5, 6]).melted, null);
});
test('thaw: a win on the last gap counts before the row melts', () => {
  const s = R.replay({ variant: 'thaw' }, [3, 0, 4, 1, 5, 2, 6]);
  assert.equal(s.winner, 1); assert.equal(s.melted, null);
});
for (const variant of ['classic', 'thaw']) {
  test(`engine agrees with a brute-force search (${variant})`, () => {
    const rnd = rng(variant === 'thaw' ? 5 : 11); let decided = 0;
    for (let k = 0; k < 120; k++) {
      const s = randomGame(variant, 10 + (k % 20), rnd), depth = 5;
      E.clearTable();
      const got = new Map(E.analyse(s, { depth: depth - 1 }).moves.map(m => [m.move, m]));
      for (const m of R.legalMoves(s)) {
        const want = -brute(R.play(s, m), depth - 1), have = got.get(m).score;
        if (want) { decided++; assert.equal(have, want, `moves ${s.moves} column ${m}`); }
        else assert.ok(!(have > 1000 - R.pieceCount(s) - depth - 1) && !(have < -(1000 - R.pieceCount(s) - depth - 1)), `false proof: ${s.moves} column ${m} ${have}`);
      }
    }
    assert.ok(decided > 60);
  });
}
test('late classic positions are solved exactly, and match brute force', () => {
  const rnd = rng(3);
  for (let k = 0; k < 12; k++) {
    const s = randomGame('classic', 33, rnd); E.clearTable();
    const a = E.analyse(s); assert.equal(a.exact, true);
    assert.equal(a.moves[0].score, brute(s, 42) + 0);
  }
});
test('thaw can break a rival line that rests on the bottom row', () => {
  const s = R.replay({ variant: 'thaw' }, [3, 6, 1, 6, 2, 0, 6, 0, 3, 3, 0, 0, 2, 0, 6, 5, 2, 1, 3, 3, 0, 5, 5, 6, 6, 3]);
  E.clearTable();
  for (const { move, score } of E.analyse(s, { depth: 4 }).moves) { const b = -brute(R.play(s, move), 4); if (b) assert.equal(score, b); }
});
test('the table does not leak wrong results between games', () => {
  const rnd = rng(9); E.clearTable();
  for (let k = 0; k < 15; k++) {
    const s = randomGame('classic', 20, rnd);
    const warm = E.analyse(s).moves[0].score; E.clearTable();
    assert.equal(E.analyse(s).moves[0].score, warm);
  }
});
