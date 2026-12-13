/* The party: character progress, Echo instances, stats, levelling. Pure data transforms on the sim state `s`. */
import { SPECIES, CHARS, GROWTH, xpToNext, isRecruitable } from './data/echoes.js';
import { SKILLS } from './data/skills.js';
import { ITEMS } from './data/items.js';
import { hasPerk, anyPerk } from './sim.js';

let uidN = 1;
const newUid = (s) => `e${(s.uid = (s.uid || 0) + 1)}`;
export const MAX_ECHOES = 14;

export function learnSet(speciesId, lv) {
  const sp = SPECIES[speciesId], out = [];
  for (const [l, id] of sp.sk) if (l <= lv && !out.includes(id)) out.push(id);
  return out.slice(-8);
}
export function makeEcho(s, speciesId, lv) {
  const sp = SPECIES[speciesId]; lv = Math.max(1, lv || sp.lv);
  return { uid: newUid(s), sp: speciesId, lv, xp: 0, skills: learnSet(speciesId, lv), inherit: [] };
}
export function ensureParty(s) {
  s.chars = s.chars || {};
  if (!s.chars.you) {
    s.chars.you = { lv: 2, xp: 0, hp: null, sp: null, echo: null };
    const e = makeEcho(s, 'pep_squad', 3); s.roster = [e]; s.chars.you.echo = e.uid;
  }
  for (const id of s.party) if (!s.chars[id]) {
    const lv = Math.max(2, (s.chars.you?.lv || 2) - 1), c = CHARS[id];
    if (!c) continue;
    s.chars[id] = { lv, xp: 0, hp: null, sp: null, echoInst: makeEcho(s, c.echo, Math.max(SPECIES[c.echo].lv - 8, lv + 1)) };
    s.chars[id].echoInst.skills = Array.from(new Set([...learnSet(c.echo, s.chars[id].echoInst.lv), 'strike'])).slice(-8);
  }
  if (!s.active) s.active = ['you', ...s.party.filter((i) => i !== 'you').slice(0, 3)];
  s.active = s.active.filter((i) => s.party.includes(i)); if (!s.active.includes('you')) s.active.unshift('you');
  for (const id of s.party) if (id !== 'you' && s.active.length < 4 && !s.active.includes(id)) s.active.push(id);
}
export const echoOf = (s, id) => id === 'you' ? s.roster.find((e) => e.uid === s.chars.you.echo) : s.chars[id]?.echoInst;
const stat = (base, lv) => base * (1 + GROWTH * (lv - 1));

/** Full combat stats of a character: level curve + equipped Echo + weapon + accessory + link perks. */
export function statsOf(s, id) {
  const c = CHARS[id], ch = s.chars[id], lv = ch.lv, e = echoOf(s, id), sp = e ? SPECIES[e.sp] : null;
  const eStat = (k) => (sp ? stat(sp[k], e.lv) * 0.18 : 0);
  const weapon = ITEMS[s.equipped[id]]?.atk || 0, gear = ITEMS[s.gear[id]?.acc] || {};
  let hp = stat(c.hp, lv) + eStat('hp') * 0.5 + (gear.hp || 0), spMax = stat(c.sp, lv) + eStat('sp') * 0.5 + (gear.sp || 0);
  if (anyPerk(s, 'sp10')) spMax += 10; if (anyPerk(s, 'sp10b')) spMax += 10;
  const evo = id !== 'you' && hasPerk(s, id, 'evolve') ? 1.15 : 1;
  const st = { hpMax: Math.round(hp * evo), spMax: Math.round(spMax * evo), pw: stat(c.pw, lv) * evo + eStat('pw') + weapon * 0.6, wi: stat(c.wi, lv) * evo + eStat('wi'), gr: stat(c.gr, lv) * evo + eStat('gr') + (gear.def || 0), sd: stat(c.sd, lv) + eStat('sd') + (gear.spd || 0) + (id === 'amara' && hasPerk(s, 'amara', 'swift') ? 3 : 0), luck: gear.luck || 0 };
  const sk = ['strike', ...(e ? e.skills.filter((k) => k !== 'strike') : [])].filter((k, i, a) => SKILLS[k] && a.indexOf(k) === i);
  if (id !== 'you' && hasPerk(s, id, 'evolve') && !sk.includes('rallycry') && c.echo === 'sir_rally') sk.push('rallycry');
  return { ...st, aff: sp ? sp.aff : { w: [], r: [], n: [], d: [], p: [] }, skills: sk, echoName: sp?.id, model: sp?.model, lv };
}
export function healAll(s) { for (const id of s.party) { const ch = s.chars[id]; if (!ch) continue; const st = statsOf(s, id); ch.hp = st.hpMax; ch.sp = st.spMax; } }
export function currentHP(s, id) { const ch = s.chars[id], st = statsOf(s, id); if (ch.hp == null) ch.hp = st.hpMax; if (ch.sp == null) ch.sp = st.spMax; ch.hp = Math.min(ch.hp, st.hpMax); ch.sp = Math.min(ch.sp, st.spMax); return { hp: ch.hp, sp: ch.sp, st }; }

