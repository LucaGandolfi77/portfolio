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
  ]
};
