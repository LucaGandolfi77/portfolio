import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, hitEnemy, TYPE_INDEX, STEP, CAP } from '../src/sim/run.js';
import { ISLANDS, ENEMIES } from '../src/data/islands.js';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';

const run = (s, seconds, before) => { for (let k = 0; k < seconds / STEP && !s.over; k++) { s.offer = null; before?.(); step(s, { x: 0, y: 0 }); } };

test('five islands, each with a known cast, a boss and a name', () => {
  assert.equal(Object.keys(ISLANDS).length, 5);
  for (const isl of Object.values(ISLANDS)) {
    for (const w of isl.waves) for (const t in w.mix) assert.ok(ENEMIES[t], `${isl.id} ${t}`);
    for (const e of isl.events) assert.ok(ENEMIES[e.type], e.type);
    assert.ok(ENEMIES[isl.boss].boss && ENEMIES[isl.boss].moves.length);
    for (const lang of [en, it]) assert.ok(lang.islands[isl.id] && lang.bosses[isl.boss], isl.id);
  }
  assert.equal(new Set(Object.values(ISLANDS).map(i => i.boss)).size, 5);
});

test('each boss arrives on time, attacks, and its defeat wins the voyage', () => {
  for (const id in ISLANDS) {
    const s = createRun({ seed: 3, island: id, duration: 300 });
    s.t = 299.9;
    s.eventIdx = s.island.events.length;
    s.weapons.length = 0;
    s.player.hp = s.player.maxHp = 1e9;
    run(s, 0.2);
    assert.ok(s.boss && s.bossSpawned, id);
    let fired = 0;
    run(s, 25, () => { fired = Math.max(fired, s.hazards.n + s.marks.n); });
    assert.ok(fired > 0 || s.player.hp < 1e9, `${id} never attacked`);
    assert.ok(!s.over, id);
    const uid = s.boss.uid;
    for (let i = 0; i < s.enemies.n; i++) if (s.enemies.uid[i] === uid) hitEnemy(s, i, 1e9);
    run(s, STEP);
    assert.ok(s.over && s.won, id);
    assert.equal(s.boss, null);
  }
});

test('a ten-minute voyage stretches the schedule', () => {
  const s = createRun({ seed: 2, island: 'fogbone', duration: 600 });
  s.weapons.length = 0; /* no level-ups, so the huge health below stays */
  s.player.hp = s.player.maxHp = 1e9;
  run(s, 301);
  assert.ok(!s.bossSpawned && !s.over);
  assert.ok(s.eventIdx >= 2 && s.eventIdx < s.island.events.length);
});

test('enemy fire and warning circles hurt, armour helps', () => {
  const s = createRun({ seed: 2 });
  s.weapons.length = 0;
  const h = s.hazards, i = h.n++;
  h.x[i] = 0; h.y[i] = 0; h.life[i] = 1; h.damage[i] = 20;
  run(s, STEP);
  assert.equal(s.player.maxHp - s.player.hp, 20 - s.stats.armor);
  assert.equal(h.n, 0);
});

test('ranged enemies shoot', () => {
  const s = createRun({ seed: 5, island: 'ember' });
  s.weapons.length = 0;
  s.spawnAcc = -1e9;
  const e = s.enemies, i = e.n++;
  e.x[i] = 6; e.y[i] = 0; e.hp[i] = e.maxHp[i] = 1e6; e.type[i] = TYPE_INDEX.imp; e.uid[i] = 7; e.phase[i] = 0;
  let seen = 0;
  run(s, 8, () => { seen = Math.max(seen, s.hazards.n); });
  assert.ok(seen > 0 && seen <= CAP.hazards);
});
