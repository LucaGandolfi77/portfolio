/* Simulation core: the calendar loop, activities, social links, exams, story beats. No DOM, no rendering. */
import { makeRng } from './rng.js';
import * as CAL from './calendar.js';
import { STAT_IDS, statLevel, emptyStats } from './data/stats.js';
import { ITEMS, startItems } from './data/items.js';
import { JOBS, CLUBS, FREETIME } from './data/activities.js';
import { LINKS, THRESH, LINK_SCENES } from './data/cast.js';
import { CHATS } from './data/chats.js';
import { BEATS } from './data/beats.js';
import { QUIZ } from './data/quiz.js';
import { DUNGEONS } from './data/dungeons.js';
import { nextDig } from './data/clues.js';

export const VERSION = 1;
export const SLOT_RANK = { morning: 0, after: 1, afternoon: 1, evening: 2 };

export function newGame(name = 'Alex', seed = (Date.now() & 0xffffff)) {
  return {
    v: VERSION, name: String(name).slice(0, 12) || 'Alex', seed, day: 0, slotIdx: 0, started: false, phase: 'start',
    money: 60, stats: emptyStats(), links: {}, club: null, flags: {}, items: startItems(), done: {},
    prep: 0, examScores: [], detention: false, over: null, log: [], rngN: 0, settings: {},
    dungeon: { unlocked: {}, floors: {}, cleared: {}, deepest: {} }, party: ['you'], roster: [], gear: { you: {}, tank: {}, priya: {}, raven: {}, amara: {} },
    equipped: { you: 'deck1', tank: 'helmet1', priya: 'pointer1', raven: 'spray1', amara: 'ball1' },
    stamp: { quiz: 0, quizOk: 0, hangouts: 0, jobs: 0, battles: 0 },
  };
}

/** What survives into a Second Year: half of every stat, the yearbook, the gear, some cash. */
export function legacyOf(s) {
  const keep = {}; for (const [k, v] of Object.entries(s.items)) if (ITEMS[k]?.kind === 'gear' || (ITEMS[k]?.kind === 'prop' && !/1$/.test(k))) keep[k] = v;
  return { name: s.name, plus: (s.plus || 0) + 1, stats: Object.fromEntries(Object.entries(s.stats).map(([k, v]) => [k, Math.floor(v * 0.5)])), book: JSON.parse(JSON.stringify(s.book || {})), gear: keep, ending: s.over?.ending || null };
}
export function newGamePlus(legacy, seed = (Date.now() & 0xffffff)) {
  const g = newGame(legacy.name, seed); g.plus = legacy.plus; g.money = 150; g.book = JSON.parse(JSON.stringify(legacy.book || {}));
  for (const k of Object.keys(g.stats)) g.stats[k] = legacy.stats?.[k] || 0;
  for (const [k, n] of Object.entries(legacy.gear || {})) g.items[k] = n;
  return g;
}
export const rngOf = (s) => { const r = makeRng(s.seed + s.day * 7919 + s.slotIdx * 31); return r; };
export const infoOf = (s) => CAL.info(s.day, s.seed);
export const slotOf = (s) => infoOf(s).slots[Math.min(s.slotIdx, infoOf(s).slots.length - 1)];
export const statLv = (s, id) => statLevel(s.stats[id]);
export const hasPerk = (s, who, perk) => { const l = s.links[who]; if (!l) return false; const p = LINKS[who]?.perks || {}; for (let r = 2; r <= l.rank; r++) if (p[r] === perk) return true; return false; };
export const anyPerk = (s, perk) => Object.keys(LINKS).some((w) => hasPerk(s, w, perk));

