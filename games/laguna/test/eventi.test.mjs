// Things that happen by themselves, and the small jobs inside the missions.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { Bot } from './bot.mjs'; import * as W from '../src/sim/world.js'; import { migrate } from '../src/sim/save.js';
import { EVENTS, EVENT_SPOTS as SPOTS } from '../src/data/events.js'; import { QUESTS, SUBS } from '../src/data/quests.js'; import { PEOPLE } from '../src/data/people.js'; import { MATERIALS } from '../src/data/items.js'; import { STEPS } from '../src/data/story.js'; import { FEAST_DAY } from '../src/sim/calendar.js'; import { T } from '../src/app/i18n.js';
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.3.json', import.meta.url))), load = (k = 'finita') => { const d = migrate(structuredClone(F[k])); return new Sim(d.seed, d); };
const KEYS = Object.keys(EVENTS), again = (s) => new Sim(s.s.seed, JSON.parse(JSON.stringify(s.save())));
/** Brings a game to the moment in which the wanted event begins, through the ordinary bells. */
const bring = (k, l = 1) => { const s = load(); s.turn(s.s.level === l ? (l + 1) % 3 : l); s.turn(l); /* the player's own choice, which no event may change */ while (s.s.phase !== 3 || (s.s.day + 1) % FEAST_DAY === 0) s.wait(); if (EVENTS[k].seasons) s.s.season = EVENTS[k].seasons[0]; s.s.ev = null; s.rng.chance = () => true; s.drawEvent = () => k; s.wait(); assert.equal(s.s.ev?.id, k); const log = s.drain().filter((e) => e.type === 'event'); while (!s.s.ev.on) { s.wait(); log.push(...s.drain().filter((e) => e.type === 'event')); } delete s.rng.chance; delete s.drawEvent; return { s, log }; };

test('every event is complete and written in both languages', () => {
  assert.equal(KEYS.length, 8); for (const k of KEYS) { const E = EVENTS[k]; for (const o of [E, E.do]) assert.ok(o.it && o.en, k); for (const p of [E.open, E.done, E.end, ...(E.at > 0 ? [E.warn] : [])]) assert.ok(p?.[0] && p?.[1], k); assert.ok(PEOPLE[E.who], k); assert.ok(E.list.length === 3 || E.list.length === 4, k); assert.ok(E.cine.length > 1 && E.cine.every((q) => q.length === 6 && q.every(Number.isFinite)), k); assert.ok(T.weather[E.sky], `${k} sky ${E.sky}`); }
  for (const [k, P] of Object.entries(SPOTS)) { assert.ok(P.it && P.en, k); assert.ok(T.verbs[P.verb], `${k} verb ${P.verb}`); }
});
test('everything an event asks for can be reached at each of the three waters', () => {
  for (const l of [0, 1, 2]) { const f = W.flood(W.nearestOpen(...W.PLACES.casa, l), l); for (const [k, P] of Object.entries(SPOTS)) assert.ok(f.some((v, c) => v && Math.hypot(W.cellX(c) - P.x, W.cellZ(c) - P.z) < 1.6), `${k} at ${l}`); }
});
for (const [i, k] of KEYS.entries()) test(`${k}: begins, is saved half way, goes on, ends`, () => {
  const l = SPOTS[EVENTS[k].list[0]].levels ? 1 + i % 2 : i % 3; /* boats need water */ let { s, log } = bring(k, l); assert.equal(s.s.level, l); assert.equal(s.eventNow(), k); assert.equal(s.s.weather, EVENTS[k].sky); assert.equal(log.filter((e) => e.state === 'on' && e.first).length, 1); if (EVENTS[k].at > 0) assert.ok(log.some((e) => e.state === 'warn')); const level = s.s.level, knots = s.s.knots;
  const does = (id) => { const b = new Bot(s); assert.ok(b.use('spot', id, SPOTS[id].x, SPOTS[id].z), id); return b; };
  s.s.t = 0; does(EVENTS[k].list[0]); s = again(s); assert.equal(s.eventNow(), k); assert.equal(s.eventLeft().length, EVENTS[k].list.length - 1); assert.equal(s.s.weather, EVENTS[k].sky); assert.equal(s.s.level, level, 'the water is the player\'s');
  for (const id of s.eventLeft()) { s.s.t = 0; does(id); } assert.equal(s.eventLeft().length, 0); assert.equal(s.s.evs[k].done, 1); assert.ok(s.s.knots >= knots + 2); s = again(s); assert.equal(s.eventLeft().length, 0); s.drain();
  s.wait(); const E = s.drain().filter((e) => e.type === 'event' && e.id === k); assert.deepEqual(E.map((e) => e.state), ['end']); assert.equal(s.eventNow(), null); assert.ok(!['temporale', 'neve'].includes(s.s.weather)); assert.equal(!!s.rainbow, k === 'temporale' && s.s.phase < 3);
});
test('sleeping through an event ends it, and nothing is lost', () => { for (const k of KEYS) { const { s } = bring(k), knots = s.s.knots; s.sleep(); s.drain(); assert.notEqual(s.eventNow() === k && s.s.evs[k].n === 1, true, k); assert.ok(s.s.knots >= knots); assert.equal(s.s.evs[k].done, 0); s.wait(); } });
test('they never come in the opening steps nor on feast days, and all of them come round', () => {
  const n = new Sim(5); for (let i = 0; i < 40; i++) { n.wait(); assert.equal(n.s.ev ?? null, null); assert.ok(!['temporale', 'neve'].includes(n.s.weather)); }
  for (const seed of [1, 2, 3]) { const s = load(); s.rng = new Sim(seed).rng; const seen = {}; let days = 0, on = 0; for (let i = 0; i < 4 * 120; i++) { s.wait(); s.drain(); if (s.s.phase === 0) days++; const k = s.eventNow(); if (k) { on++; seen[k] = (seen[k] || 0) + 1; assert.notEqual(s.s.day % FEAST_DAY, 0); assert.equal(s.feastNow(), null); if (EVENTS[k].seasons) assert.ok(EVENTS[k].seasons.includes(s.s.season)); } } assert.deepEqual(Object.keys(seen).sort(), [...KEYS].sort()); assert.ok(on > days * 0.25 && on < days * 0.7, `${on} in ${days}`); }
});
test('the first one ever is the thunderstorm', () => { for (const seed of [1, 2, 3, 4]) { const s = new Sim(seed); s.s.step = STEPS.indexOf('bottiglie'); let k = null; for (let i = 0; i < 60 && !k; i++) { s.wait(); k = s.s.ev?.id || null; } assert.equal(k, 'temporale'); } });
test('small jobs open by themselves, are optional, and never hold a mission back', () => {
  assert.ok(Object.values(SUBS).flat().length >= 6); for (const [id, L] of Object.entries(SUBS)) for (const k of L) assert.equal(QUESTS[k].sub, id);
  const s = new Sim(2), b = new Bot(s).story(); for (let n = 0; n < 40; n++) { const id = s.offered()[0]; if (!id) break; b.quest(id); }
  const main = Object.keys(QUESTS).filter((k) => !QUESTS[k].sub); assert.deepEqual(main.filter((k) => !s.questDone(k)), []); const left = s.active(); assert.ok(left.length && left.every((k) => QUESTS[k].sub), 'small jobs stay open'); for (const k of left) b.quest(k); assert.deepEqual(Object.keys(QUESTS).filter((k) => !s.questDone(k)), []);
});
