/* Region 3, the deep: hour V (Rosetau, the roads of sand), hour VI (the workshop of the answerers),
   hour VII (the unfinished pyramid). */
import { zone, N, S, E, O, PI } from './kit.js';

export function rosetau() {
  const b = zone('rosetau', { hour: 5, region: 3, look: 'rosetau', mat: 'sand', wall: 'cave', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'sand', y: -1.6 } });
  b.floor(-22, 22, 0, 60);
  b.wall(-23, -4, -1, 0, { h: 9 }).wall(4, 23, -1, 0, { h: 9 }).wall(-4, 4, -1, 0, { h: 9 }).wall(-23, -22, 0, 61, { h: 9 }).wall(22, 23, 0, 61, { h: 9 }).wall(-23, -6, 60, 61, { h: 7 }).wall(6, 23, 60, 61, { h: 7 });
  b.brazier('h5', 5, 7).npc('behemoth', 7.4, 8.6, { at: 'h5', yaw: -2.3, r: 0 });
  const R = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
  b.mech('quicksand', { rects: [R(-22, -4, 14, 22), R(4, 22, 14, 22), R(-12, 14, 29, 37), R(-22, 6, 43, 51), R(10, 14, 49, 55)] });
  /* bones mark where the sand is hungry, posts where it is firm */
  for (const [x, z] of [[-6, 13], [6, 13], [0, 28], [8, 28], [-2, 42], [-12, 42]]) b.put('bones', x, z, { rot: x });
  for (const [x, z] of [[-3, 15], [3, 21], [-16, 28], [-16, 38], [18, 28], [17, 38], [9, 42], [9, 52]]) b.put('lamp', x, z, { s: 0.9 });
  for (const [x, z] of [[-3, 15], [-16, 30], [18, 30], [9, 44]]) b.light(x, 1.6, z, { c: 0xff9a50, i: 12 });
  b.put('rock_big', -19, 9).put('rock_big', 18, 6, { rot: 2 }).put('rock', -13, 26).put('rock', 12, 25, { rot: 1 }).put('rock_big', 19, 57, { rot: 1 }).put('sledge', -8, 55, { rot: 0.4 }).put('statue_king', -19, 40, { rot: E }).put('rubble', 3, 40);
  b.npc('teacher', 17, 25.4, { look: 'soul_old', yaw: O }).read('serpent_setemmaatf', -19.6, 25.4, { yaw: E }).read('sokar', -4.6, 9.6);
  b.item('name_5', -19.6, 56, { model: 'name' }).item('shard_5', 20, 40.4, { model: 'shard' });
  b.foe('scorpion', 0, 25).foe('scorpion', -16, 34, { yaw: E }).foe('cobra', 18, 34).foe('scorpion', 2, 40).foe('cobra', -12, 40).foe('mummy', 14, 46).foe('cobra', -4, 55).foe('scorpion', -14, 55).foe('wandering_shade', 10, 10);
  /* the serpent barque, drawn over the sand because there is no water here */
  b.floor(-6, 6, 60, 68, 0, { mat: 'stone' });
  b.mech('deck', { id: 'serpent', model: 'serpent_barque', deck: [3.2, 8.4], from: { x: 0, z: 72.2 }, to: { x: 0, z: 125.8 }, y: 0.05, speed: 3.4, flag: 'crossed_sokar', waves: [{ at: 0.22, foes: [{ type: 'cobra', x: 0.6, z: 3 }] }, { at: 0.6, foes: [{ type: 'scorpion', x: -0.6, z: -3 }, { type: 'cobra', x: 0.4, z: 3.2 }] }] });
  for (const [x, z, s] of [[-14, 84, 1.6], [13, 92, 1.4], [-12, 106, 1.3], [15, 114, 1.7], [-17, 122, 1.4]]) b.put('rock_big', x, z, { y: -1.6, s, rot: z });
  b.put('pyramidion', -9, 97, { y: -1.7, rot: 0.4 }).put('pyramidion', 10, 104, { y: -1.7, rot: 1 });
  b.floor(-14, 14, 130, 152, 0, { mat: 'stone' }).wall(-15, -14, 130, 153, { h: 7 }).wall(14, 15, 130, 153, { h: 7 }).wall(-15, -6.6, 152, 153, { h: 7 }).wall(6.6, 15, 152, 153, { h: 7 });
  b.pylon(0, 152.5, { gate: { id: 'gate_h5', flag: 'named_setemmaatf', closed: 'serpent' } }).npc('gate_setemmaatf', 3.6, 149.4, { look: 'gate', range: 3.8, if: { notFlag: 'named_setemmaatf' } });
  b.foe('mummy', -5, 142).foe('mummy', 6, 145).foe('jackal_archer', -10, 148).row('column_broken', [-10, 10], [136], {}).put('lamp', -5, 149).light(-5, 2, 149);
  b.floor(-4, 4, 151.8, 164, 0, { mat: 'stone' }).wall(-5, -4, 153, 164, { h: 6 }).wall(4, 5, 153, 164, { h: 6 }).exit('workshop', -4, 4, 160, 164);
  b.ng('scorpion', 14, 40).ng('anubis_guardian', 0, 140);
  b.ray(0, 8, 1.2).ray(-16, 34, 1).ray(12, 46, 1).tip('sand', -10, 10, 9, 16).tip('serpent', -10, 10, 140, 152);
  return b.done();
}

