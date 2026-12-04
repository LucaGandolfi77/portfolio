/* P6: five more eras and four multiverses. The flying room is the same in all of them (so a
 * lesson learned in one carries over); scenery stays around it and each has its own rules. */
import { gate, outdoor } from './kit.js';

const gates = () => [gate(0, 4, 8), gate(0, 5, -10), gate(14, 5, -16, 1.2), gate(18, 4, 8, -0.5)];
const many = (kind, list, more) => list.map(([x, z, w, h]) => ({ kind, x, z, w, h, ...more }));
const actor = (id, kind, x, y, z, rx, rz, period, hit = 0, phase = 0) => ({ id, kind, x, y, z, rx, rz, period, phase, hit });
const world = (id, look, props, more) => outdoor({ id, look, props, gates: gates(), ...more });

export const workshop = world('workshop',
  { sky: 0x2a1d14, ground: 0x8a6b4a, block: 0xb08a60, near: 45, far: 160, sun: 1.4, hemi: 2.6, bounce: 0x6a5038, shades: ['8a6b4a', '7d5f40', '946f4e'] },
  [
    ...[-40, 40].map(x => ({ kind: 'block', x, z: 0, w: 2, d: 90, h: 16, color: 'b89a72' })),
    { kind: 'block', x: 0, z: -44, w: 80, d: 2, h: 16, color: 'a88a64' },
    ...many('block', [[-24, -20], [26, -22], [-26, 12]], { d: 4, w: 8, h: 2.4, color: '6b4a2c' }),
    { kind: 'dome', x: -22, z: -34, w: 14 },
    ...many('column', [[-14, -30, 2, 12], [20, -34, 2, 12], [30, 4, 2, 12]])
  ],
  { actors: [actor('glider', 'glider', 2, 7, -4, 16, 14, 34)] });

export const steam = world('steam',
  { sky: 0x9a8a78, ground: 0x4a4038, block: 0x7a5a46, near: 35, far: 160, sun: 1.2, hemi: 2.4, bounce: 0x5a4a3a, shades: ['4a4038', '423830', '52483e'] },
  [
    ...many('chimney', [[-26, -24, 3, 22], [-34, -8, 2.4, 16], [30, -30, 3, 24], [36, 12, 2.4, 18]]),
    { kind: 'tower', x: -22, z: 14, w: 5, h: 20, color: '8a5a40' },
    ...[-30, -18, -6, 6, 18, 30].map(x => ({ kind: 'column', x, z: -34, w: 2, h: 9 })),
    { kind: 'block', x: 0, z: -34, y: 9, w: 70, d: 4, h: 1, color: '6a4a38' }
  ],
  { wind: [{ x: 0, z: -22, r: 5, ax: 0, ay: 5, az: 0 }], actors: [actor('train', 'train', 0, 4, -22, 26, 8, 46)] });

export const jade = world('jade',
  { sky: 0x8fd0b0, ground: 0x2f5a34, block: 0x8a9080, near: 35, far: 150, sun: 1.8, hemi: 2.6, bounce: 0x406040, shades: ['2f5a34', '28502e', '37663b'] },
  [
    { kind: 'pyramid', x: -30, z: -28, w: 24, h: 18, color: '8a9080' },
    { kind: 'pyramid', x: 34, z: -26, w: 18, h: 13, color: '7a8272' },
    { kind: 'water', x: 32, z: 20, w: 18, d: 18 },
    { kind: 'rope', x: -26, y: 9, z: 4, w: 18 },
    ...many('tree', [[-18, 18], [-22, 0], [-16, -14], [26, -4], [24, 26], [-28, 24], [10, -34], [-6, -36]], { leaves: ['2f7a3a', '4a9a48', '226030'] })
  ],
  { actors: [actor('quetzal', 'pterosaur', 0, 9, -8, 14, 12, 28)] });

export const neon = world('neon',
  { sky: 0x120a2a, ground: 0x14121f, block: 0x2a2a4a, near: 30, far: 140, sun: 0.7, hemi: 2.4, bounce: 0x4a2a6a, shades: ['14121f', '181628', '100e1a'] },
  [
    ...many('tower', [[-24, -26, 9, 30], [-34, 2, 8, 24], [-22, 24, 7, 18], [28, -30, 10, 34], [36, -2, 8, 26], [28, 26, 7, 20], [4, -38, 9, 28]], { color: '23233f' }),
    { kind: 'block', x: 0, z: -28, y: 10, w: 44, d: 1.5, h: 0.6, color: '3a3a66' }
  ],
  {
    jam: [{ x: 12, z: -6, r: 6, shake: 14 }],
    actors: [actor('maglev', 'train', 0, 12, -28, 20, 0.1, 18), actor('police-1', 'police', 0, 6, -8, 12, 10, 21, 0.6), actor('police-2', 'police', 4, 8, 0, 10, 14, 29, 0.6, 3)]
  });

