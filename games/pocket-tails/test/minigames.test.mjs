import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/minigames.js';
const MG = M;
import { weatherAt, sky, dayPhase, WEATHERS } from '../js/weather.js';

test('frisbee: a good throw is caught and the game ends after 10 throws', () => {
  const g = M.frisbeeNew();
  let guard = 0;
  while (!g.done && guard++ < 20000) {
    if (g.phase === 'ready') M.frisbeeThrow(g, 0.6, ((g.throws % 5) - 2) * 0.12);
    M.frisbeeStep(g, 1 / 60);
  }
  assert.ok(g.done, 'terminates'); assert.equal(g.throws, M.FRISBEE.throws);
  assert.ok(g.caught >= 5, 'the dog catches most reasonable throws: ' + g.caught);
  assert.ok(g.score >= g.caught);
});
test('frisbee: cannot throw while the disc is in play', () => {
  const g = M.frisbeeNew(); assert.ok(M.frisbeeThrow(g, 1, 0)); assert.equal(M.frisbeeThrow(g, 1, 0), false);
});
test('frisbee: the disc never leaves the field', () => {
  const g = M.frisbeeNew(); M.frisbeeThrow(g, 1, 1.3, 1);
  for (let i = 0; i < 600; i++) { M.frisbeeStep(g, 1 / 60); if (g.disc) { assert.ok(Math.abs(g.disc.x) <= M.FRISBEE.field.x + 1e-6); assert.ok(g.disc.z >= M.FRISBEE.field.zMin - 1e-6); } }
});
test('laser: a dot that keeps still gets pounced on; a fast dot does not', () => {
  const g = M.laserNew();
  for (let i = 0; i < 60 * 30; i++) { if (i % 90 === 0) M.laserSetDot(g, Math.sin(i) * 1.2, Math.cos(i) * 1.2 - 0.2); M.laserStep(g, 1 / 60); }
  assert.ok(g.score >= 3, 'score ' + g.score);
  const h = M.laserNew();
  for (let i = 0; i < 60 * 30; i++) { M.laserSetDot(h, Math.sin(i * 0.2) * 1.4, Math.cos(i * 0.31) * 1.4); M.laserStep(h, 1 / 60); }
  assert.ok(h.score < g.score);
  while (!h.done) M.laserStep(h, 1); assert.ok(h.done);
});
test('track: both kinds are generated deterministically and end', () => {
  for (const kind of ['agility', 'walk']) {
    const a = M.trackNew(kind, 7), b = M.trackNew(kind, 7);
    assert.deepEqual(a.items, b.items); assert.ok(a.items.length > 10);
    let guard = 0; while (!a.done && guard++ < 5000) M.trackStep(a, 1 / 30);
    assert.ok(a.done && a.z >= M.TRACK.length - 0.01 || a.hits >= 3);
  }
});
test('track: jumping clears hurdles, standing still hits them', () => {
  const g = M.trackNew('agility', 3); const h = g.items.find((i) => i.type === 'hurdle');
  g.lane = h.lane; g.laneX = M.TRACK.lanes[h.lane];
  let jumped = false;
  while (!g.done && g.z < h.z + 2) { if (!jumped && h.z - g.z < 2.6) { M.trackJump(g); jumped = true; } M.trackStep(g, 1 / 60); }
  assert.equal(g.hits, 0); assert.ok(h.done);
  const k = M.trackNew('agility', 3); const h2 = k.items.find((i) => i.type === 'hurdle');
  k.lane = h2.lane; k.laneX = M.TRACK.lanes[h2.lane];
  while (!k.done && k.z < h2.z + 2) M.trackStep(k, 1 / 60);
  assert.equal(k.hits, 1);
});
test('track: coins are collected in the lane and friends can be greeted', () => {
  const g = M.trackNew('walk', 11);
  let c0 = 0; g.lane = 1; g.laneX = 0;
  while (!g.done) { const f = g.items.find((i) => i.type === 'friend' && !i.greeted && i.z - g.z < 3 && i.z > g.z); if (f) M.trackGreet(g); const target = g.items.find((i) => (i.type === 'coin' || i.type === 'bone') && !i.done && i.z > g.z); if (target) g.lane = target.lane; M.trackStep(g, 1 / 30); }
  assert.ok(g.score > 8, 'score ' + g.score); assert.ok(g.friends >= 1);
});
test('hide and seek: five rounds, fewer taps score more', () => {
  const g = M.hideNew(5);
  let guard = 0;
  while (!g.done && guard++ < 100) { M.hideTap(g, g.spot); M.hideNext(g); }
  assert.ok(g.done); assert.equal(g.score, 15);
  const h = M.hideNew(5); const wrong = (h.spot + 1) % 5; M.hideTap(h, wrong); M.hideTap(h, h.spot); assert.equal(h.score, 2);
});
test('weather is deterministic and valid; the sky has a night and a day', () => {
  const d = new Date(2026, 6, 4, 10); assert.deepEqual(weatherAt(d), weatherAt(d));
  const kinds = new Set(); for (let i = 0; i < 400; i++) kinds.add(weatherAt(new Date(2026, 0, 1 + i, (i * 7) % 24)).kind);
  for (const k of kinds) assert.ok(WEATHERS.includes(k));
  assert.ok(kinds.size >= 4);
  assert.equal(weatherAt(new Date(2026, 6, 1, 12)).kind === 'snow', false);
  assert.ok(sky(2).night && !sky(13).night); assert.equal(dayPhase(14), 'day'); assert.equal(dayPhase(23), 'night');
  assert.ok(sky(13).sunI > sky(2).sunI);
});

