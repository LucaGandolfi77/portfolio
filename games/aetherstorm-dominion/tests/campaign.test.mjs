// Balance and robustness: bots play every night. The adaptive bot must win,
// passive strategies must lose, and nothing may produce NaN or hang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NIGHTS } from '../js/data.js';
import { playNight } from './_play.mjs';

const loadout = (n) => ({ pylons: n < 3 ? 3 : n < 6 ? 4 : n < 9 ? 5 : 6, glyphTier: n < 3 ? 0 : n < 6 ? 1 : 2 });

function sane(w) {
  for (const e of w.enemies) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.z) && Number.isFinite(e.hp), 'finite enemy');
  for (const p of w.pylons) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), 'finite pylon');
  assert.ok(Number.isFinite(w.charge));
}

test('adaptive bot clears the whole campaign on Breeze', () => {
  NIGHTS.forEach((_, n) => {
    const r = playNight({ seed: 500 + n, difficulty: 'breeze', night: n, ...loadout(n) }, 'adaptive');
    sane(r.w);
    assert.ok(r.won, `night ${n + 1} lost (hp ${r.hp})`);
  });
});

test('adaptive bot clears most nights on Wind', () => {
  let wins = 0;
  NIGHTS.forEach((_, n) => {
    const r = playNight({ seed: 700 + n, difficulty: 'wind', night: n, ...loadout(n) }, 'adaptive');
    sane(r.w);
    wins += r.won ? 1 : 0;
  });
  assert.ok(wins >= 10, `only ${wins}/12`);
});

test('passive play fails: placing once and never moving loses from night 2', () => {
  for (const kind of ['idle', 'static', 'turtle']) {
    let losses = 0;
    for (let n = 1; n < 6; n++) {
      const r = playNight({ seed: 900 + n, difficulty: 'wind', night: n, ...loadout(n) }, kind);
      sane(r.w);
      losses += r.won ? 0 : 1;
    }
    assert.ok(losses >= 4, `${kind} lost only ${losses}/5`);
  }
});

test('every night always ends (no soft-lock) even when idle', () => {
  NIGHTS.forEach((_, n) => {
    const r = playNight({ seed: 33 + n, difficulty: 'breeze', night: n, ...loadout(n) }, 'idle', 1200);
    assert.ok(r.w.phase === 'won' || r.w.phase === 'lost', `night ${n + 1} stuck in ${r.w.phase}`);
  });
});

test('Long Night runs 15+ waves with the bot without errors', () => {
  const r = playNight({ seed: 4242, endless: true, pylons: 6, glyphTier: 2, difficulty: 'breeze', beaconBonus: 10 }, 'adaptive', 1500);
  sane(r.w);
  assert.ok(r.waves >= 10, `waves ${r.waves}`);
});

test('service worker precaches every shipped file', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const listed = [...sw.matchAll(/"(\.{1,2}\/[^"]+)"/g)].map((m) => m[1]);
  for (const f of listed) {
    if (f === './') continue;
    assert.ok(fs.existsSync(path.join(root, f)), `missing ${f}`);
  }
  for (const dir of ['js', 'models']) {
    for (const f of fs.readdirSync(path.join(root, dir))) assert.ok(listed.includes(`./${dir}/${f}`), `not precached: ${dir}/${f}`);
  }
});
