/* Glue: menu, fixed-step loop, HUD, dialogs and saves. */
import { createWorld, newSave, PAPER, UPGRADES, upgradeCost } from './sim/world.js';
import { PEOPLE, CHAPTERS, LOGBOOK, MISSIONS } from './data/story.js';
import { createView } from './render/view.js';
import { createInput } from './ui/input.js';
import { drawMap } from './ui/map.js';
import { i18n, t, pick } from './i18n.js';
import * as sound from './audio.js';
import { load, store } from '../../_kit/storage.js';
import { registerSW } from '../../_kit/pwa.js';

const KEY = 'ultimo-miglio-v1';
const STEP = 1 / 60;
const $ = (id) => document.getElementById(id);
const data = load(KEY, { save: newSave(), sound: true, music: true, quality: 'auto', invert: false, started: false });
const fixSave = (s) => ({ ...newSave(), ...s, up: { ...newSave().up, ...s?.up }, planes: Array.isArray(s?.planes) ? s.planes : [] });
data.save = fixSave(data.save);
const persist = () => store(KEY, data);

let world, view, input;
let screen = 'loading'; // menu | play | dialog | card | pause
let yaw = 0, acc = 0, last = 0, toastTime = 0, offerFrame = -1, frameNo = 0, mapClock = 0, hudClock = 0;
let dialog = null, card = null;

function show(next) {
  screen = next;
  $('menu').hidden = next !== 'menu';
  $('hud').hidden = $('touch').hidden = next !== 'play';
  $('dialog').hidden = next !== 'dialog';
  $('card').hidden = next !== 'card';
  $('pause').hidden = next !== 'pause';
  input?.clear();
  acc = 0;
  if (next !== 'play') sound.hum(null);
}

const nameOf = (who) => pick(PEOPLE[who]);

function toast(text, seconds = 2.6) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTime = seconds;
}

/* ---- dialogs and cards ---- */
function talk(lines, done) {
  dialog = { lines, k: 0, done };
  show('dialog');
  renderLine();
  $('next').focus({ preventScroll: true });
}
function renderLine() {
  const l = dialog.lines[dialog.k];
  $('face').src = `img/${l.who}.webp`;
  $('who').textContent = nameOf(l.who);
  $('line').textContent = pick(l);
}
function endDialog() {
  const done = dialog.done;
  dialog = null;
  show('play');
  done?.();
}

function openCard(title, text, buttons) {
  card = { title, text, buttons };
  show('card');
  renderCard();
  $('card-row').lastElementChild?.focus({ preventScroll: true });
}
function renderCard() {
  $('card-title').textContent = card.title();
  $('card-text').textContent = card.text();
  $('card-row').replaceChildren(...card.buttons.map((b, k) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = t(b.label);
    if (k === card.buttons.length - 1) el.className = 'big';
    el.onclick = () => { show('play'); b.run?.(); };
    return el;
  }));
}

/* ---- missions ---- */
function accept() {
  const def = world.nextMission();
  if (!def || world.mission) return;
  $('talk').hidden = true;
  talk(def.intro, () => begin());
}
function begin() {
  world.startMission();
  const kind = world.car.kind;
  if (kind === 'plane') toast(t('takeoffHint'), 5);
}

function handle(e) {
  if (e.type === 'offer') offerFrame = frameNo;
  else if (e.type === 'whistle') { sound.play('whistle'); toast(t('whistle')); }
  else if (e.type === 'escaped') { sound.play('good'); toast(t('escaped')); }
  else if (e.type === 'fined') { sound.play('bad'); toast(t('fined', { n: e.fine })); persist(); }
  else if (e.type === 'crash') sound.play('crash');
  else if (e.type === 'hop') sound.play('tap');
  else if (e.type === 'gate' || e.type === 'step') {
    sound.play('coin');
    const s = world.mission?.def.steps[world.mission.step];
    if (e.type === 'step' && s?.type === 'land') toast(t('landHint'), 6);
  } else if (e.type === 'item') { sound.play('coin'); toast(t('item', { n: e.got, of: e.of })); }
  else if (e.type === 'bounce') { sound.play('bad'); toast(t(`bounce_${e.why}`)); }
  else if (e.type === 'paper') {
    sound.play('coin');
    persist();
    toast(t('paper', { n: e.count, of: PAPER.length }));
    if (e.page) openCard(() => t('logbook'), () => pick(e.page), [{ label: 'next' }]);
  } else if (e.type === 'win') {
    sound.play('win');
    persist();
    const m = e.mission;
    talk(m.outro, () => {
      if (e.ending) {
        openCard(() => t('theEnd'), () => t('endText', { fines: world.save.fines, n: world.save.planes.length, of: PAPER.length }), [{ label: 'keep' }]);
      } else if (e.chapter !== null) {
        openCard(() => t('chapter', { n: e.chapter + 1 }), () => `${pick(CHAPTERS[e.chapter])} · ${t(CHAPTERS[e.chapter].vehicle)}`, [{ label: 'go' }]);
      } else openCard(() => t('win'), () => `${pick(m)} · ${t('paid', { n: e.pay })}`, [{ label: 'next' }]);
    });
  } else if (e.type === 'fail') {
    sound.play('lose');
    persist();
    openCard(() => t('failTitle'), () => t(`fail_${e.reason}`), [{ label: 'later', run: () => world.unstick() }, { label: 'retry', run: begin }]);
  }
}

