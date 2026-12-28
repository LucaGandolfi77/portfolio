// One night of waiting. Pure rules: no DOM, no three.js, no wall clock.
// The rule of the game: nothing happens while you look at it.
import { EVENTS, ENDINGS, PEEPS, SPOTTEXT, AMBIENT, NEED } from '../data/story.js';
import { rng } from './rng.js';

export const CODE = '2347';
export const WAIT = 400;            // seconds of not looking that the rider needs
const LATE = 690, clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const BY = Object.fromEntries(EVENTS.map(e => [e.id, e])), END = Object.fromEntries(ENDINGS.map(e => [e.id, e]));

/** What can be touched, place by place. */
export const SPOTS = {
  home: ['door', 'intercom', 'switch', 'breaker', 'wardrobe', 'chair', 'table', 'window', 'basil', 'fridge', 'stove', 'plug', 'micro', 'drift'],
  landing: ['home3a', 'door3b', 'light', 'lift', 'up', 'down'],
  floor4: ['door4a', 'light', 'notice4', 'down'],
  floor2: ['door2a', 'light', 'notice2', 'up', 'down'],
  street: ['entrance', 'plates', 'windows', 'bins', 'moped', 'lamp', 'road', 'step'],
};
export const DRIFTS = ['picture', 'coat', 'rug', 'lampshade', 'book', 'mug'];

