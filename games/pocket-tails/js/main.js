/* Pocket Tails: the game. Wires the pure simulation (sim.js) to the 3D scene, the touch controls and the interface. */
import { THREE, createRenderer, QUALITY, Particles, PT, damp, toon, disposePet } from './gfx.js';
import * as SIM from './sim.js';
import { BREEDS, SWATCHES, FOODS, TOYS, WEAR, DECOR, SLOTS, TRICKS, tricksFor, catalog, GAMES, MAX_PETS, breedById } from './data.js';
import * as LIFE from './life.js';
import { createHub } from './hub.js';
import { haptic, setHaptics } from './haptics.js';
import { t, applyI18n, getLang, setLang } from './strings.js';
import { $, h, toast, popText, openSheet, closeSheet, redrawSheet, sheetOpen, openModal, closeModal, btn, setupUi } from './ui.js';
import { Room, FLOOR, SPOTS } from './room.js';
import { makeProp } from './props.js';
import { makeWear } from './wear.js';
import { Actor } from './actor.js';
import { createModel, loadAssets, assets } from './models.js';
import { classify, Stroker } from './gestures.js';
import { weatherAt, sky as skyAt, isNight } from './weather.js';
import { loadState, saveState, saveSoon, wipe, persist } from './save.js';
import * as AUDIO from './audio.js';
import { startGame } from './games.js';

const G = { guest: null, photo: null, lull: null, state: null, actors: [], active: null, tool: 'pet', toy: 'ball', later: [], fx: [], ptr: null, hour: 12, weather: { kind: 'clear' }, mode: 'boot', game: null, trail: [], treatFor: null, preview: null, fresh: false, quality: 'high', frameAvg: 16, lowT: 0 };
window.__pt = G;                         // handy for debugging and the browser tests

/* ============================================================================================ renderer, scene, camera */
const canvas = $('#gl');
let renderer = null, scene, camera, hemi, sun, room, particles;
const camTarget = new THREE.Vector3(0, 0.45, -0.35);
function boot3d() {
  const q = G.state.settings.quality === 'auto' ? 'high' : G.state.settings.quality; G.quality = q;
  renderer = createRenderer(canvas, q);
  if (!renderer) { $('#fatal').classList.remove('hidden'); return false; }
  G.renderer = renderer;                                                       // debug handle (leak checks in test/e2e-soak.mjs)
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G.contextLost = true; });
  canvas.addEventListener('webglcontextrestored', () => { G.contextLost = false; resize(); });
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 0.5, 0.1, 80);
  hemi = new THREE.HemisphereLight(0xffffff, 0xffd9c7, 0.9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff3e0, 1.0); sun.position.set(1.5, 4, 3); scene.add(sun);
  room = new Room(); scene.add(room.group);
  particles = new Particles(QUALITY[q].particles); scene.add(particles.points);
  resize(); return true;
}
function resize() {
  if (!renderer) return;
  const r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height));
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[G.quality].dpr);
  renderer.setPixelRatio(dpr); renderer.setSize(w, hh, false);
  camera.aspect = w / hh; G.vw = w; G.vh = hh;
  const D = Math.min(15, Math.max(7.2, 1.3 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)));
  G.camDist = D; placeCamera();
  applyViewShift();
  particles.setViewport(hh * dpr, camera.fov);
  const land = innerWidth > innerHeight && innerHeight < 520;
  $('#rotate').classList.toggle('hidden', !land);
}
/* the adoption panel covers the lower half of the screen: slide the picture up so the pet being chosen stays visible above it */
function applyViewShift() {
  if (!G.vw) return;
  if (G.mode === 'shelter') camera.setViewOffset(G.vw, G.vh, 0, Math.round(G.vh * 0.27), G.vw, G.vh); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
function placeCamera() {
  const D = G.camDist || 10, dir = new THREE.Vector3(0, 0.66, 0.75).normalize();
  camera.position.copy(camTarget).addScaledVector(dir, D); camera.lookAt(camTarget);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));

/* ============================================================================================ helpers */
const V3 = THREE.Vector3, _v = new V3(), _v2 = new V3(), _sph = new THREE.Sphere(), _ray = new THREE.Raycaster(), _pl = new THREE.Plane(new V3(0, 1, 0), 0);
const act = () => G.active;
const pet = () => (G.active ? G.active.pet : null);
const later = (s, fn) => G.later.push({ t: s, fn });
function worldToScreen(v) { _v2.copy(v).project(camera); const r = canvas.getBoundingClientRect(); return { x: (_v2.x * 0.5 + 0.5) * r.width, y: (-_v2.y * 0.5 + 0.5) * r.height, behind: _v2.z > 1 }; }
function say(a, ...args) { return a.say(...args); }
function emitAt(type, v, n, color, size = 0.14, spread = 1, life = 1.2) { particles.burst(type, v.x, v.y, v.z, n, color, size, spread, life); }
function headPoint(a, out = _v) { a.headWorld(out); out.y += 0.12 * a.size; return out; }
const voice = (a) => breedById(a.pet.species, a.pet.breed).pitch || 1;
function speak(a, kind = 'speak') {
  a.perform('speak', null, 0);
  if (a.species === 'dog') AUDIO.sfx.bark(voice(a)); else AUDIO.sfx.meow(voice(a));
}
function bondUp(a, up) { if (up) { toast(t('bond.up', { name: a.pet.name, n: SIM.bondLevel(a.pet.bond) })); emitAt(PT.star, headPoint(a, new V3()), 10, 0xffd166, 0.2, 1.4, 1.6); AUDIO.sfx.good(); haptic.good(); a.react('happy'); } }
/* "now" can be moved with ?date=2026-12-24 (used by the tests and to try the seasons and the weekly events) */
const fakeDate = (() => { const q = new URLSearchParams(location.search).get('date'); const m = q && /^(\d{4})-(\d{2})-(\d{2})$/.exec(q); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() - Date.now() : 0; })();
const nowDate = () => new Date(Date.now() + fakeDate);
G.now = nowDate;
let stickerAt = 0;
function checkStickers(force = false) {
  const n = performance.now(); if (!force && n - stickerAt < 1500) return; stickerAt = n;
  const got = LIFE.checkAchievements(G.state, SIM.dayKey(+nowDate()));
  got.forEach((a, i) => later(i * 2.2, () => { toast(`${a.icon} ${t('ach.' + a.id)} · +${a.coins} 🪙`, 2200); AUDIO.sfx.sticker(); haptic.good(); }));
  if (got.length) saveSoon(G.state);
}
function changed() { saveSoon(G.state); renderHud(); checkStickers(); }

/* ============================================================================================ actors */
function spawnActor(p, at = null) {
  const model = createModel(p.species);
  const a = new Actor(p, model, { x: at ? at.x : (Math.random() - 0.5) * 1.4, z: at ? at.z : 0.4 + Math.random() * 0.6, heading: Math.PI, bounds: { x0: FLOOR.x0, x1: FLOOR.x1, z0: FLOOR.z0, z1: FLOOR.z1 } });
  scene.add(a.group); applyWear(a);
  a.nameTag = h('div', { class: 'bubble name', text: p.name }); a.thought = h('div', { class: 'bubble', style: 'display:none' });
  $('#bubbles').append(a.nameTag, a.thought);
  G.actors.push(a); return a;
}
function removeActor(a) { if (a === G.active) G.active = null; scene.remove(a.group); disposePet(a.group); a.nameTag.remove(); a.thought.remove(); G.actors = G.actors.filter((x) => x !== a); }
function applyWear(a) { a.model.setWear('collar', makeWear(a.pet.wear.collar)); a.model.setWear('hat', makeWear(a.pet.wear.hat)); a.model.setWear('face', makeWear(a.pet.wear.face)); }
function syncActors() {
  for (const p of G.state.pets) if (!G.actors.find((a) => a.pet === p)) spawnActor(p);
  for (const a of G.actors.slice()) if (!a.guest && !G.state.pets.includes(a.pet)) removeActor(a);
  G.active = G.actors.find((a) => !a.guest && a.pet.id === G.state.active) || G.actors.find((a) => !a.guest) || null;
  const sp = new Set(G.state.pets.map((p) => p.species)); room.setDecor(G.state.room, sp);
}
function setActive(a) { G.active = a; G.state.active = a.pet.id; a.say('💬', 1); AUDIO.sfx.tap(); renderHud(); changed(); }

