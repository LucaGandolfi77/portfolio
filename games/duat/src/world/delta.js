/* Region 2, the waters: hour III (the marsh of Wernes) and hour IV (the drowned temple of Sobek). */
import { zone, N, S, E, O, PI } from './kit.js';

export function wernes() {
  const b = zone('wernes', { hour: 3, region: 2, look: 'wernes', mat: 'grass', wall: 'cliff', spawn: { x: 0, z: 2, yaw: N }, waterY: -0.16, below: { kind: 'water', y: -0.3 } });
  /* shallows to wade in, islands of grass, and a channel too deep to cross */
  b.floor(-30, 30, -3, 68, -0.5, { mat: 'sand' }).water(-30, 30, -3, 68);
  b.floor(-8, 8, -3, 14).floor(-26, -11, 20, 37).floor(11, 26, 28, 46).floor(-10, 8, 48, 64).floor(18, 28, 54, 64).floor(-28, -18, 50, 60);
  b.wall(-31, 31, -4, -3, { h: 5 }).wall(-31, -30, -3, 40, { h: 4 }).wall(30, 31, -3, 40, { h: 4 });
  b.brazier('h3', 4.5, 8).npc('behemoth', 6.6, 10.6, { at: 'h3', yaw: -2.4, r: 0 });
  b.mech('reeds', { rects: [[-24, -14, 14, 20], [-9, 1, 20, 27], [4, 11, 30, 42], [-22, -10, 38, 47], [9, 18, 47, 58], [-17, -10, 50, 60]].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ })) });
  for (const [x0, x1, z0, z1] of [[-24, -14, 14, 20], [-9, 1, 20, 27], [4, 11, 30, 42], [-22, -10, 38, 47], [9, 18, 47, 58], [-17, -10, 50, 60]]) for (let x = x0 + 1; x < x1; x += 1.9) for (let z = z0 + 1; z < z1; z += 1.9) b.put('reeds', x + Math.sin(z * 3) * 0.4, z + Math.sin(x * 5) * 0.4, { y: -0.5, rot: x * 2 + z, s: 0.95 + 0.25 * Math.sin(x + z) });
  b.mech('lamps', { id: 'wernes_lamps', flag: 'wernes_lit', keep: true, spots: [{ x: -21, z: 30 }, { x: 20, z: 40 }, { x: -1, z: 57 }] });
  b.put('palm', -6, 1, { rot: 1 }).put('palm', 6.4, 1.4, { rot: 3 }).put('palm', -24, 35, { rot: 2 }).put('palm', 24, 31).put('palm', -8, 62, { rot: 4 }).put('palm', 26, 62, { rot: 5 }).put('column_papyrus', -25, 22).put('column_papyrus', -13, 22).put('column_broken', 13, 44, { rot: 1 }).put('statue_king', -1, 62, { rot: S });
  for (const [x, z] of [[-4, 17], [12, 20], [-27, 44], [15, 24], [3, 45], [-14, 64], [12, 63], [26, 49]]) b.put('lotus_pads', x, z, { y: -0.17, rot: x });
  b.put('skiff', 14, 14, { y: -0.35, rot: 0.8 }).put('jars', 22.6, 30).put('barley', 15, 32).put('barley', 16.6, 33).put('barley', 15.4, 34.4);
  b.npc('gleaner', 18, 33.4, { look: 'soul_f', yaw: S });
  b.read('serpent_tchetbi', -15.6, 34, { yaw: E }).read('marsh', -3.4, 11, { yaw: S });
  b.item('name_3', 24.6, 57, { model: 'name' }).item('shard_3', -25, 53.4, { model: 'shard' }).put('bones', -21, 57);
  b.foe('croc', -6, 32, {}).foe('croc', 6, 24, {}).foe('croc', -14, 42).foe('croc', 15, 60).foe('croc', -20, 47).foe('mummy', -18, 26, { yaw: E }).foe('jackal_archer', 22, 42).foe('jackal_sentinel', 14, 38).foe('mummy', 2, 53).foe('mummy', -6, 58).foe('wandering_shade', -3, 4).foe('wandering_shade', 14, 30);
  b.floor(-2.2, 2.2, 63.5, 81, 0, { id: 'moonpath', when: { flag: 'wernes_lit' }, mat: 'stars' });
  /* the far island and its serpent */
  b.floor(-18, 18, 80, 104);
  b.wall(-19, -18, 80, 105, { h: 5 }).wall(18, 19, 80, 105, { h: 5 }).wall(-19, -6.6, 104, 105, { h: 5 }).wall(6.6, 19, 104, 105, { h: 5 });
  b.pylon(0, 104.5, { gate: { id: 'gate_h3', flag: 'named_tchetbi', closed: 'serpent' } }).npc('gate_tchetbi', 3.6, 101.4, { look: 'gate', range: 3.8, if: { notFlag: 'named_tchetbi' } });
  b.foe('croc', -10, 88, {}).foe('jackal_archer', 8, 98).foe('jackal_sentinel', -4, 96).foe('mummy', 10, 90).put('palm', -14, 99, { rot: 1 }).put('palm', 15, 86, { rot: 3 }).row('column_papyrus', [-10, 10], [94, 101], {});
  b.floor(-4, 4, 103.8, 114, 0, { mat: 'stone' }).wall(-5, -4, 105, 114, { h: 5, mat: 'stone' }).wall(4, 5, 105, 114, { h: 5, mat: 'stone' });
  b.exit('sobek', -4, 4, 110, 114).ng('croc', 2, 40).ng('jackal_sentinel', -20, 24);
  b.light(-21, 1.8, 30, { c: 0x90c8ff }).light(20, 1.8, 40, { c: 0x90c8ff }).light(-1, 1.8, 57, { c: 0x90c8ff }).ray(0, 90, 1.2);
  b.tip('reeds', -10, 10, 12, 30).tip('lamps', -26, 26, 20, 46).tip('serpent', -10, 10, 90, 104);
  return b.done();
}

