/* The Blender-built files: within budget, and with every animation the game asks for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check, inspect } from '../scripts/budgets.mjs';
import { FOE, NPC } from '../src/game/cast.js';
import { loadWorld } from './load.mjs';

const dir = new URL('../assets/models/', import.meta.url), file = f => new URL(f, dir).pathname;
const CLIPS = Object.fromEntries(fs.readdirSync(dir).filter(f => f.startsWith('a_')).map(f => [f.slice(2, -4), new Set(inspect(file(f)).clips)]));
const rig = model => (CLIPS[model] ? model : { behemoth: 'cat', broodling: 'cobra', serpent_gate: 'cobra' }[model] || 'human');

test('every model and texture is within its budget', () => assert.deepEqual(check().problems, []));

test('every creature has the animations its blows, steps and falls need', () => {
  const W = loadWorld('en'), bad = [];
  for (const [id, e] of Object.entries(W.enemies)) {
    if (e.object) continue;
    const d = FOE[e.model]; if (!d) { bad.push(`${id}: no look ${e.model}`); continue; }
    const have = CLIPS[rig(d.model)];
    for (const c of [d.idle, d.walk, d.run, d.ready, 'death', ...(e.passive ? [] : ['stagger', 'hit'])]) if (c && !have.has(c)) bad.push(`${id}: ${c}`);
    for (const a of e.attacks) { const c = d.moves[a.name] || a.clip; if (c && !have.has(c)) bad.push(`${id}/${a.name}: ${c}`); else if (!c && !have.has('light1') && !have.has('bite')) bad.push(`${id}/${a.name}: nothing`); }
  }
  for (const [id, n] of Object.entries(NPC)) for (const q of n.pair || [n]) for (const c of [q.clip || n.clip, n.talk]) if (c && !CLIPS[rig(q.model)].has(c)) bad.push(`soul ${id}: ${c}`);
  assert.deepEqual(bad, []);
});
