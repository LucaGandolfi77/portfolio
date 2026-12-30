import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DIFFS,
  GOOD_MS,
  LEVEL_START_GOAL,
  MAX_FABRIC,
  MAX_LEVELS,
  MAX_MULT,
  MODES,
  PERFECT_MS,
  PERFECT_POINTS,
  GOOD_POINTS,
  TARGET_PHASE,
  TIMED_SECONDS,
  accuracy,
  bestKey,
  createGame,
  finishGame,
  getDiff,
  getMode,
  gradeAt,
  markerPosition,
  multiplier,
  pauseGame,
  resetGame,
  resumeGame,
  setDiff,
  setMode,
  startGame,
  stepGame,
  tap
} from '../js/game.js';

const phaseForMs = (distMs, period) => TARGET_PHASE + distMs / period;

test('game: constants and catalogues', () => {
  assert.deepEqual(MODES.map((m) => m.id), ['zen', 'timed', 'levels']);
  assert.deepEqual(DIFFS.map((d) => d.id), ['easy', 'normal', 'hard']);
  assert.deepEqual(DIFFS.map((d) => d.period), [1800, 1500, 1250]);
  assert.deepEqual(DIFFS.map((d) => d.minPeriod), [950, 820, 720]);
  assert.equal(PERFECT_MS, 45);
  assert.equal(GOOD_MS, 90);
  assert.equal(PERFECT_POINTS, 150);
  assert.equal(GOOD_POINTS, 80);
  assert.equal(MAX_MULT, 5);
  assert.equal(TIMED_SECONDS, 60);
  assert.equal(LEVEL_START_GOAL, 12);
  assert.equal(MAX_LEVELS, 5);
  assert.equal(getDiff('nope').id, 'normal');
  assert.equal(getMode('nope').id, 'zen');
  assert.equal(bestKey('timed', 'hard'), 'crochet_best_v2_timed_hard');
  assert.equal(bestKey('bogus', 'bogus'), 'crochet_best_v2_zen_normal');
});

test('game: state lifecycle — start, pause, resume, finish, reset', () => {
  const g = createGame('zen', 'normal');
  assert.equal(g.status, 'idle');
  assert.equal(g.period, 1500);
  assert.equal(g.timeLeft, 60);
  assert.equal(g.level, 1);
  assert.equal(g.levelGoal, 12);

  assert.deepEqual(startGame(g), [{ type: 'start' }]);
  assert.equal(g.status, 'running');
  assert.deepEqual(startGame(g), [], 'second start is ignored while running');

  assert.deepEqual(pauseGame(g), [{ type: 'pause' }]);
  assert.equal(g.status, 'paused');
  assert.deepEqual(pauseGame(g), []);
  assert.deepEqual(resumeGame(g), [{ type: 'resume' }]);
  assert.equal(g.status, 'running');
  assert.deepEqual(resumeGame(g), []);
  // stepGame and tap do nothing when paused.
  pauseGame(g);
  assert.deepEqual(stepGame(g, 500), []);
  assert.deepEqual(tap(g), [{ type: 'ignored' }]);
  resumeGame(g);

  g.score = 500;
  assert.deepEqual(finishGame(g, true, 'levels'), [{ type: 'gameover', won: true, reason: 'levels' }]);
  assert.equal(g.status, 'over');
  assert.equal(g.won, true);
  assert.deepEqual(finishGame(g), []);
  assert.deepEqual(tap(g), [{ type: 'ignored' }]);

  const restarted = startGame(g);
  assert.deepEqual(restarted, [{ type: 'start' }]);
  assert.equal(g.status, 'running');
  assert.equal(g.score, 0);
  assert.equal(g.stitches, 0);
  assert.equal(g.won, false);

  resetGame(g);
  assert.equal(g.status, 'idle');
  assert.equal(g.phase, 0);
  assert.deepEqual(g.fabric, []);
});

test('game: setMode and setDiff reset state and ignore invalid ids', () => {
  const g = createGame('zen', 'normal');
  startGame(g);
  tap(g);
  setMode(g, 'timed');
  assert.equal(g.mode, 'timed');
  assert.equal(g.status, 'idle');
  assert.equal(g.score, 0);
  setDiff(g, 'hard');
  assert.equal(g.diff, 'hard');
  assert.equal(g.period, 1250);
  setDiff(g, 'warp');
  assert.equal(g.diff, 'hard');
  setMode(g, 'bogus');
  assert.equal(g.mode, 'timed');
});

