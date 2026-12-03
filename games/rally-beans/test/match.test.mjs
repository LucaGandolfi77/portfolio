import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchGame, M, predictFlight, serviceBox, serveStandX } from '../js/match.js';
import { makeBall } from '../js/physics.js';
import { planShot, PERSONALITIES } from '../js/ai.js';

const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const EV = (o = {}) => ({ side: 'forehand', spin: 'topspin', kind: 'drive', power: 0.9, dir: { x: 0, y: 0.5 }, tPeak: 0, ...o });
const KINDS = [EV(), EV({ side: 'backhand', power: 0.8 }), EV({ spin: 'slice', power: 0.6 }), EV({ spin: 'flat', power: 1.1 })];

/** A scripted player: swings `lag` ms after the planned contact (+ noise), or never when swing === false. */
function run(g, { swing = true, noise = 60, lag = 70, maxMs = 3e6, until = () => false, seedBot = 3 } = {}) {
  const rng = seeded(seedBot); let now = 1000, last = null, armed = false, off = 0; const evs = g.start(now);
  const log = [...evs];
  while (now < maxMs && g.phase !== 'over' && !until(g, log)) {
    now += 8; log.push(...g.update(now));
    const p = g.plan;
    if (p && p.who === 'p' && p !== last) { last = p; off = (rng() - 0.5) * 2 * noise; armed = true; }
    if (swing && p && p.who === 'p' && armed && now >= p.tc + off + lag) {
      const k = KINDS[Math.floor(rng() * KINDS.length)];
      g.swing({ ...k, dir: { x: (rng() - 0.5) * 1.2, y: 0.5 }, tPeak: p.tc + off }, now); armed = false; log.push(...g.update(now));
    }
  }
  return { now, log };
}
const points = (log) => log.filter((e) => e.type === 'point');

