/* Region 1, sunset: hour I (the western shore) and hour II (the colonnade of Isfet). */
import { zone, N, S, E, O, PI } from './kit.js';

/* ------------------------------------------------------------------ Hour I */
export function shore() {
  const b = zone('shore', { hour: 1, region: 1, look: 'shore', mat: 'sand', wall: 'sandstone', spawn: { x: 0, z: -9, yaw: N }, below: { kind: 'river', y: -0.55 } });
  /* the tomb mouth you wake in, and the beach */
  b.floor(-4, 4, -14, -4, 0.6, { mat: 'stone' }).ramp(-2.5, 2.5, -4, 0, 0.6, 0, { mat: 'stone' });
  b.room(-4, 4, -14, -4, { doors: [['n', 0, 5]], h: 4.2, y: 0.6, mat: 'relief' });
  b.put('sarcophagus', -2.4, -11.2, { y: 0.6 }).put('jars', 2.9, -12.6, { y: 0.6 }).put('lamp', 2.8, -6, { y: 0.6 }).light(2.8, 2.4, -6);
  b.floor(-22, 20, 0, 27).floor(20, 30, 9, 21);
  b.wall(-10, -4, -1, 0, { h: 3.4, mat: 'cliff' }).wall(4, 10, -1, 0, { h: 3.4, mat: 'cliff' });
  b.wall(-23, -10, -1, 0, { h: 6, mat: 'cliff' }).wall(10, 21, -1, 0, { h: 6, mat: 'cliff' }).wall(-23, -22, 0, 27, { h: 6, mat: 'cliff' });
  b.wall(20, 21, 0, 9, { h: 5, mat: 'cliff' }).wall(20, 21, 21, 27, { h: 3, mat: 'cliff' }).wall(20, 31, 8, 9, { h: 5, mat: 'cliff' }).wall(30, 31, 9, 22, { h: 5, mat: 'cliff' }).wall(20, 31, 21, 22, { h: 3, mat: 'cliff' });
  b.brazier('b1', 3.2, 5.5).npc('behemoth', 5.6, 6.4, { at: 'b1', yaw: -2.4, y: 1.35, r: 0, on: 'plinth' }).put('statue_king', 5.6, 6.4, { rot: O, model: 'plinth' });
  b.row('palm', [-15, -18], [6, 14], (x, z) => ({ rot: x + z })).put('palm', -11, 20, { rot: 2 }).put('palm', 14, 4, { rot: 1 }).put('palm', 17, 17, { rot: 4 });
  b.put('column_broken', -6, 8, { rot: 1 }).put('column_broken', -6, 14, { rot: 2.2 }).put('column_lotus', -12, 8).put('column_lotus', -12, 14).put('rubble', -9, 11).put('colossus', -19.5, 23, { rot: E });
  b.foe('jackal_sentinel', -9, 13, { yaw: E, group: 'first' });
  b.item('clay_scarab', -18.5, 10, { model: 'scarab' });
  /* the smugglers' cove behind the cliff: a second fight, a name */
  b.put('boat_wreck', 26, 12.6, { rot: 0.0 }).put('jars', 22, 19.6).put('crates', 28.6, 19.6).foe('jackal_sentinel', 25, 18.6, { yaw: O }).item('name_1', 28.6, 11, { model: 'name' }).put('rock', 21.6, 10.2);
  b.foe('wandering_shade', 12, 13).foe('wandering_shade', -15, 21);
  b.read('riverbank', -3.2, 2.4, { yaw: S });
  /* jetty and the river of gold */
  b.floor(-2, 2, 27, 34, 0, { mat: 'wood' });
  b.npc('kharon', 1.4, 31.6, { yaw: O, range: 3.4, r: 0.45 });
  b.floor(-2, 2, 50, 56, 0, { mat: 'wood', id: 'far_jetty' });
  /* the far bank: a processional way of sphinxes, with a ruined chapel to one side */
  b.floor(-14, 14, 56, 96);
  b.wall(-15, -14, 56, 74, { h: 6 }).wall(-15, -14, 82, 97, { h: 6 }).wall(14, 15, 56, 97, { h: 6 }).wall(-14, -6.6, 56, 57, { h: 2 }).wall(6.6, 14, 56, 57, { h: 2 });
  b.floor(-26, -14, 72, 84, 0, { mat: 'stone' }).room(-26, -14, 72, 84, { doors: [['e', 78, 8]], h: 4.4, mat: 'relief' });
  b.row('sphinx', [-8, 8], [62, 70, 78], x => ({ rot: x < 0 ? E : O }));
  b.foe('jackal_sentinel', -3, 68).foe('jackal_sentinel', 3, 75, {}).foe('jackal_sentinel', -21, 80, { yaw: E }).foe('wandering_shade', 10, 88);
  b.put('anubis_shrine', -23.4, 78, { rot: E }).put('jars', -24.6, 73.6).item('shard_1', -24.4, 82.4, { model: 'shard' }).put('lamp', -16, 73.4).light(-16, 1.9, 73.4);
  b.npc('minos', 0, 90, { yaw: S, range: 4.6, r: 1 });
  b.pylon(0, 96.5, { gate: { id: 'gate_minos', flag: 'judged' } }).wall(-15, -6.6, 96, 97, { h: 6 }).wall(6.6, 15, 96, 97, { h: 6 });
  b.floor(-4, 4, 95.8, 104, 0, { mat: 'stone' }).wall(-5, -4, 97, 104, { h: 6 }).wall(4, 5, 97, 104, { h: 6 });
  b.exit('isfet', -4, 4, 100, 104);
  b.ray(0, 90, 1.2).ray(-20, 78, 1);
  b.tip('move', -4, 4, -14, -4).tip('rest', -4, 10, 0, 9).tip('fight', -14, -2, 6, 20).tip('ferry', -4, 4, 20, 34).tip('lock', -10, 10, 58, 80);
  b.mech('deck', { id: 'skiff', deck: [2.6, 5], from: { x: 0, z: 36.5 }, to: { x: 0, z: 47.5 }, y: 0.05, speed: 2.2, flag: 'ferried', need: 'fare_paid', model: 'skiff' });
  return b.done();
}

