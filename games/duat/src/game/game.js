/* The game: zones, the frame loop, interactions, dialogue effects, braziers, bosses, death and
   the Weighing. Simulation lives in src/sim; this file wires it to three.js and the DOM. */
import * as T from '../../vendor/three.js';
import { ZONES, BRAZIER_ZONE, buildWorld } from './zones.js';
import { buildZoneView } from './zone-view.js';
import { createEnemyView, animateEnemy } from './enemy-view.js';
import { createWeighing } from './weighing.js';
import { createViewmodel } from '../engine/viewmodel.js';
import { createAvatar } from './avatar.js';
import { createFx, glowSprite } from '../engine/fx.js';
import { createPlayer, setDerived, press, updatePlayer, createEnemy, updateEnemy, coordinateEnemies, updateProjectiles, pickLockTarget, WEAPONS, ngDef, updateHazards, wrap, angleTo, dist } from '../sim/combat.js';
import { derive, STAT_KEYS, STAT_INFO, levelOf, levelCost, levelUp } from '../sim/stats.js';
import { addDeed, tier, weigh } from '../sim/heart.js';
import { entryNode, textOf, choicesOf } from '../sim/dialogue.js';
import { newState, loadGame, saveGame, clearGame, loadSecrets, saveSecrets } from '../sim/save.js';
import { createRng } from '../sim/rng.js';
import { groundAt } from '../sim/world.js';
import { el } from '../ui/ui.js';
import { playSenet } from '../ui/senet-ui.js';

const EYE = 1.62;
const tmpV = new T.Vector3();

