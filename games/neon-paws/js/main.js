import { createInput } from './input.js';
import { createCat, step, offerJump, camRelative, headingOf, dirOf } from './move.js';
import { createWorld, createActor, loadLevel } from './world.js';
import { findInteraction } from './interact.js';
import { knockObject, stepKnock } from './knock.js';
import { createStory } from './story.js';
import { createSave } from './save.js';
import { createDot, updateDot, torchOn, createSpeech } from './dot.js';
import { inTrigger } from './level-data.js';
import { t, setLang, getLang, detectLang } from './strings.js';
import * as sound from './sound.js';
import { load, store } from '../../_kit/storage.js';
import { registerSW } from '../../_kit/pwa.js';

const $ = (id) => document.getElementById(id);
const KEY = 'neon-paws:v1';
const DEFAULTS = { lang: null, quality: 'auto', sens: 1, invert: false, volume: 0.8, reduce: false };
const settings = load(KEY, DEFAULTS);
const dev = new URLSearchParams(location.search).has('dev');
setLang(settings.lang || detectLang());
const save = createSave();
const wait = (ms) => new Promise((r) => setTimeout(r, settings.reduce ? 0 : ms));

let world, actor, dotActor, input, cat, story, res, L, boxes = [], WORLD = { boxes: [] };
let running = false, paused = true, busy = false, last = 0, prompt = null, hit = null, lock = null, fpsAcc = 0, fpsN = 0, stepT = 0, trigCool = 0;
const speech = createSpeech(), dot = createDot(), sims = [];

function applyText() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $('keys').textContent = t('keys'); paintQuality(); paintMenu();
}
function paintQuality() { $('qual').textContent = settings.quality === 'auto' ? 'Auto' : t('set.' + settings.quality); }
function paintMenu() {
  const has = save.has() || running;
  $('btn-continue').classList.toggle('hidden', !has);
  $('btn-play').classList.toggle('primary', !has); $('btn-play').textContent = t(has ? 'newgame' : 'play');
}
function show(id) { for (const s of ['title', 'settings', 'loading', 'end']) $(s).classList.toggle('hidden', s !== id); }
function saveSettings() { store(KEY, settings); }
function pickQuality() {
  if (settings.quality !== 'auto') return settings.quality;
  const small = Math.min(screen.width, screen.height) < 700, weak = (navigator.hardwareConcurrency || 4) <= 4;
  return small || weak ? 'medium' : 'high';
}

async function boot() {
  applyText(); registerSW('./sw.js');
  $('btn-play').addEventListener('click', () => { if (save.has() || running) { if (!confirm(t('confirmNew'))) return; } start('new'); });
  $('btn-continue').addEventListener('click', () => (running && world ? resume() : start('continue')));
  $('btn-settings').addEventListener('click', () => { sound.ui(); show('settings'); });
  $('btn-back').addEventListener('click', () => { sound.ui(); show('title'); });
  $('btn-end').addEventListener('click', () => { show('title'); paintMenu(); });
  $('btn-lang').addEventListener('click', () => { settings.lang = getLang() === 'en' ? 'it' : 'en'; setLang(settings.lang); saveSettings(); applyText(); });
  $('set-quality').addEventListener('click', () => { const o = ['auto', 'low', 'medium', 'high']; settings.quality = o[(o.indexOf(settings.quality) + 1) % o.length]; saveSettings(); paintQuality(); world?.setQuality(pickQuality()); });
  const bind = (id, key) => { const el = $(id); el.value = settings[key]; el.addEventListener('input', () => { settings[key] = Number(el.value); saveSettings(); if (key === 'volume') sound.setVolume(settings.volume); }); };
  bind('set-sens', 'sens'); bind('set-volume', 'volume');
  for (const [id, key] of [['set-invert', 'invert'], ['set-reduce', 'reduce']]) {
    const b = $(id); const paint = () => { b.setAttribute('aria-pressed', String(!!settings[key])); b.querySelector('b').textContent = t(settings[key] ? 'set.on' : 'set.off'); };
    b.addEventListener('click', () => { settings[key] = !settings[key]; saveSettings(); paint(); }); paint();
  }
  addEventListener('keydown', (e) => { if (e.code === 'Enter' && !$('title').classList.contains('hidden')) (save.has() ? start('continue') : start('new')); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });
  show('title'); document.body.dataset.ready = '1';
}

