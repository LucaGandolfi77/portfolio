import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { createStory } from '../js/story.js';
import { TASKS, MORNING, EPILOGUE, NEXT, COLLAR_OF, ITEMS, seriesOf, openFlag, tasksDone, hintFor, allEpilogueKeys } from '../js/epilogue.js';
import { STRINGS } from '../js/strings.js';
import { COLLARS } from '../js/collars.js';
import { NPCS, allDialogueKeys } from '../js/dialogue.js';
import { MOODS } from '../js/score.js';
import { MOODS as AMBIENT } from '../js/particles.js';
import { START, INDOOR } from '../js/weather.js';
import { createCat, step, groundAt, CFG } from '../js/move.js';

const M = new URL('../models/', import.meta.url).pathname;
const lvl = (n) => buildLevel(nodesFromGLB(readGLB(M + `level-${n}.glb`).json));
const types = (ev) => ev.map((e) => e.type);

test('three quiet mornings: bakery, library, canal, each with three jobs, a collar and its own music', () => {
  assert.deepEqual(MORNING, ['bakery', 'library', 'canal']); assert.deepEqual(NEXT, { garden: 'cafe', bakery: 'library', library: 'canal' });
  for (const ch of MORNING) { assert.equal(TASKS[ch].length, 3); assert.ok(COLLARS[COLLAR_OF[ch]], ch); assert.equal(seriesOf(ch), 'morning'); assert.ok(MOODS[ch], 'music ' + ch); assert.ok(AMBIENT[ch], 'ambient ' + ch); assert.ok(typeof START[ch] === 'number'); }
  assert.equal(seriesOf('garden'), 'night'); assert.equal(seriesOf('tower'), null); assert.equal(openFlag('garden'), 'gardenOpen'); assert.equal(openFlag('bakery'), 'bakeryOpen');
  assert.equal(INDOOR.bakery, 'muffled'); assert.equal(INDOOR.canal, undefined);
  const items = Object.values(TASKS).flat().map((k) => k.item); assert.equal(new Set(items).size, items.length); for (const i of items) assert.ok(ITEMS.includes(i));
  const ids = Object.values(TASKS).flat().map((k) => k.id); assert.equal(new Set(ids).size, ids.length);
});

for (const ch of MORNING) {
  test(`${ch}: the level has the spawn, a nap, a scratch post, every pickup and use spot, two Tinkers, and nothing outside its bounds`, () => {
    const L = lvl(ch);
    assert.ok(L.spawn && L.bounds && L.music === ch); assert.ok(L.checkpoints.some((c) => c.what === 'nap')); assert.ok(L.interacts.some((i) => i.what === 'scratch'));
    assert.deepEqual(L.pickups.map((p) => p.id).sort(), TASKS[ch].map((k) => k.item).sort());
    for (const k of TASKS[ch]) assert.ok(L.interacts.some((i) => i.id === k.id && i.what === 'task'), k.id);
    assert.equal(L.npcs.length, 2); for (const n of L.npcs) { assert.ok(NPCS[n.id], n.id); assert.ok(['barrel', 'boxy', 'slim', 'elder'].includes(n.variant)); }
    if (NEXT[ch]) { assert.ok(L.triggers.some((t) => t.id === 'end')); assert.ok(L.boxes.some((b) => b.door === 'gate'), 'a closed door'); } else assert.ok(L.interacts.some((i) => i.what === 'dream'));
    const j = readGLB(M + `level-${ch}.glb`).json, fors = new Set(j.nodes.map((n) => n.extras?.for).filter(Boolean));
    for (const k of TASKS[ch]) { assert.ok(fors.has(k.item), `${k.item} has a model to hide when taken`); assert.ok(fors.has('on_' + k.id), `on_${k.id}`); }
    assert.ok(L.fog && L.lights.length >= 2); const y = groundAt(L.boxes, L.spawn.x, L.spawn.z, CFG.radius, 5); assert.ok(y < 0.2, 'spawn is on the floor');
    const cat = createCat(L.spawn.x, L.spawn.z, y, 0); for (let i = 0; i < 30; i++) step(cat, { mx: 0, mz: 0, jump: false }, 1 / 60, { boxes: L.boxes, bounds: L.bounds }); assert.ok(Math.abs(cat.x - L.spawn.x) < 0.01 && cat.grounded);
    const b = L.bounds; for (const p of [...L.pickups, ...L.interacts, ...L.npcs, ...L.checkpoints, L.spawn]) assert.ok(p.x >= b.minx && p.x <= b.maxx && p.z >= b.minz - 1.5 && p.z <= b.maxz, `${p.id} inside`);
    for (const p of [...L.interacts, ...L.checkpoints, L.spawn]) assert.ok(!L.boxes.some((k) => k.top > 0.3 && p.x > k.minx && p.x < k.maxx && p.z > k.minz && p.z < k.maxz), `${p.id || 'spawn'} is not inside a solid`);
  });
}

