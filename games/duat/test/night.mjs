/* The route of the automatic player through all twelve hours. It walks, fights, reads the names of the
   serpents, turns mirrors and pushes blocks, through the same doors a person uses. */
import { newJourney, createBot, choose } from './bot.mjs';
import { MECH, TURN } from '../src/sim/mechanics.js';
void MECH; void TURN;

const STOP = new Error('stop');
/* what a player who has come this far on foot usually carries */
const LEVEL = { shore: 1, isfet: 3, wernes: 8, sobek: 12, rosetau: 14, workshop: 17, pyramid: 19, thoth: 21, truths: 23, fire: 25, apep: 26, scales: 27 };
export const arrivedAt = zone => { const n = LEVEL[zone] || 1, f = k => 1 + Math.floor((n + 3 - k) / 4); const o = Object.keys(LEVEL).indexOf(zone); return { stats: { vitality: f(0) + (n > 1 ? 1 : 0), strength: f(1), endurance: f(2), maat: f(3) }, extraFlasks: Math.min(4, Math.floor(o / 2)), equipped: o > 1 ? ['herald_fang'] : [], amulets: o > 1 ? ['herald_fang'] : [] }; };
const NAMED = { wernes: /^Tchetbi$/, sobek: /^Teka-hra$/, rosetau: /^Set-em-Maat-f$/, thoth: /^Ab-ta$/, fire: /^Sethu$/, scales: /^Sebi, Reri$/ };
const KIND = [/clay scarab/, /Let me pass/, /Lead the way/, /Refuse/, /keep the scroll/, /Let it go/, /still be alive/, /Sit down and listen/, /Walk with him/, /Somebody\./, /as a witness/, /Write down/, /change a line/, /Take both wrists/, /Speak it truly/, /Goodbye/, /Not now/];
const CRUEL = [/clay scarab/, /Let me pass/, /Lead the way/, /Take the scroll of/, /Take the scroll\./, /He deserved/, /Give it to me/, /Give me the instrument/, /deserved the sand/, /servant myself/, /they are innocent/, /Put the pen/, /change a line/, /^Walk on/, /Speak it truly/, /Goodbye/, /Not now/];

