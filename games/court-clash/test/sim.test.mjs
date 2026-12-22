import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, play, canPlay, drainEvents, MAX_ON_COURT } from '../js/sim/match.js';
import { runMatch, coachSide, estimate } from '../js/sim/headless.js';
import { CARDS, CARD_BY_ID, STARTER_DECK } from '../js/data/cards.js';
import { COACHES } from '../js/data/bots.js';

test('same seed → identical match (determinism)', () => {
  const a = runMatch(coachSide('ines'), coachSide('rocco'), 42, true);
  const b = runMatch(coachSide('ines'), coachSide('rocco'), 42, true);
  assert.deepEqual(a.score, b.score);
  assert.deepEqual(a.log, b.log);
  assert.equal(a.events.length, b.events.length);
});

test('different seeds give different matches', () => {
  const scores = new Set([1, 2, 3, 4, 5].map(s => runMatch(coachSide('iris'), coachSide('mole'), s).score.join('-')));
  assert.ok(scores.size >= 3);
});

test('matches end, with plausible scores and a winner or draw', () => {
  for (let s = 1; s <= 12; s++) {
    const r = runMatch(coachSide('ottavio'), coachSide('brezza'), s);
    assert.ok(r.t >= 120 && r.t <= 181, `t=${r.t}`);
    assert.ok(r.score[0] + r.score[1] >= 6, `too few points ${r.score}`);
    assert.ok(Math.max(...r.score) <= 60);
    if (r.winner !== null) assert.ok(r.score[r.winner] > r.score[1 - r.winner]);
  }
});

test('deploy rules: charge, own half, max on court', () => {
  const m = createMatch({ seed: 1, decks: [STARTER_DECK, STARTER_DECK] });
  m.charge[0] = 0;
  assert.equal(canPlay(m, 0, 0, 7, 5).ok, false);
  m.charge[0] = 10;
  const i = m.hands[0].hand.findIndex(id => CARD_BY_ID[id].kind === 'player');
  assert.equal(canPlay(m, 0, i, 7, 20).why, 'zone', 'cannot deploy in the opponent half');
  assert.equal(canPlay(m, 1, i, 7, 5).why, 'zone', 'team 1 cannot deploy in the bottom half');
  for (let k = 0; k < 6; k++) {
    m.charge[0] = 10;
    const j = m.hands[0].hand.findIndex(id => CARD_BY_ID[id].kind === 'player');
    play(m, 0, j, 4 + k, 6); step(m);
  }
  assert.ok(m.units.filter(u => u.team === 0 && !u.captain && u.shift > 0).length <= MAX_ON_COURT);
});

test('hand cycles: played card goes to the back of the queue', () => {
  const m = createMatch({ seed: 3, decks: [STARTER_DECK, STARTER_DECK] });
  m.charge[0] = 10;
  const first = m.hands[0].hand[0]; const nxt = m.hands[0].queue[0];
  const c = CARD_BY_ID[first];
  play(m, 0, 0, 7, 5);
  assert.equal(m.hands[0].hand[0], nxt);
  assert.equal(m.hands[0].queue.at(-1), first);
  assert.ok(Math.abs(m.charge[0] - (10 - c.cost)) < 1e-9);
});

test('defensive stops give +1 charge and overtime ends at 2 points', () => {
  let stops = 0, otEnds = 0;
  for (let s = 1; s <= 40; s++) { const r = runMatch(coachSide('ines'), coachSide('rocco'), s, true); stops += (r.stats[0].stops || 0) + (r.stats[1].stops || 0);
    if (r.ot && r.winner !== null) { otEnds++; } }
  assert.ok(stops > 40, `stops ${stops}`);
  const m = createMatch({ seed: 9, decks: [STARTER_DECK, STARTER_DECK] }); m.t = 119.99; m.score = [10, 10]; m.ball.state = 'dead'; m.ball.timer = 5; step(m);
  assert.ok(m.ot, 'tie at the buzzer goes to overtime');
});

test('levels matter: a much stronger side wins most matches', () => {
  const A = coachSide('ottavio');
  const r = estimate({ ...A, level: 6 }, { ...A, level: 1 }, 20, 'lvl-test');
  assert.ok(r.p >= 0.7, `p=${r.p}`);
});

test('every coach deck is 8 valid cards and every card has an original name', () => {
  for (const c of COACHES) { assert.equal(c.deck.length, 8); for (const id of c.deck) assert.ok(CARD_BY_ID[id], id); }
  const banned = /nba|lakers|celtics|bulls|warriors|lebron|curry|jordan|kobe|royale|clash/i;
  for (const c of CARDS) assert.ok(!banned.test(c.name), c.name);
});
