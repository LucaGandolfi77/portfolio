import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ACTIONS, MAIN_SLOTS, isUnlocked, layoutActions, pinAction, unlockedBetween } from '../src/actions.js';
import { ALIENS, MAPS } from '../src/data.js';
import { mixPack } from '../src/encounters.js';
import { GameEngine } from '../src/engine.js';

const seeded = (n) => { let s = n; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const power = (ids) => ids.reduce((sum, id) => sum + ALIENS[id].hp + ALIENS[id].shield, 0);

test('the action bar starts small, grows with the level and never loses an action', () => {
  assert.equal(layoutActions(1).row.length, 4);
  assert.equal(layoutActions(1).tray.length, 0);
  for (let lv = 1; lv <= 12; lv++) {
    const { row, tray } = layoutActions(lv);
    assert.ok(row.length <= MAIN_SLOTS);
    assert.deepEqual([...row, ...tray].sort(), ACTIONS.filter((a) => a.level <= lv).map((a) => a.id).sort());
  }
  assert.equal(isUnlocked('squad', 8), false);
  assert.deepEqual(unlockedBetween(2, 4).map((a) => a.id), ['shield', 'home', 'orbit']);
});

test('pinning swaps the last slot, and a broken saved order is harmless', () => {
  const main = pinAction('cloak', 9);
  assert.equal(main.length, MAIN_SLOTS);
  assert.equal(main.at(-1), 'cloak');
  assert.ok(!pinAction('cloak', 2).includes('cloak'), 'a locked action cannot be pinned');
  assert.equal(layoutActions(9, ['nonsense', 'nova', 'nova']).row[0], 'nova');
});

test('mixed packs vary the species but keep the strength of the pack', () => {
  let mixed = 0;
  let ratio = 0;
  let n = 0;
  for (const id of ['1-1', '1-2', '2-3', '3-4']) {
    const { aliens } = MAPS[id];
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seeded(seed * 97);
      const lead = aliens[Math.floor(rng() * aliens.length)];
      const pack = mixPack({ rng }, lead, 4, aliens);
      assert.equal(pack[0], lead);
      assert.ok(pack.length <= 5 && pack.every((t) => aliens.includes(t)));
      if (new Set(pack).size > 1) mixed++;
      ratio += power(pack) / power(Array(4).fill(lead));
      n++;
    }
  }
  assert.ok(mixed / n > 0.4, `mixed ${mixed / n}`);
  assert.ok(ratio / n > 0.8 && ratio / n < 1.1, `strength ratio ${ratio / n}`);
});

test('shots carry their ammunition and destroyed units their speed, for the renderer', () => {
  const e = new GameEngine(seeded(5));
  e.createPilot('Look', 'mmo');
  Object.assign(e.state.player, { x: 3000, y: 2400 });
  e.state.aliens = [];
  const a = e.spawnAlien('streuner', e.state.player.x + 120, e.state.player.y);
  e.state.targetId = a.id;
  e.state.autoFire = true;
  e.selectAmmo('mcb25');
  e.step(0.05, {});
  assert.ok(e.state.lasers.some((l) => l.isPlayer && l.ammo === 'mcb25'));
  e.drainEvents();
  e.damageAlien(a, 1e6, true);
  const boom = e.drainEvents().find((ev) => ev.type === 'explosion');
  assert.ok(boom && Number.isFinite(boom.vx) && Number.isFinite(boom.vy));
});

test('every script is available offline', () => {
  const root = new URL('..', import.meta.url);
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of readdirSync(new URL('src', root))) assert.ok(sw.includes(`./src/${f}`), f);
});
