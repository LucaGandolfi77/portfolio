/* Turn-based combat: weakness chaining ("Encore" = one more action), Pass the Ball, Hail Mary (all-out), Pep Talks (negotiation), Hype.
   Pure logic. The renderer plays the events that perform()/advance() return. */
import { SPECIES } from './data/echoes.js';
import { SKILLS, statStage, ELEMENTS } from './data/skills.js';
import { ITEMS } from './data/items.js';
import { clamp } from './rng.js';

const GROWTH = 0.1;
const scale = (base, lv, lv0) => base * (1 + GROWTH * (lv - lv0));
export const TALK_PROMPTS = [
  { k: 'late', a: { kind: 'Hey, it is okay to be late sometimes.', bold: 'Quit stalling and make up your mind!', silly: 'Do you also hide in the bathroom during tests?' } },
  { k: 'lonely', a: { kind: 'You look like you could use a friend.', bold: 'Join us or get out of my way.', silly: 'I will share my fries. Maybe. Two fries.' } },
  { k: 'scared', a: { kind: 'Nobody is mad at you. Take a breath.', bold: 'Scared? Good. Use it.', silly: 'Boo! ...Did that work? I am bad at this.' } },
  { k: 'proud', a: { kind: 'You are really good at being you.', bold: 'Show me what you have got, champ.', silly: 'Can I get your autograph? Not for real.' } },
  { k: 'tired', a: { kind: 'You have been working so hard. Rest a while.', bold: 'Sleep when the bell stops ringing!', silly: 'I have an extra pillow in my backpack.' } },
  { k: 'lost', a: { kind: 'Nobody here knows where they are going.', bold: 'Follow me. I know a shortcut.', silly: 'Left at the vending machine. Everything is left at the vending machine.' } },
];
const PREF = { jittery: ['kind', 'silly', 'bold'], cocky: ['bold', 'silly', 'kind'], gloomy: ['silly', 'kind', 'bold'], cheery: ['silly', 'bold', 'kind'], stubborn: ['bold', 'kind', 'silly'], boss: ['bold', 'kind', 'silly'] };

/** Difficulty and Second Year scaling for foes. Pure tests leave it at 1. */
export const DIFF = { hp: 1, atk: 1, xp: 1 };
const LEVELS = { easy: { hp: 0.8, atk: 0.88, xp: 1.15 }, normal: { hp: 1, atk: 1, xp: 1 }, hard: { hp: 1.25, atk: 1.15, xp: 1 } };
export function setDifficulty(mode = 'normal', plus = 0) {
  const b = LEVELS[mode] || LEVELS.normal, p = Math.min(3, plus || 0);
  DIFF.hp = b.hp * (1 + 0.25 * p); DIFF.atk = b.atk * (1 + 0.15 * p); DIFF.xp = b.xp * (1 + 0.25 * p);
}
export function foeFromSpecies(speciesId, lv, idx = 0) {
  const sp = SPECIES[speciesId], k = sp.tier === 'boss' ? 1 : 1;
  const mult = { normal: 1, elite: 1, boss: 1 }[sp.tier] * k;
  return {
    id: 'e' + idx, side: 'e', spc: speciesId, name: speciesId, lv, hpMax: Math.round(scale(sp.hp, lv, sp.lv) * mult * DIFF.hp), hp: 0, spMax: 99, sp: 99, pw: scale(sp.pw, lv, sp.lv) * DIFF.atk, wi: scale(sp.wi, lv, sp.lv) * DIFF.atk, gr: scale(sp.gr, lv, sp.lv), sd: scale(sp.sd, lv, sp.lv),
    aff: { w: [...sp.aff.w], r: [...sp.aff.r], n: [...sp.aff.n], d: [...sp.aff.d], p: [...sp.aff.p] }, skills: sp.sk.filter(([l]) => l <= lv).map(([, k2]) => k2), tier: sp.tier, per: sp.per, model: sp.model, arc: sp.arc,
    actions: sp.actions || 1, phases: sp.phases ? sp.phases.map((p) => ({ ...p, done: false })) : [], buffs: { atk: 0, def: 0, spd: 0 }, ail: null, down: false, alive: true, guard: false, scanned: false, speciesName: speciesId,
  };
}
export function allyFrom(id, st, cur) {
  return { id, side: 'p', name: id, lv: st.lv, hpMax: st.hpMax, hp: cur.hp, spMax: st.spMax, sp: cur.sp, pw: st.pw, wi: st.wi, gr: st.gr, sd: st.sd, luck: st.luck || 0, aff: st.aff, skills: st.skills, tier: 'ally', model: id, buffs: { atk: 0, def: 0, spd: 0 }, ail: null, down: false, alive: cur.hp > 0, guard: false, echoModel: st.model, speciesName: st.echoName };
}