async function start(mode) {
  sound.unlock(); sound.setVolume(settings.volume); sound.ui(); show('loading');
  try {
    if (!world) {
      world = createWorld($('game'), pickQuality());
      [actor, dotActor] = await Promise.all([createActor('models/pip.glb'), createActor('models/dot.glb')]);
      world.scene.add(actor.root, dotActor.root); actor.play('idle');
      const eye = dotActor.root.getObjectByName('Eye'); if (eye) eye.material = eye.material.clone();
      input = createInput({ pad: $('pad'), knob: $('knob'), look: $('look'), jumpBtn: $('btn-jump'), meowBtn: $('btn-meow'), pauseBtn: $('btn-pause'), actBtn: $('btn-act') });
      addEventListener('resize', () => world.resize());
      cat = createCat(0, 0, 0, 0);
      window.__neonPaws = { get cat() { return cat; }, world, actor, input, get dot() { return dot; }, get story() { return story; }, get level() { return L; }, get boxes() { return boxes; }, get prompt() { return prompt; }, get interaction() { return hit; }, get paused() { return paused; }, get busy() { return busy; }, speech, save, settings, goto: (id) => toChapter(id), get sims() { return sims; } };
    }
    if (mode === 'new') save.clear();
    story = createStory(mode === 'continue' ? save.data : {});
    await loadChapter(story.chapter, mode === 'continue' ? save.data.checkpoint : null);
  } catch (err) { console.error(err); $('loading').querySelector('p').textContent = t('loadError'); return; }
  $('loading').classList.add('hidden'); $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  world.resize(); paused = false; running = true; last = performance.now(); requestAnimationFrame(frame);
}
function resume() { sound.unlock(); show(''); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); paused = false; last = performance.now(); requestAnimationFrame(frame); }
function pause(p) {
  paused = p; $('hud').classList.toggle('hidden', p);
  if (p) { paintMenu(); show('title'); }
}

/** Builds a chapter: the level, restored story state, the cat at the checkpoint, Dot, and a title card. */
async function loadChapter(id, cp) {
  res = await loadLevel(`models/level-${id}.glb`); L = res.level; world.setLevel(res);
  boxes = L.boxes.slice(); WORLD = { boxes, bounds: L.bounds };
  for (const k of story.knocked) hide(res.movable.knock[k]);
  for (const p of story.picked) (res.movable.forId[p] || []).forEach(hide);
  if (story.flags.gateOpen) openDoor('gate', true);
  sims.length = 0; lock = null; speech.clear();
  const p = cp || { ...L.spawn };
  Object.assign(cat, createCat(p.x, p.z, p.y || 0, p.heading || 0));
  dotReset(); world.follow(cat, 0, { snap: true, bounds: L.bounds });
  if (!cp) save.write(story.snapshot(), { id: 'start', x: L.spawn.x, y: L.spawn.y, z: L.spawn.z, heading: L.spawn.heading });
  $('card-sub').textContent = t('ch.' + id + '.sub'); $('card-title').textContent = t('ch.' + id);
  const c = $('card'); c.classList.add('hidden'); void c.offsetWidth; c.classList.remove('hidden'); setTimeout(() => c.classList.add('hidden'), 2700);
}
const hide = (m) => { if (m) m.visible = false; };
function dotReset() {
  const k = L.interacts.find((i) => i.what === 'wake');
  dot.awake = !!story.flags.dotAwake;
  if (dot.awake) Object.assign(dot, { x: cat.x + 0.5, y: cat.y + 1, z: cat.z + 0.4, vx: 0, vy: 0, vz: 0 });
  else if (k) Object.assign(dot, { x: k.x, y: 2.15, z: k.z - 1.0, vx: 0, vy: 0, vz: 0 });
  dotActor.root.visible = dot.awake || !!k;
}
function openDoor(id, instant) {
  for (let i = boxes.length - 1; i >= 0; i--) if (boxes[i].door === id) boxes.splice(i, 1);
  hide(res.movable.door[id]); (res.movable.forId[id] || []).forEach(hide); if (!instant) sound.land();
}

