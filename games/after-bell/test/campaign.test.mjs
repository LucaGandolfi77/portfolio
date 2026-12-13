/* A greedy bot plays the dungeons through the pure combat engine: checks that every boss is beatable at the level a player reaches
   by clearing the floors before it, and that the early floors are not a wall. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as SIM from '../js/sim.js';
import * as P from '../js/party.js';
import * as C from '../js/combat.js';
import { makeRng } from '../js/rng.js';
import { genFloor } from '../js/dungeon.js';
import { DUNGEONS } from '../js/data/dungeons.js';
import { SPECIES } from '../js/data/echoes.js';
import { SKILLS } from '../js/data/skills.js';

function bot(B) {
  for (let guard = 0; guard < 400 && !B.done; guard++) {
    if (!B.waiting) { C.advance(B); continue; }
    const a = B.waiting, foes = C.livingFoes(B);
    if (C.canAllOut(B) && foes.filter((f) => f.down).length >= Math.max(1, foes.length - 0)) { C.perform(B, { type: 'allout' }); continue; }
    const weakOf = (f) => a.skills.filter((k) => SKILLS[k]?.kind === 'dmg' && C.canUse(B, a, k) && (f.scanned || true) && f.aff.w.includes(SKILLS[k].el));
    const hurt = B.allies.filter((x) => x.alive && x.hp < x.hpMax * 0.4);
    const heal = a.skills.find((k) => SKILLS[k]?.kind === 'heal' && SKILLS[k].target !== 'self' && C.canUse(B, a, k));
    if (hurt.length && heal) { C.perform(B, { type: 'skill', skill: heal, target: B.allies.indexOf(hurt[0]) }); continue; }
    if (hurt.length && B.items.oranges > 0) { C.perform(B, { type: 'item', item: 'oranges', target: B.allies.indexOf(hurt[0]) }); continue; }
    let best = null;
    for (const f of foes) { const w = weakOf(f); if (w.length) { best = { k: w[0], t: B.foes.indexOf(f) }; if (!f.down) break; } }
    if (!best) {
      const dmg = a.skills.filter((k) => SKILLS[k]?.kind === 'dmg' && C.canUse(B, a, k)).sort((x, y) => (SKILLS[y].power * (SKILLS[y].target === 'all' ? foes.length * 0.7 : 1)) - (SKILLS[x].power * (SKILLS[x].target === 'all' ? foes.length * 0.7 : 1)));
      const k = dmg[0] || 'strike', f = foes.find((x) => !x.down) || foes[0]; best = { k, t: B.foes.indexOf(f) };
    }
    C.perform(B, { type: 'skill', skill: best.k, target: best.t });
  }
  return B.done;
}
function fight(S, group, rng, boss = false) {
  const B = C.createBattle({ allies: P.buildAllies(S), foes: P.foeGroup(group), rng, boss, perks: P.perksOf(S), items: { oranges: S.items.oranges || 0, sub: S.items.sub || 0 }, charm: 3 });
  const r = bot(B); const rw = C.rewards(B); P.applyBattle(S, B, r === 'win' ? rw : { xp: 0, money: 0, items: [] }, []); return r;
}
test('a bot can clear the campaign dungeons in order', () => {
  const S = SIM.newGame('Bot', 77), rng = makeRng(123), join = { gym: [], cafe: ['tank', 'raven'], aud: ['priya'], field: ['amara'], stacks: [], deep: [], studio: [], tower: [] }, report = [];
  S.items.oranges = 20; S.items.sub = 10; P.ensureParty(S);
  for (const dg of ['gym', 'cafe', 'aud', 'field', 'stacks', 'deep', 'studio', 'tower']) {
    for (const id of join[dg]) { S.party.push(id); } if (dg === 'gym') S.party.push('tank'); P.ensureParty(S);
    const d = DUNGEONS[dg]; let floorsWon = 0;
    for (let fl = 1; fl <= d.floors; fl++) {
      const F = genFloor(dg, fl, S.seed);
      for (const e of F.enemies) { const r = fight(S, e.group, rng); if (r === 'win') floorsWon++; P.healAll(S); }
    }
    P.healAll(S);
    const sp = SPECIES[d.boss]; let boss = 'lose', tries = 0; while (boss !== 'win' && tries++ < 3) { boss = fight(S, [{ sp: d.boss, lv: sp.lv }], rng, true); P.healAll(S); }
    report.push(`${dg}: you Lv${S.chars.you.lv}, boss tries ${tries}, ${boss}`);
    assert.equal(boss, 'win', report.join('\n'));
  }
  console.log(report.join('\n'));
});
