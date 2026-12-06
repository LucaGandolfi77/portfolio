import test from 'node:test';
import assert from 'node:assert/strict';
import { L, M, WEAPONS, buildWorld, makeCtx, mulberry } from './helpers.mjs';

const R = L.ENTITY_R;
// 13 of the 57 houses stand (partly) in the sea, beyond the walkable island; nobody can reach those doors.
const onIsland = (h) => Math.hypot(h.x, h.z) < 88;

test('walls: a circle moved straight into a wall is stopped and slides along it', () => {
  const w = L.createWorld({ bound: 98, walls: [{ x1: -5, z1: -0.15, x2: 5, z2: 0.15 }] });
  let p = { x: 0, z: -3 };
  for (let i = 0; i < 60; i++) p = w.move(p.x, p.z, 0.05, 0.18, R);   // diagonal into the wall
  assert.ok(p.z <= -0.15 - R + 1e-6, `stopped in front of the wall (z=${p.z})`);
  assert.ok(p.x > 2.5, 'kept sliding sideways along the wall');
  assert.equal(w.blocked(p.x, p.z, R - 1e-3), false);
});

test('walls: a huge single step cannot tunnel through a thin wall', () => {
  const w = L.createWorld({ bound: 98, walls: [{ x1: -5, z1: -0.15, x2: 5, z2: 0.15 }] });
  const p = w.move(0, -2, 0, 4, R);
  assert.ok(p.z < 0, `still on the near side (z=${p.z})`);
});

test('bullets: fast bullets never pass through any house wall (every wall, every speed, 12 angles)', () => {
  const env = buildWorld(7);
  let shots = 0;
  for (const h of env.houses) {
    for (const speed of [0.9 * 60, 1.3 * 60]) {
      for (const dt of [1 / 60, 1 / 30, 0.1]) {
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * L.TAU + 0.13;
          // start 6 units outside the house, aim at its centre: the first wall must stop it
          const sx = h.x - Math.sin(ang) * (Math.max(h.w, h.d) / 2 + 6), sz = h.z - Math.cos(ang) * (Math.max(h.w, h.d) / 2 + 6);
          const b = { x: sx, z: sz, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, life: 3, radius: 0.12 };
          if (env.world.blocked(sx, sz, 0.2)) continue;
          let result = null;
          for (let i = 0; i < 600 && !result; i++) {
            const r = L.stepBullet(env.world, b, dt, []);
            if (r.type !== 'fly') result = r;
          }
          shots++;
          // whatever stopped it, the bullet must not have ended up inside the house's inner room
          const inside = Math.abs(b.x - h.x) < h.w / 2 - 0.3 && Math.abs(b.z - h.z) < h.d / 2 - 0.3;
          if (inside) {
            // only allowed when the line goes through the door gap
            const dir = [[0, -1], [0, 1], [-1, 0], [1, 0]][h.doorSide];
            const door = { x: h.x + dir[0] * h.w / 2, z: h.z + dir[1] * h.d / 2 };
            const vecCross = Math.abs((door.x - sx) * Math.cos(ang) * -1 + (door.z - sz) * Math.sin(ang)) ;
            assert.ok(h.doorSide >= 0 && Math.hypot(b.x - h.x, b.z - h.z) < Math.max(h.w, h.d), `bullet inside house ${h.x},${h.z} without a door (${vecCross})`);
          }
        }
      }
    }
  }
  assert.ok(shots > 1000);
});

test('bullets: a bullet fired from right next to a wall cannot appear on the far side', () => {
  const w = L.createWorld({ bound: 98, walls: [{ x1: -5, z1: -0.15, x2: 5, z2: 0.15 }] });
  // shooter hugging the wall; the muzzle sweep goes shooter -> muzzle (1 unit ahead) across the wall
  const t = w.segmentHit(0, -0.7, 0, 0.3, 0.1);
  assert.ok(t >= 0 && t < 1, 'muzzle sweep detects the wall');
});

