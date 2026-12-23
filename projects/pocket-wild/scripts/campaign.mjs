#!/usr/bin/env node
/** A simulated player walks through the whole story using only what a person can do, and prints when each goal is reached.
 *  It exists to find dead ends and slow stretches after changing numbers.   node scripts/campaign.mjs [seed] [favola|normale|inverno] */
import { Sim, DT, newState, xpNext } from '../src/sim/sim.js';
import { World, HOME } from '../src/sim/world.js';
import { OUTLINES } from '../src/data/outlines.js';
import { NODES, RECIPES, BUILDINGS, TECH, GEAR, LAMP } from '../src/data/items.js';
import { PLACES, LUMI, REGIONS } from '../src/data/regions.js';
import { QUESTS } from '../src/data/quests.js';
import { SP } from '../src/data/species.js';

const seed = +process.argv[2] || 1, diff = process.argv[3] || 'normale', W = new World(7), st = newState({ diff });
st.rng = seed * 991;
const s = new Sim(st, W); s.outlines = OUTLINES;
let clock = 0, q0 = -1, said = 0, why = '';
const LIMIT = 9 * 3600, log = (...a) => console.log(`${String(Math.floor(clock / 60)).padStart(4)}′ L${String(s.P.lvl).padStart(2)}`, ...a);
class Stop extends Error {}
const dist = (o) => Math.hypot(o.x - s.P.x, o.z - s.P.z);
const tick = (I = {}) => {
  s.step(DT, I); clock += DT;
  for (const e of s.drain()) { if (e.t === 'faint') log('  svenuto', why, s.boss ? 'contro ' + s.boss.sp : ''); if (e.t === 'raidend') log('  Notte Bianca', e.won ? 'vinta' : 'persa'); if (e.t === 'torn') log('  foglio strappato', e.sp); if (e.t === 'friend') log('  amica:', e.sp, 'pagine rimaste', (s.S.inv.foglio || 0) + (s.S.inv.foglio2 || 0) + (s.S.inv.foglio3 || 0)); }
  if (s.S.quest !== q0) { q0 = s.S.quest; log('→', QUESTS[q0].id, '| squadra', s.S.crew.length, 'lampada', s.S.base.lamp, 'colore', Math.round(s.S.colour), 'idee', s.P.pts); }
  if (process.env.V && QUESTS[q0].id === process.env.V && Math.floor(clock / 20) !== said) { said = Math.floor(clock / 20); log('   ', Math.round(s.P.x), Math.round(s.P.z), s.P.st, why, 'nemico', s.nearestFoe(s.P.x, s.P.z, 9)?.sp, s.mobs.filter((m) => m.st === 'dazed').map((m) => m.sp + Math.round(dist(m)) + ' ' + Math.round(m.t)).join()); }
  if (clock > LIMIT) throw new Stop('tempo scaduto durante: ' + why);
};
const human = () => Math.sin(clock * 3.7 + seed) > -0.72; // attention comes and goes
/** What to press while something is hostile nearby; null when calm. */
const fight = () => {
  const P = s.P, z = s.zones.find((q) => q.side === 'wild' && !q.hit && s.inZone(q, P.x, P.z, 0.4)), I = {};
  if (P.hp < s.maxHp * 0.45 && P.st === 'free') for (const f of ['zuppa', 'pane', 'bacca']) if (s.S.inv[f]) { if (!fight.ate || clock - fight.ate > 1.5) { fight.ate = clock; s.eat(f); } break; }
  if (z && human()) { const ax = z.line ? Math.cos(z.yaw) : P.x - z.x || 0.1, az = z.line ? -Math.sin(z.yaw) : P.z - z.z || 0.1, l = Math.hypot(ax, az) || 1; return { mx: ax / l, mz: az / l, dodge: z.delay - z.t < 0.3 }; }
  let f = s.nearestFoe(P.x, P.z, 9, (m) => m.target); if (!f && s.boss) f = s.boss; if (!f) return null;
  const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz) || 1;
  if (f.st === 'strike' && d < f.reach + 1 && human()) { I.mx = -dx / d; I.mz = -dz / d; I.dodge = f.t < 0.68; } else if (d > f.r + 1.3) { I.mx = dx / d; I.mz = dz / d; } else I.attack = 1;
  I.skill = clock % 3 < 0.1; if (clock % 9 < 0.05 && d < 12) I.throw = 1;
  return I;
};
let stuck = 0, lx = 0, lz = 0, lt = 0, side = 1;
const walk = (o, near = 1.6, max = 240, calm) => {
  const t0 = clock;
  while (dist(o) > near) {
    if (clock - t0 > max) return false;
    if (s.P.st === 'faint') { tick(); continue; }
    if (!calm) { const f = fight(); if (f) { tick(f); continue; } if (drawNear()) continue; }
    if (clock - lt > 1) { stuck = Math.hypot(s.P.x - lx, s.P.z - lz) < 1.5 ? stuck + 1 : 0; if (stuck) side = -side; lx = s.P.x; lz = s.P.z; lt = clock; }
    let a = Math.atan2(o.x - s.P.x, o.z - s.P.z) + (stuck ? side * (0.9 + 0.3 * stuck) : 0);
    // look ahead: go round deep water and steep walls
    for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const x = s.P.x + Math.sin(a + k) * 5, z = s.P.z + Math.cos(a + k) * 5; if (W.sample(x, z) > -0.8) { a += k; break; } }
    tick({ mx: Math.sin(a), mz: Math.cos(a), jump: stuck > 1 });
  }
  return true;
};
const travel = (o) => { // use the lit lights like a person would
  let best = null, bd = dist(o) - 40;
  for (const l of [{ id: 'casa', x: HOME.x, z: HOME.z }, ...LUMI.filter((q) => s.S.lumi[q.id])]) { const d = Math.hypot(l.x - o.x, l.z - o.z); if (d < bd) { bd = d; best = l; } }
  if (best && s.S.base.lamp) { if (s.travel(best.id)) for (let i = 0; i < 30; i++) tick(); }
};
const go = (o, near, max) => { travel(o); return walk(o, near, max); };
const trace = () => { const d = s.draw, n = d.n; for (let i = 0; i <= n && s.draw?.phase === 'trace'; i++) { const q = d.at(i), e = 0.02; for (let k = 0; k < Math.max(1, Math.round(5.2 / DT / n)); k++) tick(k ? {} : { pen: [[q[0] + (s.rng.next() - 0.5) * e, q[1] + (s.rng.next() - 0.5) * e]] }); } for (let i = 0; i < 400 && s.draw; i++) tick(); };
const pages = () => (s.S.inv.foglio || 0) + (s.S.inv.foglio2 || 0) + (s.S.inv.foglio3 || 0);
const drawNear = () => {
  const m = s.mobs.find((q) => q.side === 'wild' && !q.blot && q.st === 'dazed' && dist(q) < 9 && q.t > 2);
  if (!m || (!pages() && m.sp !== 'silenzio')) return false;
  if (!m.boss && (s.S.crew.filter((c) => c.sp === m.sp).length >= 2 || s.S.crew.length > 16)) return false;
  if (dist(m) > m.r + 2) { const dx = m.x - s.P.x, dz = m.z - s.P.z, d = Math.hypot(dx, dz); tick({ mx: dx / d, mz: dz / d }); return true; }
  s.startDraw(m); if (s.draw) trace(); else return false; tick(); best(); return true;
};
const best = () => { // strongest fighter at your side, workers at the base
  const c = [...s.S.crew].filter((q) => q.at === 'team' && (q.hp ?? 1) > 0).sort((a, b) => s.crewStats(b).atk * Math.sqrt(s.crewStats(b).hp) - s.crewStats(a).atk * Math.sqrt(s.crewStats(a).hp))[0];
  if (c && s.S.active !== c.uid) s.summon(c.uid);
  for (const q of s.S.crew) if (q.at !== 'base' && q.uid !== s.S.active && s.base.room()) s.setPlace(q.uid, 'base');
};
const has = (id) => s.S.inv[id] || 0;
const gather = (id, n) => {
  const fail = new Set();
  while (has(id) < n) {
    why = `raccolgo ${id} ${has(id)}/${n}`;
    const tier = s.S.gear.ascia || 0; let b = null, bd = 1e9;
    for (const r of [40, 110, 260, 700]) { W.near(s.P.x, s.P.z, r, (o, d) => { const k = NODES[o.type]; if (!k || !k.drop[id] || (k.tier || 0) > tier || s.gone.has(o.id) || fail.has(o.id)) return; if (W.regionAt(o.x, o.z) === 5 && !s.S.flags.bianco) return; if (d < bd) { bd = d; b = o; } }); if (b) break; }
    if (!b) { log('  nessuna fonte di', id, 'con ascia', tier); throw new Stop('manca ' + id); }
    if (!go(b, (b.r || 0) * (b.s || 1) + 0.9, 90)) { fail.add(b.id); continue; }
    const t0 = clock; s.P.yaw = Math.atan2(b.x - s.P.x, b.z - s.P.z);
    while (!s.gone.has(b.id) && clock - t0 < 14) { const f = fight(); tick(f || { attack: 1 }); if (f && dist(b) > 3) break; }
    if (!s.gone.has(b.id) && clock - t0 >= 14) fail.add(b.id);
    for (let i = 0; i < 12; i++) tick();
  }
};
const learn = (id) => { if (!id || s.S.tech[id]) return; for (const r of TECH[id].req) learn(r); while (s.P.pts < TECH[id].cost) hunt('idee per ' + id); s.learn(id); };
const cost = (c) => { for (let k = 0; k < 4; k++) for (const [id, n] of Object.entries(c)) if (has(id) < n) acquire(id, n); };
const acquire = (id, n) => {
  if (has(id) >= n) return;
  const r = RECIPES[id];
  if (!r) { if (['rame', 'carbone'].includes(id)) gear('ascia', 1); if (['cristallo'].includes(id)) gear('ascia', 2); return gather(id, n); }
  learn(r.tech); const b = station(r.station);
  const times = Math.ceil((n - has(id)) / r.out[id]); why = `preparo ${id}`;
  for (let i = 0; i < times && has(id) < n; i++) {
    cost(r.in); const w = s.base.world(b); go(w, 1.9, 200); s.base.collect(b, true); if (has(id) >= n) break;
    s.base.order(b.id, id, 1); s.base.help(b.id); const t0 = clock; while (clock - t0 < 14 && s.base.helper) tick(); s.base.collect(b, true);
  }
};
const station = (type, n = 1) => {
  while (s.base.countOf(type) < n) {
    learn(BUILDINGS[type].tech); cost(BUILDINGS[type].cost); go(HOME, 6, 300);
    let ok = false;
    for (let r = 4; r < s.base.radius && !ok; r += 1) for (let a = 0; a < 6.28 && !ok; a += 0.4) ok = !!s.base.build(type, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 0);
    if (!ok) throw new Stop('non trovo posto per ' + type);
    log('  costruito', type);
  }
  return s.base.blds.find((b) => b.type === type);
};
const gear = (id, l) => { while ((s.S.gear[id] || 0) < l) { const r = GEAR[id].levels[(s.S.gear[id] || 0) + 1]; learn(r.tech); station('banco'); cost(r.in); go(s.base.world(station('banco')), 2, 200); if (!s.forge(id)) throw new Stop('non riesco a fare ' + id); log('  fatto', id, s.S.gear[id]); } };
/** Go somewhere useful: a page, a chest, or creatures to wash. */
const hunt = (reason) => {
  why = 'cerco ' + reason;
  if (pages() < 2) acquire('foglio', 4);
  if (has('bacca') < 6) gather('bacca', 10);
  const open = REGIONS.findIndex((r) => !s.S.lumi[r.id]), f = W.finds.filter((q) => !s.S.finds[q.id] && !q.lock && !q.buried && !/isola/.test(q.id) && q.region <= open && (q.region < 5 || s.S.flags.bianco) && !hunt.bad.has(q.id)).sort((a, b) => a.region - b.region || dist(a) - dist(b))[0];
  if (f) { if (go(f, 1.6, 200)) { const t = clock; while (!s.S.finds[f.id] && clock - t < 3) tick({ act: 1 }); } if (!s.S.finds[f.id]) hunt.bad.add(f.id); return; }
  const c = REGIONS[Math.max(0, open)].c, a = s.rng.range(0, 6.28), t0 = clock; go({ x: c[0] + Math.cos(a) * 60, z: c[1] + Math.sin(a) * 60 }, 6, 80);
  while (clock - t0 < 60) { const f2 = fight(); if (f2) tick(f2); else if (!drawNear()) { const m = s.mobs.filter((q) => q.side === 'wild' && q.stained && !q.boss && q.st !== 'dazed').sort((p, q) => dist(p) - dist(q))[0]; if (m && dist(m) > m.r + 1.4) walk(m, m.r + 1.4, 15); tick(m ? { attack: 1 } : {}); } }
};
hunt.bad = new Set();
const level = (l) => { while (s.P.lvl < l) hunt('esperienza, livello ' + l); };
const crewLevel = () => Math.max(0, ...s.team.map((c) => c.lvl));
const boss = (id) => {
  const a = PLACES['arena_' + id]; let tries = 0;
  while (!(s.S.bosses[id] || (id === 'bianco' && s.S.flags.fine))) {
    if (tries++ > 8) throw new Stop('il guardiano è troppo forte: ' + id);
    if (tries > 2) level(s.P.lvl + 1);
    if (pages() < 2) acquire('foglio', 4);
    if (has('barattolo') < 4) acquire('barattolo', 6);
    if (s.tech('cucina') && has('zuppa') < 3) acquire('zuppa', 4); else if (has('bacca') < 12) gather('bacca', 16);
    best(); why = 'guardiano ' + id; go(a, 9, 300); s.spawnT = 0; const t0 = clock, f0 = s.n('faints');
    while (clock - t0 < 420 && s.n('faints') === f0 && !(s.S.bosses[id] || s.S.flags.fine)) { const f = fight(); if (f) tick(f); else if (!drawNear()) { if (dist(a) > 10) walk(a, 9, 60); else tick(); } }
    if (s.S.bosses[id]) log('  guardiano libero dopo', Math.round(clock - t0), 's, tentativo', tries);
  }
};
const lume = (id) => { boss(id); const l = LUMI.find((q) => q.id === id); while (!s.S.lumi[id]) { go(l, 2, 300); tick({ act: 1 }); tick(); } };
const lamp = (n) => { while (s.S.base.lamp < n) { const c = LAMP[s.S.base.lamp + 1]; cost(c.in || { legno: 6 }); while (s.S.colour < (c.colour || 0)) { if (has('colore')) s.base.pour(99); else { const k = s.S.colour, t = clock; hunt('colore'); if (clock - t > 0 && s.S.colour === k && clock > LIMIT) return; } } go(HOME, 3, 300); if (s.S.base.lamp) { if (!s.base.upgrade()) cost(c.in); } else s.lightUp(); } };
const friends = (n) => { while (s.n('friends') < n) { const m = s.mobs.find((q) => q.first) || s.mobs.filter((q) => q.side === 'wild' && !q.blot && !q.stained && !q.boss && has(q.d.diet) > 2 && q.d.temper !== 'bold' && s.S.crew.filter((c) => c.sp === q.sp).length < 2).sort((a, b) => dist(a) - dist(b))[0]; if (!m || !pages()) { hunt('amiche'); continue; } why = 'faccio amicizia con ' + m.sp; if (has(m.d.diet) < 2) acquire(m.d.diet, 4); if (!walk(m, m.r + 1.4, 40)) { hunt('amiche'); continue; } const c = s.context(); tick({ act: 1 }); if (s.draw) { trace(); best(); } else if (c?.kind === 'feed') for (let i = 0; i < 90; i++) tick(); } };

