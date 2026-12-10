import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { createMatch } from '../src/sim/modes.js';
import { CLASSES, PLAYABLE, TIER_ALT, THROTTLE, DT, GRAVITY } from '../src/sim/data.js';
import { setThrottle, setTier, addPressure, maxSpeed, ventNow } from '../src/sim/ship.js';
import { solveAim } from '../src/sim/ballistics.js';
import { fireGuns, fireSpecial, useDC, stepProjectiles } from '../src/sim/combat.js';

const mk = (w, cls, team, x, z, h = 0, extra = {}) => w.addShip({ cls, team, x, z, h, ...extra });
const run = (w, secs) => { for (let i = 0; i < secs / DT; i++) w.step(DT); };
const hits = w => w.events.filter(e => e.t === 'hit');

test('telegraph has six steps and speeds follow class', () => {
  assert.equal(THROTTLE.length, 6);
  assert.deepEqual(THROTTLE.map(t => t.name), ['FULL ASTERN', 'STOP', '1/4', '1/2', '3/4', 'FULL AHEAD']);
  const top = {};
  for (const cls of ['skiff', 'cruiser', 'dread']) {
    const w = new World(1); const s = mk(w, cls, 0, 0, 0); s.throttleIdx = 5; run(w, 70);
    top[cls] = s.speed;
    assert.ok(Math.abs(s.speed - s.st.maxSpeed) < s.st.maxSpeed * 0.03, cls);
  }
  assert.ok(top.skiff > top.cruiser && top.cruiser > top.dread);
  const w = new World(1); const s = mk(w, 'cruiser', 0, 0, 0); s.throttleIdx = 0; run(w, 60);
  assert.ok(s.speed < 0 && Math.abs(s.speed) < s.st.maxSpeed * 0.4);
});

test('heavier ships accelerate slowly (inertia)', () => {
  const at5 = {};
  for (const cls of ['skiff', 'dread']) { const w = new World(1); const s = mk(w, cls, 0, 0, 0); s.throttleIdx = 5; run(w, 5); at5[cls] = s.speed / s.st.maxSpeed; }
  assert.ok(at5.skiff > at5.dread * 2);
});

test('rudder shifts gradually and ships bank into the turn', () => {
  const w = new World(1); const s = mk(w, 'dread', 0, 0, 0); s.throttleIdx = 5; s.speed = s.st.maxSpeed; s.rudderCmd = 1;
  run(w, 1); assert.ok(s.rudder > 0 && s.rudder < 0.4);
  run(w, 6); assert.ok(s.rudder > 0.99);
  run(w, 10); assert.ok(s.roll > 0.01, 'banks to the right in a right turn');
  assert.ok(s.h < 0, 'right turn reduces heading');
  const w2 = new World(1); const k = mk(w2, 'skiff', 0, 0, 0); k.rudderCmd = 1; run(w2, 1); assert.ok(k.rudder > 0.55);
});

test('turning circles: dread > cruiser > skiff', () => {
  const r = {};
  for (const cls of ['skiff', 'cruiser', 'dread']) {
    const w = new World(1); const s = mk(w, cls, 0, 0, 0); s.throttleIdx = 5; s.speed = s.st.maxSpeed; s.rudder = s.rudderCmd = 1; s.yawRate = 0;
    run(w, 25); r[cls] = Math.abs(s.speed / s.yawRate);
  }
  assert.ok(r.dread > r.cruiser && r.cruiser > r.skiff, JSON.stringify(r));
});

test('pressing against a climb levels the ship off, the next press resumes toward the next tier', () => {
  const w = new World(1); const s = mk(w, 'cruiser', 0, 0, 0);
  setTier(s, 1); run(w, 4);
  assert.ok(s.y > TIER_ALT[1] + 20 && s.y < TIER_ALT[2] - 100 && s.vy > 5, 'mid-climb');
  setTier(s, -1);
  assert.ok(s.altHold != null && s.tierCmd === 1, 'levelled off instead of diving to the lower tier');
  const y0 = s.y; run(w, 15);
  assert.ok(Math.abs(s.vy) < 1 && Math.abs(s.y - y0) < 90, `flies parallel to the clouds (dy=${(s.y - y0).toFixed(1)}, vy=${s.vy.toFixed(2)})`);
  setTier(s, 1); assert.equal(s.altHold, null); assert.equal(s.tierCmd, 2); run(w, 40); assert.ok(Math.abs(s.y - TIER_ALT[2]) < 6);
  // and the other way round: diving, then up levels off
  setTier(s, -1); run(w, 4); const y1 = s.y; assert.ok(s.vy < -5);
  setTier(s, 1); assert.ok(s.altHold != null); run(w, 15); assert.ok(Math.abs(s.vy) < 1 && s.y < y1 && s.y > TIER_ALT[1]);
  setTier(s, -1); assert.equal(s.tierCmd, 1);
});