/* ---------- applying effects ---------- */
export function addStat(s, id, n, out) {
  const before = statLevel(s.stats[id]); s.stats[id] += n;
  const after = statLevel(s.stats[id]);
  out?.push({ t: 'stat', id, n, lvUp: after > before ? after : 0 });
}
export function addMoney(s, n, out) { s.money = Math.max(0, s.money + n); if (n) out?.push({ t: 'money', n }); }
export function addItem(s, id, n = 1, out) { s.items[id] = (s.items[id] || 0) + n; if (s.items[id] <= 0) delete s.items[id]; if (n > 0) out?.push({ t: 'item', id, n }); }
export function meet(s, id, out) { if (!s.links[id]) { s.links[id] = { pts: 0, rank: 1, last: -9, hung: 0 }; out?.push({ t: 'meet', id }); } }
export function join(s, id, out) { if (!s.party.includes(id)) { s.party.push(id); out?.push({ t: 'join', id }); } if (!s.links[id] && LINKS[id]) meet(s, id, out); }
export function applyEffects(s, fx = [], out = []) {
  for (const f of fx) {
    if (f.flag) s.flags[f.flag] = true;
    if (f.stat) for (const [k, n] of Object.entries(f.stat)) addStat(s, k, n, out);
    if (f.money) addMoney(s, f.money, out);
    if (f.item) addItem(s, f.item, f.n || 1, out);
    if (f.meet) meet(s, f.meet, out);
    if (f.join) join(s, f.join, out);
    if (f.unlock) { s.dungeon.unlocked[f.unlock] = true; out.push({ t: 'unlock', id: f.unlock }); }
    if (f.go) out.push({ t: 'go', id: f.go });
    if (f.link) for (const [id, n] of Object.entries(f.link)) if (s.links[id]) { s.links[id].pts = Math.min(40, s.links[id].pts + n); out.push({ t: 'link', id, n }); }
    if (f.skip) skipTo(s, f.skip, out);
    if (f.finish) { s.over = { reason: 'end', ending: endingOf(s) }; out.push({ t: 'end' }); }
  }
  return out;
}

/** Jump the clock to the morning of a later date (winter break). Weekly pocket money is paid for the Sundays skipped. */
export function skipTo(s, iso, out = []) {
  const to = CAL.dayOfISO(iso); if (to <= s.day) return;
  let sundays = 0; for (let d = s.day + 1; d <= to; d++) if (CAL.info(d, s.seed).dow === 0) sundays++;
  s.day = to; s.slotIdx = 0; s.phase = 'start'; s.detention = false; addMoney(s, sundays * 20, out); out.push({ t: 'skip', day: to });
}
export const ALLY_BONDS = ['tank', 'priya', 'raven', 'amara', 'bea', 'abe', 'ortega'];
/** Bonds at rank 4 or more, and the ending they earn: 'true' (signed by everyone) needs the Bell Tower cleared and four such bonds. */
export const bondsOf = (s, min = 4) => ALLY_BONDS.filter((id) => (s.links[id]?.rank || 0) >= min);
export const endingOf = (s) => (s.flags.tower_boss && bondsOf(s).length >= 4 ? 'true' : bondsOf(s, 3).length < 2 ? 'quiet' : 'grad');

/* ---------- links ---------- */
export function linkInfo(s, id) {
  const l = s.links[id]; if (!l) return null;
  const def = LINKS[id], next = l.rank + 1;
  const need = THRESH[next] ?? Infinity, req = def.reqs[next] || {};
  const reqMet = Object.entries(req).every(([k, v]) => statLevel(s.stats[k]) >= v);
  const maxed = l.rank >= 5;
  return { id, rank: l.rank, pts: l.pts, need, req, reqMet, ready: !maxed && l.pts >= need && reqMet, maxed, blockedByStat: !maxed && l.pts >= need && !reqMet };
}
export function linkAvailable(s, id) {
  const l = s.links[id], def = LINKS[id], inf = infoOf(s);
  if (!l || !def) return false;
  if (l.last === s.day && l.lastSlot === s.slotIdx) return false;
  return def.days.includes(inf.dow) && def.slots.includes(slotOf(s));
}
export function hangoutScene(s, id, rng = rngOf(s)) {
  const li = linkInfo(s, id);
  if (li.ready) { const sc = LINK_SCENES[id][li.rank + 1]; return { kind: 'rank', id, rank: li.rank + 1, title: sc.title, lines: sc.lines, base: 2 }; }
  const pool = CHATS[id] || [];
  const chat = pool.length ? pool[(s.links[id].hung + rng.int(0, 5)) % pool.length] : { lines: [['', '...']], c: [] };
  const lines = chat.lines.slice(); if (chat.c.length) lines.push({ c: chat.c });
  return { kind: 'chat', id, title: '', lines, base: 2 };
}
/** Call when the player finishes a hangout scene. pts = sum of choice points. gift = optional item id given. */
export function finishHangout(s, scene, pts = 0, gift = null, out = []) {
  const l = s.links[scene.id], def = LINKS[scene.id];
  let n = scene.base + pts;
  if (gift && ITEMS[gift]?.kind === 'gift' && (s.items[gift] || 0) > 0) { addItem(s, gift, -1); n += ITEMS[gift].likes.includes(scene.id) ? 3 : 1; }
  if (s.flags['bonus_' + scene.id]) n += 0;
  l.pts = Math.min(40, l.pts + n); l.last = s.day; l.lastSlot = s.slotIdx; l.hung++;
  s.stamp.hangouts++;
  out.push({ t: 'link', id: scene.id, n });
  if (scene.kind === 'rank') {
    l.rank = scene.rank; out.push({ t: 'rank', id: scene.id, rank: l.rank, perk: def.perks[l.rank] });
    addStat(s, def.stat, 1, out);
  } else addStat(s, def.stat, 1, out);
  return out;
}

