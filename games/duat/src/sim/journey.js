/* The adventure itself, without a screen: hours, souls, braziers, gates, mechanics, bosses, death,
   the Weighing and its endings. The game draws it and the tests play it, both through the same few
   doors: step(), act(), interact(), choose(), close(). Everything worth a sound, a word or a spark is
   pushed to J.ev; whoever draws reads it after each step. */
import { createPlayer, setDerived, press, updatePlayer, createEnemy, updateEnemy, coordinateEnemies, updateProjectiles, pickLockTarget, hurt, ngDef, RULES, WEAPONS, moveOf, wrap, angleTo, dist } from './combat.js';
import { derive, levelOf, levelCost, levelUp } from './stats.js';
import { addDeed, tier, weigh } from './heart.js';
import { entryNode, textOf, choicesOf, check } from './dialogue.js';
import { newState } from './save.js';
import { groundAt, floorAt, inRect, depthAt, DEEP } from './world.js';
import { MECH } from './mechanics.js';
import { buildWorld } from '../world/kit.js';

export const NAMES = 8;                 // lost names to give back
export const SHARDS_PER_FLASK = 2;
const DT = 1 / 60;

export function createJourney({ W, state, secrets, rng, zones, brazierZone, settings = {}, save = () => {} }) {
  const amulets = W.amulets;
  for (const [k, v] of Object.entries(W.enemies)) v.id = k;

  const J = {
    W, state, secrets, rng, settings, ev: [], enemies: [], npcs: [], mech: [], blocks: {},
    zone: null, world: null, p: null, ui: null, boss: null, prompt: null, mode: 'play', time: 0, tip: null,
    talkStreak: { at: null, n: 0 }, dead: 0, safe: { x: 0, z: 0, y: 0 }, barge: null, dropped: null,
  };
  const emit = (type, o = {}) => J.ev.push({ type, ...o });
  const toast = (key, vars, long) => emit('toast', { key, vars, long });
  const persist = () => save(J.state, J.secrets);
  J.persist = persist;

  /* ---------------------------------------------------------------- facts */
  J.derived = () => derive(J.state, amulets);
  J.tier = () => tier(J.state.heart + J.derived().heartAdjust);
  J.flag = f => (f ? J.state.flags[f] : undefined);
  J.setFlag = (f, v = true) => { if (f) { J.state.flags[f] = v; refreshWhen(); } };
  const ctx = (at = null) => ({ state: J.state, secrets: J.secrets, at });
  J.when = c => check(c, ctx());
  J.rules = () => RULES[J.state.difficulty] || RULES.classic;
  const refit = (refill = false) => {
    const p = J.p;
    setDerived(p, J.derived(), refill);
    p.spell = J.state.spell; p.weapon = J.state.weapon; p.rules = J.rules();
  };
  J.refit = refit;

  /* ---------------------------------------------------------------- hours */
  J.gateOpen = g => {
    const s = J.state;
    if (g.flag) return !!s.flags[g.flag];
    if (g.minAltars) return s.altars.length >= g.minAltars;
    if (g.boss) return s.bosses.includes(g.boss);
    if (g.group) return !!s.flags[`clear_${g.group}`];
    if (g.arena) return !(J.boss && J.boss.isBoss);
    return true;
  };
  /* floors, walls and pieces that exist only when something is true: when: { flag } */
  function refreshWhen() {
    if (!J.zone) return;
    J.zone.floors.forEach((f, i) => { if (f.when) J.world.floors[i].off = !J.when(f.when); });
    J.zone.walls.forEach((f, i) => { if (f.when) J.world.boxes[i].off = !J.when(f.when); });
  }

  J.load = (id, at = null) => {
    const s = J.state, z = zones[id];
    J.zone = z; s.zone = id;
    J.enemies = []; J.boss = null; J.blocks = {}; J.mech = []; J.barge = null;
    const open = {};
    for (const g of z.gates) open[g.id] = J.gateOpen(g);
    J.world = buildWorld(z, open);
    refreshWhen();
    const b = z.braziers.find(q => q.id === at);
    const sp = b ? { x: b.sx ?? b.x - 1.5, z: b.sz ?? b.z - 1.5, yaw: b.yaw ?? 0 } : z.spawn;
    if (!J.p) J.p = createPlayer(J.derived(), sp.x, sp.z, sp.yaw);
    const p = J.p;
    refit(true);
    Object.assign(p, { x: sp.x, z: sp.z, yaw: sp.yaw, state: 'idle', t: 0, lock: null, buffer: null, slow: 1, hidden: false, sink: 0, move: null });
    J.npcs = z.npcs.map(n => ({ ...n, gone: false }));
    spawnAll();
    /* decks wait on the side you are on */
    J.spawnSide = m => (Math.hypot(p.x - m.to.x, p.z - m.to.z) < Math.hypot(p.x - m.from.x, p.z - m.from.z) ? 1 : 0);
    for (const def of z.mech) { const m = { ...def }; J.mech.push(m); MECH[m.kind].init(J, m); }
    p.y = groundAt(J.world, p.x, p.z) ?? 0;
    J.safe = { x: p.x, z: p.z, y: p.y };
    J.tip = null; J.mode = 'play'; J.dead = 0;
    emit('zone', { id, at });
  };

  J.spawn = (s, { aggro = false, object = false } = {}) => {
    const base = W.enemies[s.type];
    if (!base) throw new Error(`unknown enemy ${s.type}`);
    const ng = J.state.ng || 0, r = J.rules();
    let def = ngDef(base, object ? 0 : ng);
    if (r.hp !== 1 && !def.passive) def = { ...def, hp: Math.round(def.hp * r.hp) };
    /* the later the hour, the harder its creatures: you have grown as well */
    const late = Math.max(0, (J.zone?.hour || 1) - 2);
    if (late && !def.passive && !object) def = { ...def, hp: Math.round(def.hp * (1 + (def.boss ? 0.03 : 0.055) * late)), attacks: def.attacks.map(a => ({ ...a, dmg: Math.round(a.dmg * (1 + 0.035 * late)) })) };
    if (r.ka !== 1) def = { ...def, ka: Math.round(def.ka * r.ka) };
    const e = createEnemy(def, s.x, s.z, s.yaw ?? 0);
    e.y = s.y ?? groundAt(J.world, s.x, s.z) ?? 0;
    e.kind = s.type; e.spawn = s; e.group = s.group || null;
    if (def.object) { e.def = { ...def, static: true, passive: false }; }
    if (aggro) { e.aggro = true; e.submerged = false; e.state = 'chase'; e.cd = 0.9 + J.enemies.length % 3 * 0.35; }
    J.enemies.push(e);
    emit('spawn', { target: e, sudden: aggro });
    return e;
  };

  function spawnAll() {
    const s = J.state, z = J.zone, ng = s.ng || 0;
    J.enemies = J.enemies.filter(e => e.keepAlive);
    for (const q of ng ? [...z.enemies, ...z.ngEnemies] : z.enemies) {
      if (q.group && s.flags[`clear_${q.group}`] && q.once) continue;
      if (q.if && !J.when(q.if)) continue;
      J.spawn(ng && q.type === 'jackal_sentinel' && (q.x + q.z) % 3 === 0 ? { ...q, type: 'anubis_guardian' } : q);
    }
    const b = z.boss;
    if (b && !b.optional && !s.bosses.includes(b.type)) { const e = J.spawn(b); e.isBoss = true; e.dormant = true; }
    J.boss = null;
  }

  /* back to the last firm step: void, sand, deep water */
  J.fall = (dmg, how) => {
    const p = J.p;
    p.x = J.safe.x; p.z = J.safe.z; p.y = J.safe.y; p.state = 'idle'; p.t = 0; p.sink = 0;
    emit('fall', { how });
    if (dmg) hurt(p, dmg, J.ev, false);
  };

  /* ---------------------------------------------------------------- words */
  function deed(k) {
    const a = J.tier();
    addDeed(J.state, k);
    const b = J.tier(), light = ['confession', 'mercy', 'honestFare', 'nameGiven', 'freed'].includes(k);
    toast(b !== a ? `heart.${light ? 'to' : 'down'}_${b}` : light ? 'heart.lighter' : 'heart.heavier');
  }
  J.deed = deed;

  J.talk = (npcId, at = null, node = null) => {
    const npc = W.npcs[npcId];
    show(npc, npcId, at, node || entryNode(npc, ctx(at)));
  };
  function show(npc, npcId, at, id) {
    const s = J.state, node = npc.nodes[id];
    if (node.set) for (const f of [node.set].flat()) J.setFlag(f);
    for (const g of [node.give].flat()) if (g && !s.items.includes(g)) { s.items.push(g); toast('received', { name: W.items[g]?.name ?? g }); emit('pickup'); }
    if (node.take) s.items = s.items.filter(i => i !== node.take);
    if (node.amulet && !s.amulets.includes(node.amulet)) { s.amulets.push(node.amulet); toast('received', { name: amulets[node.amulet].name }); emit('pickup'); }
    if (node.learn && !s.spells.includes(node.learn)) {
      s.spells.push(node.learn);
      if (node.learn !== 'ra_utterance' || s.leftHand === 'papyrus') s.spell = node.learn;
      refit();
      toast('learned', { name: W.spells[node.learn].name });
    }
    if (node.deed) deed(node.deed);
    if (node.ka) { s.ka += node.ka; toast('ka', { n: node.ka }); }
    const c = ctx(at), list = choicesOf(node, c);
    /* gates that must be answered shuffle their replies */
    if (node.shuffle) for (let i = list.length - 1; i > 0; i--) { const j = rng.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    J.ui = {
      kind: 'talk', npc: npcId, at, node: id, speaker: node.speaker || npc.name, text: textOf(node, c), choices: list.map(q => q.label),
      pick(i) {
        if (list.length) {
          const q = list[i];
          if (!q) return;
          if (q.next) return show(npc, npcId, at, q.next);
          J.ui = null;
          if (q.action) run(q.action, npcId, at);
          return;
        }
        if (node.next) return (node.action && run(node.action, npcId, at), show(npc, npcId, at, node.next));
        J.ui = null;
        if (node.action) run(node.action, npcId, at);
      },
    };
    emit('ui');
  }
  J.say = (speaker, text, then = null) => { J.ui = { kind: 'talk', speaker, text, choices: [], pick() { J.ui = null; then?.(); } }; emit('ui'); };
  J.choose = (i = 0) => { J.ui?.pick?.(i); if (!J.ui) persist(); };
  J.close = () => { J.ui = null; persist(); };

  const ACTIONS = {
    shop: () => { J.ui = { kind: 'shop' }; emit('ui'); },
    senet: () => { J.setFlag('senet_played'); J.ui = { kind: 'senet' }; emit('ui'); },
    giveLotus: () => {
      J.state.items = J.state.items.filter(i => i !== 'lotus_spirit');
      J.secrets.lotusGiven = true;
      J.state.flaskLevel = Math.max(1, J.state.flaskLevel);
      refit(true);
      J.say(W.npcs.behemoth.name, W.behemoth.lotus, () => toast('flasks', { n: J.p.d.maxFlasks, heal: J.p.d.flaskHeal }, true));
    },
    duel: id => startDuel(id),
    boss: id => optionalBoss(id),
    flag: f => { J.setFlag(f); emit('sistrum'); },
    openGate: () => emit('sistrum'),
    sail: id => { const m = J.mech.find(q => q.id === id); if (m && !m.dir) MECH.deck.go(J, m, m.at ? -1 : 1); },
    ferry: () => { J.setFlag('fare_paid'); emit('sistrum'); },
    travel: arg => J.travel(arg),
    wake: id => { const m = J.mech.find(q => q.id === id); if (m) MECH[m.kind].on?.(J, m, 'wake'); },
    ambush: g => { for (const s of J.zone.ambush?.[g] || []) J.spawn(s, { aggro: true }); emit('roar'); },
    burn: () => { hurt(J.p, 18, J.ev); emit('serpent-fire'); },
    defend: id => { const m = J.mech.find(q => q.id === id); if (m) MECH.barque.start(J, m); },
    /* the three drowned, all of them ashore, tie a knot for whoever pulled them out */
    saved: () => {
      const s = J.state;
      emit('sistrum');
      if (!['a', 'b', 'c'].every(k => s.flags[`saved_${k}`]) || s.amulets.includes('shore_knot')) return;
      s.amulets.push('shore_knot'); toast('received', { name: amulets.shore_knot.name }, true);
    },
    weigh: () => startWeighing(),
    barque: () => { J.setFlag('barque'); J.travel('scales', true); },
    end: o => ending(o),
    defy: () => startAmmit(),
    ritual: () => { emit('ritual'); },
  };
  function run(a, npcId, at) { const [k, ...r] = a.split(':'); ACTIONS[k](r.join(':') || npcId, at); }
  J.run = run;

  /* ---------------------------------------------------------------- braziers */
  J.sit = b => {
    const s = J.state, first = !s.flags[`lit_${b.id}`];
    s.flags[`lit_${b.id}`] = true;
    s.brazier = b.id; s.zone = J.zone.id;
    refit(true);
    J.p.state = 'idle';
    if (!J.boss) { spawnAll(); for (const m of J.mech) if (m.kind === 'moulds') MECH.moulds.init(J, m); }
    J.safe = { x: J.p.x, z: J.p.z, y: J.p.y };
    persist();
    emit('brazier', { b, first });
    const lines = s.ng && rng.next() < 0.5 ? W.behemoth.ngRestLines : W.behemoth.restLines;
    J.ui = { kind: 'brazier', b, first, text: first ? W.ui.brazierFirst : rng.pick(lines) };
    emit('ui');
  };
  J.levelCost = () => levelCost(levelOf(J.state.stats));
  J.level = () => levelOf(J.state.stats);
  J.raise = key => {
    const left = levelUp(J.state.stats, key, J.state.ka);
    if (left < 0) return false;
    J.state.ka = left; refit(true); persist(); emit('levelup', { key });
    return true;
  };
  J.buy = (kind, id) => {
    const s = J.state, d = kind === 'weapon' ? W.weapons[id] : amulets[id], own = kind === 'weapon' ? s.weapons : s.amulets;
    if (!d?.cost || s.ka < d.cost || own.includes(id)) return false;
    s.ka -= d.cost; own.push(id); emit('pickup');
    if (kind === 'amulet' && s.equipped.length < 3) s.equipped.push(id);
    refit(); persist();
    return true;
  };
  J.wear = id => {
    const s = J.state;
    if (s.equipped.includes(id)) s.equipped = s.equipped.filter(x => x !== id);
    else if (s.equipped.length < 3 && s.amulets.includes(id)) s.equipped = [...s.equipped, id];
    refit(); persist();
  };
  J.wield = id => { if (J.state.weapons.includes(id)) { J.state.weapon = id; refit(); persist(); emit('gear'); } };
  J.hold = left => {
    const s = J.state;
    s.leftHand = left;
    if (left === 'papyrus' && s.spells.includes('ra_utterance')) s.spell = 'ra_utterance';
    if (left !== 'papyrus' && s.spell === 'ra_utterance') s.spell = s.spells.find(q => q !== 'ra_utterance') || null;
    refit(); persist(); emit('gear');
  };
  J.prepare = sp => { if (J.state.spells.includes(sp)) { J.state.spell = sp; refit(); persist(); } };
  J.setDifficulty = d => { J.state.difficulty = d; refit(); persist(); };
  /* braziers you have lit, in the order of the hours */
  J.lit = () => Object.keys(brazierZone).filter(b => J.state.flags[`lit_${b}`]);
  J.travel = (to, sail = false) => {
    const b = brazierZone[to] ? to : zones[to].braziers[0]?.id;
    const z = brazierZone[b];
    J.ui = null;
    if (sail) J.setFlag(`lit_${b}`);
    J.state.brazier = b;
    J.load(z, b);
    persist();
  };
  J.talkCat = at => {
    const k = J.talkStreak;
    if (at === 'b2') {
      k.n = k.at === 'b2' ? k.n + 1 : 1; k.at = 'b2';
      if (k.n >= 3 && J.state.flags.met_b2) { k.n = 0; return J.talk('behemoth', at, 'senet_offer'); }
    } else J.talkStreak = { at, n: 0 };
    J.talk('behemoth', at);
  };
  J.senetDone = who => {
    const N0 = W.behemoth.senet, cat = W.npcs.behemoth.name;
    J.ui = null;
    if (who === 'you') {
      const first = !J.secrets.senetWon;
      J.secrets.senetWon = true;
      if (!J.state.amulets.includes('primus')) J.state.amulets.push('primus');
      persist(); emit('fanfare');
      J.say(cat, first ? N0.win : N0.again);
    } else J.say(cat, who === 'cat' ? N0.lose : N0.quit);
  };

  /* ---------------------------------------------------------------- fights with a name */
  function startDuel(id) {
    const n = J.npcs.find(q => q.id === id);
    n.gone = true; npcBody(n, true);
    const e = J.spawn({ type: id, x: n.x, z: n.z, yaw: n.yaw }, { aggro: true });
    e.duel = true; e.npcOf = id; J.boss = e;
    emit('roar', { target: e });
  }
  function optionalBoss(id) {
    const b = J.zone.boss, n = J.npcs.find(q => q.id === id);
    if (n) { n.gone = true; npcBody(n, true); }
    const e = J.spawn({ ...b, type: id }, { aggro: true });
    e.isBoss = true; e.optional = true; e.npcOf = n ? id : null; J.boss = e; e.cd = 1.4;
    emit('roar', { target: e }); emit('card', { text: W.enemies[id].name });
  }
  const npcBody = (n, off) => { for (const c of J.world.circles) if (c.id === `npc:${n.id}`) c.off = off; };
  function startAmmit() {
    const s = J.zone.ammit;
    J.ui = null; J.mode = 'play';
    refit(true);
    J.p.x = s.px; J.p.z = s.pz; J.p.yaw = 0; J.p.state = 'idle';
    const e = J.spawn({ type: 'ammit', x: s.x, z: s.z, yaw: Math.PI }, { aggro: true });
    e.isBoss = true; e.last = true; J.boss = e; e.cd = 1.6;
    emit('roar', { target: e }); emit('card', { text: W.enemies.ammit.name });
  }

  function onKill(e) {
    const s = J.state, d = e.def;
    if (e.spawnless) return;
    s.ka += d.ka;
    if (d.ka) emit('motes', { target: e });
    if (d.passive) { deed('killPassive'); return; }
    if (e.group && !J.enemies.some(q => q.alive && q.group === e.group)) { J.setFlag(`clear_${e.group}`); emit('cleared', { group: e.group }); }
    if (!e.isBoss) return;
    if (J.boss === e) J.boss = null;
    for (const q of J.enemies) if (q !== e && (q.summoned || q.mould)) { q.gone = true; }
    if (e.last) { ending('unweighed'); return; }
    if (!s.bosses.includes(e.kind)) s.bosses.push(e.kind);
    if (d.drop && !s.amulets.includes(d.drop)) { s.amulets.push(d.drop); toast('received', { name: amulets[d.drop].name }, true); }
    if (d.weapon && !s.weapons.includes(d.weapon)) { s.weapons.push(d.weapon); toast('newWeapon', { name: W.weapons[d.weapon].name }, true); }
    emit('boss-down', { target: e }); emit('card', { text: W.bossDown?.[e.kind] || d.name });
    for (const m of J.mech) if (m.calm !== undefined) MECH[m.kind].on?.(J, m, 'water', m.calm);
    refreshWhen();
    if (e.npcOf) { const n = J.npcs.find(q => q.id === e.npcOf); n.gone = false; npcBody(n, false); e.gone = true; J.later(1.4, () => J.talk(e.npcOf)); }
    persist();
  }
  function onYield(e) {
    const n = J.npcs.find(q => q.id === e.npcOf);
    J.boss = null; e.gone = true;
    n.gone = false; npcBody(n, false);
    J.setFlag(`${e.npcOf}_yielded`);
    J.state.ka += e.def.ka;
    emit('fanfare');
    J.later(0.8, () => J.talk(e.npcOf));
  }
  function onPhase(e) {
    const b = J.zone.boss;
    for (const q of b?.onPhase || []) if (q.phase === e.phase) for (const m of J.mech) if (m.id === q.mech) MECH[m.kind].on?.(J, m, q.msg, q.v);
  }
  function summon(src, type, n) {
    for (let i = 0; i < n; i++) {
      const a = src.yaw + (i % 2 ? 1 : -1) * (1.6 + i * 0.3), R = src.radius + 2.2;
      let x = src.x + Math.sin(a) * R, z = src.z + Math.cos(a) * R;
      if (groundAt(J.world, x, z) === null) { x = src.x; z = src.z; }
      const e = J.spawn({ type, x, z, yaw: src.yaw }, { aggro: true });
      e.def = { ...e.def, leash: 99 }; e.summoned = true; e.cd = 1.2 + i * 0.6;
    }
  }

  const timers = [];
  J.later = (t, fn) => timers.push({ t, fn });

  /* ---------------------------------------------------------------- things to touch */
  function pickup(q) {
    const s = J.state;
    s.pickups.push(q.id);
    emit('pickup', { x: q.x, z: q.z });
    if (/^shard_/.test(q.id)) {
      const n = s.pickups.filter(i => /^shard_/.test(i)).length;
      s.extraFlasks = Math.floor(n / SHARDS_PER_FLASK);
      refit();
      if (n % SHARDS_PER_FLASK === 0) J.p.flasks++;
      J.say(W.ui.found, n % SHARDS_PER_FLASK ? W.pickups.shard_half : W.pickups.flask_shard);
    } else if (/^name_/.test(q.id)) {
      s.names.push(q.id);
      if (!J.secrets.names.includes(q.id)) J.secrets.names.push(q.id);
      deed('nameGiven');
      J.say(W.names[q.id].name, W.names[q.id].text, () => toast('names', { n: s.names.length, of: NAMES }, true));
    } else {
      if (q.id === 'heart_scarab_30b') J.secrets.scarabFound = true;
      if (amulets[q.id]) { if (!s.amulets.includes(q.id)) s.amulets.push(q.id); } else if (!s.items.includes(q.id)) s.items.push(q.id);
      J.say(W.ui.found, W.pickups[q.id]);
    }
    persist();
  }
  J.confess = a => {
    const s = J.state, T = W.ui.altar;
    J.ui = {
      kind: 'talk', speaker: T.title.replace('{n}', a.i + 1), text: `${T.carved}\n\n«${W.confessions[a.i]}»`, choices: [T.speak, T.leave], altar: true,
      pick(i) {
        J.ui = null;
        if (i !== 0) return;
        s.altars.push(a.i);
        deed('confession');
        s.ka += 30;
        const n = s.altars.length;
        emit('altar', { a, n });
        if (n === 7) toast('altar7', null, true);
        else if (n === 42) { s.amulets.push('feather_amulet'); emit('fanfare'); J.say(T.last, T.lastText); } else toast('altarN', { n });
        persist();
      },
    };
    emit('ui');
  };

  let best = null, bd = 0;
  const add = o => {
    const p = J.p, d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d > o.r || (o.y !== undefined && Math.abs(p.y - o.y) > 2)) return;
    const s = d + Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - p.yaw)) * 0.8 + (o.bias || 0);
    if (s < bd) { bd = s; best = o; }
  };
  function find() {
    const s = J.state, z = J.zone, fight = !!J.boss;
    best = null; bd = Infinity;
    if (!fight) for (const b of z.braziers) add({ x: b.x, z: b.z, y: b.y, r: 2.7, key: s.flags[`lit_${b.id}`] ? 'rest' : 'kindleSun', fn: () => J.sit(b) });
    if (!fight) for (const n of J.npcs) {
      if (n.gone || (n.if && !J.when(n.if)) || (n.at && !s.flags[`lit_${n.at}`] && n.id === 'behemoth' && false)) continue;
      add({ x: n.x, z: n.z, y: n.id === 'behemoth' ? undefined : n.y, r: n.range, key: 'talk', name: W.npcs[n.id].name, fn: () => (n.id === 'behemoth' ? J.talkCat(n.at) : J.talk(n.id, n.at || null)) });
    }
    for (const q of z.pickups) if (!s.pickups.includes(q.id) && !(q.if && !J.when(q.if))) add({ x: q.x, z: q.z, y: q.y, r: 1.9, key: 'take', fn: () => pickup(q), bias: -1 });
    for (const m of J.mech) MECH[m.kind].offer?.(J, m, add);
    if (!fight) for (const g of z.gates) if (g.closed && !J.gateOpen(g)) add({ x: g.x, z: g.z, y: g.y, r: 3.4, key: 'examine', bias: 1.5, fn: () => J.say(W.ui.theGate, W.closed[g.closed]) });
    if (!fight) for (const q of z.reads) add({ x: q.x, z: q.z, y: q.y, r: 2.2, key: 'read', bias: 1, fn: () => { J.say(W.ui.inscription, W.inscriptions[q.key]); if (q.flag) J.setFlag(q.flag); } });
    return best;
  }
  J.interact = () => { if (J.ui || J.mode !== 'play' || !J.prompt || J.p.state === 'dead') return false; J.prompt.fn(); if (!J.ui) persist(); return true; };

  /* ---------------------------------------------------------------- the verdict */
  function startWeighing() {
    const d = J.derived();
    J.mode = 'weighing';
    J.verdict = weigh(J.state.heart, { spell30b: d.spell30b, adjust: d.heartAdjust });
    J.enemies = J.enemies.filter(e => false && e);
    emit('weighing', { verdict: J.verdict });
  }
  /* called when the beam has settled */
  J.afterWeighing = () => {
    const o = J.verdict.outcome, T = W.verdict, s = J.state;
    const opts = [];
    if (o === 'devoured') opts.push([T.accept, () => ending('devoured')], [T.defy, () => startAmmit()]);
    else {
      opts.push([T.enter, () => ending(o)]);
      if (s.names.length >= NAMES) opts.unshift([T.row, () => ending('rowers')]);
    }
    J.ui = { kind: 'talk', speaker: o === 'devoured' ? T.anubis : T.osiris, text: T[s.names.length >= NAMES && o !== 'devoured' ? 'balancedNames' : o === 'devoured' ? 'heavy' : o === 'secret' ? 'silent' : 'balanced'], choices: opts.map(q => q[0]), pick(i) { const q = opts[i]; if (!q) return; J.ui = null; q[1](); } };
    emit('ui');
  };
  function ending(o) {
    J.mode = 'ending'; J.outcome = o;
    if (!J.secrets.endings.includes(o)) J.secrets.endings.push(o);
    J.boss = null;
    persist();
    J.ui = { kind: 'ending', outcome: o };
    emit('ending', { outcome: o });
  }
  /* the night begins again: growth is kept, the story starts over */
  J.newCycle = () => {
    const s = J.state;
    const keep = {};
    for (const k of ['stats', 'ka', 'amulets', 'flaskLevel', 'extraFlasks', 'weapons', 'weapon', 'equipped', 'difficulty', 'playTime', 'deaths']) keep[k] = s[k];
    J.state = Object.assign(newState(), keep, { ng: s.ng + 1 });
    J.state.pickups = s.pickups.filter(i => /^shard_/.test(i));
    J.ui = null; J.p = null;
    J.load('shore');
    persist();
  };

  /* ---------------------------------------------------------------- death */
  function die() {
    const s = J.state;
    J.mode = 'dead'; J.dead = 0;
    if (J.boss?.last) { J.later(1.8, () => ending('devoured')); return; }
    s.deaths++;
    s.drop = s.ka > 0 ? { zone: J.zone.id, x: J.safe.x, z: J.safe.z, ka: s.ka } : null;
    if (J.settings.keepKa) s.drop = null; else s.ka = 0;
    persist();
  }
  J.respawn = () => {
    const at = J.state.brazier, z = brazierZone[at] || 'shore';
    J.ui = null;
    J.load(J.state.flags[`lit_${at}`] ? z : J.zone.id, J.state.flags[`lit_${at}`] ? at : null);
    persist();
    if (rng.next() < 0.55) emit('mock', { text: rng.pick(J.state.ng && rng.next() < 0.6 ? W.behemoth.ngDeathMocks : W.behemoth.deathMocks) });
  };

  /* ---------------------------------------------------------------- one step */
  /* inp: { mx, mz (world space, length up to 1), guard, aim (camera yaw), free (free third person) } */
  J.act = a => { if (!J.ui && J.mode === 'play') press(J.p, a); };
  J.targets = () => J.enemies.filter(e => e.alive && !e.dormant && !e.gone && !e.def.object);
  J.lock = (next = false) => {
    const p = J.p;
    if (p.lock && !next) { p.lock = null; return null; }
    p.lock = pickLockTarget(p, J.targets(), next ? p.lock : null) || (next ? p.lock : null);
    if (!p.lock) emit('no-lock');
    return p.lock;
  };

  function face(inp, dt) {
    const p = J.p, s = p.state;
    if (p.lock && s !== 'dodge' && s !== 'dead') { p.yaw += wrap(angleTo(p, p.lock) - p.yaw) * Math.min(1, dt * 16); return; }
    if (!inp.free) { p.yaw = inp.aim; return; }
    const moving = inp.mx || inp.mz, want = moving ? Math.atan2(inp.mx, inp.mz) : p.yaw;
    const swing = ['light', 'heavy', 'leap', 'riposte'].includes(s) && p.t < (moveOf(p)?.windup ?? 0.15) + 0.02;
    if (swing || (s === 'spell' && p.t < 0.28)) {
      /* a helping hand: blows turn to whoever is near and roughly where you point */
      if (J.settings.assist !== false) {
        const reach = moveOf(p)?.shot || s === 'spell' ? 14 : 4.6;
        let b = null, bs = Infinity;
        for (const e of J.enemies) {
          if (!e.alive || e.gone || e.dormant || e.submerged || e.def.passive) continue;
          const d = dist(p, e) - e.radius, off = Math.abs(wrap(angleTo(p, e) - want));
          if (d > reach || off > 1.5) continue;
          const v = d + off * 2.5;
          if (v < bs) { bs = v; b = e; }
        }
        if (b) { p.yaw += wrap(angleTo(p, b) - p.yaw) * Math.min(1, dt * 18); return; }
      }
      if (moving) p.yaw += Math.max(-24 * dt, Math.min(24 * dt, wrap(want - p.yaw)));
      return;
    }
    if (s === 'guard' || s === 'parry') {
      const t = pickLockTarget(p, J.targets(), null, 7);
      const w = t ? angleTo(p, t) : moving ? want : p.yaw;
      p.yaw += Math.max(-9 * dt, Math.min(9 * dt, wrap(w - p.yaw)));
      return;
    }
    if (moving && (s === 'idle' || s === 'flask' || s === 'dodge')) p.yaw += Math.max(-13 * dt, Math.min(13 * dt, wrap(want - p.yaw)));
  }

  let safeT = 0, voidT = 0;
  J.step = (inp, dt = DT) => {
    if (J.mode === 'weighing' || J.mode === 'ending' || J.ui) return;
    J.time += dt;
    J.state.playTime += dt;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const [q] = timers.splice(i, 1); q.fn(); } }
    if (J.ui) return;
    const p = J.p, w = J.world, dead = J.mode === 'dead';
    if (dead) { J.dead += dt; if (J.dead > 2.2 && !J.boss?.last && !J.ui) { J.ui = { kind: 'dead' }; emit('ui'); return; } }
    p.slow = 1; p.hidden = false; p.lit = false;
    p.guardHeld = !!inp.guard && !dead;
    for (const e of J.enemies) if (e.litT > 0) { e.litT -= dt; e.lit = true; } else e.lit = false;
    for (const m of J.mech) MECH[m.kind].step?.(J, m, dt);
    face(inp, dt);
    const list = J.enemies.filter(e => !e.gone && !e.dormant);
    updatePlayer(p, dt, dead ? 0 : inp.mx, dead ? 0 : inp.mz, w, list, J.ev);
    coordinateEnemies(list, p, w);
    for (const e of list) {
      if (e.state === 'bite') { e.t += dt; if (e.alive) continue; }
      if (e.def.object) { e.t += dt; continue; }
      if (!J.boss && !e.aggro && !e.def.passive && (e.x - p.x) ** 2 + (e.z - p.z) ** 2 > 1600) continue;
      updateEnemy(e, dt, p, w, rng, J.ev);
      if (e.isBoss && J.zone.boss?.arena) { const a = J.zone.boss.arena; e.x = Math.max(a.minX + e.radius, Math.min(a.maxX - e.radius, e.x)); e.z = Math.max(a.minZ + e.radius, Math.min(a.maxZ - e.radius, e.z)); }
    }
    updateProjectiles(w, dt, p, list, J.ev);
    /* turn fight events into story */
    for (let i = 0; i < J.ev.length; i++) {
      const x = J.ev[i];
      if (x.done) continue;
      if (x.type === 'kill') { x.done = true; onKill(x.target); }
      else if (x.type === 'yield') { x.done = true; onYield(x.target); }
      else if (x.type === 'death') { x.done = true; die(); }
      else if (x.type === 'summon') { x.done = true; summon(x.target, x.kind, x.n); }
      else if (x.type === 'phase') { x.done = true; onPhase(x.target); }
      else if (x.type === 'chaos-spell') { x.done = true; deed('chaosSpell'); }
    }
    if (J.mode === 'ending' || J.ui) return;
    J.enemies = J.enemies.filter(e => !e.gone && (e.alive || e.t < 6 || e.def.object));

    /* footing */
    const g = floorAt(w, p.x, p.z);
    const deep = depthAt(w, p.x, p.z) > DEEP + 0.25;
    if (!g || deep) { voidT += dt; if (voidT > 0.25) { voidT = 0; J.fall(12, g ? 'water' : 'void'); } } else {
      voidT = 0; safeT += dt;
      if (safeT > 0.25 && !g.star && !g.deck && !g.raft && !p.sink && !dead && depthAt(w, p.x, p.z) < 0.7 && p.state !== 'dodge' && p.state !== 'hitstun') { safeT = 0; J.safe = { x: p.x, z: p.z, y: p.y }; }
    }

    if (dead) { J.prompt = null; return; }
    bossLogic();
    gates();
    drop();
    if (J.mode !== 'play') return;
    /* the lock follows the fight */
    if (p.lock && (!p.lock.alive || p.lock.gone || p.lock.submerged || dist(p, p.lock) > 24)) {
      const died = !p.lock.alive;
      p.lock = null;
      if (died && J.settings.relock !== false) { let b = null, m = 9; for (const e of J.targets()) if (e.aggro && !e.def.passive && !e.submerged && dist(p, e) < m) { m = dist(p, e); b = e; } p.lock = b; }
    }
    J.prompt = p.state === 'dead' || J.mech.some(m => m.kind === 'deck' && m.dir && inRect(m.floor, p.x, p.z)) ? null : find();
    if (J.talkStreak.at) { const b = J.zone.braziers.find(q => q.id === J.talkStreak.at); if (!b || Math.hypot(p.x - b.x, p.z - b.z) > 8) J.talkStreak = { at: null, n: 0 }; }
    tips();
    for (const x of J.zone.exits) if (inRect(x, p.x, p.z) && J.when(x.if)) { leave(x); break; }
  };

  function leave(x) {
    emit('leave', { from: J.zone.id, to: x.to });
    const z = zones[x.to], b = z.braziers[0];
    J.setFlag(`seen_${x.to}`);
    if (x.at) { J.setFlag(`lit_${x.at}`); J.state.brazier = x.at; J.load(x.to, x.at); } else {
      /* you arrive on foot; the first brazier of the hour remembers you even before you reach it */
      J.setFlag(`lit_${b.id}`); J.state.brazier = b.id;
      J.load(x.to);
    }
    persist();
  }

  function bossLogic() {
    const b = J.zone.boss;
    if (!b || b.optional || J.boss) return;
    const e = J.enemies.find(q => q.isBoss && q.dormant);
    if (!e || !inRect({ minX: -1e9, maxX: 1e9, minZ: -1e9, maxZ: 1e9, ...b.trigger }, J.p.x, J.p.z)) return;
    e.dormant = false; e.aggro = true; e.submerged = false; e.state = 'chase'; e.cd = 1.6;
    J.boss = e;
    if (J.settings.relock !== false) J.p.lock = e;
    emit('roar', { target: e }); emit('card', { text: e.def.name, boss: true });
    onPhase(e);
  }
  function gates() {
    for (const g of J.zone.gates) {
      const b = J.world.gates[g.id], open = J.gateOpen(g);
      if (b.off === open) continue;
      if (!open && J.p.x > b.minX - 0.8 && J.p.x < b.maxX + 0.8 && J.p.z > b.minZ - 0.8 && J.p.z < b.maxZ + 0.8) continue;
      b.off = open;
      emit('gate', { id: g.id, open });
    }
  }
  function drop() {
    const d = J.state.drop;
    if (!d || d.zone !== J.zone.id || Math.hypot(J.p.x - d.x, J.p.z - d.z) > 1.8) return;
    J.state.ka += d.ka;
    toast('regained', { n: d.ka });
    emit('pickup', { x: d.x, z: d.z });
    J.state.drop = null;
  }

  /* first-time advice, shown once, near where it is useful and never in front of a fight */
  function tips() {
    const s = J.state, p = J.p;
    if (J.tip) { J.tip.t -= DT; if (J.tip.t <= 0) J.tip = null; return; }
    if (J.settings.tips === false) return;
    const give = k => { if (s.flags[`tip_${k}`]) return false; s.flags[`tip_${k}`] = true; J.tip = { key: k, t: 9 }; emit('tip', { key: k }); return true; };
    if (p.hp < p.d.maxHp * 0.5 && p.flasks > 0 && give('flask')) return;
    const near = J.enemies.find(e => e.alive && e.aggro && !e.def.passive && !e.def.object && dist(p, e) < 7);
    if (near && s.flags.tip_fight && give('dodge')) return;
    if (near?.state === 'stagger' && near.parried && give('riposte')) return;
    if (near && s.flags.tip_dodge && p.clock > 60 && give('parry')) return;
    for (const t of J.zone.tips) if (inRect(t, p.x, p.z) && give(t.key)) return;
  }

  J.WEAPONS = WEAPONS;
  return J;
}