/** Give XP to the active party (half to the bench). Returns events: { t:'lvl', id, lv, learned[] }. */
export function grantXp(s, amount, out = []) {
  for (const id of s.party) {
    const ch = s.chars[id]; if (!ch) continue;
    const share = s.active.includes(id) ? amount : Math.ceil(amount * 0.5);
    ch.xp += share;
    while (ch.xp >= xpToNext(ch.lv) && ch.lv < 60) {
      ch.xp -= xpToNext(ch.lv); ch.lv++;
      const st = statsOf(s, id); ch.hp = Math.min(st.hpMax, (ch.hp ?? st.hpMax) + 10); out.push({ t: 'lvl', id, lv: ch.lv });
    }
    const e = echoOf(s, id);
    if (e) {
      e.xp += Math.ceil(share * 0.8);
      while (e.xp >= xpToNext(e.lv) && e.lv < 70) {
        e.xp -= xpToNext(e.lv); e.lv++;
        const know = learnSet(e.sp, e.lv), fresh = know.filter((k) => !e.skills.includes(k));
        for (const k of fresh) { if (e.skills.length >= 8) e.skills.shift(); e.skills.push(k); }
        out.push({ t: 'echolvl', id, uid: e.uid, sp: e.sp, lv: e.lv, learned: fresh });
      }
    }
  }
  return out;
}
export function recruit(s, speciesId, lv, out = []) {
  const sp = SPECIES[speciesId];
  if (!isRecruitable(sp)) return null;
  if (s.roster.some((e) => e.sp === speciesId)) return null;          // one of each; duplicates become gifts
  if (s.roster.length >= MAX_ECHOES) return null;
  const e = makeEcho(s, speciesId, lv); s.roster.push(e); out.push({ t: 'recruit', sp: speciesId, uid: e.uid }); return e;
}
export function equipEcho(s, uid) { if (s.roster.some((e) => e.uid === uid)) { s.chars.you.echo = uid; return true; } return false; }
export function setActive(s, ids) { const keep = ids.filter((i) => s.party.includes(i)); if (!keep.includes('you')) keep.unshift('you'); s.active = keep.slice(0, 4); }
export function heroLevel(s) { return s.chars?.you?.lv || 2; }

/** Build combatants for a battle from the sim state. */
import { allyFrom, foeFromSpecies, DIFF } from './combat.js';
export function buildAllies(s) {
  ensureParty(s);
  return s.active.map((id) => {
    const cur = currentHP(s, id), a = allyFrom(id, cur.st, cur);
    if (id === 'tank' && hasPerk(s, 'tank', 'endure')) a.endure = true;
    if (id === 'priya' && hasPerk(s, 'priya', 'cheapsp')) a.cheapSp = true;
    if (id === 'raven' && hasPerk(s, 'raven', 'inkcheap')) a.inkCheap = true;
    if (id === 'raven' && hasPerk(s, 'raven', 'darkguard')) { a.aff = { ...a.aff, r: [...new Set([...a.aff.r, 'ink', 'glow'])] }; }
    return a;
  });
}
export function perksOf(s) {
  const p = {};
  for (const k of ['scan', 'hypeplus', 'talk', 'moneyplus', 'cheer', 'snack', 'healplus', 'encoresp', 'cheapitems', 'ambushhype', 'followup']) p[k] = anyPerk(s, k);
  return p;
}
/** Write battle results back: HP/SP, items, XP, recruits, money. Returns events for the UI. */
/** Yearbook pages: how often each Rerun was met and beaten, whether its weakness was scanned and whether it signed. */
/** Average level of the people who are fighting (the daily run scales to it). */
export const avgLevel = (s) => { ensureParty(s); const ids = s.active.length ? s.active : ['you']; return ids.reduce((a, id) => a + (s.chars[id]?.lv || 1), 0) / ids.length; };
export const bookOf = (s) => (s.book = s.book || {});
export const pageOf = (s, id) => { const b = bookOf(s); return (b[id] = b[id] || { seen: 0, def: 0, scan: false, signed: false }); };
export function applyBattle(s, B, rewards, out = []) {
  for (const f of B.foes) { if (!f.spc) continue; const pg = pageOf(s, f.spc); pg.seen++; if (B.done === 'win') pg.def++; if (f.scanned) pg.scan = true; }
  for (const a of B.allies) { const ch = s.chars[a.id]; if (!ch) continue; ch.hp = a.alive ? a.hp : 1; ch.sp = a.sp; }
  for (const [k, n] of Object.entries(B.usedItems)) { s.items[k] = (s.items[k] || 0) - n; if (s.items[k] <= 0) delete s.items[k]; }
  if (B.done === 'win') {
    s.money += rewards.money; out.push({ t: 'money', n: rewards.money });
    for (const it of rewards.items) { s.items[it] = (s.items[it] || 0) + 1; out.push({ t: 'item', id: it, n: 1 }); }
    grantXp(s, Math.round(rewards.xp * DIFF.xp), out);
    for (const r of B.recruited) { pageOf(s, r.sp).signed = true; const e = recruit(s, r.sp, r.lv, out); if (!e) { s.money += 15; out.push({ t: 'money', n: 15 }); } }
    if (anyPerk(s, 'cheer')) for (const id of s.party) { const st = statsOf(s, id), ch = s.chars[id]; ch.sp = Math.min(st.spMax, (ch.sp ?? st.spMax) + 6); }
    if (anyPerk(s, 'snack')) for (const id of s.party) { const st = statsOf(s, id), ch = s.chars[id]; ch.hp = Math.min(st.hpMax, (ch.hp ?? st.hpMax) + Math.round(st.hpMax * 0.08)); }
  }
  s.stamp.battles++;
  return out;
}
export const foeGroup = (group) => group.map((g, i) => foeFromSpecies(g.sp, g.lv, i));
