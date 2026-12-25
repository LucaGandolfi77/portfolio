/** Mercati di Ferro e Serre: iron halls with a road on their roofs, and gardens gone wild where the Serre look after what nobody eats. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

export function mercati(b) {
  b.district = 'mercati';
  b.areas.push({ id: 'mercati', x0: 75, x1: 225, z0: -75, z1: 75 });
  const w = b.row(87, 57, E, 12, [[19, 5], [20, 4], [8, 0], [18, 5], [17, 4], [17, 5], [16, 4], [17, 5]], { style: 'brick' });
  const n = b.row(213, 63, N, 12, [[18, 4], [17, 5], [16, 4], [12, 0], [17, 5], [17, 4], [17, 5]], { style: 'stone' });
  b.row(87, -63, 0, 12, [[18, 5], [18, 4], [18, 5], [18, 6], [18, 4], [18, 5], [18, 4]], { style: 'stone', bare: true });
  b.row(213, -75, W, 12, [[25, 5], [25, 6], [25, 4], [25, 5], [25, 6], [25, 5]], { style: 'brick', bare: true });
  b.pipeOn(w[1], 4); b.pipeOn(w[2], 5); b.pipeOn(w[4], -4); b.pipeOn(n[3], 2); b.pipeOn(n[1], -3);

  // ── the halls ──
  for (const x of [124, 140]) for (const z of [-12, 0, 12]) b.halle(x, z);
  for (const x of [116, 132, 148]) b.halle(x, -44);
  b.pipe(115.9, 0, W, 0, 6.6); b.pipe(148.3, 2, E, 0, 6.6); b.pipe(107.9, -42, W, 0, 6.6); b.pipe(136, -37.8, 0, 0, 6.6);
  b.solid(132, -28, 3, 20.5, 6.3, 6.6, { kind: 'iron', show: 1 }); for (const z of [-35, -28, -21]) for (const s of [-1.5, 1.5]) b.solid(132 + s, z, 0.3, 0.3, 0, 6.3, { kind: 'iron', show: 1 });
  for (const [x, z, y] of [[120, -14, 0], [126, -14, 0], [138, -14, 0], [144, -14, 0], [120, -4, N], [127, -4, N], [139, -4, N], [120, 6, 0], [144, 4, N], [126, 14, 0], [138, 14, 0], [144, 14, 0], [114, -44, E], [150, -46, W], [128, -46, 0]]) b.stall(x, z, y);
  for (const [x, z] of [[132, -8], [133.4, -8.4], [131.6, 8], [118, 14], [147, -2], [122, -40], [123.4, -40.6], [140, -48], [104, 30], [105.3, 30.4], [156, 24]]) b.crate(x, z);
  b.crate(133, -8.2, { y: 1.1, s: 0.9 }); b.crate(122.6, -40.2, { y: 1.1, s: 0.9 });
  for (const [x, z] of [[131, -13], [146, 10], [110, 8], [154, -30], [100, -20]]) { b.prop('barrel', x, z); b.solid(x, z, 0.8, 0.8, 0, 1, { r: 0.4, kind: 'wood' }); }

  // ── the gardens ──
  for (const q of [[164, 181, -58, -28], [181, 209, -58, -44], [190, 209, -36, -17], [164, 180, -16, 4], [164, 183, 12, 34], [168, 200, 37, 54], [204, 209, 4, 34], [181, 204, 26, 36]]) b.turf(...q);
  for (const [x, z] of [[186, -40], [188, -10], [176, 40]]) { b.prop('hothouse', x, z); b.solid(x, z, 12, 7, 0, 3, { kind: 'glass' }); b.solid(x, z, 11.6, 4.6, 3, 4.9, { kind: 'glass' }); }
  b.pits.push({ x: 194, z: 18, hx: 9, hz: 6, bottom: -1.4, water: -0.5 });
  for (const [x, z] of [[168, -52], [176, -26], [200, -28], [204, -50], [166, -8], [172, 8], [204, 2], [182, 28], [204, 32], [164, 30], [198, 48], [164, 50], [172, -40], [201, -14]]) b.tree(x, z);
  for (const [x, z] of [[180, -24], [170, -16], [178, 14], [190, 30], [200, 40], [168, 20], [206, 14], [186, 5], [176, -54], [166, -32]]) b.herb('salvia', x, z);
  b.solid(162, -30, 0.5, 34, 0, 0.9, { kind: 'stone', wall: 1 }); b.solid(162, 30, 0.5, 30, 0, 0.9, { kind: 'stone', wall: 1 });
  b.bench(166, 2, E); b.bench(181, 20, 0); b.bench(196, 8, N);

  for (const [x, z] of [[96, -50], [96, -25], [96, 0], [96, 28], [96, 48], [108, -26], [132, 24], [112, 24], [152, 20], [156, -16], [156, -52], [170, -2], [184, 14], [178, -30], [196, -50], [192, 44], [156, 44], [120, 50], [208, -20]]) b.lamp(x, z);
  for (const [x, z] of [[131, 3], [131, -44]]) b.lamp(x, z, { h: 4 });
  b.hydrant(100, 14); b.hydrant(154, 6); b.hydrant(172, -20); b.hydrant(118, -28); b.hydrant(186, 46);
  for (const [x, z] of [[104, 14], [132, -20], [132, 20], [110, -56], [158, -4], [174, 22], [196, -24], [140, 46], [100, -36]]) b.grate(x, z);
  for (const [x, z] of [[102, 40], [156, -36], [110, -20], [160, 56]]) b.column(x, z);
  b.prop('fountain', 118, 38); b.solid(118, 38, 2, 2, 0, 2.7, { r: 0.75, kind: 'iron' });

  b.ear('mercati', 146, 6.6, -4, E); b.camp('mercati', 121, 6.6, -44, 0);
  b.zip({ x: 71, y: 24.9, z: 28 }, { x: 119, y: 8.7, z: 15 }); b.zip({ x: 146, y: 8.7, z: -16 }, { x: 171, y: 3.2, z: -32 });
  b.chest('m1', 124, 12, { y: 7.4 }); b.chest('m2', 206, -58); b.chest('m3', 148, -44, { y: 7.4 }); b.chest('m4', w[4].x, w[4].z, { y: w[4].top }); b.chest('m5', 207, 52);
  b.spot('halles', 132, 0, 0); b.spot('garden', 184, 0, -24); b.spot('garden2', 180, 0, 22); b.spot('mcamp', 121, 6.6, -41);

  b.spawn('serra', 'ser1', { x: 178, z: -18, yaw: 0, points: [[176, -26], [170, -10], [200, -24], [178, -52]] });
  b.spawn('serra', 'ser2', { x: 172, z: 18, yaw: 0, points: [[172, 10], [182, 27], [166, 30]] });
  b.spawn('barberia', 'bar1', { x: 132, z: 1, yaw: 0, points: [[132, 1], [132, 22], [108, 20], [132, -20]] });
  b.spawn('lampionaia', 'lampm1', { x: 98, z: -10, yaw: 0, lamps: [[96, -25], [96, 0], [96, 28]] });
  b.spawn('lampionaia', 'lampm2', { x: 154, z: 22, yaw: 0, lamps: [[152, 20], [132, 24], [156, 44]] });
  b.spawn('strillona', 'strm', { x: 108, z: 30, yaw: 2.4, points: [[108, 30]] });
  b.spawn('strillona', 'strm2', { x: 156, z: -26, yaw: W, points: [[156, -26]] });
  for (let i = 0; i < 2; i++) b.spawn('lavandaia', 'lavm' + i, { x: 104 + i * 3, z: -52, yaw: 0, herd: 'lavM', points: [[104, -52], [140, -56], [156, -46], [154, -30], [110, -30]] });
  for (let i = 0; i < 2; i++) b.spawn('staffetta', 'stm' + i, { x: 104, z: 44 + i * 3, yaw: E, herd: 'stM', points: [[104, 46], [152, 52], [156, 20], [110, 22]] });
  b.spawn('spazzacamino', 'spm', { x: 119, z: 0, y: 6.6, yaw: 0, points: [[119, 16.5], [145, 16.5], [145, -16.5], [119, -16.5]] });
}