/* ---------- activities ---------- */
const meetsReq = (s, req = {}) => Object.entries(req).every(([k, v]) => statLevel(s.stats[k]) >= v);
export function availableActivities(s, today = null) {
  const inf = infoOf(s), slot = slotOf(s), list = [];
  if (s.over) return list;
  const add = (id, kind, loc, ok, why, extra = {}) => list.push({ id, kind, loc, ok, why, ...extra });
  // Afterhours: any unlocked dungeon
  for (const [id, d] of Object.entries(DUNGEONS)) {
    if (!s.dungeon.unlocked[id] && !s.flags[d.openFlag]) continue;
    if (!s.dungeon.unlocked[id]) s.dungeon.unlocked[id] = true;
    if (id === 'hall' && !s.flags.gym_done) continue;
    if (d.soft && !s.flags[d.bossFlag] && CAL.isoOfDay(s.day) > d.deadline) continue;      // a side place that has closed
    if (id === 'daily' && today && s.daily?.won && s.daily.date === today) continue;     // today's reward is already collected
    add('dungeon:' + id, 'dungeon', 'school', true, '', { dungeon: id, deadline: d.deadline, cleared: !!s.dungeon.cleared[id] });
  }
  for (const [id, j] of Object.entries(JOBS)) {
    if (!j.slots.includes(slot)) continue;
    if (j.months && !j.months.includes(inf.month)) continue;
    const dayOk = j.days.includes(inf.dow), reqOk = meetsReq(s, j.req);
    add('job:' + id, 'job', j.loc, dayOk && reqOk, !dayOk ? 'day' : !reqOk ? 'stat' : '', { pay: j.pay, gains: j.stats });
  }
  if (s.club && inf.school && slot === 'after') {
    const c = CLUBS[s.club];
    const rainOut = c.outdoor && inf.weather === 'rain';
    add('club:' + s.club, 'club', 'school', c.days.includes(inf.dow) && !rainOut, !c.days.includes(inf.dow) ? 'day' : rainOut ? 'rain' : '', { gains: c.stats });
  }
  for (const [id, a] of Object.entries(FREETIME)) {
    if (!a.slots.includes(slot)) continue;
    if (a.weekendOnly && !inf.weekend) continue;
    if (a.needs && !s.flags[a.needs]) continue;
    if (a.game === 'clue' && !nextDig(s)) continue;
    const afford = (a.cost || 0) <= s.money, rain = a.noRain && inf.weather === 'rain';
    add('free:' + id, 'free', a.loc, afford && !rain, !afford ? 'money' : rain ? 'rain' : '', { gains: a.stats, cost: a.cost || 0 });
  }
  for (const id of Object.keys(s.links)) {
    if (!LINKS[id]) continue;
    const here = linkAvailable(s, id); if (!here) continue;
    const li = linkInfo(s, id);
    add('link:' + id, 'link', id === 'abe' ? 'school' : id === 'amara' ? 'diner' : 'school', true, '', { who: id, ready: li.ready, rank: li.rank });
  }
  if (!s.club && inf.school && slot === 'after') add('clubs:join', 'clubs', 'school', true, '');
  if (s.flags.boiler && (slot === 'evening' || slot === 'after')) add('remix', 'remix', 'school', true, '');
  return list;
}

