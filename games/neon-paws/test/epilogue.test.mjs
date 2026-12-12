import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { createStory } from '../js/story.js';
import { TASKS, EPILOGUE, NEXT, COLLAR_OF, ITEMS, tasksDone, taskCount, nextTask, hintFor, allEpilogueKeys, isEpilogue } from '../js/epilogue.js';
import { STRINGS } from '../js/strings.js';
import { COLLARS } from '../js/collars.js';
import { NPCS, allDialogueKeys } from '../js/dialogue.js';
import { MOODS } from '../js/score.js';
import { MOODS as AMBIENT } from '../js/particles.js';
import { createCat, step, groundAt, CFG } from '../js/move.js';

const M = new URL('../models/', import.meta.url).pathname;
const raw = (n) => readGLB(M + `level-${n}.glb`).json, lvl = (n) => buildLevel(nodesFromGLB(raw(n)));
const types = (ev) => ev.map((e) => e.type);

test('the epilogue is two chapters of three jobs each, with a rule for every piece', () => {
  assert.deepEqual(EPILOGUE, ['garden', 'cafe']); assert.equal(NEXT.garden, 'cafe');
  for (const ch of EPILOGUE) { assert.equal(TASKS[ch].length, 3); assert.ok(COLLARS[COLLAR_OF[ch]], ch + ' has a collar'); assert.ok(isEpilogue(ch)); }
  assert.ok(!isEpilogue('tower')); assert.equal(new Set(TASKS.garden.concat(TASKS.cafe).map((k) => k.item)).size, 6);
  for (const k of TASKS.garden.concat(TASKS.cafe)) assert.ok(ITEMS.includes(k.item));
});

test('garden story: fetch, bring, bloom; the door and the next chapter only open when all three jobs are done', () => {
  const s = createStory({ chapter: 'garden' });
  assert.equal(s.hint(), 'hint.garden.water.0'); assert.ok(s.allowed('pick', 'can'));
  assert.deepEqual(types(s.act('task', 'water')), ['say']); assert.equal(s.inv.has('can'), false, 'needs the can first');
  assert.deepEqual(types(s.act('pick', 'can')), ['pick', 'say']); assert.equal(s.hint(), 'hint.garden.water.1');
  assert.deepEqual(types(s.act('task', 'water')), ['taskDone', 'say']); assert.equal(s.inv.has('can'), false, 'the can is used up'); assert.equal(s.hint(), 'hint.garden.lamp.0');
  assert.deepEqual(types(s.act('task', 'water')), ['say'], 'doing it twice only says it is done'); assert.equal(s.allowed('task', 'water'), false, 'a finished job is no longer offered'); assert.equal(s.allowed('task', 'lamp'), true); assert.deepEqual(s.trigger('end'), [], 'the way on is shut');
  s.act('pick', 'lamp'); s.act('task', 'lamp'); s.act('pick', 'yarn');
  const last = s.act('task', 'yarn'); assert.deepEqual(types(last), ['taskDone', 'say', 'tasksAll', 'collar', 'say', 'openDoor', 'say']); assert.equal(last.find((e) => e.type === 'collar').id, 'daisy');
  assert.equal(s.hint(), 'hint.garden.go'); assert.equal(s.flags.gardenOpen, true); assert.equal(s.flags.gateOpen, undefined, 'does not touch the alley gate flag');
  const go = s.trigger('end'); assert.equal(go[0].to, 'cafe'); assert.equal(s.chapter, 'cafe'); assert.equal(s.stats.chores, 3);
});

test('cafe story: three jobs, then the cushion pile ends the night; asking too early is gentle', () => {
  const s = createStory({ chapter: 'cafe' });
  assert.equal(s.hint(), 'hint.cafe.milk.0'); assert.deepEqual(types(s.act('dream', 'dream')), ['say'], 'not yet');
  for (const [item, id] of [['milk', 'milk'], ['blanket', 'blanket']]) { s.act('pick', item); assert.deepEqual(types(s.act('task', id)), ['taskDone', 'say']); }
  assert.equal(s.hint(), 'hint.cafe.log.0'); s.act('pick', 'log');
  const last = s.act('task', 'log'); assert.deepEqual(types(last), ['taskDone', 'say', 'tasksAll', 'collar', 'say', 'say']); assert.equal(last.find((e) => e.type === 'collar').id, 'moon');
  assert.equal(s.hint(), 'hint.cafe.dream'); assert.deepEqual(types(s.act('dream', 'dream')), ['epilogueEnd']); assert.equal(s.flags.dreamed, true);
  assert.equal(taskCount('cafe', s.flags), 3); assert.ok(tasksDone('cafe', s.flags)); assert.equal(nextTask('cafe', s.flags), null);
});