export function createBattle({ allies, foes, rng, advantage = 'none', boss = false, perks = {}, items = {}, hype = 0, charm = 1, canRun = true, scripted = null }) {
  for (const f of foes) f.hp = f.hpMax;
  const B = { allies, foes, rng, boss, perks, items, hype, charm, canRun: canRun && !boss, advantage, round: 0, order: [], i: 0, encore: null, passes: 0, boost: 1, done: null, talk: null, log: [], usedItems: {}, recruited: [], gifts: [], fled: [], scripted, turnsTaken: 0, enc: 0, endedBy: null };
  if (perks.scan) for (const f of foes) f.scanned = true;
  if (advantage === 'player') { B.hype = clamp(B.hype + 20 + (perks.ambushhype ? 25 : 0), 0, 100); for (const f of foes) { f.down = true; } }
  if (advantage === 'player-lite') { B.hype = clamp(B.hype + 10, 0, 100); }
  newRound(B);
  return B;
}
const living = (L) => L.filter((x) => x.alive);
export const livingAllies = (B) => living(B.allies), livingFoes = (B) => living(B.foes);
const spd = (a) => a.sd * statStage(a.buffs.spd);
function newRound(B) {
  B.round++;
  const all = [...living(B.allies), ...living(B.foes)];
  const rnd = (a) => spd(a) + B.rng.next() * 3 + (a.side === 'p' && B.round === 1 && B.advantage === 'player' ? 100 : 0) + (a.side === 'e' && B.round === 1 && B.advantage === 'enemy' ? 100 : 0);
  B.order = all.map((a) => ({ a, k: rnd(a) })).sort((x, y) => y.k - x.k).map((x) => x.a);
  // bosses with two actions act again at the end of the round
  for (const a of living(B.foes)) if (a.actions > 1) for (let n = 1; n < a.actions; n++) B.order.push(a);
  B.i = 0;
}
export const current = (B) => B.order[B.i] || null;

function stageMult(a, el) { return el === 'hustle' ? statStage(a.buffs.atk) : statStage(a.buffs.atk); }
function affinityOf(d, el) { return d.aff.p.includes(el) ? 'repel' : d.aff.d.includes(el) ? 'drain' : d.aff.n.includes(el) ? 'null' : d.aff.w.includes(el) ? 'weak' : d.aff.r.includes(el) ? 'resist' : 'norm'; }
export const knownAffinity = (d, el) => affinityOf(d, el);
export function calcDamage(B, a, d, sk, opts = {}) {
  const physical = sk.el === 'hustle';
  const atk = (physical ? a.pw : a.wi) * stageMult(a, sk.el), def = d.gr * statStage(d.buffs.def);
  let base = (sk.power * atk / 20) / (1 + def / (atk + 4));
  base *= 0.92 + B.rng.next() * 0.16;
  base *= clamp(1 + 0.03 * (a.lv - d.lv), 0.7, 1.4);
  if (a.side === 'p') base *= 1 + (B.hype >= 50 ? 0.1 : 0) + (B.hype >= 100 ? 0.1 : 0);
  if (opts.boost) base *= opts.boost;
  if (opts.scale) base *= opts.scale;
  const aff = affinityOf(d, sk.el); let weak = false, crit = false;
  if (aff === 'weak') { base *= 1.5; weak = true; } else if (aff === 'resist') base *= 0.5; else if (aff === 'null') base = 0; else if (aff === 'drain') base *= 1; else if (aff === 'repel') base *= 0.8;
  const cc = (sk.crit || 0) + (a.side === 'p' ? 2 + (a.luck || 0) : 2);
  if (aff !== 'null' && aff !== 'repel' && aff !== 'drain' && B.rng.next() * 100 < cc) { base *= 1.5; crit = true; }
  if (d.down && !weak) base *= 1.2;
  if (d.guard) base *= 0.5;
  return { dmg: Math.max(aff === 'null' ? 0 : 1, Math.round(base)), weak, crit, aff };
}
function hitRoll(B, a, d, sk, aff) {
  if (aff === 'weak') return true;
  let acc = (sk.acc ?? 100) + (spd(a) - spd(d)) * 1.2 - (d.guard ? 10 : 0);
  if (a.ail === 'dizzy') acc -= 35;
  return B.rng.next() * 100 < clamp(acc, 8, 100);
}
function costOf(a, sk) { if (!sk.cost) return { sp: 0, hp: 0 }; return sk.cost[0] === 'sp' ? { sp: Math.round(sk.cost[1] * (a.cheapSp && a.side === 'p' ? 0.8 : 1)), hp: 0 } : { sp: 0, hp: Math.max(1, Math.round(a.hpMax * sk.cost[1] / 100)) }; }
export function skillCost(B, a, id) { const sk = SKILLS[id]; const c = costOf(a, sk); if (sk.el === 'ink' && a.inkCheap && a.side === 'p') c.sp = Math.max(1, Math.round(c.sp * 0.7)); return c; }
export function canUse(B, a, id) {
  const sk = SKILLS[id]; if (!sk) return false;
  if (a.ail === 'mute' && !sk.basic) return false;
  const c = skillCost(B, a, id); if (a.side === 'e') return true;
  return a.sp >= c.sp && a.hp > c.hp;
}
export function legalTargets(B, a, id) {
  const sk = SKILLS[id], ally = a.side === 'p' ? B.allies : B.foes, foe = a.side === 'p' ? B.foes : B.allies;
  if (sk.kind === 'revive') return ally.filter((x) => !x.alive);
  if (sk.target === 'one' || sk.target === 'ally') return (sk.kind === 'dmg' || sk.kind === 'ail' || sk.kind === 'scan' ? foe : ally).filter((x) => x.alive);
  return [];
}
const push = (E, e) => { E.push(e); return e; };

