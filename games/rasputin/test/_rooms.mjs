import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js'; import { Bot, play } from './_bot.mjs'; import { PLACES } from '../src/data/places.js'; import { newRun } from '../src/app/run.js';
const UP = [{}, { olga: 1, salute: 1 }, { olga: 1, samovar: 1, salute: 1, brace: 1 }, { olga: 2, samovar: 1, salute: 2, brace: 1 }, { olga: 2, samovar: 2, salute: 2, brace: 2, caldaia: 1 }];
export function rooms(id) {
  const pi = PLACES.findIndex((p) => p.id === id), P = PLACES[pi];
  P.zones.forEach((z, zone) => test(`${id}, ${z.id}: can be won, and never gets stuck`, () => { let won = 0; for (const seed of [11, 23, 37]) { const S = new Sim({ place: id, zone, run: { ...newRun('normale'), up: UP[pi], depth: pi, place: pi }, seed }), o = play(S, new Bot(S, { seed })); assert.ok(!o.stuck, o.stuck); assert.ok(S.over || S.done, 'the room must end'); won += S.over ? 0 : 1; } assert.ok(won >= 2, `won ${won} of 3`); }));
  test(`${id}: from the first step to the last blow without leaving`, () => { let ok = false; for (const seed of [5, 9, 14, 21]) { const S = new Sim({ place: id, zone: 0, run: { ...newRun('facile'), up: UP[pi], depth: pi, place: pi }, seed }), o = play(S, new Bot(S, { seed }), 900); assert.ok(!o.stuck, o.stuck); if (o.win) { assert.equal(S.zi, 3); ok = true; break; } } assert.ok(ok); });
  test(`${id}: nothing blocks the way in or the props`, () => { P.zones.forEach((z, zone) => { const S = new Sim({ place: id, zone, run: newRun(), seed: 1 }); assert.ok(S.walkable(S.p.x, S.p.z, S.p.r) && !S.solid(S.p.x, S.p.z, 0.3), z.id); for (const [k, x, zz] of z.props) assert.ok(S.walkable(x, zz, 0.3) && !S.solid(x, zz, 0.2), `${z.id} ${k} ${x},${zz}`); }); });
}