/* ============================================================================================ HUD */
const TOOLS = [
  ['pet', '🤚', 'tool.pet'], ['feed', '🍖', 'tool.feed'], ['water', '💧', 'tool.water'], ['brush', '🪮', 'tool.brush'], ['bath', '🛁', 'tool.bath'],
  ['train', '🎓', 'tool.train'], ['play', '🎾', 'tool.play'], ['sleep', '🌙', 'tool.sleep'], ['walk', '🌳', 'tool.walk'], ['shop', '🛍️', 'tool.shop'],
];
function renderTray() {
  const tray = $('#tray'); tray.replaceChildren();
  for (const [id, icon, key] of TOOLS) {
    const sleeping = pet() && pet().sleeping && id === 'sleep';
    const on = (G.tool === id) || (id === 'play' && G.tool === 'toy');
    tray.append(h('button', { class: on ? 'on' : '', 'data-tool': id, 'aria-pressed': String(on), onclick: () => tool(id) }, h('b', { text: sleeping ? '☀️' : icon }), sleeping ? t('tool.wake') : t(key)));
  }
  const side = $('#side'); side.replaceChildren(
    h('button', { 'aria-label': t('tool.home'), onclick: openDecor, text: '🏠' }), h('button', { 'aria-label': t('tool.wear'), onclick: openWear, text: '👗' }),
    h('button', { 'aria-label': t('train.title'), onclick: openTricks, text: '📖' }), h('button', { 'aria-label': t('hub.title'), class: G.state.seen.hubOpened ? '' : 'pulse', onclick: () => { AUDIO.unlock(); hub.openHub(); }, text: '✨' }),
    G.state.pets.length < MAX_PETS ? h('button', { 'aria-label': t('pets.add'), onclick: () => showShelter(false), text: '➕' }) : null);
}
function renderPets() {
  const box = $('#pets'); box.replaceChildren();
  for (const a of G.actors) {
    if (a.guest) continue;
    const m = SIM.mood(a.pet).key;
    const icon = a.pet.species === 'dog' ? '🐶' : '🐱';
    box.append(h('button', { role: 'tab', 'aria-selected': String(a === G.active), 'aria-label': a.pet.name, onclick: () => setActive(a) }, icon, h('i', { text: { sulky: '😞', wants: '❗', sleepy: '💤', asleep: '💤', ecstatic: '💖' }[m] || '' })));
  }
}
const NEED_ICONS = { hunger: '🍖', thirst: '💧', clean: '🫧', energy: '⚡', fun: '🎾' };
function renderNeeds() {
  const p = pet(), box = $('#needs'); if (!p) { box.replaceChildren(); return; }
  if (!box.firstChild) {
    for (const n of ['hunger', 'thirst', 'clean', 'energy', 'fun']) box.append(h('div', { class: 'need', 'data-n': n, title: t('need.' + n) }, h('span', { text: NEED_ICONS[n] }), h('i', {}, h('b'))));
    box.append(h('div', { class: 'need', 'data-n': 'bond' }, h('span', { text: '💞' }), h('i', {}, h('b', { style: 'background:#ff8fa8' })), h('small', { id: 'bond-lv', style: 'font-weight:900;font-size:11px' })));
  }
  for (const el of box.children) {
    const n = el.dataset.n, b = el.querySelector('b');
    if (n === 'bond') { b.style.width = (SIM.bondProgress(p.bond) * 100).toFixed(0) + '%'; el.querySelector('small').textContent = SIM.bondLevel(p.bond); continue; }
    const v = p[n]; b.style.width = v.toFixed(0) + '%'; el.classList.toggle('low', v < 25); el.classList.toggle('mid', v >= 25 && v < 50);
    el.setAttribute('aria-label', `${t('need.' + n)} ${Math.round(v)}%`);
  }
}
function renderHud() {
  $('#coin-n').textContent = G.state.coins; renderPets(); renderNeeds(); renderTray();
  const w = $('#weather'); const ph = skyAt(G.hour).phase; w.textContent = `${{ clear: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' }[G.weather.kind]} ${t('phase.' + ph)} · ${LIFE.eventOf(nowDate()).icon}`;
  const p = pet(), bc = $('#buffchip'); if (bc) { if (p && p.buff) { bc.textContent = `${LIFE.BUFFS[p.buff.id].icon} ${Math.ceil(p.buff.left * 60)}′`; bc.classList.remove('hidden'); bc.setAttribute('aria-label', t('buff.' + p.buff.id)); } else bc.classList.add('hidden'); }
}
function setHint(key, vars) { const el = $('#hint'); el.textContent = key && G.state.settings.hints ? t(key, vars) : ''; }

/* ============================================================================================ tools */
function tool(id) {
  AUDIO.unlock(); AUDIO.sfx.tap();
  if (!G.active) return;
  const a = act(), p = a.pet;
  if (id === 'feed') return openFood();
  if (id === 'water') return doWater();
  if (id === 'play') return openPlay();
  if (id === 'shop') return openShop();
  if (id === 'sleep') return toggleSleep();
  if (id === 'walk') return startMini('walk');
  endTrain();
  G.tool = id; renderTray();
  setHint({ pet: 'hint.pet', brush: 'hint.brush', bath: G.rinsing ? 'hint.rinse' : 'hint.lather', train: 'hint.train' }[id]);
  if (id === 'train') G.treatFor = null;
}
function endTrain() { $('#trail') && ($('#trail').innerHTML = ''); const b = $('#treatbtn'); if (b) b.remove(); G.treatFor = null; }
function toggleSleep() {
  const a = act(), p = a.pet;
  if (p.sleeping) { SIM.wake(p); a.release(); toast(t('tool.wake')); } else {
    const spot = G.state.room.bed ? SPOTS.bed : (p.species === 'dog' ? SPOTS.bed : SPOTS.bedCat);
    a.goTo(spot[0], spot[2] + 0.1, () => { SIM.sleep(p, true); AUDIO.sfx.zzz(); renderHud(); }, false);
    toast(t('tool.sleep'));
  }
  renderHud();
}
function openFood() {
  const a = act(), p = a.pet;
  openSheet({ title: t('food.title'), render: () => h('div', { class: 'grid' }, ...Object.entries(FOODS).map(([id, f]) => {
    const n = f.free ? null : (G.state.inventory[id] || 0), dim = !f.free && n <= 0;
    return h('button', { class: 'item' + (dim ? ' dim' : ''), onclick: () => { if (dim) { toast(t('toast.nofood')); return; } closeSheet(); feedWith(id); } }, h('b', { text: f.icon }), t('food.' + id), h('small', { text: f.free ? t('food.free') : t('food.left', { n }) }));
  }), ...Object.entries(LIFE.DISHES).filter(([id]) => (G.state.inventory[id] || 0) > 0).map(([id, d]) => h('button', { class: 'item dish', onclick: () => { closeSheet(); feedWith(id); } }, h('b', { text: d.icon }), t('dish.' + id), h('small', { text: `×${G.state.inventory[id]} · ${LIFE.BUFFS[d.buff].icon}` })))) });
}
function feedWith(id) {
  const a = act(), p = a.pet; if (p.sleeping) { toast(t('toast.asleep', { name: p.name })); return; }
  const dish = LIFE.DISHES[id]; if (p.hunger > 97 && !(dish && (dish.thirst > 20 || dish.energy > 10))) { toast(t('toast.full', { name: p.name })); return; }
  const spot = SPOTS.bowlFood; a.autonomy = false;
  a.goTo(spot[0], spot[2] + 0.42, () => {
    a.faceTo = { x: spot[0], z: spot[2] }; a.hold('eat'); room.setBowl('food', 1); AUDIO.sfx.crunch();
    later(1.5, () => AUDIO.sfx.crunch());
    later(3.2, () => {
      if (!SIM.useFood(G.state, id)) { a.autonomy = true; a.release(); return; }
      const r = SIM.feed(p, id); a.autonomy = true; a.faceTo = null; a.release(); a.perform('happy', null, 1.2); a.react('happy');
      toast(r && r.buff ? t('toast.fedbuff', { icon: LIFE.BUFFS[r.buff.id].icon, buff: t('buff.' + r.buff.id) }) : t('toast.fed')); emitAt(PT.heart, headPoint(a, new V3()), 5, 0xff7a9a); haptic.tap(); bondUp(a, r && r.levelUp); changed();
    });
  }, false);
}
function doWater() {
  const a = act(), p = a.pet; if (p.sleeping) { toast(t('toast.asleep', { name: p.name })); return; }
  if (p.thirst > 97) { toast(t('toast.nothirst', { name: p.name })); return; }
  const spot = SPOTS.bowlWater; a.autonomy = false;
  a.goTo(spot[0], spot[2] + 0.42, () => {
    a.faceTo = { x: spot[0], z: spot[2] }; a.hold('eat'); AUDIO.sfx.slurp(); later(1.2, () => AUDIO.sfx.slurp());
    later(2.8, () => { const r = SIM.drink(p); a.autonomy = true; a.faceTo = null; a.release(); toast(t('toast.drank')); emitAt(PT.drop, headPoint(a, new V3()), 6, 0x8cc4ff); bondUp(a, r && r.levelUp); changed(); });
  }, false);
}