export const shard = world('shard',
  { sky: 0x6a5aa8, ground: 0x2a1f4a, block: 0x7a6aa0, near: 55, far: 200, sun: 1.6, hemi: 2.6, bounce: 0x4a3a80, shades: ['2a1f4a', '2e2252', '261c44'] },
  [
    ...[[-24, 6, -22, 12], [28, 10, -28, 10], [-28, 14, 10, 9], [30, 4, 16, 8], [0, 16, -32, 14]].map(([x, y, z, w]) => ({ kind: 'island', x, y, z, w, d: w })),
    { kind: 'island', x: -12, y: 12, z: -28, w: 12, d: 2 }
  ],
  { void: true, wind: [{ x: 0, z: -22, r: 8, ax: 0, ay: 4.5, az: 0 }], actors: [actor('manta', 'whale', 0, 12, -8, 18, 14, 40)] });

export const abyss = world('abyss',
  { sky: 0x06304a, ground: 0x0e3a44, block: 0xb05a78, near: 18, far: 100, sun: 1.0, hemi: 2.8, bounce: 0x206070, shades: ['0e3a44', '0c323c', '12424c'] },
  [
    ...many('coral', [[-24, -24, 6, 12], [-30, 6, 5, 9], [-18, 24, 4, 6], [28, -28, 7, 16], [32, 2, 4, 8], [24, 24, 5, 10], [2, -36, 8, 14]]),
    ...many('dome', [[-32, -10, 10], [34, -14, 8]])
  ],
  { drag: 3.5, wind: [{ x: 8, z: -8, r: 10, ax: -1.6, ay: 0, az: 0.8, gust: 9 }], actors: [actor('whale', 'whale', 0, 10, -10, 18, 14, 55, 1.6)] });

export const selene = world('selene',
  { sky: 0x03040a, ground: 0x8a8a90, block: 0xc8ccd8, near: 80, far: 220, sun: 2.4, hemi: 1.8, bounce: 0x404048, shades: ['8a8a90', '808086', '94949a'] },
  [
    ...many('dome', [[-26, -22, 14], [28, -26, 12], [-30, 16, 9]]),
    ...many('rock', [[24, 18, 4, 5], [-18, -34, 5, 7], [34, -4, 3, 4]]),
    { kind: 'block', x: 14, z: -30, w: 5, d: 3, h: 1.6, color: 'c8ccd8' }
  ],
  { gravity: 1.62, drag: 0.05, actors: [actor('rover', 'rover', 0, 2.2, -8, 14, 12, 40)] });

export const paper = world('paper',
  { sky: 0xe8e0cc, ground: 0xf2ead8, block: 0xd8c8a8, near: 45, far: 170, sun: 1.4, hemi: 2.0, bounce: 0xa89880, shades: ['e0d8c4', 'd8d0bc', 'e8e0cc'] },
  [
    ...many('mountain', [[-28, -28, 20, 16], [30, -30, 16, 12], [-32, 14, 12, 9], [32, 14, 10, 8]]),
    ...many('tower', [[-20, -4, 3, 8], [26, -6, 3, 10]], { color: 'c86a5a' })
  ],
  { fragile: 3.2, wind: [{ x: 0, z: 0, r: 200, ax: 0, ay: 0, az: 1.2, gust: 11 }], actors: [actor('crane', 'crane', 0, 8, -8, 14, 12, 30)] });

export const dino = world('dino',
  { sky: 0xd8a070, ground: 0x4a5a30, block: 0x6a5040, near: 45, far: 180, sun: 1.8, hemi: 2.6, bounce: 0x606040, shades: ['4a5a30', '425228', '526238'] },
  [
    { kind: 'mountain', x: -32, z: -34, w: 28, h: 22, color: '4a3a36', lava: true },
    ...many('fern', [[-18, 18], [-22, -2], [-16, -18], [24, -6], [26, 24], [10, -34], [-30, 28], [30, -22]]),
    ...many('rock', [[24, -30, 5, 7], [-26, 10, 4, 4]])
  ],
  { wind: [{ x: -10, z: -20, r: 7, ax: 0, ay: 3, az: 0 }], actors: [actor('ptera', 'pterosaur', 0, 10, -8, 15, 13, 30), actor('herd', 'herd', 4, 2.2, -4, 14, 10, 50)] });

/* The finale: pieces of every age broken loose in a spiral around the same flying room. */
const spiral = ['pyramid', 'obelisk', 'tower', 'chimney', 'coral', 'dome', 'rock', 'mountain', 'column', 'island', 'island', 'island']
  .map((kind, i) => {
    const a = (i + 0.5) * Math.PI / 6, r = 36 + i * 0.8;
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r - 6);
    if (kind === 'island') return { kind, x, y: 8 + i, z, w: 8, d: 8 };
    return { kind, x, z, w: kind === 'pyramid' || kind === 'mountain' ? 12 : 4, h: 8 + (i % 4) * 4, d: 4 };
  });

export const fracture = world('fracture',
  { sky: 0x1a0830, ground: 0x241838, block: 0x6a4a9a, near: 40, far: 180, sun: 1.3, hemi: 2.6, bounce: 0x5a3a90, shades: ['241838', '2c1c44', '1e1430'] },
  spiral,
  { wind: [{ x: 0, z: -8, r: 200, ax: 0.8, ay: 0, az: 0, gust: 13 }], actors: [actor('shard-whale', 'whale', 0, 17, -8, 22, 18, 48), actor('shard-flyer', 'pterosaur', 0, 12, -8, 18, 16, 31, 0, 2)] });
