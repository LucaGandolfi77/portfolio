// Games begun with the published 0.2, which could hold many more missions at once, go on in this version.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { KEY, read } from '../src/sim/save.js'; import * as Backup from '../src/sim/backup.js'; import { Bot } from './bot.mjs';
const ALL = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.2.json', import.meta.url)));
const viaStore = (d) => { const m = new Map([[KEY, JSON.stringify(d)]]); return read({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }); }, viaFile = (d) => Backup.open(Backup.pack(d)).save;
for (const [name, old] of Object.entries(ALL)) for (const [how, load] of [['stored', viaStore], ['copied', viaFile]]) test(`0.2 game "${name}", ${how}`, () => {
  const d = load(structuredClone(old)); assert.ok(d); const s = new Sim(old.seed, d), b = new Bot(s), at = JSON.parse(JSON.stringify(s.save()));
  for (const k of ['day', 'phase', 'level', 'knots', 'step', 'inv', 'arcs', 'bottles', 'journal', 'errands', 'q', 'docks']) assert.deepEqual(at[k], old[k], k);
  assert.equal(at.track ?? null, old.track ?? null); assert.equal(at.placed.length, old.placed.length); assert.equal(s.active().length, Object.values(old.q).filter((q) => !q.end).length);
  if (s.step !== 'dopo') b.letters(); assert.equal(s.step, 'dopo'); for (const id of s.active()) b.quest(id, 'faro'); b.all('faro');
  assert.equal(s.active().length + s.offered().length, 0); assert.equal(Object.values(s.s.q).filter((q) => q.end).length, 16); assert.ok(s.feastToday !== undefined);
});