/* ---- pond, concert, treasure hunt ---- */
test('pond: a tap near an item sends the pet; it brings the item back for points', () => {
  const g = MG.pondNew(3);
  const it = g.items[0];
  assert.equal(MG.pondTap(g, it.x + 5, it.z), null, 'a tap on empty water does nothing');
  assert.ok(MG.pondTap(g, it.x, it.z), 'tapping an item works');
  let t = 0; while (g.dog.state !== 'idle' && t < 30) { MG.pondStep(g, 0.05); t += 0.05; }
  assert.equal(g.dog.state, 'idle'); assert.ok(g.score >= 0); assert.ok(g.caught + (g.msg === 'lost' ? 1 : 0) >= 1 || g.msg === 'lost');
});
test('pond: the pet only goes for one thing at a time, and the game ends', () => {
  const g = MG.pondNew(9);
  MG.pondTap(g, g.items[0].x, g.items[0].z);
  assert.equal(MG.pondTap(g, g.items[1].x, g.items[1].z), null, 'busy swimming');
  for (let i = 0; i < 4000 && !g.done; i++) MG.pondStep(g, 0.05);
  assert.ok(g.done, 'it finishes');
  assert.ok(g.items.length < 20, 'items do not pile up');
});
test('pond: a boot is worth little, a golden duck a lot', () => {
  const g = MG.pondNew(1); g.items = [{ id: 99, type: 'gold', value: 8, x: 0, z: -2, vx: 0, bob: 0 }];
  MG.pondTap(g, 0, -2); let t = 0; while (g.dog.state !== 'idle' && t < 20) { MG.pondStep(g, 0.05); t += 0.05; }
  assert.equal(g.score, 8);
});
test('concert: perfect, good and ok timings score differently; strays break the combo', () => {
  const g = MG.concertNew(5), n = g.notes[0];
  g.time = n.t; assert.equal(MG.concertTap(g, n.lane).state, 'perfect');
  const n2 = g.notes[1]; g.time = n2.t + 0.15; assert.equal(MG.concertTap(g, n2.lane).state, 'good');
  const n3 = g.notes[2]; g.time = n3.t - 0.25; assert.equal(MG.concertTap(g, n3.lane).state, 'ok');
  assert.equal(g.combo, 3); assert.equal(g.score, 3 + 2 + 1);
  g.time = 0; const lane = (g.notes[3].lane + 1) % 3; if (!g.notes.some((x) => x.state === 'pending' && x.lane === lane && Math.abs(x.t) < 0.3)) { assert.equal(MG.concertTap(g, lane), null); assert.equal(g.combo, 0); }
});
test('concert: notes that pass are missed and the song ends by itself; the best run is about 40 seconds', () => {
  const g = MG.concertNew(11); let steps = 0;
  while (!g.done && steps++ < 5000) MG.concertStep(g, 0.02);
  assert.ok(g.done); assert.equal(g.miss, g.notes.length); assert.ok(g.end > 35 && g.end < 45);
  assert.ok(g.notes.length >= 25 && g.notes.length <= 70, 'a playable number of notes');
  for (const n of g.notes) assert.ok(n.lane >= 0 && n.lane <= 2);
});
test('concert: a perfect run scores in the three-star range', () => {
  const g = MG.concertNew(21);
  for (const n of g.notes) { g.time = n.t; MG.concertTap(g, n.lane); }
  assert.ok(g.score >= 115 - 25, 'perfect play is worth about three stars: ' + g.score);
});
test('treasure hunt: heat follows the distance; finding it early pays more', () => {
  const g = MG.scentNew(7), tr = g.treasure;
  const far = MG.scentSniff(g, tr.x + 2.5 > 3 ? tr.x - 2.5 : tr.x + 2.5, tr.z);
  assert.ok(['warm', 'cold', 'hot'].includes(far.heat));
  const hit = MG.scentSniff(g, tr.x + 0.2, tr.z); assert.equal(hit.heat, 'found'); assert.equal(g.msg, 'found');
  assert.equal(g.score, 1 + 4, 'sniffs left count');
  assert.equal(MG.scentSniff(g, 0, -3), null, 'the round is over');
  MG.scentNext(g); assert.equal(g.round, 2); assert.equal(g.sniffsLeft, 6);
});
test('treasure hunt: running out of sniffs reveals it, five rounds end the game, treasure stays in the field', () => {
  const g = MG.scentNew(42);
  for (let r = 0; r < 5; r++) {
    assert.ok(Math.abs(g.treasure.x) <= MG.SCENT.x && g.treasure.z >= MG.SCENT.zMin && g.treasure.z <= MG.SCENT.zMax);
    for (let i = 0; i < 6; i++) MG.scentSniff(g, g.treasure.x > 0 ? -2.8 : 2.8, g.treasure.z > -3.5 ? -5.8 : -1);
    MG.scentNext(g);
  }
  assert.ok(g.done);
});
test('treasure hunt: heat bands', () => { assert.equal(MG.scentHeat(0.3), 'found'); assert.equal(MG.scentHeat(1.0), 'hot'); assert.equal(MG.scentHeat(2.2), 'warm'); assert.equal(MG.scentHeat(5), 'cold'); });

