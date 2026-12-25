/* Region 5, toward dawn: hour X (the lake of fire), hour XI (Apep), hour XII (the scales). */
import { zone, N, S, E, O } from './kit.js';

export function fire() {
  const b = zone('fire', { hour: 10, region: 5, look: 'fire', mat: 'basalt', wall: 'basalt', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'lava', y: -1.3 } });
  b.floor(-10, 10, 0, 16).wall(-11, -4, -1, 0, { h: 6 }).wall(4, 11, -1, 0, { h: 6 }).wall(-4, 4, -1, 0, { h: 6 });
  b.brazier('b5', 5, 6).npc('behemoth', 7.6, 7.6, { at: 'b5', yaw: -2.3, r: 0 }).read('lake', -4.6, 11).put('obelisk', -8, 3).put('obelisk', 8, 14);
  /* a causeway that breathes */
  b.floor(-3.5, 3.5, 15.9, 40.1);
  b.floor(-18, 18, 40, 68).floor(-30, -17.9, 50, 56).floor(-38, -30, 46, 60).floor(17.9, 28, 44, 48).floor(28, 38, 40, 52);
  b.floor(-3.5, 3.5, 67.9, 90.1).floor(-12, 12, 90, 108);
  const v = (x, z, r, period, offset) => ({ x, z, r, period, offset });
  b.mech('geysers', { vents: [v(-1.6, 21, 1.5, 5, 0), v(1.6, 26, 1.5, 5, 1.7), v(-1.6, 31, 1.5, 5, 3.3), v(1.6, 36, 1.5, 5, 0.8), v(-8, 48, 1.8, 6, 0), v(7, 52, 1.8, 6, 2), v(-3, 60, 1.8, 6, 4), v(11, 62, 1.8, 6, 1), v(-24, 53, 1.6, 5, 2), v(23, 46, 1.4, 5, 1), v(1.6, 72, 1.5, 4.6, 0), v(-1.6, 77, 1.5, 4.6, 1.5), v(1.6, 82, 1.5, 4.6, 3), v(-1.6, 87, 1.5, 4.6, 0.7)] });
  b.foe('cobra', 0, 44).foe('jackal_sentinel', -10, 56).foe('ushabti_warden', 9, 57).foe('jackal_archer', 14, 65).foe('cobra', -14, 64).foe('mummy', -34, 56, { yaw: E }).foe('cobra', 33, 49).foe('anubis_guardian', 0, 64).foe('mummy', -5, 98).foe('cobra', 7, 96);
  /* the drowned, whom Horus calls to the shore */
  b.npc('drowned_a', -36.4, 48, { look: 'soul_m', yaw: E }).npc('drowned_b', 36.4, 42, { look: 'soul_f', yaw: O }).npc('drowned_c', 16.4, 42, { look: 'soul_old', yaw: O });
  b.item('ember_ankh', -36.4, 58, { model: 'ankh' }).item('shard_9', 36.6, 50.4, { model: 'shard' }).read('serpent_sethu', 30, 41.4, { yaw: S }).put('column_broken', -14, 44, { rot: 1 }).put('column_broken', 15, 50, { rot: 2 }).put('rock_big', -14, 60).put('statue_king', -36, 53, { rot: E });
  b.wall(-13, -6.6, 108, 109, { h: 6 }).wall(6.6, 13, 108, 109, { h: 6 }).pylon(0, 108.5, { gate: { id: 'gate_h10', flag: 'named_sethu', closed: 'serpent' } }).npc('gate_sethu', 3.6, 105.2, { look: 'gate', range: 3.8, if: { notFlag: 'named_sethu' } });
  b.floor(-4, 4, 107.8, 120).wall(-5, -4, 109, 120, { h: 5 }).wall(4, 5, 109, 120, { h: 5 }).exit('apep', -4, 4, 116, 120);
  b.ng('jackal_sentinel', 4, 58).ng('anubis_guardian', 0, 100);
  for (const [x, z] of [[0, 30], [0, 54], [-34, 53], [33, 46], [0, 80], [0, 99]]) b.light(x, 0.4, z, { c: 0xff5018, i: 16, r: 16 });
  b.tip('geysers', -10, 10, 9, 18).tip('drowned', -18, 18, 40, 50).tip('serpent', -10, 10, 96, 108);
  return b.done();
}

