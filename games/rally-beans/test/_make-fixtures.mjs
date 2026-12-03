/* Generates SYNTHETIC swing fixtures (min-jerk motion + noise, 30 fps). Run: node test/_make-fixtures.mjs
   Real recordings made with the dev recorder (index.html?dev) use the same JSON format and can simply be
   dropped into test/fixtures/ with an `expect` block. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const minJerk = (u) => { u = Math.min(1, Math.max(0, u)); return 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5; };
const NOSE_Y = 0.85, DT = 1000 / 30;

/** segments: [{from:[x,y], to:[x,y], dur: seconds}] played back to back; holds before and after. */
function make({ segments, hold = [0.5, 0.5], hand = 'right', mirror = false, noise = 0.008 }) {
  const samples = [];
  const first = segments[0].from, last = segments[segments.length - 1].to;
  let t = 0;
  const push = (x, y, vis = 1) => {
    const m = mirror ? -1 : 1;
    samples.push({ t: Math.round((t + (rnd() - 0.5) * 4) * 10) / 10, x: +(m * x + gauss() * noise).toFixed(4), y: +(y + gauss() * noise).toFixed(4), vis, noseY: NOSE_Y });
    t += DT;
  };
  for (let i = 0; i < hold[0] * 30; i++) push(first[0], first[1]);
  for (const s of segments) {
    const n = Math.round(s.dur * 30);
    for (let i = 1; i <= n; i++) {
      const k = minJerk(i / n);
      push(s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k);
    }
  }
  for (let i = 0; i < hold[1] * 30; i++) push(last[0], last[1]);
  return { hand, samples };
}
const write = (name, expect, data, note) => {
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ name, note, handedness: data.hand, expect, samples: data.samples }));
};
fs.mkdirSync(OUT, { recursive: true });

write('forehand-topspin', { events: [{ side: 'forehand', spin: 'topspin', kind: 'drive', power: [0.8, 1.15] }] },
  make({ segments: [{ from: [0.9, -1.1], to: [0.5, 0.2], dur: 0.4 }] }), 'low-to-high on the racket side');
write('backhand-slice', { events: [{ side: 'backhand', spin: 'slice', kind: 'drive', power: [0.75, 1.15] }] },
  make({ segments: [{ from: [-0.2, 0.4], to: [-1.3, -0.5], dur: 0.42 }] }), 'high-to-low on the other side');
write('forehand-flat', { events: [{ side: 'forehand', spin: 'flat', kind: 'drive', power: [0.8, 1.2] }] },
  make({ segments: [{ from: [1.2, -0.3], to: [-0.3, -0.2], dur: 0.42 }] }), 'horizontal across the body');
write('smash', { events: [{ side: 'forehand', spin: 'flat', kind: 'smash', powerShot: true }] },
  make({ segments: [{ from: [0.3, 1.9], to: [0.4, 0.2], dur: 0.34 }] }), 'overhead, wrist above the nose at the peak');
write('lob', { events: [{ kind: 'lob', spin: 'flat' }] },
  make({ segments: [{ from: [0.6, -0.9], to: [0.7, 0.5], dur: 0.75 }] }), 'slow and upward');
write('drop-shot', { events: [{ kind: 'drop' }] },
  make({ segments: [{ from: [0.5, -0.2], to: [0.8, 0.1], dur: 0.283 }] }), 'very slow');
write('left-hander-forehand', { events: [{ side: 'forehand', spin: 'topspin', kind: 'drive' }] },
  make({ segments: [{ from: [0.9, -1.1], to: [0.5, 0.2], dur: 0.4 }], hand: 'left', mirror: true }), 'left hand, mirrored forehand');
write('two-swings', { events: [{ side: 'forehand', spin: 'topspin' }, { side: 'backhand', spin: 'slice' }] },
  make({ segments: [{ from: [0.9, -1.1], to: [0.5, 0.2], dur: 0.4 }, { from: [0.5, 0.2], to: [-0.2, 0.4], dur: 0.8 }, { from: [-0.2, 0.4], to: [-1.3, -0.5], dur: 0.42 }] }), 'a pause long enough to be two swings');
write('no-swing-hover', { events: [] },
  make({ segments: [{ from: [0.6, -0.4], to: [0.7, -0.3], dur: 3 }], noise: 0.012 }), 'hand hovering with tracking noise');
write('no-swing-walk', { events: [] },
  make({ segments: [{ from: [0.2, -0.9], to: [1.2, 0.2], dur: 2.2 }], hold: [0.3, 0.3] }), 'slow arm movement, not a swing');
const lost = make({ segments: [{ from: [0.9, -1.1], to: [0.5, 0.2], dur: 0.4 }] });
for (const s of lost.samples) if (s.t > 560 && s.t < 900) s.vis = 0.1;
write('tracking-lost-mid-swing', { events: [] }, lost, 'the wrist leaves the frame in the middle of a swing');
console.log('fixtures written to', OUT);
