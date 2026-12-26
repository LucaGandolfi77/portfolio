import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, createCat, step, offerJump, startJump, groundAt, camRelative, dirOf, headingOf, angleDiff, clearView } from '../js/move.js';

const run = (cat, input, secs, world, dt = 1 / 60) => { for (let i = 0; i < secs / dt; i++) step(cat, input, dt, world); return cat; };
const flat = { boxes: [] };

test('heading and direction are inverse; heading 0 faces -z', () => {
  const [x, z] = dirOf(0); assert.ok(Math.abs(x) < 1e-9 && z === -1);
  for (const h of [-2, -0.5, 0.7, 2.5]) { const [dx, dz] = dirOf(h); assert.ok(Math.abs(angleDiff(headingOf(dx, dz), h)) < 1e-9); }
});
test('stick up goes where the camera looks; stick right goes to the camera right', () => {
  for (const yaw of [0, 1, -2]) {
    const [fx, fz] = camRelative(0, -1, yaw), [cx, cz] = dirOf(yaw); assert.ok(Math.abs(fx - cx) < 1e-9 && Math.abs(fz - cz) < 1e-9);
    const [rx, rz] = camRelative(1, 0, yaw); assert.ok(Math.abs(rx * cx + rz * cz) < 1e-9); // perpendicular to forward
    assert.ok(rx * Math.cos(yaw) - rz * Math.sin(yaw) > 0.99);
  }
});
test('the cat accelerates, turns towards the stick and walks in that direction', () => {
  const cat = createCat(); run(cat, { mx: 1, mz: 0 }, 1.5, flat);
  assert.ok(cat.x > 2 && Math.abs(cat.z) < 0.5, `x=${cat.x} z=${cat.z}`);
  assert.ok(Math.abs(angleDiff(cat.heading, headingOf(1, 0))) < 0.05);
  assert.equal(cat.anim, 'trot');
});
test('a light stick walks, a full one trots; releasing it idles', () => {
  const a = createCat(); run(a, { mx: 0, mz: -0.3 }, 1, flat); assert.equal(a.anim, 'walk'); assert.ok(a.speed < 2);
  const b = createCat(); run(b, { mx: 0, mz: -1 }, 1, flat); assert.equal(b.anim, 'trot');
  run(b, { mx: 0, mz: 0 }, 1, flat); assert.equal(b.anim, 'idle'); assert.ok(b.speed < 0.05);
});
test('bounds keep the cat inside', () => {
  const cat = createCat(); run(cat, { mx: 0, mz: -1 }, 5, { boxes: [], bounds: { minx: -3, maxx: 3, minz: -2, maxz: 2 } });
  assert.ok(cat.z >= -2 - 1e-9);
});
const wall = { minx: -1, maxx: 1, minz: -3, maxz: -2, top: 3 };
test('a tall wall blocks the cat but it can slide along it', () => {
  const cat = createCat(0, 0), world = { boxes: [wall] }; run(cat, { mx: 0.3, mz: -1 }, 0.9, world);
  assert.ok(cat.z > -2 + CFG.radius - 0.05, `z=${cat.z}`); assert.ok(cat.blocked); assert.ok(cat.x > 0.3, 'slides along the wall');
  run(cat, { mx: 0.3, mz: -1 }, 4, world); assert.ok(cat.x > 1, 'eventually gets past its end');
});
test('a low kerb is stepped onto without a jump', () => {
  const cat = createCat(0, 0); run(cat, { mx: 0, mz: -1 }, 2, { boxes: [{ minx: -1, maxx: 1, minz: -2, maxz: -1, top: 0.15 }] });
  assert.ok(cat.z < -1.2); assert.ok(Math.abs(cat.y) < 0.2 || cat.y === 0.15);
});
test('a ledge ahead offers an up-jump; one that is too high offers nothing', () => {
  const ledge = { minx: -1, maxx: 1, minz: -2.6, maxz: -0.9, top: 1.0 }, cat = createCat(0, 0);
  const o = offerJump(cat, [ledge]); assert.equal(o?.kind, 'up'); assert.equal(o.to.y, 1.0);
  assert.equal(offerJump(cat, [{ ...ledge, top: 3 }]), null);
  assert.equal(offerJump(createCat(0, 0, 0, Math.PI), [ledge]), null, 'facing away');
});
test('jumping up lands on the box, plays the arc and the land timer', () => {
  const ledge = { minx: -1, maxx: 1, minz: -2.6, maxz: -0.9, top: 1.0 }, world = { boxes: [ledge] }, cat = createCat(0, 0);
  const ev = []; step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world).forEach((e) => ev.push(e));
  assert.ok(cat.jump); assert.ok(ev.includes('jump'));
  let peak = 0, evs = [];
  for (let i = 0; i < 120; i++) { evs.push(...step(cat, { mx: 0, mz: 0 }, 1 / 60, world)); peak = Math.max(peak, cat.y); }
  assert.ok(evs.includes('land')); assert.equal(cat.y, 1.0); assert.ok(peak > 1.0); assert.ok(cat.z < -0.5);
  assert.equal(groundAt(world.boxes, cat.x, cat.z), 1.0);
});
test('walking off a ledge makes the cat fall and land, and the edge offers a down-jump', () => {
  const plat = { minx: -2, maxx: 2, minz: -2, maxz: 2, top: 1.2 }, world = { boxes: [plat] }, cat = createCat(0, 0, 1.2);
  const o = offerJump(createCat(0, 1.7, 1.2, Math.PI), world.boxes); assert.equal(o?.kind, 'down'); assert.equal(o.to.y, 0);
  const walker = createCat(0, 1.0, 1.2, 0); walker.heading = Math.PI;
  run(walker, { mx: 0, mz: 1 }, 2, world); assert.equal(walker.y, 0); assert.ok(walker.grounded);
  // actually jump down
  const j = createCat(0, 1.7, 1.2, Math.PI); step(j, { mx: 0, mz: 0, jump: true }, 1 / 60, world); assert.ok(j.jump);
  run(j, { mx: 0, mz: 0 }, 2, world); assert.equal(j.y, 0);
});
test('no jump offer while already jumping or in the air', () => {
  const cat = createCat(); cat.grounded = false; assert.equal(offerJump(cat, [{ minx: -1, maxx: 1, minz: -2, maxz: -0.5, top: 1 }]), null);
  assert.equal(startJump(createCat(), null), false);
});
test('the camera comes closer when something solid is in the way, and never closer than its minimum', () => {
  const cat = { x: 0, y: 0.4, z: 0 }, cam = { x: 0, y: 1.4, z: 4 }, wall = { minx: -2, maxx: 2, minz: 2, maxz: 2.4, top: 5 };
  assert.equal(clearView(cat, cam, []), 1); const k = clearView(cat, cam, [wall]); assert.ok(k > 0.4 && k < 0.5, String(k));
  assert.equal(clearView(cat, cam, [{ ...wall, top: 0.3 }]), 1, 'a low step under both does not count'); assert.equal(clearView(cat, cam, [{ ...wall, minx: 3, maxx: 5 }]), 1, 'nor does a wall beside the view');
  assert.equal(clearView(cat, cam, [{ ...wall, minz: 0.3, maxz: 0.6 }]), 0.34); assert.equal(clearView(cat, cam, [{ minx: -1, maxx: 1, minz: -1, maxz: 1, top: 3 }]), 1, 'a box around the cat (a tunnel) is ignored');
});
