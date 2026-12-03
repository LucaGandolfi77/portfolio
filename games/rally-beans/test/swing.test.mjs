import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SwingDetector } from '../js/swing.js';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const load = (n) => JSON.parse(fs.readFileSync(path.join(FIX, n + '.json'), 'utf8'));
function run(fx, opts = {}) {
  const d = new SwingDetector({ handedness: fx.handedness, ...opts });
  const out = [];
  for (const s of fx.samples) { const e = d.push(s); if (e) out.push(e); }
  return out;
}

for (const f of fs.readdirSync(FIX).filter((x) => x.endsWith('.json'))) {
  const fx = JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));
  test(`fixture ${fx.name}: ${fx.note || ''}`, () => {
    const events = run(fx);
    assert.equal(events.length, fx.expect.events.length, `expected ${fx.expect.events.length} event(s), got ${events.length}`);
    fx.expect.events.forEach((exp, i) => {
      const ev = events[i];
      for (const [k, v] of Object.entries(exp)) {
        if (k === 'power') assert.ok(ev.power >= v[0] && ev.power <= v[1], `power ${ev.power.toFixed(2)} not in ${v}`);
        else assert.equal(ev[k], v, `${k}: ${ev[k]} !== ${v}`);
      }
    });
  });
}

test('tPeak lands near the middle of the swing (it is the contact time for the hit window)', () => {
  const fx = load('forehand-topspin');
  const [ev] = run(fx);
  const t0 = fx.samples[15].t;                // hold ends after 15 samples, swing lasts 0.4 s
  assert.ok(Math.abs(ev.tPeak - (t0 + 200)) < 50, `tPeak ${ev.tPeak} vs ${t0 + 200}`);
  assert.ok(ev.tEnd > ev.tPeak && ev.tEnd - ev.tPeak < 250);
});

test('power is relative to the player: the same swing is stronger for a gentler reference', () => {
  const fx = load('forehand-topspin');
  const strong = run(fx, { sRef: 3.5 })[0];
  const normal = run(fx, { sRef: 7 })[0];
  assert.ok(strong.power > normal.power);
  assert.equal(strong.power, 1.4);               // clamped
  assert.equal(strong.powerShot, true);
  assert.ok(strong.ratio > 1.4, 'unclamped ratio is kept for scoring');
});

test('a gentle player (low reference) still gets events from a slow swing', () => {
  const fx = load('lob');
  assert.equal(run(fx, { sRef: 3.5 }).length, 1);
});

test('handedness mirrors the side: the same trajectory is a backhand for a left-hander', () => {
  const fx = load('forehand-topspin');
  const [ev] = run(fx, { handedness: 'left' });
  assert.equal(ev.side, 'backhand');
});

test('flush() finishes a swing when the finger is lifted', () => {
  const fx = load('forehand-flat');
  const d = new SwingDetector();
  let got = null, lastT = 0;
  for (const s of fx.samples) {
    if (s.t > 760) break;                        // stop in the middle of the swing
    d.push(s); lastT = s.t;
  }
  got = d.flush(lastT + 10);
  assert.ok(got, 'event on release');
  assert.equal(got.side, 'forehand');
  assert.equal(d.flush(lastT + 20), null, 'nothing left to flush');
});

test('current speed is exposed for the live meter and returns to ~0 at rest', () => {
  const fx = load('forehand-topspin');
  const d = new SwingDetector();
  let max = 0;
  for (const s of fx.samples) { d.push(s); max = Math.max(max, d.currentSpeed); }
  assert.ok(max > 5, `max ${max}`);
  assert.ok(d.currentSpeed < 1.5, `rest ${d.currentSpeed}`);
});

test('cooldown stops one swing from being counted twice', () => {
  const fx = load('forehand-topspin');
  assert.equal(run(fx).length, 1);
});
