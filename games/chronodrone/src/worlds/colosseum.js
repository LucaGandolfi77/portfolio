/* Colosseum Games, 80 AD: an arena of arches, velarium ropes overhead and a chariot on the sand. */
import { gate, outdoor } from './kit.js';

const RING = 28;
const around = i => i / RING * Math.PI * 2;
const round = v => Math.round(v * 100) / 100;

export default outdoor({
  id: 'colosseum',
  look: { sky: 0x8fc3f0, ground: 0xc8a97e, block: 0xd8c8a8, near: 60, far: 200, sun: 2.2, hemi: 2.6, bounce: 0xa89070 },
  spawn: { x: 0, y: 0.15, z: 24 },
  gates: [gate(0, 4, 6), gate(0, 4, -8), gate(-12, 5, -2), gate(12, 5, -2)],
  props: [
    ...Array.from({ length: RING }, (_, i) => ({ kind: 'column', x: round(Math.sin(around(i)) * 38), z: round(Math.cos(around(i)) * 38), w: 2.4, h: 14 })),
    ...[-18, 0, 14].map(z => ({ kind: 'rope', x: 0, y: 13, z, w: 64 })),
    { kind: 'block', x: -26, z: 0, w: 3, d: 10, h: 3 },
    { kind: 'block', x: 26, z: 0, w: 3, d: 10, h: 3 }
  ],
  actors: [{ id: 'chariot', kind: 'chariot', x: 0, y: 2.2, z: -1, rx: 19, rz: 17, period: 32, phase: 1.57, hit: 0 }]
});
