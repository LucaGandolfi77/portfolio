/* Kyoto Lanterns, 1700: a torii alley, pagodas, cherry trees, petal winds and rising lanterns. */
import { gate, outdoor } from './kit.js';

export default outdoor({
  id: 'kyoto',
  look: { sky: 0x1b1336, ground: 0x2a2438, block: 0x7a3540, near: 35, far: 150, sun: 0.9, hemi: 2.3, bounce: 0x4a3a5a },
  gates: [gate(0, 2.6, -14), gate(-9, 5, -24, 1), gate(11, 7.5, -14, -0.8), gate(13, 4, 10)],
  props: [
    ...[16, 9, 2, -5].map(z => ({ kind: 'torii', x: 0, z })),
    { kind: 'pagoda', x: -22, z: -26, w: 9, tiers: 5 },
    { kind: 'pagoda', x: 24, z: -32, w: 8, tiers: 4 },
    ...[[-12, 14], [-16, 2], [-13, -9], [22, 4], [20, -8], [-22, 18], [22, 20]].map(([x, z]) => ({ kind: 'tree', x, z }))
  ],
  wind: [{ x: 12, z: -2, r: 7, ax: -2, ay: 0.4, az: 1, gust: 5 }],
  actors: [
    { id: 'lantern', kind: 'lantern', x: 0, y: 7, z: -14, rx: 12, rz: 8, period: 40, phase: 0, hit: 0 },
    { id: 'lantern-2', kind: 'lantern', x: -10, y: 9, z: 4, rx: 3, rz: 4, period: 30, phase: 2, hit: 0 },
    { id: 'lantern-3', kind: 'lantern', x: 14, y: 8, z: 16, rx: 4, rz: 3, period: 26, phase: 4, hit: 0 }
  ]
});
