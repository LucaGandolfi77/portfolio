import test from 'node:test';
import assert from 'node:assert/strict';
import { Score } from '../js/rules.js';

const win = (sc, side, n = 1) => { let ev = []; for (let i = 0; i < n; i++) ev = sc.pointWon(side); return ev; };
const game = (sc, side) => { let ev; for (let i = 0; i < 4; i++) ev = sc.pointWon(side); return ev; };

test('points go 15, 30, 40 and the fourth wins the game', () => {
  const sc = new Score({ games: 3 });
  assert.deepEqual(sc.display().pts, ['0', '0']);
  win(sc, 0); assert.deepEqual(sc.display().pts, ['15', '0']);
  win(sc, 0); win(sc, 1); assert.deepEqual(sc.display().pts, ['30', '15']);
  win(sc, 0); assert.deepEqual(sc.display().pts, ['40', '15']);
  const ev = win(sc, 0);
  assert.ok(ev.some((e) => e.type === 'game' && e.winner === 0));
  assert.deepEqual(sc.display().games, [1, 0]); assert.deepEqual(sc.display().pts, ['0', '0']);
});
test('deuce, advantage, back to deuce, then advantage converted', () => {
  const sc = new Score({ games: 3 });
  win(sc, 0, 3); win(sc, 1, 3);
  assert.equal(sc.display().deuce, true); assert.deepEqual(sc.display().pts, ['40', '40']);
  let ev = win(sc, 0); assert.ok(ev.some((e) => e.type === 'advantage' && e.side === 0)); assert.deepEqual(sc.display().pts, ['AD', '40']);
  ev = win(sc, 1); assert.ok(ev.some((e) => e.type === 'deuce'));
  win(sc, 1); assert.deepEqual(sc.display().pts, ['40', 'AD']);
  ev = win(sc, 1); assert.ok(ev.some((e) => e.type === 'game' && e.winner === 1)); assert.deepEqual(sc.display().games, [0, 1]);
});
test('a game at 40-30 is NOT over (needs two clear points)', () => {
  const sc = new Score({ games: 3 });
  win(sc, 0, 3); win(sc, 1, 2); win(sc, 1);                  // 40-40
  assert.equal(sc.display().deuce, true); assert.equal(sc.games[0] + sc.games[1], 0);
});
test('serve alternates every game; serve court alternates every point', () => {
  const sc = new Score({ games: 3, firstServer: 0 });
  assert.equal(sc.currentServer(), 0); assert.equal(sc.serveCourt(), 'deuce');
  win(sc, 0); assert.equal(sc.serveCourt(), 'ad'); win(sc, 1); assert.equal(sc.serveCourt(), 'deuce');
  win(sc, 0, 3); assert.equal(sc.currentServer(), 1);        // the game ended (4-1)... server changed
  assert.equal(sc.serveCourt(), 'deuce');
});
test('short formats: first to N games wins, no margin needed', () => {
  let sc = new Score({ games: 1 }); const ev = game(sc, 1);
  assert.ok(ev.some((e) => e.type === 'match' && e.winner === 1)); assert.equal(sc.over, true);
  sc = new Score({ games: 3 }); game(sc, 0); game(sc, 1); game(sc, 0); game(sc, 1); assert.equal(sc.over, false);
  game(sc, 0); assert.equal(sc.over, true); assert.equal(sc.winner, 0); assert.deepEqual(sc.games, [3, 2]);
});
test('after the match is over, points are ignored', () => {
  const sc = new Score({ games: 1 }); game(sc, 0);
  assert.deepEqual(sc.pointWon(1), []); assert.deepEqual(sc.games, [1, 0]);
});
test('set to 6: 6-4 ends it', () => {
  const sc = new Score({ games: 6 });
  for (let i = 0; i < 4; i++) { game(sc, 0); game(sc, 1); }          // 4-4
  game(sc, 0); assert.equal(sc.over, false);                           // 5-4
  game(sc, 0); assert.equal(sc.over, true); assert.deepEqual(sc.games, [6, 4]);
});
test('set to 6: 5-5 continues to 7-5', () => {
  const sc = new Score({ games: 6 });
  for (let i = 0; i < 5; i++) { game(sc, 0); game(sc, 1); }          // 5-5
  game(sc, 0); assert.equal(sc.over, false); assert.deepEqual(sc.games, [6, 5]);
  game(sc, 0); assert.equal(sc.over, true); assert.deepEqual(sc.games, [7, 5]);
});
test('set to 6: 6-6 starts a tiebreak, first to 7 by two wins the set 7-6', () => {
  const sc = new Score({ games: 6 });
  for (let i = 0; i < 5; i++) { game(sc, 0); game(sc, 1); }
  game(sc, 0); const ev = game(sc, 1);                                 // 6-6
  assert.ok(ev.some((e) => e.type === 'tiebreak')); assert.equal(sc.tb, true); assert.equal(sc.over, false);
  for (let i = 0; i < 6; i++) win(sc, 0);                              // 6-0
  assert.deepEqual(sc.display().pts, ['6', '0']); assert.equal(sc.over, false);
  win(sc, 1); win(sc, 1); win(sc, 1); win(sc, 1); win(sc, 1); win(sc, 1);   // 6-6
  assert.equal(sc.over, false);
  win(sc, 0); assert.equal(sc.over, false);                             // 7-6 needs two clear
  win(sc, 1); win(sc, 0); win(sc, 0);                                   // 8-7? -> 9-7 wins
  assert.equal(sc.over, true); assert.equal(sc.winner, 0); assert.deepEqual(sc.games, [7, 6]);
});
test('tiebreak serving: one point for the first server, then two each; sides alternate', () => {
  const sc = new Score({ games: 6, firstServer: 0 });
  for (let i = 0; i < 5; i++) { game(sc, 0); game(sc, 1); } game(sc, 0); game(sc, 1);
  assert.equal(sc.tb, true);
  const seq = [];
  for (let i = 0; i < 7; i++) { seq.push(sc.currentServer()); win(sc, i % 2); }
  assert.deepEqual(seq, [0, 1, 1, 0, 0, 1, 1]);
  assert.equal(sc.serveCourt(), 'ad');                                 // 7 points played -> odd
});