export function perform(s, actId, out = [], rng = rngOf(s)) {
  const inf = infoOf(s), [kind, arg] = actId.split(':');
  const gain = (st) => { for (const [k, n] of Object.entries(st || {})) addStat(s, k, n, out); };
  if (kind === 'job') {
    const j = JOBS[arg]; addMoney(s, j.pay + (s.flags.job_bonus ? 4 : 0) + (anyPerk(s, 'moneyplus') ? 6 : 0), out); gain(j.stats); s.stamp.jobs++;
    return { text: 'job.' + arg, out };
  }
  if (kind === 'club') {
    const c = CLUBS[s.club]; gain(c.stats);
    if (c.link && s.links[c.link]) { s.links[c.link].pts = Math.min(40, s.links[c.link].pts + 1); out.push({ t: 'link', id: c.link, n: 1 }); }
    return { text: 'club.' + s.club, out };
  }
  if (kind === 'free') {
    const a = FREETIME[arg];
    if (a.cost) addMoney(s, -a.cost, out);
    gain(a.stats); if (a.prep) s.prep = Math.min(12, s.prep + a.prep);
    if (a.heal) out.push({ t: 'heal' });
    if (arg === 'thrift' && rng.chance(0.35)) addItem(s, rng.pick(['bracelet', 'mixtape', 'sticker']), 1, out);
    return { text: 'free.' + arg, out };
  }
  void inf; return { text: '', out };
}
/** What a rhythm session pays. kind: 'band' (club practice), 'busk' (street gig for tips) or 'gig' (Battle of the Bands, returns { won }). */
const GM = { S: 3, A: 2, B: 1.5, C: 1, D: 0.5 };
export function rhythmReward(s, kind, res, out = []) {
  const m = GM[res.grade] ?? 1, g = res.grade, won = g === 'S' || g === 'A' || g === 'B';
  if (kind === 'band') { addStat(s, 'charm', Math.max(1, Math.round(m * 1.5)), out); addStat(s, 'cool', Math.max(1, Math.round(m * 1.5)), out); }
  else if (kind === 'busk') { addMoney(s, Math.round(8 + m * 9), out); addStat(s, 'cool', Math.max(1, Math.round(m)), out); if (m >= 2) addStat(s, 'charm', 1, out); }
  else if (kind === 'gig') {
    if (won) { addStat(s, 'charm', 3, out); addStat(s, 'cool', 3, out); addMoney(s, g === 'B' ? 70 : 120, out); addItem(s, 'headphones', 1, out); s.flags.gig_won = true; }
    else { addStat(s, 'charm', 1, out); addStat(s, 'cool', 1, out); addMoney(s, 25, out); }
    s.flags.gig_done = g; for (const id of ['bea', 'raven', 'amara']) if (s.links[id]) { s.links[id].pts = Math.min(40, s.links[id].pts + (won ? 3 : 1)); out.push({ t: 'link', id, n: won ? 3 : 1 }); }
  }
  s.stamp.gigs = (s.stamp.gigs || 0) + 1; s.flags['best_' + kind] = [..."DCBAS"].indexOf(g) > [..."DCBAS"].indexOf(s.flags['best_' + kind] || 'D') ? g : (s.flags['best_' + kind] || g);
  return { won, grade: g };
}
export function joinClub(s, id) { if (CLUBS[id] && meetsReq(s, CLUBS[id].req)) { s.club = id; return true; } return false; }

/* ---------- classes and exams ---------- */
export function classQuestion(s, rng = rngOf(s)) {
  const q = rng.pick(QUIZ); const idx = [0, 1, 2]; const order = rng.shuffle(idx);
  return { q: q.q, subject: q.s, options: order.map((i) => q.a[i]), ok: order.indexOf(q.ok), reward: 2 };
}
export function examQuestions(s, rng = rngOf(s)) {
  const pool = rng.shuffle(QUIZ).slice(0, 3);
  let hints = Math.min(3, Math.floor(s.prep / 3));
  return pool.map((q) => {
    const order = rng.shuffle([0, 1, 2]); const ok = order.indexOf(q.ok);
    const o = { q: q.q, options: order.map((i) => q.a[i]), ok, hide: null };
    if (hints > 0) { const wrong = [0, 1, 2].filter((i) => i !== ok); o.hide = rng.pick(wrong); hints--; }
    return o;
  });
}
export function finishExam(s, correct, out = []) {
  const score = correct * 30 + statLevel(s.stats.smarts) * 4 + 4;
  s.examScores.push(score);
  const kind = infoOf(s).exam;
  const last = !CAL.info(s.day + 1, s.seed).exam;
  let result = null;
  if (last) {
    const avg = Math.round(s.examScores.reduce((a, b) => a + b, 0) / s.examScores.length);
    result = { avg, grade: avg >= 88 ? 'A' : avg >= 68 ? 'B' : avg >= 48 ? 'C' : 'D' };
    if (result.grade === 'A') { addStat(s, 'smarts', 5, out); addMoney(s, 60, out); addStat(s, 'charm', 2, out); }
    else if (result.grade === 'B') { addStat(s, 'smarts', 3, out); addMoney(s, 30, out); }
    else if (result.grade === 'C') addStat(s, 'smarts', 1, out);
    else s.detention = true;
    if (kind === 'midterm') s.flags.midterm_done = true;
    s.flags['exam_' + kind] = result.grade; s.examScores = []; s.prep = Math.max(0, s.prep - 6);
  }
  return { score, result, out };
}
export function classCorrect(s, out = []) { s.stamp.quiz++; s.stamp.quizOk++; addStat(s, 'smarts', 2, out); }