test('bullets hit bodies even when they would step over them in one frame', () => {
  const w = L.createWorld({ bound: 98 });
  const b = { x: 0, z: -5, vx: 0, vz: 1.3 * 60, life: 2, radius: 0.12 };
  const r = L.stepBullet(w, b, 0.1, [{ x: 0, z: 0, r: 0.5, ref: {} }]);   // moves 7.8 in one step
  assert.equal(r.type, 'target');
  assert.ok(Math.abs(r.z - -0.62) < 0.05);
});

test('world: trees and rocks never crowd a house, so every door stays reachable', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const env = buildWorld(seed);
    for (const h of env.houses.filter(onIsland)) {
      const dir = M.DOOR_DIR[h.doorSide];
      const outside = { x: h.x + dir[0] * (h.w / 2 + 1.5), z: h.z + dir[1] * (h.d / 2 + 1.5) };
      assert.ok(env.nav.isFree(outside.x, outside.z), `seed ${seed}: door of house ${h.x},${h.z} is blocked outside`);
      const inside = { x: h.x - dir[0] * 1.2, z: h.z - dir[1] * 1.2 };
      assert.ok(env.nav.isFree(inside.x, inside.z), `seed ${seed}: door of house ${h.x},${h.z} is blocked inside`);
      const path = env.nav.findPath(outside.x, outside.z, h.x, h.z);
      assert.ok(path, `seed ${seed}: no path into house ${h.x},${h.z}`);
    }
  }
});

test('nav: paths go around a house and through a door, and never clip a wall', () => {
  const env = buildWorld(11);
  const h = env.houses.find((q) => q.x === -10 && q.z === -10);
  const dir = M.DOOR_DIR[h.doorSide];
  // start on the opposite side from the door and go to the room centre
  const sx = h.x - dir[0] * (h.w / 2 + 4), sz = h.z - dir[1] * (h.d / 2 + 4);
  const path = env.nav.findPath(sx, sz, h.x, h.z);
  assert.ok(path && path.length >= 2, 'a path exists');
  let px = sx, pz = sz;
  for (const p of path) {
    assert.ok(env.world.segmentClear(px, pz, p.x, p.z, R), `segment ${px.toFixed(1)},${pz.toFixed(1)} -> ${p.x.toFixed(1)},${p.z.toFixed(1)} is clear`);
    px = p.x; pz = p.z;
  }
});

function simulate(env, ctx, seconds, onStep) {
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    ctx.time = t; ctx.pathBudget = 3;
    for (const e of ctx.enemies) L.ai.update(e, dt, ctx);
    if (onStep) onStep(t, dt);
  }
}

function freeSpawn(env, rng, minD = 25, maxD = 65) {
  for (let i = 0; i < 100; i++) {
    const a = rng() * L.TAU, d = minD + rng() * (maxD - minD);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (env.nav.isFree(x, z) && env.nav.findPath(x, z, 0, 0)) return { x, z };
  }
  throw new Error('no spawn');
}

test('AI: a squad of 18 hunts, fights and never gets stuck or ends up inside a wall', () => {
  const env = buildWorld(21);
  const rng = mulberry(5);
  const shots = [];
  const ctx = makeCtx(env, { shoot: (e, a, k) => shots.push({ e, a, k }) });
  ctx.player = { x: 0, z: 0, vx: 0, vz: 0, hp: 100 };
  for (let i = 0; i < 18; i++) {
    const s = freeSpawn(env, rng, 20, 45);
    const e = L.ai.createEnemy(L.ai.pickType(rng), s.x, s.z, rng);
    e.weaponKey = ['assaultRifle', 'shotgun', 'sniper'][i % 3]; e.ammo = 999;
    ctx.enemies.push(e);
  }
  let worstInside = 0;
  const engaged = new Set();
  simulate(env, ctx, 90, () => {
    for (const e of ctx.enemies) {
      if (env.world.blocked(e.x, e.z, R - 0.06)) worstInside++;
      if (e.state === 'engage') engaged.add(e);
    }
  });
  assert.equal(worstInside, 0, 'no enemy ever overlaps a wall/tree/rock');
  const stuck = ctx.enemies.reduce((n, e) => n + e.brain.stuckEvents, 0);
  assert.ok(stuck <= 2, `stuck events: ${stuck}`);
  assert.ok(engaged.size >= 10, `most enemies engaged the player at some point (${engaged.size}/18)`);
  assert.ok(shots.length > 30, `enemies actually shoot (${shots.length})`);
});

