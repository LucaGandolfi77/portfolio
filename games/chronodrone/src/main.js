/* CHRONODRONE: menu, language, service worker, hangar backdrop and free flight. */
import en from './i18n/en.js';
import it from './i18n/it.js';
import { MODES } from './ui/modes.js';
import { createWorld } from './render/world.js';
import { createFlight } from './ui/flight.js';
import { createMissions } from './ui/missions.js';
import { createBuilder } from './ui/builder.js';
import { createI18n } from '../../_kit/i18n.js';
import { registerSW } from '../../_kit/pwa.js';

const $ = id => document.getElementById(id);
const i18n = createI18n({ en, it });
let statusKey = '';
let world = null;
let flight = null;
let missions = null;
let builder = null;
let from = 'school';
const leaveRoam = () => { from = 'school'; };

function render() {
  document.documentElement.lang = i18n.getLang();
  i18n.apply(document);
  $('lang').textContent = i18n.t('lang');
  $('status').textContent = statusKey ? i18n.t(statusKey) : '';
  $('modes').replaceChildren(...MODES.map(mode => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.mode = mode.id;
    button.disabled = !mode.ready || !world;
    button.textContent = i18n.t(`modes.${mode.id}.name`);
    const small = document.createElement('small');
    small.textContent = mode.ready ? i18n.t(`modes.${mode.id}.desc`) : `${i18n.t(`modes.${mode.id}.desc`)} · ${i18n.t('soon')}`;
    button.append(small);
    if (mode.id === 'hangar') button.addEventListener('click', () => showHangar(true));
    if (mode.id === 'free') button.addEventListener('click', () => { leaveRoam(); flight.start(); });
    if (mode.id === 'builder') button.addEventListener('click', () => { $('menu').hidden = true; builder.open(); });
    if (['missions', 'school', 'arcade'].includes(mode.id)) {
      button.addEventListener('click', () => { $('menu').hidden = true; missions.open(mode.id === 'missions' ? 'map' : mode.id); });
    }
    return button;
  }));
}

function showHangar(open) {
  $('menu').hidden = open;
  $('hangar-ui').hidden = !open;
  if (world) world.look.free = open;
  (open ? $('back') : $('modes').querySelector('button'))?.focus();
}

function bindLook(canvas) {
  let last = null;
  canvas.addEventListener('pointerdown', e => { last = e; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!last || !world?.look.free) return;
    const look = world.look;
    look.yaw = Math.max(-1.3, Math.min(1.3, look.yaw - (e.clientX - last.clientX) * 0.006));
    look.pitch = Math.max(-0.3, Math.min(1, look.pitch + (e.clientY - last.clientY) * 0.004));
    last = e;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { last = null; });
}

$('lang').addEventListener('click', () => i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it'));
$('back').addEventListener('click', () => showHangar(false));
addEventListener('keydown', e => { if (e.code === 'Escape' && !$('hangar-ui').hidden) showHangar(false); });
i18n.onChange(render);
render();
registerSW();

try {
  world = await createWorld($('view'));
  statusKey = 'preview';
  bindLook($('view'));
  const home = id => { $('menu').hidden = false; $('modes').querySelector(`[data-mode=${id}]`).focus(); };
  missions = createMissions({
    i18n,
    onFly: (mission, demo) => { from = mission.arcade ? 'arcade' : mission.id.startsWith('school') ? 'school' : 'missions'; flight.start(mission, demo); },
    onRoam: id => { from = 'roam'; flight.start(null, false, id); },
    onClose: () => home(from === 'roam' ? 'missions' : from)
  });
  builder = createBuilder({
    i18n,
    onFly: (mission, demo) => { builder.close(); flight.start(mission, demo); },
    onClose: () => home('builder')
  });
  flight = createFlight({
    world, i18n,
    onFinish: run => missions.finish(run),
    onExit: mission => {
      if (builder.active) builder.open();
      else if (mission || from === 'roam') missions.back(); else home('free');
    }
  });
  let last = 0;
  const loop = ms => {
    const dt = Math.min(0.1, last ? (ms - last) / 1000 : 0);
    last = ms;
    if (flight.active) flight.frame(ms / 1000, dt);
    else world.frame(ms / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} catch (error) {
  console.warn('[CHRONODRONE] 3D unavailable', error);
  statusKey = 'noWebgl';
}
render();