/* ---- toys: tap the floor to throw ---- */
function throwToy(x, z) {
  const a = act(), p = a.pet; if (p.sleeping) { toast(t('toast.asleep', { name: p.name })); return; }
  if (p.energy < 8) { toast(t('toast.tired', { name: p.name })); return; }
  const toyId = G.toy, node = makeProp(toyId); scene.add(node);
  const from = new V3(a.x, 0.5, a.z + 0.6), to = new V3(Math.min(FLOOR.x1, Math.max(FLOOR.x0, x)), 0, Math.min(FLOOR.z1, Math.max(FLOOR.z0, z)));
  G.fx.push({ kind: 'toy', node, from, to, t: 0, dur: 0.7 }); AUDIO.sfx.whoosh(); a.autonomy = false;
  later(0.7, () => {
    AUDIO.sfx.squeak();
    a.goTo(to.x, to.z + 0.15, () => {
      a.perform(p.species === 'cat' ? 'pounce' : 'happy', () => {
        const r = SIM.play(p, toyId); a.autonomy = true; a.react('happy'); emitAt(PT.spark, headPoint(a, new V3()), 8, 0xffe066, 0.18); bondUp(a, r && r.levelUp); changed();
        later(3, () => scene.remove(node));
      }, 1.0);
    }, true);
  });
}

/* ---- the trick book + training ---- */
function openTricks() {
  const p = pet(); if (!p) return;
  openSheet({ title: () => `${t('train.title')} · ${p.name}`, render: () => h('div', {}, h('p', { class: 'tiny', text: t('train.hold') }), ...tricksFor(p.species).map((tr) => {
    const xp = p.tricks[tr.id] || 0, lv = SIM.trickLevel(xp), locked = !SIM.trickUnlocked(p, tr);
    return h('div', { class: 'row' }, h('b', { text: tr.icon }), h('div', { class: 'grow' }, t('trick.' + tr.id), h('small', { text: locked ? t('train.locked', { n: tr.bond }) : `${t('g.' + tr.gesture)} · ${lv >= 5 ? t('train.mastered') : t('level', { n: lv })}` }), h('div', { class: 'meter' }, h('i', { style: `width:${SIM.trickProgress(xp) * 100}%` }))));
  })), onClose: () => { if (G.tool === 'train') setHint('hint.train'); } });
}
function showTreat(trick) {
  endTrain(); G.treatFor = trick;
  const b = h('button', { id: 'treatbtn', class: 'btn primary', style: 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sab) + 120px);width:auto;padding:12px 26px;pointer-events:auto;z-index:5', onclick: giveTreat, text: `🦴 ${t('train.treat')} (${G.state.inventory.treat || 0})` });
  $('#hud').append(b); later(3.5, () => { if (G.treatFor === trick) endTrain(); });
}
function giveTreat() {
  const a = act(), p = a.pet, trick = G.treatFor; if (!trick) return;
  if (!SIM.useTreat(G.state)) { toast(t('toast.notreat')); endTrain(); return; }
  AUDIO.sfx.click(); const r = SIM.rewardTrick(p, trick); endTrain();
  a.react('happy'); emitAt(PT.heart, headPoint(a, new V3()), 4, 0xff7a9a); later(0.3, () => AUDIO.sfx.crunch());
  toast(t('train.good', { name: p.name }));
  if (r.levelUp) { toast(t('train.levelup', { trick: t('trick.' + trick), n: r.level })); G.state.coins += r.coins; AUDIO.sfx.coin(); emitAt(PT.star, headPoint(a, new V3()), 10, 0xffd166, 0.2, 1.4, 1.6); }
  changed();
}
function tryTrick(gesture) {
  const a = act(), p = a.pet, tr = tricksFor(p.species).find((x) => x.gesture === gesture);
  if (!tr) { toast(t('hint.train')); return; }
  const res = SIM.attemptTrick(p, tr.id, { treat: false });
  if (!res.ok) { toast({ asleep: t('toast.asleep', { name: p.name }), locked: t('train.locked', { n: res.need }), tired: t('toast.tired', { name: p.name }) }[res.reason] || '…'); return; }
  if (SIM.mood(p).key === 'sulky') { toast(t('train.sulk', { name: p.name })); a.perform('sulk' in a.model ? 'idle' : 'sitidle', null, 1); return; }
  a.autonomy = false; AUDIO.sfx.whoosh();
  a.perform(res.success ? tr.clip : 'sit', () => { a.autonomy = true; }, 0);
  if (res.success) { later(0.2, () => AUDIO.sfx.tap()); later(0.9, () => showTreat(tr.id)); toast(`${t('trick.' + tr.id)}!`); } else { toast(t('train.oops', { name: p.name })); a.say('❔', 2); }
  changed();
}

/* ============================================================================================ pointer input */
function ndc(e) { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)); }
function pickPet(e) {
  _ray.setFromCamera(ndc(e), camera); let best = null;
  for (const a of G.actors) {
    const s = a.size, test = (joint, r, region, dy = 0) => {
      a.model.jointWorld(joint, _v); _v.y += dy; _sph.set(_v, r * s);
      const hit = _ray.ray.intersectSphere(_sph, _v2); if (!hit) return;
      const d = hit.distanceTo(_ray.ray.origin);
      if (!best || d < best.d) best = { actor: a, region: typeof region === 'function' ? region(_v, hit) : region, d, point: hit.clone() };
    };
    test('head', 0.22, (c, hit) => (hit.y < c.y - 0.06 * s ? 'chin' : 'head'), 0.0);
    test('earL', 0.1, 'ears'); test('earR', 0.1, 'ears');
    test('chest', 0.26, a.clip === 'lie' ? 'belly' : 'back'); test('hips', 0.25, a.clip === 'lie' ? 'belly' : 'back');
  }
  return best;
}
function floorPoint(e) { _ray.setFromCamera(ndc(e), camera); const p = new V3(); return _ray.ray.intersectPlane(_pl, p) ? p : null; }

