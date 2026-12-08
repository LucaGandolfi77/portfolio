import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { brokenLinks, entryNode, textOf, choicesOf, check } from '../src/sim/dialogue.js';
import { addDeed, tier, weigh, START_WEIGHT, DEEDS } from '../src/sim/heart.js';
import { createScales, place, settle } from '../src/sim/scales.js';
import { createSenet, throwSticks, legalMoves, applyMove, aiMove, autoplay, WATER, REBIRTH } from '../src/sim/senet.js';
import { createRng } from '../src/sim/rng.js';
import { newState, saveGame, loadGame, memoryStorage, loadSecrets, saveSecrets, clearGame } from '../src/sim/save.js';
import { derive } from '../src/sim/stats.js';

const W = JSON.parse(fs.readFileSync(new URL('../data/duat_world.json', import.meta.url), 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(new URL('../assets/models/manifest.json', import.meta.url), 'utf8'));
const ctx = (patch = {}) => ({ state: { ...newState(), ...patch }, secrets: {}, at: 'b1' });

test('world data: every dialogue link resolves', () => {
  assert.deepEqual(brokenLinks(W.npcs), []);
});

test('world data: the souls, the guide and the bosses are all there', () => {
  for (const id of ['behemoth', 'kharon', 'minos', 'lovers', 'farinata', 'ulyses', 'ugonebu', 'osiris']) assert.ok(W.npcs[id], id);
  for (const id of ['ammit_herald', 'ulyses', 'kharon', 'jackal_sentinel', 'anubis_guardian', 'ushabti_warden', 'wandering_shade']) assert.ok(W.enemies[id], id);
  assert.equal(W.confessions.length, 42);
  assert.equal(new Set(W.confessions).size, 42);
  assert.equal(W.npcs.behemoth.nodes.fixing.text, 'I am not bothering anyone, I am merely fixing the Solar Brazier.');
  assert.ok(W.behemoth.deathMocks.length >= 8);
  for (const e of ['aaru', 'devoured', 'secret']) assert.ok(W.endings[e].text && W.endings[e].behemoth, e);
});

test('world data: every enemy model exists in the glb manifest, and attacks are sane', () => {
  for (const [id, e] of Object.entries(W.enemies)) {
    assert.ok(MANIFEST.models[e.model], `${id} -> ${e.model}`);
    for (const a of e.attacks) {
      assert.ok(a.windup >= 0.45, `${id}/${a.name} is telegraphed (${a.windup}s)`);
      assert.ok(a.dmg > 0 && a.range > 0 && a.recover > 0, `${id}/${a.name}`);
    }
  }
});

test('world data: amulets have effects derive() understands', () => {
  const known = new Set(['hp', 'flask', 'lockDamage', 'guard', 'heavy', 'stamRegen', 'damage', 'parry', 'heart', 'spell30b']);
  for (const [id, a] of Object.entries(W.amulets)) for (const k of Object.keys(a.effect)) assert.ok(known.has(k), `${id}.${k}`);
  const base = derive({ ...newState() }, W.amulets);
  const primus = derive({ ...newState(), equipped: ['primus'] }, W.amulets);
  assert.ok(primus.damage > base.damage);
  assert.ok(derive({ ...newState(), equipped: ['heart_scarab_30b'] }, W.amulets).spell30b);
});

test('dialogue: Behemoth opens with the brazier line, then the hub', () => {
  const b = W.npcs.behemoth;
  assert.equal(entryNode(b, ctx()), 'fixing');
  assert.equal(entryNode(b, ctx({ flags: { met_b1: true } })), 'hub');
  const c = { ...ctx({ flags: { met_b1: true } }), at: 'b2' };
  assert.equal(entryNode(b, c), 'b2_first');
});

test('dialogue: text and choices follow the heart and the inventory', () => {
  const hub = W.npcs.behemoth.nodes.hub;
  assert.match(textOf(hub, ctx({ heart: 0 })), /whisker/);
  assert.match(textOf(hub, ctx({ heart: 12 })), /clank/);
  const fare = W.npcs.kharon.nodes.fare;
  assert.ok(!choicesOf(fare, ctx()).some(c => /clay/.test(c.label)));
  assert.ok(choicesOf(fare, ctx({ items: ['clay_scarab'] })).some(c => /clay/.test(c.label)));
  assert.ok(check({ equipped: 'x' }, ctx({ equipped: ['x'] })));
});

test('heart weight: deeds move it and tiers follow', () => {
  const s = newState();
  assert.equal(s.heart, START_WEIGHT);
  assert.equal(tier(s.heart), 'clouded');
  for (let i = 0; i < 12; i++) addDeed(s, 'confession');
  assert.equal(s.heart, 0);
  assert.equal(tier(s.heart), 'light');
  addDeed(s, 'killPassive'); addDeed(s, 'killPassive'); addDeed(s, 'chaosSpell');
  assert.equal(tier(s.heart), 'heavy');
  assert.throws(() => addDeed(s, 'nonsense'));
  assert.ok(DEEDS.chaosSpell > 0 && DEEDS.confession < 0);
});

test('the Weighing: light hearts pass, heavy ones are devoured, Spell 30B is its own ending', () => {
  assert.equal(weigh(0).outcome, 'aaru');
  assert.equal(weigh(START_WEIGHT).outcome, 'devoured');
  assert.equal(weigh(START_WEIGHT, { adjust: -2.5 }).outcome, 'aaru');
  assert.equal(weigh(20, { spell30b: true }).outcome, 'secret');
});

test('the scales physics agrees with the verdict', () => {
  for (const w of [0, 0.4, 3, 10]) {
    const v = weigh(w);
    const s = createScales();
    place(s, 'right', v.feather);
    place(s, 'left', v.heart);
    const angle = settle(s, 40);
    if (v.outcome === 'aaru') assert.ok(Math.abs(angle) < 0.03, `w=${w} level (${angle})`);
    else assert.ok(angle > 0.2, `w=${w} heart sinks (${angle})`);
  }
  const light = createScales();
  place(light, 'right', 1); place(light, 'left', 0.85);
  assert.ok(settle(light, 40) < -0.2, 'a heart lighter than the feather rises');
});

test('Senet: rules, swaps, the House of Water, and games end', () => {
  const s = createSenet(createRng(3));
  s.roll = 2;
  /* 'you' pawns start on 2, 4, 6; a pawn on 4 cannot land on its own 6 */
  assert.ok(!legalMoves(s).includes(4));
  assert.ok(legalMoves(s).includes(6));
  s.board.fill(null); s.board[24] = 'you'; s.board[26] = 'cat'; s.roll = 3;
  applyMove(s, 24);
  assert.equal(s.board[WATER], null);
  assert.equal(s.board[REBIRTH], 'you');
  /* lone enemy pawns are swapped */
  const t = createSenet(createRng(1));
  t.board.fill(null); t.board[10] = 'you'; t.board[12] = 'cat'; t.roll = 2; t.turn = 'you';
  applyMove(t, 10);
  assert.equal(t.board[12], 'you'); assert.equal(t.board[10], 'cat');
  let wins = { you: 0, cat: 0 };
  for (let seed = 1; seed <= 30; seed++) wins[autoplay(createSenet(createRng(seed)))]++;
  assert.equal(wins.you + wins.cat, 30, 'every game finishes');
  const u = createSenet(createRng(9));
  throwSticks(u);
  assert.ok(u.roll >= 1 && u.roll <= 5);
  const m = aiMove(u);
  assert.ok(m === null || legalMoves(u).includes(m));
});

test('saves and secrets round-trip through storage', () => {
  const store = memoryStorage();
  assert.equal(loadGame(store), null);
  const s = newState();
  s.ka = 1234; s.flags.judged = true; s.stats.strength = 5; s.brazier = 'b2';
  assert.ok(saveGame(store, s));
  const back = loadGame(store);
  assert.equal(back.ka, 1234); assert.equal(back.stats.strength, 5); assert.ok(back.flags.judged); assert.equal(back.brazier, 'b2');
  const sec = loadSecrets(store);
  sec.senetWon = true;
  saveSecrets(store, sec);
  clearGame(store);
  assert.equal(loadGame(store), null);
  assert.ok(loadSecrets(store).senetWon, 'secrets survive a new journey');
  store.setItem('duat.save.v1', '{broken');
  assert.equal(loadGame(store), null);
});

test('the fourth realm: Lake of Fire data, Ra and Apep, and New Game+ greetings', () => {
  assert.ok(W.zones.fire && W.npcs.ra && W.enemies.apep);
  assert.ok(W.amulets[W.enemies.apep.drop] && W.amulets.ember_ankh && W.pickups.ember_ankh);
  assert.ok(W.inscriptions.lake && W.inscriptions.apep);
  assert.equal(W.weapons.bow.cost, null);
  assert.equal(W.enemies.ulyses.weapon, 'bow');
  /* Behemoth greets a new cycle differently, and only in a new cycle */
  const first = { ...ctx(), at: 'b5' };
  assert.equal(entryNode(W.npcs.behemoth, first), 'b5_first');
  assert.equal(entryNode(W.npcs.behemoth, { ...ctx({ ng: 1 }), at: 'b5' }), 'ng_b5');
  assert.equal(entryNode(W.npcs.behemoth, ctx({ ng: 1 })), 'ng_b1');
  assert.equal(entryNode(W.npcs.behemoth, ctx()), 'fixing');
  assert.ok(check({ notNg: true }, ctx()) && !check({ ng: true }, ctx()));
  assert.ok(W.behemoth.ngDeathMocks.length >= 3 && W.behemoth.ngRestLines.length >= 3);
});
