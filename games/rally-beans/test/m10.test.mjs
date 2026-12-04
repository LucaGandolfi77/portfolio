import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, SKINS, HATS, RACKETS, FREE, owns, setLook, lookOf, checkAchievements, itemKey } from '../js/wardrobe.js';
import { createProgress } from '../js/progress.js';
import { FIXTURES } from '../js/tour.js';
import { OPPONENT_ORDER } from '../js/ai.js';
import { readGLB, nodesWith, triangles } from './glb.mjs';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';

const win = (p, o = {}) => p.recordMatch({ mode: 'quick', opp: 'wall', won: true, gamesLost: 1, perfects: 0, ...o });

test('about twenty achievements, unique ids, every reward is a real wardrobe item and each item is rewarded at most once', () => {
  assert.ok(ACHIEVEMENTS.length >= 20); assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  const rewards = ACHIEVEMENTS.map((a) => a.reward).filter(Boolean); assert.equal(new Set(rewards).size, rewards.length);
  for (const r of rewards) { const [slot, id] = r.split(':'); assert.ok(slot === 'skin' ? SKINS[id] : slot === 'hat' ? HATS.includes(id) : RACKETS.includes(id), r); assert.ok(!FREE.includes(r), r + ' is free already'); }
  const all = [...Object.keys(SKINS).map((k) => 'skin:' + k), ...HATS.map((k) => 'hat:' + k), ...RACKETS.map((k) => 'racket:' + k)].filter((k) => !FREE.includes(k));
  for (const k of all) assert.ok(rewards.includes(k), k + ' can never be unlocked');
});
test('the first win earns the cap, which can then be worn; locked items cannot', () => {
  const p = createProgress({ persist: false }), s = p.state;
  assert.equal(setLook(s, 'hat', 'cap'), false); assert.equal(owns(s, 'hat', 'cap'), false);
  assert.ok(owns(s, 'skin', 'orange') && owns(s, 'hat', null) && owns(s, 'racket', 'classic'));
  const r = win(p); assert.deepEqual(r.achievements.map((a) => a.id), ['first_win']);
  assert.equal(setLook(s, 'hat', 'cap'), true); assert.deepEqual(lookOf(s), { skin: 'orange', hat: 'cap', racket: 'classic' });
  assert.equal(setLook(s, 'hat', null), true); assert.equal(setLook(s, 'skin', 'nope'), false);
  assert.deepEqual(win(p).achievements, []);                                   // earned once only
});
test('achievements fire from aces, perfects, training bests, Beans beaten and the Tour', () => {
  const p = createProgress({ persist: false }), s = p.state;
  win(p, { aces: 1, perfects: 50 }); assert.ok(s.achieved.includes('first_ace') && s.achieved.includes('perfect_50')); assert.ok(owns(s, 'hat', 'shades') && owns(s, 'hat', 'band'));
  p.recordTraining('marathon', 25); assert.ok(owns(s, 'hat', 'headphones'));
  p.recordTraining('serveKmh', 150); assert.ok(owns(s, 'racket', 'neon') && owns(s, 'skin', 'gold'));
  win(p, { opp: 'nonna', gamesLost: 0 }); assert.ok(s.achieved.includes('beat_nonna_clean'));
  for (const o of OPPONENT_ORDER) win(p, { opp: o }); assert.ok(owns(s, 'racket', 'wood'));
  assert.deepEqual(p.takeAchievements().length > 5, true); assert.deepEqual(p.takeAchievements(), []);
  for (const f of FIXTURES) p.recordMatch({ mode: 'tour', fixture: f.id, opp: f.opp, won: true, gamesLost: 0, perfects: 9 });
  for (const id of ['six_courts', 'final_won', 'stars_all']) assert.ok(s.achieved.includes(id), id);
  assert.ok(owns(s, 'hat', 'crown') && owns(s, 'hat', 'helmet'));
});
test('the daily streak and the rating thresholds are achievements too', () => {
  const p = createProgress({ persist: false }), s = p.state;
  for (let d = 1; d <= 7; d++) p.touchDaily(new Date(2026, 5, d)); assert.ok(s.achieved.includes('streak_7'));
  for (let i = 0; i < 12; i++) win(p, { opp: 'boss' }); assert.ok(s.achieved.includes('rating_silver')); assert.ok(s.achieved.includes('matches_20') === false);
  p.state.tutorial = 'done'; assert.ok(p.check().some((a) => a.id === 'tutorial_done'));
});
test('gear.glb: every hat and racket skin is a named item with its slot, within the budget', () => {
  const path = fileURLToPath(new URL('../models/gear.glb', import.meta.url));
  const { json } = readGLB(path);
  const items = nodesWith(json, 'slot', 'hat').concat(nodesWith(json, 'slot', 'racket')).map((n) => n.extras.slot + ':' + n.extras.item).sort();
  assert.deepEqual(items, [...HATS.map((h) => 'hat:' + h), 'racket:neon', 'racket:wood'].sort());
  for (const n of [...nodesWith(json, 'slot', 'hat'), ...nodesWith(json, 'slot', 'racket')]) assert.equal(n.name, (n.extras.slot === 'hat' ? 'Hat_' : 'Racket_') + n.extras.item);
  assert.ok(statSync(path).size < 400 * 1024, 'gear.glb should stay small'); assert.ok(triangles(json) < 6000);
});
