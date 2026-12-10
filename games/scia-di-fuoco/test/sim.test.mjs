// Physics, weapons and bot AI of SCIA DI FUOCO, run straight from the TypeScript sources
// (Node >= 22.18 strips the types by itself).
import test from 'node:test';
import assert from 'node:assert/strict';

const canStripTypes = Boolean(process.features?.typescript);
const opts = { skip: canStripTypes ? false : 'needs a Node version that runs TypeScript (>= 22.18)' };
const load = async (name) => (canStripTypes ? import(`../src/sim/${name}.ts`) : {});

const data = await load('data');
const ships = await load('ship');
const collision = await load('collision');
const ballistics = await load('ballistics');
const worlds = await load('world');
const weapons = await load('weapons');
const ai = await load('ai');
const progress = await load('progress');

const run = (ship, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) ships.stepShip(ship, dt);
};
const fresh = (cls = 'destroyer') => ships.createShip(0, 0, cls, 'T', 0, -400, 0);

/** A world where every bot is frozen, so a test can stage one situation. */
function staged(seed = 3) {
  const w = worlds.createWorld({ seed });
  for (const s of w.ships) {
    s.bot = null;
    s.x = 1000 + s.id * 200;
    s.z = 0;
  }
  return w;
}
function place(s, x, z, heading = 0) {
  Object.assign(s, { x, z, heading, speed: 0, aimX: x, aimZ: z + 100 });
}
function advance(w, seconds, dt = 1 / 60, seen = []) {
  for (let t = 0; t < seconds && !w.over; t += dt) {
    worlds.clearEvents(w);
    worlds.stepWorld(w, dt);
    for (let i = 0; i < w.eventCount; i++) seen.push({ ...w.events[i] });
  }
  return seen;
}

test('engine orders set the speed, with inertia', opts, () => {
  const s = fresh();
  s.gear = 4;
  run(s, 1);
  assert.ok(s.speed > 0 && s.speed < s.cls.maxSpeed * 0.4, `still building up: ${s.speed}`);
  run(s, 20);
  assert.ok(Math.abs(s.speed - s.cls.maxSpeed) < 0.3);
  assert.ok(s.z > -400 && Math.abs(s.x) < 1e-6, 'goes straight ahead');
  s.gear = data.GEAR_STOP;
  run(s, 2);
  assert.ok(s.speed > s.cls.maxSpeed * 0.6, 'a ship does not stop dead');
  run(s, 20);
  assert.equal(s.speed, 0);
  s.gear = 0;
  run(s, 20);
  assert.ok(s.speed < 0, 'astern moves backwards');
});

test('the rudder takes time, turns starboard towards -x and heels the hull outwards', opts, () => {
  const s = fresh();
  s.gear = 4;
  run(s, 15);
  s.rudderInput = 1;
  run(s, 0.3);
  assert.ok(s.rudder > 0 && s.rudder < 0.5, 'rudder still travelling');
  run(s, 4);
  assert.equal(s.rudder, 1);
  assert.ok(s.heading < -0.4, `heading ${s.heading}`);
  assert.ok(s.x < 0);
  assert.ok(s.roll < -0.02, `roll ${s.roll}`);
  s.rudderInput = 0;
  const yaw = s.yawRate;
  run(s, 0.25);
  assert.ok(Math.abs(s.yawRate) > Math.abs(yaw) * 0.4, 'keeps turning for a moment');
});

test('a ship with no way on cannot turn', opts, () => {
  const s = fresh();
  s.rudderInput = 1;
  run(s, 5);
  assert.ok(Math.abs(s.heading) < 1e-6);
});

test('the frigate is quicker and nimbler than the destroyer', opts, () => {
  const { destroyer, frigate } = data.SHIP_CLASSES;
  assert.ok(frigate.maxSpeed > destroyer.maxSpeed && frigate.turnRate > destroyer.turnRate);
  assert.ok(destroyer.hp > frigate.hp);
});

