// Games begun with the published 0.2 (0.3, 0.4), which could hold many more missions at once, go on in this version.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { KEY, read } from '../src/sim/save.js'; import * as Backup from '../src/sim/backup.js'; import { Bot } from './bot.mjs'; import { QUESTS } from '../src/data/quests.js';
const big = (q) => Object.fromEntries(Object.entries(q).filter(([k]) => !QUESTS[k].sub)); // small jobs came with 0.4 and open by themselves
const of = (v) => JSON.parse(fs.readFileSync(new URL(`./fixtures/saves-${v}.json`, import.meta.url))), ALL = Object.fromEntries((process.env.SAVES || '0.2,0.3,0.4').split(',').flatMap((v) => Object.entries(of(v)).map(([k, d]) => [`${v} ${k}`, d])));
const viaStore = (d) => { const m = new Map([[KEY, JSON.stringify(d)]]); return read({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }); }, viaFile = (d) => Backup.open(Backup.pack(d)).save;
for (const [name, old] of Object.entries(ALL)) for (const [how, load] of [['stored', viaStore], ['copied', viaFile]]) test(`game ${name}, ${how}`, () => {
  const d = load(structuredClone(old)); assert.ok(d); const s = new Sim(old.seed, d), b = new Bot(s), at = JSON.parse(JSON.stringify(s.save()));
  for (const k of ['day', 'phase', 'level', 'knots', 'step', 'inv', 'arcs', 'bottles', 'journal', 'errands', 'q', 'docks']) assert.deepEqual(k === 'q' ? big(at.q) : at[k], k === 'q' ? big(old.q) : old[k], k);
  const live = (t) => (old.q[t] && !old.q[t].end ? t : null); assert.equal(live(at.track), live(old.track)); // the 'piena' fixture follows a mission that was never begun: a copy drops it
  assert.equal(at.placed.length, old.placed.length); assert.equal(s.active().filter((k) => !QUESTS[k].sub).length, Object.values(old.q).filter((q) => !q.end).length);
  if (s.step !== 'dopo') b.letters(); assert.equal(s.step, 'dopo'); for (const id of s.active()) if (!s.questDone(id)) b.quest(id, 'faro'); b.all('faro');
  assert.equal(s.active().length + s.offered().length, 0); assert.deepEqual(Object.keys(QUESTS).filter((k) => !QUESTS[k].sub && !s.questDone(k)), []); assert.ok(s.feastToday !== undefined);
});