test('the story walks the morning: fetch, bring, collar, door, next chapter, and the sunrise ends it', () => {
  const s = createStory({ chapter: 'bakery' }); const seen = [];
  for (const ch of MORNING) {
    assert.equal(s.chapter, ch); assert.ok(!tasksDone(ch, s.flags)); assert.equal(hintFor(ch, s.flags, () => false), `hint.${ch}.${TASKS[ch][0].id}.0`);
    assert.deepEqual(s.trigger('end'), [], 'the way on is shut until the jobs are done');
    for (const k of TASKS[ch]) { assert.deepEqual(types(s.act('task', k.id)), ['say']); assert.deepEqual(types(s.act('pick', k.item)), ['pick', 'say']); const ev = s.act('task', k.id); seen.push(...types(ev)); assert.equal(ev[0].type, 'taskDone', k.id); }
    assert.ok(tasksDone(ch, s.flags)); assert.ok(s.wardrobe.has(COLLAR_OF[ch]), COLLAR_OF[ch]);
    if (NEXT[ch]) { assert.ok(s.flags[openFlag(ch)]); assert.equal(s.flags.gateOpen, undefined); assert.equal(hintFor(ch, s.flags, () => false), `hint.${ch}.go`); const ev = s.trigger('end'); assert.equal(ev[0].type, 'chapter'); assert.equal(s.chapter, NEXT[ch]); }
    else { assert.equal(hintFor(ch, s.flags, () => false), `hint.${ch}.dream`); const ev = s.act('dream', 'dream'); assert.deepEqual(types(ev), ['epilogueEnd']); assert.equal(ev[0].chapter, ch); assert.ok(s.flags.morning); assert.ok(!s.flags.dreamed); }
  }
  assert.equal(seen.filter((x) => x === 'tasksAll').length, 3); assert.equal(s.stats.chores, 9);
  const t2 = createStory({ chapter: 'canal' }); assert.deepEqual(types(t2.act('dream', 'dream')), ['say'], 'not before the jobs are done');
});

test('every string of the mornings exists in English and Italian, and the new Tinkers have lines and a confidence', () => {
  const keys = [...allEpilogueKeys(), ...allDialogueKeys(), 'morning', 'end.morning.title', 'end.morning.text', ...MORNING.flatMap((c) => [`${c}.all`, NEXT[c] ? `hint.${c}.go` : `hint.${c}.dream`]), ...['crust', 'ink', 'ripple'].flatMap((c) => [`collar.${c}`, `collar.${c}.got`]), ...['bun', 'crumb', 'quill', 'ivy', 'skiff', 'reed'].flatMap((n) => [`npc.${n}.name`, `dlg.${n}.1`, `dlg.${n}.2`, `conf.${n}`])];
  for (const k of keys) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k] && STRINGS[l][k].length > 1, `${l} ${k}`);
  for (const n of ['bun', 'crumb', 'quill', 'ivy', 'skiff', 'reed']) assert.ok(NPCS[n]);
});
