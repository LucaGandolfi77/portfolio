import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/life.js';
import * as S from '../js/sim.js';
import { BREEDS, WEAR } from '../js/data.js';

const NOW = Date.UTC(2026, 5, 10, 12, 0, 0);
const mk = (species = 'dog', over = {}) => Object.assign(S.newPet({ species, breed: BREEDS[species][0].id, name: 'Test', now: NOW }), { traits: [] }, over);
const state = () => S.newState(NOW);

test('traits: every pet has two different ones, stable for the same id, and they are spread over the five', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) { const t = L.rollTraits('pet' + i); assert.equal(t.length, 2); assert.notEqual(t[0], t[1]); t.forEach((x) => seen.add(x)); assert.deepEqual(t, L.rollTraits('pet' + i)); }
  assert.equal(seen.size, 5);
  assert.equal(S.newPet({ species: 'cat', breed: 'tux', name: 'x', id: 'abc' }).traits.length, 2);
});
test('traits: they tilt the numbers a little and never below half or above double', () => {
  const plain = mk(), foodie = mk('dog', { traits: ['foodie'] }), sleepy = mk('dog', { traits: ['sleepy'] }), athlete = mk('dog', { traits: ['athlete'] });
  assert.equal(L.decayMult(plain, 'hunger'), 1); assert.ok(L.decayMult(foodie, 'hunger') > 1); assert.ok(L.decayMult(sleepy, 'energy') < 1);
  assert.ok(L.gameMult(athlete, 'agility') > 1 && L.gameMult(sleepy, 'agility') < 1);
  for (const t of L.TRAIT_IDS) for (const g of ['frisbee', 'laser', 'agility', 'hide', 'walk', 'pond', 'concert', 'scent']) { const m = L.gameMult(mk('dog', { traits: [t] }), g); assert.ok(m >= 0.8 && m <= 1.5, t + g); }
  S.tick(plain, 4); S.tick(foodie, 4); assert.ok(foodie.hunger < plain.hunger);
  assert.ok(L.bondMult(mk('dog', { traits: ['timid'] }), 'stroke') > 1);
});
test('traits: they change coins and bond in the simulation', () => {
  const a = mk('dog', { traits: ['dancer'] }), b = mk();
  assert.ok(S.coinsForGame('concert', 100, 3, { pet: a }) > S.coinsForGame('concert', 100, 3, { pet: b }));
  const p = mk('dog', { traits: ['dancer'] }), q = mk(); p.bond = q.bond = 100;
  S.rewardTrick(p, 'sit'); S.rewardTrick(q, 'sit'); assert.ok(p.tricks.sit > q.tricks.sit);
});
test('events and seasons: one event a day, seasons follow the weather module, Sunday is market day', () => {
  const days = Array.from({ length: 7 }, (_, i) => new Date(2026, 5, 7 + i, 12));        // 7 June 2026 is a Sunday
  assert.deepEqual(days.map((d) => L.eventOf(d).id), ['market', 'pond', 'agility', 'treasure', 'bubbles', 'concert', 'party']);
  assert.equal(L.shopDiscount(days[0]), 0.15); assert.equal(L.shopDiscount(days[1]), 0);
  assert.equal(L.eventMult(days[2], 'agility'), 1.5); assert.equal(L.eventMult(days[2], 'frisbee'), 1);
  assert.equal(L.bathMult(days[4]), 2);
  for (const [m, s] of [[0, 'winter'], [1, 'winter'], [2, 'spring'], [4, 'spring'], [5, 'summer'], [7, 'summer'], [8, 'autumn'], [10, 'autumn'], [11, 'winter']]) assert.equal(L.seasonOf(new Date(2026, m, 15)), s);
  assert.equal(S.coinsForGame('agility', 10, 2, { date: days[2] }), Math.round((10 * 3 * 0.1 + 12) * 1.5));
});
test('seasonal items are sold only in their season, and Sunday is 15% off', () => {
  const s = state(); s.coins = 500;
  const summer = new Date(2026, 6, 14, 12), winter = new Date(2026, 0, 14, 12), sunday = new Date(2026, 5, 7, 12);
  assert.equal(S.buy(s, 'hat_woolly', summer.getTime()).reason, 'season');
  assert.equal(S.buy(s, 'hat_woolly', winter.getTime()).ok, true);
  const c = s.coins; assert.equal(S.buy(s, 'hat_sunny', sunday.getTime()).ok, true); assert.equal(c - s.coins, Math.round(WEAR.hat_sunny.price * 0.85));
});
test('kitchen: ingredients fall from games, recipes use them up, dishes feed with a buff that runs out', () => {
  const s = state(); s.pets.push(mk());
  const drops = L.ingredientDrops('walk', 3, () => 0.1); assert.equal(Object.values(drops).reduce((a, b) => a + b, 0), 3);
  L.addIngredients(s, { berry: 3, honey: 1 });
  assert.equal(L.canCook(s, 'berry_mash'), true); assert.equal(L.canCook(s, 'fish_stew'), false);
  assert.equal(L.cook(s, 'berry_mash').ok, true); assert.equal(s.ingredients.berry, 1); assert.equal(s.inventory.berry_mash, 1); assert.equal(L.cook(s, 'fish_stew').ok, false);
  const p = s.pets[0]; p.hunger = 20; assert.equal(S.useFood(s, 'berry_mash'), true); assert.equal(S.useFood(s, 'berry_mash'), false);
  const r = S.feed(p, 'berry_mash'); assert.equal(r.buff.id, 'sparkle'); assert.ok(p.hunger > 50);
  const before = p.buff.left; S.tick(p, 1); assert.ok(p.buff.left < before); S.tick(p, 5); assert.equal(p.buff, null);
});
test('kitchen: every dish can be made from what games drop, and every buff does something', () => {
  const sources = new Set(); for (const g of ['frisbee', 'laser', 'agility', 'hide', 'walk', 'pond', 'concert', 'scent']) for (let i = 0; i < 40; i++) Object.keys(L.ingredientDrops(g, 3, Math.random)).forEach((k) => sources.add(k));
  for (const d of Object.values(L.DISHES)) for (const k of Object.keys(d.needs)) assert.ok(sources.has(k), k);
  const p = mk(); L.applyBuff(p, 'lucky'); assert.ok(S.coinsForGame('walk', 20, 2, { pet: p }) > S.coinsForGame('walk', 20, 2, { pet: mk() }));
  const z = mk(); L.applyBuff(z, 'zoom'); const e0 = z.energy = 80; S.afterGame(z, 'walk', 1); const zc = e0 - z.energy; const n = mk(); n.energy = 80; S.afterGame(n, 'walk', 1); assert.ok(zc < e0 - n.energy);
  const c = mk(); L.applyBuff(c, 'calm'); const d0 = mk(); S.tick(c, 3); S.tick(d0, 3); assert.ok(c.hunger > d0.hunger);
  for (const id of Object.keys(L.BUFFS)) { const q = mk(); L.applyBuff(q, id); assert.equal(q.buff.id, id); }
});
test('album: stickers unlock once, pay coins, and the conditions read the real counters', () => {
  const s = state(); s.pets.push(mk());
  assert.equal(L.checkAchievements(s, 'd1').length, 0);
  S.feed(s.pets[0], 'kibble'); s.pets[0].stats.bathed = 1;
  const a = L.checkAchievements(s, 'd1'); assert.deepEqual(a.map((x) => x.id).sort(), ['first_bath', 'first_meal']);
  const coins = s.coins; assert.equal(L.checkAchievements(s, 'd2').length, 0); assert.equal(s.coins, coins);
  assert.equal(s.album.stickers.first_meal, 'd1');
  s.stats.cooked = 10; s.stats.playedGames = { frisbee: 1, laser: 1, agility: 1, hide: 1, walk: 1, pond: 1, concert: 1, scent: 1 };
  const b = L.checkAchievements(s, 'd3').map((x) => x.id); assert.ok(b.includes('chef') && b.includes('gourmet') && b.includes('all_games'));
  assert.ok(L.ACHIEVEMENTS.length >= 24); assert.equal(new Set(L.ACHIEVEMENTS.map((x) => x.id)).size, L.ACHIEVEMENTS.length);
});
test('egg: needs two close, happy pets and room at home; it hatches a baby with mixed looks and traits', () => {
  const s = state(), a = mk('dog', { id: 'a', name: 'Rex', bond: 120, happiness: 90, traits: ['foodie', 'athlete'] }), b = mk('cat', { id: 'b', name: 'Mia', bond: 120, happiness: 90, traits: ['timid', 'dancer'], coat: { base: '#34303a', patch: '#34303a' } });
  s.pets.push(a, b);
  assert.equal(L.breedCheck(s, a, a, NOW).reason, 'pair');
  a.bond = 10; assert.equal(L.breedCheck(s, a, b, NOW).reason, 'bond'); a.bond = 120;
  b.happiness = 10; assert.equal(L.breedCheck(s, a, b, NOW).reason, 'happy'); b.happiness = 90;
  assert.equal(L.startEgg(s, a, b, NOW).ok, true); assert.equal(L.breedCheck(s, a, b, NOW).reason, 'egg');
  assert.equal(L.eggReady(s.egg, NOW), false); assert.ok(L.eggProgress(s.egg, NOW + 4 * 3600e3) > 0.45);
  for (let i = 0; i < 10; i++) L.warmEgg(s.egg); assert.equal(s.egg.warm, L.EGG.warmMax); assert.ok(s.egg.hatchAt - NOW <= (L.EGG.hours - L.EGG.warmMax * L.EGG.warmHours) * 3600e3 + 1);
  assert.ok(L.eggReady(s.egg, NOW + 6 * 3600e3));
  const baby = L.eggBaby(s.egg); assert.ok(['dog', 'cat'].includes(baby.species)); assert.equal(baby.traits.length, 2); assert.notEqual(baby.traits[0], baby.traits[1]);
  assert.match(baby.coat.base, /^#[0-9a-f]{6}$/); assert.deepEqual(baby.parents, ['Rex', 'Mia']);
  assert.deepEqual(baby, L.eggBaby(s.egg), 'deterministic for a given egg');
  const fam = S.newPet({ species: baby.species, breed: baby.breed, name: 'Bab', coat: baby.coat, traits: baby.traits, parents: baby.parents }); assert.deepEqual(fam.traits, baby.traits);
});
test('egg: a full home blocks it and the cooldown spaces them out', () => {
  const s = state(); const ps = [1, 2, 3, 4].map((i) => mk('dog', { id: 'p' + i, bond: 200, happiness: 90 })); s.pets.push(...ps);
  assert.equal(L.breedCheck(s, ps[0], ps[1], NOW).reason, 'full');
  s.pets.pop(); s.eggReadyAt = NOW + 1000; assert.equal(L.breedCheck(s, ps[0], ps[1], NOW).reason, 'cooldown');
});
test('friend codes: round trip, name cleaning, and every kind of bad input is refused', () => {
  const p = mk('cat', { id: 'z', name: 'Mochi<b>', traits: ['dancer', 'timid'], coat: { base: '#ffaa00', patch: '#112233' } }); p.wear.hat = 'hat_crown'; p.wear.collar = 'collar_bell';
  const code = L.makeCode(p), g = L.parseCode(code);
  assert.ok(code.startsWith('PT1-')); assert.equal(g.species, 'cat'); assert.equal(g.name, 'Mochib'); assert.deepEqual(g.traits, ['dancer', 'timid']); assert.equal(g.wear.hat, 'hat_crown'); assert.equal(g.wear.collar, 'collar_bell'); assert.equal(g.coat.base, '#ffaa00');
  assert.equal(L.parseCode('  ' + code + '\n').code, code, 'whitespace is fine');
  const bad = [null, '', 'hello', 'PT1-', code.slice(0, -1), code.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a')), 'PT1-AAAA-0000', code.replace('PT1', 'PT2'), 'PT1-' + 'A'.repeat(500) + '-0000', '<script>alert(1)</script>'];
  for (const b of bad) assert.equal(L.parseCode(b), null, String(b).slice(0, 30));
  // a well formed code with hostile content is refused field by field
  const forge = (arr) => { const enc = Buffer.from(JSON.stringify(arr)).toString('base64url'); return `PT1-${enc}-${(L.hashStr('pt1' + enc) % 1679616).toString(36).padStart(4, '0')}`; };
  assert.ok(L.parseCode(forge(['cat', 'tux', '#aabbcc', '#001122', 'Ok', ['dancer'], '', ''])), 'the forge helper builds valid codes');
  assert.equal(L.parseCode(forge(['bird', 'tux', '#aabbcc', '#001122', 'Ok', ['dancer'], '', ''])), null);
  assert.equal(L.parseCode(forge(['cat', 'nope', '#aabbcc', '#001122', 'Ok', ['dancer'], '', ''])), null);
  assert.equal(L.parseCode(forge(['cat', 'tux', 'red', '#001122', 'Ok', ['dancer'], '', ''])), null);
  assert.equal(L.parseCode(forge(['cat', 'tux', '#aabbcc', '#001122', '<<>>', ['dancer'], '', ''])), null);
  assert.equal(L.parseCode(forge(['cat', 'tux', '#aabbcc', '#001122', 'Ok', ['evil'], '', ''])), null);
  assert.equal(L.parseCode(forge(['cat', 'tux', '#aabbcc', '#001122', 'Ok', ['dancer'], 'collar_red', 'hat_crown'])).wear.hat, null, 'wrong slot items are dropped');
  assert.equal(L.parseCode(forge(['cat', 'tux', '#aabbcc'])), null);
});
test('visits pay once per guest per day, remember friends, and never grow without bound', () => {
  const s = state(), g = L.parseCode(L.makeCode(mk('dog', { name: 'Pal', traits: ['foodie'] })));
  const r1 = L.recordVisit(s, g, '2026-06-10'); assert.equal(r1.first, true); assert.equal(r1.coins, 25);
  const r2 = L.recordVisit(s, g, '2026-06-10'); assert.equal(r2.already, true); assert.equal(r2.coins, 0);
  const r3 = L.recordVisit(s, g, '2026-06-11'); assert.equal(r3.first, false); assert.equal(r3.coins, 12);
  assert.equal(s.friends.length, 1);
  for (let i = 0; i < 12; i++) { const q = L.parseCode(L.makeCode(mk('cat', { id: 'q' + i, name: 'N' + i, traits: ['sleepy'], coat: { base: '#' + String(100000 + i * 1111), patch: '#aabbcc' } }))); L.recordVisit(s, q, '2026-06-12'); }
  assert.equal(s.friends.length, 8);
});
test('saves from the first version load into the new shape, and bad data is repaired', () => {
  const old = { v: 1, coins: 77, pets: [{ id: 'old1', species: 'dog', breed: 'honeycrumb', name: 'Oldie', wear: { hat: 'hat_glasses', collar: 'collar_red' }, bond: 40 }], daily: {}, stats: { games: 3, best: {} } };
  const s = S.sanitize(old, NOW);
  assert.equal(s.coins, 77); assert.equal(s.pets[0].traits.length, 2); assert.equal(s.pets[0].wear.face, 'hat_glasses'); assert.equal(s.pets[0].wear.hat, null);
  assert.deepEqual(s.album, { stickers: {} }); assert.deepEqual(s.friends, []); assert.equal(s.egg, null); assert.equal(s.stats.cooked, 0); assert.equal(s.settings.haptics, true);
  const junk = S.sanitize({ ingredients: { berry: 5, evil: -3, x: 'a' }, friends: [{ code: 5 }, { code: 'PT1-x', name: 'Ok', species: 'cat' }], egg: { a: 1 }, pets: [{ species: 'dog', breed: 'x', traits: ['a', 'b', 'c'], buff: { id: 'zoom', left: 99 } }] }, NOW);
  assert.deepEqual(junk.ingredients, { berry: 5 }); assert.equal(junk.friends.length, 1); assert.equal(junk.egg, null); assert.ok(junk.pets[0].traits.length <= 2); assert.ok(junk.pets[0].buff.left <= 4);
});

test('holidays: Easter is computed, windows replace the weekday event, holiday items sell only then', async () => {
  const L = await import('../js/life.js'), SIM = await import('../js/sim.js');
  assert.equal(L.easterOf(2026).getMonth(), 3); assert.equal(L.easterOf(2026).getDate(), 5);      // 5 April 2026
  assert.equal(L.easterOf(2027).getDate(), 28); assert.equal(L.easterOf(2027).getMonth(), 2);     // 28 March 2027
  assert.equal(L.holidayOf(new Date(2026, 9, 30)).id, 'halloween'); assert.equal(L.holidayOf(new Date(2026, 10, 3)), null);
  assert.equal(L.holidayOf(new Date(2026, 11, 25)).id, 'xmas'); assert.equal(L.holidayOf(new Date(2027, 0, 5)).id, 'xmas', 'Christmas runs into January'); assert.equal(L.holidayOf(new Date(2027, 0, 7)), null);
  assert.equal(L.holidayOf(new Date(2026, 3, 2)).id, 'easter'); assert.equal(L.holidayOf(new Date(2026, 3, 7)), null);
  assert.equal(L.eventOf(new Date(2026, 9, 30)).id, 'halloween'); assert.equal(L.eventOf(new Date(2026, 9, 14)).id, 'treasure');
  assert.equal(L.eventMult(new Date(2026, 9, 30), 'scent'), 1.5); assert.equal(L.shopDiscount(new Date(2026, 11, 24)), 0.15);
  const pumpkin = { id: 'hat_pumpkin', season: 'halloween', price: 20 };
  assert.ok(SIM.inSeason(pumpkin, new Date(2026, 9, 28).getTime())); assert.ok(!SIM.inSeason(pumpkin, new Date(2026, 5, 1).getTime()));
});
