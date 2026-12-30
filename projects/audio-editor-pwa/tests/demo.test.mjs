import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoMix, DEMO_DURATION, DEMO_SAMPLE_RATE } from '../js/demo.js';

test('demo mix: tre tracce, stereo pad, durata e livelli coerenti', () => {
  const mix = createDemoMix();
  assert.equal(mix.length, 3);
  assert.deepEqual(mix.map(t => t.name), ['Pulse Kit', 'Sub Current', 'Glass Tide']);
  assert.equal(mix[0].channels.length, 1);
  assert.equal(mix[1].channels.length, 1);
  assert.equal(mix[2].channels.length, 2);
  const expected = Math.round(DEMO_SAMPLE_RATE * DEMO_DURATION);
  for (const track of mix) {
    for (const ch of track.channels) {
      assert.equal(ch.length, expected);
      let peak = 0, energy = 0;
      for (let i = 0; i < ch.length; i += 7) {
        const v = ch[i];
        assert.ok(Number.isFinite(v), 'campione finito');
        peak = Math.max(peak, Math.abs(v));
        energy += v * v;
      }
      assert.ok(peak > 0.05, `${track.name} non è silenziosa`);
      assert.ok(peak <= 1.0, `${track.name} in clip`);
      assert.ok(energy > 0, `${track.name} ha energia`);
    }
  }
  assert.ok(mix.every(t => t.color && t.volume > 0));
});

test('demo mix: sintesi deterministica', () => {
  const a = createDemoMix();
  const b = createDemoMix();
  for (let t = 0; t < a.length; t++) {
    for (let c = 0; c < a[t].channels.length; c++) {
      assert.equal(a[t].channels[c][0], b[t].channels[c][0]);
      assert.equal(a[t].channels[c][2000], b[t].channels[c][2000]);
      assert.equal(a[t].channels[c].at(-1), b[t].channels[c].at(-1));
    }
  }
  const short = createDemoMix({ duration: 1, sampleRate: 8000 });
  assert.equal(short[0].channels[0].length, 8000);
});
