/* Region 4, the heights: hour VIII (the house of books, among the stars), hour IX (the two truths). */
import { zone, N, S, E, O, PI } from './kit.js';

export function thoth() {
  const b = zone('thoth', { hour: 8, region: 4, look: 'thoth', mat: 'marble', wall: 'painted', spawn: { x: 0, z: 3, yaw: N }, below: { kind: 'void', y: -9 } });
  const star = (id, x0, x1, z0, z1) => b.floor(x0, x1, z0, z1, 0, { id });
  b.floor(-9, 9, 0, 16).wall(-10, -4, -1, 0, { h: 6 }).wall(4, 10, -1, 0, { h: 6 }).wall(-4, 4, -1, 0, { h: 6 });
  b.brazier('h8', 5, 7).npc('behemoth', 7.2, 9.6, { at: 'h8', yaw: -2.4, r: 0 }).put('obelisk', -7.4, 14).put('obelisk', 7.4, 14).read('stars', -4.4, 10);
  star('s1', -2, 2, 15.9, 25.1);
  b.floor(-12, 12, 25, 43).row('shelf', [-7, 7], [42.2], { rot: S }).put('desk', -6, 34, { rot: 0.2 }).put('desk', 7, 31, { rot: -0.3 }).put('star_lamp', -11, 26.4).put('star_lamp', 11, 26.4);
  b.foe('ibis_scribe', -6, 38).foe('ibis_scribe', 8, 36).foe('ushabti_warden', 0, 34);
  /* west: the unreturned books */
  star('s2', -22.1, -11.9, 32, 35); b.floor(-36, -22, 26, 42).row('shelf', [-32, -27], [41.2, 27], (x, z) => ({ rot: z > 30 ? S : N })).item('name_8', -34.4, 34, { model: 'name' }).foe('ibis_scribe', -28, 38, { yaw: E }).read('serpent_abta', -30, 31, { yaw: E });
  star('s3', -2, 2, 42.9, 52.1); b.floor(-4, 4, 52, 58).put('star_lamp', 3.2, 57.2); star('s4', -2, 2, 57.9, 68.1);
  b.floor(-15, 15, 68, 90).npc('thoth', 0, 82, { yaw: S, range: 3.8, r: 0.8 }).row('column_lotus', [-11, 11], [72, 80, 88], {}).row('shelf', [-7, 7], [88.6], { rot: S }).item('shard_8', 13.6, 76, { model: 'shard' }).foe('ibis_scribe', -7, 76).foe('ushabti_warden', 7, 78);
  b.wall(-16, -6.6, 90, 91, { h: 6 }).wall(6.6, 16, 90, 91, { h: 6 }).pylon(0, 90.5, { gate: { id: 'gate_h8', flag: 'named_abta', closed: 'serpent' } }).npc('gate_abta', 3.6, 87.2, { look: 'gate', range: 3.8, if: { notFlag: 'named_abta' } });
  b.floor(-5, 5, 89.8, 98); star('s5', -2, 2, 97.9, 106.1);
  b.floor(-20, 20, 106, 142).row('column_lotus', [-14, 14], [112, 124, 136], { s: 1.35 }).put('star_lamp', -18, 108).put('star_lamp', 18, 108);
  b.gate('gate_h8_in', 0, 107, { arena: true }).wall(-20, -2.2, 106, 107.4, { h: 1.2, mat: 'marble' }).wall(2.2, 20, 106, 107.4, { h: 1.2, mat: 'marble' });
  b.boss('babi', 0, 129, { trigger: { minZ: 109 }, arena: { minX: -19, maxX: 19, minZ: 109, maxZ: 141 } });
  b.pylon(0, 142.5, { gate: { id: 'gate_h8_out', boss: 'babi' } }).wall(-20, -6.6, 142, 143, { h: 6 }).wall(6.6, 20, 142, 143, { h: 6 }).floor(-4, 4, 141.8, 154).exit('truths', -4, 4, 150, 154);
  b.mech('pulse', { id: 'stars', spans: [{ id: 's1', period: 7, on: 5, offset: 0 }, { id: 's2', period: 7, on: 4.8, offset: 3 }, { id: 's3', period: 7, on: 5, offset: 2 }, { id: 's4', period: 7, on: 5, offset: 5 }, { id: 's5', period: 7, on: 5, offset: 1 }] });
  for (const [x, z] of [[0, 30], [-29, 34], [0, 78], [0, 124]]) b.light(x, 3, z, { c: 0x90a8ff, i: 10, r: 18 });
  b.ng('ibis_scribe', 0, 40).ng('anubis_guardian', 0, 74).tip('stars', -9, 9, 9, 16).tip('serpent', -10, 10, 80, 90);
  return b.done();
}