test('the epilogue works for a player who finished the game (flags carry over) and does not need Dot awake', () => {
  const s = createStory({ chapter: 'garden', flags: { finished: true, dotAwake: true, gateOpen: true, powered: true, valve1: true }, collars: ['gold'] });
  assert.equal(s.hint(), 'hint.garden.water.0'); assert.deepEqual(types(s.act('pick', 'can')), ['pick', 'say']);
  const fresh = createStory({ chapter: 'garden' }); assert.deepEqual(types(fresh.act('pick', 'lamp')), ['pick', 'say'], 'no "wake Dot first" in the cosy nights');
  assert.equal(hintFor('garden', {}, () => false), 'hint.garden.water.0');
});

test('every string the epilogue uses exists in both languages, and so does every dialogue line', () => {
  for (const l of ['en', 'it']) for (const k of [...allEpilogueKeys(), ...allDialogueKeys(), 'cozy', 'ctx.dream', 'end.cozy.title', 'end.cozy.text', 'garden.all', 'cafe.all', 'cafe.notYet', 'hint.garden.go', 'hint.cafe.dream',
    ...Object.values(COLLAR_OF).flatMap((c) => [`collar.${c}`, `collar.${c}.got`])]) assert.ok(STRINGS[l][k], `${l}.${k}`);
  for (const id of ['luma', 'fig', 'pom', 'cosmo', 'wren', 'dune']) { assert.ok(NPCS[id], id); assert.equal(NPCS[id].favour, null); }
});

test('both moods exist for the music and the drifting motes', () => { for (const m of ['garden', 'cafe']) { assert.ok(MOODS[m], m + ' music'); assert.ok(AMBIENT[m], m + ' motes'); } });

for (const ch of EPILOGUE) {
  test(`${ch} level: a pickup and a spot for every job, dressing for done/not done, the right music, nowhere to spawn inside a wall`, () => {
    const j = raw(ch), L = lvl(ch), fors = new Set(j.nodes.map((n) => n.extras?.for).filter(Boolean));
    for (const k of TASKS[ch]) {
      assert.ok(L.pickups.some((p) => p.id === k.item), `${ch} pickup ${k.item}`); assert.ok(L.interacts.some((i) => i.id === k.id && i.what === 'task'), `${ch} task spot ${k.id}`);
      assert.ok(fors.has(k.item), `${k.item} has a model to hide when taken`); assert.ok(fors.has('on_' + k.id), `on_${k.id}`);
    }
    assert.equal(L.music, ch); assert.ok(L.npcs.length >= 3); assert.ok(L.bounds && L.fog && L.lights.length >= 2);
    const y = groundAt(L.boxes, L.spawn.x, L.spawn.z, CFG.radius, 5); assert.ok(y < 0.2, 'spawn is on the floor');
    const cat = createCat(L.spawn.x, L.spawn.z, y, 0); for (let i = 0; i < 30; i++) step(cat, { mx: 0, mz: 0, jump: false }, 1 / 60, { boxes: L.boxes, bounds: L.bounds });
    assert.ok(Math.abs(cat.x - L.spawn.x) < 0.01 && cat.grounded);
  });
}
test('garden has the greenhouse door, the exit trigger and the picnic; cafe has the cushion pile and the hearth fire', () => {
  const g = raw('garden'), c = raw('cafe'), forG = new Set(g.nodes.map((n) => n.extras?.for)), forC = new Set(c.nodes.map((n) => n.extras?.for));
  assert.ok(forG.has('picnic') && forG.has('gate') && forG.has('off_water') && forG.has('off_lamp'));
  assert.ok(g.nodes.some((n) => n.extras?.door === 'gate'), 'a door that opens'); assert.ok(lvl('garden').triggers.some((t) => t.id === 'end'));
  assert.ok(lvl('cafe').interacts.some((i) => i.what === 'dream') && forC.has('on_log') && forC.has('off_log'));
});