function onDown(e) {
  AUDIO.unlock();
  if (G.mode === 'game') { G.game && G.game.pointer && G.game.pointer('down', e, G); return; }
  if (G.mode === 'photo') { const hit = pickPet(e); if (hit) tapPet(hit); return; }
  if (G.mode !== 'home') return;
  canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  const hit = pickPet(e), fp = floorPoint(e);
  if (hit && hit.actor.guest) { tapPet(hit); return; }
  if (G.state.egg && eggHit(e)) return;
  G.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now(), hit, fp, moved: 0, acc: 0, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], stroker: new Stroker(), belly: false, down: true };
  if (hit && G.tool === 'pet') {
    if (hit.actor !== G.active) setActive(hit.actor);
    hit.actor.autonomy = false; hit.actor.held = true; hit.actor.faceTo = { x: camera.position.x * 0.2, z: 3 };
    if (!hit.actor.pet.sleeping && hit.actor.mode !== 'hold' && hit.actor.clip !== 'lie') hit.actor.hold('sitidle');
    G.ptr.press = setTimeout(() => { // long press on the body: tummy rub for trusting pets
      if (!G.ptr || G.ptr.moved > 10 || hit.region === 'head' || hit.region === 'ears') return;
      const a = hit.actor; if (SIM.bondLevel(a.pet.bond) >= 2 && !a.pet.sleeping) { a.hold('lie'); G.ptr.belly = true; AUDIO.sfx.pant(); emitAt(PT.heart, headPoint(a, new V3()), 3, 0xff7a9a); } else { a.react('happy'); a.say('😳', 1.5); setHint('hint.pet2'); }
    }, 480);
  } else if (hit && hit.actor !== G.active && G.tool !== 'train') setActive(hit.actor);
}
function onMove(e) {
  if (G.mode === 'game') { G.game && G.game.pointer && G.game.pointer('move', e, G); return; }
  const p = G.ptr; if (!p || p.id !== e.pointerId) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y, d = Math.hypot(dx, dy); p.x = e.clientX; p.y = e.clientY; p.moved += d;
  p.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  const a = act(); if (!a) return;
  if (G.tool === 'train') { drawTrail(p.pts); return; }
  const hit = pickPet(e);
  if (hit && hit.actor === a) {
    const region = p.belly ? 'belly' : hit.region;
    p.acc += d;
    const need = G.tool === 'brush' ? 34 : 38;
    if (p.acc >= need) {
      p.acc -= need; strokeEffect(a, region, hit.point);
    }
  }
}
function strokeEffect(a, region, point) {
  const p = a.pet, tl = G.tool;
  if (tl === 'pet') {
    const r = SIM.stroke(p, region, 0.3);
    if (Math.random() < 0.5) particles.emit(PT.heart, point.x, point.y + 0.05, point.z, (Math.random() - 0.5) * 0.3, 0.55, 0.0, 0xff7a9a, 0.15, 1.2, 0, 0.2, 0.2);
    a.excite = 0.6; if (region === 'ears' && Math.random() < 0.3) a.say('😌', 1.5);
    if (Math.random() < 0.22) { if (a.species === 'cat') AUDIO.sfx.purr(); else AUDIO.sfx.pant(); }
    bondUp(a, r.levelUp); changed();
  } else if (tl === 'brush') {
    const r = SIM.brush(p, 0.25); particles.emit(PT.spark, point.x, point.y + 0.04, point.z, (Math.random() - 0.5) * 0.4, 0.4, 0, 0xfff0a0, 0.16, 0.9, 0, 0.1, 0.2);
    AUDIO.sfx.brush(); bondUp(a, r.levelUp); a.excite = 0.5; changed();
  } else if (tl === 'bath') {
    if (G.rinsing && p.foam <= 0) G.rinsing = false;
    if (!G.rinsing && p.foam < 1) {
      const r = SIM.lather(p, 0.07); for (let i = 0; i < 2; i++) particles.emit(PT.foam, point.x + (Math.random() - 0.5) * 0.1, point.y + 0.05, point.z, (Math.random() - 0.5) * 0.2, 0.2, 0, 0xffffff, 0.18, 1.6, 0, 0.3, 0.2);
      AUDIO.sfx.bubble(); if (r.full) { G.rinsing = true; setHint('hint.rinse'); toast('🫧'); }
    } else {
      const r = SIM.rinse(p, 0.09, LIFE.bathMult(nowDate())); for (let i = 0; i < 3; i++) particles.emit(PT.drop, point.x + (Math.random() - 0.5) * 0.15, point.y + 0.25, point.z, 0, -0.2, 0, 0x8cc4ff, 0.13, 0.8, -1.5, 0, 0);
      AUDIO.sfx.splash();
      if (r.done) { G.rinsing = false; toast(t('toast.clean')); setHint('hint.lather'); a.perform('shake', null, 0); emitAt(PT.bubble, headPoint(a, new V3()), 12, 0xcfeaff, 0.2, 1.4, 1.8); AUDIO.sfx.good(); haptic.good(); bondUp(a, r.levelUp); }
    }
    a.model.coatMat && (a.model.coatMat.userData.coat.uDirty.value = Math.max(0, 1 - p.clean / 100) * 0.9 * (1 - p.foam * 0.5));
    changed();
  }
}
function onUp(e) {
  if (G.mode === 'game') { G.game && G.game.pointer && G.game.pointer('up', e, G); return; }
  const p = G.ptr; if (!p || p.id !== e.pointerId) return; clearTimeout(p.press); G.ptr = null;
  const a = act(); const wasTap = p.moved < 12 && performance.now() - p.t0 < 420;
  if (p.hit && G.tool === 'pet') { const pa = p.hit.actor; pa.held = false; later(p.belly ? 2.2 : 1.6, () => { if (!G.ptr) { pa.autonomy = true; pa.faceTo = null; if (pa.mode === 'hold' && !pa.pet.sleeping) pa.release(); } }); if (wasTap) tapPet(p.hit); return; }
  if (G.tool === 'train') { const c = classify(p.pts, canvas.getBoundingClientRect().width); endTrailSoon(); if (c.type !== 'none' && c.type !== 'tap' && a) tryTrick(c.type); else if (c.type === 'tap' && p.hit) tapPet(p.hit); return; }
  if (G.tool === 'toy' && wasTap && p.fp) { throwToy(p.fp.x, p.fp.z); return; }
  if (wasTap && p.fp && a && (G.tool === 'pet')) { callPet(a, p.fp); }
}
function tapPet(hit) {
  const a = hit.actor; const p = a.pet; AUDIO.sfx.tap();
  if (p.sleeping) { SIM.wake(p); a.release(); a.say('😴', 1.5); renderHud(); return; }
  a.react('happy'); a.excite = 1; if (a.species === 'dog') AUDIO.sfx.yip(voice(a)); else AUDIO.sfx.mew(voice(a));
  emitAt(PT.heart, headPoint(a, new V3()), 3, 0xff7a9a);
}
function callPet(a, fp) {
  if (a.pet.sleeping) return; a.autonomy = true; a.goTo(fp.x, fp.z, () => { a.say('💬', 1.2); }, V3.prototype.distanceTo.call(new V3(a.x, 0, a.z), fp) > 1.4);
  emitAt(PT.spark, new V3(fp.x, 0.05, fp.z), 4, 0xffffff, 0.12, 0.5, 0.8);
}
function drawTrail(pts) {
  let svg = $('#trail'); if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'trail'; svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'); $('#fx').append(svg); }
  const r = $('#app').getBoundingClientRect(); const d = pts.map((q) => `${(q.x - r.left).toFixed(0)},${(q.y - r.top).toFixed(0)}`).join(' ');
  svg.innerHTML = `<polyline points="${d}" fill="none" stroke="#ff8fa8" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`;
}
function endTrailSoon() { setTimeout(() => { const s = $('#trail'); if (s) s.innerHTML = ''; }, 350); }
canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
let lastTouchEnd = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastTouchEnd < 300 && e.target === canvas) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
document.addEventListener('touchmove', (e) => { if (!e.target.closest('#sheet-body, #shelter .panel, .breeds')) e.preventDefault(); }, { passive: false });

