import { createInput } from './input.js';
import { createCat, step, offerJump, camRelative, CFG } from './move.js';
import { createWorld, createActor } from './world.js';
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

// the test room: a stair of ledges, a platform, a wall (levels from Blender arrive in the next milestone)
const BOXES = [
  { minx: -3, maxx: -1, minz: -6, maxz: -4, top: 0.55 }, { minx: -1, maxx: 1, minz: -7, maxz: -4.5, top: 1.1 }, { minx: 1, maxx: 3.5, minz: -7, maxz: -5, top: 1.65 },
  { minx: 4, maxx: 8, minz: -2, maxz: 2, top: 1.3 }, { minx: -8, maxx: -5, minz: 1, maxz: 1.4, top: 2.2 },
];
const WORLD = { boxes: BOXES, bounds: { minx: -13, maxx: 13, minz: -13, maxz: 13 } };

let world, actor, input, cat, running = false, paused = true, last = 0, prompt = null, fpsAcc = 0, fpsN = 0, stepT = 0;

function applyText() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $('keys').textContent = t('keys');
  paintQuality();
}
function paintQuality() { $('qual').textContent = settings.quality === 'auto' ? 'Auto' : t('set.' + settings.quality); }
function show(id) { for (const s of ['title', 'settings', 'loading']) $(s).classList.toggle('hidden', s !== id); }
function save() { store(KEY, settings); }
function pickQuality() {
  if (settings.quality !== 'auto') return settings.quality;
  const small = Math.min(screen.width, screen.height) < 700, weak = (navigator.hardwareConcurrency || 4) <= 4;
  return small || weak ? 'medium' : 'high';
}

async function boot() {
  applyText(); registerSW('./sw.js');
  $('btn-play').addEventListener('click', start);
  $('btn-settings').addEventListener('click', () => { sound.ui(); show('settings'); });
  $('btn-back').addEventListener('click', () => { sound.ui(); show('title'); });
  $('btn-lang').addEventListener('click', () => { settings.lang = getLang() === 'en' ? 'it' : 'en'; setLang(settings.lang); save(); applyText(); });
  $('set-quality').addEventListener('click', () => { const o = ['auto', 'low', 'medium', 'high']; settings.quality = o[(o.indexOf(settings.quality) + 1) % o.length]; save(); paintQuality(); world?.setQuality(pickQuality()); });
  const bind = (id, key) => { const el = $(id); el.value = settings[key]; el.addEventListener('input', () => { settings[key] = Number(el.value); save(); if (key === 'volume') sound.setVolume(settings.volume); }); };
  bind('set-sens', 'sens'); bind('set-volume', 'volume');
  for (const [id, key] of [['set-invert', 'invert'], ['set-reduce', 'reduce']]) {
    const b = $(id); const paint = () => { b.setAttribute('aria-pressed', String(!!settings[key])); b.querySelector('b').textContent = t(settings[key] ? 'set.on' : 'set.off'); };
    b.addEventListener('click', () => { settings[key] = !settings[key]; save(); paint(); }); b._paint = paint; paint();
  }
  addEventListener('keydown', (e) => { if (e.code === 'Enter' && !$('title').classList.contains('hidden')) start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(true); });
  show('title'); document.body.dataset.ready = '1';
}

async function start() {
  sound.unlock(); sound.setVolume(settings.volume); sound.ui(); show('loading');
  try {
    if (!world) {
      world = createWorld($('game'), pickQuality()); world.buildRoom(BOXES);
      actor = await createActor('models/pip.glb'); world.scene.add(actor.root); actor.play('idle');
      input = createInput({ pad: $('pad'), knob: $('knob'), look: $('look'), jumpBtn: $('btn-jump'), meowBtn: $('btn-meow'), pauseBtn: $('btn-pause') });
      addEventListener('resize', () => world.resize());
      cat = createCat(0, 3, 0, 0);
      window.__neonPaws = { get cat() { return cat; }, world, actor, input, boxes: BOXES, get prompt() { return prompt; }, get paused() { return paused; }, settings };
    }
  } catch (err) { console.error(err); $('loading').querySelector('p').textContent = t('loadError'); return; }
  $('loading').classList.add('hidden'); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); $('hint').textContent = t('room.hint');
  world.resize(); paused = false; running = true; last = performance.now(); requestAnimationFrame(frame);
}
function pause(p) {
  paused = p; $('hud').classList.toggle('hidden', p); if (p) { show('title'); } else { $('title').classList.add('hidden'); last = performance.now(); requestAnimationFrame(frame); }
}

function frame(now) {
  if (paused) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const inp = input.read();
  if (inp.pause) { pause(true); return; }
  const [mx, mz] = camRelative(inp.sx, inp.sy, world.cam.yaw);
  const events = step(cat, { mx, mz, jump: inp.jump }, dt, WORLD);
  if (inp.meow && cat.grounded && !cat.jump) { actor.play('meow', { restart: true, fade: 0.1 }); sound.meow(); cat.meowT = 0.9; }
  for (const e of events) { if (e === 'jump') sound.jump(); else if (e === 'land') sound.land(); }
  if (cat.meowT > 0) { cat.meowT -= dt; if (cat.speed > 0.3 || cat.jump) cat.meowT = 0; }
  if (!(cat.meowT > 0)) {
    const a = cat.anim, sp = a === 'walk' ? Math.max(0.6, cat.speed / 1.15) : a === 'trot' ? Math.max(0.7, cat.speed / 3) : 1;
    actor.play(a, { speed: sp, restart: a === 'jump_up' || a === 'land', fade: a === 'jump_up' ? 0.08 : 0.18 });
  }
  if (cat.grounded && cat.speed > 0.5) { stepT -= dt; if (stepT <= 0) { sound.step(); stepT = cat.speed > 2 ? 0.17 : 0.34; } }
  actor.root.position.set(cat.x, cat.y, cat.z); actor.root.rotation.y = cat.heading; actor.update(dt);
  world.follow(cat, dt, { lookX: inp.lookX, lookY: inp.lookY, sens: settings.sens, invert: settings.invert });
  const offer = offerJump(cat, BOXES), j = $('btn-jump'); prompt = offer;
  j.classList.toggle('ready', !!offer); j.setAttribute('aria-disabled', String(!offer));
  world.render();
  if (dev) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { const i = world.info(); $('dev').textContent = `${Math.round(fpsN / fpsAcc)} ${t('dev.fps')} · ${i.calls} ${t('dev.calls')} · ${(i.tris / 1000).toFixed(1)}k ${t('dev.tris')} · ${i.quality}`; fpsAcc = fpsN = 0; } }
  requestAnimationFrame(frame);
}
boot();
