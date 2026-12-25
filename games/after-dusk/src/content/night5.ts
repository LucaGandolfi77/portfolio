import type { Night } from './kinds';
import { ending } from './endings';
import { home, only } from './house';
import type { World } from '../sim/world';

const ROOMS = ['hall', 'living', 'kitchen', 'bedroom', 'bath'];
/** the child's line: every fright and every wrong word wears it thinner */
export const strain = (w: World, n = 1): void => { w.strain += n; w.ev({ t: 'sfx', id: 'cut' }); if (w.strain >= 5) { w.flags.add('childlost'); w.end('deadline'); } };
const line = (w: World, id: string) => { w.flags.add('cord'); if (!w.call) w.start(id, true); };
const stay = (w: World) => { w.place.door('d_front').locked = true; w.offer('fusebox', ['Stacca tutto', 'Unplug everything'], (q) => { q.flags.add('unplug'); q.end('unplugged'); }, { hold: 5 }); };
const lit = (w: World) => ROOMS.filter((r) => w.place.lamp(r).on).length;

export const night5: Night = {
  n: 5, title: ['La linea', 'The line'], zone: 'house', spawn: 'hall', rain: 1, tags: {},
  furnish: { house: (w) => home(w, { wall: !w.flags.has('open5'), coat: [.7, 4.2, 90] }) },
  dial: () => null,
  beats: [
    { id: 'n5_ring', at: 22.8, place: ['house', 'hall'], goal: ['Il telefono dell’ingresso', 'The hall phone'],
      enter: (w) => { w.flags.delete('cord'); only(w, ['hall', 'living', 'kitchen']); w.after(1.5, (q) => q.think(['Quattordici novembre.', 'The fourteenth of November.'])); w.after(4, (q) => q.ring('child1', true)); }, missed: (w) => w.after(3, (q) => q.ring('child1', true)), hung: (w) => { strain(w); if (!w.over) w.after(3, (q) => q.ring('child1', true)); } },
    { id: 'n5_lamps', at: 23.6, place: ['house', 'hall'], goal: ['Tieni accese almeno tre stanze: la linea si regge sulla luce', 'Keep at least three rooms lit: the line lives on the light'],
      enter: (w) => { only(w, ROOMS); stay(w); w.timer = 0; w.low = 0; w.after(.4, (q) => line(q, 'child2')); w.director.roster = ['spill']; w.director.need = 14; const pop = (q: World) => { const on = ROOMS.filter((r) => q.place.lamp(r).on); if (on.length) q.lampOff(q.rng.pick(on)); q.after(q.rng.range(9, 13) / q.pace, pop); }; w.after(8, pop); },
      step: (w, dt) => { w.timer += dt; w.low = lit(w) < 3 ? w.low + dt : Math.max(0, w.low - dt); if (w.low > 11) { w.low = 0; strain(w); if (w.over) return; w.think(['La sto perdendo. Più luce.', 'I’m losing her. More light.']); } if (w.timer > 75) { w.clear(); w.next(); } } },
    { id: 'n5_quiet', at: 1.2, place: ['house', 'hall'], goal: ['Qualcosa ascolta. Resta ferma, o fai rumore altrove', 'Something is listening. Keep still, or make noise elsewhere'],
      enter: (w) => { w.clear(); stay(w); only(w, ['living']); w.power(false, ['hall', 'kitchen', 'bedroom', 'bath', 'study']); w.timer = 0; w.after(.4, (q) => line(q, 'child3')); w.after(2, (q) => { if (!q.shades.length) q.spawn('receiver', 0, 1.2); }); w.after(3.5, (q) => q.sound('dooropens', [0, 0])); },
      step: (w, dt) => { w.timer += dt; if (w.timer > 48) { w.clear(); w.power(true, ['hall', 'kitchen', 'bedroom', 'bath', 'study']); w.next(); } } },
    { id: 'n5_offer', at: 2.9, place: ['house', 'hall'], goal: ['Il cellulare sta squillando', 'The mobile is ringing'], enter: (w) => { stay(w); only(w, ['hall', 'living']); w.flags.delete('cord'); w.after(3, (q) => q.ring('false5')); }, missed: (w) => w.next(), hung: (w) => w.next() },
    { id: 'n5_walk', at: 3.6, place: ['house', 'hall'], goal: ['Il muro non c’è più. Porta la linea fino in fondo', 'The wall is gone. Carry the line to the end'],
      enter: (w) => { w.flags.add('open5'); w.clear(); stay(w); w.place.blocks.delete('panel'); w.things.delete('panel'); w.place.door('d_beyond').locked = false; w.place.door('d_beyond').open = true; w.place.door('d_far').locked = true; w.place.changed(); only(w, ['hall', 'far']); w.put('cord', 'cord', -.35, .01, 5.5, 0); w.after(.5, (q) => line(q, 'child4')); w.after(3, (q) => { if (!q.shades.length) q.spawn('waiting', 0, -13.4); }); w.after(8, (q) => { q.director.roster = ['spill']; q.director.need = 6; });
        w.offer('beyond_end', ['Tieni aperta la linea', 'Hold the line open'], (q) => q.next(), { hold: 4 }); } },
    { id: 'n5_board', at: 4.8, place: ['house', 'beyond'], goal: ['Quasi le sei. Decidi tu come finisce', 'Almost six. You decide how it ends'],
      enter: (w) => { w.flags.add('open5'); w.clear(); w.safe = true; stay(w); w.place.blocks.delete('panel'); w.things.delete('panel'); w.place.changed(); only(w, ['beyond', 'far', 'hall']); w.flags.add('cord'); Object.assign(w.emma, { x: 0, z: -14.6 }); if (w.tags.size >= 9) w.offer('beyond_mid', ['Leggi i nomi, uno per uno', 'Read out the names, one by one'], (q) => { q.flags.add('named'); q.drop('beyond_mid'); q.sound('ding'); q.start('names5', true); }, { hold: 3 });
        w.offer('beyond_end', ['Resta in linea fino alle sei', 'Stay on the line until six'], (q) => { if (!q.call) q.start('child5', true); }); } },
  ],
};
export const close5 = (w: World): void => w.end(ending(w));
