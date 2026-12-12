import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heartsOf, bestFriends, nearestFriend, canPurr, createPurr, HEART_AT, FRIEND_RANGE } from '../js/purr.js';
import { createStory } from '../js/story.js';
import { DEFAULT, ACTIONS, sanitize } from '../js/keymap.js';
import { COLLARS } from '../js/collars.js';
import { DEFS, profileOf, evaluate } from '../js/achievements.js';
import { STRINGS } from '../js/strings.js';
const EN = STRINGS.en, IT = STRINGS.it;

test('hearts grow with the seconds of purring: 1 at 4s, 2 at 10s, 3 at 20s', () => {
  assert.deepEqual([0, 3.9, 4, 9.9, 10, 19.9, 20, 99].map(heartsOf), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(heartsOf(undefined), 0); assert.deepEqual(HEART_AT, [4, 10, 20]);
});
test('the nearest Tinker within range is the one that feels the purr', () => {
  const list = [{ id: 'a', x: 5, z: 0 }, { id: 'b', x: 1, z: 0 }, { id: 'c', x: 0, z: 2 }];
  assert.equal(nearestFriend({ x: 0, z: 0 }, list), 'b'); assert.equal(nearestFriend({ x: 40, z: 40 }, list), null); assert.equal(nearestFriend({ x: 0, z: 0 }, []), null);
  assert.equal(nearestFriend({ x: 0, z: 0 }, [{ id: 'far', x: FRIEND_RANGE + 0.1, z: 0 }]), null);
});
test('Pip purrs only when grounded and free', () => {
  assert.equal(canPurr({ grounded: true, jump: null }), true);
  assert.equal(canPurr({ grounded: false, jump: null }), false); assert.equal(canPurr({ grounded: true, jump: {} }), false);
  assert.equal(canPurr({ grounded: true }, { locked: true }), false); assert.equal(canPurr({ grounded: true }, { busy: true }), false); assert.equal(canPurr({ grounded: true }, { talking: true }), false);
});
test('a purr session pulses hearts, counts time beside a Tinker and resets when released', () => {
  const story = createStory(), p = createPurr(); let pulses = 0, hearts = [];
  for (let i = 0; i < 100; i++) for (const e of p.step(0.25, true, 'luma', story)) { if (e.type === 'pulse') pulses++; if (e.type === 'heart') hearts.push(e.n); }   // 25 s
  assert.ok(pulses >= 30 && pulses <= 36, `pulses ${pulses}`); assert.deepEqual(hearts, [1, 2, 3]);
  assert.ok(Math.abs(story.friends.luma - 25) < 0.01);
  p.step(0.25, false, null, story); assert.equal(p.held, 0);
  assert.deepEqual(p.step(1, true, null, story).filter((e) => e.type === 'heart'), []);      // purring alone: no friend, no hearts
  assert.ok(story.stats.purr > 25);
});
test('three best friends earn the heart collar, once; friends and purr time are saved', () => {
  const story = createStory(); const all = [];
  for (const id of ['luma', 'fig', 'pom']) for (let i = 0; i < 90; i++) all.push(...story.purred(0.25, id));
  assert.equal(all.filter((e) => e.type === 'collar' && e.id === 'heart').length, 1); assert.ok(story.wardrobe.has('heart'));
  const back = createStory(JSON.parse(JSON.stringify(story.snapshot())));
  assert.equal(bestFriends(back.friends), 3); assert.ok(back.wardrobe.has('heart')); assert.ok(back.stats.purr > 60);
  assert.deepEqual(back.purred(5, 'luma').filter((e) => e.type === 'collar'), []);
});
test('the purr key is bound (R), unique, and survives a bad save', () => {
  assert.ok(ACTIONS.includes('purr')); assert.deepEqual(DEFAULT.purr, ['KeyR']);
  const all = ACTIONS.flatMap((a) => DEFAULT[a]); assert.equal(new Set(all).size, all.length);
  assert.deepEqual(sanitize({ jump: ['Space'] }).purr, ['KeyR']);
});
test('the heart collar, the two achievements and every string exist in both languages', () => {
  assert.ok(COLLARS.heart);
  const ids = DEFS.map((d) => d.id); assert.ok(ids.includes('cuddler') && ids.includes('friend'));
  const prof = profileOf({ chapter: 'market', favours: {}, collars: [], memories: [], stats: { purr: 31 }, friends: { a: 30, b: 30, c: 30 } });
  const fresh = evaluate(prof); assert.ok(fresh.includes('cuddler') && fresh.includes('friend'));
  for (const k of ['hud.purr', 'act.purr', 'collar.heart', 'collar.heart.got', 'purr.1', 'purr.2', 'purr.3', 'ach.cuddler', 'ach.cuddler.d', 'ach.friend', 'ach.friend.d']) { assert.ok(EN[k], 'EN ' + k); assert.ok(IT[k], 'IT ' + k); }
  assert.ok(EN['keys'].includes('{purr}') && IT['keys'].includes('{purr}'));
});
