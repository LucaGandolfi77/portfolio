import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addCircle, addBox, addFloor, groundAt, move, blocked } from '../src/sim/world.js';
import { P, createPlayer, press, updatePlayer, createEnemy, updateEnemy, coordinateEnemies, dist, WEAPONS, ngDef, updateHazards, GEYSER, hitPlayer, pickLockTarget, updateProjectiles, setDerived } from '../src/sim/combat.js';
import { derive, baseStats, levelUp, levelCost, levelOf } from '../src/sim/stats.js';
import { createRng } from '../src/sim/rng.js';
import { createGovernor } from '../src/sim/quality.js';

const DT = 1 / 60;
const SWORDSMAN = {
  id: 'dummy', hp: 100, poise: 30, radius: 0.5, speed: 3, turn: 6, aggro: 10, leash: 30, cooldown: 1, parryStagger: 1.6,
  attacks: [{ name: 'cut', windup: 0.5, active: 0.15, recover: 0.5, dmg: 20, range: 1.6, arc: 1.6 }],
};
const state = () => ({ stats: baseStats(), equipped: [], leftHand: 'buckler', flaskLevel: 0 });
const setup = () => {
  const world = createWorld();
  const d = derive(state());
  const p = createPlayer(d, 0, 0, 0);
  return { world, p, ev: [], rng: createRng(7) };
};
const run = (secs, fn) => { for (let t = 0; t < secs; t += DT) fn(); };

test('a light attack spends stamina, lands once and recovers', () => {
  const { world, p, ev } = setup();
  const e = createEnemy(SWORDSMAN, 0, 2, Math.PI);
  press(p, 'light');
  updatePlayer(p, DT, 0, 0, world, [e], ev);
  assert.equal(p.state, 'light');
  assert.equal(p.stamina, p.d.maxStamina - P.light.stam);
  run(0.6, () => updatePlayer(p, DT, 0, 0, world, [e], ev));
  assert.equal(ev.filter(x => x.type === 'hit').length, 1);
  assert.ok(e.hp < 100);
  assert.equal(p.state, 'idle');
});