/* ---------- story beats ---------- */
export function pendingBeat(s) {
  const inf = infoOf(s), slot = slotOf(s), rank = SLOT_RANK[slot] ?? 1;
  for (const b of BEATS) {
    if (b.id in s.done) continue;   // the stored value is the day it fired (0 is a valid day)
    const bd = CAL.dayOfISO(b.date);
    if (s.day < bd) continue;
    if (b.when && !b.when(s)) continue;
    if (b.slot === 'start') { if (s.phase === 'start') return b; else if (s.day > bd) return b; continue; }
    if (s.phase === 'start') continue;
    const br = b.slot === 'any' ? 0 : SLOT_RANK[b.slot];
    if (s.day > bd || br <= rank || b.slot === 'any') { if (inf.slots.includes(slot) || true) return b; }
  }
  return null;
}
export function completeBeat(s, b, out = []) { s.done[b.id] = s.day; applyEffects(s, b.fx, out); return out; }

/* ---------- clock ---------- */
function deadlineCheck(s) {
  const today = CAL.isoOfDay(s.day);
  for (const [id, d] of Object.entries(DUNGEONS)) {
    if (!d.deadline || !s.flags[d.openFlag] || !d.bossFlag) continue;
    if (d.soft) { if (!s.flags[d.bossFlag] && today > d.deadline) s.flags[id + '_missed'] = true; continue; }
    if (!s.flags[d.bossFlag] && today > d.deadline) { s.over = { reason: 'deadline', dungeon: id }; return true; }
  }
  return false;
}
/** Move the clock one slot forward. Returns events: {t:'newday'} etc. */
export function advance(s, out = []) {
  const inf = infoOf(s);
  s.phase = 'slot';
  if (s.slotIdx + 1 < inf.slots.length) { s.slotIdx++; return out; }
  // end of day
  s.slotIdx = 0; s.day++; s.phase = 'start';
  out.push({ t: 'sleep' });
  if (s.day >= CAL.CAMPAIGN_DAYS) { s.over = { reason: 'end' }; out.push({ t: 'end' }); return out; }
  const ni = infoOf(s);
  if (ni.dow === 0 && !ni.holiday?.kind?.startsWith?.('x')) { addMoney(s, 20, out); }
  if (s.detention && ni.school) { s.detention = false; s.slotIdx = 1; out.push({ t: 'detention' }); }
  if (deadlineCheck(s)) out.push({ t: 'over' });
  out.push({ t: 'newday', day: s.day });
  return out;
}
export function startDay(s) { s.phase = 'slot'; s.started = true; }
export const isOver = (s) => !!s.over;

export function shopPrice(s, id) { const p = ITEMS[id].price; return Math.max(1, Math.round(p * (hasPerk(s, 'bea', 'discount') ? 0.9 : 1))); }
export function buy(s, id) { const p = shopPrice(s, id); if (!ITEMS[id] || s.money < p) return false; s.money -= p; addItem(s, id, 1); return true; }
export function equipOwned(s, who) { return Object.keys(s.items).filter((i) => ITEMS[i]?.kind === 'prop' && ITEMS[i].who === who); }
export function equip(s, who, item) { if (s.items[item] && ITEMS[item]?.who === who) { s.equipped[who] = item; return true; } return false; }
export function equipGear(s, who, item) { if (!item) { delete s.gear[who].acc; return true; } if (s.items[item] && ITEMS[item].kind === 'gear') { s.gear[who].acc = item; return true; } return false; }
export { STAT_IDS };
