import { test, eq, ok, summary } from '../../_kit/test-harness.js';
import { crashMultiplier, setup, tick, cashout, crash, nextRound } from '../js/game.js';
import { CRASH_RATE, GROWTH, TARGET } from '../js/config.js';

let passed = 0, total = 0;
const run = (n, f) => { total++; if (test(n, f)) passed++; };

const fake = (mode = 'classic', difficulty = 'normal') => ({
  status: 'playing', mode, difficulty, score: 0, combo: 0,
  view: { w: 400, h: 600 },
  fx: { float() {}, burst() {}, hit() {}, blink() {} },
  t: k => k, addScore(n) { this.score += n; }, end(s) { this.status = s; }
});

run('crash multiplier is always above 1', () => {
  for (let i = 0; i < 100; i++) ok(crashMultiplier(CRASH_RATE.normal, Math.random) > 1);
});
run('higher difficulty crashes earlier on average', () => {
  let easy = 0, hard = 0;
  for (let i = 0; i < 500; i++) { easy += crashMultiplier(CRASH_RATE.easy); hard += crashMultiplier(CRASH_RATE.hard); }
  ok(easy / 500 > hard / 500);
});
const fly = g => { setup(g); g.data.crashAt = 99; tick(3, g); };

run('setup waits on the runway', () => {
  const g = fake(); setup(g);
  eq(g.data.multiplier, 1); eq(g.data.phase, 'ready');
  eq(g.data.round, 1);
});
run('the countdown ends in a take-off', () => {
  const g = fake(); fly(g);
  eq(g.data.phase, 'flying'); ok(g.data.flying);
});
run('tick grows multiplier', () => {
  const g = fake(); fly(g);
  tick(0.5, g);
  ok(g.data.multiplier > 1);
});
run('you cannot cash out on the runway', () => {
  const g = fake(); setup(g);
  cashout(g);
  eq(g.score, 0); eq(g.data.phase, 'ready');
});
run('cashout scores, the plane flies on, then the next round starts', () => {
  const g = fake(); fly(g);
  g.data.multiplier = 3;
  cashout(g);
  ok(g.score > 0);
  eq(g.data.phase, 'jumped');
  g.data.crashAt = 4;
  for (let i = 0; i < 200 && g.data.round === 1; i++) tick(0.1, g);
  eq(g.data.round, 2);
  eq(g.data.phase, 'ready');
});
run('crash resets combo and advances in classic', () => {
  const g = fake(); fly(g); g.combo = 4;
  crash(g);
  eq(g.combo, 0);
  tick(5, g);
  eq(g.data.round, 2);
});
run('survival mode ends on a crash with you aboard', () => {
  const g = fake('survival'); fly(g);
  crash(g);
  tick(5, g);
  eq(g.status, 'gameover');
});
run('survival goes on if you jumped in time', () => {
  const g = fake('survival'); fly(g);
  cashout(g);
  crash(g);
  tick(5, g);
  eq(g.status, 'playing');
});
run('the x5 mission can be reached', () => {
  ok(crashMultiplier(CRASH_RATE.normal, () => 0.9) > 5);
  const g = fake('mission'); fly(g);
  for (let i = 0; i < 200 && !g.data.missions[1]; i++) tick(0.1, g);
  ok(g.data.missions[1]);
});
run('mission mode ends when all missions complete', () => {
  const g = fake('mission'); setup(g);
  g.data.missions = [true, true, true];
  nextRound(g);
  eq(g.status, 'victory');
});
run('difficulty targets rise', () => { ok(TARGET.hard > TARGET.normal && TARGET.normal > TARGET.easy); });

summary(passed, total);
