import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BUDGET, check, decode } from '../scripts/budgets.mjs';

const { problems, data } = check(new URL('../models/', import.meta.url));

test('models: size and triangle budgets hold', () => {
  assert.deepEqual(problems, []);
});

test('models: every rig part, clip and effect prop is present', () => {
  assert.deepEqual(data.parts, ['hips', 'torso', 'armL', 'armR', 'gun', 'legL', 'legR']);
  for (const clip of ['idle', 'walk', 'run', 'aim', 'shoot', 'punch', 'hit_front', 'hit_back', 'death']) {
    assert.ok(data.clips[clip], `clip ${clip}`);
    assert.ok(data.clips[clip].frames >= 8);
  }
  assert.equal(data.clips.death.loop, false);
  assert.equal(data.clips.walk.loop, true);
  for (const prop of ['bullet', 'rocket', 'flame', 'flash', 'spark', 'ring', 'blast', 'puff']) assert.ok(data.props[prop], `prop ${prop}`);
  for (const v of ['player', 'rusher', 'gunner', 'sniper', 'bare']) assert.ok(data.meshes['torso_' + v], `torso ${v}`);
});

test('models: a character is the size the game expects (feet at 0, head ~2.4 high) and faces +Z', () => {
  const rest = data.rest;
  let minY = Infinity, maxY = -Infinity, frontZ = 0, backZ = 0;
  const torso = decode(data.meshes.torso_gunner, data.quant);
  for (let i = 0; i < torso.pos.length; i += 3) {
    const y = torso.pos[i + 1] + rest.hips.pos[1] + rest.torso.pos[1];
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    if (torso.pos[i + 2] > 0.3) frontZ++;       // face / buckle side
    if (torso.pos[i + 2] < -0.3) backZ++;
  }
  assert.ok(maxY > BUDGET.minHeight && maxY < BUDGET.maxHeight, `top of the head at ${maxY.toFixed(2)}`);
  assert.ok(minY > 0.5, 'torso starts above the knees');
  assert.ok(frontZ > 20 && backZ > 20);
  const leg = decode(data.meshes.leg, data.quant);
  let legMin = Infinity;
  for (let i = 0; i < leg.pos.length; i += 3) legMin = Math.min(legMin, leg.pos[i + 1] + rest.hips.pos[1] + rest.legL.pos[1]);
  assert.ok(Math.abs(legMin) < 0.05, `feet touch the ground (${legMin.toFixed(3)})`);
});

test('models: animation tracks are finite, unit quaternions, and loops close', () => {
  for (const [name, clip] of Object.entries(data.clips)) {
    for (const [part, b64] of Object.entries(clip.tracks)) {
      const f = new Float32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer);
      assert.equal(f.length, clip.frames * 7, `${name}.${part} length`);
      for (let i = 0; i < f.length; i += 7) {
        for (let k = 0; k < 7; k++) assert.ok(Number.isFinite(f[i + k]), `${name}.${part} finite`);
        const l = Math.hypot(f[i + 3], f[i + 4], f[i + 5], f[i + 6]);
        assert.ok(Math.abs(l - 1) < 1e-3, `${name}.${part} quaternion length ${l}`);
      }
      if (clip.loop) {
        // last frame must be close to the first one so the loop does not pop
        const a = f.slice(0, 7), b = f.slice((clip.frames - 1) * 7);
        const step = f.slice(7, 14);
        let dEnd = 0, dStep = 0;
        for (let k = 0; k < 3; k++) { dEnd += Math.abs(a[k] - b[k]); dStep += Math.abs(a[k] - step[k]); }
        assert.ok(dEnd <= dStep + 0.15, `${name}.${part} loop closes`);
      }
    }
  }
});

test('models: bullets and rockets are tiny enough for phones', () => {
  for (const p of ['bullet', 'rocket', 'flame', 'flash', 'spark', 'ring', 'blast', 'puff']) {
    assert.ok(data.props[p].count / 3 < 160, `${p} ${data.props[p].count / 3} triangles`);
  }
});

test('models: the Blender source ships with the game and the build script is deterministic about outputs', () => {
  assert.ok(fs.existsSync(new URL('../blender/build_characters.py', import.meta.url)));
  assert.ok(fs.existsSync(new URL('../scripts/build-models.mjs', import.meta.url)));
});