test('stamina regenerates after a pause, not while attacking', () => {
  const { world, p, ev } = setup();
  p.stamina = 10; p.spentAt = p.clock;
  run(0.3, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.equal(p.stamina, 10);
  run(1.5, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.ok(p.stamina > 30);
});

test('dodging gives i-frames that ignore a blow', () => {
  const { world, p, ev } = setup();
  press(p, 'dodge');
  run(0.1, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.ok(p.iframes);
  const r = hitPlayer(p, 30, { x: 0, z: 2 }, ev, null);
  assert.equal(r, 'dodged');
  assert.equal(p.hp, p.d.maxHp);
  run(0.6, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.equal(p.iframes, false);
});

test('a timed Golden Parry staggers the attacker and opens a riposte', () => {
  const { world, p, ev, rng } = setup();
  const e = createEnemy(SWORDSMAN, 0, 1.6, Math.PI);
  e.state = 'chase'; e.aggro = true; e.cd = 0;
  /* wait for the wind-up, then parry just before the blow */
  let parried = false;
  for (let i = 0; i < 200 && !parried; i++) {
    if (e.state === 'windup' && e.t > e.attack.windup - 0.08 && p.state === 'idle') press(p, 'parry');
    updatePlayer(p, DT, 0, 0, world, [e], ev);
    updateEnemy(e, DT, p, world, rng, ev);
    parried = ev.some(x => x.type === 'parry');
  }
  assert.ok(parried, 'parry happened');
  assert.equal(p.hp, p.d.maxHp);
  assert.equal(e.state, 'stagger');
  assert.ok(e.parried);
  /* riposte: a light attack now is a critical blow */
  while (p.state !== 'idle') updatePlayer(p, DT, 0, 0, world, [e], ev);
  const before = e.hp;
  press(p, 'light');
  updatePlayer(p, DT, 0, 0, world, [e], ev);
  assert.equal(p.state, 'riposte');
  run(0.4, () => updatePlayer(p, DT, 0, 0, world, [e], ev));
  const dealt = before - e.hp;
  assert.ok(dealt >= P.riposte.dmg * P.riposte.mult * 0.9 || !e.alive, `riposte dealt ${dealt}`);
});

test('a late parry only guards, and guarding costs stamina', () => {
  const { p, ev } = setup();
  p.state = 'guard'; p.t = 1; p.guardHeld = true;
  const st = p.stamina;
  const r = hitPlayer(p, 20, { x: 0, z: 2 }, ev, null);
  assert.equal(r, 'block');
  assert.ok(p.stamina < st);
  assert.equal(p.hp, p.d.maxHp);
});

test('a blow from behind ignores the guard', () => {
  const { p, ev } = setup();
  p.state = 'guard'; p.guardHeld = true;
  assert.equal(hitPlayer(p, 20, { x: 0, z: -2 }, ev, null), 'hurt');
  assert.equal(p.hp, p.d.maxHp - 20);
});

test('enemies telegraph before they strike', () => {
  const { world, p, ev, rng } = setup();
  const e = createEnemy(SWORDSMAN, 0, 1.8, Math.PI);
  let teleT = -1, strikeT = -1, t = 0;
  run(3, () => {
    t += DT;
    updateEnemy(e, DT, p, world, rng, ev);
    if (teleT < 0 && ev.some(x => x.type === 'telegraph')) teleT = t;
    if (strikeT < 0 && ev.some(x => x.type === 'enemy-strike')) strikeT = t;
  });
  assert.ok(teleT > 0 && strikeT > teleT);
  assert.ok(strikeT - teleT >= SWORDSMAN.attacks[0].windup - 0.02);
  assert.ok(p.hp < p.d.maxHp);
});

test('flasks heal and run out', () => {
  const { world, p, ev } = setup();
  p.hp = 10;
  for (let i = 0; i < 4; i++) { press(p, 'flask'); run(1.2, () => updatePlayer(p, DT, 0, 0, world, [], ev)); }
  assert.equal(p.flasks, 0);
  assert.ok(ev.some(x => x.type === 'empty-flask'));
  assert.equal(p.hp, Math.min(p.d.maxHp, 10 + 3 * p.d.flaskHeal));
});

test('being hit while drinking interrupts the flask', () => {
  const { world, p, ev } = setup();
  p.hp = 50;
  press(p, 'flask');
  run(0.2, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  hitPlayer(p, 15, { x: 0, z: -3 }, ev, null);
  run(1.2, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.equal(p.flasks, 3);
});

test('death when life runs out', () => {
  const { p, ev } = setup();
  hitPlayer(p, 999, { x: 0, z: -2 }, ev, null);
  assert.equal(p.state, 'dead');
  assert.ok(ev.some(x => x.type === 'death'));
});

test('lock-on picks the enemy in front, not behind', () => {
  const { p } = setup();
  const front = createEnemy(SWORDSMAN, 0, 8), back = createEnemy(SWORDSMAN, 0, -3);
  assert.equal(pickLockTarget(p, [back, front]), front);
});

test('collision keeps the player out of columns and walls', () => {
  const w = createWorld();
  addCircle(w, 0, 2, 0.8);
  addBox(w, 0, 6, 10, 1);
  const e = { x: 0, z: 0, y: 0 };
  move(w, e, 0, 10, 0.4);
  assert.ok(e.z < 5.5 - 0.39, `stopped by wall at ${e.z}`);
  assert.ok(Math.hypot(e.x, e.z - 2) >= 1.19);
  assert.ok(blocked(w, 0, 0, 0, 10));
  assert.ok(!blocked(w, 0, 0, 0, 4));
});

test('terraces: ramps rise between flat floors', () => {
  const w = createWorld();
  addFloor(w, { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y0: 0 });
  addFloor(w, { minX: -10, maxX: 10, minZ: 10, maxZ: 14, y0: 0, y1: 2 });
  addFloor(w, { minX: -10, maxX: 10, minZ: 14, maxZ: 30, y0: 2 });
  assert.equal(groundAt(w, 0, 5), 0);
  assert.equal(groundAt(w, 0, 12), 1);
  assert.equal(groundAt(w, 0, 20), 2);
});

test('the chaos spell is a projectile that burns enemies', () => {
  const { world, p, ev } = setup();
  p.spell = 'isfet_flame';
  const e = createEnemy(SWORDSMAN, 0, 6, Math.PI);
  press(p, 'spell');
  run(1.2, () => { updatePlayer(p, DT, 0, 0, world, [e], ev); updateProjectiles(world, DT, p, [e], ev); });
  assert.ok(ev.some(x => x.type === 'chaos-spell'));
  assert.ok(e.hp < 100);
});

test('levelling: costs rise, stats change derived numbers', () => {
  const s = baseStats();
  assert.equal(levelOf(s), 1);
  assert.ok(levelCost(2) > levelCost(1));
  const ka = levelUp(s, 'vitality', 10000);
  assert.equal(s.vitality, 2);
  assert.equal(ka, 10000 - levelCost(1));
  assert.equal(levelUp(s, 'strength', 0), -1);
  const st = { stats: s, equipped: [], leftHand: 'buckler' };
  assert.ok(derive(st).maxHp > derive({ ...st, stats: baseStats() }).maxHp);
  const amulets = { tyet: { effect: { flask: 0.25 } } };
  assert.ok(derive({ ...st, equipped: ['tyet'] }, amulets).flaskHeal > derive(st, amulets).flaskHeal);
  const p = createPlayer(derive(st));
  setDerived(p, derive({ ...st, equipped: ['tyet'] }, amulets), true);
  assert.equal(p.hp, p.d.maxHp);
});

test('the quality governor steps down on slow frames and back up on fast ones', () => {
  const g = createGovernor(1);
  let changed = null;
  for (let i = 0; i < 200 && !changed; i++) changed = g.sample(1 / 25);
  assert.ok(changed);
  assert.equal(g.level, 2);
  for (let i = 0; i < 2000; i++) g.sample(1 / 120);
  assert.ok(g.level < 2);
});

test('a pack takes turns: only one enemy presses the attack, the others wait on a ring', () => {
  const { world, p, ev, rng } = setup();
  const pack = [0, 1, 2].map(i => createEnemy({ ...SWORDSMAN, id: 'pack' }, -2 + i * 2, 3, Math.PI));
  let both = 0, maxD = 0;
  run(6, () => {
    p.hp = p.d.maxHp;
    coordinateEnemies(pack, p);
    for (const e of pack) updateEnemy(e, DT, p, world, rng, ev);
    if (pack.filter(e => e.state === 'windup' || e.state === 'active').length > 1) both++;
    for (const e of pack) if (!e.token) maxD = Math.max(maxD, dist(e, p));
  });
  assert.equal(both, 0);
  assert.ok(pack.some(e => !e.token));
  assert.ok(maxD > 3.5);
});

test('held wind-ups and feints happen, and a feint is followed by a real attack', () => {
  const { world, p, ev, rng } = setup();
  const e = createEnemy({ ...SWORDSMAN, delay: 0.5, feint: 0.5 }, 0, 1.8, Math.PI);
  let feints = 0, holds = 0, strikes = 0;
  run(20, () => {
    p.hp = p.d.maxHp;
    updateEnemy(e, DT, p, world, rng, ev);
    if (e.state === 'windup' && e.t < DT * 1.5 && e.hold > 0) holds++;
    for (const x of ev) { if (x.type === 'feint') feints++; if (x.type === 'enemy-strike') strikes++; }
    ev.length = 0;
  });
  assert.ok(feints > 0 && holds > 0 && strikes > 0);
});

test('a boss roars into its second phase and calls for help', () => {
  const { world, p, ev, rng } = setup();
  const e = createEnemy({ ...SWORDSMAN, boss: true, summon: { type: 'dummy', n: 2 } }, 0, 2.5, Math.PI);
  e.state = 'chase'; e.hp = e.maxHp * 0.4;
  updateEnemy(e, DT, p, world, rng, ev);
  assert.equal(e.phase, 2);
  assert.equal(e.state, 'roar');
  assert.ok(ev.some(x => x.type === 'summon' && x.n === 2));
  run(1.6, () => updateEnemy(e, DT, p, world, rng, ev));
  assert.ok(p.hp < p.d.maxHp);
  assert.equal(e.state === 'roar', false);
});

test('a sweeping beam cannot be parried but can be dodged', () => {
  const SUN = { ...SWORDSMAN, boss: true, static: true, attacks: [{ name: 'sweep', kind: 'sweep', windup: 0.3, active: 1.0, recover: 0.5, dmg: 30, range: 20, width: 0.8, spanA: 1.0 }] };
  const { world, p, ev, rng } = setup();
  const e = createEnemy(SUN, 0, 8, Math.PI);
  e.phase = 2;
  p.guardHeld = false;
  run(3, () => { if (e.state === 'active' && p.state !== 'parry') press(p, 'parry'); updatePlayer(p, DT, 0, 0, world, [e], ev); updateEnemy(e, DT, p, world, rng, ev); });
  assert.ok(p.hp < p.d.maxHp, 'parry does not stop it');
  assert.ok(ev.some(x => x.type === 'beam' && x.sweep));
  /* the same sweep, dodged as it crosses: no harm */
  const b = setup(), e2 = createEnemy(SUN, 0, 8, Math.PI);
  e2.phase = 2;
  run(3, () => { b.p.iframes = e2.state === 'active'; b.p.state = 'dodge'; updateEnemy(e2, DT, b.p, b.world, b.rng, b.ev); });
  assert.equal(b.p.hp, b.p.d.maxHp);
});

const swingAll = (p, world, enemies, ev, action, n) => {
  const seen = [];
  for (let i = 0; i < n; i++) {
    press(p, action);
    run(0.12, () => updatePlayer(p, DT, 0, 0, world, enemies, ev));
    seen.push(p.combo);
    run(0.6, () => updatePlayer(p, DT, 0, 0, world, enemies, ev));
  }
  return seen;
};

test('each weapon has its own light chain, and the twins chain four blows', () => {
  for (const [id, w] of Object.entries(WEAPONS)) {
    const { world, p, ev } = setup();
    p.weapon = id; p.stamina = 1e4; p.d.maxStamina = 1e4;
    let combos = [];
    for (let i = 0; i < w.light.length + 1; i++) {
      press(p, 'light');
      ev.length = 0;
      for (let k = 0; k < 200 && !ev.some(x => x.type === 'swing'); k++) updatePlayer(p, DT, 0, 0, world, [], ev);
      combos.push(p.combo);
      const a = w.light[p.combo];
      run(a.windup + a.active + a.recover * 0.6, () => updatePlayer(p, DT, 0, 0, world, [], ev));
    }
    assert.deepEqual(combos, [...w.light.map((_, i) => i), 0], id);
  }
});

test('the glaive reaches farther than the khopesh', () => {
  for (const [id, far] of [['khopesh', false], ['glaive', true]]) {
    const { world, p, ev } = setup();
    p.weapon = id;
    const e = createEnemy(SWORDSMAN, 0, 4.2, Math.PI);
    press(p, 'light');
    run(0.5, () => updatePlayer(p, DT, 0, 0, world, [e], ev));
    assert.equal(e.hp < e.maxHp, far, id);
  }
});

test('heavy at the end of a roll becomes a leaping attack that covers ground', () => {
  const { world, p, ev } = setup();
  press(p, 'dodge');
  run(0.3, () => updatePlayer(p, DT, 0, 1, world, [], ev));
  press(p, 'heavy');
  let leapt = false;
  const z0 = p.z;
  run(0.6, () => { updatePlayer(p, DT, 0, 0, world, [], ev); if (p.state === 'leap') leapt = true; });
  assert.ok(leapt);
  assert.ok(p.z - z0 > 2.5);
});

test('a dodge can pull a blow early in its wind-up; the twins cancel right after the hit', () => {
  const { world, p, ev } = setup();
  p.weapon = 'glaive';
  press(p, 'heavy');
  run(0.12, () => updatePlayer(p, DT, 0, 0, world, [], ev));
  assert.equal(p.state, 'heavy');
  press(p, 'dodge');
  updatePlayer(p, DT, 0, 0, world, [], ev);
  assert.equal(p.state, 'dodge');
  const b = setup();
  b.p.weapon = 'twin';
  press(b.p, 'light');
  const a = WEAPONS.twin.light[0];
  run(a.windup + a.active + 0.03, () => updatePlayer(b.p, DT, 0, 0, b.world, [], b.ev));
  press(b.p, 'dodge');
  updatePlayer(b.p, DT, 0, 0, b.world, [], b.ev);
  assert.equal(b.p.state, 'dodge');
});

test('the bow looses arrows (three on a heavy) that hurt enemies at range', () => {
  const { world, p, ev } = setup();
  p.weapon = 'bow';
  const e = createEnemy(SWORDSMAN, 0, 12, Math.PI);
  press(p, 'heavy');
  run(0.7, () => { updatePlayer(p, DT, 0, 0, world, [e], ev); });
  assert.equal(world.projectiles.filter(q => q.on && q.owner === 'player').length, 3);
  run(1, () => updateProjectiles(world, DT, p, [e], ev));
  assert.ok(e.hp < e.maxHp);
});

test('the twin blades leave no hand for the buckler', () => {
  const s = state();
  const withShield = derive(s);
  const twin = derive({ ...s, weapon: 'twin' });
  assert.ok(twin.parryWindow < withShield.parryWindow);
  assert.ok(twin.guardChip > 0 && withShield.guardChip === 0);
});

test('flame geysers warn, then burn whoever stands in them, unless they are rolling', () => {
  const { world, p, ev } = setup();
  const h = { x: 0, z: 0, r: 1.6, period: 3, offset: 0 };
  const e = createEnemy(SWORDSMAN, 0.8, 0.5, 0);
  let warned = -1, burst = -1;
  for (let t = 0.5; t < 3.4; t += DT) {
    updateHazards([h], t, DT, p, [e], ev);
    if (warned < 0 && ev.some(x => x.type === 'geyser-warn')) warned = t;
    if (burst < 0 && ev.some(x => x.type === 'geyser')) burst = t;
  }
  assert.ok(warned > 0 && burst > warned && burst - warned >= GEYSER.warn - 0.05);
  assert.equal(p.hp, p.d.maxHp - GEYSER.dmg);
  assert.ok(e.hp < e.maxHp);
  const b = setup();
  b.p.iframes = true;
  for (let t = 2.9; t < 3.3; t += DT) updateHazards([{ ...h }], t, DT, b.p, [], b.ev);
  assert.equal(b.p.hp, b.p.d.maxHp);
});

test('New Game+ makes enemies tougher and bosses call more help', () => {
  const herald = { ...SWORDSMAN, boss: true, summon: { type: 'dummy', n: 2 } };
  const ng1 = ngDef(herald, 1), ng3 = ngDef(herald, 3);
  assert.ok(ng1.hp > herald.hp && ng3.hp > ng1.hp);
  assert.ok(ng1.attacks[0].dmg > herald.attacks[0].dmg);
  assert.ok(ng1.attacks[0].windup < herald.attacks[0].windup);
  assert.equal(ng1.summon.n, 3);
  assert.equal(ngDef(herald, 0), herald);
  const shade = { ...SWORDSMAN, passive: true };
  assert.equal(ngDef(shade, 2), shade);
});

test('the Lake of Fire: a causeway runs from shore to shore, and the lake stops you', async () => {
  const { ZONES, buildWorld, LAKE } = await import('../src/game/zones.js');
  const z = ZONES.fire;
  const world = buildWorld(z, { gate_apep_in: true, gate_apep_out: true });
  const p = createPlayer(derive(state()), 0, -2, 0);
  for (let i = 0; i < 2000 && p.z < 115; i++) move(world, p, 0, 0.1, p.radius);
  assert.ok(p.z > 114, `walked the causeway to ${p.z}`);
  const q = createPlayer(derive(state()), 0, 30, 0);
  for (let i = 0; i < 200; i++) move(world, q, 0.1, 0, q.radius);
  assert.ok(q.x < LAKE.causeway, `stopped at the lake edge: ${q.x}`);
  /* the barque is in reach of the causeway */
  const ra = z.npcs.find(n => n.id === 'ra');
  assert.ok(Math.hypot(ra.x - LAKE.causeway, 0) < ra.range);
});
