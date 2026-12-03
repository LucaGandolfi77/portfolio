/* Giza Dawn, 2560 BC: pyramids under construction, obelisks, a felucca on the Nile, thermals. */
import { gate, outdoor } from './kit.js';

export default outdoor({
  id: 'giza',
  look: { sky: 0xf2b27a, ground: 0xd2a867, block: 0xc9a46a, near: 50, far: 190, sun: 2.0, hemi: 3.0, bounce: 0xb08a60 },
  gates: [gate(0, 4, 8), gate(0, 5, -10), gate(14, 5, -16, 1.2), gate(18, 4, 8, -0.5)],
  props: [
    { kind: 'pyramid', x: -30, z: -28, w: 28, h: 18 },
    { kind: 'pyramid', x: 34, z: -38, w: 22, h: 14 },
    { kind: 'pyramid', x: 40, z: 4, w: 12, h: 6 },
    { kind: 'obelisk', x: -8, z: -2, w: 1.4, h: 10 },
    { kind: 'obelisk', x: 8, z: -2, w: 1.4, h: 10 },
    { kind: 'block', x: 31, z: 12, w: 4, d: 3, h: 2 },
    { kind: 'block', x: 28, z: 17, w: 2.5, d: 2.5, h: 1.4 },
    { kind: 'water', x: -40, z: 20, w: 24, d: 80 }
  ],
  wind: [{ x: 0, z: -24, r: 7, ax: 0, ay: 3, az: 0 }],
  actors: [{ id: 'felucca', kind: 'felucca', x: -36, y: 2.5, z: 18, rx: 6, rz: 16, period: 44, phase: 0, hit: 0 }]
});