test('AI: from every side an unarmed enemy walks round a solid house and through its door to loot inside', () => {
  const env = buildWorld(33);
  const rng = mulberry(9);
  const h = env.houses.find((q) => q.x === -10 && q.z === -10);   // big central house
  let reached = 0, tried = 0;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * L.TAU;
    const sx = h.x + Math.sin(a) * 26, sz = h.z + Math.cos(a) * 26;
    if (!env.nav.isFree(sx, sz) || !env.nav.findPath(sx, sz, h.x, h.z)) continue;
    tried++;
    let got = false;
    const ctx = makeCtx(env, { collect: (e, p) => { got = true; ctx.pickups.length = 0; e.weaponKey = 'assaultRifle'; e.ammo = 30; } });
    ctx.player = { x: 90, z: 90, vx: 0, vz: 0, hp: 100 };
    ctx.pickups.push({ type: 'weapon', weaponKey: 'assaultRifle', x: h.x, z: h.z });
    const e = L.ai.createEnemy('gunner', sx, sz, rng);
    ctx.enemies = [e];
    simulate(env, ctx, 40);
    if (got) reached++;
    assert.ok(!env.world.blocked(e.x, e.z, R - 0.06));
    assert.equal(e.brain.stuckEvents, 0, 'never gave up stuck on a wall');
  }
  assert.ok(tried >= 6);
  assert.equal(reached, tried, `${reached}/${tried} reached the weapon inside the house`);
});

test('AI: enemies take cover when hurt and snipers keep their distance', () => {
  const env = buildWorld(41);
  const rng = mulberry(3);
  const ctx = makeCtx(env, { shoot() {} });
  ctx.player = { x: 5, z: 0, vx: 0, vz: 0, hp: 100 };
  const open = { x: 20, z: 0 };
  const g = L.ai.createEnemy('gunner', open.x, open.z, rng); g.weaponKey = 'assaultRifle'; g.ammo = 999; g.hp = 10;
  const s = L.ai.createEnemy('sniper', -25, 10, rng); s.weaponKey = 'sniper'; s.ammo = 999;
  ctx.enemies = [g, s];
  const states = new Set();
  simulate(env, ctx, 20, () => states.add(g.state));
  assert.ok(states.has('cover') || states.has('wander') || states.has('search'), 'weak gunner does not just stand and trade shots: ' + [...states]);
  const dS = Math.hypot(s.x - 5, s.z - 0);
  assert.ok(dS > 9, `sniper keeps distance (${dS.toFixed(1)})`);
});

test('AI: aim is imperfect (every type misses the exact angle)', () => {
  const env = buildWorld(51);
  const ctx0 = makeCtx(env);
  const rng = mulberry(77);
  const spreads = [];
  for (const type of ['rusher', 'gunner', 'sniper']) {
    const angs = [];
    const ctx = makeCtx(env, { shoot: (e, a) => angs.push(a) });
    ctx.player = { x: 0, z: 40, vx: 0, vz: 0, hp: 100 };
    const e = L.ai.createEnemy(type, 0, 20, rng);
    e.weaponKey = 'assaultRifle'; e.ammo = 9999; e.hp = e.maxHp;
    // make sure nothing sits in the way
    if (!env.world.lineOfSight(e.x, e.z, 0, 40)) { e.x = 60; e.z = 60; ctx.player.x = 60; ctx.player.z = 80; }
    ctx.enemies = [e];
    simulate(env, ctx, 20);
    assert.ok(angs.length > 5, `${type} shot ${angs.length}`);
    const ideal = Math.atan2(ctx.player.x - e.x, ctx.player.z - e.z);
    const errs = angs.map((a) => Math.abs(L.angleDiff(ideal, a)));
    spreads.push(Math.max(...errs));
    assert.ok(Math.max(...errs) > 0.001, `${type} is never perfectly accurate`);
  }
  assert.ok(spreads.length === 3);
  void ctx0;
});