/* ---- HUD ---- */
function hud() {
  const m = world.mission, next = world.nextMission(), p = world.player;
  $('money').textContent = `€ ${world.save.money}`;
  $('whistles').textContent = world.whistles ? '📣'.repeat(world.whistles) : '';
  $('paper').textContent = `✈ ${world.save.planes.length}/${PAPER.length}`;
  const mark = world.marker();
  const metres = mark ? `${Math.round(Math.hypot(mark.x - p.x, mark.z - p.z))} m` : '';
  let title = t('free'), text = '', extra = '';
  if (m) {
    const s = m.def.steps[m.step];
    title = pick(m.def); text = pick(s);
    const count = s.type === 'rings' ? `${m.index}/${s.rings.length}` : s.type === 'race' ? `${m.index}/${s.points.length}` : s.type === 'items' ? `${m.got.size}/${s.points.length}` : '';
    const left = m.def.time ? Math.max(0, Math.ceil(m.def.time - m.t)) : null;
    extra = [count, metres, left === null ? '' : `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`].filter(Boolean).join(' · ');
  } else if (next) {
    title = `${t('chapter', { n: next.chapter + 1 })} · ${pick(CHAPTERS[next.chapter])}`;
    text = t('findGiver', { who: nameOf(next.giver) });
    extra = metres;
  }
  $('goal-title').textContent = title;
  $('goal-text').textContent = text;
  $('goal-extra').textContent = extra;
  $('load').hidden = !m?.def.fragile;
  if (m?.def.fragile) {
    $('load').title = t('load');
    $('load').firstElementChild.style.width = `${Math.max(0, 100 - m.damage)}%`;
  }
  const flying = world.car.kind === 'plane' && p.mode === 'drive';
  $('speed').textContent = p.mode === 'foot' ? '🚶' : `${Math.round(Math.abs(world.car.v) * 3.6)} km/h${flying ? ` · ${t('alt', { n: Math.round(world.car.y) })}` : ''}`;
  const action = world.action();
  $('action').hidden = !action;
  if (action) {
    $('action').textContent = action === 'exit' ? '🚶' : '⬆️';
    $('action').setAttribute('aria-label', t(action));
  }
  $('brake').hidden = $('gas').hidden = p.mode === 'foot';

  const offering = !m && next && frameNo - offerFrame < 10;
  $('talk').hidden = !offering;
  if (offering) $('talk').textContent = `💬 ${t('talk', { who: nameOf(next.giver) })}`;
}

function arrow() {
  const mark = world.marker(), p = world.player;
  const far = mark && Math.hypot(mark.x - p.x, mark.z - p.z) > 18;
  $('arrow').hidden = !far;
  if (!far) return;
  const rel = Math.atan2(mark.x - p.x, mark.z - p.z) - yaw;
  const climb = mark.ring ? (mark.y - world.car.y > 8 ? ' ⤒' : mark.y - world.car.y < -8 ? ' ⤓' : '') : '';
  $('arrow').textContent = `▲${climb}`;
  $('arrow').style.transform = `rotate(${-rel}rad)`;
}

/* ---- pause and settings ---- */
const button = (label, onclick, props = {}) => {
  const el = Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick, ...props });
  return el;
};

function renderSettings() {
  for (const box of document.querySelectorAll('.settings')) {
    const toggle = (key) => button(`${t(key)}: ${t(data[key] ? 'on' : 'off')}`, () => {
      data[key] = !data[key]; persist(); sound.unlock(); sound.setAudio(data.sound, data.music); renderSettings();
    });
    const q = ['auto', 'low', 'mid', 'high'];
    box.replaceChildren(toggle('sound'), toggle('music'),
      button(`${t('quality')}: ${t(`q_${data.quality}`)}`, () => {
        data.quality = q[(q.indexOf(data.quality) + 1) % q.length]; persist(); view.setQuality(data.quality); renderSettings();
      }), toggle('invert'));
  }
}

