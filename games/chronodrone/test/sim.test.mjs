import test from 'node:test';
import assert from 'node:assert/strict';
import level from '../src/worlds/hangar.js';
import { arm, createQuad, step, SPEC, STEP } from '../src/sim/quad.js';
import { buildColliders, collide } from '../src/sim/collide.js';
import { rotate, vec } from '../src/sim/math.js';
import { PRESETS } from '../src/sim/rates.js';

const rates = PRESETS.freestyle;
const hover = Math.sqrt(1 / SPEC.twr);
const raw = (hover - 0.04) / 0.96;          // stick position that gives hover thrust

function flying(y = 50, mode = 'acro') {
  const quad = createQuad(vec(0, y, 0));
  assert.ok(arm(quad, 0, mode));
  quad.motor = hover;
  return quad;
}
function run(quad, seconds, input, mode = 'acro') {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(quad, input, { mode, rates });
  return quad;
}
const upY = quad => rotate(quad.q, vec(0, 1, 0), vec()).y;
const nose = quad => rotate(quad.q, vec(0, 0, -1), vec());

test('arming needs the throttle down, except in assist', () => {
  assert.equal(arm(createQuad(), 0.5, 'acro'), false);
  assert.equal(arm(createQuad(), 0.5, 'assist'), true);
});

test('hover throttle holds height', () => {
  const quad = run(flying(), 2, { throttle: raw });
  assert.ok(Math.abs(quad.pos.y - 50) < 0.4, String(quad.pos.y));
});

test('sticks move the craft the way they are pushed', () => {
  assert.ok(run(flying(), 0.5, { throttle: raw, pitch: 0.15 }).vel.z < -0.5, 'forward');
  assert.ok(run(flying(), 0.5, { throttle: raw, roll: 0.15 }).vel.x > 0.5, 'right');
  assert.ok(nose(run(flying(), 0.2, { throttle: raw, yaw: 0.4 })).x > 0.2, 'yaw right');
});

test('a full-stick roll takes the time its rate says', () => {
  const quad = flying();
  let turned = 0, t = 0;
  while (turned < 2 * Math.PI && t < 2) { step(quad, { throttle: raw, roll: 1 }, { mode: 'acro', rates }); turned += Math.abs(quad.omega.z) * STEP; t += STEP; }
  assert.ok(Math.abs(t - (0.54 + SPEC.rateLag)) < 0.03, String(t));
});

test('angle mode levels itself and limits the tilt', () => {
  const quad = run(flying(200), 1, { throttle: raw, roll: 1 }, 'angle');
  assert.ok(Math.abs(Math.acos(upY(quad)) - Math.PI / 4) < 0.05);
  run(quad, 1, { throttle: raw }, 'angle');
  assert.ok(upY(quad) > 0.999);
});

test('horizon flips at full stick', () => {
  const quad = flying(200);
  let low = 1;
  for (let i = 0; i < 120; i++) { step(quad, { throttle: raw, roll: 1 }, { mode: 'horizon', rates }); low = Math.min(low, upY(quad)); }
  assert.ok(low < -0.8);
});

test('assist holds height with the stick centred and climbs when pushed', () => {
  const quad = run(flying(8, 'assist'), 3, { throttle: 0.5, pitch: 0.6 }, 'assist');
  assert.ok(Math.abs(quad.pos.y - 8) < 0.6, String(quad.pos.y));
  const y = quad.pos.y;
  run(quad, 1, { throttle: 0.9 }, 'assist');
  assert.ok(quad.pos.y > y + 2);
});

test('the battery drains, sags and finally disarms', () => {
  const quad = flying(1e6);
  const full = quad.voltage;
  run(quad, 30, { throttle: raw });
  assert.ok(quad.charge < 0.85 && quad.voltage < full);
  quad.charge = 0.0005;
  run(quad, 1, { throttle: raw });
  assert.equal(quad.armed, false);
});

test('same inputs give the same flight, bit for bit', () => {
  const fly = () => {
    const quad = flying();
    for (let i = 0; i < 960; i++) step(quad, { throttle: raw, roll: Math.sin(i / 90), pitch: Math.cos(i / 70) / 3 }, { mode: 'acro', rates });
    return JSON.stringify([quad.pos, quad.vel, quad.q]);
  };
  assert.equal(fly(), fly());
});

const world = buildColliders(level);

test('a hard hit crashes, a soft landing does not', () => {
  for (const [speed, crashed] of [[9, true], [1, false]]) {
    const quad = flying(SPEC.radius + 0.01);
    quad.vel.y = -speed;
    quad.pos.y = SPEC.radius - 0.01;
    collide(quad, world);
    assert.equal(quad.crashed, crashed, `at ${speed} m/s`);
    assert.ok(quad.pos.y >= SPEC.radius);
  }
});

test('flying through a gate counts, hitting its frame does not', () => {
  const gate = level.gates[0];
  const normal = vec(Math.sin(gate.yaw), 0, Math.cos(gate.yaw));
  for (const [dy, passes] of [[0, true], [1.2, false]]) {
    const quad = createQuad(vec(gate.x + normal.x * 0.05, gate.y + dy, gate.z + normal.z * 0.05));
    quad.prev = vec(quad.pos.x, quad.pos.y, quad.pos.z);
    quad.pos = vec(gate.x - normal.x * 0.05, gate.y + dy, gate.z - normal.z * 0.05);
    if (!passes) { quad.pos = vec(gate.x, gate.y + dy, gate.z); quad.vel = vec(-normal.x * 2, 0, -normal.z * 2); }
    assert.equal(collide(quad, world).gate === 0, passes);
  }
});

test('walls keep the craft inside the hangar', () => {
  const quad = flying(5);
  quad.pos = vec(999, 999, -999);
  collide(quad, world);
  assert.ok(quad.pos.x < level.size.width / 2 && quad.pos.y < level.size.height && quad.pos.z > -level.size.depth / 2);
});