/** Apply one skill from a to the chosen target(s). Returns {events, knocked}. */
function useSkill(B, a, id, targetIdx, E, opts = {}) {
  const sk = SKILLS[id]; let knocked = false;
  const foesOf = a.side === 'p' ? B.foes : B.allies, alliesOf = a.side === 'p' ? B.allies : B.foes;
  const c = skillCost(B, a, id);
  if (a.side === 'p') { a.sp -= c.sp; a.hp = Math.max(1, a.hp - c.hp); }
  let targets;
  if (sk.target === 'all') targets = living(foesOf);
  else if (sk.target === 'allies') targets = living(alliesOf);
  else if (sk.target === 'self') targets = [a];
  else targets = [targetIdx != null ? (sk.kind === 'revive' ? alliesOf : (sk.kind === 'dmg' || sk.kind === 'ail' || sk.kind === 'scan' || sk.kind === 'debuff' ? foesOf : alliesOf))[targetIdx] : null].filter(Boolean);
  if (!targets.length || (sk.kind !== 'revive' && !targets[0].alive)) targets = [living(sk.kind === 'dmg' || sk.kind === 'ail' ? foesOf : alliesOf)[0]].filter(Boolean);
  push(E, { t: 'use', actor: a.id, side: a.side, skill: id, el: sk.el, targets: targets.map((x) => x.id) });
  for (const d of targets) {
    if (sk.kind === 'dmg') {
      const hits = sk.hits ? B.rng.int(sk.hits[0], sk.hits[1]) : 1; let total = 0, any = false;
      for (let h = 0; h < hits; h++) {
        if (!d.alive) break;
        const probe = calcDamage(B, a, d, sk, opts);
        if (!hitRoll(B, a, d, sk, probe.aff)) { push(E, { t: 'miss', target: d.id }); continue; }
        any = true;
        if (probe.aff === 'null') { push(E, { t: 'null', target: d.id }); continue; }
        if (probe.aff === 'repel') { const back = probe.dmg; a.hp = Math.max(0, a.hp - back); push(E, { t: 'repel', target: d.id, actor: a.id, dmg: back }); if (a.hp <= 0) kill(B, a, E); continue; }
        if (probe.aff === 'drain') { d.hp = Math.min(d.hpMax, d.hp + probe.dmg); push(E, { t: 'drain', target: d.id, dmg: probe.dmg }); continue; }
        let dmg = probe.dmg; if (d.endure && d.hp - dmg <= 0 && !d.endureUsed) { dmg = d.hp - 1; d.endureUsed = true; push(E, { t: 'endure', target: d.id }); }
        d.hp = Math.max(0, d.hp - dmg); total += dmg; d.guard = d.guard && false;
        push(E, { t: 'hit', target: d.id, dmg, weak: probe.weak, crit: probe.crit, aff: probe.aff, side: d.side });
        if (a.side === 'p') B.hype = clamp(B.hype + (probe.weak ? 14 : probe.crit ? 10 : 5), 0, 100); else if (d.side === 'p' && probe.crit) B.hype = clamp(B.hype - 8, 0, 100);
        if (d.hp <= 0) { kill(B, d, E); break; }
        if ((probe.weak || probe.crit) && !d.down) { d.down = true; knocked = true; push(E, { t: 'down', target: d.id }); if (a.side === 'p') B.hype = clamp(B.hype + 10, 0, 100); }
        if (sk.ail && d.alive && !d.ail && B.rng.next() * 100 < sk.ail[1] + (a.side === 'p' ? 0 : 0)) setAil(d, sk.ail[0], E);
      }
      void total; void any;
    } else if (sk.kind === 'heal') {
      const boost = a.side === 'p' && opts.healBoost ? opts.healBoost : 1;
      const amt = Math.round(sk.power * a.wi / 16 * boost); const before = d.hp; d.hp = Math.min(d.hpMax, d.hp + amt); push(E, { t: 'heal', target: d.id, n: d.hp - before });
    } else if (sk.kind === 'revive') {
      if (!d.alive) { d.alive = true; d.hp = Math.max(1, Math.round(d.hpMax * sk.power / 100)); d.down = false; d.ail = null; push(E, { t: 'revive', target: d.id, n: d.hp }); }
    } else if (sk.kind === 'buff') { d.buffs[sk.stat] = Math.min(2, d.buffs[sk.stat] + 1); push(E, { t: 'buff', target: d.id, stat: sk.stat, up: true });
    } else if (sk.kind === 'debuff') { if (B.rng.next() * 100 < (sk.acc || 90)) { d.buffs[sk.stat] = Math.max(-2, d.buffs[sk.stat] - 1); push(E, { t: 'buff', target: d.id, stat: sk.stat, up: false }); } else push(E, { t: 'miss', target: d.id });
    } else if (sk.kind === 'ail') { if (B.rng.next() * 100 < (sk.acc || 70) && !d.ail && d.tier !== 'boss') setAil(d, sk.ail, E); else push(E, { t: 'miss', target: d.id });
    } else if (sk.kind === 'scan') { d.scanned = true; push(E, { t: 'scan', target: d.id }); }
  }
  return knocked;
}
function setAil(d, ail, E) { d.ail = ail; d.ailT = 3; E.push({ t: 'ail', target: d.id, ail }); }
function kill(B, d, E) {
  d.alive = false; d.hp = 0; d.down = false;
  E.push({ t: 'dead', target: d.id, side: d.side });
}
function checkEnd(B, E) {
  if (!living(B.foes).length) { B.done = B.fled.length || B.recruited.length ? 'win' : 'win'; E.push({ t: 'win' }); return true; }
  if (!living(B.allies).length) { B.done = 'lose'; E.push({ t: 'lose' }); return true; }
  return false;
}

