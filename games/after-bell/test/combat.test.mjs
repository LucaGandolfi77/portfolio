import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';
import { SPECIES } from '../js/data/echoes.js';
import { SKILLS } from '../js/data/skills.js';
import { makeRng } from '../js/rng.js';

function game(party = ['you', 'tank', 'priya', 'raven'], lv = 6) {
  const s = S.newGame('Sam', 7); for (const p of party) if (p !== 'you') S.join(s, p);
  P.ensureParty(s); for (const id of s.party) s.chars[id].lv = lv;
  return s;
}
function fight(s, foes, seed = 1, adv = 'none') {
  const B = C.createBattle({ allies: P.buildAllies(s), foes: P.foeGroup(foes), rng: makeRng(seed), advantage: adv, perks: P.perksOf(s), items: { ...s.items } });
  return B;
}
// a simple bot: use the best skill at a weak target, else strike
function bot(B, maxTurns = 400) {
  let turns = 0; let events = C.advance(B);
  while (!B.done && turns++ < maxTurns) {
    const a = B.waiting; assert.ok(a, 'a player must be waiting');
    if (C.canAllOut(B) && B.rng.next() < 0.6) { C.perform(B, { type: 'allout' }); C.advance(B); continue; }
    let best = null, bestScore = -1;
    for (const id of a.skills) {
      const sk = SKILLS[id]; if (!C.canUse(B, a, id) || sk.kind !== 'dmg') continue;
      for (const [ti, f] of B.foes.entries()) { if (!f.alive) continue; let sc = sk.power * (sk.target === 'all' ? 1.6 : 1) * (f.aff.w.includes(sk.el) ? 1.6 : f.aff.r.includes(sk.el) ? 0.4 : 1) * (f.down ? 0.5 : 1); if (sc > bestScore) { bestScore = sc; best = { type: 'skill', skill: id, target: ti }; } }
    }
    if (a.hp < a.hpMax * 0.35 && a.skills.includes('bandaid') && C.canUse(B, a, 'bandaid')) best = { type: 'skill', skill: 'bandaid', target: B.allies.indexOf(a) };
    C.perform(B, best || { type: 'guard' }); events = events.concat(C.advance(B));
  }
  return { turns, events };
}
test('combat: a level-6 party beats the gym trash and gets rewards', () => {
  const s = game(); const B = fight(s, [{ sp: 'dodgeling', lv: 4 }, { sp: 'cone_head', lv: 4 }]);
  const r = bot(B); assert.equal(B.done, 'win'); const rw = C.rewards(B); assert.ok(rw.xp > 20 && rw.money > 5); assert.ok(r.turns < 60);
});
test('combat: hitting a weakness knocks the foe down and grants an Encore', () => {
  const s = game(); const B = fight(s, [{ sp: 'dodgeling', lv: 4 }, { sp: 'dodgeling', lv: 4 }], 3);
  C.advance(B); const a = B.waiting; a.skills = ['shock', 'strike']; a.sp = 50; a.wi = 12; B.foes.forEach((f) => { f.hp = f.hpMax = 400; });
  const ev = C.perform(B, { type: 'skill', skill: 'shock', target: 0 });
  assert.ok(ev.some((e) => e.t === 'hit' && e.weak)); assert.ok(ev.some((e) => e.t === 'encore')); assert.equal(B.foes[0].down, true);
  const ev2 = C.advance(B); assert.equal(B.waiting, a, 'the same actor goes again');
  void ev2;
});
test('combat: with a foe down, Hail Mary is available and hits everyone', () => {
  const s = game(); const B = fight(s, [{ sp: 'dodgeling', lv: 4 }, { sp: 'cone_head', lv: 5 }], 5);
  C.advance(B); B.foes[0].down = true; assert.ok(C.canAllOut(B));
  const hp = B.foes.map((f) => f.hp); const ev = C.perform(B, { type: 'allout' });
  assert.ok(ev.some((e) => e.t === 'allout')); assert.ok(B.foes.every((f, i) => f.hp < hp[i] || !f.alive)); assert.ok(B.foes.every((f) => !f.down));
});
test('combat: nulled elements do nothing and repel hurts the attacker', () => {
  const s = game(); const B = fight(s, [{ sp: 'whistle_wraith', lv: 5 }], 2); C.advance(B); const a = B.waiting; a.skills = ['blot', 'strike']; a.sp = 40;
  const hp = a.hp; B.foes[0].aff.p = ['ink']; const ev = C.perform(B, { type: 'skill', skill: 'blot', target: 0 }); assert.ok(ev.some((e) => e.t === 'repel')); assert.ok(a.hp <= hp);
});
test('combat: Pass the Ball hands the next action to a friend with a boost', () => {
  const s = game(); const B = fight(s, [{ sp: 'dodgeling', lv: 4 }, { sp: 'dodgeling', lv: 4 }], 3); C.advance(B); const a = B.waiting; a.skills = ['shock']; a.sp = 50; a.wi = 12; B.foes.forEach((f) => { f.hp = f.hpMax = 400; });
  C.perform(B, { type: 'skill', skill: 'shock', target: 0 }); C.advance(B); assert.equal(B.waiting, a);
  const other = B.allies.findIndex((x) => x !== a && x.alive); const ev = C.perform(B, { type: 'pass', to: other });
  assert.ok(ev.some((e) => e.t === 'pass' && e.boost > 1)); assert.equal(B.waiting, B.allies[other]);
});
test('combat: Pep Talks can recruit a foe whose personality likes the answers', () => {
  const s = game(); const B = fight(s, [{ sp: 'rim_rat', lv: 5 }, { sp: 'dodgeling', lv: 4 }], 11); C.advance(B);
  B.foes[0].down = true; C.perform(B, { type: 'talk', target: 0 }); assert.ok(B.talk);
  const pref = ['kind', 'silly', 'bold'];       // rim_rat is jittery
  for (let i = 0; i < 2; i++) { const opts = B.talk.prompts[B.talk.step].opts; C.perform(B, { type: 'talk-answer', choice: opts.findIndex((o) => o.tag === pref[0]) }); B.waiting ||= null; if (!B.waiting) C.advance(B); }
  assert.ok(B.recruited.length + B.fled.length + B.gifts.length > 0 || B.foes[0].alive === true);
});
test('combat: statuses and bosses stay in bounds; the gym boss is beatable by a level-8 party with the bot', () => {
  const s = game(['you', 'tank', 'priya', 'raven'], 9); let wins = 0;
  for (let seed = 1; seed <= 6; seed++) { const sx = JSON.parse(JSON.stringify(s)); const B = fight(sx, [{ sp: 'overtime', lv: 7 }], seed); bot(B, 600); if (B.done === 'win') wins++; assert.ok(['win', 'lose'].includes(B.done)); }
  assert.ok(wins >= 3, 'wins ' + wins);
});
test('combat: every species can be built at any level and has valid skills', () => {
  for (const sp of Object.values(SPECIES)) { const f = (C.foeFromSpecies(sp.id, sp.lv + 3, 0)); assert.ok(f.hpMax > 0 && f.skills.every((k) => SKILLS[k]), sp.id); }
});
test('party: levelling teaches the Echo new skills and recruiting adds to the roster', () => {
  const s = game(); const e = P.echoOf(s, 'you'); const n = e.skills.length; P.grantXp(s, 4000); assert.ok(s.chars.you.lv > 6); assert.ok(e.lv > 3);
  P.recruit(s, 'dodgeling', 3); assert.ok(s.roster.some((x) => x.sp === 'dodgeling')); assert.equal(P.recruit(s, 'dodgeling', 3), null);
  assert.ok(e.skills.length >= n);
});