/* ------------------------------------------------------------------ Hour II */
export function isfet() {
  const b = zone('isfet', { hour: 2, region: 1, look: 'isfet', mat: 'sandstone', wall: 'relief', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'sand', y: -1.5 } });
  /* forecourt */
  b.floor(-12, 12, 0, 16, 0, { mat: 'sand' }).room(-12, 12, 0, 16, { doors: [['n', 0, 8], ['s', 0, 8]], h: 6 });
  b.put('colossus', -8.4, 13, { rot: S }).put('colossus', 8.4, 13, { rot: S }).read('colonnade', 4.6, 14.2).put('palm', -9.6, 4).put('jars', 9.8, 3);
  b.foe('jackal_sentinel', 0, 11);
  /* the great colonnade: gusts come down it from the far end; columns are shelter */
  b.floor(-17, 17, 16, 74, 0, { mat: 'sand' });
  b.wall(-18, -17, 16, 40, { h: 9 }).wall(-18, -17, 47, 74, { h: 9 }).wall(17, 18, 16, 30, { h: 9 }).wall(17, 18, 37, 74, { h: 9 }).wall(-18, -13, 15, 16, { h: 9 }).wall(13, 18, 15, 16, { h: 9 });
  for (let z = 22; z <= 70; z += 8) for (const x of [-12, -4, 4, 12]) {
    const broken = (x === -4 && z === 38) || (x === 12 && z === 54) || (x === 4 && z === 62);
    b.put(broken ? 'column_broken' : 'column_lotus', x + ((z / 8) % 2 ? 1.4 : -1.4), z, { s: broken ? 1.2 : 1.35, rot: x + z });
  }
  b.mech('storm', { minX: -17, maxX: 17, minZ: 17, maxZ: 74, dx: 0, dz: -1 });
  b.foe('jackal_sentinel', -8, 30).foe('jackal_sentinel', 6, 34).foe('wandering_shade', 14, 24).foe('jackal_archer', 0, 50).foe('jackal_sentinel', -7, 52).foe('jackal_sentinel', 8, 58, {}).foe('anubis_guardian', 0, 67).foe('wandering_shade', -14, 66);
  /* west: the copyists' room, out of the wind */
  b.floor(-31, -17, 38, 50, 0, { mat: 'stone' }).room(-31, -18, 38, 50, { doors: [['e', 43.5, 7]], h: 5 });
  b.npc('lovers', -26, 44, { yaw: E, range: 4, r: 1.1 }).put('desk', -28.4, 40, { rot: 0.3 }).put('shelf', -24, 49.4, { rot: S }).put('jars', -30, 48.6).put('lamp', -20, 39.4).light(-20, 1.9, 39.4).item('shard_2', -30, 39.4, { model: 'shard' });
  /* east: a side chapel with a sand-choked stair up to a gallery and the lotus jar */
  b.floor(17, 25, 28, 39, 0, { mat: 'stone' }).ramp(25, 33, 30, 34, 0, 2.6, { axis: 'x', mat: 'stone' }).floor(33, 40, 26, 42, 2.6, { mat: 'stone' });
  b.wall(18, 34, 27, 28, { h: 6 }).wall(18, 33, 39, 40, { h: 6 }).wall(25, 33, 28, 30, { h: 3 }).wall(25, 33, 34, 39, { h: 3 }).room(33, 40, 26, 42, { doors: [['w', 32, 4]], h: 4, y: 2.6 });
  b.foe('jackal_archer', 37, 30, { yaw: O, y: 2.6 }).item('lotus_spirit', 38.6, 40.4, { y: 2.6, model: 'jar' }).put('sphinx', 36, 38, { y: 2.6, rot: N }).put('shelf', 36, 26.8, { y: 2.6 }).item('name_2', 38.8, 27.6, { y: 2.6, model: 'name' });
  /* the pillared field of the certain: sarcophagi */
  b.wall(-18, -6.6, 74, 75, { h: 9 }).wall(6.6, 18, 74, 75, { h: 9 }).pylon(0, 74.5);
  b.floor(-20, 20, 74, 112, 0, { mat: 'salt' });
  b.wall(-21, -20, 74, 112, { h: 5 }).wall(20, 21, 74, 112, { h: 5 }).wall(-20, -18, 74, 75, { h: 5 }).wall(18, 20, 74, 75, { h: 5 });
  b.brazier('b2', 6, 80).npc('behemoth', 9.2, 81, { at: 'b2', yaw: -2.2, r: 0 });
  b.npc('farinata', -12, 86, { yaw: E, range: 3.6, r: 1.3 }).npc('ugonebu', 13, 99, { yaw: O, range: 3.6, r: 1.4 });
  for (const [x, z, r] of [[-6, 84, 0.1], [-15, 95, 0.2], [-7, 98, 1.6], [4, 92, 1.5], [15, 90, 0], [2, 104, 0.2], [-13, 106, 1.5], [10, 107, 0.1]]) b.put('sarcophagus', x, z, { rot: r });
  b.foe('jackal_sentinel', -4, 92).foe('mummy', 4, 98).foe('jackal_sentinel', -10, 101).foe('wandering_shade', 14, 84).foe('mummy', 9, 103);
  b.put('column_broken', -17, 80, { rot: 1 }).put('column_broken', 17, 105, { rot: 2 }).put('obelisk', -17, 110).put('obelisk', 17, 110).read('herald', -5, 109.6);
  /* the Herald's court */
  b.pylon(0, 112.5, { gate: { id: 'gate_herald_in', arena: true } }).wall(-21, -6.6, 112, 113, { h: 7 }).wall(6.6, 21, 112, 113, { h: 7 });
  b.floor(-18, 18, 111.8, 147).wall(-19, -18, 113, 147, { h: 7 }).wall(18, 19, 113, 147, { h: 7 });
  b.row('column_lotus', [-12, 12], [120, 130, 140], { s: 1.3 });
  b.pylon(0, 147.5, { gate: { id: 'gate_herald_out', boss: 'ammit_herald' } }).wall(-19, -6.6, 147, 148, { h: 7 }).wall(6.6, 19, 147, 148, { h: 7 });
  b.floor(-4, 4, 146.8, 158, 0, { mat: 'stone' }).wall(-5, -4, 148, 158, { h: 6 }).wall(4, 5, 148, 158, { h: 6 });
  b.boss('ammit_herald', 0, 134, { trigger: { minZ: 116 }, arena: { minX: -17, maxX: 17, minZ: 114, maxZ: 146 } });
  b.exit('wernes', -4, 4, 154, 158);
  b.ng('jackal_sentinel', -3, 44).ng('anubis_guardian', 0, 96).ng('jackal_sentinel', 4, 24).ng('jackal_archer', -14, 60);
  for (let z = 26; z < 74; z += 12) b.ray(z % 24 ? 0 : 7, z, 1.3);
  b.ray(0, 130, 1.6).ray(-10, 92, 1).ray(8, 100, 1);
  b.tip('storm', -17, 17, 16, 30).tip('heavy', -8, 8, 60, 74).tip('level', 0, 12, 76, 84);
  return b.done();
}
void PI;