/** Move to the next actor; handles ailments and downed turns. Returns events. */
function startTurn(B, a, E) {
  push(E, { t: 'turn', actor: a.id, side: a.side });
  a.guard = false;
  if (a.ail) { a.ailT--; if (a.ailT <= 0) { E.push({ t: 'cure', target: a.id, ail: a.ail }); a.ail = null; } }
  if (a.down) { a.down = false; push(E, { t: 'standup', target: a.id }); return 'skip'; }
  if (a.ail === 'scared' && B.rng.next() < 0.45) { push(E, { t: 'frozen', target: a.id }); return 'skip'; }
  return 'go';
}
function advancePointer(B) { B.i++; B.encore = null; B.passes = 0; B.boost = 1; if (B.i >= B.order.length) newRound(B); }

/** Run until a player decision is needed (or the battle ends). Returns events. */
export function advance(B) {
  const E = [];
  for (let guard = 0; guard < 200 && !B.done; guard++) {
    const a = B.order[B.i];
    if (!a) { newRound(B); continue; }
    if (!a.alive) { advancePointer(B); continue; }
    if (B.pendingStart !== a || B.pendingRound !== B.round) {
      B.pendingStart = a; B.pendingRound = B.round;
      if (!B.encore) { const r = startTurn(B, a, E); if (r === 'skip') { advancePointer(B); B.pendingStart = null; continue; } }
    }
    if (checkEnd(B, E)) break;
    if (a.side === 'p') { B.waiting = a; return E; }
    enemyAct(B, a, E);
    if (!B.encore) B.pendingStart = null;
    if (checkEnd(B, E)) break;
  }
  return E;
}
function afterAction(B, a, knocked, E) {
  if (B.done) return;
  // boss phases
  if (a.side === 'e') phaseCheck(B, E);
  if (checkEnd(B, E)) return;
  const standing = (a.side === 'p' ? B.foes : B.allies).filter((x) => x.alive && !x.down);
  if (knocked && a.alive && standing.length >= 0 && (a.side === 'p' ? B.foes : B.allies).some((x) => x.alive)) {
    B.encore = a; push(E, { t: 'encore', actor: a.id, side: a.side });
    if (a.side === 'p') { B.hype = clamp(B.hype + 6, 0, 100); if (B.perks.encoresp) a.sp = Math.min(a.spMax, a.sp + 3); }
    B.pendingStart = a; B.pendingRound = B.round; return;   // same actor acts again
  }
  advancePointer(B); B.pendingStart = null;
}
function phaseCheck(B, E) {
  for (const f of B.foes) for (const p of f.phases) if (!p.done && f.alive && f.hp / f.hpMax <= p.at) {
    p.done = true; for (const k of p.add || []) if (!f.skills.includes(k)) f.skills.push(k);
    if (p.weak) for (const w of p.weak.split(' ')) if (!f.aff.w.includes(w)) f.aff.w.push(w);
    f.buffs.atk = Math.min(2, f.buffs.atk + 1); push(E, { t: 'phase', target: f.id, say: p.say, weak: p.weak || null });
  }
}

