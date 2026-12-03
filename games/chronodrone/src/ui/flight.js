/* Free flight: runs the fixed-step sim, draws the OSD and owns the pause menu. */
import level from '../worlds/hangar.js';
import { arm, createQuad, MODES, SPEC, step, STEP } from '../sim/quad.js';
import { buildColliders, collide } from '../sim/collide.js';
import { PRESETS } from '../sim/rates.js';
import { vec } from '../sim/math.js';
import { createControls } from '../input/controls.js';
import { load, store } from '../../../_kit/storage.js';

const KEY = 'chronodrone.settings.v1';
const VIEWS = ['fpv', 'chase', 'los'];
const $ = id => document.getElementById(id);

export function createFlight({ world, i18n, onExit }) {
  const t = key => i18n.t(`fly.${key}`);
  const touch = matchMedia('(pointer: coarse)').matches;
  const settings = load(KEY, { mode: touch ? 'assist' : 'angle', rates: 'freestyle', tilt: 20, fov: 120, lens: true, view: 'fpv' });
  if (!MODES.includes(settings.mode)) settings.mode = 'assist';
  if (!PRESETS[settings.rates]) settings.rates = 'freestyle';
  const colliders = buildColliders(level);
  const spawn = () => createQuad(vec(level.spawn.x, SPEC.radius, level.spawn.z));

  let quad = spawn();
  let active = false, paused = false, accumulator = 0, flown = 0, message = '', messageFor = 0;
  const gates = new Set();
  let wake = null;

  const controls = createControls({
    zones: { left: $('zone-left'), right: $('zone-right') },
    getMode: () => settings.mode,
    onAction: name => { if (active) actions[name](); }
  });

  const save = () => store(KEY, settings);
  const say = (key, seconds = 2) => { message = key; messageFor = seconds; };
  const portrait = () => touch && innerHeight > innerWidth;

  const actions = {
    arm() {
      if (paused) return;
      if (quad.armed) { quad.armed = false; return; }
      if (!arm(quad, controls.read(0).throttle, settings.mode) && !quad.crashed) say('lowThr');
    },
    reset() {
      quad = spawn();
      flown = accumulator = 0;
      gates.clear();
      world.clearGates();
      controls.reset();
      message = '';
    },
    mode() { setMode(MODES[(MODES.indexOf(settings.mode) + 1) % MODES.length]); },
    camera() { settings.view = VIEWS[(VIEWS.indexOf(settings.view) + 1) % VIEWS.length]; save(); },
    pause() { setPaused(!paused); }
  };

  /* Switching in the air keeps the throttle meaningful: assist reads the middle as "hold". */
  function setMode(mode) {
    settings.mode = mode;
    $('s-mode').value = mode;
    controls.reset();
    if (mode === 'assist') quad.holdY = quad.pos.y;
    else if (quad.armed) controls.read(0).throttle = Math.sqrt(1 / SPEC.twr);
    save();
  }

  function setPaused(on) {
    paused = on;
    $('pause').hidden = !on;
    controls.setEnabled(!on);
    if (on) { controls.read(0).yaw = 0; $('b-resume').focus(); } else document.activeElement?.blur();
  }

  async function awake(on) {
    try {
      if (on && !wake && navigator.wakeLock) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!on && wake) await wake.release();
    } catch { /* not granted: the flight goes on */ }
  }

  function fill(select, ids, prefix) {
    select.replaceChildren(...ids.map(id => new Option(t(`${prefix}.${id}`), id)));
  }
  function labels() {
    fill($('s-mode'), MODES, 'modes');
    fill($('s-rates'), Object.keys(PRESETS), 'presets');
    $('s-mode').value = settings.mode;
    $('s-rates').value = settings.rates;
    $('b-reset').textContent = t('reset');
    $('b-camera').textContent = t('camera');
    $('b-pause').setAttribute('aria-label', t('pause'));
  }
  i18n.onChange(labels);
  labels();

  $('s-mode').addEventListener('change', e => setMode(e.target.value));
  $('s-rates').addEventListener('change', e => { settings.rates = e.target.value; save(); });
  for (const name of ['tilt', 'fov']) {
    const input = $(`s-${name}`);
    const show = () => { input.nextElementSibling.textContent = `${input.value}°`; };
    input.value = settings[name];
    show();
    input.addEventListener('input', () => { settings[name] = Number(input.value); show(); save(); });
  }
  $('s-lens').checked = settings.lens;
  $('s-lens').addEventListener('change', e => { settings.lens = e.target.checked; save(); });
  for (const [id, name] of [['b-arm', 'arm'], ['b-reset', 'reset'], ['b-camera', 'camera'], ['b-pause', 'pause']]) {
    $(id).addEventListener('click', () => { actions[name](); $(id).blur(); });
  }
  $('b-resume').addEventListener('click', () => setPaused(false));
  $('b-menu').addEventListener('click', stop);
  document.addEventListener('visibilitychange', () => {
    if (!active) return;
    if (document.hidden) setPaused(true);
    else awake(true);
  });

  function start() {
    active = true;
    $('menu').hidden = true;
    $('flight').hidden = false;
    actions.reset();
    setPaused(false);
    awake(true);
    // phones: fullscreen and landscape where the browser allows it
    if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }

  function stop() {
    active = false;
    quad.armed = false;
    controls.setEnabled(false);
    $('flight').hidden = true;
    awake(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    world.clearGates();
    onExit();
  }

  let shown = '';
  const put = (id, text) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };

  function osd(dt, input) {
    const speed = Math.hypot(quad.vel.x, quad.vel.y, quad.vel.z) * 3.6;
    put('osd-volt', `${quad.voltage.toFixed(1)} V · ${Math.round(quad.charge * 100)}%`);
    $('osd-volt').classList.toggle('low', quad.charge < 0.25);
    put('osd-time', `${String(Math.floor(flown / 60)).padStart(2, '0')}:${String(Math.floor(flown % 60)).padStart(2, '0')}`);
    put('osd-mode', `${t(`modes.${settings.mode}`)} · ${quad.armed ? t('armed') : t('disarmed')}`);
    put('osd-gates', `${t('gates')} ${gates.size}/${level.gates.length}`);
    put('osd-alt', `${t('alt')} ${Math.max(0, quad.pos.y - SPEC.radius).toFixed(1)} m`);
    put('osd-thr', `${t('thr')} ${Math.round(input.throttle * 100)}%`);
    put('osd-speed', `${t('speed')} ${Math.round(speed)} km/h`);
    put('b-arm', quad.armed ? t('disarm') : t('arm'));
    messageFor -= dt;
    const key = quad.crashed ? 'crash' : quad.charge <= 0 ? 'empty' : messageFor > 0 ? message : !quad.armed && flown === 0 ? 'pressArm' : '';
    shown = key ? t(key) : '';
    put('osd-msg', shown);
    $('osd-cross').hidden = settings.view !== 'fpv';
  }

  function frame(seconds, dt) {
    const input = controls.read(dt);
    const waiting = portrait();
    $('rotate').hidden = !waiting;
    if (!paused && !waiting) {
      accumulator += dt;
      while (accumulator >= STEP) {
        step(quad, input, { mode: settings.mode, rates: PRESETS[settings.rates] });
        const hit = collide(quad, colliders);
        if (hit.speed > 2 && navigator.vibrate && touch) navigator.vibrate(Math.min(80, hit.speed * 8));
        if (hit.gate >= 0 && !gates.has(hit.gate)) {
          gates.add(hit.gate);
          world.passed(hit.gate);
          navigator.vibrate?.(25);
          if (gates.size === level.gates.length) setTimeout(() => { gates.clear(); world.clearGates(); }, 1500);
        }
        if (quad.armed) flown += STEP;
        accumulator -= STEP;
      }
    }
    world.flight(seconds, quad, accumulator / STEP, { view: settings.view, uptilt: settings.tilt, fov: settings.fov, lens: settings.lens });
    osd(dt, input);
  }

  return { start, stop, frame, get active() { return active; } };
}
