import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { findInteraction } from '../js/interact.js';
import { createStory } from '../js/story.js';
import { NPCS, FAVOURS, linesFor, allDialogueKeys, glyphs } from '../js/dialogue.js';
import { createWardrobe, COLLARS } from '../js/collars.js';
import { createJournal } from '../js/memories.js';
import { createSave } from '../js/save.js';
import { createCat, step, offerJump } from '../js/move.js';
import { STRINGS } from '../js/strings.js';

const M = new URL('../models/', import.meta.url).pathname;
const market = () => buildLevel(nodesFromGLB(readGLB(M + 'level-market.glb').json));
const types = (ev) => ev.map((e) => e.type);

test('the market level has eight Tinkers, the three favour spots, four memories and the exit', () => {
  const L = market();
  assert.equal(L.npcs.length, 8); assert.deepEqual(L.npcs.map((n) => n.id).sort(), Object.keys(NPCS).filter((k) => !['luma', 'fig', 'pom', 'cosmo', 'wren', 'dune', 'bun', 'crumb', 'quill', 'ivy', 'skiff', 'reed'].includes(k)).sort());   // the cosy-nights and quiet-mornings Tinkers live in their own chapters
  for (const n of L.npcs) { assert.ok(['barrel', 'boxy', 'slim', 'elder'].includes(n.variant), n.id); assert.ok(/^#[0-9a-f]{6}$/i.test(n.tint)); }
  assert.deepEqual(L.pickups.map((p) => p.id).sort(), ['cable', 'musicbox', 'paint']); assert.equal(L.memories.length, 4);
  for (const id of ['jukebox', 'mural', 'shop', 'post2']) assert.ok(L.interacts.some((i) => i.id === id), id);
  assert.ok(L.triggers.some((t) => t.id === 'tunnel')); assert.ok(L.checkpoints.some((c) => c.id === 'nap3'));
  // no NPC stands inside a solid other than its own blocker
  for (const n of L.npcs) assert.ok(L.boxes.some((b) => b.name === `Block_${n.id}`), `blocker for ${n.id}`);
});

/** Walks `dir` (world direction) until an 'up' jump is offered, jumps, lets the cat land. */
function hop(cat, world, dx, dz) {
  for (let i = 0; i < 240; i++) {
    step(cat, { mx: dx * 0.4, mz: dz * 0.4 }, 1 / 60, world);
    const o = offerJump(cat, world.boxes);
    if (o && o.kind === 'up') { step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world); break; }
  }
  for (let i = 0; i < 120; i++) step(cat, { mx: 0, mz: 0 }, 1 / 60, world);
  return +cat.y.toFixed(2);
}
test('market: the music box, the paint and the high memories are reachable with real jumps', () => {
  const L = market(), world = { boxes: L.boxes, bounds: L.bounds };
  const mb = L.pickups.find((p) => p.id === 'musicbox'), cat = createCat(7.4, 10, 0, 0);
  assert.deepEqual([hop(cat, world, 1, 0), hop(cat, world, 1, 0), hop(cat, world, 1, 0)], [0.7, 1.5, 2.4], 'crate, crate, balcony');
  for (let i = 0; i < 90; i++) step(cat, { mx: 0.4, mz: 0 }, 1 / 60, world);
  assert.ok(Math.hypot(cat.x - mb.x, cat.z - mb.z) < 1.0 && Math.abs(cat.y - 2.4) < 0.01, `can reach the music box ${cat.x},${cat.z}`);
  const paint = L.pickups.find((p) => p.id === 'paint'), c2 = createCat(-9.8, -12, 0, 0);
  assert.deepEqual([hop(c2, world, -1, 0), hop(c2, world, -1, 0), hop(c2, world, -1, 0)], [0.7, 1.5, 2.3], 'barrel, crate, ledge');
  assert.ok(Math.hypot(c2.x - paint.x, c2.z - paint.z) < 1.3, `near the paint ${c2.x},${c2.z}`);
  const m3 = L.memories.find((m) => m.id === 'mem3'), c3 = createCat(0, -11.5, 0, 0);
  assert.deepEqual([hop(c3, world, 0, -1), hop(c3, world, 0, -1), hop(c3, world, 0, -1)], [0.8, 1.6, 2.4], 'three steps');
  assert.ok(Math.hypot(c3.x - m3.x, c3.z - m3.z) < 1.2);
  const m1 = L.memories.find((m) => m.id === 'mem1'), c4 = createCat(m1.x, m1.z + 3, 0, Math.PI);
  assert.equal(hop(c4, world, 0, -1), 1.1, 'shop counter');
});

test('talking and rubbing shoulders: an NPC in front of the cat is offered as "talk"', () => {
  const L = market(), n = L.npcs.find((x) => x.id === 'mabel'), cat = createCat(n.x - 1.0, n.z, 0, -Math.PI / 2);
  assert.equal(findInteraction(cat, L, {}, () => true)?.kind, 'talk'); assert.equal(findInteraction(cat, L, {}, () => true)?.id, 'mabel');
  assert.equal(findInteraction(createCat(n.x - 3, n.z, 0, -Math.PI / 2), L, {}), null);
  const m = L.memories[0], c2 = createCat(m.x - 0.6, m.z, m.y, -Math.PI / 2);
  assert.equal(findInteraction(c2, L, { memories: new Set() })?.kind, 'memory'); assert.notEqual(findInteraction(c2, L, { memories: new Set([m.id]) })?.kind, 'memory');
});

const market3 = () => createStory({ chapter: 'market', flags: { dotAwake: true } });
test('dialogue lines follow the favour stage', () => {
  assert.deepEqual(linesFor('mabel', { stage: 'new', ready: false }), ['dlg.mabel.hi', 'dlg.mabel.ask']);
  assert.deepEqual(linesFor('mabel', { stage: 'active', ready: false }), ['dlg.mabel.wait']);
  assert.deepEqual(linesFor('mabel', { stage: 'active', ready: true }), ['dlg.mabel.thanks']);
  assert.deepEqual(linesFor('mabel', { stage: 'new', ready: true }), ['dlg.mabel.hi', 'dlg.mabel.thanks'], 'already holding the box');
  assert.deepEqual(linesFor('mabel', { stage: 'done' }), ['dlg.mabel.done']); assert.deepEqual(linesFor('bolt'), ['dlg.bolt.1', 'dlg.bolt.2', 'dlg.bolt.3']); assert.deepEqual(linesFor('nobody'), []);
  assert.equal(glyphs('mabel', 0), glyphs('mabel', 0)); assert.notEqual(glyphs('mabel', 0), glyphs('rook', 0)); assert.equal([...glyphs('x', 1)].length, 6);
});
test('every NPC line and name exists in both languages', () => {
  for (const l of ['en', 'it']) for (const k of allDialogueKeys()) assert.ok(STRINGS[l][k], `${l}.${k}`);
});

test('favour 1, the music box: ask, fetch, return, get the violet collar', () => {
  const s = market3(); assert.equal(s.hint(), 'hint.market.talk');
  assert.deepEqual(s.talkLines('mabel'), ['dlg.mabel.hi', 'dlg.mabel.ask']); assert.ok(types(s.act('talk', 'mabel')).includes('favourStart')); assert.equal(s.favours.musicbox, 'active');
  assert.equal(s.hint(), 'hint.musicbox.0'); assert.deepEqual(s.talkLines('mabel'), ['dlg.mabel.wait']);
  assert.ok(types(s.act('pick', 'musicbox')).includes('pick')); assert.equal(s.hint(), 'hint.musicbox.2'); assert.deepEqual(s.talkLines('mabel'), ['dlg.mabel.thanks']);
  const ev = s.act('talk', 'mabel'); assert.ok(types(ev).includes('favourDone')); assert.ok(ev.some((e) => e.type === 'collar' && e.id === 'violet'));
  assert.ok(!s.inv.has('musicbox')); assert.equal(s.favours.musicbox, 'done'); assert.equal(s.wardrobe.equipped, 'violet'); assert.deepEqual(s.talkLines('mabel'), ['dlg.mabel.done']);
  assert.deepEqual(types(s.act('talk', 'mabel')), ['talk'], 'nothing more to give');
});
test('favour 2, the jukebox: cable first, then plug, then tell Rook; the wrong order is told off nicely', () => {
  const s = market3(); assert.equal(s.act('use', 'jukebox')[0].key, 'jukebox.needCable');
  s.act('talk', 'rook'); assert.equal(s.hint(), 'hint.jukebox.0'); s.act('pick', 'cable'); assert.equal(s.hint(), 'hint.jukebox.1');
  assert.ok(types(s.act('use', 'jukebox')).includes('jukeOn')); assert.ok(s.flags.jukeOn); assert.ok(!s.inv.has('cable')); assert.equal(s.hint(), 'hint.jukebox.2');
  assert.equal(s.act('use', 'jukebox')[0].key, 'jukebox.playing');
  const ev = s.act('talk', 'rook'); assert.ok(ev.some((e) => e.type === 'collar' && e.id === 'mint')); assert.equal(s.favours.jukebox, 'done');
});
test('favour 3, the mural: paint, paint the wall, tell Pim', () => {
  const s = market3(); assert.equal(s.act('paint', 'mural')[0].key, 'mural.needPaint');
  s.act('talk', 'pim'); s.act('pick', 'paint'); assert.equal(s.hint(), 'hint.mural.1'); assert.ok(types(s.act('paint', 'mural')).includes('muralDone')); assert.equal(s.hint(), 'hint.mural.2');
  assert.equal(s.act('paint', 'mural')[0].key, 'mural.done'); assert.ok(s.act('talk', 'pim').some((e) => e.id === 'gold'));
});
test('doing a favour before being asked still works when you talk to the giver', () => {
  const s = market3(); s.act('pick', 'musicbox'); assert.deepEqual(s.talkLines('mabel'), ['dlg.mabel.hi', 'dlg.mabel.thanks']);
  const ev = s.act('talk', 'mabel'); assert.ok(types(ev).includes('favourDone')); assert.equal(s.favours.musicbox, 'done');
});
test('memories fill the journal; three buy the rose collar, four unlock the star collar; all done points to the arch', () => {
  const s = market3(); assert.equal(s.act('shop', 'shop')[0].key, 'shop.need');
  for (const id of ['mem1', 'mem2', 'mem3']) assert.ok(types(s.act('memory', id)).includes('memory'));
  assert.deepEqual(types(s.act('memory', 'mem1')), [], 'only once'); assert.equal(s.journal.count, 3);
  assert.ok(s.act('shop', 'shop').some((e) => e.type === 'collar' && e.id === 'rose')); assert.equal(s.act('shop', 'shop')[0].key, 'shop.have');
  assert.ok(s.act('memory', 'mem4').some((e) => e.type === 'collar' && e.id === 'star'));
  for (const f of ['mabel', 'rook', 'pim']) { s.act('talk', f); } s.favours.musicbox = s.favours.jukebox = s.favours.mural = 'done'; assert.equal(s.hint(), 'hint.market.go');
  assert.deepEqual(s.trigger('tunnel'), [{ type: 'chapter', to: 'undercroft' }]); assert.equal(s.chapter, 'undercroft');
});
test('collars: grant, equip, cycle and tint; unknown ones are rejected', () => {
  const w = createWardrobe(); assert.equal(w.color(), null); assert.ok(w.grant('gold')); assert.ok(!w.grant('gold')); assert.ok(!w.grant('nope')); assert.equal(w.equipped, 'gold'); assert.equal(w.color(), COLLARS.gold.color);
  w.grant('mint'); assert.equal(w.cycle(), null); assert.equal(w.cycle(), 'mint'); assert.equal(w.cycle(), 'gold'); assert.ok(!w.equip('rose')); assert.ok(w.equip(null));
  assert.equal(createWardrobe({ collars: ['mint'], equipped: 'gold' }).equipped, null, 'cannot wear what you do not own');
});
test('journal ignores unknown fragments and survives a save round trip together with an old M2 save', () => {
  const j = createJournal(['mem1', 'zzz']); assert.equal(j.count, 1); assert.ok(!j.add('zzz')); assert.ok(j.add('mem2'));
  const s = market3(); s.act('talk', 'mabel'); s.act('pick', 'musicbox'); s.act('talk', 'mabel'); s.act('memory', 'mem2'); s.wardrobe.grant('mint'); s.wardrobe.equip('mint');
  const mem = {}, io = { load: (k, d) => ({ ...d, ...(mem[k] || {}) }), store: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); return true; } };
  const sv = createSave({ io }); sv.write(s.snapshot(), { id: 'nap3', x: 1, y: 0, z: 2, heading: 0 });
  const r = createStory(createSave({ io }).data); assert.equal(r.favours.musicbox, 'done'); assert.ok(r.wardrobe.has('violet') && r.wardrobe.has('mint')); assert.equal(r.wardrobe.equipped, 'mint'); assert.deepEqual(r.journal.found, ['mem2']);
  const old = createStory({ chapter: 'alley', flags: { dotAwake: true }, items: ['fuse'], knocked: ['pot1'], picked: [] });         // an M2 save has none of the new fields
  assert.equal(old.favours.mural, 'new'); assert.deepEqual(old.wardrobe.owned, []); assert.equal(old.journal.count, 0); assert.ok(old.inv.has('fuse'));
});
test('story strings used by the new acts exist in both languages', () => {
  const keys = ['say.memory', 'jukebox.needCable', 'jukebox.on', 'jukebox.playing', 'mural.needPaint', 'mural.painted', 'mural.done', 'shop.need', 'shop.bought', 'shop.have', 'item.musicbox.got', 'item.cable.got', 'item.paint.got', 'hint.market.talk', 'hint.market.go', 'hint.undercroft', 'ch.undercroft', 'end.text2',
    ...['musicbox.0', 'musicbox.2', 'jukebox.0', 'jukebox.1', 'jukebox.2', 'mural.0', 'mural.1', 'mural.2'].map((k) => 'hint.' + k), ...Object.keys(COLLARS).flatMap((c) => [`collar.${c}`, `collar.${c}.got`]), ...['mem1', 'mem2', 'mem3', 'mem4'].flatMap((m) => [`mem.${m}.title`, `mem.${m}.text`])];
  for (const l of ['en', 'it']) for (const k of keys) assert.ok(STRINGS[l][k], `${l}.${k}`);
});