export function sobek() {
  const b = zone('sobek', { hour: 4, region: 2, look: 'sobek', mat: 'stone', wall: 'painted', spawn: { x: 0, z: 2, yaw: N }, waterY: -2.4, below: { kind: 'water', y: -3.4 } });
  b.floor(-12, 12, 0, 16).room(-12, 12, 0, 16, { skip: 'n', doors: [['s', 0, 8]], h: 7 });
  b.wall(-17, -12, 15, 16, { h: 7 }).wall(12, 17, 15, 16, { h: 7 });
  b.brazier('h4', 7, 7).npc('behemoth', 9.4, 9, { at: 'h4', yaw: -2.2, r: 0 }).row('column_papyrus', [-9], [4, 12]).put('lamp', 10.6, 2).light(10.6, 2, 2).read('basin', -4.6, 12.6);
  /* the great basin: dry, you walk its floor; full, the reed raft floats */
  b.floor(-16, 16, 16, 50, -2, { mat: 'tiles' }).ramp(-4, 4, 16, 22, 0, -2).water(-16, 16, 16, 50).wall(-4.6, -4, 16, 21.6, { h: 2.9, y: -2 }).wall(4, 4.6, 16, 21.6, { h: 2.9, y: -2 });
  b.wall(-17, -16, 16, 33, { h: 9, y: -2 }).wall(-17, -16, 39, 60, { h: 9, y: -2 }).wall(16, 17, 16, 60, { h: 9, y: -2 });
  b.floor(5, 8.5, 16, 50, -2, { id: 'raft', mat: 'wood' }).floor(8.5, 12, 31, 34, -2, { id: 'raft', mat: 'wood' }).floor(12, 16, 29, 36, 0);
  b.floor(-16, 16, 50, 62).item('shard_4', 14.4, 32.5, { model: 'shard' });
  b.mech('sluice', { levels: [-2.4, -0.18, 0.32], start: 0, boss: true, calm: 1, wheels: [{ x: -6, z: 13.4, to: 1, back: 0 }, { x: -6, z: 53, to: 1, back: 0 }], rafts: [{ id: 'raft', lo: -2, hi: 0 }] });
  b.row('column_papyrus', [-10, -1, 13], [26, 42], { y: -2, s: 1.3 });
  /* the crypt under the water line */
  b.floor(-30, -16, 30, 42, -2).room(-30, -17, 30, 42, { doors: [['e', 36, 6]], h: 4.6, y: -2, mat: 'relief' });
  b.read('serpent_tekahra', -28.4, 36, { y: -2, yaw: E }).item('name_4', -27, 31.6, { y: -2, model: 'name' }).put('sarcophagus', -24, 39.6, { y: -2, rot: E }).put('jars', -19, 31.4, { y: -2 }).put('lamp', -20, 40.8, { y: -2 }).light(-20, 0, 40.8);
  b.foe('croc', -8, 32, { y: -2 }).foe('croc', 4, 38, { y: -2 }).foe('croc', -4, 46, { y: -2 }).foe('mummy', -24, 34, { y: -2, yaw: E }).foe('mummy', -22, 38, { y: -2, yaw: E });
  b.npc('singer', 11, 55, { look: 'musician', yaw: O, range: 3.4 }).put('colossus', -13, 58, { rot: S }).foe('jackal_sentinel', -2, 58).foe('jackal_archer', -11, 52);
  /* the serpent door, then the court of Sobek */
  b.pylon(0, 62.5, { gate: { id: 'gate_h4', flag: 'named_tekahra', closed: 'serpent' } }).wall(-17, -6.6, 62, 63, { h: 7 }).wall(6.6, 17, 62, 63, { h: 7 }).npc('gate_tekahra', 3.6, 59.4, { look: 'gate', range: 3.8, if: { notFlag: 'named_tekahra' } });
  b.floor(-8, 8, 61.8, 73).wall(-9, -8, 63, 73, { h: 7 }).wall(8, 9, 63, 73, { h: 7 });
  b.pylon(0, 73.5, { gate: { id: 'gate_h4_in', arena: true } }).wall(-22, -6.6, 73, 74, { h: 8 }).wall(6.6, 22, 73, 74, { h: 8 });
  b.floor(-21, 21, 72.8, 112, 0, { mat: 'tiles' }).water(-21, 21, 74, 111).wall(-22, -21, 74, 112, { h: 8 }).wall(21, 22, 74, 112, { h: 8 });
  for (const x of [-10, 10]) for (const z of [84, 101]) b.floor(x - 3.2, x + 3.2, z - 3.2, z + 3.2, 0.5);
  b.row('column_papyrus', [-17, 17], [79, 92, 106], { s: 1.35 });
  b.boss('maga', 0, 99, { trigger: { minZ: 77 }, arena: { minX: -20, maxX: 20, minZ: 75, maxZ: 111 }, onPhase: [{ phase: 2, mech: 'sluice', msg: 'water', v: 2 }] });
  b.pylon(0, 112.5, { gate: { id: 'gate_h4_out', boss: 'maga' } }).wall(-22, -6.6, 112, 113, { h: 8 }).wall(6.6, 22, 112, 113, { h: 8 });
  b.floor(-4, 4, 111.8, 124).wall(-5, -4, 113, 124, { h: 6 }).wall(4, 5, 113, 124, { h: 6 }).exit('rosetau', -4, 4, 120, 124);
  b.ng('croc', 0, 30, { y: -2 }).ng('jackal_sentinel', 2, 54);
  b.ray(0, 34, 1.3).ray(-8, 90, 1.4).ray(9, 100, 1.2).tip('sluice', -12, 12, 9, 16).tip('serpent', -10, 10, 54, 62);
  return b.done();
}
void PI;
