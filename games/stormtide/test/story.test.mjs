import test from 'node:test';
import assert from 'node:assert/strict';
import { createStory, step, objective, nearNpc, talkTo, finishTalk, newProgress, cleanProgress, partyAt, stepOf, npcsFor, snapshotProgress } from '../src/story/sim.js';
import { CHAPTERS, SIDE, NPCS, REGIONS, FILMS, CAMPS, regionAt, isOpen } from '../src/story/data.js';
import TEXT from '../src/story/text.js';

test('the script is complete in both languages', () => {
  for (const [lang, t] of Object.entries(TEXT)) {
    assert.equal(t.chapters.length, CHAPTERS.length);
    CHAPTERS.forEach((c, i) => assert.equal(t.steps[i].length, c.steps.length, `${lang} chapter ${c.n}`));
    for (const [id, shots] of Object.entries(FILMS)) assert.equal(t.films[id]?.length, shots.length, `${lang} film ${id}`);
    for (const c of CHAPTERS) for (const s of c.steps) if (s.type === 'talk') assert.ok(t.talks[s.npc], `${lang} talk ${s.npc}`);
    for (const q of SIDE) assert.ok(t.quests[q.id]?.ask && t.quests[q.id].thanks, `${lang} ${q.id}`);
    for (const n of NPCS) assert.ok(t.npcs[n.crew || n.id], `${lang} ${n.id}`);
    for (const r of REGIONS) assert.ok(t.regions[r.id]);
  }
});

test('every goal, person and camp stands in a land that is open when needed', () => {
  const ok = (x, y, ch, what) => assert.ok(isOpen(regionAt(x, y), ch), `${what} at ${x},${y} in chapter ${ch}`);
  for (const c of CHAPTERS) for (const s of c.steps) {
    if (s.type === 'talk') { const n = NPCS.find(x => x.id === s.npc); ok(n.x, n.y, c.n, s.npc); assert.ok(n.from <= c.n && (n.to ?? 99) >= c.n, s.npc); }
    else if (s.type === 'gather') s.points.forEach(([x, y]) => ok(x, y, c.n, s.item));
    else ok(s.x, s.y, c.n, s.type);
  }
  for (const q of SIDE) {
    const n = NPCS.find(x => x.id === q.npc);
    q.points?.forEach(([x, y]) => ok(x, y, n.from, q.id));
    if (q.types) assert.ok(CAMPS.some(c => isOpen(regionAt(c.x, c.y), n.from) && c.types.some(t => q.types.includes(t) || q.types.includes(t))), q.id);
  }
});

test('closed lands cannot be entered', () => {
  const m = createStory({});
  m.player.x = -37; m.player.y = 70;
  for (let k = 0; k < 240; k++) step(m, { x: 1, y: 0 });
  assert.ok(m.player.x < -35);
});

test('a damaged save is repaired', () => {
  assert.equal(cleanProgress(null), null);
  const p = cleanProgress({ chapter: 99, step: -3, items: ['nope', 'boots'], side: { shells: { got: [0, 0, 50] }, x: 1 } });
  assert.equal(p.chapter, CHAPTERS.length);
  assert.deepEqual(p.items, ['boots']);
  assert.deepEqual(p.side.shells.got, [0]);
});

/* walks the whole story: goes to each goal, talks, fights; cannot die */
function playThrough(godmode) {
  const m = createStory({}), seen = [];
  let falls = 0, ticks = 0;
  const limit = 60 * 60 * 60;
  while (!m.progress.done && ticks++ < limit) {
    const me = m.player, s = stepOf(m.progress), o = objective(m);
    if (godmode) { me.hp = me.maxHp; me.dead = false; }
    const foe = m.units.filter(u => u.kind === 'foe' && Math.hypot(u.x - me.x, u.y - me.y) < 7)[0];
    let tx = o.x, ty = o.y, stop = 0.8;
    if (foe && (s.type === 'kill' || s.type === 'boss')) { tx = foe.x; ty = foe.y; stop = 1.4 + foe.radius; }
    const d = Math.hypot(tx - me.x, ty - me.y);
    step(m, { x: d > stop ? (tx - me.x) / d : 0, y: d > stop ? (ty - me.y) / d : 0, cast: ticks % 45 === 0 ? 1 << ((ticks / 45) % 4) : 0 });
    if (s.type === 'talk') { const n = nearNpc(m); if (n && talkTo(m, n).kind === 'main') finishTalk(m, talkTo(m, n)); }
    for (const e of m.events) {
      if (e.type === 'fallen') falls++;
      if (e.type === 'chapter') seen.push(`${e.n}@${(ticks / 3600).toFixed(1)}m lv${me.level}`);
    }
    m.events.length = 0; m.fx.length = 0;
  }
  return { m, seen, falls, minutes: ticks / 3600 };
}

test('the whole story can be finished', () => {
  const { m, seen, minutes } = playThrough(true);
  console.log(`  story: ${minutes.toFixed(1)} min, ${seen.join(', ')}, stuck at ${m.progress.chapter}.${m.progress.step}`);
  assert.ok(m.progress.done, `stuck at chapter ${m.progress.chapter} step ${m.progress.step}`);
  assert.deepEqual(partyAt(m.progress), ['kenji', 'pip', 'sable']);
  assert.ok(npcsFor(m.progress).length > 0);
  assert.equal(cleanProgress(snapshotProgress(m)).done, true);
});

test('a side quest is taken, done and paid', () => {
  const m = createStory({}), granny = NPCS.find(n => n.id === 'nonna');
  m.player.x = granny.x; m.player.y = granny.y;
  const ask = talkTo(m, nearNpc(m));
  assert.equal(ask.kind, 'ask');
  finishTalk(m, ask);
  for (const [x, y] of SIDE.find(q => q.id === 'shells').points) { m.player.x = x; m.player.y = y; m.player.hp = m.player.maxHp; step(m, { x: 0, y: 0 }); }
  m.player.x = granny.x; m.player.y = granny.y;
  const thanks = talkTo(m, granny), gold = m.player.gold;
  assert.equal(thanks.kind, 'thanks');
  finishTalk(m, thanks);
  assert.ok(m.player.gold >= gold + 120);
  assert.equal(talkTo(m, granny).kind, 'chat');
});

export { playThrough };