function renderPause() {
  drawMap($('bigmap'), world);
  $('abort').hidden = !world.mission;
  const owned = world.owned();
  $('fleet-box').hidden = !!world.mission || owned.length < 2;
  $('fleet').replaceChildren(...owned.map((kind) => button(t(kind), () => { if (world.switchVehicle(kind)) show('play'); }, { ariaPressed: String(world.car.kind === kind) })));
  $('shop').replaceChildren(...UPGRADES.map((id) => {
    const level = world.save.up[id];
    const label = `${t(id)} ${'●'.repeat(level)}${'○'.repeat(3 - level)} ${level >= 3 ? t('max') : `€ ${upgradeCost(level)}`}`;
    return button(label, () => { if (world.buyUpgrade(id)) { sound.play('coin'); persist(); renderPause(); } },
      { disabled: level >= 3 || world.save.money < upgradeCost(level) });
  }));
  $('log-title').textContent = `${t('logbook')} · ${t('planes', { n: world.save.planes.length, of: PAPER.length })} · € ${world.save.money}`;
  $('log').replaceChildren(...LOGBOOK.map((page, k) => Object.assign(document.createElement('li'), {
    textContent: world.save.planes.length >= (k + 1) * 5 ? pick(page) : t('locked')
  })));
}

function pause() {
  if (screen === 'pause') return show('play');
  if (screen !== 'play') return;
  show('pause');
  renderPause();
  $('resume').focus({ preventScroll: true });
}

function renderMenu() {
  $('play').textContent = data.started ? t('cont') : t('play');
  $('fresh').hidden = !data.started;
  $('progress').textContent = data.started ? `${data.save.progress}/${MISSIONS.length} · ✈ ${data.save.planes.length}/${PAPER.length}` : '';
  $('lang').textContent = i18n.getLang() === 'it' ? 'English' : 'Italiano';
}

function relabel() {
  document.documentElement.lang = i18n.getLang();
  document.title = t('title');
  i18n.apply();
  $('pausebtn').setAttribute('aria-label', t('pause'));
  $('minimap').setAttribute('aria-label', t('map'));
  renderMenu();
  renderSettings();
  if (screen === 'pause') renderPause();
  if (screen === 'card') renderCard();
  if (screen === 'dialog') renderLine();
}

function startGame() {
  sound.unlock();
  const first = !data.started;
  data.started = true;
  persist();
  show('play');
  if (first) toast(t('findGiver', { who: nameOf(world.nextMission().giver) }), 4);
}

/* ---- loop ---- */
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  frameNo += 1;
  if (screen === 'play') {
    acc += dt;
    while (acc >= STEP && screen === 'play') {
      acc -= STEP;
      world.step(STEP, input.read({ mode: world.player.mode, kind: world.car.kind, yaw, invert: data.invert }));
      for (const e of world.events.splice(0)) handle(e);
    }
    sound.hum(screen === 'play' ? world : null);
    sound.music(dt);
    toastTime -= dt;
    if (toastTime <= 0) $('toast').hidden = true;
    if ((hudClock += dt) > 0.1) { hudClock = 0; hud(); }
    if ((mapClock += dt) > 0.15) { mapClock = 0; drawMap($('minimap').firstElementChild, world, { zoom: 150 }); }
    view.sample(dt);
  }
  view.frame(world, screen === 'pause' ? 0 : dt, { menu: screen === 'menu' });
  yaw = view.yaw;
  if (screen === 'play') arrow();
}

async function boot() {
  i18n.apply();
  $('loading').textContent = t('loading');
  try {
    view = await createView($('view'), (k) => { $('loading').textContent = `${t('loading')} ${Math.round(k * 100)}%`; });
  } catch (err) {
    console.error(err);
    $('loading').textContent = t('failed');
    return;
  }
  world = createWorld(data.save);
  input = createInput({
    zone: $('zone'), stick: $('stick'), knob: $('knob'), gas: $('gas'), brake: $('brake'),
    onAction: () => {
      if (screen !== 'play') return;
      if (!$('talk').hidden) accept();
      else world.doAction();
    },
    onPause: pause,
    onMap: pause
  });
  $('action').onclick = () => { world.doAction(); hud(); };
  $('talk').onclick = accept;
  $('pausebtn').onclick = pause;
  $('minimap').onclick = pause;
  $('resume').onclick = () => show('play');
  $('abort').onclick = () => { world.abort(); show('play'); };
  $('unstick').onclick = () => { world.unstick(); show('play'); };
  $('quit').onclick = () => { if (world.mission) world.abort(); persist(); show('menu'); renderMenu(); };
  $('play').onclick = startGame;
  $('fresh').onclick = () => {
    if (!confirm(t('confirmNew'))) return;
    data.save = newSave(); data.started = false;
    world = createWorld(data.save);
    startGame();
  };
  $('next').onclick = () => { sound.play('tap'); if (++dialog.k >= dialog.lines.length) endDialog(); else renderLine(); };
  $('skip').onclick = endDialog;
  $('lang').onclick = () => i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it');
  i18n.onChange(relabel);
  window.addEventListener('storage', () => i18n.sync());
  window.addEventListener('focus', () => i18n.sync());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); if (screen === 'play') pause(); } });
  window.addEventListener('resize', () => view.resize());

  view.setQuality(data.quality);
  sound.setAudio(data.sound, data.music);
  relabel();
  $('loading').hidden = true;
  show('menu');
  // handle for automated checks
  window.__game = { get world() { return world; }, get screen() { return screen; }, view };
  requestAnimationFrame(loop);
}

boot();
registerSW('./sw.js');