/** A player action. action = { type, skill?, target?, item?, to?, ... }. Returns events (then call advance()). */
export function perform(B, action) {
  const E = [], a = B.waiting;
  if (!a || B.done) return E;
  B.waiting = null;
  const t = action.type;
  if (t === 'skill') {
    const id = action.skill, knocked = useSkill(B, a, id, action.target, E, { boost: B.boost, healBoost: B.perks.healplus ? 1.25 : 1 });
    B.turnsTaken++; afterAction(B, a, knocked, E);
  } else if (t === 'guard') { a.guard = true; push(E, { t: 'guard', actor: a.id }); B.hype = clamp(B.hype + 2, 0, 100); advancePointer(B); B.pendingStart = null; }
  else if (t === 'item') {
    const it = ITEMS[action.item]; const d = B.allies[action.target];
    if (it && d && (B.items[action.item] || 0) > 0) {
      B.items[action.item]--; B.usedItems[action.item] = (B.usedItems[action.item] || 0) + 1;
      const mult = B.perks.cheapitems ? 1.25 : 1;
      if (it.revive && !d.alive) { d.alive = true; d.hp = Math.round(d.hpMax * 0.5); push(E, { t: 'revive', target: d.id, n: d.hp }); }
      if (d.alive) {
        if (it.hp) { const b0 = d.hp; d.hp = Math.min(d.hpMax, d.hp + Math.round(it.hp * mult)); push(E, { t: 'heal', target: d.id, n: d.hp - b0 }); }
        if (it.sp) { const b0 = d.sp; d.sp = Math.min(d.spMax, d.sp + Math.round(it.sp * mult)); push(E, { t: 'spheal', target: d.id, n: d.sp - b0 }); }
        if (it.kind === 'cure' && d.ail) { push(E, { t: 'cure', target: d.id, ail: d.ail }); d.ail = null; }
      }
      push(E, { t: 'item', actor: a.id, item: action.item });
    }
    advancePointer(B); B.pendingStart = null;
  } else if (t === 'allout') {
    const downs = living(B.foes).filter((f) => f.down); if (!downs.length) { B.waiting = a; return E; }
    allOut(B, a, E); if (!checkEnd(B, E)) { advancePointer(B); B.pendingStart = null; }
  } else if (t === 'pass') {
    const to = B.allies[action.to];
    if (B.encore === a && to && to.alive && to !== a) {
      B.passes++; B.boost = 1 + 0.25 * B.passes; push(E, { t: 'pass', from: a.id, to: to.id, boost: B.boost });
      // the receiver acts right now (inserted before the pointer's next), the passer's turn is spent
      B.order.splice(B.i, 1, to); B.pendingStart = to; B.pendingRound = B.round; B.encore = to; B.waiting = null;
      to.down = false; to.ail = to.ail === 'scared' ? null : to.ail;
      B.waiting = to; return E;
    }
    B.waiting = a;
  } else if (t === 'swap') { B.waiting = a; if (action.apply) { action.apply(a, E); } push(E, { t: 'swap', actor: a.id }); }
  else if (t === 'run') {
    if (!B.canRun) { push(E, { t: 'norun' }); advancePointer(B); B.pendingStart = null; }
    else {
      const avg = livingFoes(B).reduce((s2, f) => s2 + f.sd, 0) / Math.max(1, livingFoes(B).length);
      if (B.rng.next() < clamp(0.5 + (a.sd - avg) * 0.03, 0.2, 0.9)) { B.done = 'run'; push(E, { t: 'run' }); } else { push(E, { t: 'norun' }); advancePointer(B); B.pendingStart = null; }
    }
  } else if (t === 'talk') { talkStart(B, a, action.target, E); }
  else if (t === 'talk-answer') { talkAnswer(B, a, action.choice, E); }
  return E;
}
function allOut(B, a, E) {
  push(E, { t: 'allout', actor: a.id });
  const crew = living(B.allies).filter((x) => x.ail !== 'scared');
  const showtime = B.hype >= 100;
  for (const f of living(B.foes)) {
    let total = 0;
    for (const m of crew) { const r = calcDamage(B, m, f, SKILLS.strike, { scale: 0.62 * (showtime ? 1.5 : 1) * (1 + B.hype / 250) }); total += r.dmg; }
    f.hp = Math.max(0, f.hp - total); f.down = false; push(E, { t: 'hit', target: f.id, dmg: total, weak: false, crit: true, aff: 'norm', side: 'e', allout: true });
    if (f.hp <= 0) kill(B, f, E);
  }
  for (const f of living(B.foes)) f.down = false;
  B.hype = showtime ? 0 : Math.max(0, B.hype - 25);
  if (living(B.foes).length) phaseCheck(B, E);
}
export const canAllOut = (B) => !B.done && living(B.foes).some((f) => f.down);
export const holdUp = (B) => !B.done && living(B.foes).length > 0 && living(B.foes).every((f) => f.down);

