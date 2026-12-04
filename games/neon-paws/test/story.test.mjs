import test from 'node:test';
import assert from 'node:assert/strict';
import { createStory } from '../js/story.js';
import { createInventory } from '../js/inventory.js';
import { createSave } from '../js/save.js';
import { createDot, updateDot, createSpeech, torchOn } from '../js/dot.js';
import { createCat } from '../js/move.js';
import { STRINGS } from '../js/strings.js';

const types = (ev) => ev.map((e) => e.type);
test('inventory holds six distinct items', () => {
  const inv = createInventory(); for (let i = 0; i < 6; i++) assert.ok(inv.add('i' + i)); assert.ok(!inv.add('x')); assert.ok(!inv.add('i0'));
  assert.ok(inv.remove('i0')); assert.ok(!inv.remove('i0')); assert.ok(inv.add('x'));
});
test('chapter 1: knock a pot, then the gutter takes you to the alley', () => {
  const s = createStory(); assert.equal(s.hint(), 'hint.rooftop.pot');
  assert.deepEqual(types(s.trigger('fall')), ['say'], 'blocked until a pot has fallen'); assert.equal(s.chapter, 'rooftop');
  assert.deepEqual(types(s.act('knock', 'pot1')), ['knock', 'say']); assert.equal(s.hint(), 'hint.rooftop.edge');
  assert.deepEqual(s.trigger('fall'), [{ type: 'chapter', to: 'alley' }]); assert.equal(s.chapter, 'alley');
  assert.ok(s.act('nap', 'nap1').some((e) => e.type === 'checkpoint'));
});
test('chapter 2: wake Dot, get the fuse, power the box, open the gate, leave', () => {
  const s = createStory({ chapter: 'alley' });
  assert.ok(!s.allowed('pick', 'x') === false); assert.equal(s.hint(), 'hint.alley.kiosk');
  assert.equal(s.act('pick', 'fuse')[0].key, 'dot.needDot', 'Dot carries the bag, so it must be awake'); assert.ok(!s.inv.has('fuse'));
  assert.equal(s.act('use', 'fusebox')[0].key, 'dot.needDot');
  assert.ok(types(s.act('wake', 'kiosk')).includes('wake')); assert.equal(s.act('wake', 'kiosk')[0].key, 'dot.again');
  assert.equal(s.hint(), 'hint.alley.fuse'); assert.equal(s.act('use', 'fusebox')[0].key, 'dot.needFuse');
  assert.ok(types(s.act('pick', 'fuse')).includes('pick')); assert.ok(s.inv.has('fuse')); assert.equal(s.hint(), 'hint.alley.fusebox');
  assert.equal(s.act('door', 'gate')[0].key, 'door.locked');
  assert.ok(types(s.act('use', 'fusebox')).includes('powered')); assert.ok(!s.inv.has('fuse')); assert.equal(s.hint(), 'hint.alley.gate');
  assert.deepEqual(s.trigger('end'), [], 'the gate is still shut');
  assert.ok(types(s.act('door', 'gate')).includes('openDoor')); assert.equal(s.hint(), 'hint.alley.go');
  assert.deepEqual(s.trigger('end'), [{ type: 'chapter', to: 'market' }]); assert.equal(s.chapter, 'market');
});
test('a snapshot restores the exact state', () => {
  const s = createStory({ chapter: 'alley' }); s.act('wake', 'kiosk'); s.act('pick', 'fuse');
  const r = createStory(JSON.parse(JSON.stringify(s.snapshot())));
  assert.equal(r.chapter, 'alley'); assert.ok(r.inv.has('fuse')); assert.ok(r.picked.has('fuse')); assert.equal(r.hint(), 'hint.alley.fusebox');
});
test('save: write, read back, clear; no storage needed in memory mode', () => {
  const mem = {}; const io = { load: (k, d) => ({ ...d, ...(mem[k] || {}) }), store: (k, v) => { mem[k] = v; return true; } };
  const sv = createSave({ io }); assert.ok(!sv.has());
  sv.write({ chapter: 'alley', flags: { dotAwake: true }, items: ['fuse'], knocked: ['pot1'], picked: [] }, { id: 'nap2', x: 1, y: 0, z: 2, heading: 0.5 });
  assert.ok(sv.has()); const again = createSave({ io }); assert.equal(again.data.chapter, 'alley'); assert.equal(again.data.checkpoint.id, 'nap2');
  again.clear(); assert.ok(!createSave({ io }).has());
  assert.ok(!createSave({ persist: false }).has());
});
test('Dot follows the cat smoothly and the torch needs it awake and a dark level', () => {
  const d = createDot(0, 1, 0), cat = createCat(5, -3, 0, 1); for (let i = 0; i < 240; i++) updateDot(d, cat, 1 / 60);
  assert.ok(Math.hypot(d.x - cat.x, d.z - cat.z) < 1.0 && d.y > 0.7 && d.y < 1.3, `${d.x} ${d.y} ${d.z}`);
  assert.ok(!torchOn(d, { fog: { far: 26 } })); d.awake = true; assert.ok(torchOn(d, { fog: { far: 26 } })); assert.ok(!torchOn(d, { fog: { far: 42 } }));
});
test('speech queue shows messages in order and expires them', () => {
  const sp = createSpeech(); sp.say('a', 1); sp.say('b', 1); sp.say('a', 1); sp.update(0); assert.equal(sp.current, 'a');
  sp.update(1.1); assert.equal(sp.current, 'b'); sp.update(1.1); assert.equal(sp.current, null);
});
test('every story message and hint exists in both languages', () => {
  const keys = ['say.knock1', 'say.knock2', 'say.scratch', 'say.nap', 'say.needPot', 'say.gateOpen', 'dot.hello', 'dot.again', 'dot.needDot', 'dot.gotFuse', 'dot.alreadyPowered', 'dot.needFuse', 'dot.powered', 'dot.gateOpens', 'door.locked',
    'hint.rooftop.pot', 'hint.rooftop.edge', 'hint.alley.kiosk', 'hint.alley.fuse', 'hint.alley.fusebox', 'hint.alley.gate', 'hint.alley.go', 'hint.market', 'ctx.knock', 'ctx.pick', 'ctx.scratch', 'ctx.nap', 'ctx.wake', 'ctx.use', 'ctx.door', 'ch.rooftop', 'ch.alley', 'ch.market'];
  for (const l of ['en', 'it']) for (const k of keys) assert.ok(STRINGS[l][k], `${l}.${k}`);
});
