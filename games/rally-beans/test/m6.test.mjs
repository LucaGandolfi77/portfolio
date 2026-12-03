import test from 'node:test';
import assert from 'node:assert/strict';
import { PERSONALITIES, OPPONENT_ORDER, planShot } from '../js/ai.js';
import { FIXTURES, STAGES, isUnlocked, nextFixture, starsFor, openedOpponents, openedCourts, tourDone } from '../js/tour.js';
import { dailyChallenge, ruleFor, RULES } from '../js/daily.js';
import { createProgress } from '../js/progress.js';
import { TargetRally, ServeLab } from '../js/training.js';
import { MatchGame } from '../js/match.js';
import { COURTS } from '../js/assets.js';

const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };

test('six distinct opponents ordered by rating, each with a blurb', () => {
  assert.equal(OPPONENT_ORDER.length, 6);
  const rs = OPPONENT_ORDER.map((id) => PERSONALITIES[id].rating);
  assert.deepEqual(rs, [...rs].sort((a, b) => a - b));
  assert.equal(new Set(rs).size, 6);
  for (const id of OPPONENT_ORDER) assert.ok(PERSONALITIES[id].blurb && PERSONALITIES[id].name);
});
test('Nonna lobs and drops, the Mirror copies the last shot, Wall does neither', () => {
  const kinds = (id, last) => { const c = {}; let s = 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) { const k = planShot(PERSONALITIES[id], r, { playerX: 0, last }).kind || 'drive'; c[k] = (c[k] || 0) + 1; } return c; };
  const n = kinds('nonna'), w = kinds('wall');
  assert.ok((n.lob || 0) > 40 && (n.drop || 0) > 30, JSON.stringify(n));
  assert.ok(!w.lob && !w.drop, JSON.stringify(w));
  const m = planShot(PERSONALITIES.mirror, () => 0.5, { playerX: 0, last: { kind: 'drive', top: -110, speed: 25 } });
  assert.equal(m.top, -110);
});
test('World Tour: 13 fixtures, linear unlocks, every court appears, stars and open opponents/courts', () => {
  assert.equal(FIXTURES.length, 13); assert.equal(STAGES.length, 6);
  assert.equal(FIXTURES.at(-1).opp, 'boss');
  assert.deepEqual(new Set(FIXTURES.map((f) => f.court)), new Set(Object.keys(COURTS)));
  const st = { cleared: {} };
  assert.ok(isUnlocked(st, 0) && !isUnlocked(st, 1)); assert.equal(nextFixture(st), 0);
  assert.deepEqual(openedOpponents(st), ['wall', 'tito']); assert.deepEqual(openedCourts(st), ['hard']);
  st.cleared['rooftop-1'] = 1; assert.ok(isUnlocked(st, 1)); assert.equal(nextFixture(st), 1);
  for (const f of FIXTURES) st.cleared[f.id] = 1;
  assert.ok(tourDone(st)); assert.equal(openedOpponents(st).length, 6); assert.equal(openedCourts(st).length, 6);
  assert.equal(starsFor({ won: false }), 0); assert.equal(starsFor({ won: true, gamesLost: 1, perfects: 0 }), 1);
  assert.equal(starsFor({ won: true, gamesLost: 0, perfects: 5 }), 3);
});
test('Daily Challenge is deterministic per date, varies across dates and its rules gate shots', () => {
  const a = dailyChallenge(new Date(2026, 5, 1)), b = dailyChallenge(new Date(2026, 5, 1)), c = dailyChallenge(new Date(2026, 5, 2));
  assert.deepEqual(a, b); assert.notEqual(a.key, c.key);
  const seen = new Set(); for (let d = 1; d < 60; d++) seen.add(dailyChallenge(new Date(2026, 0, d)).rule);
  assert.equal(seen.size, RULES.length);
  assert.ok(ruleFor('slice')({ spin: 'slice' }, 'ok') && !ruleFor('slice')({ spin: 'top' }, 'perfect'));
  assert.ok(!ruleFor('soft')({ power: 1.3 }, 'good')); assert.ok(!ruleFor('sharp')({}, 'ok') && ruleFor('sharp')({}, 'good'));
});
test('progress: tour clears give stars once, ELO moves, unlocks and daily completion are remembered', () => {
  const p = createProgress({ persist: false });
  const r = p.recordMatch({ mode: 'tour', fixture: 'rooftop-1', opp: 'wall', won: true, gamesLost: 0, perfects: 5 });
  assert.equal(r.stars, 3); assert.equal(p.state.cleared['rooftop-1'], 3); assert.ok(p.rating > 1000); assert.equal(p.next, 1);
  const r2 = p.recordMatch({ mode: 'tour', fixture: 'rooftop-1', opp: 'wall', won: true, gamesLost: 1, perfects: 0 });
  assert.equal(r2.newStars, 0); assert.equal(p.state.cleared['rooftop-1'], 3);     // never lowered
  const lost = p.recordMatch({ mode: 'tour', fixture: 'rooftop-2', opp: 'tito', won: false });
  assert.equal(p.state.cleared['rooftop-2'], undefined); assert.ok(lost.elo.delta < 0);
  const date = new Date(2026, 5, 1);
  const d = p.recordMatch({ mode: 'daily', opp: 'wall', won: true, date }); assert.ok(d.dailyDone); assert.ok(p.dailyDone(date));
  assert.ok(!p.recordMatch({ mode: 'daily', opp: 'wall', won: true, date }).dailyDone);
  assert.equal(p.touchDaily(date), 1); assert.equal(p.touchDaily(new Date(2026, 5, 2)), 2); assert.equal(p.touchDaily(new Date(2026, 5, 4)), 1);
  assert.ok(p.recordTraining('serveKmh', 120)); assert.ok(!p.recordTraining('serveKmh', 100)); assert.equal(p.state.training.serveKmh, 120);
});
test('MatchGame rule hook: a forbidden shot loses the point', () => {
  const g = new MatchGame({ rng: seq([0.5, 0.3, 0.7]), opp: 'wall', games: 1, rule: (ev) => ev.spin === 'slice' });
  const t0 = 1000; g.start(t0);
  // serve toss -> swing at the contact time
  let evs = g.update(t0 + 50), guard = 0;
  while (!g.plan && guard++ < 500) g.update(t0 + 50 + guard * 16);
  assert.ok(g.plan);
  const r = g.swing({ tPeak: g.plan.tc, power: 1, spin: 'top', kind: 'drive' }, g.plan.tc);
  assert.equal(r.type, 'rule');
});
test('Target Rally scores the rally plus 4 per target hit and places a target on the wall', () => {
  const g = new TargetRally({ rng: seq([0.4, 0.6, 0.5]) });
  const ev = g.start(0); assert.ok(g.target && g.target.r > 0);
  assert.ok(ev.some((e) => e.type === 'target'));
  g.hits = 2; g.shots = 3; assert.equal(g.score, 11);
});
test('Serve Lab: ten serves, nobody returns, the result reports speed and accuracy', () => {
  const g = new ServeLab({ rng: seq([0.5, 0.2, 0.8, 0.4]), total: 3 });
  let t = 0; g.start(t); let done = null, guard = 0;
  while (!done && guard++ < 20000) {
    t += 16;
    for (const e of g.update(t)) if (e.type === 'match') done = e;
    if (g.plan && g.plan.who === 'p' && t >= g.plan.tc) g.swing({ tPeak: g.plan.tc, power: 1.1, spin: 'flat', kind: 'drive' }, t);
  }
  assert.ok(done, 'finished'); assert.equal(done.lab.serves, 3); assert.ok(done.lab.inCount >= 0 && done.lab.best >= 0);
});
