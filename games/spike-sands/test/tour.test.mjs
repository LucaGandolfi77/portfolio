import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { STOPS, STOP_RULES, KIT_OPTIONS, emptyTour, playable, win, cleared, openAthletes, openKits, foesFor, stopsWon } from '../js/tour.js';
import { DEFS, emptyStats, addMatch, earned, progress } from '../js/achievements.js';
import { ATHLETES } from '../js/roster.js';
import { LEVEL_IDS } from '../js/ai.js';
import { createMatch, point, target } from '../js/rules.js';

test('tour: six stops with known beaches, levels, athletes and kits, and the difficulty never goes down', () => {
  assert.equal(STOPS.length, 6); const ids = ATHLETES.map((a) => a.id), kits = KIT_OPTIONS.map((k) => k.id), rank = (l) => LEVEL_IDS.indexOf(l);
  STOPS.forEach((s, i) => {
    assert.ok(existsSync(new URL(`../models/court-${s.beach}.glb`, import.meta.url).pathname), s.beach); assert.ok(rank(s.level) >= 0);
    for (const f of s.foes) assert.ok(ids.includes(f), f); assert.ok(s.foes.length >= 4, 'enough candidates whoever the player picks');
    if (s.reward.athlete) assert.ok(ids.includes(s.reward.athlete)); if (s.reward.kit) assert.ok(kits.includes(s.reward.kit));
    if (i) assert.ok(rank(s.level) >= rank(STOPS[i - 1].level));
  });
  assert.equal(new Set(STOPS.map((s) => s.id)).size, 6); assert.ok(STOPS.some((s) => s.beach === 'sunset') && STOPS.some((s) => s.beach === 'night'));
});
test('tour: every locked athlete and every kit is a reward exactly once, so the Tour opens everything', () => {
  const t = emptyTour(); for (let i = 0; i < 6; i++) win(t, i);
  assert.deepEqual([...openAthletes(t)].sort(), ATHLETES.map((a) => a.id).sort()); assert.deepEqual([...openKits(t)].sort(), KIT_OPTIONS.map((k) => k.id).sort());
  assert.deepEqual(openAthletes(emptyTour()), ATHLETES.filter((a) => a.open).map((a) => a.id), 'the start roster matches roster.js');
});
test('tour: stops open in order, a win gives its reward once, the last win clears the Tour', () => {
  const t = emptyTour(); assert.ok(playable(t, 0)); assert.ok(!playable(t, 1));
  const r = win(t, 0); assert.deepEqual(r, { first: true, rewards: { athlete: 'rina' }, cleared: false }); assert.ok(playable(t, 1)); assert.ok(!playable(t, 2));
  assert.deepEqual(win(t, 0), { first: false, rewards: {}, cleared: false }, 'a replay gives nothing new'); assert.ok(openAthletes(t).includes('rina'));
  for (let i = 1; i < 6; i++) win(t, i); assert.ok(cleared(t)); assert.equal(stopsWon(t), 6);
  assert.deepEqual(foesFor(STOPS[0], ['lulu', 'kai']), ['rina', 'teo']);
});
test('tour: a stop is a short best of three, so it ends 2 sets to 0 or 2 sets to 1, the deciding set to 11', () => {
  const m = createMatch(STOP_RULES); assert.equal(target(m), 7); for (let i = 0; i < 7; i++) point(m, 0); assert.equal(m.won[0], 1);
  for (let i = 0; i < 7; i++) point(m, 1); assert.equal(m.set, 3); assert.equal(target(m), 11);
});
test('trophies: counters, earning each trophy once, progress', () => {
  const stats = emptyStats(), ctx = { stats, tour: emptyTour(), tutorialDone: false };
  assert.deepEqual(earned(ctx, []), []);
  addMatch(stats, { won: true, level: 'legend', foeScore: 2, aces: 3, stuffs: 5, perfects: 60 });
  assert.deepEqual(earned(ctx, []).sort(), ['ace', 'firstWin', 'legend', 'shutout', 'wall']);
  assert.deepEqual(earned(ctx, ['ace', 'firstWin']).sort(), ['legend', 'shutout', 'wall'], 'owned ones are not reported again');
  addMatch(stats, { won: false, level: 'pro', foeScore: 9, aces: 7, perfects: 40 }); assert.ok(earned(ctx, []).includes('aces10') && earned(ctx, []).includes('perfect100')); assert.equal(stats.played, 2);
  ctx.tutorialDone = true; assert.ok(earned(ctx, []).includes('graduate'));
  for (let i = 0; i < 3; i++) win(ctx.tour, i); assert.ok(earned(ctx, []).includes('tourHalf') && !earned(ctx, []).includes('tourDone'));
  for (let i = 3; i < 6; i++) win(ctx.tour, i); assert.ok(earned(ctx, []).includes('tourDone'));
  const p = progress(ctx, ['ace']); assert.equal(p.length, DEFS.length); assert.ok(p.find((x) => x.id === 'ace').done); assert.ok(p.every((x) => x.pct >= 0 && x.pct <= 1));
});