/* ---------- Pep Talks ---------- */
function talkStart(B, a, targetIdx, E) {
  const f = B.foes[targetIdx]; if (!f || !f.alive || f.tier === 'boss') { B.waiting = a; push(E, { t: 'notalk' }); return; }
  if (f.tier === 'elite' && B.rng.next() < 0.5) { /* elites are tough to talk to but possible */ }
  B.talk = { target: f.id, targetIdx, step: 0, score: 0, prompts: B.rng.shuffle(TALK_PROMPTS).slice(0, 2).map((p) => ({ k: p.k, opts: B.rng.shuffle(['kind', 'bold', 'silly']).map((tag) => ({ tag, key: p.k + '.' + tag, text: p.a[tag] })) })) };
  push(E, { t: 'talk', target: f.id, prompt: B.talk.prompts[0] }); B.waiting = a;
}
function talkAnswer(B, a, choice, E) {
  const T = B.talk, f = B.foes.find((x) => x.id === T.target), pref = PREF[f.per] || PREF.boss;
  const tag = T.prompts[T.step].opts[choice].tag, rank = pref.indexOf(tag);
  const pts = rank === 0 ? 2 : rank === 1 ? 1 : -1;
  T.score += pts; push(E, { t: 'talk-reply', target: f.id, mood: pts > 1 ? 'love' : pts > 0 ? 'ok' : 'meh', pts }); T.step++;
  if (T.step < T.prompts.length) { push(E, { t: 'talk', target: f.id, prompt: T.prompts[T.step] }); B.waiting = a; return; }
  // outcome
  const bonus = (B.charm >= 3 ? 1 : 0) + (B.perks.talk ? 1 : 0) + (B.charm >= 5 ? 1 : 0);
  const total = T.score + bonus; B.talk = null;
  if (total >= 3) {
    const roll = B.rng.next();
    if (roll < 0.62 && f.tier === 'normal') { f.alive = false; f.recruited = true; B.recruited.push({ sp: f.spc, lv: f.lv }); push(E, { t: 'recruit', target: f.id, sp: f.spc }); }
    else if (roll < 0.82) { B.gifts.push({ money: Math.round(f.lv * 3 + 8) }); f.alive = false; B.fled.push(f.id); push(E, { t: 'gift', target: f.id, money: Math.round(f.lv * 3 + 8) }); }
    else { B.gifts.push({ item: B.rng.pick(['oranges', 'sportdrink', 'sticker', 'bandaid', 'pie']) }); f.alive = false; B.fled.push(f.id); push(E, { t: 'gift', target: f.id, item: B.gifts[B.gifts.length - 1].item }); }
  } else if (total >= 1) { f.alive = false; B.fled.push(f.id); push(E, { t: 'flee', target: f.id }); }
  else { f.down = false; push(E, { t: 'angry', target: f.id }); }
  if (!checkEnd(B, E)) { advancePointer(B); B.pendingStart = null; }
}

