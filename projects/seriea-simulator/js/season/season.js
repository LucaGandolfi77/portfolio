// A career: sixteen towns, two leagues, one cup. The state is plain JSON; the
// functions here are the only ones that change it.
import { Rng, hashSeed } from '../engine/rng.js';
import { CLUBS, club } from '../data/clubs.js';
import { makeSquad, makePlayer, pickEleven, resetNames, overall, price, freeNumber, teamLevel } from '../engine/people.js';
import { Match, simulate } from '../engine/match.js';
import { SHAPE_IDS, PLAN_IDS } from '../engine/tactics.js';
import { ASSISTANT, LEVELS } from '../engine/levels.js';
import { WEEKS, roundRobin, table, cupDraw, cupNext } from './calendar.js';
import { EVENTS } from '../data/events.js';

export const VERSION = 1;
export const MAX_SQUAD = 23, MIN_SQUAD = 16;
export const TRAINING = ['riposo', 'tecnica', 'tiro', 'difesa', 'fisico', 'testa'];
const FOCUS = { riposo: [], tecnica: ['pas', 'dri'], tiro: ['sho', 'hea'], difesa: ['def', 'gk'], fisico: ['spd', 'sta'], testa: ['com', 'pas'] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rngFor = (g, ...k) => new Rng(hashSeed(g.seed, g.season, g.week, ...k));

export function newGame({ seed, me = 'borgorivo', level = 'domenica' }) {
  resetNames(); const rng = new Rng(hashSeed(seed, 'born')), clubs = {};
  for (const c of CLUBS) clubs[c.id] = { id: c.id, d: c.d, str: c.str, shape: c.shape, plan: c.plan, squad: makeSquad(rng, c.id, c.str) };
  const g = { v: VERSION, seed, me, level, season: 1, week: 0, clubs, cash: 160, train: 'riposo', mentality: 'equilibrata', intensity: 'media', lineup: null, news: [], history: [], trophies: [], next: 1, event: null, seen: [], flags: {}, results: [], cup: null, market: [], record: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 } };
  captain(g); startSeason(g); return g;
}
function captain(g) { for (const c of Object.values(g.clubs)) { const best = c.squad.filter((p) => p.role !== 'GK').sort((a, b) => b.age + (b.trait === 'leader' ? 9 : 0) + overall(b) * 0.1 - a.age - (a.trait === 'leader' ? 9 : 0) - overall(a) * 0.1)[0]; for (const p of c.squad) p.cap = p === best; } }
export const division = (g, d) => Object.values(g.clubs).filter((c) => c.d === d).map((c) => c.id);
export function startSeason(g) {
  g.week = 0; g.results = []; g.fix = {}; const r = rngFor(g, 'fixtures'); for (const d of [1, 2]) g.fix[d] = roundRobin(division(g, d), r); g.cup = { rounds: [cupDraw(division(g, 1), division(g, 2), r)], res: [], out: false }; g.flags.sold = 0; g.event = null; g.done = false;
  g.start = teamLevel(mine(g).squad, eleven(g, g.me), mine(g).shape); g.target = target(g); refreshMarket(g); news(g, 'season', { n: g.season });
}
export const mine = (g) => g.clubs[g.me];
function target(g) { const d = mine(g).d, lv = division(g, d).map((id) => [id, strength(g, id)]).sort((a, b) => b[1] - a[1]), i = lv.findIndex((x) => x[0] === g.me) + 1; return d === 2 ? (i <= 3 ? 2 : 4) : i <= 2 ? 1 : i <= 4 ? 3 : 6; }
export const strength = (g, id) => { const c = g.clubs[id]; return teamLevel(c.squad, pickEleven(c.squad, c.shape, { fresh: false }), c.shape); };
export const news = (g, k, v = {}) => { g.news.unshift({ k, v, s: g.season, w: g.week }); g.news.length = Math.min(g.news.length, 24); };