test('islands stop a hull and the arena edge holds it', opts, () => {
  const island = data.ISLANDS[0];
  const s = ships.createShip(0, 0, 'destroyer', 'T', island.x, island.z - 200, 0);
  s.gear = 4;
  let impact = 0;
  for (let i = 0; i < 60 * 30; i++) {
    ships.stepShip(s, 1 / 60);
    impact = Math.max(impact, collision.resolveTerrain(s));
    const bow = Math.hypot(s.x + Math.sin(s.heading) * s.cls.length * 0.36 - island.x, s.z + Math.cos(s.heading) * s.cls.length * 0.36 - island.z);
    assert.ok(bow > island.r * 0.95, 'bow never enters the rock');
  }
  assert.ok(impact > 4);
  const edge = ships.createShip(0, 0, 'frigate', 'T', 0, 600, 0);
  edge.gear = 4;
  for (let i = 0; i < 60 * 20; i++) {
    ships.stepShip(edge, 1 / 60);
    collision.resolveTerrain(edge);
  }
  assert.ok(Math.hypot(edge.x, edge.z) <= data.ARENA_RADIUS + 0.5);
});

test('rock blocks the line of sight', opts, () => {
  const i = data.ISLANDS[0];
  assert.equal(collision.lineOfSight(i.x, i.z - 200, i.x, i.z + 200), false);
  assert.equal(collision.lineOfSight(-500, -300, -300, -300), true);
});

test('aiming at the lead point hits a moving ship', opts, () => {
  const w = staged();
  const [me] = w.ships;
  const foe = w.ships[3];
  place(me, -400, -300);
  place(foe, -400, -60, Math.PI / 2);
  foe.gear = 4;
  foe.speed = foe.cls.maxSpeed;
  const lead = { x: 0, z: 0 };
  ballistics.leadPoint(weapons.turretX(me), weapons.turretZ(me), foe.x, foe.z, foe.speed, 0, lead);
  me.aimX = lead.x;
  me.aimZ = lead.z;
  me.turretYaw = Math.atan2(lead.x - weapons.turretX(me), lead.z - weapons.turretZ(me));
  me.gunCd = 0;
  assert.ok(weapons.fireGun(w, me));
  const seen = advance(w, 4);
  assert.ok(seen.some((e) => e.type === 'hit' && e.other === foe.id), 'shell hit');
  assert.equal(foe.maxHp - foe.hp, me.cls.gunDamage);
  assert.equal(me.damageDealt, me.cls.gunDamage);
});

test('the gun respects its reload', opts, () => {
  const w = staged();
  const me = w.ships[0];
  me.gunCd = 0;
  assert.ok(weapons.fireGun(w, me));
  assert.equal(weapons.fireGun(w, me), false);
});

test('missiles need a lock, climb first, then turn and hit', opts, () => {
  const w = staged();
  const me = w.ships[0];
  const foe = w.ships[3];
  place(me, -400, -300);
  place(foe, -420, 0);
  foe.cls = { ...foe.cls, ciwsChance: 0 };
  me.missileCd = 0;
  assert.equal(weapons.fireMissiles(w, me), false, 'no lock yet');
  weapons.updateLock(w, me, Math.PI, 2);
  assert.equal(me.lockTarget, -1, 'target behind the view cone');
  const to = Math.atan2(foe.x - me.x, foe.z - me.z);
  weapons.updateLock(w, me, to, 0.5);
  assert.ok(me.lockTarget === foe.id && me.lock < 1);
  weapons.updateLock(w, me, to, 1);
  assert.equal(me.lock, 1);
  assert.ok(weapons.fireMissiles(w, me));
  assert.ok(me.missileCd > 0);
  const m = w.missiles[0];
  const start = { x: m.x, z: m.z };
  advance(w, 0.7);
  assert.ok(m.y > 15 && Math.hypot(m.x - start.x, m.z - start.z) < 4, 'vertical launch');
  const seen = advance(w, 8);
  assert.equal(seen.filter((e) => e.type === 'missileHit').length, me.cls.salvo);
  assert.equal(foe.maxHp - foe.hp, me.cls.salvo * me.cls.missileDamage);
});

test('no lock through an island', opts, () => {
  const w = staged();
  const me = w.ships[0];
  const foe = w.ships[3];
  const i = data.ISLANDS[0];
  place(me, i.x, i.z - 180);
  place(foe, i.x, i.z + 180);
  weapons.updateLock(w, me, 0, 3);
  assert.equal(me.lockTarget, -1);
});