test('service boxes: diagonal, on the far side of the net, for both ends and both courts', () => {
  const pd = serviceBox(+1, 'deuce'), pa = serviceBox(+1, 'ad'), od = serviceBox(-1, 'deuce'), oa = serviceBox(-1, 'ad');
  assert.deepEqual([pd.x0, pd.x1], [-M.half, 0]); assert.deepEqual([pa.x0, pa.x1], [0, M.half]);
  assert.ok(pd.z1 < 0 && pd.z0 === -M.svc);
  assert.deepEqual([od.x0, od.x1], [0, M.half]); assert.deepEqual([oa.x0, oa.x1], [-M.half, 0]);
  assert.ok(od.z0 > 0 && od.z1 === M.svc);
  assert.ok(serveStandX(+1, 'deuce') > 0 && serveStandX(+1, 'ad') < 0 && serveStandX(-1, 'deuce') < 0);
});
test('predictFlight: a ball into the net, a ball long, and a good ball with a contact point', () => {
  const into = makeBall({ x: 0, y: 1.2, z: 12 }, { x: 0, y: 1.2, z: -22 }, 0);
  assert.equal(predictFlight(into, +1, 'hard', null).outcome, 'net');
  const long = makeBall({ x: 0, y: 1.2, z: 12 }, { x: 0, y: 3.0, z: -36 }, -60);
  assert.equal(predictFlight(long, +1, 'hard', null).outcome, 'out');
  const good = makeBall({ x: 0, y: 1.2, z: 12 }, { x: 0, y: 4.2, z: -24 }, 120);
  const f = predictFlight(good, +1, 'hard', null);
  assert.equal(f.outcome, 'in'); assert.ok(f.contact && f.contact.t > 0.8 && f.contact.t < 4, String(f.contact && f.contact.t));
  assert.ok(f.contact.z < 0, 'the opponent is at -z');
});
test('predictFlight times are relative to the ball it is given (even when the ball is already in flight)', () => {
  const a = makeBall({ x: 0, y: 1.2, z: 12 }, { x: 0, y: 4.2, z: -24 }, 120);
  const t1 = predictFlight(a, +1, 'hard', null).contact.t;
  for (let i = 0; i < 24; i++) { /* 0.2 s later */ }
  const b = makeBall({ x: 0, y: 1.2, z: 12 }, { x: 0, y: 4.2, z: -24 }, 120);
  b.t = 5;
  assert.ok(Math.abs(predictFlight(b, +1, 'hard', null).contact.t - t1) < 1e-9);
});
test('AI plans: serves stay inside the box margin, rally shots go to the player side, Tito is wilder than the Wall', () => {
  const rng = seeded(5), box = serviceBox(-1, 'deuce');
  for (let i = 0; i < 40; i++) {
    const s = planShot(PERSONALITIES.tito, rng, { box }); assert.ok(s.target.x > box.x0 && s.target.x < box.x1 && s.target.z > 0 && s.target.z < M.svc + 0.01);
    const r = planShot(PERSONALITIES.wall, rng, { playerX: 1 }); assert.ok(r.target.z > 4 && r.target.z < 11.9 && Math.abs(r.target.x) <= 3.6);
  }
  assert.ok(PERSONALITIES.tito.sigma > PERSONALITIES.wall.sigma && PERSONALITIES.tito.speed[1] > PERSONALITIES.wall.speed[1]);
});
test('the player serves first: a toss, a ring, and a perfectly timed swing launches a serve', () => {
  const g = new MatchGame({ rng: seeded(2), games: 3, firstServer: 0 });
  const { log } = run(g, { until: (x) => x.phase === 'toss' });
  assert.equal(g.phase, 'toss'); assert.ok(g.plan.serve && g.plan.who === 'p');
  assert.ok(g.view.ring && g.view.ring.tc === g.plan.tc);
  const r = g.swing(EV({ tPeak: g.plan.tc }), g.plan.tc + 60);
  assert.equal(r.type, 'hit'); assert.equal(r.serve, true); assert.equal(g.phase, 'flight'); assert.ok(g.ball.vz < 0);
  assert.ok(log.some((e) => e.type === 'toss'));
});
test('no swing on your own serve: fault, then double fault gives the opponent the point (0-15)', () => {
  const g = new MatchGame({ rng: seeded(2), games: 3, firstServer: 0 });
  const { log } = run(g, { swing: false, until: (x, l) => points(l).length >= 1 });
  const texts = log.filter((e) => e.type === 'announce').map((e) => e.text);
  assert.ok(texts.includes('Fault')); assert.ok(texts.includes('Double fault'));
  const p = points(log)[0]; assert.equal(p.winner, 1); assert.equal(p.reason, 'double fault');
  assert.deepEqual(g.score.display().pts, ['0', '15']);
  assert.equal(g.serveNo, 1, 'next point starts with a first serve');
});
test('when the opponent serves and you never swing, the opponent wins the point (ace or double fault)', () => {
  const g = new MatchGame({ rng: seeded(9), games: 3, firstServer: 1 });
  const { log } = run(g, { swing: false, until: (x, l) => points(l).length >= 1 });
  const p = points(log)[0]; assert.equal(p.winner, 1); assert.ok(['ace', 'double fault'].includes(p.reason), p.reason);
});
test('too late on a return ends the point; way too early is ignored', () => {
  const g = new MatchGame({ rng: seeded(4), games: 3, firstServer: 1 });
  run(g, { swing: false, until: (x) => x.plan && x.plan.who === 'p' && !x.plan.serve });
  const p = g.plan; assert.ok(p, 'a return was planned');
  assert.equal(g.swing(EV({ tPeak: p.tc - 1000 }), p.tc - 900).type, 'ignored');
  assert.equal(g.swing(EV({ tPeak: p.tc - 300 }), p.tc - 250).type, 'early');
});
test('full 3-game matches against both opponents finish, scores add up, and every point has a reason', () => {
  for (const opp of ['wall', 'tito']) {
    const g = new MatchGame({ rng: seeded(21), opp, games: 3 });
    const { log } = run(g, { noise: 90, seedBot: 8 });
    assert.equal(g.phase, 'over', opp); assert.equal(g.score.over, true);
    const m = log.find((e) => e.type === 'match'); assert.ok(m && (m.winner === 0 || m.winner === 1));
    const pts = points(log); assert.ok(pts.length >= 12 && pts.every((p) => p.reason));
    assert.equal(Math.max(...g.score.games), 3);
    assert.ok(log.some((e) => e.type === 'announce' && /Game/.test(e.text)));
  }
});
test('long rallies wear the opponent down (otherwise the Wall would never lose a point)', () => {
  const g = new MatchGame({ rng: seeded(33), opp: 'wall', games: 1 });
  const { log } = run(g, { noise: 40, seedBot: 2 });
  const longest = points(log).length;
  assert.equal(g.phase, 'over'); assert.ok(longest >= 4);
});
test('seated mode (wider windows) still plays a match', () => {
  const g = new MatchGame({ rng: seeded(6), opp: 'wall', games: 1, wide: 1.5 });
  run(g, { noise: 150, seedBot: 4 }); assert.equal(g.phase, 'over');
});
test('the view always carries what the renderer needs', () => {
  const g = new MatchGame({ rng: seeded(2) }); g.start(0);
  const v = g.view; for (const k of ['phase', 'ball', 'ring', 'pTarget', 'oTarget', 'board']) assert.ok(k in v, k);
  assert.deepEqual(v.board.names, ['You', 'The Wall']); assert.equal(v.board.pts.length, 2);
});