async function toChapter(id) {
  if (busy) return; busy = true; $('fade').classList.add('on'); await wait(400);
  story.chapter = id;
  if (id === 'market') {                                   // the end of this release: remember the open gate, then show the card
    story.chapter = 'alley'; const snap = story.snapshot(); story.chapter = 'market';
    save.write(snap, { id: 'gate', x: 0, y: 0, z: -29.5, heading: 0 });
    $('end-title').textContent = t('end.title'); $('end-text').textContent = t('end.text');
    pause(true); show('end'); paused = true; running = false; $('fade').classList.remove('on'); busy = false; return;
  }
  await loadChapter(id, null); $('fade').classList.remove('on'); await wait(300); busy = false;
}

const LOCKS = { knock: { anim: 'knock', dur: 0.95, min: 0.95 }, scratch: { anim: 'scratch', dur: 1.8, min: 0.9 }, nap: { anim: 'sleep', dur: 2.8, min: 1.6 }, pick: { anim: 'knock', dur: 0.7, min: 0.7 }, wake: { anim: 'rub', dur: 1.3, min: 0.8 }, use: { anim: 'knock', dur: 0.8, min: 0.8 }, door: { anim: 'knock', dur: 0.8, min: 0.8 } };
function doAct(h) {
  const evs = story.act(h.kind, h.id), spec = LOCKS[h.kind];
  if (['knock', 'scratch', 'pick', 'wake', 'use', 'door'].includes(h.kind)) cat.heading = headingOf(h.x - cat.x, h.z - cat.z);
  if (spec && evs.length) { lock = { ...spec, t: 0, kind: h.kind, hit: h, fired: false }; cat.speed = 0; actor.play(spec.anim, { restart: true, fade: 0.1 }); }
  handle(evs, h);
}
function handle(evs, h) {
  for (const e of evs) {
    if (e.type === 'say') speech.say(e.key);
    else if (e.type === 'wake') { dot.awake = true; sound.ui(); }
    else if (e.type === 'pick') { (res.movable.forId[e.id] || []).forEach(hide); sound.ui(); }
    else if (e.type === 'powered') sound.ui();
    else if (e.type === 'openDoor') openDoor(e.id);
    else if (e.type === 'knock') lock && (lock.knockId = e.id);
    else if (e.type === 'checkpoint') lock && (lock.checkpoint = { id: h.id, x: cat.x, y: cat.y, z: cat.z, heading: cat.heading });
    else if (e.type === 'chapter') toChapter(e.to);
  }
}
function endLock() {
  const l = lock; lock = null; if (!l) return;
  if (l.checkpoint) save.write(story.snapshot(), l.checkpoint);
  else if (l.kind !== 'nap') save.write(story.snapshot(), null);   // keep progress flags fresh without moving the checkpoint
}