test('flares pull most missiles away', opts, () => {
  let hits = 0;
  let launched = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const w = staged(seed);
    const me = w.ships[0];
    const foe = w.ships[3];
    place(me, -400, -300);
    place(foe, -400, 20);
    foe.cls = { ...foe.cls, ciwsChance: 0 };
    me.missileCd = 0;
    weapons.updateLock(w, me, 0, 3);
    assert.ok(weapons.fireMissiles(w, me));
    launched += me.cls.salvo;
    advance(w, 2.2);
    assert.ok(weapons.deployFlares(w, foe));
    assert.equal(weapons.deployFlares(w, foe), false, 'flares need reloading');
    hits += advance(w, 9).filter((e) => e.type === 'missileHit').length;
  }
  assert.ok(hits < launched * 0.4, `${hits}/${launched} got through`);
});

test('bots steer around an island that lies on their course', opts, () => {
  const i = data.ISLANDS[0];
  assert.equal(ai.courseIsClear(i.x, i.z - 160, 0), false);
  const course = ai.avoidIslands(i.x, i.z - 160, 0, 1);
  assert.ok(Math.abs(course) > 0.2);
  assert.ok(ai.courseIsClear(i.x, i.z - 160, course));
});

test('bots keep their fighting distance', opts, () => {
  const s = fresh();
  s.x = 0; s.z = 0;
  assert.ok(Math.abs(ai.engagementCourse(s, 0, 500, 1)) < 0.01, 'far: close in');
  assert.ok(Math.abs(ai.engagementCourse(s, 0, 80, 1)) > 2, 'near: open the range');
  const mid = Math.abs(ai.engagementCourse(s, 0, 200, 1));
  assert.ok(mid > 1.1 && mid < 1.8, 'in range: broadside');
});

test('whole bot battles use every weapon and reach a result', opts, () => {
  const totals = {};
  let aground = 0;
  const lengths = [];
  for (let seed = 1; seed <= 8; seed++) {
    const w = worlds.createWorld({ seed, humanPlayer: false });
    const seen = advance(w, data.MATCH_SECONDS + 5, 1 / 30);
    assert.ok(w.over, 'match ends');
    assert.ok([-1, 0, 1].includes(w.winner));
    assert.ok(worlds.teamScore(w, 0) + worlds.teamScore(w, 1) >= 1, `somebody sinks (seed ${seed})`);
    for (const e of seen) totals[e.type] = (totals[e.type] || 0) + 1;
    aground += seen.filter((e) => e.type === 'collision' && e.other < 0).length;
    lengths.push(Math.round(w.time));
  }
  for (const type of ['gun', 'hit', 'launch', 'missileHit', 'flares', 'sunk']) assert.ok(totals[type] > 0, `no ${type} events`);
  assert.ok(aground < 40, `bots run aground too often: ${aground}`);
  if (process.env.SDF_VERBOSE) console.log({ totals, aground, lengths });
});

test('the player is not steered by a bot', opts, () => {
  const w = worlds.createWorld({ seed: 2 });
  assert.equal(w.ships[0].isPlayer, true);
  assert.equal(w.ships[0].bot, null);
  assert.equal(w.ships.filter((s) => s.team === 0).length, 3);
  assert.equal(w.ships.filter((s) => s.team === 1).length, 3);
});

test('rewards, upgrades and a damaged save', opts, () => {
  const store = new Map();
  const kv = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const save = progress.loadSave(kv);
  assert.equal(save.coins, 0);
  assert.equal(progress.buyUpgrade(save, 'hull'), false);
  const coins = progress.applyResult(save, { won: true, draw: false, damage: 2000, sunk: 2 });
  assert.equal(save.coins, coins);
  assert.ok(coins >= 800);
  assert.ok(progress.buyUpgrade(save, 'hull'));
  progress.storeSave(kv, save);
  assert.equal(progress.loadSave(kv).upgrades.hull, 1);
  assert.ok(progress.upgradedClass('destroyer', save.upgrades).hp > data.SHIP_CLASSES.destroyer.hp);
  store.set(progress.SAVE_KEY, '{"coins":"lots","upgrades":{"guns":99}}');
  const repaired = progress.loadSave(kv);
  assert.equal(repaired.coins, 0);
  assert.equal(repaired.upgrades.guns, progress.MAX_LEVEL);
});
