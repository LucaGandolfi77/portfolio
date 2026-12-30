import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BAC_ZERO,
  BETA,
  DEFAULT_PROFILE,
  ETH,
  LEGAL_LIMIT,
  MAX_BAC,
  MIN_TBW,
  UA,
  aboveWindows,
  absorptionPerHour,
  bacAt,
  buildCurve,
  crossing,
  estimateVd,
  finalBelowAfter,
  firstBelowAfter,
  fullnessAt,
  grams,
  mealStrength,
  mealTauMin,
  model,
  normalizeLimit,
  normalizeProfile,
  peakInfo,
  profileErrors,
  selfTest,
  simulate,
  toMs,
  watsonTBW
} from '../js/model.js';

const BASE = Date.UTC(2026, 0, 15, 20, 0, 0);
const PROFILE = { sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium' };
const BEER_G = grams(330, 4.7);
const BEER = { food: false, grams: BEER_G, t: new Date(BASE) };
const beerAt = (h) => ({ food: false, grams: BEER_G, t: new Date(BASE + h * 3600000) });
const mealAt = (h, factor) => ({ food: true, foodFactor: factor, t: new Date(BASE + h * 3600000) });

test('model: constants and ethanol grams use correct units', () => {
  assert.equal(ETH, 0.789);
  assert.equal(UA, 12);
  assert.equal(LEGAL_LIMIT, 0.5);
  assert.equal(normalizeLimit(0), 0);
  assert.equal(normalizeLimit('0'), 0);
  assert.equal(normalizeLimit(0.8), 0.5);
  assert.ok(Math.abs(grams(330, 4.7) - 12.23739) < 0.001);
  assert.ok(Math.abs(grams(40, 40) - 12.624) < 0.001);
  assert.equal(grams(0, 40), 0);
  assert.equal(grams(-330, 40), 0);
  assert.equal(grams(330, 200), grams(330, 100));
  assert.equal(grams('x', 5), 0);
  assert.deepEqual(model.LEGAL_LIMIT, 0.5);
});

test('model: Watson TBW and volume of distribution are physically consistent', () => {
  const tbwMale = watsonTBW('male', 70, 175, 30);
  const tbwFemale = watsonTBW('female', 70, 175, 30);
  assert.ok(Math.abs(tbwMale - 41.92116) < 0.01);
  assert.ok(tbwFemale < tbwMale);
  const vd = estimateVd(PROFILE);
  assert.ok(Math.abs(vd - tbwMale / 0.8) < 1e-9);
  assert.ok(Math.abs(vd - 52.4) < 0.05);
  assert.ok(estimateVd({ ...PROFILE, sex: 'female' }) < vd);
  assert.ok(estimateVd({ ...PROFILE, age: 70 }) < vd, 'male age lowers TBW');
  assert.equal(estimateVd({ ...PROFILE, sex: 'female', age: 70 }), estimateVd({ ...PROFILE, sex: 'female', age: 20 }), 'female Watson has no age term');
  assert.ok(estimateVd({ ...PROFILE, weight: 90 }) > vd);
  assert.ok(estimateVd({ ...PROFILE, height: 190 }) > vd);
  assert.ok(estimateVd({ sex: 'female', weight: 35, height: 120, age: 80 }) >= MIN_TBW.female / 0.8, 'minimum TBW floor');
  assert.ok(estimateVd({ sex: 'male', weight: 30, height: 120, age: 100 }) >= MIN_TBW.male / 0.8);
  assert.deepEqual(normalizeProfile({ weight: 'bad', height: null, age: -1, sex: 'x' }), DEFAULT_PROFILE);
  assert.deepEqual(normalizeProfile({ weight: 82, height: 181, age: 34, sex: 'female', metab: 'fast' }), {
    sex: 'female', weight: 82, height: 181, age: 34, metab: 'fast'
  });
});

test('model: profile validation reports field error codes', () => {
  assert.deepEqual(profileErrors(PROFILE), {});
  const errors = profileErrors({ sex: 'other', weight: 20, height: 300, age: 17.5, metab: 'turbo' });
  assert.deepEqual(errors, { sex: 'invalid', weight: 'range', height: 'range', age: 'range', metab: 'invalid' });
  assert.equal(profileErrors({ sex: 'female', weight: 30, height: 120, age: 18, metab: 'slow' }).weight, undefined);
  assert.equal(profileErrors({ sex: 'male', weight: 250, height: 220, age: 110, metab: 'fast' }).age, undefined);
});

test('model: meal strength, tau and fullness are bounded', () => {
  assert.equal(mealStrength(1), 0);
  assert.equal(mealStrength(0.6), 1);
  assert.ok(Math.abs(mealStrength(0.9) - 0.25) < 1e-12);
  assert.equal(mealStrength(0.8), 0.5);
  assert.equal(mealStrength(0.5), 1, 'clamped to abundant');
  assert.equal(mealStrength(1.2), 0, 'clamped to empty');
  assert.equal(mealStrength('bad'), 0);
  assert.equal(mealTauMin(1), 60);
  assert.equal(mealTauMin(0.6), 180);
  assert.equal(fullnessAt(BASE, [mealAt(0, 0.6)]), 1);
  assert.equal(fullnessAt(BASE, [mealAt(1, 0.6)]), 0, 'future meal ignored');
  assert.equal(fullnessAt(BASE + 3600000, [mealAt(0, 0.6)]), Math.exp(-60 / 180));
  assert.ok(fullnessAt(BASE, [mealAt(0, 0.6), mealAt(0, 0.6), mealAt(0, 0.6)]) <= 1);
  assert.equal(absorptionPerHour(BASE, [mealAt(0, 0.6)]), 2);
  assert.equal(absorptionPerHour(BASE, []), 6);
  assert.ok(absorptionPerHour(BASE, [mealAt(0, 0.9)]) > 2 && absorptionPerHour(BASE, [mealAt(0, 0.9)]) < 6);
});

test('model: single drink curve peak, dilution bound, elimination and zero endpoints', () => {
  const sim = simulate([BEER], PROFILE);
  const curve = sim.curve;
  assert.equal(sim.vd, estimateVd(PROFILE));
  assert.equal(sim.beta, BETA.medium);
  assert.ok(Math.abs(sim.totalGrams - BEER_G) < 1e-9);
  assert.ok(curve.length > 100);
  const pk = peakInfo(curve);
  assert.ok(pk.bac > 0.14 && pk.bac < 0.24, `peak ${pk.bac}`);
  assert.ok(pk.bac <= BEER_G / sim.vd + 1e-9, 'cannot exceed instantaneous dilution');
  const tmaxMin = (pk.t.getTime() - BASE) / 60000;
  assert.ok(tmaxMin >= 15 && tmaxMin <= 40, `tmax ${tmaxMin}`);
  assert.ok(curve.every((c) => c.bac >= 0 && c.bac <= MAX_BAC));
  assert.equal(bacAt(curve, BASE - 1000), 0);
  assert.equal(bacAt(curve, BASE + 72 * 3600000), 0);
  assert.ok(toMs(curve[0].t) === BASE);
  const zero = finalBelowAfter(curve, 0.001, new Date(BASE));
  assert.ok(zero && (zero.getTime() - BASE) < 4 * 3600000);
  // Peak estimate should not be below the sampled maximum.
  const sampledMax = Math.max(...curve.map((c) => c.bac));
  assert.ok(pk.bac >= sampledMax - 1e-9);
});

test('model: elimination slope matches beta after absorption', () => {
  const curve = buildCurve([{ food: false, grams: 40, t: new Date(BASE) }], PROFILE);
  const slope = (bacAt(curve, BASE + 2 * 3600000) - bacAt(curve, BASE + 2.5 * 3600000)) / 0.5;
  assert.ok(Math.abs(slope - BETA.medium) < 0.01, `slope ${slope}`);
  const slow = buildCurve([{ food: false, grams: 40, t: new Date(BASE) }], { ...PROFILE, metab: 'slow' });
  const slowSlope = (bacAt(slow, BASE + 2.5 * 3600000) - bacAt(slow, BASE + 3.5 * 3600000));
  assert.ok(Math.abs(slowSlope - BETA.slow) < 0.01, `slow slope ${slowSlope}`);
  const fast = buildCurve([{ food: false, grams: 60, t: new Date(BASE) }], { ...PROFILE, metab: 'fast' });
  const fastSlope = (bacAt(fast, BASE + 1.5 * 3600000) - bacAt(fast, BASE + 2 * 3600000)) / 0.5;
  assert.ok(Math.abs(fastSlope - BETA.fast) < 0.01, `fast slope ${fastSlope}`);
});

test('model: meals lower and delay the peak without speeding elimination', () => {
  const empty = buildCurve([BEER], PROFILE);
  const pkEmpty = peakInfo(empty);
  const zeroEmpty = finalBelowAfter(empty, 0.001, new Date(BASE));
  const fed = buildCurve([BEER, mealAt(0, 0.6)], PROFILE);
  const pkFed = peakInfo(fed);
  const zeroFed = finalBelowAfter(fed, 0.001, new Date(BASE));
  assert.ok(pkFed.bac < pkEmpty.bac, 'meal lowers peak');
  assert.ok(pkFed.t > pkEmpty.t, 'meal delays peak');
  assert.ok(zeroFed >= zeroEmpty - 5 * 60000, 'meal never shortens sobriety');
  const snack = peakInfo(buildCurve([BEER, mealAt(0, 0.9)], PROFILE));
  assert.ok(snack.bac > pkFed.bac && snack.bac < pkEmpty.bac, 'lighter meal between empty and abundant');
  const late = buildCurve([BEER, mealAt(4, 0.6)], PROFILE);
  assert.ok(Math.abs(bacAt(late, BASE + 2 * 3600000) - bacAt(empty, BASE + 2 * 3600000)) < 1e-9, 'late meal no effect');
  const early = buildCurve([mealAt(-1, 0.6), BEER], PROFILE);
  assert.ok(Math.abs(peakInfo(early).bac - pkEmpty.bac) > 0.005, 'meal before the first drink matters');
  assert.ok(peakInfo(early).bac < pkEmpty.bac);
});

test('model: crossings, windows and future rounds', () => {
  const triple = [beerAt(0), beerAt(0), beerAt(0), beerAt(3), beerAt(3), beerAt(3)];
  const sim = simulate(triple, PROFILE);
  const curve = sim.curve;
  const firstDown = crossing(curve, 0.5);
  const afterFirst = firstBelowAfter(curve, 0.5, new Date(BASE));
  assert.ok(firstDown && afterFirst && firstDown.getTime() >= BASE);
  const laterDown = firstBelowAfter(curve, 0.5, new Date(BASE + 3.2 * 3600000));
  const finalDown = finalBelowAfter(curve, 0.5, new Date(BASE + 3.2 * 3600000));
  assert.ok(laterDown && finalDown && finalDown >= laterDown);
  const wins = aboveWindows(curve, 0.5, new Date(BASE));
  assert.equal(wins.length, 2);
  assert.ok(wins[1].start.getTime() >= wins[0].end.getTime());
  assert.ok(Math.abs(wins[1].end.getTime() - finalDown.getTime()) < 1, 'last window end matches final crossing');
  assert.equal(finalBelowAfter(curve, 5, new Date(BASE)), null, 'never exceeded level');
  // Future filter only returns windows ending after the reference time.
  const future = aboveWindows(curve, 0.5, new Date(BASE + 3.2 * 3600000));
  assert.equal(future.length, 1);
  assert.ok(future[0].end.getTime() > BASE + 3.2 * 3600000);
  assert.equal(firstBelowAfter(curve, 0.5, new Date(BASE + 99 * 3600000)), null);
});

test('model: future scheduled drinks and zero limit semantics', () => {
  const futureBeer = { food: false, grams: BEER_G, t: new Date(BASE + 4 * 3600000) };
  const future = [BEER, futureBeer, { ...futureBeer }, { ...futureBeer }];
  const curve = buildCurve(future, PROFILE);
  const now = new Date(BASE + 30 * 60000);
  const current = bacAt(curve, now);
  assert.ok(current > 0 && current < 0.5, `currently below limit (${current})`);
  const wins = aboveWindows(curve, 0.5, now);
  // Existing first window may already have ended before +2h; only future windows that end after now remain.
  assert.ok(wins.some((w) => w.start.getTime() > now.getTime()), 'future window detected');
  const firstFuture = wins.find((w) => w.start.getTime() > now.getTime());
  assert.ok(firstFuture && firstFuture.peak.bac >= 0.5);
  const zeroWins = aboveWindows(curve, 0, new Date(BASE));
  assert.equal(zeroWins.length, 2, 'zero limit marks each drinking episode above');
  assert.ok(zeroWins.every((w) => w.end instanceof Date && w.end.getTime() > w.start.getTime()));
  const pk = peakInfo(curve);
  assert.ok(pk.bac >= current);
});

test('model: simulation is event-aware and deterministic', () => {
  const t0 = BASE + 7000;
  const items = [
    { food: false, grams: 10, t: new Date(BASE) },
    { food: false, grams: 10, t: new Date(t0) }
  ];
  const a = simulate(items, PROFILE);
  const b = simulate(items, PROFILE);
  assert.deepEqual(a.curve.map((c) => [toMs(c.t), c.bac]), b.curve.map((c) => [toMs(c.t), c.bac]));
  const exact = a.curve.find((c) => toMs(c.t) === t0);
  assert.ok(exact, 'exact drink timestamp present in samples');
  const before = bacAt(a.curve, t0 - 1000);
  const after = bacAt(a.curve, t0 + 5000);
  assert.ok(before > 0 && after > before, 'alcohol is being absorbed before/after second drink');
  const coarse = simulate([BEER], PROFILE, { stepMs: 60000 });
  const fine = simulate([BEER], PROFILE, { stepMs: 15000 });
  assert.ok(coarse.curve.length < fine.curve.length);
  assert.ok(Math.abs(peakInfo(coarse.curve).bac - peakInfo(fine.curve).bac) < 0.01, 'peak stable across step sizes');
  const single = simulate([{ food: false, grams: 12, t: '2026-01-15T20:00:00Z' }], PROFILE);
  assert.ok(single.curve.length > 10);
  assert.equal(toMs(single.curve[0].t), Date.parse('2026-01-15T20:00:00Z'));
});

test('model: extreme doses, horizon and invalid input are handled safely', () => {
  const huge = simulate([{ food: false, grams: 2000, t: new Date(BASE) }], PROFILE);
  assert.equal(huge.capped, true);
  assert.ok(Math.max(...huge.curve.map((c) => c.bac)) <= MAX_BAC);
  const absurd = simulate([{ food: false, grams: 1e9, t: new Date(BASE) }], PROFILE);
  assert.equal(absurd.capped, true);
  assert.ok(absurd.horizonReached, 'still above horizon after 72 h');
  assert.equal(bacAt(absurd.curve, BASE + 73 * 3600000), 0, 'bacAt outside curve is zero');
  const empty = simulate([], PROFILE);
  assert.equal(empty.curve.length, 0);
  assert.equal(empty.totalGrams, 0);
  const foodOnly = simulate([mealAt(0, 0.6)], PROFILE);
  assert.equal(foodOnly.curve.length, 0);
  const bad = simulate([null, { food: false, grams: -1, t: BASE }, { food: false, grams: 10, t: 'nope' }, { food: true, t: 'x' }], PROFILE);
  assert.equal(bad.curve.length, 0);
  const noProfile = simulate([BEER], null);
  assert.ok(noProfile.curve.length > 10, 'reference profile fallback');
  const badTime = simulate([{ food: false, grams: 10, t: new Date(BASE) }, { food: false, grams: 5, t: 'bad' }], PROFILE);
  assert.ok(Math.abs(badTime.totalGrams - 10) < 1e-9);
  // A far-future second drink shrinks the step instead of exhausting memory.
  const distant = simulate([BEER, { food: false, grams: BEER_G, t: new Date(BASE + 30 * 24 * 3600000) }], PROFILE);
  assert.ok(distant.curve.length <= 20050, `points ${distant.curve.length}`);
});

test('model: peak refinement works on synthetic non-uniform samples', () => {
  const c = [
    { t: new Date(BASE), bac: 0 },
    { t: new Date(BASE + 60000), bac: 0.1 },
    { t: new Date(BASE + 180000), bac: 0.3 },
    { t: new Date(BASE + 240000), bac: 0.2 },
    { t: new Date(BASE + 300000), bac: 0.05 }
  ];
  const pk = peakInfo(c);
  assert.ok(pk.bac > 0.3, 'refined above sampled max');
  assert.ok(pk.t.getTime() > BASE + 60000 && pk.t.getTime() < BASE + 240000);
  assert.equal(peakInfo([]), null);
  const flat = [{ t: new Date(BASE), bac: 0.02 }, { t: new Date(BASE + 60000), bac: 0.02 }];
  assert.equal(peakInfo(flat).bac, 0.02);
});

test('model: self-test suite is complete and passes', () => {
  const out = selfTest();
  assert.ok(out.length >= 25);
  assert.deepEqual(out.filter((x) => !x.pass), []);
  assert.equal(BAC_ZERO, 0.005);
});