export function workshop() {
  const b = zone('workshop', { hour: 6, region: 3, look: 'workshop', mat: 'brick', wall: 'brick', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'lava', y: -2.2 } });
  b.floor(-12, 12, 0, 18).room(-12, 12, 0, 18, { doors: [['n', 0, 8], ['s', 0, 8]], h: 6 });
  b.brazier('h6', 5, 7).npc('behemoth', 7.6, 8.6, { at: 'h6', yaw: -2.3, r: 0 }).put('shelf', -7, 17.4, { rot: S }).put('crates', -9.6, 4).put('jars', 10, 15.6).read('answerers', -4.6, 12);
  b.foe('ushabti_warden', -2, 15);
  /* the moulding floor */
  b.floor(-20, 20, 18, 60).wall(-21, -12, 17, 18, { h: 7 }).wall(12, 21, 17, 18, { h: 7 }).wall(-21, -20, 18, 34, { h: 7 }).wall(-21, -20, 41, 61, { h: 7 }).wall(20, 21, 18, 61, { h: 7 }).wall(-21, -6.6, 60, 61, { h: 7 }).wall(6.6, 21, 60, 61, { h: 7 });
  b.mech('moulds', { id: 'm1', flag: 'moulds_1', keep: true, every: 9, max: 3, range: 17, spots: [{ x: -16, z: 27, yaw: E }, { x: 16.5, z: 38, yaw: O }, { x: -9, z: 55, yaw: S }] });
  b.put('furnace', 17.6, 26, { rot: O }).light(15, 1.6, 26, { c: 0xff7030, i: 20 }).put('furnace', -17.6, 50, { rot: E }).light(-15, 1.6, 50, { c: 0xff7030, i: 20 });
  b.put('scaffold', 8, 30, { rot: 0 }).put('scaffold', -8, 42, { rot: E }).put('sledge', 7, 48, { rot: 0.3 }).put('desk', 1, 36, { rot: 0 }).put('crates', -4, 28).put('crates', 12, 54).put('statue_king', 10, 42, { rot: S }).put('shelf', 12, 59.4, { rot: S }).row('column_lotus', [-12, 12], [22], {});
  b.foe('ushabti_warden', 5, 40).foe('clay_servant', -6, 33).foe('clay_servant', 9, 52).foe('ushabti_warden', -3, 53).foe('wandering_shade', 15, 47);
  /* the store room of the one who will not answer */
  b.floor(-36, -20, 31, 44, 0, { mat: 'stone' }).room(-36, -21, 31, 44, { doors: [['e', 37.5, 7]], h: 5 });
  b.npc('refuser', -31, 38, { look: 'refuser', yaw: E }).item('name_6', -34.4, 33, { model: 'name' }).item('shard_6', -34.4, 42.4, { model: 'shard' }).put('shelf', -28, 43.4, { rot: S }).put('jars', -23, 32.4).put('lamp', -24, 42.6).light(-24, 1.9, 42.6);
  b.pylon(0, 60.5, { gate: { id: 'gate_h6', flag: 'moulds_1', closed: 'moulds' } }).floor(-8, 8, 59.8, 71).wall(-9, -8, 61, 71, { h: 7 }).wall(8, 9, 61, 71, { h: 7 });
  /* the overseer's kiln */
  b.pylon(0, 71.5, { gate: { id: 'gate_h6_in', arena: true } }).wall(-21, -6.6, 71, 72, { h: 8 }).wall(6.6, 21, 71, 72, { h: 8 });
  b.floor(-20, 20, 70.8, 108).wall(-21, -20, 72, 108, { h: 8 }).wall(20, 21, 72, 108, { h: 8 });
  b.mech('moulds', { id: 'm2', sleep: true, bossOff: 'overseer', every: 10, max: 2, range: 60, spots: [{ x: -17, z: 90, yaw: E }, { x: 17, z: 90, yaw: O }] });
  b.put('furnace', -17.6, 80, { rot: E }).put('furnace', 17.6, 80, { rot: O }).light(-14, 1.6, 80, { c: 0xff7030, i: 20 }).light(14, 1.6, 80, { c: 0xff7030, i: 20 }).put('colossus', -14, 105, { rot: S }).put('colossus', 14, 105, { rot: S }).row('column_lotus', [-9, 9], [84, 98], { s: 1.25 });
  b.boss('overseer', 0, 95, { trigger: { minZ: 75 }, arena: { minX: -19, maxX: 19, minZ: 73, maxZ: 107 }, onPhase: [{ phase: 2, mech: 'm2', msg: 'wake' }] });
  b.pylon(0, 108.5, { gate: { id: 'gate_h6_out', boss: 'overseer' } }).wall(-21, -6.6, 108, 109, { h: 8 }).wall(6.6, 21, 108, 109, { h: 8 });
  b.floor(-4, 4, 107.8, 120, 0, { mat: 'stone' }).wall(-5, -4, 109, 120, { h: 6 }).wall(4, 5, 109, 120, { h: 6 }).exit('pyramid', -4, 4, 116, 120);
  b.ng('ushabti_warden', 0, 45).ng('clay_servant', 0, 24);
  b.ray(0, 40, 1).ray(0, 90, 1.2).tip('moulds', -20, 20, 19, 32);
  return b.done();
}

