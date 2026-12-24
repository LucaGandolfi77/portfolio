/* The score cannot be heard by a test, but wrong notes can be counted. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS } from '../js/audio/sound.js';
import { OPS } from '../js/data/ops/index.js';
import { STORY } from '../js/data/story.js';
test('no note of a tune rubs against its chord', () => {
  for (const [id, m] of Object.entries(MOODS)) {
    assert.equal(m.mel.length, m.ch.length * 2, id);
    m.mel.forEach((ph, i) => { const pc = m.ch[i % m.ch.length].map((n) => n % 12); let last = -1; for (const [b, n] of ph) { assert.ok(b > last && b < 6, `${id} ${i}: beats in order`); last = b; assert.ok(n >= 67 && n <= 84, `${id} ${i}: range`); assert.ok(pc.includes(n % 12) || !pc.some((q) => [1, 11].includes((q - n % 12 + 12) % 12)), `${id} phrase ${i} note ${n}`); } });
    for (const a of m.ar) assert.ok(m.ch.every((c) => c[a] != null));
  }
});
test('every mood named by the story and the operations exists', () => { const used = JSON.stringify([OPS, STORY]).match(/"mood":"(\w+)"/g).map((s) => s.slice(8, -1)); assert.ok(used.length > 8); for (const m of used) assert.ok(MOODS[m], m); });
test('the ear in the dark: louder and higher as the tip nears a leak', async () => {
  const { nearness } = await import('../js/audio/sound.js'); const at = (d) => nearness({ leakAt: () => d }); assert.ok(at(.05) > at(.2) && at(.2) > at(.4)); assert.equal(at(9), 0); assert.equal(at(0), 1);
});
