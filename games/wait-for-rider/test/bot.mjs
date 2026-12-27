// Plays with legal inputs only: looks somewhere, touches what is there, answers what is asked.
import { createNight, SPOTS } from '../js/sim/night.js';
import { rng } from '../js/sim/rng.js';
export function play(plan = {}, o = {}) {
  const n = createNight(o), r = rng((o.seed ?? 1) + 999), log = []; let gap = 0, lastBeat = 0, cool = 0, look = 'window', turn = 0;
  const beat = () => { gap = Math.max(gap, n.t - lastBeat); lastBeat = n.t; };
  for (let i = 0; i < 40000 && !n.over; i++) {
    for (const e of n.drain()) { if (['menu', 'say', 'snd', 'cue', 'light', 'drift', 'pot', 'clue'].includes(e.type)) beat(); if (e.type !== 'snd') log.push(e.type + ':' + (e.id ?? n.menu?.id ?? '')); }
    if (n.menu) { const c = n.menu.c, k = plan.choose?.(n, c); n.choose(k >= 0 && k < c.length ? k : r() * c.length | 0); continue; }
    if (n.peep) { n.closePeep(); continue; } if (n.keypad) { n.code(plan.code ?? null); continue; }
    if ((turn -= .25) <= 0) { turn = 3; look = r.pick(SPOTS[n.loc]); }
    if ((cool -= .25) <= 0) { cool = .75; const a = plan.act?.(n, r); if (a === 'phone') n.togglePhone(true); else if (a) { look = a; n.touch(a); cool = 1.5; } }
    n.step(.25, new Set([look]));
  }
  for (const e of n.drain()) log.push(e.type + ':' + (e.id ?? '')); beat();
  return { n, log, gap };
}
/** index of the choice whose Italian label contains the text */
export const by = (...w) => (n, c) => { for (const t of w) { const i = c.findIndex(x => x.l[0].includes(t)); if (i >= 0) return i; } return -1; };
export const answer = n => n.cue && n.loc === 'home' ? (n.cue.spot === 'phone' ? 'phone' : n.cue.spot) : null;
export const PLANS = {
  finally: { act: n => n.power ? answer(n) : 'breaker', choose: by('Apri la porta', 'Continua', 'Resta', 'Un attimo', 'Faccio', 'Metti via') },
  cold: { act: n => !n.power ? 'breaker' : n.hunger > 60 ? (n.cheese < 3 ? 'fridge' : 'stove') : n.battery < 25 && !n.plugged ? 'plug' : n.fear > 45 ? (n.plugged ? 'basil' : 'basil') : n.t < 790 && n.battery > 25 ? (n.plugged && n.battery > 60 ? 'plug' : 'phone') : null, choose: by('Apri la porta', 'Continua', 'Resta immobile', 'Resta', 'Un attimo') },
  basil: { act: n => n.battery < 25 && !n.plugged ? 'plug' : n.fear > 40 ? (n.power ? 'basil' : 'breaker') : n.plugged && n.battery > 60 ? 'plug' : 'phone', choose: by('Continua', 'Esaminalo', 'Resta', 'Un attimo') },
  locked_out: { act: n => n.loc === 'street' ? 'step' : n.loc === 'home' ? 'door' : 'down', choose: by('Siediti', 'Esci', 'Togli') },
  you_are_the_rider: { act: n => n.loc === 'home' ? (n.flags.has('keys') ? (n.eta > .56 ? 'door' : null) : 'table') : n.loc !== 'street' ? 'down' : null, choose: by('Prendilo', 'Esci', 'Togli', 'Lascia', 'Continua') },
  i_see_you: { act: n => n.power ? 'phone' : null, choose: (n, c) => c.reduce((b, x, i) => ((x.fx?.fear || 0) > (c[b].fx?.fear || 0) ? i : b), 0) },
  zero_dignity: { act: n => !n.power ? 'breaker' : n.fear > 60 ? 'basil' : n.cue ? answer(n) : n.eta > .2 && n.t - (n.hid ?? -99) > 50 ? 'wardrobe' : n.cheese < 9 && n.t % 9 < 1 ? 'fridge' : null, choose: (n, c) => { const i = by('Entra')(n, c); return i >= 0 ? i : c.reduce((b, x, i) => ((x.fx?.dignity || 0) < (c[b].fx?.dignity || 0) ? i : b), 0); } },
  cancel_order: { act: n => n.t > 60 ? (n.phone ? (n.cancel(), null) : 'phone') : null },
  plain_pasta: { act: n => !n.power ? 'breaker' : n.pot === 'off' || n.proc.pot >= 1 && n.pot !== 'eaten' ? 'stove' : answer(n), choose: by('Apri la porta', 'Continua', 'Resta', 'Un attimo') },
  no_signal: { act: n => n.dead ? (n.power ? null : 'breaker') : n.phone ? null : n.fear < 60 ? 'phone' : 'basil', choose: by('Apri la porta', 'Continua', 'Resta', 'Un attimo', 'Metti via') },
  // the mystery, in one careful night
  neighbor_secret: { act: n => detective(n), choose: truth, code: null },
  closed: { act: n => detective(n), choose: truth, code: '2347' },
};
function truth(n, c) { const i = by('Gennaro?', 'Quella sera', 'Che cosa vendete', 'Guarda il suo profilo', 'Appoggia', 'Entra', 'Da quanto', 'Lei lo conosce', 'In che senso', 'Continua', 'Esci', 'Togli il', 'Lascia stare', 'Guarda su', 'Apri la porta')(n, c); return i; }
function detective(n) {
  const k = n.known, L = n.loc, enough = k.size >= 6;
  if (L === 'home') { if (!n.power) return 'breaker'; if (!k.has('clock')) return 'micro'; if (!k.has('receipt')) return 'fridge'; if (!n.flags.has('keys')) return 'table'; if (!k.has('wall') && n.eta > .2) return 'wardrobe'; if (n.fear > 50) return 'basil'; return n.act >= 2 && (!enough || n.act >= 3) ? 'door' : n.cue ? n.cue.spot : null; }
  if (L === 'street') return !k.has('plates') ? 'plates' : !k.has('windows') && !k.has('window') ? 'windows' : !k.has('moped') ? 'moped' : 'entrance';
  if (n.stair <= 0) return 'light';
  if (L === 'landing') return enough ? (n.act >= 3 ? 'door3b' : 'home3a') : 'down';
  if (L === 'floor2') return !k.has('ines') ? 'door2a' : enough ? 'up' : 'down';
  return 'down';
}
