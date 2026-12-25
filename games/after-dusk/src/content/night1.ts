import type { Night } from './kinds';
import { facing, home, look, only } from './house';
import type { World } from '../sim/world';

const lampX = [6, 18, 30, 42, 54, 66, 78];
export const night1: Night = {
  n: 1, title: ['I lampioni', 'The lamps'], zone: 'house', spawn: 'start', rain: 0, after: ['Il fisso è muto. Emma ha provato tre volte a sentire il segnale di linea. Domani passerà dal signor Orsi a chiedere se lo sente anche lui.', 'The hall phone is dead. Emma has listened for a dial tone three times. Tomorrow she’ll ask Mr Orsi if he hears it too.'], tags: { street: { t1: 'bench1', t2: 'booth' } },
  furnish: { house: (w) => home(w, { lamps: ['living', 'hall', 'kitchen', 'hood'] }), street: () => {} },
  dial: (w, who) => (who === 'sophie' ? (w.place.id === 'street' ? 'sophie1b' : 'sophie_n1') : who === 'mum' ? 'mum_n1' : who === 'daniel' ? 'daniel_n1' : null),
  beats: [
    { id: 'home', at: 19.5, place: ['house', 'start'], goal: ['Rispondi al telefono', 'Answer the phone'],
      enter: (w) => { w.after(3.5, (q) => q.ring('sophie1')); look(w, 'boxes', ['Scatoloni', 'Boxes'], ['Una vita intera in undici scatoloni. Nonna Ada non buttava niente.', 'A whole life in eleven boxes. Grandma Ada never threw anything away.']); look(w, 'landline', ['Il telefono fisso', 'The hall phone'], ['È staccato da settembre. Dovrei metterlo via.', 'It was cut off in September. I should pack it.']); },
      missed: (w) => w.after(5, (q) => q.ring('sophie1')) },
    { id: 'curtains', at: 19.8, goal: ['Chiudi le tende del soggiorno', 'Draw the living-room curtains'],
      enter: (w) => { w.curtains.delete('cur_living_s'); w.curtains.delete('cur_living_w'); w.spawn('waiting', -4.6, 16.2); },
      step: (w) => {
        const s = w.shades[0]; if (s && !w.flags.has('n1seen') && Math.hypot(w.emma.x + 3.7, w.emma.z - 11.7) < 2.6 && facing(w, -4.6, 16.2, .5)) { w.flags.add('n1seen'); w.think(['C’è qualcuno vicino alla siepe.', 'There’s someone by the hedge.']); w.emma.panic += 10; w.ev({ t: 'sting', v: .4 }); }
        if (w.curtains.has('cur_living_s') && w.curtains.has('cur_living_w')) { w.clear(); w.next(); }
      } },
    { id: 'leave', at: 20, goal: ['Esci. Il distributore della farmacia è in fondo alla via', 'Go out. The pharmacy machine is at the end of the street'],
      enter: (w) => { w.after(1.2, (q) => q.think(['Sette lampioni. Li ho contati di giorno.', 'Seven street lamps. I counted them by day.'])); w.offer('exit', ['Esci', 'Go out'], (q) => q.travel('street', 'home')); }, arrive: (w) => w.next() },
    { id: 'lamps', at: 20.2, place: ['street', 'home'], goal: ['Di lampione in lampione, fino al distributore', 'From lamp to lamp, to the machine'],
      enter: (w) => { w.goalAt = [80.2, -4.2]; w.after(2.5, (q) => q.think(['Nella luce. Poi la prossima luce. Tutto qui.', 'Into the light. Then the next light. That’s all.'])); look(w, 'orsi', ['La porta del signor Orsi', 'Mr Orsi’s door'], ['Gli orologi del signor Orsi. Si sentono da qui.', 'Mr Orsi’s clocks. You can hear them from here.']); look(w, 'postbox', ['La cassetta', 'The postbox'], ['Vuota.', 'Empty.']);
        w.offer('kiosk', ['Prendi le gocce', 'Get the drops'], (q) => { q.flags.add('drops'); q.next(); }, { hold: 4.5 }); },
      step: (w) => {
        const x = w.emma.x; for (let i = 0; i < 6; i++) if (x > lampX[i] + 5.2 && w.place.lamp(`lamp${i}`).on) { w.lampOff(`lamp${i}`); if (i === 0) w.after(1, (q) => q.think(['Si è spento quello dietro di me.', 'The one behind me went out.'])); if (i === 2) w.emma.panic += 8; }
        if (x > 19 && !w.flags.has('n1b')) { w.flags.add('n1b'); w.ring('sophie1b'); }
        if (x > 27 && !w.flags.has('n1w')) { w.flags.add('n1w'); w.spawn('waiting', 47, -4.9); }
        const s = w.shades[0]; if (s && x > s.x + 6) w.clear();
        if (s && s.near < 13 && s.seen > 1 && !w.flags.has('n1hint')) { w.flags.add('n1hint'); w.think(['Più lo guardo, più è vicino. Guarda per terra, Emma.', 'The more I look, the nearer it is. Look at the ground, Emma.'], 6); }
      } },
    { id: 'back', at: 21.6, place: ['street', 'kiosk'], goal: ['Torna a casa', 'Go home'],
      enter: (w) => { w.goalAt = [2, -7.6]; w.flags.add('drops'); w.power(false); w.ev({ t: 'sfx', id: 'powerdown' }); w.ev({ t: 'sting', v: .6 }); w.emma.panic += 14; w.after(1.6, (q) => q.think(['No. No, no. La torcia.', 'No. No, no. The torch.'])); w.after(5.5, (q) => { q.lampOn('lamp6'); }); w.director.roster = ['waiting']; w.director.need = 12; w.offer('home', ['Entra', 'Go in'], (q) => q.travel('house', 'door')); },
      step: (w) => { const x = w.emma.x; for (let i = 0; i < 7; i++) { const l = w.place.lamp(`lamp${i}`), d = x - lampX[i]; if (!l.on && d > 0 && d < 10.5 && i < 6) { w.lampOn(`lamp${i}`); if (i < 5) w.place.lamp(`lamp${i + 1}`).flicker = .8; w.after(4, (q) => { if (i < 6) q.lampOff(`lamp${i + 1}`); }); } } if (x < 12 && !w.place.lamp('porch0').on) w.lampOn('porch0'); },
      arrive: (w) => w.next() },
    { id: 'wrong', at: 22.6, place: ['house', 'door'], goal: ['La corrente è saltata: il quadro è in cucina', 'The power is out: the fuse box is in the kitchen'],
      enter: (w) => { only(w, []); w.power(false, ['hall', 'living', 'kitchen', 'hood', 'bedroom', 'bedside', 'bath', 'study', 'desk']); w.place.door('d_front').open = true; w.place.changed(); w.place.lamp('tv').on = true; w.put('chair', 'chair', .1, 0, 5.2, 180); w.after(1.4, (q) => q.think(['L’avevo chiusa. Questa porta l’avevo chiusa.', 'I shut it. I shut this door.'])); w.after(9, (q) => q.sound('steps', [0, 2])); w.spawn('waiting', 0, 1.1);
        w.offer('fusebox', ['Alza l’interruttore generale', 'Throw the main switch'], (q) => { q.things.get('coat')!.z = 1.0;  q.power(true); for (const l of ['hall', 'kitchen', 'living']) q.lampOn(l); q.clear(); q.place.door('d_front').open = false; q.place.changed(); q.sound('powerup'); q.things.delete('chair'); q.next(); }, { hold: 2.5 }); },
      step: (w) => { const s = w.shades[0]; if (s && s.seen > .7 && !w.flags.has('n1hall')) { w.flags.add('n1hall'); w.ev({ t: 'sting', v: .8 }); w.think(['In fondo al corridoio. Dal soggiorno si passa in cucina.', 'End of the hallway. You can reach the kitchen through the living room.'], 6); } } },
    { id: 'line', at: 3.17, card: ['Più tardi', 'Later'], place: ['house', 'bed'], goal: ['Il telefono dell’ingresso sta squillando', 'The hall phone is ringing'],
      enter: (w) => { only(w, ['bedside', 'hall']); w.place.lamp('tv').on = false; w.place.door('d_living').open = true; w.place.door('d_bedroom').open = true; w.place.changed(); for (const c of ['cur_living_s', 'cur_living_w', 'cur_bedroom_s', 'cur_bedroom_e']) w.curtains.add(c); w.safe = false; w.after(3, (q) => q.ring('operator1', true)); w.after(6, (q) => q.think(['È staccato. Non può squillare.', 'It’s disconnected. It can’t ring.'])); },
      missed: (w) => w.after(4, (q) => q.ring('operator1', true)), hung: (w) => w.after(3, (q) => q.ring('operator1', true)) },
    { id: 'light', at: 3.4, goal: ['Accendi la luce dell’ingresso. Non voltarti', 'Turn on the hall light. Don’t look back'],
      enter: (w) => { if (!w.shades.length) w.spawn('waiting', 0, 1.2); }, step: (w) => { if (w.place.lamp('hall').on) { w.clear(); w.ev({ t: 'release' }); w.next(); } } },
    { id: 'six', at: 3.6, goal: ['Torna a letto', 'Go back to bed'], enter: (w) => { w.after(1.5, (q) => q.think(['Il cavo del telefono finisce nel muro. Dall’altra parte non c’è niente.', 'The phone cable goes into the wall. There’s nothing on the other side.'])); w.offer('bed', ['Aspetta le sei', 'Wait for six'], (q) => q.finish(), { hold: 2 }); } },
  ],
};
export const seenAll = (w: World): boolean => w.shades.every((s) => s.seen > 0);