const PLAN = {
  cammina: () => go(HOME, 4), legna: () => gather('legno', 6), accendi: () => lamp(1), sassolino: () => friends(1), banco: () => station('banco'), attrezzi: () => { gear('pennello', 1); acquire('foglio', pages() + 2); },
  macchiato: () => hunt('macchie'), due: () => friends(3), cassa: () => { station('cassa'); station('ciotola'); }, ceppaia: () => station('ceppaia'),
  forbice: () => { while (!s.S.crew.some((c) => SP[c.sp].jobs.chop)) hunt('un Forbicervo'); },
  lavoro: () => { while (has('bacca') < 6) gather('bacca', 10); const c = s.S.crew.find((q) => SP[q.sp].jobs.chop); if (!s.base.room()) s.setPlace(s.S.crew.find((q) => q.at === 'base' && q !== c).uid, 'box'); if (c.at !== 'base') { if (s.S.active === c.uid) s.recall(); s.setPlace(c.uid, 'base'); } for (let i = 0; i < 600; i++) tick(fight() || {}); }, orto: () => { const b = station('orto'), t = clock; best(); while (s.n('reaped') < 1) { if (clock - t > 900) throw new Stop('orto fermo'); go(s.base.world(b), 2.6, 100); if (b.s.st === 'ripe') s.base.harvestBy(b); else s.base.tend(b.id); for (let i = 0; i < 60; i++) tick(fight() || {}); } },
  sella: () => { gear('sella', 1); while (!s.n('rides')) { const c = s.S.crew.find((q) => SP[q.sp].ride?.type === 'ground'); if (!c) { hunt('una creatura da cavalcare'); continue; } s.setPlace(c.uid, 'team'); s.summon(c.uid); for (let i = 0; i < 60; i++) tick(); if (s.ally) walk(s.ally, 1.2, 10); tick({ act: 1 }); if (s.P.mount) tick({ act: 1 }); } best(); },
  boss1: () => { station('cuccia', 2); gear('ascia', 1); level(4); boss('pastello'); }, lume1: () => lume('pastello'), lampada2: () => lamp(2),
  lume2: () => { station('campana'); gear('cappotto', 1); level(8); lume('carta'); }, notte: () => { why = 'aspetto la notte'; go(HOME, 6); for (let i = 0; i < 300; i++) tick(fight() || {}); },
  lume3: () => { gear('pennello', 2); level(11); lume('acquerello'); }, catena: () => { while (s.n('made_lingotto') < 6) acquire('lingotto', has('lingotto') + 1); },
  lume4: () => { lamp(3); level(15); lume('terracotta'); }, lume5: () => { gear('pennello', 3); level(20); lume('carboncino'); },
  freddo: () => gear('cappotto', 2), porta: () => { while (s.P.lvl < 24 && !s.S.flags.fine) hunt('esperienza'); if (!s.S.flags.fine) boss('bianco'); }, soglia: () => { go({ x: PLACES.arena_bianco.x, z: PLACES.arena_bianco.z - 13 }, 1.8); s.S.flags.epilogo = 1; tick(); }
};
try {
  while (QUESTS[s.S.quest].id !== 'dopo') { const id = QUESTS[s.S.quest].id; why = id; const t = clock; PLAN[id](); if (s.S.inv.colore) s.base.pour(99); best(); while (clock - t < 3) tick(fight() || {}); }
  log('FINE. giorni', s.day, 'svenimenti', s.n('faints'), 'amiche', s.n('friends'), 'pagine', s.n('pages'), 'xp al prossimo', xpNext(s.P.lvl));
} catch (e) { if (!(e instanceof Stop)) throw e; log('FERMO:', e.message, '| missione', QUESTS[s.S.quest].id, 'pos', Math.round(s.P.x), Math.round(s.P.z)); process.exitCode = 1; }
