import test from 'node:test';
import assert from 'node:assert/strict';
import * as SIM from '../js/sim.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';
import { makeRng } from '../js/rng.js';
import { SPECIES } from '../js/data/echoes.js';
import { pageState, pagesFound, claimMilestones, MILESTONES } from '../js/book.js';

test('yearbook: pages fill in as Reruns are met, beaten and signed', () => {
  const S = SIM.newGame('Book', 3); P.ensureParty(S);
  const base = pagesFound(S); assert.equal(base, 1);   // your starting Echo already has a page
  const B = C.createBattle({ allies: P.buildAllies(S), foes: P.foeGroup([{ sp: 'dodgeling', lv: 2 }]), rng: makeRng(1), boss: false, perks: P.perksOf(S), items: {}, charm: 3 });
  B.foes[0].scanned = true; B.done = 'lose'; P.applyBattle(S, B, { xp: 0, money: 0, items: [] }, []);
  let st = pageState(S, 'dodgeling'); assert.equal(st.met, true); assert.equal(st.def, 0); assert.equal(st.weak, true);   // scanned: weakness known
  assert.equal(pageState(S, 'rim_rat').met, false); assert.equal(pagesFound(S), base + 1);
  B.done = 'win'; B.recruited.push({ sp: 'dodgeling', lv: 2 }); P.applyBattle(S, B, { xp: 1, money: 0, items: [] }, []);
  st = pageState(S, 'dodgeling'); assert.equal(st.def, 1); assert.equal(st.signed, true); assert.equal(st.seen, 2);
});
test('yearbook: milestones pay out once each', () => {
  const S = SIM.newGame('Book', 4); P.ensureParty(S);
  for (const id of Object.keys(SPECIES).slice(0, 9)) P.pageOf(S, id).seen = 1;
  const got = claimMilestones(S); assert.deepEqual(got, [MILESTONES[0][1]]); assert.equal(S.items[MILESTONES[0][1]], 1);
  assert.deepEqual(claimMilestones(S), []);
  for (const id of Object.keys(SPECIES)) P.pageOf(S, id).seen = 1;
  assert.equal(claimMilestones(S).length, MILESTONES.length - 1);
});
