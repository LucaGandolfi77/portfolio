/* Hangar 2089, the hub. Metres, Y up; pure data so levels can be tested. */
export default {
  id: 'hangar',
  size: { width: 60, depth: 44, height: 16 },
  spawn: { x: 0, y: 0.15, z: 12 },
  crack: { x: 0, y: 5, z: -19 },
  gates: [
    { x: -14, y: 2.6, z: 4, yaw: 0.5 },
    { x: -12, y: 4.2, z: -10, yaw: -0.4 },
    { x: 12, y: 3.0, z: -9, yaw: 0.45 },
    { x: 15, y: 2.4, z: 5, yaw: -0.5 }
  ],
  crates: [
    { x: -22, z: 12, s: 2.2 }, { x: -22, z: 9.4, s: 1.6 }, { x: 21, z: -14, s: 2.6 },
    { x: 23, z: 12, s: 1.8 }, { x: -20, z: -16, s: 2 }
  ],
  // furniture the craft can hit: footprint w x d, height h, centred on x, z
  solids: [
    { kind: 'bench', x: -28, z: -2, w: 2, d: 6, h: 1.1 },
    { kind: 'rack', x: 28.4, z: -4, w: 1.4, d: 6, h: 3.2 },
    { kind: 'console', x: 8, z: -18, w: 3, d: 1.4, h: 1.3 },
    { kind: 'console', x: -8, z: -18, w: 3, d: 1.4, h: 1.3 }
  ],
  // one plinth for each drone class, along the right of the pad
  bays: { x: 7, z: 13, step: -2.2, h: 0.8 }
};