/* ============================================================================================ sheets: play, shop, decor, wear, settings */
function openPlay() {
  const a = act(), p = a.pet;
  openSheet({ title: t('play.title'), tabs: [{ id: 'games', label: t('play.games') }, { id: 'toys', label: t('play.toys') }], render: (tab) => {
    if (tab === 'toys') return h('div', { class: 'grid' }, ...G.state.owned.toys.map((id) => h('button', { class: 'item' + (G.toy === id ? ' sel' : ''), onclick: () => { G.toy = id; G.tool = 'toy'; closeSheet(); renderTray(); setHint('hint.toy'); } }, h('b', { text: TOYS[id].icon }), t('item.' + id))));
    return h('div', {}, ...Object.entries(GAMES).filter(([id]) => id !== 'walk').map(([id, g]) => h('div', { class: 'row' }, h('b', { text: g.icon }), h('div', { class: 'grow' }, t('game.' + id), h('small', { text: t('game.how.' + id, { name: p.name }) }), h('small', { text: t('game.for.' + g.for) })), h('button', { class: 'btn small primary', text: t('start'), onclick: () => { closeSheet(); startMini(id); } }))));
  } });
}
function openShop() {
  openSheet({ title: t('shop.title'), tabs: ['food', 'toys', 'wear', 'home'].map((id) => ({ id, label: t('shop.' + id) })), render: (tab) => {
    const date = nowDate(), disc = LIFE.shopDiscount(date), items = catalog().filter((c) => c.tab === tab);
    return h('div', {}, disc ? h('p', { class: 'tiny', text: t('shop.market') }) : null, h('div', { class: 'grid' }, ...items.map((c) => {
      const owned = c.kind !== 'food' && c.kind !== 'treat' && SIM.ownedHas(G.state, c.kind, c.id), off = !SIM.inSeason(c, +date);
      const key = c.kind === 'treat' ? 'food.treat' : c.kind === 'food' ? 'food.' + c.id : 'item.' + c.id;
      return h('button', { class: 'item' + (owned || off ? ' dim' : ''), onclick: () => { const r = SIM.buy(G.state, c.id, +nowDate()); if (r.ok) { AUDIO.sfx.coin(); haptic.tap(); toast(t('toast.bought')); changed(); redrawSheet(); } else { AUDIO.sfx.oops(); toast(r.reason === 'owned' ? t('toast.owned') : r.reason === 'season' ? t('shop.season', { s: t(LIFE.seasonKey(c.season)) }) : t('toast.nope')); } } },
        h('b', { text: c.icon }), t(key), c.pack ? h('small', { text: t('shop.pack', { n: c.pack }) }) : null, c.season ? h('small', { text: LIFE.seasonIcon(c.season) + ' ' + t(LIFE.seasonKey(c.season)) }) : null, owned ? h('small', { text: t('shop.owned') }) : h('span', { class: 'price', text: `🪙 ${SIM.priceOf(c, +date)}` + (disc && !off ? ' ⬇' : '') }));
    })));
  } });
}
function openDecor() {
  const sp = new Set(G.state.pets.map((p) => p.species));
  openSheet({ title: t('decor.title'), tabs: SLOTS.map((id) => ({ id, label: t('slot.' + id) })), render: (slot) => {
    const owned = Object.entries(DECOR).filter(([id, d]) => d.slot === slot && G.state.owned.decor.includes(id));
    const canEmpty = slot !== 'wall' && slot !== 'floor';
    return h('div', { class: 'grid' }, canEmpty ? h('button', { class: 'item' + (G.state.room[slot] === null ? ' sel' : ''), onclick: () => { SIM.place(G.state, slot, null); room.setDecor(G.state.room, sp); changed(); redrawSheet(); } }, h('b', { text: '∅' }), t('decor.none')) : null,
      ...owned.map(([id, d]) => h('button', { class: 'item' + (G.state.room[slot] === id ? ' sel' : ''), onclick: () => { SIM.place(G.state, slot, id); room.setDecor(G.state.room, sp); AUDIO.sfx.pop(); changed(); redrawSheet(); } }, h('b', { text: d.icon }), t('item.' + id))));
  } });
}
function openWear() {
  const a = act(); if (!a) return; const p = a.pet;
  openSheet({ title: () => t('wear.title', { name: p.name }), tabs: [{ id: 'hat', label: t('wear.hat') }, { id: 'face', label: t('wear.face') }, { id: 'collar', label: t('wear.collar') }, { id: 'dye', label: t('wear.dye') }], render: (tab) => {
    if (tab === 'dye') return h('div', {}, h('div', { class: 'swatches' }, ...SWATCHES.map((c) => h('button', { style: `background:${c}`, 'aria-pressed': String(p.coat.base === c), 'aria-label': c, onclick: () => { p.coat.base = c; a.applyLook(); changed(); redrawSheet(); } }))));
    const owned = Object.entries(WEAR).filter(([id, w]) => w.slot === tab && G.state.owned.wear.includes(id));
    return h('div', { class: 'grid' }, h('button', { class: 'item' + (!p.wear[tab] ? ' sel' : ''), onclick: () => { SIM.dress(p, G.state, tab, null); applyWear(a); changed(); redrawSheet(); } }, h('b', { text: '∅' }), t('wear.none')),
      ...owned.map(([id, w]) => h('button', { class: 'item' + (p.wear[tab] === id ? ' sel' : ''), onclick: () => { SIM.dress(p, G.state, tab, id); applyWear(a); AUDIO.sfx.pop(); emitAt(PT.spark, headPoint(a, new V3()), 6, 0xffe066); changed(); redrawSheet(); } }, h('b', { text: w.icon }), t('item.' + id))));
  } });
}
function openSettings() {
  const S = G.state.settings, sw = (key, label, onchange) => h('div', { class: 'switch' }, label, h('button', { 'aria-pressed': String(!!S[key]), text: S[key] ? 'ON' : 'OFF', onclick: () => { S[key] = !S[key]; onchange && onchange(); changed(); redrawSheet(); } }));
  openSheet({ title: t('set.title'), render: () => h('div', {},
    sw('sound', t('set.sound'), () => AUDIO.setEnabled(S.sound, S.music)), sw('music', t('set.music'), () => AUDIO.setEnabled(S.sound, S.music)), sw('reduceMotion', t('set.motion'), () => document.body.classList.toggle('reduce', S.reduceMotion)), sw('hints', t('set.hints')), sw('haptics', t('set.haptics'), () => { setHaptics(S.haptics); haptic.tap(); }),
    sw('relaxed', t('set.relaxed')), sw('bigText', t('set.bigtext'), () => document.body.classList.toggle('bigtext', S.bigText)),
    h('div', { class: 'switch' }, t('set.latency'), h('button', { text: ((S.latency || 0) > 0 ? '+' : '') + (S.latency || 0) + ' ms', onclick: (e) => { const o = [-100, -50, 0, 50, 100, 150]; S.latency = o[(o.indexOf(S.latency || 0) + 1) % o.length]; e.target.textContent = (S.latency > 0 ? '+' : '') + S.latency + ' ms'; changed(); } })),
    h('div', { class: 'switch' }, t('set.lang'), h('button', { text: getLang().toUpperCase(), onclick: () => { setLang(getLang() === 'en' ? 'it' : 'en'); applyI18n(); renderHud(); redrawSheet(); } })),
    h('div', { class: 'switch' }, t('set.quality'), h('button', { text: t('set.q.' + S.quality), onclick: () => { const o = ['auto', 'low', 'medium', 'high']; S.quality = o[(o.indexOf(S.quality) + 1) % 4]; G.quality = S.quality === 'auto' ? 'high' : S.quality; resize(); changed(); redrawSheet(); } })),
    h('p', { class: 'tiny', text: t('set.storage') }), h('p', { class: 'tiny', text: t('set.about') }),
    btn(t('set.reset'), () => { if (confirm(t('set.resetq'))) { wipe(); location.reload(); } }, 'btn small')) });
}