// ------------------------------------------------------------ the week
export const WEEKS_TYPE = (w) => WEEKS[w]?.type;
export const weekOf = (g) => WEEKS[g.week] || null;
export function fixtures(g, w = g.week) { const k = WEEKS[w]; if (!k) return []; if (k.type === 'L') return [1, 2].flatMap((d) => g.fix[d][k.r].map(([h, a]) => ({ h, a, d, comp: 'L' }))); return (g.cup.rounds[k.r] || []).map(([h, a]) => ({ h, a, d: 0, comp: 'C', neutral: k.r === 3 })); }
export const myFixture = (g, w = g.week) => fixtures(g, w).find((f) => f.h === g.me || f.a === g.me) || null;
export const standings = (g, d) => table(division(g, d), g.results.filter((r) => r.comp === 'L' && r.d === d));
export const place = (g, id = g.me) => standings(g, g.clubs[id].d).findIndex((r) => r.id === id) + 1;
/** The eleven that will play: the person's choice, repaired where someone is missing. */
export function eleven(g, id) {
  const c = g.clubs[id], best = pickEleven(c.squad, c.shape); if (id !== g.me || !g.lineup) return best;
  const ok = new Set(c.squad.filter((p) => !p.ban && !p.hurt).map((p) => p.id)), used = new Set(), out = g.lineup.map((q) => { if (ok.has(q) && !used.has(q)) { used.add(q); return q; } return null; });
  const spare = best.filter((q) => q && !used.has(q)).concat(c.squad.filter((p) => ok.has(p.id) && !used.has(p.id) && !best.includes(p.id)).map((p) => p.id)); return out.map((q, i) => { if (q) return q; const b = best[i] && !used.has(best[i]) ? best[i] : spare.find((x) => !used.has(x)); if (b) used.add(b); return b ?? null; });
}
export function sideFor(g, id, human) {
  const c = g.clubs[id], me = id === g.me, r = rngFor(g, 'side', id), foe = LEVELS[g.level]; let { plan, shape } = c;
  if (!me && r.chance(0.3)) plan = r.pick(PLAN_IDS); // opponents vary a little from one Sunday to the next
  return { club: id, squad: c.squad, shape, plan, lineup: eleven(g, id), mentality: me ? g.mentality : 'equilibrata', intensity: me ? g.intensity : 'media', brain: me ? ASSISTANT.brain : human ? foe.brain : 0.6, vision: me ? ASSISTANT.vision : human ? foe.vision : 0.66 };
}
export function makeMatch(g, f, human = false) { return new Match({ seed: hashSeed(g.seed, g.season, g.week, f.h, f.a), home: sideFor(g, f.h, human), away: sideFor(g, f.a, human), neutral: !!f.neutral, derby: club(f.h).rival === f.a, knockout: f.comp === 'C', human: human ? (f.h === g.me ? 0 : 1) : null }); }
export const weatherFor = (g, f) => { const r = rngFor(g, 'sky', f.h), late = g.week > 5 && g.week < 13; if (f.h === 'roccabruma' && r.chance(0.6)) return 'fog'; return r.weighted([['day', 5], ['evening', 4], ['rain', late ? 3 : 1.4], ['fog', late ? 1.4 : 0.3]]); };

