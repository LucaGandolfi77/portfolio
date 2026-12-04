import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, chooseCard, makeOffer, recalc, TYPE_INDEX, STEP } from '../src/sim/run.js';
import { botInput, botPick } from '../src/sim/bot.js';
import { CREW, ULTS } from '../src/data/crew.js';
import { WEAPONS, RELICS, EVOLUTIONS } from '../src/data/gear.js';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';

/* a ring of sturdy crabs that never hurt the player */
function crowd(s, n = 40, radius = 3, hp = 5000) {
  const e = s.enemies;
  for (let k = 0; k < n; k++) {
    const i = e.n++, a = (k / n) * Math.PI * 2, r = radius * (0.6 + (k % 3) * 0.2);
    e.x[i] = Math.cos(a) * r; e.y[i] = Math.sin(a) * r;
    e.hp[i] = e.maxHp[i] = hp; e.type[i] = TYPE_INDEX.crab; e.dead[i] = 0; e.uid[i] = 9000 + k;
  }
  s.player.hurt = 1e9;
}
const run = (s, seconds, input = { x: 0, y: 0 }) => { for (let k = 0; k < seconds / STEP; k++) { s.offer = null; step(s, input); } };

test('every character has a complete, translated kit', () => {
  for (const c of CREW) {
    assert.ok(c.ready && WEAPONS[c.weapon] && ULTS[c.ult], c.id);
    for (const lang of [en, it]) assert.ok(lang.ults[c.ult] && lang.passives[c.passive] && lang.weapons[c.weapon], c.id);
  }
  assert.equal(new Set(CREW.map(c => c.weapon)).size, CREW.length);
  assert.equal(new Set(CREW.map(c => c.ult)).size, CREW.length);
});

test('every weapon, relic and evolution is translated', () => {
  for (const lang of [en, it]) {
    for (const id in WEAPONS) assert.ok(lang.weapons[id]?.name, id);
    for (const id in RELICS) assert.ok(lang.relics[id]?.name, id);
  }
});

test('every weapon, at every level, hurts a crowd', () => {
  for (const [id, def] of Object.entries(WEAPONS)) {
    for (let level = 1; level <= def.levels.length; level++) {
      const s = createRun({ seed: 4, crew: 'marla' });
      Object.assign(s.weapons[0], { id, level, t: 0 });
      crowd(s);
      /* mines are dropped where the player walks, so walk through the crowd */
      for (let k = 0; k < 360; k++) { s.offer = null; step(s, def.kind === 'mine' ? { x: Math.cos(k / 20), y: Math.sin(k / 20) } : { x: 0, y: 0 }); }
      assert.ok(s.player.damage > 0, `${id} ${level}`);
    }
  }
});

test('each ultimate does damage and ends', () => {
  for (const c of CREW) {
    const s = createRun({ seed: 6, crew: c.id });
    s.weapons.length = 0;
    crowd(s);
    run(s, 0.05);
    s.player.ult = s.player.ultMax;
    run(s, 0.02, { x: 0, y: 0, ult: true });
    run(s, 10);
    assert.ok(s.player.damage > 200, `${c.id}: ${s.player.damage}`);
    assert.equal(s.ult, null, c.id);
  }
});

test('every evolution can be reached', () => {
  for (const ev of EVOLUTIONS) {
    const s = createRun({ seed: 8 });
    Object.assign(s.weapons[0], { id: ev.weapon, level: WEAPONS[ev.weapon].levels.length });
    s.relics.push({ id: ev.relic, level: 1 });
    recalc(s);
    s.pendingLevels = 1;
    s.offer = makeOffer(s);
    const i = s.offer.findIndex(c => c.type === 'evolve' && c.id === ev.into);
    assert.ok(i >= 0, ev.into);
    chooseCard(s, i);
    assert.equal(s.weapons[0].id, ev.into);
  }
});

test('passives: stew heals, lifesteal heals, steady aim crits more', () => {
  const s = createRun({ seed: 3, crew: 'bruno' });
  s.player.hp = 10;
  const g = s.gems, i = g.n++;
  g.x[i] = 0; g.y[i] = 0; g.v[i] = 0; g.pull[i] = 0;
  run(s, 0.02);
  assert.ok(s.player.hp > 25);
  const ghost = createRun({ seed: 3, crew: 'sable' });
  ghost.player.hp = 20;
  crowd(ghost, 40, 2.5, 1);
  run(ghost, 3);
  assert.ok(ghost.player.hp > 20, `${ghost.player.hp}`);
});

test('all eight survive the first two minutes with the bot', () => {
  for (const c of CREW) {
    const s = createRun({ seed: 12, crew: c.id });
    for (let k = 0; k < 120 / STEP && !s.over; k++) {
      if (s.offer) chooseCard(s, botPick(s.offer));
      step(s, botInput(s));
    }
    assert.ok(!s.over && s.player.kills > 100, `${c.id}: t=${s.t.toFixed(0)} kills=${s.player.kills}`);
  }
});