export function truths() {
  const b = zone('truths', { hour: 9, region: 4, look: 'truths', mat: 'alabaster', wall: 'alabaster', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'sand', y: -4 } });
  const H = [0, 2.4, 4.8], Z = [0, 38, 76], spots = [];
  H.forEach((y, t) => {
    b.floor(-20, 20, Z[t], Z[t] + 30, y);
    b.wall(-21, -20, Z[t], Z[t] + 30, { h: 4, y, mat: 'relief' });
    if (t === 1) b.wall(20, 21, Z[t], Z[t] + 9, { h: 4, y, mat: 'relief' }).wall(20, 21, Z[t] + 21, Z[t] + 30, { h: 4, y, mat: 'relief' }); else b.wall(20, 21, Z[t], Z[t] + 30, { h: 4, y, mat: 'relief' });
    for (const s of [-1, 1]) for (let j = 0; j < 7; j++) spots.push({ i: spots.length, x: s * (t === 1 && s > 0 ? 13 : 17.6), z: Z[t] + 3 + j * 4, y, yaw: s < 0 ? E : O });
    if (t < 2) b.ramp(-6, 6, Z[t] + 29.8, Z[t] + 38.2, y, H[t + 1]).row('sphinx', [-9, 9], [Z[t] + 26], { y, rot: S });
    b.row('column_lotus', [-9, 9], [Z[t] + 7, Z[t] + 17], { y });
  });
  b.wall(-21, -4, -1, 0, { h: 5 }).wall(4, 21, -1, 0, { h: 5 }).wall(-4, 4, -1, 0, { h: 5 });
  b.mech('altars', { spots });
  b.brazier('b3', 5, 5).npc('behemoth', 7.4, 6.8, { at: 'b3', yaw: -2.3, r: 0 }).read('terraces', -4.6, 9);
  b.foe('ushabti_warden', -3, 16).foe('ushabti_warden', 4, 22).foe('wandering_shade', -13, 10).foe('ushabti_warden', -5, 46, { y: 2.4 }).foe('anubis_guardian', 0, 56, { y: 2.4 }).foe('ibis_scribe', 6, 62, { y: 2.4 }).foe('ibis_scribe', -7, 84, { y: 4.8 }).foe('anubis_guardian', 3, 94, { y: 4.8 }).foe('wandering_shade', 12, 98, { y: 4.8 });
  /* the eastern terrace: the pillar of sun */
  b.floor(20, 50, 36, 70, 2.4).wall(20, 50, 35, 36, { h: 3, y: 2.4 }).wall(20, 50, 70, 71, { h: 3, y: 2.4 }).wall(50, 51, 35, 71, { h: 3, y: 2.4 });
  b.npc('ulyses', 38, 53, { y: 2.4, yaw: O, range: 4.4, r: 1.2 }).read('pillar', 23, 45, { y: 2.4, yaw: O }).row('column_broken', [30, 44], [42, 64], (x, z) => ({ y: 2.4, rot: x + z }));
  b.boss('ulyses', 38, 53, { y: 2.4, optional: true, arena: { minX: 22, maxX: 49, minZ: 37, maxZ: 69 } });
  b.pylon(0, 106.5, { y: 4.8, gate: { id: 'gate_truths', minAltars: 7, closed: 'truths' } }).wall(-21, -6.6, 106, 107, { h: 5, y: 4.8 }).wall(6.6, 21, 106, 107, { h: 5, y: 4.8 });
  b.floor(-4, 4, 105.8, 118, 4.8).wall(-5, -4, 107, 118, { h: 5, y: 4.8 }).wall(4, 5, 107, 118, { h: 5, y: 4.8 }).exit('fire', -4, 4, 114, 118);
  b.ng('ushabti_warden', 0, 26).ng('anubis_guardian', -6, 64, { y: 2.4 });
  b.ray(0, 14, 1.3).ray(0, 52, 1.4).ray(0, 92, 1.4).tip('altars', -20, 20, 8, 30);
  return b.done();
}
void PI;
