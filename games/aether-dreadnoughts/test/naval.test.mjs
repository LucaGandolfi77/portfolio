import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/sim/modes.js';
import { DT, CLASSES, MODES, NAVAL, SEA_Y, SEA_LIFT, UPGRADES } from '../src/sim/data.js';
import { THEATERS, THEATER_ORDER, NAVAL_THEATER_ORDER } from '../src/sim/theaters.js';
import { createShip, setTier, setThrottle } from '../src/sim/ship.js';
import { Recorder, Replayer } from '../src/sim/replay.js';
import { SCENES } from '../src/audio/music.js';
import { Save } from '../src/save.js';

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const run = (w, secs) => { for (let i = 0; i < secs / DT; i++) w.step(DT); };

test('naval classes: four 1940s-style hulls that stay on the water', () => {
  assert.deepEqual(NAVAL, ['destroyer', 'lcruiser', 'hcruiser', 'battleship']);
  let hp = 0, L = 0;
  for (const id of NAVAL) {
    const c = CLASSES[id];
    assert.ok(c.naval && c.climb === 0 && c.model && c.turrets.length >= 3, id);
    assert.ok(c.hp > hp && c.L > L, `${id} gets bigger`); hp = c.hp; L = c.L;
  }
  assert.ok(CLASSES.destroyer.special && CLASSES.destroyer.knots > CLASSES.battleship.knots);
  assert.ok(CLASSES.battleship.range > CLASSES.destroyer.range, 'battleship outguns the destroyer');
  for (const u of Object.values(UPGRADES)) assert.ok(u.nav && u.nav.name && u.nav.desc, 'naval names for ' + u.id);
});

test('naval ships have no altitude: y is pinned to the waterline and tiers do nothing', () => {
  const s = createShip({ cls: 'cruiser', team: 0, x: 0, z: 0, h: 0 }), n = createShip({ cls: 'battleship', team: 0, x: 0, z: 0, h: 0 });
  assert.ok(Math.abs(n.y - (SEA_Y + SEA_LIFT * n.H)) < 1e-9);
  const t0 = n.tier; setTier(n, 1); setTier(n, -1); assert.equal(n.tier, t0);
  const w = createMatch('naval', { seed: 4, playerClass: 'destroyer', theater: 'squall' }); w.autoClear = false;
  const p = w.player; p.throttleIdx = 5; p.wantTier = 1;
  for (let i = 0; i < 600; i++) { w.step(DT); for (const q of w.ships) if (q.alive) assert.ok(Math.abs(q.y - (SEA_Y + SEA_LIFT * q.H)) < 1e-6, `${q.cls} y=${q.y}`); }
  assert.ok(p.speed > 5, 'the destroyer got under way');
  assert.ok(s.y !== n.y);
});

test('Naval Command: a fleet action over buoys, deterministic, with a result', () => {
  assert.ok(MODES.naval && MODES.naval.name === 'Naval Command');
  const a = createMatch('naval', { seed: 7, playerClass: null, theater: 'bluewater' }), b = createMatch('naval', { seed: 7, playerClass: null, theater: 'bluewater' });
  assert.ok(a.sea && a.beacons.length === 3 && a.islands.length >= 4);
  assert.ok(a.ships.every(s => CLASSES[s.cls].naval), 'only warships at sea');
  assert.equal(a.ships.length, 10);
  let n = 0; while (!a.result && n++ < 60 * 700) a.step(DT);
  for (let i = 0; i < n; i++) b.step(DT);
  assert.ok(a.result, 'the AI fleets finish the battle');
  assert.deepEqual(a.score.map(Math.round), b.score.map(Math.round));
  assert.equal(a.ships.map(s => Math.round(s.hp)).join(), b.ships.map(s => Math.round(s.hp)).join());
  for (const s of a.ships) assert.ok(Number.isFinite(s.x + s.z + s.hp + s.y));
});

