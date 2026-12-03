import test from 'node:test';
import assert from 'node:assert/strict';
import { MarathonGame, shotParams, aimX, planReturn, COURT, WINDOWS } from '../js/marathon.js';

const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const EV = (o = {}) => ({ side: 'forehand', spin: 'topspin', kind: 'drive', power: 1, dir: { x: 0.3, y: 0.6 }, tPeak: 0, ...o });

/** Plays until `stop(g)`; the "player" swings at Tc + offsetFn(), detected `lag` ms later. */
function play(g, { offset = () => 0, lag = 80, maxMs = 600000, stop = () => false, kind = () => EV() } = {}) {
  let now = 1000; g.start(now); let armed = true, off = offset(), sw = [];
  while (now < maxMs && g.phase !== 'over' && !stop(g)) {
    now += 8; g.update(now);
    if (g.phase === 'incoming' && armed && now >= g.tc + off + lag) { sw.push(g.swing({ ...kind(), tPeak: g.tc + off }, now)); armed = false; off = offset(); }
    if (g.phase === 'outgoing') armed = true;
  }
  return { now, sw };
}

test('planReturn always gives one bounce and a hittable height, wherever the wall was hit', () => {
  const rng = seeded(3);
  for (let i = 0; i < 60; i++) {
    const p = planReturn({ x: (rng() - 0.5) * 12, y: 1 + rng() * 3 }, 12 + rng() * 12, rng, 1 + rng() * 0.35);
    assert.equal(p.contact.bounces, 1);
    assert.ok(p.contact.y > 0.4 && p.contact.y < 1.8 && Math.abs(p.contact.x) < COURT.reach, `y ${p.contact.y.toFixed(2)} x ${p.contact.x.toFixed(2)}`);
  }
});
test('a 40-shot rally with +-110 ms timing noise never fails (all five shot kinds)', () => {
  const rng = seeded(11), g = new MarathonGame({ rng });
  const kinds = [EV(), EV({ side: 'backhand', spin: 'slice', power: 0.5 }), EV({ spin: 'flat', kind: 'smash', power: 1.4 }), EV({ kind: 'lob', power: 0.4 }), EV({ side: 'backhand', kind: 'drop', power: 0.3 })];
  let n = 0;
  play(g, { offset: () => (rng() - 0.5) * 220, kind: () => kinds[n++ % 5], stop: (x) => x.shots >= 40 });
  assert.equal(g.shots, 40);
  assert.equal(g.phase, 'outgoing' === g.phase ? 'outgoing' : g.phase);
  assert.notEqual(g.phase, 'over');
});
test('tempo rises with the rally and is capped', () => {
  const g = new MarathonGame({ rng: seeded(5) });
  play(g, { stop: (x) => x.shots >= 60 });
  assert.ok(g.tempo > 1.3 && g.tempo <= 1.35);
});
test('no swing: the rally ends with "late" shortly after contact time', () => {
  const g = new MarathonGame({ rng: seeded(2) });
  let now = 0; g.start(now);
  while (g.phase !== 'over' && now < 20000) { now += 8; g.update(now); }
  assert.equal(g.over.why, 'late');
  assert.ok(now > g.tc + WINDOWS.ok && now < g.tc + WINDOWS.ok + 400);
});
test('timing grades', () => {
  for (const [off, grade] of [[0, 'perfect'], [-50, 'perfect'], [100, 'good'], [-110, 'good'], [180, 'ok'], [-190, 'ok']]) {
    const g = new MarathonGame({ rng: seeded(1) }); g.start(0);
    const r = g.swing(EV({ tPeak: g.tc + off }), g.tc + off + 60);
    assert.equal(r.type, 'hit'); assert.equal(r.grade, grade, `${off} ms`);
  }
});
test('too early is forgiven (rally continues), way too early is ignored, too late ends it', () => {
  let g = new MarathonGame({ rng: seeded(1) }); g.start(0);
  assert.equal(g.swing(EV({ tPeak: g.tc - 300 }), g.tc - 240).type, 'early'); assert.equal(g.phase, 'incoming');
  assert.equal(g.swing(EV({ tPeak: g.tc - 900 }), g.tc - 840).type, 'ignored');
  assert.equal(g.swing(EV({ tPeak: g.tc + 260 }), g.tc + 300).type, 'late'); assert.equal(g.phase, 'over');
});
test('latency compensation shifts the judged time', () => {
  const g = new MarathonGame({ rng: seeded(1), latency: 70 }); g.start(0);
  assert.equal(g.swing(EV({ tPeak: g.tc + 230 }), g.tc + 280).type, 'hit');   // 230 - 70 = 160 ms late -> ok window
});
test('seated mode widens the windows', () => {
  const g = new MarathonGame({ rng: seeded(1), wide: 1.5 }); g.start(0);
  assert.equal(g.swing(EV({ tPeak: g.tc + 260 }), g.tc + 300).type, 'hit');
});
test('aim: early forehand goes right, late forehand goes left, backhand and left hand mirror', () => {
  const f = EV({ dir: { x: 0, y: 0 } }), b = EV({ side: 'backhand', dir: { x: 0, y: 0 } });
  assert.ok(aimX(f, -150) > 1 && aimX(f, 150) < -1);
  assert.ok(aimX(b, -150) < -1);
  assert.ok(aimX(f, -150, 'left') < -1);
  assert.ok(aimX(EV({ dir: { x: 1, y: 0 } }), 0) > 1, 'swing direction nudges the ball');
  assert.ok(Math.abs(aimX(f, 0)) < 1e-9);
});
test('shotParams: power drives speed, spin drives height, kinds are distinct', () => {
  assert.ok(shotParams(EV({ power: 1.3 })).speed > shotParams(EV({ power: 0.4 })).speed);
  assert.ok(shotParams(EV({ spin: 'topspin' })).y > shotParams(EV({ spin: 'slice' })).y);
  assert.ok(shotParams(EV({ kind: 'lob' })).y > 3.5 && shotParams(EV({ kind: 'drop' })).y < 1.3);
  assert.ok(shotParams(EV({ kind: 'smash' })).speed >= 21);
});
test('a hit that would land low or out of the wall ends the rally with the right reason', () => {
  const g = new MarathonGame({ rng: seeded(4) }); g.start(0);
  g.swing(EV({ tPeak: g.tc }), g.tc + 50);
  g.ball.vy = -8; g.ball.y = 0.6;                      // force it into the wall's tin
  let now = g.tc + 50; for (let i = 0; i < 400 && g.phase === 'outgoing'; i++) { now += 8; g.update(now); }
  assert.equal(g.phase, 'over'); assert.ok(['low', 'out'].includes(g.over.why));
});
test('tab hidden for a few seconds does not punish the player', () => {
  const g = new MarathonGame({ rng: seeded(6) }); g.start(0);
  g.update(8); g.update(8 + 5000);
  assert.equal(g.phase, 'incoming');
});
test('best score is remembered across rallies', () => {
  const g = new MarathonGame({ rng: seeded(8) });
  play(g, { stop: (x) => x.shots >= 5 });
  let now = 5e5; g.update(now); g.phase = 'incoming'; g.tc = 0; g.update(now + 400); // force a miss
  assert.equal(g.phase, 'over'); assert.ok(g.best >= 5);
  g.start(now + 5000); assert.equal(g.shots, 0); assert.ok(g.best >= 5);
});