/** @param o { seed, clues: known clue ids, runs, slow: 1|2|4, soft: fewer scares } */
export function createNight(o = {}) {
  const r = rng(o.seed ?? 1), slow = o.slow || 1, known = new Set(o.clues || []);
  const n = {
    seed: o.seed ?? 1, t: 0, played: 0, loc: 'home', hunger: 10, fear: 6, dignity: 100, battery: 62 + (r() * 16 | 0), peak: 6,
    eta: 0, act: 1, lamp: true, power: true, stair: 0, phone: false, plugged: false, dead: 0, map: 'approach',
    flags: new Set(), known, found: [], tally: {}, seen: new Set(), chat: [], out: [], menu: null, cue: null, ringing: false, over: null, peep: null, keypad: null,
    proc: { chair: 0, ward: 0, fog: .35, drift: 0, ajar: 0, pot: 0 }, pot: 'off', cheese: 0, doorOpen: 0, drift: null, rot: {}, npc: null, reason: null,
  };
  const deck = shuffle(EVENTS.filter(e => e.act[0] < 9));
  const durs = { chair: r.range(42, 60), ward: r.range(80, 110), drift: r.range(34, 52) };
  let next = r.range(9, 13), amb = 20, last = 0, streetBeat = 0, appSec = 0;
  function shuffle(l) { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }

  const emit = (type, d = {}) => n.out.push({ type, ...d });
  const snd = (id, from) => emit('snd', { id, from });
  const say = (x, k) => { emit('say', { x, k }); last = n.t; };
  const count = (k, v = 1) => { n.tally[k] = (n.tally[k] || 0) + v; };
  const rot = (k, l) => { const i = n.rot[k] = (n.rot[k] ?? -1) + 1; return l[i % l.length]; };
  const clue = id => { if (!known.has(id)) { known.add(id); n.found.push(id); emit('clue', { id }); } };
  const fx = (f = {}) => { for (const k of ['hunger', 'fear', 'dignity', 'battery']) if (f[k]) n[k] = clamp(n[k] + f[k] * (k === 'fear' && f[k] > 0 ? (o.soft ? .5 : .8) : 1)); n.peak = Math.max(n.peak, n.fear); if (f.battery && n.battery <= 0) die(); };
  const chat = (x, who = 'Gennaro') => { n.chat.push({ who, x }); if (n.chat.length > 20) n.chat.shift(); emit('chat'); };
  const die = () => { if (n.dead) return; n.dead = .01; n.phone = false; n.plugged = false; emit('phone'); say(SPOTTEXT.dead); };
  const finish = id => { if (n.over) return; n.over = id; n.menu = n.cue = n.keypad = null; n.phone = false; emit('end', { id }); };

  const allowed = c => (!c.iff || n.flags.has(c.iff) || (c.iff === 'ajar' && n.proc.ajar >= 1) || (c.iff === 'nokeys' && lockedOut())) && (!c.not || !n.flags.has(c.not)) && (!c.know || known.size >= NEED && n.act >= 3) && (!c.lack || known.size < NEED);
  const lockedOut = () => n.flags.has('nokeys') && !n.flags.has('keys');
  function open(id) {
    const e = BY[id]; n.seen.add(id); n.cue = null; n.phone = false; last = n.t;
    if (e.snd) snd(e.snd); if (e.black) { n.power = false; n.plugged = false; emit('light'); }
    if (e.map) n.map = e.map; if (e.npc) { n.npc = e.npc; emit('npc', { id: e.npc }); }
    n.menu = { id, who: e.who, x: e.x, c: e.c.filter(allowed) }; emit('menu');
  }
  const result = (x, then) => { n.menu = { id: n.menu?.id, x, who: null, result: true, c: [{ l: ['Continua', 'Continue'], then }] }; emit('menu'); };

  n.choose = i => {
    const m = n.menu, c = m?.c[i]; if (!c || n.over) return false;
    if (c.then) { n.menu = null; emit('menu'); c.then(); return true; }
    if (c.run) { n.menu = null; emit('menu'); c.run(); return true; }
    fx(c.fx); (c.set || []).forEach(f => n.flags.add(f)); (c.unset || []).forEach(f => n.flags.delete(f));
    if (c.set?.includes('one_star')) n.map = 'red';
    if (c.clue) clue(c.clue); if (c.tally) count(c.tally); if (c.chat) chat(c.chat); if (c.eta) n.eta += c.eta;
    const id = m.id, then = () => {
      if (n.npc && c.next !== 'gennaro' && c.next !== 'code') { n.npc = null; emit('npc', { id: null }); }
      if (c.end) return finish(c.end === '*' ? delivered() : c.end);
      if (c.peep) return look(c.peep, c.next);
      if (c.next === 'code') { n.keypad = { tries: 3 }; return emit('keypad'); }
      if (c.go) return leave(c.go);
      if (c.next) return open(c.next);
    };
    n.menu = null; emit('menu'); if (c.r) result(c.r, then); else then();
    if (id === 'cat' && n.flags.has('cat_in')) emit('cat');
    return true;
  };
  function look(kind, nextId) { count('peep'); n.peep = { kind, x: PEEPS[kind], next: nextId }; emit('peep'); }
  n.closePeep = () => { const p = n.peep; n.peep = null; emit('peep'); if (p?.next) open(p.next); };
  n.code = v => {                                  // the customer's four digits, at last; null means "not tonight"
    if (!n.keypad) return false;
    if (v === CODE) { finish('closed'); return true; }
    if (v === null || --n.keypad.tries <= 0) finish('neighbor_secret'); else emit('keypad', { wrong: true });
    return false;
  };

  /** How the wait ends when the door finally opens. */
  function delivered() {
    if (n.dignity <= 25) return 'zero_dignity'; if (n.dead > 45) return 'no_signal'; if (n.pot === 'eaten') return 'plain_pasta';
    return n.t > LATE ? 'cold' : 'finally';
  }

  function leave(to) {
    const from = n.loc; n.loc = to; n.cue = null; n.plugged = false; n.phone = false; n.proc.ajar = 0; emit('go', { from, to });
    if (from === 'home') { n.doorOpen = 7; n.stair = 20; }
    if (to === 'street') { streetBeat = 5; if (!n.seen.has('empty')) open('empty'); }
    if (to === 'home') { n.flags.delete('locked'); }
    if (n.ringing && to === 'landing') open('delivery');
  }

  const menu = (id, x, c) => { n.menu = { id, x, c }; emit('menu'); };
  /** Touch something. Returns false when it is not possible now. */
  n.touch = id => {
    if (n.menu || n.peep || n.keypad || n.over || !SPOTS[n.loc].includes(id)) return false;
    n.phone = false; const S = SPOTTEXT, p = n.proc, home = n.loc === 'home'; last = n.t;
    if (n.cue && home && n.cue.spot === id) { const c = n.cue; open(c.id); return true; }
    switch (id) {
      case 'door': if (n.ringing) { open('delivery'); break; }
        menu('door', ['La porta. Di là c\'è il pianerottolo, e tutto il resto.', 'The door. Beyond it: the landing, and everything else.'], [
          { l: ['Spioncino', 'Peephole'], run: () => { const k = n.stair <= 0 && r() < .5 ? 'dark' : n.fear > 45 && !n.seen.has('eye') ? 'eye' : p.ajar >= 1 ? 'ajar' : 'empty'; n.seen.add(k); if (k === 'eye') { fx({ fear: 9 }); snd('sting'); } if (k === 'ajar') clue('door'); look(k); p.ajar = 0; } },
          { l: n.flags.has('locked') ? ['Togli il catenaccio', 'Undo the deadbolt'] : ['Metti il catenaccio', 'Throw the deadbolt'], run: () => { snd('bolt'); if (n.flags.has('locked')) { n.flags.delete('locked'); fx({ fear: 2 }); } else { n.flags.add('locked'); fx({ fear: -5, dignity: -1 }); } } },
          ...(n.flags.has('locked') ? [] : [{ l: ['Esci', 'Go out'], run: () => { count('out'); leave('landing'); } }]), { l: ['Resta', 'Stay'], run() { } }]); break;
      case 'intercom': snd('static'); fx({ fear: 2 }); say(rot('intercom', S.intercom)); break;
      case 'switch': if (!n.power) say(S.nopower); else { n.lamp = !n.lamp; emit('light'); if (!n.lamp) fx({ fear: -3 }); say(n.lamp ? S.switch_on : S.switch_off); } break;
      case 'breaker': if (!n.power) { n.power = true; n.lamp = true; emit('light'); snd('breaker'); fx({ fear: -10 }); say(S.breaker); } else say(S.breaker_ok); break;
      case 'wardrobe': if (n.eta < .2 && p.ward < 1) { say(['Un armadio. Cappotti. Non hai ancora motivo di nasconderti.', 'A wardrobe. Coats. You have no reason to hide yet.']); break; }
        menu('wardrobe', p.ward >= 1 ? ['L\'anta è aperta. Tu non l\'hai aperta.', 'The wardrobe door is open. You did not open it.'] : ['L\'armadio di famiglia. Più profondo di quanto ricordi.', 'The family wardrobe. Deeper than you remember.'], [
          { l: ['Entra', 'Get in'], run: () => { if (n.t - (n.hid ?? -99) < 50) return say(S.again); n.hid = n.t; fx({ dignity: -6, fear: -4 }); count('hide'); p.ward = 0; open('inside'); } }, { l: ['Chiudi l\'anta', 'Close it'], run: () => { p.ward = 0; fx({ fear: -3 }); snd('creak'); say(S.ward_shut); } }]); break;
      case 'chair': if (n.flags.has('cat_in')) { fx({ fear: -2 }); snd('purr'); say(S.chair_cat); } else if (p.chair > .3) { p.chair = 0; fx({ fear: -6 }); count('chair'); snd('scrape'); say(S.chair); } else say(S.chair_ok); break;
      case 'table': if (n.flags.has('keys')) say(S.keys_have); else { n.flags.add('keys'); n.flags.delete('nokeys'); snd('keys'); emit('keys'); say(S.keys); } break;
      case 'window': if (p.fog > .3) { p.fog = 0; snd('wipe'); say(S.wipe); } else say(rot('window', S.window)); break;
      case 'basil': fx({ fear: -3 }); count('basil'); say(rot('basil', S.basil)); break;
      case 'fridge': snd('fridge'); emit('fridge'); if (n.cheese === 2 && !n.seen.has('receipt')) { n.seen.add('receipt'); clue('receipt'); say(S.receipt); break; }
        if (n.cheese < 3) fx({ hunger: [-14, -7, -1][n.cheese], dignity: -2 }); count('fridge'); say(S.fridge[Math.min(2, n.cheese)]); n.cheese = Math.min(3, n.cheese + 1); break;
      case 'stove': pot(); break;
      case 'plug': if (!n.power) say(S.plug_no); else if (n.dead) { n.dead = 0; n.battery = 3; n.plugged = true; emit('plug'); say(S.plug); } else { n.plugged = !n.plugged; emit('plug'); snd('click'); if (n.plugged) say(S.plug); } break;
      case 'micro': say(S.micro); clue('clock'); break;
      case 'drift': if (!n.drift) return false; n.drift = null; p.drift = 0; fx({ fear: -7 }); count('drift'); emit('drift'); say(S.drift); break;
      // the stairs
      case 'home3a': if (lockedOut()) { fx({ dignity: -1 }); say(S.locked); } else leave('home'); break;
      case 'door3b': if (known.size >= NEED && n.act < 3) { fx({ fear: 2 }); say(S.notready); } else open('door3b'); break; case 'door4a': if (n.act < 3) { snd('bell'); say(S.asleep); break; } n.npc = 'palmieri'; emit('npc', { id: 'palmieri' }); snd('bell'); open('palmieri'); break; case 'door2a': if (n.act < 2 && !lockedOut() && !n.flags.has('ines_knows')) { snd('bell'); say(S.tv); break; } n.npc = 'ines'; emit('npc', { id: 'ines' }); snd('bell'); open('ines'); break;
      case 'light': n.stair = 20; snd('timer'); fx({ fear: -3 }); emit('light'); say(S.light); break;
      case 'lift': say(S.lift); break; case 'notice2': say(S.notice2); break; case 'notice4': say(S.notice4); break;
      case 'up': leave({ landing: 'floor4', floor2: 'landing' }[n.loc]); break;
      case 'down': leave({ floor4: 'landing', landing: 'floor2', floor2: 'street' }[n.loc]); break;
      // the street
      case 'entrance': if (n.flags.has('keys') || !lockedOut() && n.doorOpen > 0) leave('floor2'); else say(S.shut); break;
      case 'plates': clue('plates'); menu('plates', S.plates, [
        { l: ['Suona a Ines, 2A', 'Buzz Ines, 2A'], run: () => { snd('buzz'); fx({ dignity: -4 }); say(S.buzz2a); leave('floor2'); } },
        { l: ['Suona a tutti', 'Buzz everyone'], run: () => { snd('buzz'); fx({ dignity: -14, fear: -3 }); count('buzzers'); say(S.buzzall); leave('floor2'); } }, { l: ['Lascia stare', 'Leave it'], run() { } }]); break;
      case 'windows': if (n.t > 60) { clue('window'); fx({ fear: 3 }); say(S.up); } else say(S.up_no); break;
      case 'bins': if (!n.seen.has('bins')) open('bins'); else { snd('meow'); say(['Il bidone è occupato. Riceve su appuntamento.', 'The bin is occupied. By appointment only.']); } break;
      case 'moped': clue('moped'); say(S.moped); break; case 'lamp': say(rot('lamp', S.lamp)); break; case 'road': fx({ fear: 2 }); say(rot('road', S.road)); break;
      case 'step': if (n.act < 2) { say(S.step_early); break; } menu('step', ['Il gradino. Freddo, umido, disponibile.', 'The step. Cold, damp, available.'], [{ l: ['Siediti e aspetta qui', 'Sit and wait right here'], run: () => finish('locked_out') }, { l: ['Resta in piedi', 'Stay on your feet'], run() { } }]); break;
      default: return false;
    }
    return true;
  };
  function pot() {
    const S = SPOTTEXT, p = n.proc;
    if (n.pot === 'off') { if (!n.power) return say(S.nopower); n.pot = 'water'; p.pot = 0; snd('water'); say(S.pot_on); }
    else if (n.pot === 'water') { if (p.pot >= 1) { n.pot = 'pasta'; p.pot = 0; snd('salt'); say(S.pot_salt); } else say(S.pot_wait); }
    else if (n.pot === 'pasta') { if (p.pot >= 1) { n.pot = 'eaten'; fx({ hunger: -58, fear: -6 }); count('pasta'); snd('eat'); say(S.pot_done); } else say(S.pot_cook); }
    else say(S.pot_after); emit('pot');
  }
  n.togglePhone = v => {
    if (n.menu || n.peep || n.keypad || n.over) return false; const want = v ?? !n.phone;
    if (want && n.dead) { say(SPOTTEXT.dead_btn); return false; } if (want && n.plugged) { say(SPOTTEXT.phone_away); return false; }
    if (want && n.cue?.spot === 'phone') { open(n.cue.id); return true; } n.phone = want; emit('phone'); return true;
  };
  n.askZeno = () => { if (!n.phone) return false; n.phone = false; emit('phone'); open('zeno'); return true; };
  n.cancel = () => { if (!n.phone) return false; n.phone = false; emit('phone'); open('cancelled'); return true; };

  function pick() {
    const here = n.loc, fits = e => (e.at === here || e.at === 'any') && n.act >= e.act[0] && n.act <= e.act[1] && !n.seen.has(e.id) && (!e.need || e.need.every(f => n.flags.has(f))) && !(e.phone && (n.dead || n.plugged)) && !(e.black && (!n.power || n.flags.has('blackout_done')));
    return (n.flags.has('gate') && deck.find(e => e.id === 'steps' && fits(e))) || deck.find(e => e.prio && fits(e) && (e.id !== 'outside' || n.eta > .62)) || deck.find(e => !e.prio && fits(e));
  }
  /** Advance time. `gaze` is the set of spots now in view. */
  n.step = (dt, gaze = new Set()) => {
    if (n.over || n.menu || n.peep || n.keypad) return;
    n.t += dt; const p = n.proc, home = n.loc === 'home', off = k => !home || n.phone || !gaze.has(k), dark = home ? !n.power || !n.lamp : n.loc !== 'street' && n.stair <= 0;
    // body
    n.hunger = clamp(n.hunger + dt * .115); n.fear = clamp(n.fear + dt * (home && !n.power ? (n.flags.has('torch') ? .1 : .22) : !home && dark ? .4 : n.fear > 18 ? -.2 : .03)); n.peak = Math.max(n.peak, n.fear);
    if (n.fear >= 100) return finish('i_see_you'); if (n.hunger >= 100) return finish('basil'); if (n.dignity <= 0) return finish('zero_dignity');
    // phone
    if (n.dead) n.dead += dt; else { n.battery = clamp(n.battery + dt * (n.plugged && n.power ? .55 : n.phone ? -.42 : -.055)); if (n.battery <= 0) die(); }
    if (n.phone) { if ((appSec += dt) >= 60) { appSec -= 60; count('app'); } n.fear = clamp(n.fear + dt * .22); }
    // the wait: it only moves when nobody is watching it
    if (!n.phone && !n.ringing) n.eta += dt / WAIT;
    const act = n.eta < .24 ? 1 : n.eta < .56 ? 2 : 3; if (act !== n.act) { n.act = act; emit('act', { act }); }
    // things that move behind your back
    const cat = n.flags.has('cat_in');
    if (off('chair') && !cat && p.chair < 1 && (p.chair += dt / durs.chair) >= 1) { fx({ fear: 5 }); snd('scrape', 'chair'); }
    if (n.eta > .16 && off('wardrobe') && p.ward < 1 && (p.ward += dt / durs.ward) >= 1) { fx({ fear: 6 }); snd('creak', 'wardrobe'); }
    if (off('window')) p.fog = Math.min(1, p.fog + dt / 95);
    if (!n.drift && home) { p.drift += dt / durs.drift; if (p.drift >= 1) { n.drift = r.pick(DRIFTS); emit('drift', { id: n.drift }); } }
    if (n.act >= 2 && (n.loc === 'landing' ? !gaze.has('door3b') : home) && p.ajar < 1) p.ajar += dt / (home ? 60 : 5);
    if ((n.pot === 'water' || n.pot === 'pasta') && off('stove') && n.power) { const was = p.pot; p.pot += dt / (n.pot === 'water' ? 42 : 48); if (was < 1 && p.pot >= 1) { snd('boil', 'stove'); emit('pot'); } if (p.pot > 1.75) { n.pot = 'off'; p.pot = 0; fx({ fear: 3 }); count('over'); snd('hiss', 'stove'); say(SPOTTEXT.over); emit('pot'); } }
    // the landing light is honest: it lasts twenty seconds, watched or not
    if (n.stair > 0 && (n.stair -= dt) <= 0) emit('light');
    if (n.doorOpen > 0 && (n.doorOpen -= dt) <= 0 && !home && !n.flags.has('keys')) { n.flags.add('nokeys'); open('slam'); return; }
    // a sound that waits for you
    if (n.cue) { if ((n.cue.left -= dt) <= 0) { const e = BY[n.cue.id]; n.cue = null; count('missed'); emit('cue'); say(e.miss); next = r.range(9, 14); } return; }
    if (n.ringing) { if ((n.ringing -= dt) <= 0) { n.ringing = 25; snd('ding', 'door'); if (!home) say(SPOTTEXT.hurry); } if (n.loc !== 'street') return; }
    // the bell
    if (n.eta >= 1 && !n.ringing) { n.ringing = 25; if (home || n.loc === 'landing') return open('delivery'); snd('ding'); say(SPOTTEXT.hurry); }
    if ((next -= dt) <= 0) {
      const e = pick(); next = r.range(13, 21) * (home ? 1 : .6);
      if (e) { if (e.cue) { n.seen.add(e.id); n.cue = { id: e.id, spot: e.cue.spot, left: e.cue.win * slow, win: e.cue.win * slow, cap: e.cue.cap }; snd(e.cue.snd, e.cue.spot); emit('cue'); last = n.t; } else open(e.id); return; }
      next = 6;
    }
    if ((amb -= dt) <= 0 && n.t - last > 7) { amb = r.range(18, 30); const l = AMBIENT[home || n.loc === 'street' ? n.loc : 'landing']; say(rot('amb' + n.loc, l), 'amb'); }
  };
  n.drain = () => n.out.splice(0);
  n.clock = () => { const m = (23 * 60 + 47 + Math.floor(n.t / 10)) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  n.ending = () => END[n.over];
  open(known.size || o.runs ? 'intro2' : 'intro');
  return n;
}
