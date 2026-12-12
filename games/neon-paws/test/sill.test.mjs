import test from 'node:test';
import assert from 'node:assert/strict';
import { POTS, KINDS, SEEDS_AT, STAGE_AT, WATER_GAP, WATER_BONUS, emptySill, cleanSill, totalPicked, kindsPicked, seedsOwned, grown, stageOf, untilNext, plant, canWater, water, pick, minutesText } from '../js/sill.js';
import { potArt, vaseArt } from '../js/sillart.js';
import { furnitureOwned } from '../js/extras.js';
import { wordsOwned } from '../js/poetry.js';
import { PIECE_IDS } from '../js/nookart.js';
import { STRINGS } from '../js/strings.js';

const MIN = 60000, T0 = 1_800_000_000_000;
test('strings and drawings exist for every flower and stage, in both languages', () => {
  for (const l of ['en', 'it']) { for (const k of KINDS) assert.ok(STRINGS[l]['sill.kind.' + k], `${l} ${k}`); for (const s of ['seed', 'sprout', 'bud', 'bloom']) assert.ok(STRINGS[l]['sill.stage.' + s]); for (const k of ['sill.title', 'sill.intro', 'sill.open', 'sill.help', 'sill.empty', 'sill.pick', 'sill.plantwhat', 'sill.seed', 'sill.bloom', 'sill.pickit', 'sill.picked', 'sill.growing', 'sill.next', 'sill.water', 'sill.wet', 'sill.count', 'sill.first', 'furn.vase']) assert.ok(STRINGS[l][k], `${l} ${k}`); }
  for (const k of KINDS) for (let st = -1; st <= 3; st++) { const svg = potArt(k, st); assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && !svg.includes('NaN') && !svg.includes('undefined'), `${k} ${st}`); }
  assert.ok(vaseArt(50, 90).startsWith('<g>') && PIECE_IDS.includes('vase'));
});
test('growth follows real time and watering, never goes back, and a clock set backwards counts as just planted', () => {
  const p = plant(emptySill(), 0, 'daisy', T0).sill.pots[0];
  assert.equal(stageOf(p, T0), 0); assert.equal(stageOf(p, T0 + 9 * MIN), 0); assert.equal(stageOf(p, T0 + 10 * MIN), 1); assert.equal(stageOf(p, T0 + 60 * MIN), 2); assert.equal(stageOf(p, T0 + 180 * MIN), 3); assert.equal(stageOf(p, T0 + 9999 * MIN), 3);
  assert.equal(stageOf(p, T0 - 5 * MIN), 0, 'clock set back'); assert.equal(grown(p, T0 - 5 * MIN), 0); assert.equal(stageOf(null), -1);
  assert.equal(untilNext(p, T0), 10 * MIN); assert.equal(untilNext(p, T0 + 200 * MIN), 0); assert.equal(minutesText(90 * MIN), '1 h 30 min'); assert.equal(minutesText(10 * MIN), '10 min'); assert.equal(minutesText(60 * MIN), '1 h');
  assert.deepEqual(STAGE_AT.length, 4);
});
test('watering: once every half hour, helps a little, and not once it is in bloom', () => {
  let s = plant(emptySill(), 1, 'daisy', T0).sill; assert.ok(canWater(s.pots[1], T0));
  const w = water(s, 1, T0 + 5 * MIN); assert.ok(w.ok && w.sill.pots[1].w === 1); assert.equal(grown(w.sill.pots[1], T0 + 5 * MIN), 5 * MIN + WATER_BONUS);
  assert.ok(!water(w.sill, 1, T0 + 20 * MIN).ok, 'too soon'); assert.ok(water(w.sill, 1, T0 + 5 * MIN + WATER_GAP).ok);
  assert.ok(!water(s, 0, T0).ok, 'empty pot'); assert.ok(!canWater(s.pots[1], T0 + 300 * MIN), 'in bloom'); assert.equal(s.pots[1].w, 0, 'never mutates');
});
test('planting and picking: owned seeds only, empty pots only, a pick counts, empties the pot and unlocks more seeds', () => {
  assert.deepEqual(seedsOwned(emptySill()), ['daisy']); assert.ok(!plant(emptySill(), 0, 'tulip', T0).ok); assert.ok(!plant(emptySill(), 9, 'daisy', T0).ok);
  let s = plant(emptySill(), 0, 'daisy', T0).sill; assert.ok(!plant(s, 0, 'daisy', T0).ok, 'pot taken');
  assert.ok(!pick(s, 0, T0 + 30 * MIN).ok, 'not in bloom'); const r = pick(s, 0, T0 + 200 * MIN); assert.ok(r.ok && r.first && r.kind === 'daisy' && r.sill.pots[0] === null && r.sill.picked.daisy === 1);
  assert.deepEqual(seedsOwned(r.sill), ['daisy', 'lavender']); const again = plant(r.sill, 0, 'daisy', T0 + 300 * MIN).sill; assert.ok(!pick(again, 0, T0 + 600 * MIN).first, 'second daisy is not a first');
  assert.deepEqual(seedsOwned({ picked: { daisy: 10 } }), KINDS); assert.equal(kindsPicked({ picked: { daisy: 2, mint: 1 } }), 2); assert.equal(totalPicked({ picked: { daisy: 2, mint: 1 } }), 3); assert.equal(SEEDS_AT.tulip, 10); assert.equal(POTS, 4);
});
test('the sill is repaired from storage, and three flowers bring a vase and two words', () => {
  const c = cleanSill({ pots: [{ k: 'daisy', t: -5, w: 1e9, lw: 'x' }, { k: 'cactus', t: 1 }, 'x', null, { k: 'mint', t: 1 }], picked: { daisy: 2.7, ghost: 4, tulip: -1, mint: 'a' } });
  assert.equal(c.pots.length, POTS); assert.deepEqual(c.pots[0], { k: 'daisy', t: 0, w: 50, lw: 0 }); assert.equal(c.pots[1], null); assert.equal(c.pots[3], null); assert.deepEqual(c.picked, { daisy: 2 });
  assert.deepEqual(cleanSill(null), emptySill()); assert.deepEqual(cleanSill('x').pots, Array(POTS).fill(null));
  assert.ok(!furnitureOwned({}, { picks: 2 }).includes('vase') && furnitureOwned({}, { picks: 3 }).includes('vase')); assert.ok(!wordsOwned({ picks: 2 }).includes('petal') && wordsOwned({ picks: 3 }).includes('petal'));
});