test('game: gradeAt windows use milliseconds independent of speed', () => {
  for (const diff of DIFFS) {
    assert.equal(gradeAt(phaseForMs(0, diff.period), diff.period).grade, 'perfect');
    assert.equal(gradeAt(phaseForMs(PERFECT_MS, diff.period), diff.period).grade, 'perfect');
    assert.equal(gradeAt(phaseForMs(PERFECT_MS + 0.01, diff.period), diff.period).grade, 'good');
    assert.equal(gradeAt(phaseForMs(GOOD_MS, diff.period), diff.period).grade, 'good');
    assert.equal(gradeAt(phaseForMs(GOOD_MS + 0.01, diff.period), diff.period).grade, null);
    assert.equal(gradeAt(phaseForMs(-GOOD_MS, diff.period), diff.period).grade, 'good');
    assert.equal(gradeAt(phaseForMs(-GOOD_MS - 0.01, diff.period), diff.period).grade, null);
  }
  assert.equal(gradeAt(NaN, 1500).grade, null);
  assert.equal(gradeAt(0.82, 0).distMs, Math.abs(0.82 - TARGET_PHASE) * 1500);
});

test('game: perfect and good taps score, build combos, speed up and add fabric', () => {
  const g = createGame('zen', 'normal');
  startGame(g);
  g.phase = TARGET_PHASE;
  const hit = tap(g);
  assert.equal(hit.length, 1);
  assert.equal(hit[0].type, 'hit');
  assert.equal(hit[0].grade, 'perfect');
  assert.equal(hit[0].points, 150);
  assert.equal(hit[0].multiplier, 1);
  assert.equal(g.score, 150);
  assert.equal(g.hits, 1);
  assert.equal(g.stitches, 1);
  assert.equal(g.combo, 1);
  assert.equal(g.maxCombo, 1);
  assert.equal(g.period, 1500 - 26);
  assert.deepEqual(g.fabric, ['perfect']);
  assert.equal(g.cycleHit, true);
  assert.deepEqual(tap(g), [{ type: 'wait' }]);
  assert.equal(g.score, 150);

  resetGame(g);
  startGame(g);
  g.phase = phaseForMs(70, g.period);
  const good = tap(g);
  assert.equal(good[0].grade, 'good');
  assert.equal(good[0].points, 80);
  assert.equal(g.score, 80);
  assert.equal(g.period, 1500 - 14);
  assert.deepEqual(g.fabric, ['good']);
});

test('game: miss on tap, combo reset, period penalty and accuracy', () => {
  const g = createGame('zen', 'normal');
  startGame(g);
  g.phase = 0.1;
  const ev = tap(g);
  assert.deepEqual(ev, [{ type: 'miss', reason: 'tap' }]);
  assert.equal(g.score, 0);
  assert.equal(g.miss, 1);
  assert.equal(g.hits, 0);
  assert.equal(g.stitches, 1);
  assert.equal(g.combo, 0);
  assert.equal(g.period, 1500 + 45);
  assert.equal(accuracy(g), 0);

  g.phase = TARGET_PHASE;
  tap(g);
  g.cycleHit = false;
  g.phase = 0.1;
  tap(g);
  assert.equal(g.combo, 0);
  assert.equal(g.stitches, 3);
  assert.equal(g.hits, 1);
  assert.equal(accuracy(g), 33);
  assert.equal(g.period, 1500 - 26 + 45 + 45);
});

test('game: multiplier grows every 5 combo hits up to x5 and caps at 180 fabric', () => {
  assert.equal(multiplier({ combo: 0 }), 1);
  assert.equal(multiplier({ combo: 4 }), 1);
  assert.equal(multiplier({ combo: 5 }), 2);
  assert.equal(multiplier({ combo: 10 }), 3);
  assert.equal(multiplier({ combo: 19 }), 4);
  assert.equal(multiplier({ combo: 20 }), 5);
  assert.equal(multiplier({ combo: 200 }), 5);

  const g = createGame('zen', 'easy');
  startGame(g);
  let total = 0;
  for (let i = 0; i < 25; i += 1) {
    g.cycleHit = false;
    g.phase = TARGET_PHASE;
    const ev = tap(g);
    total += ev[0].points;
  }
  // Hits 1-4 x150, 5-9 x300, 10-14 x450, 15-19 x600, 20-25 x750 = 11850.
  assert.equal(total, 11850);
  assert.equal(g.score, 11850);
  assert.equal(g.combo, 25);
  assert.equal(g.maxCombo, 25);

  // Fill past MAX_FABRIC and check the rolling cap.
  const fabric = createGame('zen', 'normal');
  startGame(fabric);
  for (let i = 0; i < MAX_FABRIC + 20; i += 1) {
    fabric.cycleHit = false;
    fabric.phase = TARGET_PHASE;
    tap(fabric);
  }
  assert.equal(fabric.fabric.length, MAX_FABRIC);
  assert.equal(fabric.stitches, MAX_FABRIC + 20);
});