/* Mirror angles that solve each room are kept beside them, so the tests can prove there is a way. */
export const PYRAMID_SOLUTION = { py1: { m0: 6 }, py2: { m1: 6 }, py4: { m0: 6 } };
export function pyramid() {
  const q = PI / 8;
  const b = zone('pyramid', { hour: 7, region: 3, look: 'pyramid', mat: 'granite', wall: 'granite', spawn: { x: 0, z: 2, yaw: N }, below: { kind: 'sand', y: -2 } });
  const C = 7, F = (x0, x1, z0, z1) => b.floor(x0, x1, z0, z1, 0, { ceil: C, ceilMat: 'granite' });
  const door = (z, id, flag, X) => b.wall(-X, -2.2, z, z + 1, { h: C, trim: false }).wall(2.2, X, z, z + 1, { h: C, trim: false }).gate(id, 0, z + 0.5, { flag, closed: 'light' });
  F(-10, 10, 0, 12); b.room(-10, 10, 0, 12, { h: C, doors: [['n', 0, 6], ['s', 0, 6]] });
  b.brazier('h7', 5, 5.5).npc('behemoth', 7.4, 7, { at: 'h7', yaw: -2.3, r: 0 }).read('builders', -5, 9.4).put('sledge', -7, 4, { rot: 0.2 });
  /* first room: one ray, one mirror */
  F(-13, 13, 12, 35); b.wall(-14, -10, 11.99, 13, { h: C }).wall(10, 14, 11.99, 13, { h: C }).wall(-14, -13, 12, 36, { h: C }).wall(13, 14, 12, 36, { h: C });
  b.mech('light', { id: 'py1', flag: 'py_light1', source: { x: 0, z: 14, dir: 0 }, mirrors: [{ x: 0, z: 26, a: 4 * q }], crystals: [{ x: 9, z: 26 }] });
  b.foe('umbral_mummy', -7, 22, { yaw: E }).foe('umbral_mummy', 6, 31).put('scaffold', -10, 32, { rot: 0 }).put('statue_king', -11.6, 26, { rot: E }).put('rubble', 9, 18);
  door(35, 'gate_py1', 'py_light1', 14);
  /* second room: the mirror rides on a block */
  F(-14, 14, 35, 67); b.wall(-15, -14, 35, 68, { h: C }).wall(14, 15, 35, 68, { h: C });
  b.mech('blocks', { id: 'pb2', blocks: [{ id: 'mblock', x: 0, z: 52, low: true }], reset: { x: 10, z: 40 } });
  b.mech('light', { id: 'py2', flag: 'py_light2', source: { x: -13, z: 46, dir: E }, mirrors: [{ x: 0, z: 52, a: -2 * q, block: 'mblock', fixed: true }, { x: 0, z: 60, a: 0 }], crystals: [{ x: 10, z: 60 }] });
  b.foe('umbral_mummy', -8, 43, { yaw: E }).foe('umbral_mummy', 7, 50).foe('umbral_mummy', -9, 62, { yaw: E }).put('scaffold', -11, 56, { rot: E }).put('obelisk', 11.6, 54).put('jars', -12, 38);
  door(67, 'gate_py2', 'py_light2', 15);
  /* third room: the weights */
  F(-14, 14, 67, 95); b.wall(-15, -14, 67, 96, { h: C }).wall(14, 15, 67, 96, { h: C });
  b.mech('blocks', { id: 'pb3', flag: 'py_blocks', blocks: [{ id: 'w1', x: -6, z: 76 }, { id: 'w2', x: 4, z: 78 }], plates: [{ x: -6, z: 84 }, { x: 8, z: 82 }], reset: { x: 0, z: 71 } });
  b.npc('vizier', -11, 80, { look: 'soul_m', yaw: E }).item('name_7', 12.4, 92.6, { model: 'name' }).item('shard_7', -12.6, 92.6, { model: 'shard' }).foe('mummy', 9, 72).foe('ushabti_warden', 0, 90).put('lamp', -12.6, 70).light(-12.6, 1.8, 70).put('lamp', 12.6, 88).light(12.6, 1.8, 88);
  door(95, 'gate_py3', 'py_blocks', 15);
  /* the king's chamber: fight around the one ray you control */
  F(-15, 15, 95, 124); b.wall(-16, -15, 95, 125, { h: C }).wall(15, 16, 95, 125, { h: C }).wall(-16, -2.2, 124, 125, { h: C }).wall(2.2, 16, 124, 125, { h: C });
  b.mech('light', { id: 'py4', flag: 'py_king', source: { x: -14, z: 110, dir: E }, mirrors: [{ x: 0, z: 110, a: -5 * q }], crystals: [{ x: 0, z: 101, through: true }] });
  b.foe('umbral_mummy', -8, 116, { group: 'king', once: true }).foe('umbral_mummy', 8, 116, { group: 'king', once: true }).foe('umbral_mummy', 0, 119, { group: 'king', once: true }).foe('anubis_guardian', 9, 106, { group: 'king', once: true });
  b.put('sarcophagus_open', -9, 101).put('colossus', -12.6, 121, { rot: S }).put('colossus', 12.6, 121, { rot: S });
  b.gate('gate_py4', 0, 124.5, { group: 'king', closed: 'clear' });
  b.floor(-3, 3, 124, 136, 0, { ceil: 5, ceilMat: 'granite' }).wall(-4, -3, 125, 136, { h: 5 }).wall(3, 4, 125, 136, { h: 5 }).exit('thoth', -3, 3, 132, 136);
  b.ng('umbral_mummy', 0, 88).ng('umbral_mummy', -6, 58);
  b.tip('mirror', -13, 13, 13, 30).tip('umbral', -13, 13, 18, 34).tip('blocks', -14, 14, 38, 56);
  return b.done();
}
void S; void O;
