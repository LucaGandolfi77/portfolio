import test from 'node:test';
import assert from 'node:assert/strict';
const store = new Map(); globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const SIM = await import('../js/sim.js');
const C = await import('../js/combat.js');
const SAVE = await import('../js/save.js');
const P = await import('../js/party.js');

test('difficulty and Second Year scale foes, pure tests stay at 1', () => {
  C.setDifficulty('normal', 0); const base = C.foeFromSpecies('dodgeling', 5);
  C.setDifficulty('easy', 0); const easy = C.foeFromSpecies('dodgeling', 5);
  C.setDifficulty('hard', 0); const hard = C.foeFromSpecies('dodgeling', 5);
  C.setDifficulty('normal', 1); const plus = C.foeFromSpecies('dodgeling', 5);
  assert.ok(easy.hpMax < base.hpMax && base.hpMax < hard.hpMax && base.hpMax < plus.hpMax && easy.pw < base.pw && hard.pw > base.pw);
  C.setDifficulty('normal', 9); assert.ok(C.DIFF.hp <= 1.75 + 1e-9);          // capped at three Second Years
  C.setDifficulty('normal', 0); assert.equal(C.DIFF.hp, 1);
});
test('Second Year keeps half the stats, the yearbook and the gear, and starts fresh otherwise', () => {
  const s = SIM.newGame('Mara', 9); s.stats.smarts = 40; s.stats.guts = 21; s.items.headphones = 1; s.items.deck3 = 1; s.items.pie = 4; s.book = { dodgeling: { seen: 3, def: 2, scan: true, signed: true } }; s.over = { reason: 'end', ending: 'true' };
  const l = SIM.legacyOf(s), g = SIM.newGamePlus(l, 5);
  assert.equal(g.plus, 1); assert.equal(g.name, 'Mara'); assert.equal(g.stats.smarts, 20); assert.equal(g.stats.guts, 10); assert.equal(g.day, 0);
  assert.equal(g.items.headphones, 1); assert.equal(g.items.deck3, 1); assert.ok(!g.items.pie); assert.equal(g.book.dodgeling.signed, true); assert.deepEqual(g.party, ['you']);
  assert.equal(SIM.legacyOf({ ...g, over: null }).plus, 2);
  g.book.dodgeling.seen = 99; assert.equal(l.book.dodgeling.seen, 3);          // a copy, not a shared object
});
test('save import validates the file before touching the slot', () => {
  const s = SIM.newGame('Imp', 3); P.ensureParty(s);
  assert.equal(SAVE.exportSlot(0), null); assert.ok(SAVE.write(1, s)); assert.ok(SAVE.exportSlot(1));
  assert.equal(SAVE.importSlot(0, 'not json'), false); assert.equal(SAVE.importSlot(0, JSON.stringify({ v: 1, name: 'x' })), false); assert.equal(SAVE.read(0), null);
  assert.equal(SAVE.importSlot(0, SAVE.exportSlot(1)), true); assert.equal(SAVE.read(0).name, 'Imp');
  SAVE.writeLegacy({ name: 'A', plus: 1 }); assert.equal(SAVE.readLegacy().plus, 1); SAVE.wipeAll(); assert.equal(SAVE.readLegacy(), null);
});