test('game: stepGame advances phase, auto-misses full cycles once per pass', () => {
  const g = createGame('zen', 'normal');
  startGame(g);
  assert.deepEqual(stepGame(g, 0), []);
  assert.deepEqual(stepGame(g, -50), []);
  stepGame(g, 750);
  assert.ok(Math.abs(g.phase - 0.5) < 1e-9);
  assert.equal(g.miss, 0);
  const ev = stepGame(g, 800);
  assert.equal(ev.length, 1);
  assert.deepEqual(ev[0], { type: 'miss', reason: 'slow' });
  assert.equal(g.miss, 1);
  assert.equal(g.stitches, 1);
  assert.equal(g.combo, 0);
  assert.equal(g.period, 1500 + 55);
  assert.ok(Math.abs(g.phase - (1550 / 1500 - 1)) < 1e-9);
  assert.equal(g.cycleHit, false);

  // A hit cycle does not count as a miss when it wraps.
  g.cycleHit = true;
  g.phase = 0.98;
  const ev2 = stepGame(g, 100);
  assert.deepEqual(ev2, []);
  assert.equal(g.cycleHit, false);
  assert.equal(g.miss, 1);
  assert.ok(g.phase >= 0 && g.phase < 1);

  // Multi-cycle catch-up yields one miss per unhit cycle.
  const h = createGame('zen', 'normal');
  startGame(h);
  const multi = stepGame(h, 1500 * 3 + 10);
  assert.equal(multi.length, 3);
  assert.equal(h.miss, 3);
  assert.equal(h.elapsed, 4510);
});

test('game: timed mode counts down and ends at zero', () => {
  const g = createGame('timed', 'normal');
  startGame(g);
  stepGame(g, 30_000);
  assert.equal(g.status, 'running');
  assert.equal(g.timeLeft, 30);
  const ev = stepGame(g, 30_000);
  const over = ev.find((e) => e.type === 'gameover');
  assert.ok(over);
  assert.equal(over.won, false);
  assert.equal(over.reason, 'time');
  assert.equal(g.status, 'over');
  assert.equal(g.timeLeft, 0);
  assert.ok(g.miss >= 1);
});

test('game: zen runs forever, levels progress from 12 to 28 goals and win at level 5', () => {
  const zen = createGame('zen', 'normal');
  startGame(zen);
  for (let i = 0; i < 200; i += 1) {
    zen.cycleHit = false;
    zen.phase = TARGET_PHASE;
    tap(zen);
  }
  assert.equal(zen.status, 'running');
  assert.equal(zen.level, 1);

  const lv = createGame('levels', 'normal');
  startGame(lv);
  const goals = [12, 16, 20, 24, 28];
  let hitIndex = 0;
  for (let level = 1; level <= 5; level += 1) {
    const goal = goals[level - 1];
    assert.equal(lv.level, level);
    assert.equal(lv.levelGoal, goal);
    const before = lv.period;
    for (let i = 0; i < goal; i += 1) {
      lv.cycleHit = false;
      lv.phase = TARGET_PHASE;
      const ev = tap(lv);
      hitIndex += 1;
      if (level < 5) {
        if (i === goal - 1) {
          assert.ok(ev.some((e) => e.type === 'levelup' && e.level === level + 1), `levelup at ${hitIndex}`);
        } else {
          assert.ok(!ev.some((e) => e.type === 'levelup'));
        }
      } else if (i === goal - 1) {
        assert.ok(ev.some((e) => e.type === 'gameover' && e.won === true && e.reason === 'levels'));
      }
    }
    if (level < 5) {
      assert.equal(lv.status, 'running');
      assert.equal(lv.levelHits, 0);
      assert.ok(lv.period <= before, 'levels speed up or hold at floor');
    }
  }
  assert.equal(lv.status, 'over');
  assert.equal(lv.won, true);
  assert.equal(lv.level, MAX_LEVELS);
  assert.equal(lv.stitches, 100);
});

test('game: adaptive period floors hold per difficulty and period caps at max', () => {
  const g = createGame('zen', 'hard');
  startGame(g);
  for (let i = 0; i < 80; i += 1) {
    g.cycleHit = false;
    g.phase = TARGET_PHASE;
    tap(g);
  }
  assert.equal(g.period, 720);
  const easy = createGame('zen', 'easy');
  startGame(easy);
  for (let i = 0; i < 80; i += 1) {
    easy.cycleHit = false;
    easy.phase = 0.1;
    tap(easy);
  }
  assert.equal(easy.period, 1800);
  const normal = createGame('zen', 'normal');
  startGame(normal);
  for (let i = 0; i < 100; i += 1) {
    normal.cycleHit = false;
    normal.phase = TARGET_PHASE;
    tap(normal);
  }
  assert.equal(normal.period, 820);
});

test('game: accuracy and markerPosition handle edge cases', () => {
  assert.equal(accuracy({ stitches: 0, hits: 0 }), 0);
  assert.equal(accuracy({ stitches: 3, hits: 3 }), 100);
  assert.equal(accuracy({ stitches: 7, hits: 2 }), 29);
  const g = createGame();
  g.phase = -0.4;
  assert.equal(markerPosition(g), 0);
  g.phase = 1.7;
  assert.equal(markerPosition(g), 1);
  g.phase = 0.42;
  assert.equal(markerPosition(g), 0.42);
  assert.equal(markerPosition({ phase: NaN }), 0);
});
