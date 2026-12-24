/** Il Canale: quays, a lock, iron bridges, the gasworks and a small square. The first hunting ground. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

export function canal(b) {
  b.district = 'canal';
  b.areas.push({ id: 'canal', x0: -75, x1: 75, z0: -75, z1: 75 });
  b.pits.push({ x: 0, z: -6.5, hx: 7, hz: 68.5, bottom: -2.6, water: -1.1 });

  // ── west bank: two rows of houses with a lane between them (yaw E: the row runs towards -z) ──
  const w1 = b.row(-17, 75, E, 12, [[18, 5], [19, 4], [10, 0], [15, 5], [14, 4], [15, 5], [10, 0], [16, 4], [17, 5], [16, 4]], { style: 'stone' });
  const w2 = b.row(-37, 75, E, 12, [[17, 4], [16, 5], [8, 0], [18, 5], [15, 4], [17, 4], [9, 0], [17, 5], [16, 4], [17, 5]], { style: 'brick' });
  b.row(-59, 75, E, 14, [[25, 6], [25, 6], [25, 6], [25, 6], [25, 6], [25, 6]], { style: 'stone', bare: true });
  // ── east bank ──
  const e1 = b.row(17, 38, W, 12, [[18, 4], [19, 5]], { style: 'stone' });
  const e2 = b.row(46, 63, N, 12, [[17, 5]], { style: 'brick' });
  const e3 = b.row(63, -8, W, 12, [[18, 5], [8, 0], [20, 6], [19, 5]], { style: 'stone', bare: true });
  b.building(39, 50.5, 14, 11, 3, { style: 'brick', yaw: N, shop: 'wine' });

  // ways up
  b.pipeOn(w1[3], 5); b.pipeOn(w1[0], -6); b.pipeOn(w1[5], 0, 'left'); b.pipeOn(w1[2], 0, 'back'); b.pipeOn(w2[2], 6); b.pipeOn(w2[5], 5); b.pipeOn(w2[3], -5); b.pipeOn(w1[7], -6);
  b.pipeOn(e1[0], 6); b.pipeOn(e1[1], -7); b.pipeOn(e2[0], 5); b.pipeOn(e3[2], 4);

  // ── gasworks: two gasometers, a wall with two openings, retort house ──
  for (const [x, z, r, h] of [[36, -38, 11, 13], [61, -56, 10, 10]]) { b.prop('gasometer', x, z, { r, h }); b.solid(x, z, r * 2, r * 2, -1, h, { r, kind: 'iron' }); }
  b.building(62, -22, 22, 16, 2, { style: 'works', roof: 'flat', yaw: W });
  b.solid(17.4, -56, 0.6, 38, 0, 3, { kind: 'brick', wall: 1 }); b.solid(17.4, -18, 0.6, 22, 0, 3, { kind: 'brick', wall: 1 }); b.solid(33.5, -7.2, 32, 0.6, 0, 3, { kind: 'brick', wall: 1 });
  for (const [x, z] of [[24, -14], [25.4, -14.6], [24.4, -16.6], [50, -40], [22, -60], [23.3, -60.6], [44, -62], [46, -12], [47.2, -13]]) b.crate(x, z);
  b.crate(24.6, -14.4, { y: 1.1, s: 0.9 });

  // ── the lock, two bridges ──
  b.prop('lockgate', 0, 6); b.solid(0, 6, 14, 1.1, -3, 0.25, { kind: 'wood', walk: true });
  for (const z of [-21, 33]) { // arched iron footbridges
    b.prop('bridge', 0, z);
    b.ramp(-6.4, z, 3.2, 3.2, 0, 1.3, E, { model: 1 }); b.ramp(6.4, z, 3.2, 3.2, 0, 1.3, W, { model: 1 });
    b.solid(0, z, 8.6, 3.2, 1.0, 1.3, { kind: 'iron', walk: true });
    for (const s of [-1.6, 1.6]) b.solid(0, z + s, 9, 0.12, 1.3, 2.3, { kind: 'rail' });
  }
  b.prop('barge', -4, -48, { yaw: 0 }); b.solid(-6.4, -44, 3.4, 1.4, -0.16, 0.05, { kind: 'wood', show: 1 }); b.solid(-4, -48, 4, 15, -3, -0.35, { kind: 'wood' }); b.solid(-4, -52, 3.2, 4.5, -0.4, 1.5, { kind: 'wood' });
  b.prop('vault', 0, 62, { yaw: N }); b.solid(0, 68.5, 16, 13, 0, 3.4, { kind: 'stone', top: 1 });

  // ── lamps, water, steam ──
  for (const z of [-66, -50, -34, -12, 4, 20, 46, 60]) { b.lamp(-8.4, z); b.lamp(8.4, z + 6); }
  for (const z of [-60, -38, -10, 10, 52]) b.lamp(-33, z);
  for (const [x, z] of [[24, 6], [24, 24], [44, 6], [44, 26], [58, 15], [56, 34], [40, -14], [30, -60], [52, -30]]) b.lamp(x, z);
  b.hydrant(-15.6, -8); b.hydrant(15.4, 12); b.hydrant(38, 33); b.hydrant(-30, 24); b.hydrant(27, -22); b.hydrant(-15.6, 55);
  for (const [x, z] of [[-12, -3], [-12, 16], [12, 24], [12, -14], [30, 12], [48, 18], [-33, 0], [-33, 40], [30, -20], [46, -52], [12, -44], [-12, -56]]) b.grate(x, z);

  // ── the square ──
  b.prop('fountain', 34, 16); b.solid(34, 16, 2, 2, 0, 2.7, { r: 0.75, kind: 'iron' });
  for (const [x, z] of [[26, 11], [26, 21], [42, 11], [42, 21], [34, 6], [34, 27]]) b.tree(x, z);
  for (const z of [-62, -44, -28, -4, 12, 28, 52]) { b.tree(-9.4, z + 3); b.tree(9.4, z - 2); }
  b.bench(30, 8.5, 0); b.bench(38, 8.5, 0); b.bench(30, 24, N); b.bench(-10.2, -14, W); b.bench(10.4, 40, E);
  b.column(20, 2); b.column(48, 30); b.column(-13, 34); b.column(-13.4, -24);
  b.prop('kiosk', 50, 10, { yaw: W }); b.solid(50, 10, 2.2, 2.2, 0, 3, { r: 1.2, kind: 'wood' });
  for (const [x, z] of [[-15.4, 6], [-15.2, 8.4], [15.2, -4], [57, 28], [58.2, 28.4], [30, 38], [-34.8, -48], [-34.6, 18]]) b.crate(x, z);
  for (const [x, z] of [[-15.5, 19], [20.5, 34], [53, 38], [-31, -30], [15.6, 44]]) { b.prop('barrel', x, z); b.solid(x, z, 0.8, 0.8, 0, 1, { r: 0.4, kind: 'wood' }); }

  // ── roads over the roofs ──
  b.zip({ x: -21, y: w1[3].top + 2.6, z: 4 }, { x: 22, y: e1[0].top + 2.1, z: 43 });
  b.spot('start', -12, 0, -66, 0);
  b.spot('roofcamp', -20.5, w1[3].top, 6.5, W);

  // ── herbs and finds ──
  for (const [x, z] of [[27, 13], [41, 20], [35, 28], [-9, -46], [10, 16], [-10, 30], [24, -30], [48, -48]]) b.herb('salvia', x, z);

  b.wall(75, -75, 75, -30, 4); b.wall(63, 57.5, 66, 57.5, 4);
  b.wall(18, -75, 75, -75, 4);
  b.ear('canal', e1[1].x, e1[1].top, e1[1].z + 3, W); b.camp('canal', -23, w1[3].top, 6.5, E);
  b.pipeOn(w1[3], -4, 'back');
  b.door('chiuse', 15.4, 0, -44, W, 'chiuse', 'key.chiuse');
  b.chest('c1', 48, -46); b.chest('c2', e1[0].x, e1[0].z - 3, { y: e1[0].top }); b.chest('c3', w2[3].x, w2[3].z, { y: w2[3].top }); b.chest('c4', -4, -41.5, { y: -0.35 });
  b.spot('lock', 0, 0.25, 6); b.spot('square', 34, 0, 12); b.spot('gas', 40, 0, -16);

  // ── who works here ──
  b.spawn('lampionaia', 'lamp1', { x: -11, z: -14, yaw: 0, lamps: [[-8.4, -34], [-8.4, -12], [-8.4, 4], [-8.4, 20]] });
  b.spawn('lampionaia', 'lamp2', { x: 40, z: 10, yaw: 0, lamps: [[24, 6], [24, 24], [44, 26], [44, 6]] });
  b.spawn('lampionaia', 'lamp3', { x: -33, z: -20, yaw: 0, lamps: [[-33, -38], [-33, -10], [-33, 10]] });
  for (let i = 0; i < 3; i++) b.spawn('lavandaia', 'lav' + i, { x: 28 + i * 3, z: 20, yaw: 0, herd: 'lavA', points: [[29, 20], [40, 24], [47, 14], [38, 7], [24, 9], [15.5, 14]] });
  b.spawn('strillona', 'str1', { x: 20, z: 30, yaw: W, points: [[20, 30]] });
  b.spawn('lavandaia', 'lavg', { x: 30, z: -20, yaw: 0, points: [[30, -20], [48, -34], [24, -50]] });
}
