import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mulberry32, hashString, seededShuffle, pickObjects, dailyIndex, dailyObject,
  localDateKey, previousDateKey, isPreviousDay, valueFromSlider, sliderFromValue,
  roundWeight, formatWeight, formatDelta, formatPercent, relativeError, rankIndex,
  scoreBase, evaluateGuess, streakMultiplier, roundPoints, lineupScore, balanceScore,
  endlessTolerance, duelWinner, ticketNumber, rankForScore, summarize, median, closestObject,
} from '../js/engine.js';
import { OBJECTS } from '../js/data.js';

const near = (actual, expected, epsilon = 1e-9) => assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} ≠ ${expected}`);

test('il caso è riproducibile e non banale', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const values = Array.from({ length: 20 }, () => a());
  assert.deepEqual(values, Array.from({ length: 20 }, () => b()));
  assert.ok(new Set(values).size > 15);
  assert.equal(hashString('peso'), hashString('peso'));
  assert.notEqual(hashString('peso'), hashString('pesi'));
});

test('shuffle e pick rispettano semi ed esclusioni', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ id: `id-${i}` }));
  const first = seededShuffle(items, 'sipario').map((item) => item.id);
  const second = seededShuffle(items, 'sipario').map((item) => item.id);
  assert.deepEqual(first, second);
  assert.deepEqual([...first].sort(), items.map((item) => item.id).sort());
  const picked = pickObjects(items, 5, { seed: 'x', exclude: ['id-3', 'id-7'] });
  assert.equal(picked.length, 5);
  assert.ok(!picked.some((item) => item.id === 'id-3' || item.id === 'id-7'));
});

test('lo slider logaritmico torna indietro', () => {
  near(valueFromSlider(0.5, 1, 9), 3);
  near(sliderFromValue(3, 1, 9), 0.5);
  for (const t of [0, 0.1, 0.33, 0.5, 0.87, 1]) {
    near(sliderFromValue(valueFromSlider(t, 0.05, 40), 0.05, 40), t, 1e-9);
  }
  assert.equal(valueFromSlider(-2, 1, 9), 1);
  assert.equal(valueFromSlider(2, 1, 9), 9);
});

test('i pesi si leggono e si arrotondano con criterio', () => {
  assert.equal(formatWeight(0.06, 'it'), '60 g');
  assert.equal(formatWeight(0.06, 'en'), '60 g');
  assert.equal(formatWeight(1.7, 'it'), '1,7 kg');
  assert.equal(formatWeight(1.7, 'en'), '1.7 kg');
  assert.equal(formatWeight(28, 'it'), '28 kg');
  assert.equal(formatDelta(-0.28, 'it'), '−0,28 kg');
  assert.equal(formatPercent(0.05, 'it'), '5%');
  assert.equal(roundWeight(1.23456), 1.23);
  assert.equal(roundWeight(12.3456), 12.35);
});

test('errore e punteggio sono monotoni', () => {
  near(relativeError(90, 100), 0.1);
  near(relativeError(110, 100), 0.1);
  assert.equal(scoreBase(0), 1000);
  assert.equal(scoreBase(0.01), 1000);
  assert.ok(scoreBase(0.02) < 1000);
  assert.ok(scoreBase(0.05) > scoreBase(0.1));
  assert.ok(scoreBase(0.1) > scoreBase(0.3));
  const perfect = evaluateGuess(100.5, 100);
  assert.equal(perfect.perfect, true);
  assert.equal(perfect.label, 'perfect');
  assert.equal(perfect.base, 1000);
  const off = evaluateGuess(80, 100);
  assert.equal(off.perfect, false);
  assert.equal(off.label, 'off');
  assert.ok(off.accuracy > 0 && off.accuracy < 1);
});

test('la serie accende le lampadine e si azzera con un errore', () => {
  const good = evaluateGuess(100, 100);
  const first = roundPoints(good, 0);
  assert.equal(first.nextStreak, 1);
  near(first.multiplier, 1.1);
  assert.equal(first.points, 1100);
  const fifth = roundPoints(good, 4);
  assert.equal(fifth.nextStreak, 5);
  near(fifth.multiplier, 1.5);
  assert.equal(fifth.points, 1500);
  const sixth = roundPoints(good, 5);
  near(sixth.multiplier, 1.5);
  const bad = roundPoints(evaluateGuess(10, 100), 4);
  assert.equal(bad.nextStreak, 0);
  assert.equal(bad.multiplier, 1);
  assert.equal(bad.good, false);
  near(streakMultiplier(-1), 1);
  near(streakMultiplier(99), 1.5);
});

test('la filastrocca premia posizioni e ordine perfetto', () => {
  const objects = [
    { id: 'a', weight: 1 },
    { id: 'b', weight: 3 },
    { id: 'c', weight: 2 },
  ];
  const perfect = lineupScore(['a', 'c', 'b'], objects);
  assert.equal(perfect.correct, 3);
  assert.equal(perfect.perfect, true);
  assert.equal(perfect.points, 800);
  assert.deepEqual(perfect.truth, ['a', 'c', 'b']);
  const reversed = lineupScore(['b', 'a', 'c'], objects);
  assert.equal(reversed.correct, 0);
  assert.equal(reversed.points, 0);
  const half = lineupScore(['a', 'b', 'c'], objects);
  assert.equal(half.correct, 1);
  assert.equal(half.points, 200);
});

test('l’equilibrio paga la precisione e penalizza i pesi in più', () => {
  const exact = balanceScore(10, 10, 2);
  assert.equal(exact.perfect, true);
  assert.equal(exact.points, 975);
  const heavy = balanceScore(10.5, 10, 2);
  assert.equal(heavy.perfect, false);
  assert.ok(heavy.points < exact.points);
  const moreWeights = balanceScore(10, 10, 5);
  assert.equal(moreWeights.points, 900);
  const zero = balanceScore(0, 10, 0);
  assert.equal(zero.used, 0);
  assert.ok(zero.points >= 0);
});

test('la precisione infinita stringe la corda ma non sparisce', () => {
  assert.equal(endlessTolerance(0), 0.28);
  assert.ok(endlessTolerance(1) < endlessTolerance(0));
  assert.ok(endlessTolerance(10) < endlessTolerance(5));
  assert.equal(endlessTolerance(1000), 0.02);
});

test('il duello sceglie il più vicino e gestisce il pari', () => {
  assert.equal(duelWinner([0.02, 0.1]), 0);
  assert.equal(duelWinner([0.4, 0.1]), 1);
  assert.equal(duelWinner([0.1, 0.1]), 'tie');
});

test('la giornata sceglie lo stesso oggetto per tutti', () => {
  const a = dailyObject(OBJECTS, '2026-12-04');
  const b = dailyObject(OBJECTS, '2026-12-04');
  assert.equal(a.id, b.id);
  const unique = new Set(Array.from({ length: 20 }, (_, i) => {
    const date = new Date(2026, 11, 1 + i);
    return dailyObject(OBJECTS, localDateKey(date)).id;
  }));
  assert.ok(unique.size >= 12);
  assert.equal(dailyIndex('2026-12-04', OBJECTS.length), dailyIndex('2026-12-04', OBJECTS.length));
  assert.equal(dailyObject([], '2026-12-04'), null);
});

test('le date si attraversano anche a fine mese', () => {
  assert.equal(previousDateKey('2026-12-04'), '2026-12-03');
  assert.equal(previousDateKey('2026-03-01'), '2026-02-28');
  assert.equal(isPreviousDay('2026-12-03', '2026-12-04'), true);
  assert.equal(isPreviousDay('2026-11-30', '2026-12-01'), true);
  assert.equal(isPreviousDay('2026-12-02', '2026-12-04'), false);
});

test('i gradi del biglietto salgono con il punteggio', () => {
  assert.equal(rankForScore(0, 10).index, 0);
  assert.equal(rankForScore(6000, 10).index, 1);
  assert.equal(rankForScore(9000, 10).index, 2);
  assert.equal(rankForScore(12000, 10).index, 3);
  assert.equal(rankForScore(14000, 10).index, 4);
  assert.equal(rankIndex(0.95), 4);
  assert.equal(rankIndex(0.1), 0);
});

test('il numero del biglietto è sempre a cinque cifre', () => {
  for (const seed of ['a', 'b', 'peso-massimo', '2026-12-04']) {
    const n = Number(ticketNumber(seed));
    assert.ok(Number.isInteger(n));
    assert.ok(n >= 10000 && n <= 99999);
  }
});

test('le statistiche del museo e i piccoli helper', () => {
  const state = { museum: { lucciole: {}, teiera: {} } };
  const progress = summarize(OBJECTS, state);
  assert.equal(progress.unlocked, 2);
  assert.equal(progress.total, OBJECTS.length);
  assert.equal(median([]), 0);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(closestObject(1.6, OBJECTS).id, 'teiera');
});