/* ---------- enemy AI ---------- */
function enemyAct(B, a, E) {
  const pool = a.skills.filter((k) => SKILLS[k] && (!a.ail || a.ail !== 'mute' || SKILLS[k].basic));
  let id = a.ail === 'mute' ? 'nibble' : null;
  const party = living(B.allies);
  if (!id) {
    if (a.tier === 'boss' && pool.includes('timeout') && a.hp / a.hpMax < 0.4 && B.rng.next() < 0.35) id = 'timeout';
    else if (a.tier === 'boss' && pool.includes('replay') && a.hp / a.hpMax < 0.5 && B.rng.next() < 0.3) id = 'replay';
    else if (a.tier === 'boss' && pool.includes('secondwind') && a.hp / a.hpMax < 0.45 && B.rng.next() < 0.3) id = 'secondwind';
    else {
      const cand = pool.filter((k) => !['timeout', 'replay', 'secondwind', 'bandaid', 'snackbreak', 'rewind', 'scan'].includes(k) || (a.hp / a.hpMax < 0.5 && ['bandaid'].includes(k)));
      if (a.tier === 'boss' && B.round % 3 === 0 && cand.some((k) => SKILLS[k].target === 'all')) id = B.rng.pick(cand.filter((k) => SKILLS[k].target === 'all'));
      else id = B.rng.pick(cand.length ? cand : ['nibble']);
    }
  }
  const sk = SKILLS[id] || SKILLS.nibble; if (!SKILLS[id]) id = 'nibble';
  let tIdx = 0;
  if (sk.kind === 'dmg' || sk.kind === 'ail') {
    let pick = null;
    if (B.rng.next() < 0.55) pick = party.find((p) => p.aff.w.includes(sk.el) && !p.down);
    if (!pick) pick = B.rng.pick(party.filter((p) => !p.down).length ? party.filter((p) => !p.down) : party);
    tIdx = B.allies.indexOf(pick);
  } else if (sk.kind === 'heal') tIdx = B.foes.indexOf(a);
  const knocked = useSkill(B, a, id, tIdx, E, {});
  // enemy encore only when they hit a player weakness (knocked); cap the chain so fights stay fair
  afterAction(B, a, knocked && (B.enc = (B.enc || 0) + 1) < 2, E);
  if (!knocked) B.enc = 0;
}

/* ---------- results ---------- */
const DROPS = ['oranges', 'sportdrink', 'bandaid', 'sticker', 'pie', 'mixtape', 'bracelet'];
export function rewards(B) {
  let xp = 0, money = 0; const items = [];
  for (const f of B.foes) {
    if (f.alive) continue;
    const mult = f.tier === 'boss' ? 6 : f.tier === 'elite' ? 2.2 : 1;
    xp += Math.round((9 + f.lv * 4.2) * mult); money += Math.round((3 + f.lv * 1.6) * mult * (B.perks.moneyplus ? 1.3 : 1));
    if (!f.recruited && B.rng.next() < (f.tier === 'normal' ? 0.22 : 0.8)) items.push(B.rng.pick(DROPS));
  }
  for (const g of B.gifts) { if (g.money) money += g.money; if (g.item) items.push(g.item); }
  return { xp, money, items };
}
export const species = (id) => SPECIES[id];
export { ELEMENTS };