export function apep() {
  const b = zone('apep', { hour: 11, region: 5, look: 'apep', mat: 'sand', wall: 'basalt', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'water', y: -2.2 } });
  b.floor(-9, 9, 0, 14).wall(-10, 10, -1, 0, { h: 6 }).brazier('h11', 5, 6).npc('behemoth', 7.2, 7.8, { at: 'h11', yaw: -2.3, r: 0 }).read('sandbank', -4.6, 10);
  /* the barque has run aground on Apep's sandbank: hold it until Isis finishes her spell */
  b.floor(-20, 20, 13.9, 52).put('column_broken', -16, 20, { rot: 1 }).put('column_broken', 16, 46, { rot: 2 }).put('rock_big', -16, 47).put('rock_big', 17, 21);
  b.mech('barque', { id: 'barque', flag: 'barque_safe', x: 0, z: 34, rot: E, y: 0, hull: 100, bite: 5, reach: 3.3, waves: [
    { foes: [{ type: 'broodling', x: -4, z: 22 }, { type: 'broodling', x: 4, z: 22 }], next: 15 },
    { foes: [{ type: 'broodling', x: -4, z: 47 }, { type: 'broodling', x: 0, z: 48 }, { type: 'cobra', x: 8, z: 24 }], next: 18 },
    { foes: [{ type: 'broodling', x: -3, z: 20 }, { type: 'broodling', x: 3, z: 48 }, { type: 'broodling', x: 0, z: 21 }, { type: 'cobra', x: -8, z: 45 }] }] });
  b.wall(-6.2, 6.2, 32.4, 35.6, { h: 1, hidden: true, low: true });
  b.npc('isis', 9, 34, { yaw: O, range: 3.6, r: 0.7 });
  b.wall(-21, -6.6, 52, 53, { h: 7 }).wall(6.6, 21, 52, 53, { h: 7 }).pylon(0, 52.5, { gate: { id: 'gate_h11', flag: 'barque_safe', closed: 'barque' } }).floor(-6, 6, 51.8, 63);
  b.gate('gate_h11_in', 0, 64, { arena: true }).wall(-22, -3.6, 63.4, 64.6, { h: 1.2 }).wall(3.6, 22, 63.4, 64.6, { h: 1.2 }).wall(-3.6, -2.2, 63.3, 64.7, { h: 5 }).wall(2.2, 3.6, 63.3, 64.7, { h: 5 });
  b.floor(-22, 22, 62.8, 104).row('obelisk', [-17, 17], [72, 96], {}).row('column_broken', [-12, 12], [84], x => ({ rot: x }));
  b.boss('apep', 0, 90, { trigger: { minZ: 67 }, arena: { minX: -21, maxX: 21, minZ: 66, maxZ: 103 } });
  /* the way on: the sun's own boat */
  b.gate('gate_h11_out', 0, 104.5, { boss: 'apep' }).wall(-22, -3.6, 104, 105, { h: 1.2 }).wall(3.6, 22, 104, 105, { h: 1.2 }).wall(-3.6, -2.2, 103.9, 105.1, { h: 5 }).wall(2.2, 3.6, 103.9, 105.1, { h: 5 }).floor(-5, 5, 103.8, 118).npc('ra', 0, 114, { yaw: S, range: 4, r: 0.8, if: { boss: 'apep' } }).put('barque', 8, 112, { y: -1.4, rot: 0 });
  b.ng('broodling', 0, 18).ng('broodling', -8, 46);
  for (const [x, z] of [[0, 34], [0, 80], [0, 112]]) b.light(x, 3, z, { c: 0xffc060, i: 16, r: 20 });
  b.tip('barque', -20, 20, 14, 30);
  return b.done();
}