test('concert songs get busier, relaxed timing widens the windows, the latency offset shifts them', () => {
  assert.equal(MG.concertLevel(0), 0); assert.equal(MG.concertLevel(3), 1); assert.equal(MG.concertLevel(99), 2);
  const n = [0, 1, 2].map((l) => MG.concertNew(7, { level: l }).notes.length); assert.ok(n[0] < n[2], 'the galop has more notes than the lullaby: ' + n);
  const a = MG.concertNew(3, { level: 0 }), b = MG.concertNew(3, { level: 0, relaxed: true }), note = a.notes[0], nb = b.notes[0];
  a.time = note.t + 0.25; assert.equal(MG.concertTap(a, note.lane).state, 'ok');
  b.time = nb.t + 0.25; assert.equal(MG.concertTap(b, nb.lane).state, 'good', 'relaxed windows are 1.6x wider');
  const c = MG.concertNew(3, { offset: 0.1 }); c.time = c.notes[0].t + 0.1; assert.equal(MG.concertTap(c, c.notes[0].lane).state, 'perfect', 'a 100 ms late device is corrected');
  const full = MG.concertNew(3, { level: 1 }); for (const q of full.notes) { full.time = q.t; MG.concertTap(full, q.lane); }
  const base = MG.concertNew(3, { level: 0 }); for (const q of base.notes) { base.time = q.t; MG.concertTap(base, q.lane); }
  assert.ok(Math.abs(MG.concertFinal(full) / MG.concertFinal(base) - 1.2) < 0.2, 'flawless runs score about the same, harder songs a little more');
});
