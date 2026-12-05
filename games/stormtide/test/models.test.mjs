import test from 'node:test';
import assert from 'node:assert/strict';
import { check, inspect } from '../scripts/budgets.mjs';
import { ENEMY_TYPES, ENEMIES } from '../src/data/islands.js';

const dir = new URL('../models/', import.meta.url);

test('every model is within budget and has its clips', () => {
  const { problems } = check(dir);
  assert.deepEqual(problems, []);
});

test('every enemy type has a Blender model', () => {
  const roots = Object.keys(inspect(new URL('enemies.glb', dir)).roots);
  const bosses = Object.keys(inspect(new URL('bosses.glb', dir)).roots);
  for (const t of ENEMY_TYPES) assert.ok((ENEMIES[t].boss ? bosses : roots).includes(t), t);
});

test('the Tide War has both teams modelled', () => {
  const roots = Object.keys(inspect(new URL('moba.glb', dir)).roots);
  for (const team of ['blue', 'red']) for (const k of ['tower', 'keep', 'fountain', 'melee', 'ranged']) assert.ok(roots.includes(`${k}_${team}`), `${k}_${team}`);
  for (const k of ['ruin', 'tree', 'rock', 'torch', 'shot']) assert.ok(roots.includes(k), k);
});

test('the story has its people and places', async () => {
  const roots = Object.keys(inspect(new URL('story.glb', dir)).roots);
  const { NPCS, LANDMARKS } = await import('../src/story/data.js');
  for (const k of [...NPCS.filter(n => n.model).map(n => n.model), ...LANDMARKS.map(l => l.model), 'barrier', 'item', 'marker']) assert.ok(roots.includes(k), k);
});

test('decor and gear have the pieces the renderer asks for', () => {
  const decor = Object.keys(inspect(new URL('shoals.glb', dir)).roots);
  for (const k of ['palm_a', 'palm_b', 'rock_a', 'rock_b', 'coral_a', 'coral_b', 'wreck', 'barrel', 'chest', 'starfish', 'shells']) assert.ok(decor.includes(k), k);
  const gear = Object.keys(inspect(new URL('gear.glb', dir)).roots);
  for (const k of ['anchor', 'shot', 'bolt', 'cannonball', 'gem', 'gem_big', 'gem_gold', 'crescent', 'pan', 'harpoon', 'turret', 'phantom', 'stew', 'mine', 'wisp']) assert.ok(gear.includes(k), k);
});