export function scales() {
  const b = zone('scales', { hour: 12, region: 5, look: 'scales', mat: 'marble', wall: 'painted', spawn: { x: 0, z: 3, yaw: N }, below: { kind: 'gold', y: -1 } });
  b.floor(-4, 4, 0, 8, 0, { mat: 'wood' }).floor(-20, 20, 8, 44);
  b.wall(-21, -20, 8, 20, { h: 7 }).wall(-21, -20, 26, 45, { h: 7 }).wall(20, 21, 8, 45, { h: 7 }).wall(-21, -4, 7, 8, { h: 2 }).wall(4, 21, 7, 8, { h: 2 });
  b.brazier('b4', 6, 13).npc('behemoth', 8.4, 14.6, { at: 'b4', yaw: -2.3, r: 0 }).put('barque', -9, 1, { y: -0.9, rot: 0.3 });
  b.row('sphinx', [-7, 7], [20, 28, 36], x => ({ rot: x < 0 ? E : O })).row('palm', [-16, 16], [12, 40], (x, z) => ({ rot: x + z })).row('barley', [-14, -12.4, 13, 14.6], [22, 23.6, 32, 33.6], {});
  b.foe('anubis_guardian', 0, 26).foe('anubis_guardian', -3, 38).foe('ibis_scribe', 11, 30).foe('jackal_archer', -12, 36).foe('wandering_shade', 14, 18);
  /* a side chapel nobody is asked to look for */
  b.floor(-34, -20, 18, 30).room(-34, -21, 18, 30, { doors: [['e', 23, 6]], h: 5 }).foe('ushabti_warden', -27, 26, { yaw: E }).item('heart_scarab_30b', -32.4, 20, { model: 'scarab' }).item('shard_10', -32.4, 28.4, { model: 'shard' }).put('shelf', -27, 29.2, { rot: S }).put('anubis_shrine', -30, 24, { rot: E }).put('lamp', -23, 19.4).light(-23, 1.9, 19.4);
  b.read('serpent_sebireri', 17, 37, { yaw: O });
  b.pylon(0, 44.5, { gate: { id: 'gate_h12', flag: 'named_sebireri', closed: 'serpent' } }).wall(-21, -6.6, 44, 45, { h: 8 }).wall(6.6, 21, 44, 45, { h: 8 }).npc('gate_sebireri', 3.6, 41.2, { look: 'gate', range: 3.8, if: { notFlag: 'named_sebireri' } });
  /* the Hall */
  b.floor(-18, 18, 43.8, 100).wall(-19, -18, 45, 100, { h: 9 }).wall(18, 19, 45, 100, { h: 9 }).wall(-19, 19, 100, 101, { h: 9 });
  b.row('column_lotus', [-11, 11], [52, 61, 70, 79, 88], { s: 1.4 }).row('colossus', [-15, 15], [96], { rot: S }).read('hall', -4.8, 49);
  b.npc('osiris', 0, 94, { yaw: S, range: 6, r: 2 });
  b.z.weighing = { x: 0, z: 82, y: 0, s: 1.25 };
  b.z.ammit = { px: 0, pz: 64, x: 0, z: 77 };
  b.z.extras = [{ look: 'anubis', x: -5.4, z: 83, yaw: 2.4 }, { look: 'thoth', x: 5.4, z: 83, yaw: -2.4 }];
  b.put('scales', 0, 82, { s: 1.25 });
  for (const [x, z] of [[-8, 56], [8, 56], [-8, 74], [8, 74], [0, 90]]) b.light(x, 3, z, { c: 0xffd080, i: 14, r: 16 });
  b.ng('anubis_guardian', 4, 34).ng('ushabti_warden', -4, 22);
  b.ray(0, 58, 1.5).ray(0, 74, 1.6).ray(0, 90, 1.6).tip('serpent', -10, 10, 34, 44);
  return b.done();
}
