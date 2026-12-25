/** La Butte: three terraces, a windmill, vines, and at the top the tower the great bell walked out of. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;
export const T1 = 3, T2 = 6.4, T3 = 10;

export function butte(b) {
  b.district = 'butte';
  b.areas.push({ id: 'butte', x0: -75, x1: 75, z0: 75, z1: 226 });
  const s = b.row(-75, 87, 0, 12, [[18, 4], [20, 5], [8, 0], [18, 4], [19, 5], [9, 0], [18, 4], [18, 5], [9, 3]], { style: 'stone' });
  const w = b.row(-61, 225, E, 14, [[23, 4], [23, 5], [23, 4], [23, 5], [23, 4], [23, 5]], { style: 'brick', bare: true });
  const e = b.row(61, 99, W, 14, [[20, 4], [21, 5], [10, 0], [25, 4], [25, 5], [25, 4]], { style: 'stone' });
  b.pipeOn(s[3], 4); b.pipeOn(e[1], 5); b.pipeOn(s[1], -4); b.pipeOn(w[3], 4);
  b.terrace(-50, 50, 117.3, 226, -1, T1); b.terrace(-38, 38, 139.3, 226, T1 - 1, T2); b.terrace(-27, 27, 167.3, 226, T2 - 1, T3);
  // ways up: long ramps for wheels and feet
  b.ramp(-22, 113, 6, 10, 0, T1, 0); b.ramp(24, 113, 6, 10, 0, T1, 0);
  b.ramp(0, 135, 7, 10, T1, T2, 0); b.ramp(-10, 162.5, 7, 11, T2, T3, 0);
  // low houses on the terraces
  const t = [b.building(-41, 129, 12, 10, 2, { y: T1, style: 'stone', yaw: E }), b.building(40, 130, 12, 10, 2, { y: T1, style: 'brick', yaw: W }), b.building(-31, 180, 12, 7, 2, { y: T2, style: 'brick', yaw: E, bare: true }), b.building(33, 206, 14, 7, 2, { y: T2, style: 'stone', yaw: W, bare: true }), b.building(-46, 160, 14, 6.5, 2, { y: T1, style: 'stone', yaw: E, bare: true }), b.building(45, 170, 16, 6.5, 2, { y: T1, style: 'brick', yaw: W, bare: true })];
  b.pipeOn(t[0], 3); b.pipeOn(t[1], -3);
  b.row(27, 224.5, N, 6, [[18, 2], [18, 3], [18, 2]], { y: T3, style: 'stone', bare: true });
  // parapets, with gaps where one jumps
  for (const [x0, x1, z, y] of [[-50, -26, 118.2, T1], [-18, 20, 118.2, T1], [28, 50, 118.2, T1], [-38, -4, 140.2, T2], [4, 38, 140.2, T2], [-27, -14, 168.2, T3], [-6, 27, 168.2, T3]]) b.wall(x0, z, x1, z, 0.9, { y, kind: 'stone' });

  b.prop('mill', 24, 154, { y: T2, yaw: 3.6 }); b.solid(24, 154, 6, 6, T2, T2 + 7.8, { r: 2.9, kind: 'mill' });
  b.prop('belfry', 0, 208, { y: T3, yaw: 0 }); for (const x of [-2.5, 2.5]) for (const z of [205.5, 210.5]) b.solid(x, z, 1.1, 1.1, T3, T3 + 11, { kind: 'pillar' }); b.solid(0, 208, 6.4, 6.4, T3 + 10.4, T3 + 11.1, { kind: 'pillar' });
  b.turf(-31, -13, 143, 161, T2); b.turf(6, 34, 144, 165, T2); b.turf(-25, -14, 171, 186, T3); b.turf(12, 25, 171, 186, T3); b.turf(-24, -12, 196, 218, T3); b.turf(12, 24, 196, 218, T3); b.turf(-48, -34, 119.5, 122, T1);
  // vines on the second terrace
  for (let i = 0; i < 5; i++) { b.prop('hedge', -22, 146 + i * 3, { y: T2, s: 1 }); b.solid(-22, 146 + i * 3, 16, 0.7, T2, T2 + 1.15, { kind: 'wood' }); }
  for (const [x, z, y] of [[-8, 125, T1], [10, 126, T1], [-30, 124, T1], [30, 136, T1], [10, 150, T2], [12, 162, T2], [-22, 174, T3], [22, 176, T3], [-22, 204, T3], [22, 200, T3]]) b.tree(x, z, { y });
  for (const [x, z] of [[-55, 110], [56, 112], [-56, 150], [40, 104], [-6, 104], [55, 190]]) b.tree(x, z);
  for (const [x, z, y] of [[-12, 128, T1], [18, 128, T1], [34, 122, T1], [4, 148, T2], [-8, 156, T2], [20, 164, T2], [14, 172, T3], [-18, 172, T3], [-20, 212, T3], [20, 212, T3], [-34, 200, T2], [33, 186, T2]]) b.lamp(x, z, { y });
  for (const [x, z] of [[-50, 92], [-24, 92], [0, 96], [24, 92], [46, 92], [-56, 120], [-56, 160], [-56, 200], [56, 100], [56, 150], [56, 206], [-10, 112], [36, 112]]) b.lamp(x, z);
  b.hydrant(-30, 95); b.hydrant(40, 96); b.hydrant(-14, 122, { y: T1 }); b.hydrant(16, 146, { y: T2 }); b.hydrant(-24, 190, { y: T3 }); b.hydrant(24, 190, { y: T3 });
  b.grate(4, 104); b.grate(-40, 100); b.grate(6, 124, { y: T1 }); b.grate(-4, 164, { y: T2 }); b.grate(-14, 182, { y: T3 }); b.grate(15, 196, { y: T3 });
  b.bench(-2, 121, 0, { y: T1 }); b.bench(8, 143, 0, { y: T2 }); b.bench(12, 171, 0, { y: T3 });
  for (const [x, z, y] of [[-16, 134, T1], [36, 144, T2], [37, 145.4, T2], [-34, 150, T2], [20, 218, T3]]) b.crate(x, z, { y });
  for (const [x, z, y] of [[-12, 144, T2], [-31, 149, T2], [-13, 152, T2], [-31, 155, T2], [30, 160, T2], [6, 158, T2], [-46, 136, T1], [46, 145, T1], [-20, 200, T3], [18, 206, T3]]) b.herb('salvia', x, z, y);

  b.ear('butte', 33, 8 + T1 + 1.2 + 2.6, 130, W); b.ears.at(-1).x = t[1].x; b.props.at(-1).x = t[1].x; b.solids.at(-1).x = t[1].x; for (const o of [b.ears.at(-1), b.props.at(-1)]) o.y = t[1].top; b.solids.at(-1).y0 = t[1].top; b.solids.at(-1).y1 = t[1].top + 1.6;
  b.camp('butte', 14, T2, 156, 0);
  b.zip({ x: 25, y: T3 + 2.4, z: 171 }, { x: 54, y: 2.4, z: 146 }); b.zip({ x: -1, y: 21.7, z: 83 }, { x: -2, y: T1 + 2.1, z: 124 });
  b.chest('b1', -36, 214, { y: T2 }); b.chest('b2', t[0].x, t[0].z, { y: t[0].top }); b.chest('b3', 48, 220, { y: T1 }); b.chest('b4', -57, 218);
  b.door('campane', 60.4, 0, 145, W, 'campane', 'key.campane'); b.solid(68, 145, 12, 10, 0, 7, { kind: 'brick', show: 1 });
  b.spot('mill', 17, T2, 150); b.spot('belltop', 0, T3, 178); b.spot('stairs', 0, 0, 100);

  b.spawn('spazzacamino', 'spb1', { x: 0, z: 104, yaw: 0, points: [[-20, 102], [0, 104], [22, 102]] });
  b.spawn('spazzacamino', 'spb2', { x: 6, z: 152, y: T2, yaw: 0, points: [[6, 152], [-8, 160], [8, 162]] });
  b.spawn('spazzacamino', 'spb3', { x: 30, z: 125, y: T1, yaw: 0, points: [[30, 125], [10, 130], [28, 134]] });
  b.spawn('lampionaia', 'lampb1', { x: -10, z: 124, y: T1, yaw: 0, lamps: [[-12, 128], [18, 128], [34, 122]] });
  b.spawn('lampionaia', 'lampb2', { x: 54, z: 130, yaw: 0, lamps: [[56, 100], [56, 150]] });
  b.spawn('strillona', 'strb', { x: -44, z: 104, yaw: 1, points: [[-44, 104]] });
  b.spawn('barberia', 'barb', { x: 8, z: 134, y: T1, yaw: N, points: [[8, 134], [-24, 132]] });
  for (let i = 0; i < 2; i++) b.spawn('staffetta', 'stb' + i, { x: -55, z: 130 + i * 3, yaw: 0, herd: 'stB', points: [[-55, 130], [-55, 200], [-54, 108], [0, 100]] });
  b.spawn('lavandaia', 'lavb', { x: 40, z: 102, yaw: 0, points: [[40, 102], [54, 116], [20, 100]] });
}