export function playNight({ seed = 1, mood = 'kind', names = true, altars = 7, scarab = false, sides = true, ulyses = false, finale = 'enter', difficulty = 'classic', state = {}, from = 'shore', until = null, log = false, stats: grow = null, skill = 0.9, journey = null } = {}) {
  const J = journey || newJourney({ seed, zone: from, state: { difficulty, ...(from !== 'shore' ? arrivedAt(from) : {}), ...state } });
  const answers = choose(/ready to be weighed|I am ready/, /Take me to the Hall/, finale === 'secret' ? /lapis scarab/ : /Place my heart/, ...(mood === 'kind' ? KIND : CRUEL));
  const B = createBot(J, { log, skill, prefer: u => { const n = NAMED[J.zone.id], i = n ? u.choices.findIndex(c => n.test(c)) : -1; return i >= 0 ? i : answers(u, J); } });
  const fails = [];
  const must = (what, ok) => { if (!ok && J.mode !== 'ending') { fails.push(`${J.zone.id}: ${what} (at ${J.p.x.toFixed(1)}, ${J.p.z.toFixed(1)}, hp ${J.p.hp | 0})`); if (log) console.log('  FAILED', fails.at(-1)); throw STOP; } return ok; };
  /* a fall sends you back to the brazier: set out again, as anyone would */
  const again = (what, fn, tries = 9) => { for (let i = 0; i < tries; i++) { const d = B.stats.deaths; if (fn()) return true; if (B.stats.deaths === d && i > 2) break; } return must(what, false); };
  const use = (what, x, z, o = {}) => again(what, () => B.use(x, z, { max: 150, ...o }));
  const go = (what, x, z, o = {}) => again(what, () => B.go(x, z, { max: 150, ...o }));
  const flagged = (what, f, x, z, o = {}) => again(what, () => { B.use(x, z, { max: 150, ...o }); return !!J.flag(f); });
  const talk = (id, reach = 2.4) => { const n = J.zone.npcs.find(q => q.id === id); return use(id, n.x, n.z, { reach }); };
  const gate = (id, flag) => { const n = J.zone.npcs.find(q => q.id === id); return flagged(id, flag, n.x, n.z, { reach: 2.6 }); };
  const mech = id => J.mech.find(m => m.id === id);
  const boss = () => { const b = J.zone.boss, br = J.zone.braziers[0]; return again(`boss ${b.type}`, () => { if (J.p.hp < J.p.d.maxHp || J.p.flasks < J.p.d.maxFlasks) B.use(br.x, br.z, { max: 200 }); B.go(b.x, b.trigger.minZ + 1.5, { max: 200, reach: 1.2 }); return B.fightBoss(300); }, 14); };
  const leave = (to, x, z) => again(`exit to ${to}`, () => { B.go(x, z, { max: 200 }); return J.zone.id === to; });
  const mirror = (id, i, a) => again(`${id} mirror ${i}`, () => { const q = mech(id).mir[i]; for (let k = 0; k < 16; k++) { const m = mech(id).mir[i]; if (Math.abs(((m.a - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) < 0.01) return true; if (!B.use(q.x, q.z, { reach: 1.5, key: 'turn' })) return false; } return false; });
  /* one step of a block; if it ends up anywhere else, pull the lever and start over */
  const step = (id, dx, dz) => {
    for (let t = 0; t < 4; t++) {
      const o = J.blocks[id], x = o.x + dx * 2, z = o.z + dz * 2;
      if (!B.go(o.x - dx * 1.6, o.z - dz * 1.6, { reach: 0.95, max: 60 })) continue;
      for (let k = 0; k < 60; k++) { const ax = J.p.x - o.x, az = J.p.z - o.z; if (J.prompt?.key === 'push' && J.prompt.x === o.x && J.prompt.z === o.z && (dx ? Math.abs(ax) > Math.abs(az) : Math.abs(az) > Math.abs(ax))) { J.interact(); B.wait(0.6); return Math.hypot(o.x - x, o.z - z) < 0.1; } B.tick(dx * 0.2, dz * 0.2); }
    }
    return false;
  };
  const pushes = (what, lever, flag, steps) => again(what, () => { if (flag && J.flag(flag)) return true; const all = J.mech.find(m => m.id === lever), moved = all.list.some(o => o.x !== o.x0 || o.z !== o.z0); if (moved) B.use(all.reset.x, all.reset.z, { reach: 1.6, key: 'resetblocks' }); return steps.every(q => step(...q)); }, 14);

  const HOURS = {
    shore() {
      use('brazier', 3.2, 5.5); use('scarab', -18.5, 10); if (names) use('name', 28.6, 11);
      again('the ferry', () => { B.use(1.4, 31.6); if (J.zone.id !== 'shore') return true; const m = mech('skiff'); if (m.at === 1) return true; if (!B.go(0, 36.5, { max: 60 })) return false; if (!m.dir) J.prompt?.key === 'sail' && J.interact(); B.wait(9); return mech('skiff').at === 1; });
      if (sides) use('shard', -24.4, 82.4);
      flagged('Min-Os', 'judged', 0, 90, { reach: 2.6 }); leave('isfet', 0, 103);
    },
    isfet() {
      if (sides) { talk('lovers'); use('shard', -30, 39.4); use('lotus', 38.6, 40.4); } if (names) use('name', 38.8, 27.6);
      use('brazier', 6, 80); if (sides) { talk('farinata'); talk('ugonebu', 2.6); }
      again('boss ammit_herald', () => { if (J.p.hp < J.p.d.maxHp || J.p.flasks < J.p.d.maxFlasks) B.use(6, 80, { max: 200 }); B.go(0, 118, { max: 200 }); return B.fightBoss(300); }, 14);
      leave('wernes', 0, 157);
    },
    wernes() {
      use('brazier', 4.5, 8); if (sides) { talk('gleaner'); use('shard', -25, 53.4); } if (names) use('name', 24.6, 57);
      for (const [i, s] of J.zone.mech.find(m => m.kind === 'lamps').spots.entries()) again(`lamp ${i}`, () => J.flag(`wernes_lamps_${i}`) || J.flag('wernes_lit') || B.use(s.x, s.z));
      use('stele', -15.6, 34); gate('gate_tchetbi', 'named_tchetbi'); leave('sobek', 0, 112);
    },
    sobek() {
      use('brazier', 7, 7); if (names) use('name', -27, 31.6); use('stele', -28.4, 36);
      const up = () => again('the wheel', () => mech('sluice').level >= 1 || (B.use(-6, J.p.z > 49 ? 53 : 13.4, { reach: 1.8 }), B.wait(3), mech('sluice').level >= 1)); up();
      if (sides) { use('shard', 14.4, 32.5); talk('singer'); }
      gate('gate_tekahra', 'named_tekahra'); boss(); leave('rosetau', 0, 122);
    },
    rosetau() {
      use('brazier', 5, 7); use('stele', -19.6, 25.4); if (sides) { talk('teacher'); use('shard', 20, 40.4); } if (names) use('name', -19.6, 56);
      again('the serpent barque', () => { if (J.p.z > 128) return true; if (!B.go(0, 72, { max: 150, reach: 1.6 })) return false; for (let i = 0; i < 90 && !mech('serpent').dir; i++) { if (J.prompt?.key === 'sail') J.interact(); B.tick(); } for (let i = 0; i < 90 && mech('serpent').dir && J.zone.id === 'rosetau'; i++) B.wait(1); return mech('serpent').at === 1 && B.go(0, 133, { max: 30 }); });
      gate('gate_setemmaatf', 'named_setemmaatf'); leave('workshop', 0, 162);
    },
    workshop() {
      use('brazier', 5, 7); if (sides) { talk('refuser'); use('shard', -34.4, 42.4); } if (names) use('name', -34.4, 33);
      again('the moulds', () => { for (const s of mech('m1').list) { if (!s.e?.alive) continue; B.go(s.x + Math.sin(s.yaw) * 2.2, s.z + Math.cos(s.yaw) * 2.2, { reach: 0.8, max: 60 }); for (let i = 0; i < 40 && s.e.alive && J.p.state !== 'dead'; i++) B.wait(0.5); } B.wait(0.2); return !!J.flag('moulds_1'); });
      boss(); leave('pyramid', 0, 118);
    },
    pyramid() {
      const q = Math.PI / 8;
      use('brazier', 5, 5.5); mirror('py1', 0, 6 * q); again('first light', () => { B.wait(1); return J.flag('py_light1'); });
      pushes('the mirror block', 'pb2', 'py_light2', [['mblock', 0, -1], ['mblock', 0, -1], ['mblock', 0, -1]]); mirror('py2', 1, 6 * q); again('second light', () => { B.wait(1); return J.flag('py_light2'); });
      if (sides) { talk('vizier'); use('shard', -12.6, 92.6); } if (names) use('name', 12.4, 92.6);
      pushes('the two weights', 'pb3', 'py_blocks', [...Array(4).fill(['w1', 0, 1]), ['w2', 0, 1], ['w2', 0, 1], ['w2', 1, 0], ['w2', 1, 0]]);
      again('the weights', () => { B.wait(1); return J.flag('py_blocks'); });
      again('the chamber', () => { B.go(0, 113, { max: 90 }); for (let i = 0; i < 60 && !J.flag('clear_king') && J.p.state !== 'dead'; i++) B.wait(1); return J.flag('clear_king'); });
      leave('thoth', 0, 134);
    },
    thoth() {
      use('brazier', 5, 7); use('stele', -30, 31); if (names) use('name', -34.4, 34); if (sides) { talk('thoth'); use('shard', 13.6, 76); }
      gate('gate_abta', 'named_abta'); boss(); leave('truths', 0, 152);
    },
    truths() {
      use('brazier', 5, 5);
      for (const a of J.zone.mech.find(m => m.kind === 'altars').spots.slice(0, altars)) again(`altar ${a.i}`, () => J.state.altars.includes(a.i) || (B.use(a.x, a.z, { key: 'altar', max: 120 }), J.state.altars.includes(a.i)));
      if (ulyses) again('Uly-Ses', () => { if (J.state.bosses.includes('ulyses')) return true; B.use(5, 5, { max: 200 }); B.use(38, 53, { reach: 3.4, max: 200 }); return B.fightBoss(300); }, 14);
      leave('fire', 0, 116);
    },
    fire() {
      use('brazier', 5, 6); use('stele', 30, 41.4); if (sides) for (const k of 'abc') talk(`drowned_${k}`); if (sides) use('shard', 36.6, 50.4);
      gate('gate_sethu', 'named_sethu'); leave('apep', 0, 118);
    },
    apep() {
      use('brazier', 5, 6); again('the barque', () => { if (J.flag('barque_safe')) return true; B.use(9, 34, { reach: 2.4 }); for (let i = 0; i < 150 && !J.flag('barque_safe') && J.p.state !== 'dead'; i++) B.wait(1); return J.flag('barque_safe'); });
      boss(); again('the sun’s boat', () => { B.use(0, 114, { reach: 3, max: 120 }); return J.zone.id === 'scales'; });
    },
    scales() {
      use('brazier', 6, 13); use('stele', 17, 37); if (sides) use('shard', -32.4, 28.4);
      if (scarab) { use('scarab', -32.4, 20); if (!J.state.equipped.includes('heart_scarab_30b')) { J.state.equipped = J.state.equipped.slice(0, 2); J.wear('heart_scarab_30b'); } }
      gate('gate_sebireri', 'named_sebireri');
      again('the scales', () => { B.use(0, 94, { reach: 4.4, max: 120 }); return J.mode === 'weighing' || J.mode === 'ending'; });
      if (J.mode !== 'weighing') return;
      J.afterWeighing();
      const T = J.ui.choices, want = { rowers: J.W.verdict.row, defy: J.W.verdict.defy, accept: J.W.verdict.accept }[finale] || J.W.verdict.enter, i = T.indexOf(want);
      must(`verdict ${J.verdict.outcome} offers ${finale}`, i >= 0);
      J.choose(Math.max(0, i));
      if (finale === 'defy') for (let k = 0; k < 400 && J.mode !== 'ending'; k++) B.wait(1);
    },
  };
  if (grow) Object.assign(J.state.stats, grow), J.refit(true);
  const seen = [], times = {};
  while (J.mode !== 'ending' && !fails.length && seen.length < 13) {
    const id = J.zone.id, t = B.stats.time, d = B.stats.deaths;
    if (id === until || seen.includes(id)) break;
    seen.push(id); try { HOURS[id](); } catch (e) { if (e !== STOP) throw e; } times[id] = { s: Math.round(B.stats.time - t), deaths: B.stats.deaths - d, level: J.level() };
    if (log) console.log(id, times[id], 'heart', J.state.heart.toFixed(2), 'names', J.state.names.length, 'kills', B.stats.kills);
  }
  return { J, B, fails, seen, times, outcome: J.outcome };
}
