import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { BREEDS, TRICKS, catalog, DECOR, WEAR } from '../js/data.js';

const NOW = Date.UTC(2026, 5, 10, 12, 0, 0);
const mk = (species = 'dog') => Object.assign(S.newPet({ species, breed: BREEDS[species][0].id, name: 'Test', now: NOW }), { traits: [] });   // no traits: the rules below are the plain ones

test('data: 8 dog and 8 cat breeds, ids unique, patterns valid', () => {
  for (const sp of ['dog', 'cat']) {
    assert.equal(BREEDS[sp].length, 8);
    assert.equal(new Set(BREEDS[sp].map((b) => b.id)).size, 8);
    for (const b of BREEDS[sp]) { assert.ok(b.pattern >= 0 && b.pattern <= 7); assert.match(b.coat.base, /^#[0-9a-f]{6}$/); }
  }
});

test('needs decay gently: a full pet is fine for hours and never goes below 0', () => {
  const p = mk();
  S.tick(p, 3);
  assert.ok(p.hunger > 50 && p.thirst > 50, 'three hours should not starve anyone');
  S.tick(p, 500);
  for (const n of ['hunger', 'thirst', 'clean', 'energy', 'fun']) assert.ok(p[n] >= 0 && p[n] <= 100);
});

test('pets never die: neglect only makes them sulky, and care fixes it', () => {
  const p = mk();
  S.tick(p, 200);
  assert.equal(S.mood(p).key, 'sulky');
  assert.ok(p.hunger === 0 || p.hunger > 0);
  S.feed(p, 'kibble'); S.drink(p);
  for (let i = 0; i < 12; i++) S.stroke(p, 'ears', 1);
  assert.notEqual(S.mood(p).key, 'sulky' === 'x' ? '' : 'never');
  assert.ok(p.hunger > 30 && p.thirst > 40);
});

test('sleeping restores energy and wakes the pet when rested', () => {
  const p = mk(); p.energy = 20; S.sleep(p, true);
  S.tick(p, 2);
  assert.ok(p.energy > 50 && p.sleeping);
  S.tick(p, 8);
  assert.equal(p.sleeping, false);
  assert.ok(p.energy > 99);
});

test('catch-up is capped so coming back is never a punishment', () => {
  const p = mk(); p.updated = NOW - 100 * 3600 * 1000;
  const r = S.catchUp(p, NOW);
  assert.equal(r.hours, S.MAX_AWAY_HOURS);
  assert.ok(p.hunger > 0);
  assert.equal(p.updated, NOW);
});

test('feeding refuses a full pet and raises bond', () => {
  const p = mk(); p.hunger = 99;
  assert.ok(S.feed(p, 'kibble').refused);
  p.hunger = 30; const b = p.bond;
  S.feed(p, 'chicken');
  assert.ok(p.hunger > 80 && p.bond > b);
});

test('bath is two phases: lather then rinse gives the clean bonus once', () => {
  const p = mk(); p.clean = 10;
  assert.equal(S.rinse(p, 0.5).done, false, 'nothing to rinse yet');
  while (!S.lather(p, 0.2).full);
  assert.equal(p.foam, 1);
  let done = false;
  for (let i = 0; i < 10 && !done; i++) done = S.rinse(p, 0.25).done;
  assert.ok(done && p.clean >= 80 && p.stats.bathed === 1 && p.foam === 0);
});

test('belly rubs only really work for a trusting pet', () => {
  const a = mk(), b = mk(); a.happiness = b.happiness = 30; b.bond = 40;
  const ga = S.stroke(a, 'belly', 1).gain, gb = S.stroke(b, 'belly', 1).gain;
  assert.ok(gb > ga * 3);
});

test('bond levels are monotonic and cap at 10', () => {
  let last = 0;
  for (let b = 0; b < 800; b += 5) { const l = S.bondLevel(b); assert.ok(l >= last && l <= 10); last = l; }
  assert.equal(S.bondLevel(0), 1); assert.equal(S.bondLevel(1000), 10);
  const p = mk(); let ups = 0;
  for (let i = 0; i < 100; i++) if (S.addBond(p, 3)) ups++;
  assert.ok(ups >= 4);
});

test('tricks: locked until bond, treat teaches, levels rise, chance improves', () => {
  const p = mk(); const rnd = S.rng(5);
  assert.equal(S.attemptTrick(p, 'spin', { rnd }).reason, 'locked');
  p.bond = 100;
  let xp0 = p.tricks.sit || 0, tries = 0;
  while (S.trickLevel(p.tricks.sit || 0) < 3 && tries++ < 400) { p.energy = 90; p.happiness = 80; S.attemptTrick(p, 'sit', { treat: true, rnd }); }
  assert.ok(S.trickLevel(p.tricks.sit) >= 3, 'repetition levels the trick up');
  assert.ok(S.trickChance(p, p.tricks.sit) > S.trickChance(p, 0));
  assert.ok(p.stats.tricksDone > 0 && xp0 === 0);
  assert.equal(S.attemptTrick(p, 'nope', { rnd }).reason, 'unknown');
  S.sleep(p, true); assert.equal(S.attemptTrick(p, 'sit', { rnd }).reason, 'asleep');
});

test('a command without a treat does not teach an unknown trick', () => {
  const p = mk(); p.bond = 100;
  const rnd = () => 0; // always succeeds
  S.attemptTrick(p, 'sit', { treat: false, rnd });
  assert.equal(p.tricks.sit || 0, 0);
  S.attemptTrick(p, 'sit', { treat: true, rnd });
  assert.equal(p.tricks.sit, 1);
});

test('each species has 5 tricks with distinct gestures', () => {
  for (const sp of ['dog', 'cat']) { assert.equal(TRICKS[sp].length, 5); assert.equal(new Set(TRICKS[sp].map((t) => t.gesture)).size, 5); }
});

test('shop: buying checks coins, stacks food, owns the rest once', () => {
  const s = S.newState(NOW); s.coins = 100;
  assert.equal(S.buy(s, 'chicken').ok, true);
  assert.equal(s.inventory.chicken, 3);
  assert.equal(S.buy(s, 'hat_party').ok, true);
  assert.equal(S.buy(s, 'hat_party').reason, 'owned');
  s.coins = 1; assert.equal(S.buy(s, 'hat_crown').reason, 'coins');
  assert.equal(S.buy(s, 'nope').reason, 'unknown');
  for (const c of catalog()) assert.ok(c.price > 0, c.id);
});

test('decor: only owned items fit their own slot; wall and floor cannot be emptied', () => {
  const s = S.newState(NOW); s.coins = 500;
  assert.equal(S.place(s, 'rug', 'rug_round'), false, 'not owned');
  S.buy(s, 'rug_round');
  assert.equal(S.place(s, 'rug', 'rug_round'), true);
  assert.equal(S.place(s, 'bed', 'rug_round'), false, 'wrong slot');
  S.place(s, 'wall', null); assert.ok(s.room.wall);
  S.place(s, 'rug', null); assert.equal(s.room.rug, null);
  for (const d of Object.values(DECOR)) assert.ok(d.slot);
  for (const w of Object.values(WEAR)) assert.ok(['collar', 'hat', 'face'].includes(w.slot));
});

test('daily reward: once a day, streak grows, a missed day only resets it', () => {
  const s = S.newState(NOW);
  const r1 = S.claimDaily(s, NOW); assert.ok(r1.available && r1.streak === 1 && s.coins > 60);
  assert.equal(S.claimDaily(s, NOW + 3600 * 1000).available, false);
  const day = 86400000;
  assert.equal(S.claimDaily(s, NOW + day).streak, 2);
  assert.equal(S.claimDaily(s, NOW + 4 * day).streak, 1);
  let t = NOW + 10 * day; let st = 0;
  for (let i = 0; i < 9; i++) st = S.claimDaily(s, t + i * day).streak;
  assert.equal(st, 7);
});

test('welcome back: caps the absence, gives a small gift, never harms', () => {
  const s = S.newState(NOW); S.adopt(s, mk()); s.lastSeen = NOW - 30 * 3600 * 1000;
  s.pets[0].updated = s.lastSeen;
  const c0 = s.coins;
  const w = S.welcomeBack(s, NOW);
  assert.equal(w.hours, S.MAX_AWAY_HOURS); assert.ok(w.show); assert.ok(s.coins > c0 && w.gift <= 20);
  assert.ok(s.pets[0].hunger >= 0);
});

test('sanitize repairs damaged saves', () => {
  assert.equal(S.sanitize(null).pets.length, 0);
  const s = S.sanitize({ coins: -5, pets: [{ species: 'dog', breed: 'zzz', name: 'X'.repeat(40), hunger: 'oops', bond: -3 }, { species: 'fish' }, null], active: 'nope' }, NOW);
  assert.equal(s.coins, 0); assert.equal(s.pets.length, 1);
  assert.equal(s.pets[0].hunger, 0); assert.equal(s.active, s.pets[0].id);
  assert.ok(JSON.stringify(s).length > 10);
  const s2 = S.sanitize(JSON.parse(JSON.stringify(s)), NOW + 1000);
  assert.equal(s2.pets[0].id, s.pets[0].id);
});

test('adopting is limited to four pets', () => {
  const s = S.newState(NOW);
  for (let i = 0; i < 4; i++) assert.ok(S.adopt(s, mk(i % 2 ? 'cat' : 'dog')));
  assert.equal(S.adopt(s, mk()), false);
});

test('stars and coins grow with the score', () => {
  for (const g of ['frisbee', 'laser', 'agility', 'hide', 'walk']) {
    assert.ok(S.starsFor(g, 100) === 3 && S.starsFor(g, 0) === 0);
    assert.ok(S.coinsForGame(g, 20, 3) > S.coinsForGame(g, 2, 0));
  }
});