export function createGame({ W, assets, renderer, audio, input, ui, storage, canvas, quality }) {
  const { scene, camera } = renderer;
  const fx = createFx(scene);
  const vm = createViewmodel(camera, assets);
  const avatar = createAvatar(scene, assets);
  avatar.visible = false;
  let third = storage.getItem?.('duat.view') === 'third';
  let camDist = 3.2;
  let freezeT = 0, slowT = 0, slowK = 1;   // hit-stop and the Golden Parry's slow motion
  { const b = document.getElementById('view-btn'); if (b) b.textContent = third ? '1P' : '3P'; }
  const rng = createRng((Date.now() & 0xffff) + 1);
  const ev = [];

  let state = loadGame(storage);
  let secrets = loadSecrets(storage);
  let zone = null, world = null, view = null;
  let enemies = [];            // { e, v, spawn, boss?, npcView? }
  let p = null;
  let yaw = 0, pitch = 0, shake = 0, time = 0;
  let mode = 'title';          // title | play | dead | weighing | cutscene
  let bossFight = null;        // the enemy record of an active boss or duel
  let deathTimer = 0;
  let talkStreak = { at: null, n: 0 };
  let tutorialShown = false;
  let current = null;          // interactable in range
  let releasing = false;
  let weighing = null;
  let dropView = null;
  const gateAnim = {};

  const amulets = W.amulets;
  for (const [k, v] of Object.entries(W.enemies)) v.id = k;
  const d = () => derive(state, amulets);
  const tierName = () => tier(state.heart + d().heartAdjust);
  const persist = () => { saveGame(storage, state); saveSecrets(storage, secrets); };
  const ctx = (at = null) => ({ state, secrets, at });

  /* ------------------------------------------------------------------ zones */
  function gateOpen(g) {
    if (g.flag) return !!state.flags[g.flag];
    if (g.minAltars) return state.altars.length >= g.minAltars;
    if (g.boss) return state.bosses.includes(g.boss);
    if (g.arena) return !(bossFight && bossFight.boss);
    return true;
  }

  function loadZone(id, at) {
    if (view) { assets.releaseAll(); scene.remove(view.root); }
    for (const r of enemies) r.v?.removeFromParent?.();
    enemies = []; bossFight = null;
    zone = ZONES[id];
    state.zone = id;
    const open = {};
    for (const g of zone.gates) open[g.id] = gateOpen(g);
    world = buildWorld(zone, open);
    if (zone.river && state.flags.ferried) { /* the river stays shut: no return trips */ }
    renderer.setLook(zone.look);
    view = buildZoneView(zone, assets, renderer);
    scene.add(view.root);
    renderer.water = view.mirror || null;
    renderer.reflectHide = [vm.root];
    vm.setLeft(state.leftHand); avatar.setLeft(state.leftHand);
    vm.setWeapon(state.weapon); avatar.setWeapon(state.weapon);
    for (const g of zone.gates) { gateAnim[g.id] = open[g.id] ? 1 : 0; setGateView(g.id, gateAnim[g.id]); }
    for (const pk of zone.pickups) if (state.pickups.includes(pk.id)) view.pickups[pk.id].visible = false;
    for (const a of zone.altars || []) setAltar(a.i, state.altars.includes(a.i));
    if (zone.id === 'truths' && state.bosses.includes('ulyses')) freeUlyses();
    spawnEnemies();
    /* place the player */
    const b = zone.braziers.find(x => x.id === at);
    const sp = b ? { x: b.x - 1.6, z: b.z - 1.6, yaw: 0 } : zone.spawn;
    const dd = d();
    if (!p) p = createPlayer(dd, sp.x, sp.z, sp.yaw);
    else { setDerived(p, dd, true); p.x = sp.x; p.z = sp.z; p.state = 'idle'; p.t = 0; p.lock = null; }
    p.spell = state.spell;
    p.weapon = state.weapon;
    p.y = 0;
    yaw = sp.yaw; pitch = 0;
    p.yaw = yaw;
    placeDrop();
    ui.zoneCard(W.zones[id].card);
    audio.setWind(id === 'isfet' ? 0.6 : 0.3, 0);
    audio.setDrone(id === 'scales' ? 1 : 0.5);
  }

  function spawnEnemies() {
    for (const r of enemies) if (!r.npcView) r.v.removeFromParent();
    enemies = enemies.filter(r => r.npcView && r.e.alive);
    const ng = state.ng || 0;
    const spawns = ng ? [...zone.enemies, ...(zone.ngEnemies || [])] : zone.enemies;
    spawns.forEach((s, i) => {
      /* New Game+ remix: every third jackal comes back as a guardian of Anubis */
      const type = ng && s.type === 'jackal_sentinel' && i % 3 === 2 ? 'anubis_guardian' : s.type;
      const def = ngDef(W.enemies[type], ng);
      const e = createEnemy(def, s.x, s.z, s.yaw ?? 0);
      const v = createEnemyView(assets, def, fx);
      view.root.add(v);
      enemies.push({ e, v, spawn: s });
    });
    /* the zone boss (not the optional one, which waits to be challenged) */
    const bd = zone.boss;
    if (bd && !bd.optional && !state.bosses.includes(bd.type)) {
      const def = ngDef(W.enemies[bd.type], ng);
      const e = createEnemy(def, bd.x, bd.z, bd.yaw);
      const v = createEnemyView(assets, def, fx);
      view.root.add(v);
      enemies.push({ e, v, spawn: bd, boss: true, dormant: true });
    }
    for (const r of enemies) r.e.y = groundY(r.e.x, r.e.z);
    if (bossFight && !enemies.includes(bossFight)) bossFight = null;
  }

  const groundY = (x, z) => {
    let y = world.baseY;
    for (const f of world.floors) {
      if (x < f.minX || x > f.maxX || z < f.minZ || z > f.maxZ) continue;
      if (f.y0 === f.y1) { y = f.y0; continue; }
      y = f.y0 + (f.y1 - f.y0) * (f.axis === 'x' ? (x - f.minX) / (f.maxX - f.minX) : (z - f.minZ) / (f.maxZ - f.minZ));
    }
    return y;
  };

  function setGateView(id, k) {
    const h = view.gates[id];
    const door = h?.userData.rig?.door;
    if (door) { door.position.y = door.userData.rest.pos.y - 7 * k; door.visible = k < 0.99; }
  }

  function setAltar(i, lit) {
    const h = view.altars[i];
    const f = h?.userData.rig?.flame;
    if (f) f.visible = lit;
    if (h && lit && !h.userData.glow) {
      const g = glowSprite(0xffe08a, 1.6, 0.9); g.position.y = 1.15; g.userData.keep = true; h.add(g); h.userData.glow = g;
    }
  }

  function placeDrop() {
    dropView?.removeFromParent();
    dropView = null;
    if (state.drop && state.drop.zone === zone.id) {
      dropView = glowSprite(0x9fe8ff, 2.2, 0.95);
      dropView.position.set(state.drop.x, groundY(state.drop.x, state.drop.z) + 0.8, state.drop.z);
      view.root.add(dropView);
    }
  }

  function freeUlyses() {
    const h = view.npcs.ulyses;
    if (!h) return;
    const rig = h.userData.rig;
    if (rig.flame) rig.flame.visible = false;
    for (const c of h.children) if (c.isSprite) c.visible = false;
  }

  /* ------------------------------------------------------------------ journey */
  function start(fresh) {
    if (fresh || !state) {
      const ng = state?.ng || 0;
      state = newState();
      state.ng = ng;
      if (secrets.lotusGiven) state.flaskLevel = 1;
    }
    p = null;
    mode = 'play';
    ui.showHud(true);
    loadZone(state.zone, state.brazier && BRAZIER_ZONE[state.brazier] === state.zone ? state.brazier : null);
    persist();
    showTutorial();
  }

  function showTutorial() {
    if (tutorialShown) return;
    tutorialShown = true;
    const lines = input.state.touch ? W.tutorialTouch : W.tutorial;
    lines.forEach((l, i) => setTimeout(() => { if (mode === 'play' && !ui.busy) ui.toast(l, 4.2); }, 4200 * i + 4000));
  }

  /* NG+: keep growth, start the story again */
  function newCycle() {
    const keep = { stats: state.stats, ka: state.ka, amulets: state.amulets, ng: state.ng + 1, flaskLevel: state.flaskLevel, extraFlasks: state.extraFlasks, weapons: state.weapons, weapon: state.weapon };
    state = { ...newState(), ...keep, equipped: state.equipped.filter(a => keep.amulets.includes(a)) };
    if (secrets.lotusGiven) state.flaskLevel = Math.max(1, state.flaskLevel);
    p = null;
    mode = 'play';
    ui.closePanel();
    ui.showHud(true);
    weighing?.dispose(); weighing = null;
    loadZone('isfet', null);
    persist();
  }

  /* ------------------------------------------------------------------ pointer lock */
  function relock() {
    if (input.state.touch || mode !== 'play') return;
    canvas.requestPointerLock?.()?.catch?.(() => {});
  }
  function unlockForUi() {
    if (document.pointerLockElement) { releasing = true; input.release(); setTimeout(() => { releasing = false; }, 300); }
    input.setEnabled(false);
  }
  function closeUi() {
    ui.closeDialogue(); ui.closePanel();
    input.setEnabled(true);
    input.clear();
    relock();
  }

  /* ------------------------------------------------------------------ dialogue */
  function talk(npcId, at = null, startNode = null) {
    const npc = W.npcs[npcId];
    if (!npc) return;
    unlockForUi();
    const c = ctx(at);
    let pendingAction = null;
    const show = id => {
      const node = npc.nodes[id];
      /* node effects apply when the node is shown */
      if (node.set) state.flags[node.set] = true;
      if (node.give && !state.items.includes(node.give)) { state.items.push(node.give); ui.toast(`Received: ${W.items[node.give]?.name ?? node.give}`); audio.pickup(); }
      if (node.take) state.items = state.items.filter(i => i !== node.take);
      if (node.learn && !state.spells.includes(node.learn)) {
        state.spells.push(node.learn);
        if (!state.spell || node.learn === 'isfet_flame') state.spell = node.learn === 'ra_utterance' && state.leftHand !== 'papyrus' ? state.spell : node.learn;
        p.spell = state.spell;
        ui.toast(`Learned: ${W.spells[node.learn].name}`);
      }
      if (node.deed) deed(node.deed);
      if (node.ka) state.ka += node.ka;
      if (node.action) pendingAction = node.action;
      const speaker = node.speaker || npc.name;
      if (speaker === 'Behemoth') { audio.purr(1.2); if (Math.random() < 0.5) setTimeout(() => audio.chuckle(), 400); }
      const choices = choicesOf(node, c).map(ch => ({
        label: ch.label,
        fn: () => {
          audio.ui();
          if (ch.next) return show(ch.next);
          closeUi();
          if (ch.action) runAction(ch.action, npcId, at);
        },
      }));
      ui.dialogue(speaker, textOf(node, c), choices, () => {
        if (node.next) return show(node.next);
        closeUi();
        if (pendingAction) { const a = pendingAction; pendingAction = null; runAction(a, npcId, at); }
      });
      if (node.next && choices.length === 0) { /* Continue goes to next */ }
    };
    show(startNode || entryNode(npc, c));
  }

  function line(name, text, then) {
    unlockForUi();
    ui.dialogue(name, text, null, () => { closeUi(); then?.(); });
  }

  function deed(k) {
    const before = tierName();
    addDeed(state, k);
    const after = tierName();
    if (k === 'confession' || k === 'mercy' || k === 'honestFare') ui.toast(after !== before ? `Your heart feels ${after}.` : 'Your heart feels a little lighter.');
    else ui.toast(after !== before ? `Your heart grows ${after}.` : 'Your heart grows heavier.');
  }

  function runAction(a, npcId, at) {
    const [kind, arg] = a.split(':');
    if (kind === 'shop') shopPanel();
    else if (kind === 'senet') startSenet();
    else if (kind === 'giveLotus') giveLotus();
    else if (kind === 'ferry') ferry();
    else if (kind === 'duel') startDuel();
    else if (kind === 'openGate') { state.flags[arg] = true; audio.sistrum(); }
    else if (kind === 'boss') startOptionalBoss(arg);
    else if (kind === 'weigh') startWeighing();
    else if (kind === 'barque') boardBarque();
    void npcId; void at;
  }

  /* ------------------------------------------------------------------ actions */
  function ferry() {
    state.flags.ferried = true;
    ui.flash('go');
    audio.sistrum();
    p.x = 0; p.z = 27; p.yaw = yaw = 0; pitch = 0;
    ui.toast('Khar-On poles you across the river of gold.');
  }

  /* the barque of Ra carries the Ba across the last of the night to the Hall */
  function boardBarque() {
    state.flags.barque = true;
    ui.flash('go');
    audio.sistrum();
    audio.fanfare();
    state.flags.lit_b4 = true;
    state.brazier = 'b4';
    loadZone('scales', 'b4');
    persist();
    ui.toast('The barque of Ra carries you through the last hour of the night.', 4);
  }

  function startDuel() {
    const def = ngDef(W.enemies.kharon, state.ng || 0);
    const h = view.npcs.kharon;
    const body = h.userData.rig.body;
    body.getWorldPosition(tmpV);
    const e = createEnemy({ ...def, static: true }, tmpV.x, Math.min(tmpV.z, 18.4), Math.PI);
    e.aggro = true; e.state = 'chase';
    const rec = { e, v: h, npcView: true, duel: true, offX: h.position.x - tmpV.x, offZ: h.position.z - e.z, baseYaw: h.rotation.y };
    enemies.push(rec);
    bossFight = rec;
    audio.roar();
  }

  function startOptionalBoss(id) {
    if (id !== 'ulyses') return;
    const bd = zone.boss;
    const def = ngDef(W.enemies.ulyses, state.ng || 0);
    const h = view.npcs.ulyses;
    const e = createEnemy(def, bd.x, bd.z, bd.yaw);
    e.y = groundY(bd.x, bd.z);
    e.aggro = true; e.state = 'chase'; e.cd = 1.2;
    const rec = { e, v: h, npcView: true, boss: true, optional: true };
    enemies.push(rec);
    bossFight = rec;
    audio.roar();
    ui.toast('Uly-Ses blazes.');
  }

  function giveLotus() {
    state.items = state.items.filter(i => i !== 'lotus_spirit');
    secrets.lotusGiven = true;
    state.flaskLevel = Math.max(state.flaskLevel, 1);
    setDerived(p, d(), true);
    persist();
    audio.purr(2.5);
    setTimeout(() => audio.chuckle(), 900);
    line('Behemoth', W.behemoth.lotus, () => ui.toast(`Canopic Flasks upgraded: ${p.d.maxFlasks} flasks, ${p.d.flaskHeal} life each.`, 4));
  }

  function startSenet() {
    unlockForUi();
    state.flags.senet_played = true;
    playSenet(audio, winner => {
      if (winner === 'you') {
        const first = !secrets.senetWon;
        secrets.senetWon = true;
        if (!state.amulets.includes('primus')) state.amulets.push('primus');
        audio.fanfare();
        persist();
        line('Behemoth', first ? W.behemoth.senet.win : W.behemoth.senet.again);
      } else if (winner === 'cat') {
        audio.chuckle();
        line('Behemoth', W.behemoth.senet.lose);
      } else line('Behemoth', W.behemoth.senet.quit);
    });
  }

  /* ------------------------------------------------------------------ braziers and panels */
  function sitAtBrazier(b) {
    const first = !state.flags[`lit_${b.id}`];
    state.flags[`lit_${b.id}`] = true;
    state.brazier = b.id;
    state.zone = zone.id;
    setDerived(p, d(), true);
    p.state = 'idle';
    /* lesser enemies wake again; bosses keep their fate */
    spawnEnemies();
    persist();
    audio.brazier();
    ui.flash('go');
    brazierPanel(b, first ? 'The Solar Brazier takes your light and gives it back doubled. Your journey is remembered here.' : rng.pick(state.ng && rng.next() < 0.5 ? W.behemoth.ngRestLines : W.behemoth.restLines));
  }

  function brazierPanel(b, msg) {
    unlockForUi();
    const lv = levelOf(state.stats);
    ui.panel('SOLAR BRAZIER',
      el('p', { class: 'muted', text: msg }),
      el('p', {}, `Level ${lv} · Ka ${state.ka} · Heart: ${tierName()} · Deaths: ${state.deaths}`),
      el('div', { class: 'row' },
        el('button', { type: 'button', on: { click: () => levelPanel(b) } }, 'Spend Ka'),
        el('button', { type: 'button', on: { click: () => equipPanel(b) } }, 'Equipment'),
        el('button', { type: 'button', class: 'lapis', on: { click: () => { ui.closePanel(); talkBehemoth(b.id); } } }, 'Talk to Behemoth'),
        el('button', { type: 'button', class: 'secondary', on: { click: () => closeUi() } }, 'Leave')));
  }

  function levelPanel(b) {
    const cost = levelCost(levelOf(state.stats));
    ui.panel('SPEND KA',
      el('p', {}, `Ka: ${state.ka}. Next level costs ${cost}.`),
      ...STAT_KEYS.map(k => el('div', { class: 'stat' },
        el('span', {}, el('b', { text: k === 'maat' ? "Ma'at" : k[0].toUpperCase() + k.slice(1) }), ' ', el('small', { text: STAT_INFO[k] })),
        el('span', { text: String(state.stats[k]) }),
        el('button', { type: 'button', disabled: state.ka < cost, on: { click: () => {
          const left = levelUp(state.stats, k, state.ka);
          if (left >= 0) { state.ka = left; audio.sistrum(0.6); setDerived(p, d(), true); persist(); }
          levelPanel(b);
        } } }, '+'))),
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'secondary', on: { click: () => brazierPanel(b, 'Sunlight settles into your bones.') } }, 'Back')));
  }

  function equipPanel(b) {
    const max = 3;
    const rows = state.amulets.map(id => {
      const a = amulets[id];
      const on = state.equipped.includes(id);
      return el('div', { class: 'item' },
        el('span', {}, el('b', { text: a.name }), el('small', { text: a.text })),
        el('button', { type: 'button', class: on ? 'lapis' : '', disabled: !on && state.equipped.length >= max, on: { click: () => {
          state.equipped = on ? state.equipped.filter(x => x !== id) : [...state.equipped, id];
          setDerived(p, d()); persist(); equipPanel(b);
        } } }, on ? 'Worn' : 'Wear'));
    });
    const hasBook = state.items.includes('papyrus');
    const spells = state.spells.filter(s => s !== 'ra_utterance' || state.leftHand === 'papyrus');
    ui.panel('EQUIPMENT',
      el('p', { class: 'muted', text: `Amulets worn: ${state.equipped.length}/${max}.` }),
      el('div', { class: 'row' },
        el('span', { text: 'Right hand:' }),
        ...state.weapons.map(w => el('button', { type: 'button', class: state.weapon === w ? 'lapis' : '', title: W.weapons[w]?.text || '', on: { click: () => { state.weapon = w; apply(); } } }, WEAPONS[w].name))),
      state.weapon === 'twin' ? el('p', { class: 'muted', text: 'The twin blades fill both hands: no buckler, a narrower Golden Parry, and blocking lets some of each blow through.' }) : null,
      el('div', { class: 'row' },
        el('span', { text: 'Left hand:' }),
        el('button', { type: 'button', class: state.leftHand !== 'papyrus' ? 'lapis' : '', on: { click: () => { state.leftHand = 'buckler'; if (state.spell === 'ra_utterance') state.spell = state.spells.includes('isfet_flame') ? 'isfet_flame' : null; apply(); } } }, 'Ankh Mirror-Buckler'),
        hasBook ? el('button', { type: 'button', class: state.leftHand === 'papyrus' ? 'lapis' : '', on: { click: () => { state.leftHand = 'papyrus'; if (state.spells.includes('ra_utterance')) state.spell = 'ra_utterance'; apply(); } } }, 'Book of the Dead') : null),
      el('div', { class: 'row' },
        el('span', { text: 'Spell:' }),
        ...(spells.length ? spells.map(s => el('button', { type: 'button', class: state.spell === s ? 'lapis' : '', on: { click: () => { state.spell = s; apply(); } } }, W.spells[s].name)) : [el('span', { class: 'muted', text: 'none learned' })])),
      el('div', { class: 'items' }, ...(rows.length ? rows : [el('p', { class: 'muted', text: 'No amulets yet. Behemoth sells some; others are earned.' })])),
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'secondary', on: { click: () => brazierPanel(b, 'The brazier hums approvingly.') } }, 'Back')));
    function apply() {
      vm.setLeft(state.leftHand); avatar.setLeft(state.leftHand);
      vm.setWeapon(state.weapon); avatar.setWeapon(state.weapon);
      p.spell = state.spell; p.weapon = state.weapon;
      setDerived(p, d()); persist(); equipPanel(b);
    }
  }

  function shopPanel() {
    unlockForUi();
    const forSale = Object.entries(amulets).filter(([id, a]) => a.cost && !state.amulets.includes(id));
    const blades = Object.entries(W.weapons).filter(([id, w]) => w.cost && !state.weapons.includes(id));
    ui.panel("BEHEMOTH'S AMULETS",
      el('p', { class: 'muted', text: W.behemoth.shop }),
      el('p', {}, `Ka: ${state.ka}`),
      el('div', { class: 'items' }, ...(forSale.length ? forSale.map(([id, a]) => el('div', { class: 'item' },
        el('span', {}, el('b', { text: `${a.name} · ${a.cost} Ka` }), el('small', { text: a.text })),
        el('button', { type: 'button', disabled: state.ka < a.cost, on: { click: () => {
          state.ka -= a.cost; state.amulets.push(id); audio.pickup(); audio.purr(0.8); persist(); shopPanel();
        } } }, 'Buy'))) : [el('p', { text: 'Sold out. You have bought everything I was willing to admit I had.' })])),
      blades.length ? el('p', { class: 'muted', text: W.behemoth.blades }) : null,
      el('div', { class: 'items' }, ...blades.map(([id, w]) => el('div', { class: 'item' },
        el('span', {}, el('b', { text: `${WEAPONS[id].name} · ${w.cost} Ka` }), el('small', { text: w.text })),
        el('button', { type: 'button', disabled: state.ka < w.cost, on: { click: () => {
          state.ka -= w.cost; state.weapons.push(id); audio.pickup(); audio.purr(0.8); persist();
          ui.toast(`${WEAPONS[id].name}: choose it under Equipment at a brazier.`, 3); shopPanel();
        } } }, 'Buy')))),
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'secondary', on: { click: () => closeUi() } }, 'Done')));
  }

  function talkBehemoth(at) {
    if (at === 'b2') {
      talkStreak.n = talkStreak.at === 'b2' ? talkStreak.n + 1 : 1;
      talkStreak.at = 'b2';
      if (talkStreak.n >= 3 && state.flags.met_b2) { talkStreak.n = 0; talk('behemoth', at, 'senet_offer'); return; }
    } else talkStreak = { at, n: 0 };
    talk('behemoth', at);
  }

  /* ------------------------------------------------------------------ interactions */
  function findInteractable() {
    let best = null, bd = Infinity;
    const consider = (x, z, range, label, fn, y = null) => {
      const dd = Math.hypot(p.x - x, p.z - z);
      if (dd > range || (y !== null && Math.abs(p.y - y) > 3)) return;
      /* prefer what you are looking at */
      const off = Math.abs(wrap(Math.atan2(x - p.x, z - p.z) - p.yaw));
      const score = dd + off * 2;
      if (score < bd) { bd = score; best = { label, fn }; }
    };
    for (const b of zone.braziers) {
      consider(b.x, b.z, 2.6, state.flags[`lit_${b.id}`] ? 'Rest at the Solar Brazier' : 'Kindle the Solar Brazier', () => sitAtBrazier(b));
      consider(b.cat.x, b.cat.z, 3.2, 'Talk to Behemoth', () => talkBehemoth(b.id));
    }
    for (const n of zone.npcs) {
      if (bossFight && bossFight.npcView && bossFight.v === view.npcs[n.id]) continue;
      const name = W.npcs[n.id].name;
      consider(n.x, n.z, n.range, `Talk to ${name}`, () => talk(n.id), groundY(n.x, n.z));
    }
    for (const pk of zone.pickups) if (!state.pickups.includes(pk.id)) consider(pk.x, pk.z, 1.8, 'Pick up', () => pickup(pk), pk.y ?? 0);
    for (const a of zone.altars || []) {
      if (state.altars.includes(a.i)) continue;
      consider(a.x, a.z, 2.2, 'Speak at the altar', () => confess(a), a.y);
    }
    for (const g of zone.gates) if (!gateOpen(g) && g.closedText) consider(g.x, g.z - 1.5, 3, 'Examine the gate', () => line('The gate', g.closedText));
    for (const s of zone.inscriptions || []) consider(s.x, s.z, 2.4, 'Read the inscription', () => line('Inscription', W.inscriptions[s.key]));
    return best;
  }

  function pickup(pk) {
    state.pickups.push(pk.id);
    view.pickups[pk.id].visible = false;
    audio.pickup();
    if (pk.id === 'heart_scarab_30b') { state.amulets.push('heart_scarab_30b'); secrets.scarabFound = true; }
    else if (amulets[pk.id]) { if (!state.amulets.includes(pk.id)) state.amulets.push(pk.id); }
    else state.items.push(pk.id);
    persist();
    line('Found', W.pickups[pk.id]);
  }

  function confess(a) {
    unlockForUi();
    const text = W.confessions[a.i];
    ui.dialogue(`Altar ${a.i + 1} of 42`, `Carved into the alabaster, waiting for a voice:\n\n"${text}"`, [
      { label: 'Speak it truly.', fn: () => {
        state.altars.push(a.i);
        setAltar(a.i, true);
        addDeed(state, 'confession');
        state.ka += 30;
        audio.sistrum(0.7);
        closeUi();
        const n = state.altars.length;
        if (n === 7) ui.toast('Seven truths spoken. Somewhere above, a gate unbolts.', 3.5);
        else if (n === 42) {
          state.amulets.push('feather_amulet');
          audio.fanfare();
          line('The forty-second altar', 'Forty-two truths. The last altar opens like a hand and gives you a feather of white gold: the Feather of Ma\'at amulet. Wear it, and the scales will remember this afternoon.');
        } else ui.toast(`Truth spoken (${n}/42). Your heart feels lighter.`);
        persist();
      } },
      { label: 'Walk away.', fn: () => closeUi() },
    ]);
  }

  /* ------------------------------------------------------------------ death */
  function die() {
    mode = 'dead';
    deathTimer = 0;
    state.deaths++;
    audio.death();
    if (state.ka > 0) state.drop = { zone: zone.id, x: p.x, z: p.z, ka: state.ka };
    else state.drop = null;
    state.ka = 0;
    p.lock = null;
  }

  function respawn() {
    const at = state.brazier;
    const z = BRAZIER_ZONE[at] || 'isfet';
    mode = 'play';
    if (bossFight?.duel) { enemies = enemies.filter(r => r !== bossFight); resetDuelView(bossFight); }
    if (bossFight?.optional) enemies = enemies.filter(r => r !== bossFight);
    bossFight = null;
    loadZone(z, state.flags[`lit_${at}`] ? at : null);
    persist();
    const b = zone.braziers.find(x => x.id === at);
    if (b) talkLine(b.id);
  }

  function talkLine(at) {
    audio.chuckle();
    line('Behemoth', rng.pick(state.ng && rng.next() < 0.6 ? W.behemoth.ngDeathMocks : W.behemoth.deathMocks));
    void at;
  }

  function resetDuelView(rec) {
    rec.v.rotation.y = rec.baseYaw;
    const body = rec.v.userData.rig.body;
    if (body) body.rotation.y = 0;
  }

  /* ------------------------------------------------------------------ the Weighing */
  function startWeighing() {
    mode = 'weighing';
    ui.showHud(false);
    unlockForUi();
    const dd = d();
    const verdict = weigh(state.heart, { spell30b: dd.spell30b, adjust: dd.heartAdjust });
    avatar.visible = false;
    weighing = createWeighing({ scene, camera, audio, view, zone, verdict, fx });
    weighing.onDone = () => endingPanel(verdict.outcome);
  }

  function endingPanel(outcome) {
    const E = W.endings[outcome];
    if (!secrets.endings.includes(outcome)) secrets.endings.push(outcome);
    persist();
    unlockForUi();
    ui.panel(E.title,
      el('p', { class: 'ending', text: E.text }),
      el('p', { class: 'ending' }, el('b', { text: 'Behemoth: ' }), E.behemoth),
      el('p', { class: 'muted', text: `Endings seen: ${secrets.endings.length}/3 · Deaths: ${state.deaths} · Heart weight: ${state.heart}` }),
      el('div', { class: 'row' },
        el('button', { type: 'button', on: { click: () => newCycle() } }, outcome === 'devoured' ? 'Wake on the riverbank (keep your growth)' : 'Walk the Duat again (keep your growth)'),
        el('button', { type: 'button', class: 'secondary', on: { click: () => { ui.closePanel(); toTitle(); } } }, 'Return to title')));
  }

  function toTitle() {
    mode = 'title';
    weighing?.dispose(); weighing = null;
    ui.showHud(false);
    input.release();
    input.setEnabled(false);
    showTitle();
  }

  /* ------------------------------------------------------------------ pause */
  function pausePanel() {
    if (ui.busy || mode !== 'play') return;
    unlockForUi();
    ui.panel('PAUSED',
      el('p', { class: 'muted', text: `${W.zones[zone.id].name} · Heart: ${tierName()} · Ka ${state.ka}` }),
      el('div', { class: 'row' },
        el('button', { type: 'button', on: { click: () => closeUi() } }, 'Resume'),
        el('button', { type: 'button', class: 'secondary', on: { click: () => { audio.setMuted(!audio.muted); ui.toast(audio.muted ? 'Sound off' : 'Sound on'); } } }, 'Toggle sound'),
        el('button', { type: 'button', class: 'secondary', on: { click: () => { ui.closePanel(); toTitle(); } } }, 'Quit to title')),
      el('p', { class: 'muted', text: 'Your journey is saved whenever you rest at a Solar Brazier.' }));
  }

  /* ------------------------------------------------------------------ events */
  function handleEvents() {
    for (const x of ev) {
      switch (x.type) {
        case 'swing': audio.swing(x.heavy); break;
        case 'hit':
          if (x.how === 'flash') break;
          audio.clash(x.how === 'riposte' || x.how === 'heavy' ? 1.2 : 0.8); audio.hit();
          fx.spray(x.target.x, x.target.y + 1.3, x.target.z, x.how === 'riposte' ? 30 : 12);
          fx.flash(x.target.x, x.target.y + 1.3, x.target.z, x.how === 'riposte' ? 0xffffff : 0xffd36a, x.how === 'riposte' ? 3.5 : 1.4, 0.25);
          shake = Math.max(shake, x.how === 'riposte' ? 0.25 : 0.08);
          freezeT = Math.max(freezeT, x.how === 'riposte' ? 0.13 : x.how === 'heavy' ? 0.08 : 0.045);
          if (x.how === 'heavy' || x.how === 'riposte') fx.dust(x.target.x, x.target.y, x.target.z, 5, 1.2);
          if (x.how === 'riposte') ui.toast('Riposte!', 1);
          break;
        case 'kill': onKill(x.target); break;
        case 'yield': onYield(x.target); break;
        case 'strike': {
          const k = x.whirl ? 'riposte' : x.thrust ? 'heavy' : x.kind;
          fx.slash(p.x, p.y + (k === 'heavy' ? 1.05 : 1.15), p.z, p.yaw + (x.whirl ? Math.PI : 0), k, x.combo % 2 ? -1 : 1);
          if (x.whirl) fx.slash(p.x, p.y + 1.1, p.z, p.yaw, 'riposte', -1);
          break;
        }
        case 'shot': audio.swing(x.n > 1); break;
        case 'geyser-warn': fx.ring(x.h.x, groundY(x.h.x, x.h.z), x.h.z, x.h.r, 0xff6a1a, 1.0); view.vents?.[zone.hazards.indexOf(x.h)]?.userData.warn(); break;
        case 'geyser': {
          const y = groundY(x.h.x, x.h.z);
          fx.flash(x.h.x, y + 1.5, x.h.z, 0xff7a2a, 4, 0.5, 0.6);
          fx.spray(x.h.x, y + 0.4, x.h.z, 26, 9);
          fx.dust(x.h.x, y, x.h.z, 4, 1.2);
          if (Math.hypot(p.x - x.h.x, p.z - x.h.z) < 9) { audio.clash(0.5); shake = Math.max(shake, 0.06); }
          view.vents?.[zone.hazards.indexOf(x.h)]?.userData.burst();
          break;
        }
        case 'parry':
          audio.parry(); ui.flash('go'); shake = 0.15;
          slowT = 0.45; slowK = 0.3;
          fx.ring(p.x, p.y, p.z, 5, 0xffe6a0, 0.55);
          fx.flash(p.x + Math.sin(p.yaw) * 1.2, p.y + 1.4, p.z + Math.cos(p.yaw) * 1.2, 0xfff0b0, 5, 0.45);
          fx.spray(p.x + Math.sin(p.yaw) * 1.2, p.y + 1.4, p.z + Math.cos(p.yaw) * 1.2, 30, 7);
          break;
        case 'block': audio.block(); shake = Math.max(shake, 0.06); break;
        case 'guard-break': audio.hurt(); ui.toast('Guard broken!', 1.2); break;
        case 'hurt': audio.hurt(); ui.flash('hurt'); shake = Math.max(shake, 0.2); break;
        case 'dodge': audio.dodge(); break;
        case 'dodged': break;
        case 'death': die(); break;
        case 'heal': audio.flask(); fx.flash(p.x, p.y + 1, p.z, 0x9fe8ff, 2, 0.5, 0.5); break;
        case 'empty-flask': ui.toast('Your Canopic Flasks are empty.', 1.5); break;
        case 'no-spell': ui.toast('No spell prepared. Learn one, then choose it at a brazier.', 2); break;
        case 'chaos-spell': audio.spell(true); deed('chaosSpell'); break;
        case 'utterance': audio.spell(false); fx.ring(p.x, p.y, p.z, x.radius, 0xffe08a, 0.5); fx.flash(p.x, p.y + 1.2, p.z, 0xffe08a, 6, 0.4, 0.8); break;
        case 'telegraph': audio.telegraph(!!x.target.def.boss); break;
        case 'enemy-strike':
          if (x.attack.kind === 'slam' || x.attack.kind === 'pulse') { fx.ring(x.target.x, x.target.y, x.target.z, x.attack.range + x.target.radius, x.attack.kind === 'pulse' ? 0xffd060 : 0xff9a3a, 0.45); shake = Math.max(shake, 0.12); }
          if (x.attack.kind === 'slam') fx.dust(x.target.x + Math.sin(x.target.yaw) * 1.6, x.target.y, x.target.z + Math.cos(x.target.yaw) * 1.6, 8, 1.6);
          break;
        case 'beam':
          /* Apep's eclipse is a beam of night, violet-black; Uly-Ses' is sunlight */
          fx.sunBeam(x.x0, p.y + 1.3, x.z0, x.x1, x.z1, x.target?.kind === 'apep' ? 0x6a3aff : undefined);
          if (!x.sweep || time % 0.3 < 0.07) audio.spell(false);
          break;
        case 'phase':
          audio.roar(); ui.toast(`${x.target.def.name} burns brighter!`, 2);
          fx.flash(x.target.x, x.target.y + 2, x.target.z, 0xff7a2a, 6, 0.8, 1.2);
          shake = Math.max(shake, 0.3);
          break;
        case 'summon': summon(x.target, x.kind, x.n); break;
        case 'feint': audio.dodge(); break;
        case 'alert': break;
        case 'fizzle': fx.flash(x.x, x.y, x.z, x.kind === 'isfet' || x.kind === 'fire_arrow' ? 0xff6a2a : 0xffe070, x.kind === 'arrow' ? 0.8 : 1.5, 0.25); break;
        case 'poise-break': ui.toast('Staggered! Strike now.', 1); break;
      }
    }
    ev.length = 0;
  }

  function onKill(e) {
    state.ka += e.def.ka;
    fx.flash(e.x, e.y + 1.2, e.z, 0xffe9a0, 3, 0.6);
    fx.kaMotes(e.x, e.y + 1.2, e.z, e.def.boss ? 40 : Math.min(18, 6 + Math.round(e.def.ka / 20)), p);
    if (e.def.passive) { deed('killPassive'); return; }
    if (e.def.boss) {
      if (!state.bosses.includes(e.kind)) state.bosses.push(e.kind);
      if (e.def.drop && !state.amulets.includes(e.def.drop)) state.amulets.push(e.def.drop);
      if (e.def.weapon && !state.weapons.includes(e.def.weapon)) {
        state.weapons.push(e.def.weapon);
        setTimeout(() => ui.toast(`Received: ${WEAPONS[e.def.weapon].name}. Choose it under Equipment at a brazier.`, 4), 4200);
      }
      audio.fanfare();
      ui.flash('go');
      ui.zoneCard({ ulyses: 'THE PILLAR GROWS DIM', apep: 'THE SERPENT SINKS' }[e.kind] || 'THE HERALD FALLS SILENT');
      ui.toast(`+${e.def.ka} Ka. Received: ${amulets[e.def.drop]?.name}`, 4);
      const rec = enemies.find(r => r.e === e);
      if (bossFight === rec) bossFight = null;
      if (e.kind === 'ulyses') { freeUlyses(); enemies = enemies.filter(r => r !== rec); setTimeout(() => talk('ulyses'), 1800); }
      persist();
    }
  }

  /* the Herald's second phase calls jackals out of the dark at its flanks */
  function summon(src, type, n) {
    if (!W.enemies[type]) return;
    const def = ngDef(W.enemies[type], state.ng || 0);
    for (let i = 0; i < n; i++) {
      const a = src.yaw + (i % 2 ? 1 : -1) * (1.6 + i * 0.3);
      const x = src.x + Math.sin(a) * (src.radius + 2.2), z = src.z + Math.cos(a) * (src.radius + 2.2);
      const e = createEnemy({ ...def, leash: 99 }, x, z, src.yaw);
      e.y = groundY(x, z); e.aggro = true; e.state = 'chase'; e.cd = 1.2 + i * 0.6;
      const v = createEnemyView(assets, def, fx);
      view.root.add(v);
      enemies.push({ e, v, spawn: { x, z }, summoned: true });
      fx.flash(x, e.y + 1, z, 0xff8a3a, 3, 0.5, 0.6);
      fx.dust(x, e.y, z, 8, 1.4);
    }
  }

  function onYield(e) {
    const rec = enemies.find(r => r.e === e);
    enemies = enemies.filter(r => r !== rec);
    bossFight = null;
    if (rec) resetDuelView(rec);
    state.flags.kharon_yielded = true;
    state.ka += e.def.ka;
    audio.fanfare();
    setTimeout(() => talk('kharon'), 700);
  }

  /* ------------------------------------------------------------------ frame */
  function frame(dt) {
    if (freezeT > 0) { freezeT -= dt; dt *= 0.04; }
    else if (slowT > 0) { slowT -= dt; dt *= slowK; }
    time += dt;
    if (mode === 'weighing') {
      weighing?.update(dt);
      fx.update(dt);
      renderer.follow(camera.position.x, camera.position.y - EYE, camera.position.z, time);
      return;
    }
    if (mode !== 'play' && mode !== 'dead') return;
    input.poll();
    const busy = ui.busy || !document.getElementById('senet').hidden;

    /* look */
    const [lx, ly] = input.takeLook();
    if (!busy) {
      yaw -= lx;
      pitch = Math.max(-1.35, Math.min(1.25, pitch - ly));
    }
    if (p.lock) {
      if (!p.lock.alive || dist(p, p.lock) > 26) p.lock = null;
      else {
        const want = angleTo(p, p.lock);
        yaw += wrap(want - yaw) * Math.min(1, dt * 10);
        const dy = (p.lock.y + (p.lock.def.boss ? 2.2 : 1.55)) - (p.y + EYE);
        pitch += (Math.atan2(dy, dist(p, p.lock)) - pitch) * Math.min(1, dt * 6);
      }
    }
    p.guardHeld = input.state.guard && !busy;
    faceBody(dt, busy);

    /* actions */
    input.drain(a => {
      if (busy || mode !== 'play') return;
      if (a === 'interact') { if (current) { current.fn(); } return; }
      if (a === 'lock') { p.lock = p.lock ? pickLockTarget(p, enemiesAlive(), p.lock) : pickLockTarget(p, enemiesAlive()); if (!p.lock) ui.toast('Nothing to lock on to.', 1); return; }
      if (a === 'pause') { pausePanel(); return; }
      if (a === 'view') { setView(!third); return; }
      if (a === 'unlocked') { if (!releasing) pausePanel(); return; }
      if (a === 'touch-on') return;
      press(p, a);
    });

    /* simulate */
    const sdt = busy ? 0 : dt;
    if (sdt > 0) {
      const mx = input.state.moveX, my = input.state.moveY;
      const wx = Math.sin(yaw) * my - Math.cos(yaw) * mx;
      const wz = Math.cos(yaw) * my + Math.sin(yaw) * mx;
      const list = enemiesSim();
      updatePlayer(p, sdt, mode === 'dead' ? 0 : wx, mode === 'dead' ? 0 : wz, world, list, ev);
      coordinateEnemies(list, p, world);
      for (const r of enemies) {
        if (r.dormant) continue;
        updateEnemy(r.e, sdt, p, world, rng, ev);
        if (r.duel && r.e.alive) { r.e.x = Math.max(-8, Math.min(8, r.e.x + Math.max(-2 * sdt, Math.min(2 * sdt, p.x - r.e.x)))); }
      }
      if (zone.hazards) updateHazards(zone.hazards, p.clock, sdt, p, list, ev);
      updateProjectiles(world, sdt, p, list, ev);
      handleEvents();
      bossLogic();
      gatesLogic(sdt);
      dropLogic();
    }

    if (mode === 'dead') {
      deathTimer += dt;
      if (deathTimer > 0.6 && deathTimer - dt <= 0.6) {
        unlockForUi();
        ui.panel('YOUR BA FLICKERS', el('p', { class: 'ending', text: 'The light leaves your eyes and returns, a little embarrassed, to the last brazier you trusted.' }),
          el('p', { class: 'muted', text: state.drop ? `Your ${state.drop.ka} Ka lies where you fell. Walk there to take it back.` : '' }),
          el('div', { class: 'row' }, el('button', { type: 'button', on: { click: () => { ui.closePanel(); input.setEnabled(true); respawn(); } } }, 'Return to the brazier')));
      }
    }

    /* interactions */
    current = mode === 'play' && !busy && p.state !== 'dead' ? findInteractable() : null;
    ui.prompt(current ? (input.state.touch ? `Talk · ${current.label}` : `[E] ${current.label}`) : '');
    if (talkStreak.at) {
      const b = zone.braziers.find(x => x.id === talkStreak.at);
      if (!b || Math.hypot(p.x - b.x, p.z - b.z) > 7) talkStreak = { at: null, n: 0 };
    }

    /* storm in the colonnade */
    const storm = zone.storm && p.z > zone.storm.minZ && p.z < zone.storm.maxZ ? 1 : 0;
    renderer.setStorm(storm * 0.6);
    audio.setWind(zone.id === 'isfet' ? 0.6 : 0.3, storm);

    updateCamera(dt);
    updateViews(dt);
    fx.syncProjectiles(world.projectiles);
    fx.update(dt);
    vm.update(p, dt, (input.state.moveX || input.state.moveY) && p.state === 'idle');
    if (third) avatar.update(p, dt);
    ui.hud(p, state, tierName());
    ui.boss(bossFight && bossFight.e.alive ? bossFight.e : null);
    lockMarker();
    sunGlare();
  }

  function enemiesSim() {
    const out = enemiesSim.list || (enemiesSim.list = []);
    out.length = 0;
    for (const r of enemies) if (!r.dormant) out.push(r.e);
    return out;
  }
  const enemiesAlive = () => enemies.filter(r => r.e.alive && !r.dormant).map(r => r.e);

  function bossLogic() {
    const bd = zone.boss;
    if (!bd || bd.optional) return;
    const rec = enemies.find(r => r.boss && !r.optional);
    if (!rec) return;
    if (rec.dormant && p.z > bd.trigger && p.state !== 'dead') {
      rec.dormant = false;
      rec.e.aggro = true; rec.e.state = 'chase';
      bossFight = rec;
      audio.roar();
      ui.zoneCard(rec.e.def.name.toUpperCase());
    }
    if (rec.dormant && p.z < bd.trigger - 1 && bossFight === rec) bossFight = null;
  }

  function gatesLogic(dt) {
    for (const g of zone.gates) {
      const open = gateOpen(g);
      const b = world.gates[g.id];
      /* never close a gate on top of the player */
      if (!open && b.off && Math.abs(p.z - g.z) < 1.2 && Math.abs(p.x - g.x) < 3) continue;
      b.off = open;
      const k = gateAnim[g.id];
      const target = open ? 1 : 0;
      if (k !== target) {
        gateAnim[g.id] = Math.max(0, Math.min(1, k + Math.sign(target - k) * dt * 0.8));
        setGateView(g.id, gateAnim[g.id]);
        if (k === 0 && target === 1) audio.sistrum(0.5);
      }
    }
    if (zone.exit && p.z > zone.exit.z && mode === 'play') {
      const next = zone.exit.to;
      ui.flash('go');
      const first = { truths: 'b3', fire: 'b5', scales: 'b4' }[next];
      state.flags[`lit_${first}`] = true;
      state.brazier = first;
      loadZone(next, first);
      persist();
    }
  }

  function dropLogic() {
    if (!dropView || !state.drop) return;
    if (Math.hypot(p.x - state.drop.x, p.z - state.drop.z) < 1.6) {
      state.ka += state.drop.ka;
      ui.toast(`You gather your lost light: +${state.drop.ka} Ka`);
      audio.pickup();
      state.drop = null;
      placeDrop();
    }
  }

  /* First person, lock-on, guard and spells: the body faces the camera. Free third person: the Ba
     turns toward where it walks, and may still steer the start of a swing. */
  function faceBody(dt, busy) {
    const s = p.state;
    if (!third || p.lock || p.guardHeld || s === 'guard' || s === 'parry' || s === 'spell') { p.yaw = yaw; return; }
    const mx = busy ? 0 : input.state.moveX, my = busy ? 0 : input.state.moveY;
    if (!mx && !my) return;
    const want = Math.atan2(Math.sin(yaw) * my - Math.cos(yaw) * mx, Math.cos(yaw) * my + Math.sin(yaw) * mx);
    let rate = 0;
    if (s === 'idle' || s === 'flask') rate = 11;
    else if ((s === 'light' || s === 'heavy' || s === 'riposte') && p.t < 0.12) rate = 30;
    if (rate) p.yaw += Math.max(-rate * dt, Math.min(rate * dt, wrap(want - p.yaw)));
  }

  function setView(on) {
    third = on;
    try { storage.setItem?.('duat.view', on ? 'third' : 'first'); } catch { /* private mode */ }
    const b = document.getElementById('view-btn');
    if (b) b.textContent = on ? '1P' : '3P';
    ui.toast(on ? 'Third-person view' : 'First-person view', 1.2);
  }

  /* how far the camera can back away from (px, pz) along -(fx, fz) before a wall or column */
  function camRoom(px, pz, fx, fz, want) {
    const cl = world.circles, bx = world.boxes;
    for (let s = 0.3; s <= want; s += 0.15) {
      const x = px - fx * s, z = pz - fz * s;
      for (let i = 0; i < cl.length; i++) { const c = cl[i]; if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + 0.25) ** 2) return Math.max(0.6, s - 0.3); }
      for (let i = 0; i < bx.length; i++) { const b = bx[i]; if (!b.off && x > b.minX - 0.25 && x < b.maxX + 0.25 && z > b.minZ - 0.25 && z < b.maxZ + 0.25) return Math.max(0.6, s - 0.3); }
    }
    return want;
  }

  function updateCamera(dt) {
    shake = Math.max(0, shake - dt * 1.5);
    const bob = p.state === 'idle' && (input.state.moveX || input.state.moveY) ? Math.sin(time * 9) * 0.035 : 0;
    const deadDrop = p.state === 'dead' ? Math.min(1.1, p.t * 1.5) : 0;
    const dodgeDip = p.state === 'dodge' ? Math.sin(Math.min(1, p.t / 0.46) * Math.PI) * 0.35 : 0;
    const jx = (Math.random() - 0.5) * shake * 0.3, jy = (Math.random() - 0.5) * shake * 0.3, jz = (Math.random() - 0.5) * shake * 0.3;
    vm.root.visible = !third;
    avatar.visible = third;
    if (third) {
      /* over the right shoulder, pulled in when a wall or a column is in the way */
      const cp = Math.cos(pitch), fx = Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = Math.cos(yaw) * cp;
      const sh = 0.55, px = p.x - Math.cos(yaw) * sh, pz = p.z + Math.sin(yaw) * sh, py = p.y + 1.6 - deadDrop * 0.6;
      const h = Math.hypot(fx, fz) || 1;
      const room = camRoom(px, pz, fx / h, fz / h, 3.4 * h) / h;
      camDist = room < camDist ? room : camDist + (room - camDist) * Math.min(1, dt * 3);
      const cx = px - fx * camDist, cz = pz - fz * camDist;
      const cy = Math.max(groundAt(world, cx, cz) + 0.35, py - fy * camDist);
      camera.position.set(cx + jx, cy + jy, cz + jz);
      camera.rotation.set(pitch, yaw + Math.PI, 0);
    } else {
      camera.position.set(p.x + jx, p.y + EYE + bob - deadDrop - dodgeDip + jy, p.z + jz);
      camera.rotation.set(pitch, yaw + Math.PI, p.state === 'dead' ? Math.min(0.5, p.t * 0.6) : 0);
    }
    renderer.follow(p.x, p.y, p.z, time);
  }

  function updateViews(dt) {
    for (const r of enemies) animateEnemy(r, dt, time, p);
    for (const id of Object.keys(view.cats)) idleCat(view.cats[id], id);
    for (const c of view.perches) idleCat(c);
    for (const b of Object.values(view.braziers)) {
      const f = b.userData.rig.flame;
      if (f) { f.scale.y = 1 + Math.sin(time * 9 + b.position.x) * 0.12; f.rotation.y += dt * 2; }
      b.userData.light.intensity = 6 + Math.sin(time * 13) * 1.2;
      b.userData.glow.material.opacity = 0.75 + Math.sin(time * 7) * 0.1;
    }
    for (const id of Object.keys(view.pickups)) { const h = view.pickups[id]; h.rotation.y += dt * 1.5; }
    for (const v of view.vents || []) v.userData.update(dt);
    const ra = view.npcs.ra;
    if (ra) { ra.position.y = -0.2 + Math.sin(time * 0.9) * 0.05; ra.rotation.z = Math.sin(time * 0.7) * 0.015; }
    if (dropView) dropView.material.opacity = 0.7 + Math.sin(time * 4) * 0.25;
    const ul = view.npcs.ulyses;
    if (ul && !state.bosses.includes('ulyses')) { const f = ul.userData.rig.flame; if (f) f.scale.setScalar(1 + Math.sin(time * 3) * 0.04); }
  }

  /* Behemoth's idle life: tail flicks, looks at you, and sometimes fiddles with the lamp. */
  function idleCat(h, id) {
    const rig = h.userData.rig;
    if (rig.tail) rig.tail.rotation.y = Math.sin(time * 1.7 + h.position.x) * 0.5;
    if (rig.head) {
      const want = Math.atan2(p.x - h.position.x, p.z - h.position.z) - h.rotation.y;
      rig.head.rotation.y = Math.max(-0.9, Math.min(0.9, wrap(want)));
    }
    if (rig.armR) rig.armR.rotation.x = (rig.armR.userData.rest?.rot.x ?? 0) - 0.4 - Math.sin(time * 0.8 + (id ? 1 : 0)) * 0.25;
  }

  function lockMarker() {
    if (!p.lock || !p.lock.alive) { ui.lockAt(null); return; }
    tmpV.set(p.lock.x, p.lock.y + (p.lock.def.boss ? 2 : 1.3), p.lock.z).project(camera);
    if (tmpV.z > 1) { ui.lockAt(null); return; }
    ui.lockAt((tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight);
  }

  function sunGlare() {
    const s = renderer.sunDir;
    tmpV.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const dot = tmpV.dot(s);
    if (dot < 0.6) { ui.glare(0, 0, 0); return; }
    tmpV.copy(s).multiplyScalar(100).add(camera.position).project(camera);
    ui.glare((tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight, Math.min(0.85, (dot - 0.6) * 2.2));
  }

  /* ------------------------------------------------------------------ title */
  function showTitle() {
    const title = ui.dom.title;
    title.hidden = false;
    const cont = document.getElementById('btn-continue');
    state = loadGame(storage);
    secrets = loadSecrets(storage);
    cont.hidden = !state;
    if (state) cont.textContent = `Continue the journey · ${W.zones[state.zone].name}`;
  }

  document.getElementById('btn-continue').onclick = () => {
    audio.unlock();
    ui.dom.title.hidden = true;
    input.setEnabled(true);
    start(false);
    relock();
  };
  const beginNew = () => {
    audio.unlock();
    clearGame(storage);
    state = null;
    ui.dom.title.hidden = true;
    input.setEnabled(true);
    start(true);
    relock();
  };
  document.getElementById('btn-new').onclick = () => {
    if (!state) return beginNew();
    ui.panel('A NEW JOURNEY?',
      el('p', { text: 'Your saved journey will be lost. Secrets you have found (Senet, the lotus, the scarab, endings seen) are kept.' }),
      el('div', { class: 'row' },
        el('button', { type: 'button', on: { click: () => { ui.closePanel(); beginNew(); } } }, 'Begin anew'),
        el('button', { type: 'button', class: 'secondary', on: { click: () => ui.closePanel() } }, 'Keep my journey')));
  };
  addEventListener('keydown', e => {
    if (ui.dialogueOpen && /^Digit[1-9]$/.test(e.code)) { ui.pickChoice(Number(e.code.slice(5)) - 1); e.preventDefault(); }
    else if (ui.dialogueOpen && (e.code === 'Enter' || e.code === 'KeyE') && !e.repeat) {
      if (document.activeElement?.tagName !== 'BUTTON') { ui.pickChoice(0); e.preventDefault(); }
    }
  });

  /* debug and test hooks (used by the browser checks) */
  const hooks = {
    get state() { return state; }, get player() { return p; }, get mode() { return mode; }, get zone() { return zone?.id; },
    get enemies() { return enemies.map(r => r.e); }, get secrets() { return secrets; },
    teleport(x, z, y) { p.x = x; p.z = z; if (y !== undefined) p.y = y; },
    load(id, at) { loadZone(id, at); },
    weigh: startWeighing, talk, giveKa(n) { state.ka += n; },
    act(a) { if (a === 'lock') p.lock = pickLockTarget(p, enemiesAlive()); else press(p, a); },
    closeUi,
    setYaw(v) { yaw = v; }, setPitch(v) { pitch = v; },
    get quality() { return quality.level; },
    get view() { return third ? 'third' : 'first'; }, setView,
    fx,
  };

  showTitle();
  input.setEnabled(false);
  return { frame, hooks };
}