function frame(now) {
  if (paused) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const inp = input.read();
  if (inp.pause) { pause(true); return; }
  let sx = inp.sx, sy = inp.sy, jump = inp.jump;
  if (busy) { sx = sy = 0; jump = false; }
  if (lock) {
    lock.t += dt;
    if (!lock.fired && lock.kind === 'knock' && lock.t > 0.35 && lock.knockId) { lock.fired = true; const m = res.movable.knock[lock.knockId], o = L.knocks.find((k) => k.id === lock.knockId); if (m && o) { sims.push({ k: knockObject(o, dirOf(cat.heading)), m }); sound.jump(); } }
    if (lock.t >= lock.dur || (lock.t > lock.min && Math.hypot(sx, sy) > 0.3)) endLock(); else { sx = sy = 0; jump = false; }
  }
  const [mx, mz] = camRelative(sx, sy, world.cam.yaw);
  const events = step(cat, { mx, mz, jump }, dt, WORLD);
  if (inp.meow && cat.grounded && !cat.jump && !lock && !busy) { actor.play('meow', { restart: true, fade: 0.1 }); sound.meow(); cat.meowT = 0.9; }
  for (const e of events) { if (e === 'jump') sound.jump(); else if (e === 'land') sound.land(); }
  if (cat.meowT > 0) { cat.meowT -= dt; if (cat.speed > 0.3 || cat.jump) cat.meowT = 0; }
  if (!lock && !(cat.meowT > 0)) {
    const a = cat.anim, sp = a === 'walk' ? Math.max(0.6, cat.speed / 1.15) : a === 'trot' ? Math.max(0.7, cat.speed / 3) : 1;
    actor.play(a, { speed: sp, restart: a === 'jump_up' || a === 'land', fade: a === 'jump_up' ? 0.08 : 0.18 });
  }
  if (cat.grounded && cat.speed > 0.5) { stepT -= dt; if (stepT <= 0) { sound.step(); stepT = cat.speed > 2 ? 0.17 : 0.34; } }
  actor.root.position.set(cat.x, cat.y, cat.z); actor.root.rotation.y = cat.heading; actor.update(dt);

  // things to do: the context button, triggers, knocked objects
  hit = lock || busy ? null : findInteraction(cat, L, { knocked: story.knocked, picked: story.picked }, story.allowed);
  const act = $('btn-act'); act.classList.toggle('hidden', !hit);
  if (hit) { $('act-label').textContent = t('ctx.' + hit.kind); if (inp.act) doAct(hit); }
  trigCool -= dt;
  if (!busy && trigCool <= 0) for (const tr of L.triggers) if (inTrigger(tr, cat.x, cat.z)) { const ev = story.trigger(tr.id); if (ev.length) { trigCool = 1.5; handle(ev, tr); } break; }
  for (let i = sims.length - 1; i >= 0; i--) { const s = sims[i]; stepKnock(s.k, dt, boxes); s.m.position.set(s.k.x, s.k.y, s.k.z); s.m.rotation.x += s.k.done ? 0 : dt * 6; if (s.k.hit) { s.k.hit = false; sound.land(); } if (s.k.done) { s.m.rotation.x = Math.PI / 2; sims.splice(i, 1); } }

  // Dot
  if (dot.awake) updateDot(dot, cat, dt); else dot.t += dt;
  const dr = dotActor.root; dr.position.set(dot.x, dot.y + (dot.awake ? 0 : Math.sin(dot.t * 1.5) * 0.01), dot.z); dr.rotation.y = dot.awake ? cat.heading : 0.3;
  const rl = dr.getObjectByName('RotorL'), rr = dr.getObjectByName('RotorR'); if (rl && dot.awake) { rl.rotation.y += dt * 30; rr.rotation.y -= dt * 30; }
  const eye = dr.getObjectByName('Eye'); if (eye) eye.material.emissiveIntensity = dot.awake ? 0.7 + (speech.current ? 0.3 * Math.sin(dot.t * 18) : 0) : 0.08;
  world.setTorch(torchOn(dot, L), dot.x, dot.y - 0.05, dot.z - 0.4);
  speech.update(dt); const cur = speech.current, bub = $('bubble'); bub.classList.toggle('hidden', !cur); if (cur) $('bubble-text').textContent = t(cur);
  $('hint').textContent = t(story.hint());

  world.follow(cat, dt, { lookX: inp.lookX, lookY: inp.lookY, sens: settings.sens, invert: settings.invert, bounds: L.bounds });
  const offer = offerJump(cat, boxes), j = $('btn-jump'); prompt = offer;
  j.classList.toggle('ready', !!offer); j.setAttribute('aria-disabled', String(!offer));
  world.render();
  if (dev) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { const i = world.info(); $('dev').textContent = `${Math.round(fpsN / fpsAcc)} ${t('dev.fps')} · ${i.calls} ${t('dev.calls')} · ${(i.tris / 1000).toFixed(1)}k ${t('dev.tris')} · ${i.quality}`; fpsAcc = fpsN = 0; } }
  requestAnimationFrame(frame);
}
boot();
