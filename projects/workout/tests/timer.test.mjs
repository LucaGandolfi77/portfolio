import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RING_C, clampInt, formatTime, ringOffset, estimateSessionSeconds, addSessionToHistory
} from '../js/timer.js';

test('clampInt limita e gestisce valori non numerici', () => {
  assert.equal(clampInt('10', 1, 20, 5), 10);
  assert.equal(clampInt('0', 1, 20, 5), 1);
  assert.equal(clampInt('99', 1, 20, 5), 20);
  assert.equal(clampInt('abc', 1, 20, 5), 5);
  assert.equal(clampInt('', 0, 999, 15), 15);
  assert.equal(clampInt('7.9', 0, 10, 0), 7);
});

test('formatTime arrotonda per eccesso e formatta mm:ss', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(-10), '00:00');
  assert.equal(formatTime(1), '00:01');
  assert.equal(formatTime(59), '00:59');
  assert.equal(formatTime(59.2), '01:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(600), '10:00');
  assert.equal(formatTime('45'), '00:45');
});

test('ringOffset converte la frazione in dashoffset', () => {
  assert.equal(ringOffset(0), RING_C);
  assert.equal(ringOffset(1), 0);
  assert.ok(Math.abs(ringOffset(0.25) - RING_C * 0.75) < 1e-9);
  assert.equal(ringOffset(-1), RING_C);
  assert.equal(ringOffset(5), 0);
  assert.ok(Math.abs(RING_C - 2 * Math.PI * 118) < 1e-9);
});

test('estimateSessionSeconds calcola lavoro, recuperi e giri', () => {
  assert.equal(estimateSessionSeconds({ exercises: 2, work: 30, rest: 10, rounds: 2 }), 150);
  assert.equal(estimateSessionSeconds({ exercises: 1, work: 45, rest: 15, rounds: 1 }), 45);
  assert.equal(estimateSessionSeconds({ exercises: 3, work: 20, rest: 0, rounds: 1 }), 60);
  assert.equal(estimateSessionSeconds({ exercises: 0, work: 30, rest: 10, rounds: 1 }), 0);
  assert.equal(estimateSessionSeconds({ exercises: 2, work: 30, rest: 10, rounds: 1 }), 70);
});

test('addSessionToHistory accumula sessioni e secondi', () => {
  const at = '2026-12-30T10:00:00.000Z';
  const one = addSessionToHistory({ sessions: 0, totalSec: 0 }, { exercises: 2, work: 30, rest: 10, rounds: 2, at });
  assert.deepEqual(one, { sessions: 1, totalSec: 150, lastAt: at, lastExercises: 2, lastRounds: 2, lastSec: 150 });
  const two = addSessionToHistory(one, { exercises: 1, work: 45, rest: 15, rounds: 1, at: '2026-12-30T11:00:00.000Z' });
  assert.equal(two.sessions, 2);
  assert.equal(two.totalSec, 195);
  assert.equal(two.lastSec, 45);
  assert.equal(two.lastExercises, 1);
  assert.equal(two.lastAt, '2026-12-30T11:00:00.000Z');
  const safe = addSessionToHistory(null, { exercises: 1, work: 10, rest: 0, rounds: 1 });
  assert.equal(safe.sessions, 1);
  assert.equal(safe.totalSec, 10);
});