/** Everyone else's matches, one per step so the screen never freezes. */
export function* otherMatches(g) { for (const f of fixtures(g)) if (f.h !== g.me && f.a !== g.me) { applyMatch(g, f, simulate(makeMatch(g, f))); yield f; } }
export const delegate = (g) => { const f = myFixture(g); if (!f) return null; const m = makeMatch(g, f, true); m.human = null; return simulate(m); } // with nobody on the bench the assistant reacts like any other coach;
export function applyMatch(g, f, m) {
  const s = m.score.slice(), res = { h: f.h, a: f.a, s, w: g.week, d: f.d, comp: f.comp }; if (m.pens) res.pens = m.pens.slice(); g.results.push(res);
  m.sides.forEach((q, i) => {
    const id = i ? f.a : f.h, c = g.clubs[id], win = m.winner === i, draw = m.winner == null, me = id === g.me, dgoal = q.goals - m.sides[1 - i].goals;
    for (const p of c.squad) {
      const on = q.played.has(p.id); if (p.ban) p.ban--; if (on) { p.apps++; p.rating += (q.rate[p.id] - p.rating) / p.apps; p.energy = Math.round(q.energy[p.id]); }
      const y = q.cards[p.id] || 0; if (q.sent?.includes(p.id)) p.ban = 1; else if (y) { p.yellow++; if (p.yellow % 4 === 0) p.ban = 1; }
      if (q.hurt?.includes(p.id)) p.hurt = 1 + rngFor(g, 'hurt', p.id).int(1, 3);
      p.morale = clamp(p.morale + (win ? 3.5 : draw ? 0 : -3) + (on ? 1 : -0.8) + (Math.abs(dgoal) > 2 ? Math.sign(dgoal) * 1.5 : 0), 15, 99);
    }
    for (const k of q.scorers) { const p = q.by.get(k.id); if (p) p.goals++; const as = k.assist && q.by.get(k.assist); if (as) as.assists++; }
    if (me) { const R = g.record; R.p++; R[win ? 'w' : draw ? 'd' : 'l']++; R.gf += q.goals; R.ga += m.sides[1 - i].goals; res.mine = 1; }
  });
  return res;
}
/** Closes the week: money, training, rest, cup draw, market, stories. */
export function closeWeek(g) {
  const k = weekOf(g), f = myFixture(g), my = g.results.filter((r) => r.w === g.week && r.mine)[0], rep = { income: 0, grown: [], back: [], hurt: [], event: null };
  if (my) { const home = my.h === g.me, us = home ? 0 : 1, d = my.s[us] - my.s[1 - us] || (my.pens ? my.pens[us] - my.pens[1 - us] : 0); rep.income = (home ? gate(g) : 0) + (d > 0 ? 8 : d === 0 ? 3 : 0) + (f?.comp === 'C' && d > 0 ? 12 + k.r * 8 : 0); g.cash += rep.income; }
  if (k.type === 'C') { const W = g.results.filter((r) => r.comp === 'C' && r.w === g.week).map((r) => { const x = r.s[0] - r.s[1] || r.pens[0] - r.pens[1]; return x > 0 ? r.h : r.a; }); g.cup.res[k.r] = W; if (W.length > 1) g.cup.rounds.push(cupNext(W, rngFor(g, 'cup'))); else { g.cup.winner = W[0]; news(g, 'cupwin', { c: W[0] }); } }
  for (const c of Object.values(g.clubs)) {
    const me = c.id === g.me, r = rngFor(g, 'train', c.id), focus = me ? g.train : r.pick(TRAINING);
    for (const p of c.squad) {
      p.energy = Math.round(clamp(p.energy + 13 + p.a.sta * 0.1 + (focus === 'riposo' ? 8 : focus === 'fisico' ? -4 : 0) + (p.trait === 'instancabile' ? 3 : 0), 10, 100)); p.morale += (60 - p.morale) * 0.09; if (focus === 'riposo') p.morale += 0.6;
      if (p.hurt) { p.hurt--; if (!p.hurt && me) rep.back.push(p.id); if (p.hurt) continue; }
      grow(p, focus, r, me ? rep : null);
    }
  }
  if (g.flags.debt > 0) g.flags.debt--; g.week++; if (g.week % 2 === 0) refreshMarket(g); if (g.week < WEEKS.length) rep.event = drawEvent(g); return rep;
}
export function gate(g) { const p = place(g), d = mine(g).d; return Math.round((d === 1 ? 26 : 15) + (9 - p) * (d === 1 ? 2.4 : 1.5) + (g.flags.fans || 0)); }
function grow(p, focus, r, rep) { // young players learn towards their potential, everybody keeps what he trains
  const room = p.pot - overall(p); if (room <= 0.4) return; const keys = FOCUS[focus], speed = (p.age < 21 ? 0.34 : p.age < 24 ? 0.26 : p.age < 28 ? 0.13 : 0.05) * (p.trait === 'studioso' ? 1.35 : 1) * clamp(room / 7, 0.35, 1.3);
  p.xp += speed * (focus === 'riposo' ? 0.45 : 1) * (p.apps ? 1.15 : 1); if (p.xp < 1) return; p.xp -= 1; const own = p.role === 'GK' ? ['gk', 'gk', 'com', 'pas'] : null;
  for (let i = 0; i < 3; i++) { let k = own ? r.pick(own) : keys.length && i < 2 ? r.pick(keys) : r.pick(['pas', 'dri', 'sho', 'def', 'spd', 'com', 'hea']); if (k === 'gk' && !own) k = 'def'; p.a[k] = Math.min(97, p.a[k] + 1 + (i === 0 ? 1 : 0)); } rep?.grown.push(p.id);
}