test('altitude tiers and boiler leak', () => {
  const w = new World(1); const s = mk(w, 'cruiser', 0, 0, 0);
  setTier(s, 1); run(w, 40); assert.ok(Math.abs(s.y - TIER_ALT[2]) < 6); assert.equal(s.tier, 2);
  setTier(s, -2); run(w, 40); assert.equal(s.tier, 0);
  s.leak = 1; setTier(s, 2); run(w, 10); assert.ok(s.y <= TIER_ALT[0] + 1, 'a leaking boiler cannot climb');
  const sp = maxSpeed(s); s.leak = 0; assert.ok(maxSpeed(s) > sp);
});

test('aim solver puts shells on target', () => {
  const w = new World(1); const s = mk(w, 'dread', 0, 0, 0, 0);
  const sh = w.shells[0];
  const tx = 600, ty = 300, tz = 2200;
  solveAim(0, 40, 0, tx, ty, tz, 560);
  const a = { vx: 0, vy: 0, vz: 0 }; solveAim(0, 40, 0, tx, ty, tz, 560); a.vx = 0;
  let x = 0, y = 40, z = 0, { vx, vy, vz, t } = solveAim(0, 40, 0, tx, ty, tz, 560);
  const T = solveAim(0, 40, 0, tx, ty, tz, 560).t;
  const v = solveAim(0, 40, 0, tx, ty, tz, 560); vx = v.vx; vy = v.vy; vz = v.vz;
  for (let i = 0; i < Math.round(T / DT); i++) { vy -= GRAVITY * DT; x += vx * DT; y += vy * DT; z += vz * DT; }
  assert.ok(Math.hypot(x - tx, y - ty, z - tz) < 25, `miss ${Math.hypot(x - tx, y - ty, z - tz)}`);
  void sh;
});

function shoot(w, target, from, ord, to) {
  const sh = w.shells.find(s => !s.alive);
  const [fx, fy, fz] = from, [tx, ty, tz] = to;
  const d = Math.hypot(tx - fx, ty - fy, tz - fz);
  const ty2 = ty + 0.5 * GRAVITY * (d / 500) ** 2;   // compensate drop
  Object.assign(sh, { alive: true, x: fx, y: fy, z: fz, px: fx, py: fy, pz: fz, vx: (tx - fx) / d * 500, vy: (ty2 - fy) / d * 500, vz: (tz - fz) / d * 500, owner: 0, team: 0, ord, age: 0, dmg: ord === 'ap' ? 600 : 300, pen: ord === 'ap' ? 100 : 0, fireCh: ord === 'he' ? 1 : 0 });
  w.events.length = 0;
  for (let i = 0; i < 90 && sh.alive; i++) stepProjectiles(w, DT);
  return hits(w)[0];
}

test('AP shells penetrate flat broadsides, ricochet off sharp angles and can hit the Aether Core', () => {
  const w = new World(5); w.autoClear = false;
  const t = mk(w, 'cruiser', 1, 0, 0, 0); t.y = 400;
  // flat belt hit at the middle: citadel
  const flat = shoot(w, t, [-400, 400, 0], 'ap', [0, 400, 0]);
  assert.equal(flat.kind, 'citadel'); assert.equal(flat.amt, 1800);
  // off-centre flat hit: normal penetration
  t.hp = t.maxHp;
  const off = shoot(w, t, [-400, 400, 45], 'ap', [0, 400, 45]);
  assert.ok(off.kind === 'ap' || off.kind === 'overpen', off.kind);
  // grazing hit: ricochet
  let ric = 0;
  for (let i = 0; i < 6; i++) { const e = shoot(w, t, [-60, 400, -200], 'ap', [-13, 400, -50 + i * 2]); if (e && e.kind === 'ric') ric++; }
  assert.ok(ric >= 5, `ricochets ${ric}`);
});

test('HE thermite ignites and fire burns hull until damage control puts it out', () => {
  const w = new World(5); w.autoClear = false;
  const t = mk(w, 'dread', 1, 0, 0, 0); t.y = 400;
  for (let i = 0; i < 4; i++) shoot(w, t, [-500, 400, 5 * i], 'he', [0, 400, 5 * i]);
  assert.ok(t.fireT[0] > 0 || t.fireT[1] > 0);
  const hp = t.hp; run(w, 3); assert.ok(t.hp < hp - 100, 'fire damage over time');
  assert.ok(useDC(w, t)); assert.equal(t.fireT[0] + t.fireT[1], 0);
  assert.ok(!useDC(w, t), 'damage control is on cooldown');
});

