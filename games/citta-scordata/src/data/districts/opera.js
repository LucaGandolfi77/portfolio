/** Stazione e Opéra: the omnibuses still run their line round a square where nobody waits, in front of a palace built to hide an organ. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

export function opera(b) {
  b.district = 'opera';
  b.areas.push({ id: 'opera', x0: 75, x1: 225, z0: 75, z1: 226 });
  const w = b.row(87, 225, E, 12, [[20, 5], [20, 6], [20, 5], [15, 4], [10, 0], [20, 5], [18, 6]], { style: 'stone' });
  const s = b.row(99, 87, 0, 12, [[17, 5], [17, 6], [17, 5], [12, 0], [20, 5]], { style: 'stone' });
  b.row(128, 213, N, 12, [[20, 6], [21, 5]], { style: 'stone' }); b.row(213, 213, N, 12, [[21, 5], [20, 6]], { style: 'stone' });
  b.row(219, 75, W, 6, [[25, 4], [25, 3], [25, 4], [25, 5], [25, 4], [25, 5]], { style: 'brick', bare: true, roof: 'flat' });
  b.pipeOn(w[2], 5); b.pipeOn(w[4], -4); b.pipeOn(s[1], 3); b.pipeOn(s[3], -5);

  b.prop('opera', 150, 206, { yaw: N }); b.solid(150, 210, 41, 6, 0, 15.5, { kind: 'pillar' }); b.solid(150, 204, 42, 8, 0, 1, { kind: 'pillar', walk: true }); for (const q of [-18.4, 18.4]) b.solid(150 + q, 205, 5.2, 3.6, 1, 14.5, { kind: 'pillar' });
  b.solid(150, 219, 20, 14, 0, 24, { r: 9.4, kind: 'pillar' }); for (let i = 0; i < 7; i++) b.solid(135 + i * 5, 204.8, 1.6, 1.2, 1, 12.5, { kind: 'pillar' }); b.solid(150, 204.8, 33, 2.8, 6, 6.5, { kind: 'pillar' }); b.solid(150, 205.4, 34, 3, 12, 14.9, { kind: 'pillar' });
  b.pipe(132.2, 202.5, N, 1, 12.6); b.pipe(168.2, 202.5, N, 1, 12.6);
  b.door('organo', 152.5, 1, 206.6, N, 'organo', 'key.organo');

  // ── the station ──
  for (let i = 0; i < 6; i++) { const z = 94 + i * 8; b.prop('shed', 204, z); for (const q of [-11.8, 11.8]) b.solid(204 + q, z, 0.9, 0.9, 0, 5, { r: 0.45, kind: 'post' }); b.solid(204, z, 15, 8, 11.4, 12.1, { kind: 'pillar' }); b.solid(196, z, 4, 8, 9, 9.6, { kind: 'pillar' }); b.solid(212, z, 4, 8, 9, 9.6, { kind: 'pillar' }); for (const x of [199, 209]) b.prop('rails', x, z); }
  b.block('loco', 199, 104, 2.4, 9, 3.6, {}); b.block('wagon', 199, 95.5, 2.5, 7, 3.2, {}); b.block('wagon', 209, 116, 2.5, 7, 3.2, {}); b.block('wagon', 209, 124, 2.5, 7, 3.2, {});
  b.prop('clocktower', 186, 146); b.solid(186, 146, 5.2, 5.2, 0, 18.2, { kind: 'pillar' }); b.pipe(183.2, 146, W, 0, 18.2);
  for (const [x, z] of [[204, 100], [205.3, 100.5], [204.4, 118], [193, 112], [204, 132]]) b.crate(x, z); b.crate(204.6, 100.2, { y: 1.1, s: 0.9 });

  // ── the square ──
  for (const q of [[136, 146, 154, 166], [154, 164, 154, 166], [108, 148, 110, 118], [156, 180, 110, 122], [128, 142, 186, 194], [158, 172, 186, 194]]) b.turf(...q);
  b.prop('fountain', 150, 160); b.solid(150, 160, 2, 2, 0, 2.7, { r: 0.75, kind: 'iron' });
  for (const [x, z] of [[120, 150], [120, 170], [180, 170], [132, 190], [168, 190], [110, 120], [128, 116], [146, 118], [164, 118], [178, 126], [100, 180]]) b.tree(x, z);
  for (const [x, z] of [[104, 142], [104, 160], [104, 200], [128, 150], [128, 172], [172, 150], [172, 172], [138, 196], [162, 196], [112, 96], [134, 98], [156, 98], [176, 100], [120, 130], [150, 132], [188, 160], [204, 160], [204, 184], [184, 194], [192, 96], [216, 142]]) b.lamp(x, z);
  for (const [x, z] of [[204, 98], [204, 114], [204, 130]]) b.lamp(x, z, { h: 5 });
  b.hydrant(110, 150); b.hydrant(150, 104); b.hydrant(190, 172); b.hydrant(128, 184); b.hydrant(182, 118);
  for (const [x, z] of [[140, 146], [160, 176], [110, 108], [156, 110], [200, 166], [120, 186], [92, 145], [186, 104]]) b.grate(x, z);
  b.column(136, 140); b.column(166, 142); b.column(112, 184); b.column(196, 150);
  b.prop('kiosk', 176, 138, { yaw: 0 }); b.solid(176, 138, 2.2, 2.2, 0, 3, { r: 1.2, kind: 'wood' });
  b.bench(142, 152, 0); b.bench(158, 152, 0); b.bench(142, 168, N); b.bench(158, 168, N);
  for (const [x, z] of [[118, 112], [136, 112], [170, 112], [196, 176], [212, 176], [110, 172], [182, 182], [140, 182]]) b.herb('salvia', x, z);

  b.ear('opera', 150, 15.5, 209, N); b.camp('opera', s[1].x, s[1].top, s[1].z, 0);
  b.zip({ x: s[1].x + 5, y: s[1].top + 2.2, z: s[1].z + 3 }, { x: 146, y: 2.4, z: 142 }); b.zip({ x: 164, y: 17.6, z: 208 }, { x: 186, y: 2.4, z: 176 }); b.zip({ x: 185, y: 20.3, z: 144.5 }, { x: 160, y: 2.1, z: 168 });
  b.chest('o1', 186, 147, { y: 18.2 }); b.chest('o2', 214, 218); b.chest('o3', 202, 88); b.chest('o4', w[2].x, w[2].z, { y: w[2].top }); b.chest('o5', 168, 206.4, { y: 14.5 });
  b.spot('plaza', 150, 0, 150); b.spot('station', 204, 0, 140); b.spot('operadoor', 150, 1, 201);

  b.spawn('imperiale', 'imp1', { x: 114, z: 142, yaw: 0, points: [[114, 142], [114, 176], [140, 178], [182, 178], [184, 160], [176, 146], [146, 142]] });
  b.spawn('imperiale', 'imp2', { x: 150, z: 104, yaw: E, points: [[150, 104], [184, 108], [184, 128], [120, 124], [106, 106]] });
  for (let i = 0; i < 3; i++) b.spawn('staffetta', 'sto' + i, { x: 196, z: 156 + i * 3, yaw: W, herd: 'stO', points: [[196, 158], [206, 180], [180, 186], [176, 158]] });
  b.spawn('lampionaia', 'lampo1', { x: 130, z: 160, yaw: 0, lamps: [[128, 150], [128, 172], [104, 160]] });
  b.spawn('lampionaia', 'lampo2', { x: 170, z: 160, yaw: 0, lamps: [[172, 150], [172, 172], [188, 160]] });
  b.spawn('lampionaia', 'lampo3', { x: 204, z: 108, yaw: 0, lamps: [[204, 98], [204, 114], [204, 130]] });
  b.spawn('strillona', 'stro', { x: 156, z: 138, yaw: N, points: [[156, 138]] }); b.spawn('strillona', 'stro2', { x: 100, z: 150, yaw: E, points: [[100, 150]] });
  b.spawn('barberia', 'baro', { x: 150, z: 186, yaw: N, points: [[150, 186], [132, 180], [168, 180]] });
  b.spawn('serra', 'sero', { x: 128, z: 118, yaw: 0, points: [[126, 112], [146, 114], [164, 114]] });
}