/* ============================================================================================ shelter (adoption) */
function showShelter(first) {
  G.mode = 'shelter'; applyViewShift(); $('#hud').classList.add('hidden'); $('#title').classList.add('hidden'); closeSheet(); endTrain();
  const box = $('#shelter'); box.classList.remove('hidden'); box.replaceChildren();
  const sel = { species: 'dog', breed: 0, base: null, patch: null, name: '' };
  if (G.preview) { removeActor(G.preview); G.preview = null; }
  const mk = () => {
    if (G.preview) removeActor(G.preview);
    const b = BREEDS[sel.species][sel.breed], p = SIM.newPet({ species: sel.species, breed: b.id, name: sel.name || t('shelter.name'), coat: { base: sel.base || b.coat.base, patch: sel.patch || b.coat.patch } });
    G.preview = spawnActor(p, { x: 0, z: 0.1 }); G.preview.autonomy = false; G.preview.x = 0; G.preview.z = 0.1; G.preview.heading = 0.4; G.preview.faceTo = { x: 0, z: 5 }; G.preview.preview = true;
    G.preview.perform('happy', () => G.preview.model.play('sitidle'), 0); G.preview.nameTag.style.display = 'none';
  };
  const ui = () => {
    box.replaceChildren(h('h2', { text: t('shelter.title') }), h('div', { class: 'panel' },
      h('div', { class: 'seg' }, ...['dog', 'cat'].map((s) => h('button', { 'aria-pressed': String(sel.species === s), text: (s === 'dog' ? '🐶 ' : '🐱 ') + t('shelter.' + s), onclick: () => { sel.species = s; sel.breed = 0; sel.base = sel.patch = null; mk(); ui(); } }))),
      h('div', { class: 'breeds' }, ...BREEDS[sel.species].map((b, i) => h('button', { 'aria-pressed': String(sel.breed === i), onclick: () => { sel.breed = i; sel.base = sel.patch = null; mk(); ui(); } }, h('i', { style: `background:linear-gradient(135deg,${b.coat.base} 55%,${b.pattern ? b.coat.patch : b.coat.base} 55%)` }), t('breed.' + b.id)))),
      h('p', { class: 'tiny', text: t('breed.d.' + BREEDS[sel.species][sel.breed].id) }),
      h('p', { class: 'tiny', text: t('shelter.coat') }), h('div', { class: 'swatches' }, ...SWATCHES.map((c) => h('button', { style: `background:${c}`, 'aria-label': c, 'aria-pressed': String((sel.base || BREEDS[sel.species][sel.breed].coat.base) === c), onclick: () => { sel.base = c; mk(); ui(); } }))),
      h('input', { type: 'text', maxlength: '12', 'data-i18n-ph': 'shelter.namehint', placeholder: t('shelter.namehint'), value: sel.name, autocapitalize: 'words', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done', oninput: (e) => { sel.name = e.target.value; G.preview && (G.preview.nameTag.textContent = sel.name || ''); }, onchange: () => { mk(); } }),
      h('button', { class: 'btn primary', text: t('shelter.adopt'), onclick: () => adopt(sel) }), G.state.pets.length ? h('button', { class: 'btn', text: t('back'), onclick: leaveShelter }) : null));
    const inp = box.querySelector('input'); if (inp) inp.value = sel.name;
  };
  for (const a of G.actors) if (a !== G.preview) a.group.visible = false;      // only the candidate is on stage
  mk(); ui(); setHint(null);
}
function leaveShelter() { if (G.preview) { removeActor(G.preview); G.preview = null; } $('#shelter').classList.add('hidden'); goHome(); }
function adopt(sel) {
  AUDIO.unlock(); const b = BREEDS[sel.species][sel.breed];
  const name = (sel.name || '').trim() || (sel.species === 'dog' ? ['Biscuit', 'Pip', 'Waffles', 'Scout'][Math.floor(Math.random() * 4)] : ['Mochi', 'Pebble', 'Luna', 'Whisk'][Math.floor(Math.random() * 4)]);
  const p = SIM.newPet({ species: sel.species, breed: b.id, name, coat: { base: sel.base || b.coat.base, patch: sel.patch || b.coat.patch } });
  if (!SIM.adopt(G.state, p)) { toast(t('shelter.full')); return; }
  if (G.preview) { removeActor(G.preview); G.preview = null; }
  $('#shelter').classList.add('hidden'); saveState(G.state); syncActors(); goHome();
  const a = G.actors.find((x) => x.pet === p); a.x = 0; a.z = 0.2; toast(t('shelter.welcome', { name })); checkStickers(true); a.perform('happy', null, 1.8); emitAt(PT.heart, headPoint(a, new V3()), 10, 0xff7a9a, 0.2, 1.4, 1.8); if (sel.species === 'dog') AUDIO.sfx.bark(voice(a)); else AUDIO.sfx.meow(voice(a));
}

/* ============================================================================================ flow */
function goHome() {
  G.mode = 'home'; G.photo = null; $('#photo') && $('#photo').classList.add('hidden'); $('#lullaby') && $('#lullaby').classList.add('hidden'); applyViewShift(); $('#hud').classList.remove('hidden'); $('#game-hud').classList.add('hidden'); $('#title').classList.add('hidden'); $('#shelter').classList.add('hidden');
  G.tool = 'pet'; for (const a of G.actors) { a.group.visible = true; a.nameTag.style.display = ''; } renderHud(); setHint('hint.call');
  AUDIO.setMusicMood('day');
}
function startMini(id) {
  const a = act(), p = a.pet;
  if (p.sleeping) { toast(t('toast.asleep', { name: p.name })); return; }
  if (p.energy < 10) { toast(t('game.tired', { name: p.name })); return; }
  closeSheet(); endTrain(); $('#hud').classList.add('hidden'); $('#game-hud').classList.remove('hidden'); G.mode = 'game';
  AUDIO.setMusicMood('play');
  G.game = startGame(id, { G, THREE, scene, camera, camTarget, placeCamera, room, particles, PT, AUDIO, SIM, t, toast, h, openModal, closeModal, btn, actor: a, makeProp, FLOOR, headPoint, emitAt, weather: G.weather, hour: G.hour, season: G.season, date: nowDate(), haptic, LIFE, settings: G.state.settings, plays: G.state.stats.playedGames || {}, finish: finishMini, canvas, V3 });
}
function finishMini(res) {
  const g = G.game; G.game = null;
  const stars = SIM.starsFor(res.id, res.score), a = res.actor;
  const coins = SIM.coinsForGame(res.id, res.score, stars, { pet: a.pet, date: nowDate() });
  const r = SIM.afterGame(a.pet, res.id, stars); G.state.coins += coins; G.state.stats.games++; G.state.stats.coinsEarned += coins; SIM.recordGame(G.state, res.id, stars);
  const ex = res.extra || {}; for (const k of ['fishCaught', 'treasures', 'concertPerfect']) if (ex[k]) G.state.stats[k] = (G.state.stats[k] || 0) + ex[k];
  const drops = LIFE.ingredientDrops(res.id, stars); LIFE.addIngredients(G.state, drops);
  const ev = LIFE.eventMult(nowDate(), res.id) > 1 ? LIFE.eventOf(nowDate()) : null;
  const best = G.state.stats.best[res.id] || 0, isBest = res.score > best; if (isBest) G.state.stats.best[res.id] = res.score;
  saveState(G.state);
  if (g && g.dispose) g.dispose();
  placeCamera(); camTarget.set(0, 0.45, -0.35); placeCamera();
  openModal(h('div', { class: 'logo', text: '⭐'.repeat(stars) || '🐾' }), h('h2', { text: t('game.result') }), h('p', { text: `${t('game.score')}: ${res.score}` }), h('p', { text: t('game.coins', { n: coins }) + (ev ? ` ${ev.icon}×${LIFE.eventMult(nowDate(), res.id)}` : '') }), h('p', { class: 'drops', text: Object.entries(drops).map(([k, n]) => `${LIFE.INGREDIENTS[k].icon}×${n}`).join('  ') }), isBest ? h('p', { text: t('game.best') }) : null,
    btn(t('ok'), () => { closeModal(); backHome(a); }, 'btn primary'));
  AUDIO.sfx.good(); haptic.big(); if (r.levelUp) later(0.5, () => bondUp(a, true)); checkStickers(true);
}
function backHome(a) { goHome(); room.group.visible = true; for (const x of G.actors) { x.group.visible = true; x.x = Math.min(FLOOR.x1, Math.max(FLOOR.x0, x.x)); x.z = Math.min(FLOOR.z1, Math.max(FLOOR.z0, x.z)); x.heading = Math.PI; x.autonomy = true; x.release(); } renderHud(); }
$('#btn-quit').addEventListener('click', () => { if (G.game && G.game.quit) G.game.quit(); });

function showDaily() {
  const r = SIM.dailyReward(G.state, Date.now()); if (!r.available) return Promise.resolve();
  return new Promise((res) => openModal(h('div', { class: 'logo', text: '🎁' }), h('h2', { text: t('daily.title') }), h('p', { text: t('daily.streak', { n: r.streak }) }), h('p', { text: t('toast.coins', { n: r.coins }) + (r.treats ? ' · ' + t('daily.treats', { n: r.treats }) : '') }),
    btn(t('daily.claim'), () => { SIM.claimDaily(G.state, Date.now()); AUDIO.sfx.coin(); closeModal(); changed(); res(); }, 'btn primary')));
}
function showWelcome(w) {
  if (!w.show) return Promise.resolve();
  const rows = w.pets.map((p) => h('p', { text: p.mood === 'sulky' || p.mood === 'wants' ? t('welcome.missed', { name: p.name }) : t('welcome.napped', { name: p.name }) }));
  return new Promise((res) => openModal(h('div', { class: 'logo', text: '🏡' }), h('h2', { text: t('welcome.title') }), h('p', { text: t('welcome.away', { h: Math.max(1, Math.round(w.hours)) }) }), ...rows, w.gift ? h('p', { text: t('welcome.gift', { n: w.gift }) }) : null, btn(t('ok'), () => { closeModal(); res(); }, 'btn primary')));
}

/* ============================================================================================ living world: hub, egg, visits, photo, lullaby */
const X = {
  G, AUDIO, haptic, now: nowDate, changed, pet, act,
  get room() { return room; },
  emit(a) { emitAt(PT.star, headPoint(a, new V3()), 12, 0xffd166, 0.2, 1.4, 1.6); },
  afterAdopt(p) { syncActors(); room.setEgg(G.state.egg); goHome(); const a = G.actors.find((x) => x.pet === p); if (a) { a.x = 0.9; a.z = 0.4; a.perform('happy', null, 1.6); emitAt(PT.heart, headPoint(a, new V3()), 12, 0xff7a9a, 0.2, 1.4, 1.8); if (a.species === 'dog') AUDIO.sfx.yip(voice(a)); else AUDIO.sfx.mew(voice(a)); toast(t('shelter.welcome', { name: p.name })); } checkStickers(true); },
  photoMode, startLullaby, startVisit, endVisit,
};
const hub = createHub(X);

/* ---- the egg ---- */
function eggHit(e) {
  const egg = G.state.egg; if (!egg || !room.eggNode || !room.eggNode.visible) return false;
  const s = worldToScreen(_v.set(SPOTS.egg[0], 0.3, SPOTS.egg[2])), r = canvas.getBoundingClientRect();
  if (Math.hypot(e.clientX - r.left - s.x, e.clientY - r.top - s.y) > 62) return false;
  AUDIO.sfx.tap();
  if (LIFE.eggReady(egg, +nowDate())) hub.hatchFlow();
  else if (LIFE.warmEgg(egg)) { haptic.tap(); toast(t('family.warmed')); emitAt(PT.heart, _v.set(SPOTS.egg[0], 0.5, SPOTS.egg[2]), 4, 0xff7a9a); changed(); }
  else toast(t('family.nowarm'));
  return true;
}
function updateEgg(dt) {
  const egg = G.state.egg, n = room && room.eggNode; if (!n) return;
  n.visible = !!egg && (G.mode === 'home' || G.mode === 'photo');
  if (!egg) return;
  const prog = LIFE.eggProgress(egg, +nowDate()), ready = LIFE.eggReady(egg, +nowDate());
  const k = ready ? 0.14 : 0.02 + prog * 0.07, f = ready ? 11 : 4 + prog * 4;
  G.eggT = (G.eggT || 0) + dt; n.rotation.z = Math.sin(G.eggT * f) * k * (ready || Math.sin(G.eggT * 0.9) > 0.55 ? 1 : 0.2);
  if (ready && !G.hatchHinted && G.mode === 'home') { G.hatchHinted = true; toast(t('family.ready')); AUDIO.sfx.good(); }
}

/* ---- visits: a friend's pet comes to play, from a code ---- */
function startVisit(text) {
  const g = LIFE.parseCode(text);
  if (!g) { toast(t('visits.bad')); AUDIO.sfx.oops(); return false; }
  if (G.mode !== 'home') return false;
  if (G.guest) endVisit(true);
  const p = SIM.newPet({ species: g.species, breed: g.breed, name: g.name, coat: g.coat, traits: g.traits, id: g.id });
  p.hunger = p.thirst = p.clean = p.energy = p.fun = 100; p.happiness = 95;
  for (const id of [g.wear.hat, g.wear.collar]) if (id && WEAR[id]) p.wear[WEAR[id].slot] = id;
  const a = spawnActor(p, { x: 0.8, z: 0.8 }); a.guest = true; a.group.visible = true;
  G.guest = { pet: p, actor: a, left: 200, hop: 4 };
  const r = LIFE.recordVisit(G.state, g, SIM.dayKey(+nowDate()));
  if (!r.already) { for (const q of G.state.pets) { SIM.addBond(q, 2); q.fun = Math.min(100, q.fun + 25); q.happiness = Math.min(100, q.happiness + 8); } }
  closeSheet(); a.perform('happy', null, 1.6); if (g.species === 'dog') AUDIO.sfx.bark(1.05); else AUDIO.sfx.meow(1.05); haptic.good();
  emitAt(PT.heart, headPoint(a, new V3()), 10, 0xff7a9a, 0.2, 1.4, 1.8);
  toast(r.already ? t('visits.back', { name: g.name }) : t('visits.arrived', { name: g.name, n: r.coins }), 2600); changed(); checkStickers(true);
  return true;
}
function endVisit(silent = false) {
  const gu = G.guest; if (!gu) return; G.guest = null; removeActor(gu.actor); if (!silent) toast(t('visits.left', { name: gu.pet.name })); renderHud();
}
function updateGuest(dt) {
  const gu = G.guest; if (!gu) return;
  gu.left -= dt; gu.hop -= dt;
  if (gu.left <= 0) { endVisit(); return; }
  if (gu.hop <= 0 && gu.actor.mode === 'idle' && G.active) { gu.hop = 5 + Math.random() * 5; gu.actor.goTo(G.active.x + (Math.random() - 0.5) * 0.9, G.active.z + 0.35 + Math.random() * 0.4, null, Math.random() < 0.4); }
}

/* ---- photo mode ---- */
function photoMode(on) {
  const box = $('#photo');
  if (!on) { box.classList.add('hidden'); $('#hud').classList.remove('hidden'); G.mode = 'home'; G.photo = null; renderHud(); setHint('hint.call'); return; }
  closeSheet(); G.mode = 'photo'; G.photo = { frame: 0 }; $('#hud').classList.add('hidden'); box.classList.remove('hidden'); photoUi();
}
function photoUi() { const f = LIFE.FRAMES[G.photo.frame]; $('#photo-frame').textContent = `🖼️ ${t('frame.' + f)}`; }
$('#photo-close').addEventListener('click', () => photoMode(false));
$('#photo-frame').addEventListener('click', () => { G.photo.frame = (G.photo.frame + 1) % LIFE.FRAMES.length; AUDIO.sfx.tap(); photoUi(); });
$('#photo-shutter').addEventListener('click', () => {
  const a = act(); if (!a || !G.photo) return;
  renderer.render(scene, camera);                                              // draw now so the canvas can be read in this same task
  const s = worldToScreen(headPoint(a, _v)), focus = Math.max(0, Math.min(1, s.y / canvas.getBoundingClientRect().height));
  AUDIO.sfx.shutter(); haptic.good(); $('#photo').classList.add('flash'); setTimeout(() => $('#photo').classList.remove('flash'), 180);
  const url = hub.compose(canvas, focus + 0.04, LIFE.FRAMES[G.photo.frame], a.pet, +nowDate());
  G.state.stats.photos++; changed(); checkStickers(true); hub.showPhoto(url);
});

/* ---- lullaby: a quiet clock-and-moon screen while everybody sleeps ---- */
let wakeLock = null;
async function lockScreen(on) { try { if (on && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); else if (wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) { wakeLock = null; } }
function startLullaby(min) {
  closeSheet(); endTrain(); G.mode = 'lullaby'; G.lull = { left: min * 60, total: min * 60, t: 0, shown: -1 };
  $('#hud').classList.add('hidden'); $('#lullaby').classList.remove('hidden');
  for (const p of G.state.pets) SIM.sleep(p, true);
  AUDIO.unlock(); AUDIO.lullaby(true); lockScreen(true); lullText(); renderHud();
}
function lullText() { const l = G.lull, m = Math.floor(l.left / 60), sec = Math.floor(l.left % 60); $('#lull-time').textContent = `${m}:${String(sec).padStart(2, '0')}`; }
function endLullaby(natural) {
  const l = G.lull; if (!l) return; G.lull = null; AUDIO.lullaby(false); lockScreen(false);
  $('#lullaby').classList.add('hidden'); if (l.t >= 60) { G.state.stats.lullabies++; } goHome(); toast(natural ? t('lullaby.done') : t('lullaby.stop')); changed(); checkStickers(true);
}
$('#lull-end').addEventListener('click', () => endLullaby(false));

/* ============================================================================================ main loop */
let last = performance.now(), simAcc = 0, hudAcc = 0, saveAcc = 0, skyAcc = 99;
function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer || G.contextLost) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.frameAvg = G.frameAvg * 0.95 + dt * 1000 * 0.05;
  adaptQuality(dt);
  // delayed callbacks
  for (let i = G.later.length - 1; i >= 0; i--) { const l = G.later[i]; l.t -= dt; if (l.t <= 0) { G.later.splice(i, 1); try { l.fn(); } catch (e) { console.error(e); } } }
  // simulation clock: real time, once a second
  simAcc += dt; if (simAcc >= 1 && G.mode !== 'boot') { for (const p of G.state.pets) { SIM.tick(p, simAcc / 3600, { night: isNight(G.hour) }); p.updated = Date.now(); } simAcc = 0; }
  hudAcc += dt; if (hudAcc > 0.5) { hudAcc = 0; if (G.mode === 'home') renderNeedsOnly(); }
  saveAcc += dt; if (saveAcc > 20) { saveAcc = 0; saveState(G.state); }
  skyAcc += dt; if (skyAcc > 20) { skyAcc = 0; updateSky(); }
  if (G.mode === 'game' && G.game) G.game.update(dt); else { for (const a of G.actors) a.update(dt, { others: G.actors }); updateFx(dt); }
  if (G.mode === 'home' || G.mode === 'photo') { updateEgg(dt); updateGuest(dt); }
  if (G.lull) { const l = G.lull; l.left -= dt; l.t += dt; if (Math.floor(l.left) !== l.shown) { l.shown = Math.floor(l.left); lullText(); } if (l.left <= 0) endLullaby(true); }
  particles.update(dt); updateBubbles();
  renderer.render(scene, camera);
}
function renderNeedsOnly() { renderNeeds(); const sl = pet() && pet().sleeping; const el = $('#tray [data-tool=sleep] b'); if (el) el.textContent = sl ? '☀️' : '🌙'; }
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt;
    if (f.kind === 'toy') { const k = Math.min(1, f.t / f.dur); f.node.position.lerpVectors(f.from, f.to, k); f.node.position.y += Math.sin(k * Math.PI) * 1.1; f.node.rotation.y += dt * 8; if (k >= 1) { f.node.position.y = 0; G.fx.splice(i, 1); } }
  }
}
function updateBubbles() {
  for (const a of G.actors) {
    const show = (G.mode === 'home' || G.mode === 'shelter') && a.group.visible;
    if (!show) { a.thought.style.display = 'none'; a.nameTag.style.display = 'none'; continue; }
    const head = headPoint(a, _v), s = worldToScreen(head);
    if (a.bubble) { if (a.thought.textContent !== a.bubble.emoji) a.thought.textContent = a.bubble.emoji; a.thought.style.display = ''; a.thought.style.left = s.x + 'px'; a.thought.style.top = (s.y - 24) + 'px'; } else a.thought.style.display = 'none';
    a.nameTag.style.display = a.preview ? 'none' : ''; a.nameTag.style.left = s.x + 'px'; a.nameTag.style.top = (s.y + 52) + 'px'; a.nameTag.style.opacity = a === G.active ? 1 : 0.7; a.nameTag.textContent = a.pet.name;
    // pet events -> sounds
    while (a.events.length) { const ev = a.events.pop(); if (ev === 'happy' && Math.random() < 0.4) (a.species === 'dog' ? AUDIO.sfx.yip : AUDIO.sfx.mew)(voice(a)); }
  }
}
function updateSky() {
  const d = new Date(), q = new URLSearchParams(location.search); G.hour = q.has('hour') ? +q.get('hour') : d.getHours() + d.getMinutes() / 60; G.weather = weatherAt(d);
  if (q.has('weather')) G.weather = { kind: q.get('weather'), wind: 0.5, season: 'spring' };
  G.season = q.get('season') || LIFE.seasonOf(nowDate()); G.weather.season = G.season;
  const sn = G.state.seen; sn.weather = sn.weather || {}; sn.weather[G.weather.kind] = 1; if (isNight(G.hour)) sn.night = 1;
  G.holiday = (LIFE.holidayOf(nowDate()) || {}).id || null; room.setSeason(G.season, G.holiday); room.setEgg(G.state.egg);
  const s = room.setSky(G.hour, G.weather, d);
  hemi.color.set(s.night ? '#9fb0ff' : '#ffffff'); hemi.groundColor.set(s.night ? '#5a4d7a' : '#ffd9c7'); hemi.intensity = s.amb * 1.15;
  sun.color.set(s.sun); sun.intensity = s.sunI * (G.weather.kind === 'clear' ? 1 : 0.7);
  renderer.setClearColor(new THREE.Color(s.night ? '#3a3560' : '#ffd9c7'));
  if (room.lampNode) room.lampNode.traverse((o) => { if (o.material && o.material.emissive) o.material.emissiveIntensity = s.night ? 1.3 : 0.2; });
  AUDIO.setMusicMood(s.night ? 'night' : 'day');
  if (G.state.pets.length) renderHud();
}
function adaptQuality(dt) {
  if (G.state.settings.quality !== 'auto' || G.mode === 'boot') return;
  if (G.frameAvg > 26) G.lowT += dt; else G.lowT = Math.max(0, G.lowT - dt);
  if (G.lowT > 3) { G.lowT = 0; const next = { high: 'medium', medium: 'low' }[G.quality]; if (next) { G.quality = next; resize(); } }
}
document.addEventListener('visibilitychange', () => { if (!G.state) return; if (document.hidden) saveState(G.state); else { last = performance.now(); const w = SIM.welcomeBack(G.state, Date.now()); void w; if (G.state.pets.length) updateSky(); } });
addEventListener('pagehide', () => G.state && saveState(G.state));
G.startMini = (id) => startMini(id);
G.screenOf = (a, h = 0.3) => { const v = new V3(a.x, h * (a.model.size || 1), a.z).project(camera), r = canvas.getBoundingClientRect(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; };   // test helper

/* ============================================================================================ start */
async function main() {
  setupUi(); applyI18n();
  const { state, fresh } = await loadState(); G.state = state; G.fresh = fresh;
  document.body.classList.toggle('reduce', !!state.settings.reduceMotion); document.body.classList.toggle('bigtext', !!state.settings.bigText);
  if (!boot3d()) { $('#splash').classList.add('gone'); return; }
  try { await loadAssets(); } catch (e) { console.warn('assets', e); }
  syncActors(); updateSky();
  const w = SIM.welcomeBack(state, Date.now()); G.welcome = w;
  AUDIO.setEnabled(state.settings.sound, state.settings.music); setHaptics(state.settings.haptics);
  $('#btn-menu').addEventListener('click', () => { AUDIO.unlock(); openSettings(); });
  $('#weather').addEventListener('click', () => { AUDIO.unlock(); hub.openToday(); });
  $('#btn-continue').addEventListener('click', async () => { AUDIO.unlock(); goHome(); await showWelcome(w); await showDaily(); persist(); });
  $('#btn-new').addEventListener('click', () => { AUDIO.unlock(); if (state.pets.length >= MAX_PETS) { toast(t('shelter.full')); return; } showShelter(true); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeModal(); } });
  if (!state.pets.length) { showShelter(true); $('#btn-continue').classList.add('hidden'); } else { G.mode = 'title'; $('#title').classList.remove('hidden'); $('#btn-continue').classList.remove('hidden'); }
  if (navigator.standalone === false || (/iPhone|iPad/.test(navigator.userAgent) && navigator.standalone !== true)) $('#install-tip').classList.remove('hidden');
  requestAnimationFrame(frame);
  $('#splash').classList.add('gone'); setTimeout(() => $('#splash').remove(), 600);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
main().catch((e) => { console.error(e); $('#splash') && $('#splash').classList.add('gone'); });