test('boiler: redline boost, valve blowout, manual vent', () => {
  const w = new World(1); const s = mk(w, 'cruiser', 0, 0, 0); s.st.pressureMul = 1;
  s.pressure = 70; run(w, 0.1); assert.ok(!s.redline);
  const base = maxSpeed(s);
  s.pressure = 85; s.lastFire = w.time; run(w, 0.1); assert.ok(s.redline); assert.ok(Math.abs(maxSpeed(s) / base - 1.2) < 1e-6);
  s.lastFire = w.time; s.pressure = 99; addPressure(w, s, 5);
  assert.ok(s.stall > 4 && s.revealedUntil > w.time + 5, 'blowout stalls the engine and reveals');
  s.throttleIdx = 5; run(w, 1); assert.ok(s.speed < 1);
  run(w, 5); s.pressure = 60; assert.ok(ventNow(w, s)); run(w, 1.6); assert.ok(s.pressure < 10);
});

test('sky-torpedoes only hit inside their altitude band and cause a boiler leak', () => {
  const w = new World(2); const a = mk(w, 'skiff', 0, 0, -1500, 0); const t = mk(w, 'cruiser', 1, 0, 0, 0, { tier: 1 });
  t.speed = 0; t.throttleIdx = 1; t.y = 460;
  a.y = 170; a.tierCmd = 0; a.reload[2] = 0; fireSpecial(w, a); run(w, 16);
  assert.equal(t.leak, 0, 'low torpedo flies under the mid-cruising target');
  a.y = 460; a.tierCmd = 1; a.reload[2] = 0; fireSpecial(w, a); run(w, 16);
  assert.ok(t.leak > 0 && t.hp < t.maxHp);
});

test('Tesla Arc chains between nearby enemies and jams rudders', () => {
  const w = new World(2); const c = mk(w, 'cruiser', 0, 0, 0, 0);
  const e = [mk(w, 'skiff', 1, 0, 400), mk(w, 'skiff', 1, 150, 520), mk(w, 'skiff', 1, -200, 560), mk(w, 'skiff', 1, 2000, 2000)];
  w.updateVisibility(); w.autoClear = false;
  assert.ok(fireSpecial(w, c));
  const arc = w.events.find(x => x.t === 'arc'); assert.ok(arc.count >= 3);
  assert.ok(e[0].rudderJam > 0 && e[1].rudderJam > 0); assert.equal(e[3].rudderJam, 0);
  assert.ok(e[0].hp < e[0].maxHp);
});

test('guns respect turret arcs and fire a full salvo', () => {
  const w = new World(3); const s = mk(w, 'dread', 0, 0, 0, 0); s.aim = { x: 1500, y: 460, z: 0, id: 0 };
  assert.equal(fireGuns(w, s, 'ap'), 6);                       // 2 turrets x 3 barrels, both can bear
  assert.ok(s.reload[0] > 8);
  s.reload[0] = 0; s.turretOff[1] = 10; assert.equal(fireGuns(w, s, 'he'), 3);
  s.reload[0] = 0; s.turretOff[1] = 0; s.aim.x = 0; s.aim.z = 1500; assert.equal(fireGuns(w, s, 'he'), 3, 'the aft turret cannot bear dead ahead');
});

test('same seed, same match (deterministic AI)', () => {
  const sig = seed => { const w = createMatch('domination', { seed, playerClass: null }); for (let i = 0; i < 60 * 90; i++) w.step(); return JSON.stringify([w.score.map(x => +x.toFixed(2)), w.ships.map(s => [s.x.toFixed(1), s.hp.toFixed(0)])]); };
  assert.equal(sig(4), sig(4)); assert.notEqual(sig(4), sig(5));
});

test('AI fleets capture beacons and finish a match; AI avoids the islands', () => {
  let crashes = 0, finished = 0, captured = 0;
  for (const seed of [1, 2, 3]) {
    const w = createMatch('domination', { seed, playerClass: null });
    let n = 0; while (!w.result && n++ < 60 * 1000) { w.step(); for (const e of w.events) { if (e.t === 'crash') crashes++; if (e.t === 'captured') captured++; } }
    if (w.result) finished++;
  }
  assert.equal(finished, 3); assert.ok(captured >= 3, `captured ${captured}`); assert.ok(crashes <= 12, `crashes ${crashes}`);
});

