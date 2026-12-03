/* Fjord of the Ravens, 900 AD: cliffs, longships, sea stacks, gusts and ravens in the way. */
import { gate, outdoor } from './kit.js';

export default outdoor({
  id: 'fjord',
  look: { sky: 0x14283f, ground: 0x15384a, block: 0x4a5666, near: 40, far: 170, sun: 1.1, hemi: 2.4, bounce: 0x40586a },
  gates: [gate(0, 4, 8), gate(0, 6, -12), gate(10, 5, -30, 0.6), gate(-14, 5, -18, -0.6)],
  props: [
    { kind: 'cliff', x: -50, z: 0, w: 22, d: 126, h: 30 },
    { kind: 'cliff', x: 50, z: 0, w: 22, d: 126, h: 26 },
    { kind: 'longship', x: -12, z: 4 },
    { kind: 'longship', x: 16, z: 14 },
    { kind: 'rock', x: -7, z: -32, w: 5, h: 16 },
    { kind: 'rock', x: 22, z: -16, w: 4, h: 11 },
    { kind: 'rock', x: -26, z: -4, w: 6, h: 9 },
    { kind: 'falls', x: -38.8, z: -24, h: 30 }
  ],
  wind: [{ x: 0, z: 0, r: 200, ax: 1.4, ay: 0, az: 0, gust: 7 }],
  actors: [
    { id: 'raven-1', kind: 'raven', x: 0, y: 8, z: -20, rx: 9, rz: 9, period: 18, phase: 0, hit: 0.5 },
    { id: 'raven-2', kind: 'raven', x: 0, y: 6.5, z: -20, rx: 11, rz: 7, period: 23, phase: 2.1, hit: 0.5 },
    { id: 'raven-3', kind: 'raven', x: 4, y: 10, z: -6, rx: 8, rz: 10, period: 27, phase: 4.2, hit: 0.5 }
  ]
});