// ------------------------------------------------------------ market: free agents who know the area
export function refreshMarket(g) {
  const r = rngFor(g, 'market'), lv = strength(g, g.me); resetNames(Object.values(g.clubs).flatMap((c) => c.squad.map((p) => p.last))); g.market = g.market.filter(() => r.chance(0.35)); const need = ['GK', 'DC', 'DL', 'DR', 'MD', 'MC', 'WL', 'WR', 'ST'];
  while (g.market.length < 8) { const p = makePlayer(r, 'x' + g.next++, r.pick(need), lv + r.range(-6, 5.5)); p.ask = Math.round(price(p) * r.range(0.9, 1.25)); g.market.push(p); }
}
export function buy(g, id) { const p = g.market.find((q) => q.id === id), c = mine(g); if (!p) return 'gone'; if (c.squad.length >= MAX_SQUAD) return 'full'; if (g.cash < p.ask) return 'cash'; g.cash -= p.ask; g.market.splice(g.market.indexOf(p), 1); p.num = freeNumber(c.squad); p.energy = 92; p.morale = 68; delete p.ask; c.squad.push(p); news(g, 'buy', { p: p.last }); return 'ok'; }
export const offer = (p) => Math.round(price(p) * (p.morale < 45 ? 0.7 : 0.82));
export function sell(g, id) { const c = mine(g), p = c.squad.find((q) => q.id === id); if (!p) return 'gone'; if (c.squad.length <= MIN_SQUAD) return 'few'; if (p.role === 'GK' && c.squad.filter((q) => q.role === 'GK').length < 2) return 'keeper'; g.cash += offer(p); c.squad.splice(c.squad.indexOf(p), 1); if (g.lineup) g.lineup = g.lineup.map((q) => (q === id ? null : q)); if (p.cap) captain(g); g.flags.sold++; for (const q of c.squad) q.morale = clamp(q.morale - (p.cap ? 5 : overall(p) > strength(g, g.me) ? 2 : 0), 15, 99); news(g, 'sell', { p: p.last }); return 'ok'; }

// ------------------------------------------------------------ stories
function drawEvent(g) {
  const r = rngFor(g, 'event'); if (g.week < 1 || !r.chance(0.62)) return null; const ok = EVENTS.filter((e) => !g.seen.includes(e.id) && (!e.when || e.when(g, tools(g, r)))); if (!ok.length) return null; const e = r.pick(ok), who = e.who ? e.who(g, tools(g, r)) : null; if (e.who && !who) return null; g.seen.push(e.id); if (g.seen.length > EVENTS.length - 5) g.seen.splice(0, 5); g.event = { id: e.id, who: who?.id ?? null }; return g.event;
}
const tools = (g, r) => ({ r, squad: mine(g).squad, place: place(g), week: weekOf(g), fixture: myFixture(g), derby: (() => { const f = myFixture(g); return !!f && club(f.h).rival === f.a; })() });
/** Applies a choice; returns the visible effects [{k,v}]. */
export function choose(g, i) {
  const e = EVENTS.find((q) => q.id === g.event?.id); if (!e) return null; const c = e.choices[i], who = mine(g).squad.find((p) => p.id === g.event.who), r = rngFor(g, 'choice', e.id), luck = c.odds != null ? r.chance(c.odds) : true, fx = luck ? c.fx : c.bad, out = [];
  for (const [k, v] of Object.entries(fx)) { if (k === 'cash') { const q = Math.max(-g.cash, v); g.cash += q; out.push({ k, v: q }); continue; } if (k === 'morale') for (const p of mine(g).squad) p.morale = clamp(p.morale + v, 15, 99); if (k === 'energy') for (const p of mine(g).squad) p.energy = clamp(p.energy + v, 10, 100); if (k === 'fans') g.flags.fans = clamp((g.flags.fans || 0) + v, -6, 14); if (who) { if (k === 'his') who.morale = clamp(who.morale + v, 15, 99); if (k === 'tired') who.energy = clamp(who.energy + v, 10, 100); if (k === 'learn') { for (const a of ['pas', 'sho', 'dri', 'com']) who.a[a] = Math.min(97, who.a[a] + v); who.pot = Math.max(who.pot, Math.round(overall(who))); } if (k === 'miss') who.ban = Math.max(who.ban, v); }
    if (k === 'youth') { resetNames(Object.values(g.clubs).flatMap((q) => q.squad.map((p) => p.last))); const p = makePlayer(r, 'x' + g.next++, r.pick(['MC', 'WL', 'WR', 'ST', 'DC']), strength(g, g.me) - 6, 17); p.pot = Math.round(overall(p) + 14); p.num = freeNumber(mine(g).squad); mine(g).squad.push(p); out.push({ k, v: p.last }); continue; } out.push({ k, v }); }
  g.event = null; return { luck, fx: out, text: luck ? c.out : c.badOut || c.out, who: who?.last };
}