test('convoy modes resolve', () => {
  for (const mode of ['escort', 'intercept']) {
    const w = createMatch(mode, { seed: 3, playerClass: null }); let n = 0;
    while (!w.result && n++ < 60 * 900) w.step();
    assert.ok(w.result, mode);
  }
  const w = createMatch('escort', { seed: 1, playerClass: 'dread' }); assert.ok(w.player && w.cargo);
});

test('class stats match the design brief', () => {
  assert.equal(CLASSES.skiff.knots, 45); assert.equal(CLASSES.cruiser.knots, 34); assert.equal(CLASSES.dread.knots, 24);
  assert.equal(CLASSES.dread.barrels, 3);
  assert.ok(CLASSES.dread.hp > CLASSES.cruiser.hp * 2 && CLASSES.dread.armor.belt > CLASSES.cruiser.armor.belt);
});

test('the six playable classes form a ladder and each one works', () => {
  const ids = PLAYABLE;
  assert.deepEqual(ids, ['skiff', 'frigate', 'cruiser', 'battlecruiser', 'dread', 'monitor']);
  for (let i = 1; i < ids.length; i++) {
    const a = CLASSES[ids[i - 1]], b = CLASSES[ids[i]];
    assert.ok(b.hp > a.hp && b.W * b.L > a.W * a.L && b.armor.belt > a.armor.belt, `${ids[i]} is heavier than ${ids[i - 1]}`);
    assert.ok(b.cost.sov > a.cost.sov && b.cost.xp > a.cost.xp, `${ids[i]} costs more than ${ids[i - 1]}`);
  }
  assert.ok(CLASSES.frigate.knots < CLASSES.skiff.knots && CLASSES.frigate.knots > CLASSES.cruiser.knots);
  assert.ok(CLASSES.battlecruiser.knots < CLASSES.cruiser.knots && CLASSES.battlecruiser.knots > CLASSES.dread.knots);
  assert.ok(CLASSES.monitor.knots < CLASSES.dread.knots && CLASSES.monitor.range > CLASSES.dread.range);
  for (const id of ids) {
    const c = CLASSES[id];
    const w = new World(5); const s = mk(w, id, 0, 0, 0, 0); s.aim = { x: 0, y: 460, z: 1400, id: 0 };
    s.reload[0] = 0;
    const n = fireGuns(w, s, 'he');
    assert.ok(n >= c.barrels, `${id} fires a salvo (${n})`);
    s.throttleIdx = 5; run(w, 60 / Math.max(1, c.knots / 24) + 30);
    assert.ok(Math.abs(s.speed - s.st.maxSpeed) < s.st.maxSpeed * 0.05, `${id} reaches its top speed`);
  }
  // special weapons and point defence follow the class data
  const w = new World(6); const bc = mk(w, 'battlecruiser', 0, 0, 0), t = mk(w, 'cruiser', 1, 0, 400);
  const t2 = mk(w, 'cruiser', 1, 120, 520), t3 = mk(w, 'cruiser', 1, -140, 560); mk(w, 'cruiser', 1, 20, 640); w.updateVisibility(); w.autoClear = false;
  assert.ok(fireSpecial(w, bc)); const arc = w.events.find(e => e.t === 'arc'); assert.ok(arc && arc.count >= 4, 'Storm Coil Array chains up to 4 ships'); assert.ok(t.rudderJam > 0 && t3.rudderJam > 0 && t2.rudderJam > 0);
  const w2 = new World(6); const mon = mk(w2, 'monitor', 0, 0, 0); const tp = w2.torps[0];
  Object.assign(tp, { alive: true, x: 0, y: mon.y, z: 200, h: Math.PI, speed: 0, life: 9, arm: 0, owner: 99, team: 1, dmg: 10 });
  run(w2, 4); assert.ok(!tp.alive, 'the monitor Gatlings shoot down the torpedo');
});

test('AI fleets use every class and none gets stuck scraping an island', () => {
  const seen = new Set(); let worst = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const w = createMatch('domination', { seed, playerClass: null });
    w.ships.forEach(s => seen.add(s.cls));
    const per = {}; let n = 0;
    while (!w.result && n++ < 60 * 1000) { w.step(); for (const e of w.events) if (e.t === 'crash') per[e.id] = (per[e.id] || 0) + 1; }
    worst = Math.max(worst, ...Object.values(per), 0);
  }
  assert.ok(['skiff', 'frigate', 'cruiser', 'battlecruiser', 'dread', 'monitor'].every(c => seen.has(c)), [...seen].join());
  assert.ok(worst <= 10, `a single ship crashed ${worst} times`);
});
