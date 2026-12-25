import type { Night } from './kinds';
import { home, only } from './house';
import type { World } from '../sim/world';

const SH = ['sh0', 'sh1', 'sh2'];
const wood = (w: World) => {
  for (const l of w.place.lamps.values()) { l.on = false; l.level = 0; } for (let i = 0; i < 5; i++) { const s = w.spot(`mark${i}`); w.put(`mark${i}`, 'reflector', s[0], 0, s[2], [70, 60, 0, -60, 0][i]); }
  for (const k of SH) { if (w.flags.has(`lit_${k}`)) { w.place.lamp(k).on = true; continue; } w.offer(k, ['Accendi il lume', 'Light the candle'], (q) => { q.flags.add(`lit_${k}`); q.sound('match', k); q.lampOn(k); q.drop(k); q.emma.panic -= 8; }, { hold: 1.6, keep: true }); }
  if (!w.flags.has('bank')) { const s = w.spot('shed'); w.put('bank', 'powerbank', s[0], .02, s[2] - .1, 30); w.offer('shed', ['Prendi la batteria', 'Take the power bank'], (q) => { q.flags.add('bank'); q.things.delete('bank'); q.drop('shed'); q.phone.battery = Math.min(100, q.phone.battery + 40); q.note(['Batteria +40%', 'Battery +40%']); }, { keep: true }); }
};
export const night3: Night = {
  n: 3, title: ['L’interruttore', 'The breaker'], zone: 'house', spawn: 'hall', rain: .9, tags: { woods: { t6: 'log', t7: 'rock1', t8: 'log2' } },
  after: ['I lampioni sono rimasti accesi fino all’alba. Daniel ha scritto: “Come hai fatto? Quel quadro è scollegato dal 1998.”', 'The street lamps stayed on until dawn. Daniel texted: “How did you do that? That panel’s been disconnected since 1998.”'],
  furnish: { house: (w) => home(w, { coat: [.70, 5.0, 90] }), street: (w) => { w.offer('home', ['Entra', 'Go in'], (q) => q.travel('house', 'door')); w.offer('woods', ['Entra nel bosco', 'Go into the woods'], (q) => q.travel('woods', 'street')); }, woods: wood },
  dial: (w, who) => (who === 'sophie' ? 'sophie_n3' : who === 'mum' ? 'mum_n3' : who === 'daniel' ? (w.flags.has('breaker') ? 'daniel_n3b' : 'daniel_n3') : null),
  beats: [
    { id: 'n3_dark', at: 21.0, place: ['house', 'hall'], goal: ['È saltata la corrente in tutta la via', 'The whole street has lost power'],
      enter: (w) => { only(w, []); w.power(false, ['hall', 'living', 'kitchen', 'hood', 'bedroom', 'bedside', 'bath', 'study', 'desk', 'yardlamp', 'tv']); w.sound('powerdown'); w.after(2, (q) => q.think(['Tutta la via. Tutta.', 'The whole street. All of it.'])); w.after(6, (q) => q.ring('daniel3')); }, missed: (w) => w.after(4, (q) => q.ring('daniel3')) },
    { id: 'n3_stain', at: 21.3, place: ['house', 'hall'], goal: ['Quella macchia prima non c’era. Tienila sotto la torcia', 'That stain wasn’t there before. Keep the torch on it'],
      enter: (w) => { only(w, []); w.power(false, ['hall', 'living', 'kitchen', 'hood', 'bedroom', 'bedside', 'bath', 'study', 'desk']); w.after(.5, (q) => { const s = q.spawn('spill', 0, 1.0); s.life = 999; q.sound('creak', [0, 1]); }); w.after(3, (q) => q.think(['Si muove. Sul pavimento, si muove.', 'It’s moving. On the floor, it’s moving.'])); w.after(9, (q) => q.think(['La luce. Non le piace la luce.', 'The light. It doesn’t like the light.'])); },
      step: (w) => { if (w.beatTime > 1.5 && !w.shades.length) { w.ev({ t: 'release' }); w.next(); } } },
    { id: 'n3_street', at: 21.6, place: ['house', 'hall'], goal: ['L’interruttore è nel bosco, dopo la farmacia', 'The breaker is in the woods, past the pharmacy'],
      enter: (w) => { w.clear(); only(w, []); w.power(false, ['hall', 'living', 'kitchen', 'hood', 'bedroom', 'bedside', 'bath', 'study', 'desk']); w.offer('exit', ['Esci', 'Go out'], (q) => q.travel('street', 'home')); },
      arrive: (w, z) => { if (z === 'woods') { w.next(); return; } if (z === 'street') { w.power(false); w.drop('home'); w.goalAt = [82.6, 5]; w.director.roster = ['waiting', 'spill']; w.director.need = 22; w.after(4, (q) => q.ring('sophie3')); } } },
    { id: 'n3_wood', at: 22.2, place: ['woods', 'street'], goal: ['Segui i catarifrangenti rossi', 'Follow the red reflectors'],
      enter: (w) => { w.goalAt = [24, 5]; w.director.roster = ['spill']; w.director.need = 16; w.after(2, (q) => q.think(['Nel buio si muovono. Nella luce no. I lumi, uno alla volta.', 'They move in the dark. Not in the light. The candles, one at a time.'], 5)); w.offer('breaker', ['Tira su la leva rossa', 'Pull up the red lever'], (q) => { q.flags.add('breaker'); q.next(); }, { hold: 4 }); },
      step: (w) => { if (!w.flags.has('n3f') && w.emma.z < 31 && !w.shades.some((s) => s.near < 6)) { w.flags.add('n3f'); w.ring('false3'); } } },
    { id: 'n3_flood', at: 23.4, place: ['woods', 'breaker'], goal: ['Aspetta nella luce', 'Wait in the light'],
      enter: (w) => { w.flags.add('breaker'); w.clear(); w.sound('lever', 'breaker'); w.after(.7, (q) => { q.sound('powerup'); for (const f of ['flood0', 'flood1', 'flood2', 'streetend']) q.lampOn(f); q.ev({ t: 'release' }); }); w.after(5, (q) => q.ring('daniel3b')); }, missed: (w) => w.next(), hung: (w) => w.next() },
    { id: 'n3_back', at: 0.6, place: ['woods', 'breaker'], goal: ['Torna alla strada, di lume in lume', 'Back to the road, from candle to candle'],
      enter: (w) => { for (const f of ['flood0', 'flood1', 'flood2', 'streetend']) { const l = w.place.lamp(f); l.on = true; } w.goalAt = [3.6, 62]; w.after(3, (q) => q.lampOff('flood1')); w.after(5.5, (q) => q.lampOff('flood2')); w.after(8, (q) => q.lampOff('flood0')); w.director.roster = ['spill']; w.director.max = 2; w.director.need = 10; w.director.pace = 1.25; w.offer('exit', ['Esci dal bosco', 'Leave the woods'], (q) => q.travel('street', 'woods')); },
      arrive: (w, z) => { w.director.max = 1; w.director.pace = 1; if (z === 'house') { w.next(); return; } if (z === 'street') { w.director.roster = []; w.drop('woods'); w.goal = ['Torna a casa', 'Go home']; w.goalAt = [2, -7.6]; w.after(1.5, (q) => q.think(['Accesi. Tutti e sette. Li ho accesi io.', 'On. All seven. I turned them on.'])); } } },
    { id: 'n3_night', at: 3.17, card: ['Più tardi', 'Later'], place: ['house', 'bed'], goal: ['Il telefono dell’ingresso', 'The hall phone'], enter: (w) => { w.clear(); only(w, ['bedside', 'hall']); w.place.door('d_bedroom').open = true; w.place.changed(); w.after(3, (q) => q.ring('operator3', true)); }, missed: (w) => w.after(4, (q) => q.ring('operator3', true)), hung: (w) => w.after(3, (q) => q.ring('operator3', true)) },
    { id: 'n3_six', at: 3.7, place: ['house', 'hall'], goal: ['Torna a letto', 'Go back to bed'], enter: (w) => { only(w, ['bedside', 'hall']); w.offer('bed', ['Aspetta le sei', 'Wait for six'], (q) => q.finish(), { hold: 2 }); w.after(2, (q) => q.think(['Conosco quella voce. La conosco da prima di conoscere le parole.', 'I know that voice. I’ve known it since before I knew words.'])); w.after(9, (q) => q.sound('knock', 'halldoor')); } },
  ],
};