test('naval theaters: four seas, sky theaters untouched', () => {
  assert.deepEqual(NAVAL_THEATER_ORDER, ['bluewater', 'squall', 'fogbank', 'moonstrait']);
  for (const id of NAVAL_THEATER_ORDER) { assert.ok(THEATERS[id].naval && THEATERS[id].name && THEATERS[id].blurb, id); assert.ok(SCENES[id], 'music for ' + id); assert.ok(!THEATER_ORDER.includes(id)); }
  for (const id of THEATER_ORDER) assert.ok(!THEATERS[id].naval);
  assert.ok(THEATERS.fogbank.detect < THEATERS.bluewater.detect);
  for (const th of NAVAL_THEATER_ORDER) { const w = createMatch('naval', { seed: 2, playerClass: null, theater: th }); run(w, 5); assert.equal(w.theater.id, th); }
});

test('torpedoes run on the surface at sea and the Kestrel can fire them', () => {
  const w = createMatch('naval', { seed: 5, playerClass: 'destroyer', theater: 'bluewater' }); w.autoClear = false;
  const p = w.player, foe = w.ships.find(s => s.team !== p.team);
  p.x = 0; p.z = 0; p.h = 0; foe.x = 0; foe.z = 1200; foe.brain = null; p.invulnerable = true;
  p.want[2] = true; let seen = 0;
  for (let i = 0; i < 60 * 4; i++) { w.step(DT); for (const t of w.torps) if (t.alive) { seen++; assert.ok(Math.abs(t.y - (SEA_Y + 1.5)) < 1e-6, 'surface runner'); } }
  assert.ok(seen > 0 && p.stat.torps > 0, 'a salvo was launched');
});

test('save: a Naval flagship and sea are remembered, bought and sanitized', () => {
  const st = mem(), sv = new Save(st);
  assert.equal(sv.d.navy, 'destroyer'); assert.equal(sv.d.seaTheater, 'bluewater'); assert.ok(sv.d.owned.destroyer);
  assert.ok(!sv.setSeaTheater('sunset') && sv.setSeaTheater('fogbank') && sv.d.seaTheater === 'fogbank');
  assert.ok(!sv.select('battleship'), 'locked');
  sv.d.sov = 99999; sv.d.xp = 99999; assert.ok(sv.canBuyShip('lcruiser') && sv.buyShip('lcruiser') && sv.select('lcruiser'));
  assert.equal(sv.d.navy, 'lcruiser'); assert.equal(sv.d.ship, 'skiff', 'the sky flagship is separate');
  const sv2 = new Save(st); assert.equal(sv2.d.navy, 'lcruiser'); assert.equal(sv2.d.seaTheater, 'fogbank');
  st.setItem('aether-dreadnoughts:v1', JSON.stringify({ ...sv2.d, navy: 'dread', seaTheater: 'nope' }));
  const sv3 = new Save(st); assert.equal(sv3.d.navy, 'destroyer'); assert.equal(sv3.d.seaTheater, 'bluewater');
});

test('replay: a naval match replays to the same end state', () => {
  const opts = { seed: 11, playerClass: 'hcruiser', theater: 'moonstrait', skill: 0.8, up: { boiler: 0, turrets: 1, tesla: 0 }, figurehead: 'none' };
  const live = createMatch('naval', JSON.parse(JSON.stringify(opts))); live.autoClear = true;
  const rec = new Recorder(JSON.parse(JSON.stringify(opts)), 'naval', 'none').attach(live), p = live.player;
  for (let i = 0; i < 60 * 30; i++) {
    if (i === 10) setThrottle(p, 3); if (i === 600) p.rudderCmd = 1; if (i === 900) p.rudderCmd = -0.5; if (i === 1200) p.ord = 'ap';
    const t = live.ships.find(s => s.team === 1 && s.alive);
    if (t && i % 45 === 0) { p.aim.x = t.x; p.aim.y = t.y; p.aim.z = t.z; p.aim.id = t.id; }
    p.want[0] = i % 400 < 120; live.step(DT);
  }
  const data = rec.finish(live);
  assert.equal(data.mode, 'naval');
  const re = createMatch(data.mode, JSON.parse(JSON.stringify(data.opts))); new Replayer(data).attach(re);
  for (let i = 0; i < data.steps; i++) re.step(DT);
  const sig = w => w.ships.map(s => [s.x, s.y, s.z, s.h, s.hp].map(v => v.toFixed(6)).join('|')).join(';') + '#' + w.score.map(v => v.toFixed(4)).join();
  assert.equal(sig(re), sig(live));
});
