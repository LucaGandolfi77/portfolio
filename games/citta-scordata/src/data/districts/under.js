/** Under the streets: the works of the lock, the bell foundry, the hall of the State organ. Reached by doors, kept apart from the city above. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

export function under(b) {
  // ── Officina delle Chiuse: benches, then the dry dock where Madre Melma sleeps ──
  b.district = 'chiuse'; b.hall(-50, 6, 240, 318, 13, 'chiuse');
  b.wall(-50, 256, -27, 256, 13, { wall: 0, show: 1 }); b.wall(-17, 256, 6, 256, 13, { wall: 0, show: 1 }); b.solid(-22, 256, 10, 0.6, 5, 13, { kind: 'brick', show: 1 });
  b.spot('chiuse', -22, 0, 243.5, 0); b.door('chiuse_out', -22, 0, 240.4, 0, 'chiuse_exit'); b.spot('chiuse_exit', 12.8, 0, -44, W);
  b.dress(-50, 6, 240, 318, 13, 'archwall', [[-22, 240], [-42, 240], [-4, 240], [-22, 318]]);
  b.block('boilerwall', -42, 242, 9, 2, 4.6, {}); b.block('flywheel', -4, 241.2, 6, 1.4, 5, {}); b.block('bench_work', -34, 254.6, 2.6, 0.9, 1, { yaw: N, kind: 'wood' }); b.block('bench_work', -8, 254.6, 2.6, 0.9, 1, { yaw: N, kind: 'wood' });
  for (const [x, z] of [[-40, 268], [-4, 268], [-40, 304], [-4, 304]]) b.pillar(x, z);
  for (const z of [280, 292]) { b.block('bigpipe', -46, z, 1.6, 8, 1.9, { yaw: E }); b.block('bigpipe', 2, z, 1.6, 8, 1.9, { yaw: E }); }
  b.block('boilerwall', -22, 316, 9, 2, 4.6, { yaw: N });
  for (const [x, z] of [[-28, 246], [-14, 246], [-46, 250], [2, 250], [-36, 262], [-8, 262], [-46, 272], [2, 272], [-38, 290], [-6, 290], [-46, 312], [2, 312], [-30, 312], [-14, 312]]) b.lamp(x, z);
  b.hydrant(-48, 264); b.hydrant(4, 264); b.hydrant(-48, 300); b.hydrant(4, 300);
  b.grate(-22, 262); b.grate(-34, 286); b.grate(-10, 286); b.chest('u1', -47, 316, { tier: 2, yaw: E });
  b.spot('melma', -22, 0, 300, N); b.areas.push({ id: 'arena.melma', x0: -50, x1: 6, z0: 259, z1: 318 });
  b.spawn('lampionaia', 'lampu', { x: -36, z: 250, yaw: E, lamps: [[-28, 246], [-46, 250]] });

  // ── Fonderia delle Campane: three valves, two rooms ──
  b.district = 'campane'; b.hall(34, 90, 240, 300, 11, 'campane');
  b.wall(34, 268, 57, 268, 11, { wall: 0, show: 1 }); b.wall(67, 268, 90, 268, 11, { wall: 0, show: 1 }); b.solid(62, 268, 10, 0.6, 4.5, 11, { kind: 'brick', show: 1 });
  b.spot('campane', 62, 0, 243.5, 0); b.door('campane_out', 62, 0, 240.4, 0, 'campane_exit'); b.spot('campane_exit', 57.5, 0, 145, W);
  b.dress(34, 90, 240, 300, 11, 'archwall', [[62, 240], [34, 250], [90, 250], [62, 300], [34, 262], [90, 262]]);
  for (const [x, z] of [[46, 252], [78, 252], [46, 284], [78, 284]]) b.pillar(x, z);
  b.solid(40, 260, 12, 7, 0, 3.2, { kind: 'stone', show: 1, walk: true }); b.solid(84, 260, 12, 7, 0, 3.2, { kind: 'stone', show: 1, walk: true }); b.solid(62, 293, 20, 6, 0, 2.2, { kind: 'stone', show: 1, walk: true });
  b.block('flywheel', 36.2, 250, 6, 1.4, 5, { yaw: E }); b.block('boilerwall', 87.6, 250, 9, 2, 4.6, { yaw: W }); b.block('boilerwall', 62, 298.4, 9, 2, 4.6, { yaw: N, y: 2.2 }); b.block('bigpipe', 38, 280, 1.6, 8, 1.9, { yaw: E }); b.block('bigpipe', 86, 280, 1.6, 8, 1.9, { yaw: E });
  for (const [x, z] of [[52, 246], [72, 246], [40, 246], [54, 264], [70, 264], [40, 274], [84, 274], [54, 280], [70, 280], [62, 288]]) b.lamp(x, z);
  b.crate(50, 258); b.crate(51.2, 258.4); b.crate(74, 256); b.crate(56, 276); b.crate(68, 276);
  b.hydrant(88, 244); b.hydrant(36, 288); b.grate(62, 256); b.grate(50, 290); b.grate(74, 290);
  for (const [id, x, y, z] of [['v1', 37, 3.2, 261], ['v2', 87, 3.2, 261], ['v3', 62, 2.2, 291.4]]) b.valves.push({ id, x, y, z, d: 'campane' }), b.prop('hydrant', x, z, { y, s: 1.3 });
  b.chest('u2', 88, 297, { tier: 2, yaw: W }); b.spot('foundry', 62, 0, 284);
  b.spawn('barberia', 'baru', { x: 62, z: 280, yaw: N, points: [[62, 280], [52, 286], [72, 286]] }); b.spawn('strillona', 'stru', { x: 58, z: 262, yaw: N, points: [[58, 262]] });
  b.spawn('lampionaia', 'lampu2', { x: 70, z: 258, yaw: 0, lamps: [[72, 246], [70, 264]] }); b.spawn('lampionaia', 'lampu3', { x: 48, z: 274, yaw: 0, lamps: [[54, 280], [40, 274]] });

  // ── La Sala: under the stage of the Opera ──
  b.district = 'organo'; b.hall(118, 182, 240, 322, 21, 'organo');
  b.spot('organo', 150, 0, 243.5, 0); b.door('organo_out', 150, 0, 240.4, 0, 'organo_exit'); b.spot('organo_exit', 150, 1, 201, N);
  b.dress(118, 182, 240, 322, 21, 'pipesrack', [[150, 240], [150, 322], [118, 262], [182, 262], [118, 296], [182, 296]]);
  for (const z of [256, 272, 288, 304]) for (const s of [-1, 1]) { b.pillar(150 + s * 24, z); b.solid(150 + s * 24, z, 1.9, 1.9, 10, 21, { kind: 'stone', show: 1 }); }
  for (const s of [-1, 1]) { b.solid(150 + s * 29, 280, 5, 70, 0, 2.6, { kind: 'stone', show: 1, walk: true }); b.block('boilerwall', 150 + s * 31, 262, 9, 2, 4.6, { yaw: -s * E, y: 2.6 }); b.block('boilerwall', 150 + s * 31, 296, 9, 2, 4.6, { yaw: -s * E, y: 2.6 }); }
  for (const z of [250, 264, 280, 296]) for (const s of [-1, 1]) b.lamp(150 + s * 20, z, { h: 4.6 }); for (const s of [-1, 1]) b.lamp(150 + s * 10, 316, { h: 4.6 });
  for (const [x, z] of [[136, 262], [164, 262], [136, 284], [164, 284]]) b.solid(x, z, 3, 1.2, 0, 1.3, { kind: 'stone', show: 1, wall: 1 });
  b.hydrant(127, 250); b.hydrant(173, 250); b.hydrant(127, 312); b.hydrant(173, 312); b.grate(140, 274); b.grate(160, 274); b.grate(150, 256);
  b.spot('organ', 150, 0, 306, N); b.areas.push({ id: 'arena.organo', x0: 118, x1: 182, z0: 250, z1: 322 });
}