// ------------------------------------------------------------ the end of the season
export const seasonOver = (g) => g.week >= WEEKS.length;
export function finishSeason(g) {
  if (g.done) return g.summary; const T1 = standings(g, 1), T2 = standings(g, 2), my = mine(g), T = my.d === 1 ? T1 : T2, pos = T.findIndex((r) => r.id === g.me) + 1, up = T2.slice(0, 2).map((r) => r.id), down = T1.slice(-2).map((r) => r.id), cup = g.cup.winner === g.me, top = my.squad.slice().sort((a, b) => b.goals - a.goals)[0], best = my.squad.filter((p) => p.apps > 5).sort((a, b) => b.rating - a.rating)[0];
  const fate = my.d === 1 ? (pos === 1 ? 'champion' : pos > 6 ? 'down' : pos <= g.target ? 'met' : 'stay') : pos <= 2 ? 'up' : pos <= g.target ? 'met' : 'stay', prize = Math.round((my.d === 1 ? 210 : 120) - pos * (my.d === 1 ? 18 : 11) + (pos <= g.target ? 45 : 0) + (cup ? 90 : 0)); g.cash += prize;
  if (fate === 'champion') g.trophies.push({ k: 'league', s: g.season }); if (fate === 'up') g.trophies.push({ k: 'up', s: g.season }); if (cup) g.trophies.push({ k: 'cup', s: g.season });
  g.summary = { season: g.season, d: my.d, pos, pts: T[pos - 1].pts, fate, prize, target: g.target, champion: T1[0].id, second: T2[0].id, up, down, cupWinner: g.cup.winner, cup, scorer: top && { n: top.last, g: top.goals }, best: best && { n: best.last, r: best.rating } }; g.history.push(g.summary); g.done = true; return g.summary;
}
/** Summer: ageing, farewells, the youth team, promotions; then a new calendar. */
export function nextSeason(g) {
  const s = finishSeason(g), gone = [], came = []; g.season++; g.week = 0; const r = rngFor(g, 'summer'); for (const id of s.up) { g.clubs[id].d = 1; g.clubs[id].str += 4; } for (const id of s.down) { g.clubs[id].d = 2; g.clubs[id].str -= 3; } resetNames(Object.values(g.clubs).flatMap((c) => c.squad.map((p) => p.last)));
  for (const c of Object.values(g.clubs)) {
    const me = c.id === g.me; for (const p of c.squad) { p.age++; p.look.age = p.age; if (p.age > 30) for (const k of ['spd', 'sta', 'dri', 'def', 'hea']) p.a[k] = Math.max(8, p.a[k] - r.int(0, p.age > 33 ? 4 : 2)); else if (!me && p.pot > overall(p)) for (const k of ['pas', 'sho', 'dri', 'def', 'gk']) if (p.a[k] > 30) p.a[k] = Math.min(96, p.a[k] + r.int(0, 1)); p.pot = Math.max(Math.round(overall(p)), p.pot - (p.age > 28 ? 1 : 0)); Object.assign(p, { goals: 0, assists: 0, apps: 0, rating: 0, yellow: 0, ban: 0, hurt: 0, energy: 100, morale: 62 }); }
    const old = c.squad.filter((p) => p.age >= 36 || (p.age >= 34 && r.chance(0.35))); for (const p of old) { c.squad.splice(c.squad.indexOf(p), 1); if (me) gone.push(p.last); }
    const lv = c.str + r.range(-1, 1); if (!me) { c.squad.sort((a, b) => overall(b) - overall(a)); for (let i = 0; i < 4 && strength(g, c.id) > c.str + 2.5; i++) c.squad.shift(); // the best move on to bigger towns
      const gap = c.str - strength(g, c.id), n = gap > 1.5 ? 6 : 3; for (let i = 0; i < n; i++) { const p = c.squad[c.squad.length - 1 - i]; if (p && c.squad.length > 13) c.squad.splice(c.squad.indexOf(p), 1); } }
    for (const [role, n] of Object.entries({ GK: 2, DL: 1, DR: 1, DC: 3, MD: 2, MC: 3, WL: 1, WR: 1, ST: 2 })) while (c.squad.filter((p) => p.role === role).length < n) { const p = makePlayer(r, 'y' + g.next++, role, me ? strength(g, c.id) - 7 : lv, me ? r.int(17, 19) : r.int(19, 27)); if (me) { p.pot = Math.min(95, Math.round(overall(p) + r.range(6, 15))); came.push(p.last); } p.num = freeNumber(c.squad); c.squad.push(p); }
    while (c.squad.length < (me ? 18 : 19)) { const p = makePlayer(r, 'y' + g.next++, r.pick(['DC', 'MC', 'WL', 'WR', 'ST']), me ? strength(g, c.id) - 7 : lv - 3, me ? 17 : null); if (me) { p.pot = Math.min(95, Math.round(overall(p) + r.range(7, 16))); came.push(p.last); } p.num = freeNumber(c.squad); c.squad.push(p); }
    if (!me && r.chance(0.25)) c.plan = r.pick(PLAN_IDS); if (!SHAPE_IDS.includes(c.shape)) c.shape = '4-3-3';
  }
  g.lineup = null; captain(g); startSeason(g); return { gone, came };
}
