import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, LEVEL_IDS, wideFor, scaleAI, capStars, levelOf } from '../js/difficulty.js';
import { createTutorial, STEPS, gameFor } from '../js/tutorial.js';
import { PERSONALITIES } from '../js/ai.js';
import { MatchGame } from '../js/match.js';
import { MarathonGame } from '../js/marathon.js';
import { createProgress } from '../js/progress.js';

test('difficulty: easy is more permissive than normal than hard, in timing and in the opponent', () => {
  assert.deepEqual(LEVEL_IDS, ['easy', 'normal', 'hard']);
  assert.ok(wideFor('easy') > wideFor('normal') && wideFor('normal') > wideFor('hard'));
  assert.equal(wideFor('normal'), 1); assert.equal(wideFor('normal', true), 1.5); assert.equal(wideFor('hard', false, 2), 1.6); assert.equal(levelOf('nope'), LEVELS.normal);
  const p = PERSONALITIES.tito, e = scaleAI(p, 'easy'), n = scaleAI(p, 'normal'), h = scaleAI(p, 'hard');
  assert.ok(e.sigma > n.sigma && n.sigma > h.sigma); assert.ok(e.speed[1] < n.speed[1] && n.speed[1] < h.speed[1]); assert.ok(e.run < n.run && n.run < h.run);
  assert.deepEqual(n.speed, p.speed); assert.equal(p.sigma, PERSONALITIES.tito.sigma);           // the original is untouched
});
test('difficulty reaches the games: windows and the opponent', () => {
  const easy = new MarathonGame({ wide: wideFor('easy') }), hard = new MarathonGame({ wide: wideFor('hard') });
  assert.ok(easy.win.ok > hard.win.ok && easy.win.perfect > hard.win.perfect); assert.equal(easy.win.earlyIgnore, hard.win.earlyIgnore);
  const m = new MatchGame({ opp: 'spin', diff: 'hard' }), n = new MatchGame({ opp: 'spin' });
  assert.ok(m.ai.sigma < n.ai.sigma); assert.equal(n.ai.sigma, PERSONALITIES.spin.sigma);
});
test('stars are capped on easy and the cap is applied by the progress records', () => {
  assert.equal(capStars(3, 'easy'), 2); assert.equal(capStars(3, 'normal'), 3);
  const p = createProgress({ persist: false });
  const r = p.recordMatch({ mode: 'tour', fixture: 'rooftop-1', opp: 'wall', won: true, gamesLost: 0, perfects: 9, diff: 'easy' });
  assert.equal(r.stars, 2);
  const r2 = p.recordMatch({ mode: 'tour', fixture: 'rooftop-1', opp: 'wall', won: true, gamesLost: 0, perfects: 9, diff: 'normal' });
  assert.equal(p.state.cleared['rooftop-1'], 3); assert.equal(r2.newStars, 1);
});
test('tutorial: welcome, swing, three returns (a late ball resets the count), a serve, then topspin and slice', () => {
  const t = createTutorial(); assert.equal(t.id, 'welcome'); assert.equal(t.total, STEPS.length);
  assert.equal(t.feed({ type: 'swing' }).advanced, false);                  // wrong event for this step
  assert.ok(t.feed({ type: 'start' }).advanced); assert.equal(t.id, 'swing');
  assert.ok(t.feed({ type: 'swing' }).advanced); assert.equal(t.id, 'rally'); assert.equal(gameFor('rally'), 'marathon');
  t.feed({ type: 'hit' }); t.feed({ type: 'hit' }); t.feed({ type: 'late' }); assert.equal(t.count, 0);
  t.feed({ type: 'hit' }); t.feed({ type: 'hit' }); assert.ok(t.feed({ type: 'hit' }).advanced);
  assert.equal(t.id, 'serve'); assert.equal(gameFor('serve'), 'serve');
  assert.equal(t.feed({ type: 'hit' }).advanced, false); assert.ok(t.feed({ type: 'serveIn' }).advanced);
  assert.equal(t.id, 'spin'); assert.deepEqual(t.progress(), { n: 0, of: 2 });
  t.feed({ type: 'hit', spin: 'flat' }); t.feed({ type: 'hit', spin: 'topspin' }); t.feed({ type: 'hit', spin: 'topspin' });
  assert.equal(t.done, false); assert.deepEqual(t.progress(), { n: 1, of: 2 });
  const last = t.feed({ type: 'hit', spin: 'slice' }); assert.ok(last.advanced && last.done && t.done);
  assert.equal(t.feed({ type: 'hit' }).advanced, false);
});
test('tutorial can be skipped at any time', () => {
  const t = createTutorial(); t.skip(); assert.ok(t.done && t.skipped); assert.equal(t.feed({ type: 'start' }).done, true);
});