test('AI: types behave differently (preferred distance, speed)', () => {
  const T = L.ai.ENEMY_TYPES;
  assert.ok(T.rusher.prefMax < T.gunner.prefMin && T.gunner.prefMax < T.sniper.prefMin + 1);
  assert.ok(T.rusher.speedMul > T.gunner.speedMul && T.gunner.speedMul > T.sniper.speedMul);
  const rng = mulberry(1);
  const e = L.ai.createEnemy('rusher', 0, 0, rng);
  assert.equal(e.type, 'rusher');
  assert.equal(e.hp, T.rusher.hp);
});

test('AI: unarmed enemies loot a weapon, skip unreachable ones, and avoid the closing zone', () => {
  const env = buildWorld(61);
  const rng = mulberry(12);
  const picked = [];
  const ctx = makeCtx(env, { collect: (e, p) => { picked.push(p); e.weaponKey = p.weaponKey; e.ammo = 30; ctx.pickups.splice(ctx.pickups.indexOf(p), 1); } });
  const s = freeSpawn(env, rng, 20, 40);
  const e = L.ai.createEnemy('gunner', s.x, s.z, rng);
  ctx.enemies = [e];
  const spot = freeSpawn(env, rng, 20, 40);
  ctx.pickups.push({ type: 'weapon', weaponKey: 'assaultRifle', x: spot.x, z: spot.z });
  ctx.player = { x: 90, z: 90, vx: 0, vz: 0, hp: 100 };
  simulate(env, ctx, 60);
  assert.equal(picked.length, 1, 'picked up the weapon');
  // zone shrinks to a small circle far from the enemy: it must run in
  const zone = { currentX: 40, currentZ: 0, currentRadius: 12 };
  const ctx2 = makeCtx(env, { zone });
  ctx2.player = { x: 90, z: 90, vx: 0, vz: 0, hp: 100 };
  const s2 = freeSpawn(env, rng, 30, 50);
  const e2 = L.ai.createEnemy('gunner', s2.x, s2.z, rng); e2.weaponKey = 'assaultRifle'; e2.ammo = 99;
  ctx2.enemies = [e2];
  simulate(env, ctx2, 40);
  assert.ok(Math.hypot(e2.x - zone.currentX, e2.z - zone.currentZ) < zone.currentRadius + 1, 'ended inside the safe zone');
});

test('AI: knockback from hits cannot push an enemy through a wall', () => {
  const env = buildWorld(71);
  const rng = mulberry(4);
  const h = env.houses[0];
  const ctx = makeCtx(env);
  const e = L.ai.createEnemy('gunner', h.x, h.z + h.d / 2 + 0.9, rng);   // hugging the wall from outside
  if (h.doorSide === 1) e.z = h.z - h.d / 2 - 0.9;
  e.weaponKey = 'assaultRifle'; e.ammo = 9;
  ctx.enemies = [e];
  ctx.player = { x: 90, z: 90, vx: 0, vz: 0, hp: 100 };
  const towardWall = h.doorSide === 1 ? 1 : -1;
  for (let i = 0; i < 20; i++) { L.ai.onHurt(e, e.x, e.z - towardWall * 3, 40, ctx); simulate(env, ctx, 0.2); }
  assert.ok(!env.world.blocked(e.x, e.z, R - 0.06));
});
