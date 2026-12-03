/* Flying, free or on a mission: runs the fixed-step sim, draws the OSD and owns the pause menu. */
import { LEVELS } from '../worlds/index.js';
import { actorAt, environment } from '../sim/env.js';
import { createMusic } from '../audio/music.js';
import { arm, createQuad, MODES, SPEC, step, STEP } from '../sim/quad.js';
import { buildColliders, collide } from '../sim/collide.js';
import { PRESETS } from '../sim/rates.js';
import { vec } from '../sim/math.js';
import { createControls } from '../input/controls.js';
import { createRun, progress, tick } from '../missions/engine.js';
import { createPilot } from '../missions/autopilot.js';
import { stars } from './missions.js';
import { load, store } from '../../../_kit/storage.js';

const KEY = 'chronodrone.settings.v1';
const VIEWS = ['fpv', 'chase', 'los'];
const $ = id => document.getElementById(id);

export function createFlight({ world, i18n, onExit, onFinish }) {
  const t = key => i18n.t(`fly.${key}`);
  const touch = matchMedia('(pointer: coarse)').matches;
  const settings = load(KEY, { mode: touch ? 'assist' : 'angle', rates: 'freestyle', tilt: 20, fov: 120, lens: true, view: 'fpv' });
  if (!MODES.includes(settings.mode)) settings.mode = 'assist';
  if (!PRESETS[settings.rates]) settings.rates = 'freestyle';
  let level = LEVELS.hangar;
  let colliders = buildColliders(level);
  const music = createMusic();
  const spawn = () => createQuad(vec(level.spawn.x, SPEC.radius, level.spawn.z));

  let quad = spawn();
  let active = false, paused = false, accumulator = 0, flown = 0, message = '', messageFor = 0;
  const gates = new Set();
  let wake = null;
  let mission = null, run = null, demo = false, pilot = null, mode = settings.mode, endIn = 0, result = null;

  const controls = createControls({
    zones: { left: $('zone-left'), right: $('zone-right') },
    getMode: () => mode,
    onAction: name => { if (active) actions[name](); }
  });

  const save = () => store(KEY, settings);
  const say = (key, seconds = 2) => { message = key; messageFor = seconds; };
  const portrait = () => touch && innerHeight > innerWidth;

  const actions = {
    arm() {
      if (paused || result || demo) return;
      if (quad.armed) { quad.armed = false; return; }
      if (!arm(quad, controls.read(0).throttle, mode) && !quad.crashed) say('lowThr');
    },
    reset() {
      quad = spawn();
      flown = accumulator = 0;
      gates.clear();
      world.clearGates();
      controls.reset();
      message = '';
      result = null;
      endIn = 0;
      $('results').hidden = true;
      controls.setEnabled(!paused);
      run = mission ? createRun(mission) : null;
      if (demo) {
        pilot = createPilot(level);
        arm(quad, mode === 'assist' ? 0.5 : 0, mode);
      }
      mark();
    },
    mode() { if (!locked()) setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]); },
    camera() { settings.view = VIEWS[(VIEWS.indexOf(settings.view) + 1) % VIEWS.length]; save(); },
    pause() { if (!result) setPaused(!paused); }
  };

  const locked = () => Boolean(mission && (demo || !mission.free));

  /* Switching in the air keeps the throttle meaningful: assist reads the middle as "hold". */
  function setMode(next) {
    mode = next;
    if (!mission) { settings.mode = next; save(); }
    $('s-mode').value = next;
    controls.reset();
    if (next === 'assist') quad.holdY = quad.pos.y;
    else if (quad.armed) controls.read(0).throttle = Math.sqrt(1 / SPEC.twr);
  }

  /* show where the current objective is */
  let marked = '';
  function mark() {
    const o = run && run.status === 'running' ? run.mission.objectives[run.index] : null;
    const key = o ? `${run.index}:${run.passed}:${run.taken.size}` : '';
    if (key === marked && o && o.type !== 'follow') return;
    marked = key;
    let markers = [];
    let nextGate = -1;
    if (o?.type === 'follow') {
      const there = actorAt(level.actors.find(a => a.id === o.actor), run.time);
      markers = [{ x: there.x, y: there.y + 0.9, z: there.z, r: 0.18, kind: 'spark' }];
    } else if (o?.type === 'reach') markers = [{ ...o.at, r: o.radius, kind: 'ring' }];
    else if (o?.type === 'land') markers = [{ x: o.at.x, y: 0.06, z: o.at.z, r: o.radius, kind: 'floor' }];
    else if (o?.type === 'collect') markers = o.items.filter((_, i) => !run.taken.has(i)).map(p => ({ ...p, r: 0.35, kind: 'spark' }));
    else if (o?.type === 'trick') markers = [];
    else if (o?.type === 'gates') nextGate = o.list[run.passed];
    world.setMarkers(markers, nextGate);
  }

  function showResult() {
    const done = run.status === 'done';
    result = done && !demo ? onFinish(run) : { earned: 0, next: null };
    const q = key => i18n.t(`quest.${key}`);
    $('results-title').textContent = demo ? q('demoOver') : done ? q('done') : q(`fail.${run.reason}`);
    $('results-stars').textContent = done && !demo ? stars(run.stars) : '';
    $('results-text').textContent = done ? `${run.time.toFixed(1)} s${demo ? '' : ` · +${result.earned} FP · ${q('rank')} ${result.rank}`}` : '';
    $('results-next').hidden = !result.next;
    $('results-retry').textContent = demo ? q('tryIt') : q('retry');
    $('results').hidden = false;
    controls.setEnabled(false);
    quad.armed = false;
    $('results-retry').focus();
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
    $('s-mode').value = mode;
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
  settings.music ??= true;
  $('s-music').checked = settings.music;
  $('s-music').addEventListener('change', e => {
    settings.music = e.target.checked;
    save();
    if (settings.music) music.play(home);
    else music.stop();
  });
  $('s-lens').checked = settings.lens;
  $('s-lens').addEventListener('change', e => { settings.lens = e.target.checked; save(); });
  for (const [id, name] of [['b-arm', 'arm'], ['b-reset', 'reset'], ['b-camera', 'camera'], ['b-pause', 'pause']]) {
    $(id).addEventListener('click', () => { actions[name](); $(id).blur(); });
  }
  $('b-resume').addEventListener('click', () => setPaused(false));
  $('b-menu').addEventListener('click', stop);
  document.addEventListener('visibilitychange', () => {
    if (!active) return;
    if (document.hidden) { setPaused(true); music.stop(); }
    else { awake(true); if (settings.music) music.play(home); }
  });

  $('results-retry').addEventListener('click', () => {
    if (demo) { demo = false; pilot = null; }
    actions.reset();
    document.activeElement?.blur();
  });
  $('results-next').addEventListener('click', () => { const next = result.next; start(next); });
  $('results-menu').addEventListener('click', stop);

  let home = 'hangar';
  function start(chosen = null, watch = false, where = 'hangar') {
    mission = chosen;
    home = mission?.world ?? where;
    level = LEVELS[home];
    colliders = buildColliders(level);
    world.setLevel(home);
    gates.clear();
    marked = '';
    if (settings.music) music.play(home);
    demo = Boolean(chosen && watch);
    pilot = null;
    mode = mission ? mission.mode : settings.mode;
    active = true;
    paused = false;
    $('menu').hidden = true;
    $('flight').hidden = false;
    $('s-mode').value = mode;
    $('s-mode').disabled = locked();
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
    world.setMarkers([], -1);
    world.setLevel('hangar');
    music.stop();
    $('results').hidden = true;
    onExit(mission);
  }

  let shown = '';
  const put = (id, text) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };

  function osd(dt, input) {
    const speed = Math.hypot(quad.vel.x, quad.vel.y, quad.vel.z) * 3.6;
    put('osd-volt', `${quad.voltage.toFixed(1)} V · ${Math.round(quad.charge * 100)}%`);
    $('osd-volt').classList.toggle('low', quad.charge < 0.25);
    put('osd-time', `${String(Math.floor(flown / 60)).padStart(2, '0')}:${String(Math.floor(flown % 60)).padStart(2, '0')}`);
    put('osd-mode', `${demo ? 'DEMO · ' : ''}${t(`modes.${mode}`)} · ${quad.armed ? t('armed') : t('disarmed')}`);
    const goal = run && run.status === 'running' ? progress(run) : null;
    put('osd-goal', goal ? `${i18n.t(`quest.goal.${goal.type}`)}${goal.of ? ` ${goal.now}/${goal.of}` : ''} · ${Math.max(0, Math.ceil(mission.timeLimit - run.time))} s` : '');
    $('b-arm').hidden = demo;
    put('osd-gates', mission ? '' : `${t('gates')} ${gates.size}/${level.gates.length}`);
    put('osd-alt', `${t('alt')} ${Math.max(0, quad.pos.y - SPEC.radius).toFixed(1)} m`);
    put('osd-thr', `${t('thr')} ${Math.round(input.throttle * 100)}%`);
    put('osd-speed', `${t('speed')} ${Math.round(speed)} km/h`);
    put('b-arm', quad.armed ? t('disarm') : t('arm'));
    messageFor -= dt;
    const key = run && run.status !== 'running' ? '' : quad.crashed ? 'crash' : quad.charge <= 0 ? 'empty' : messageFor > 0 ? message : !quad.armed && flown === 0 ? 'pressArm' : '';
    shown = key ? t(key) : '';
    put('osd-msg', shown);
    $('osd-cross').hidden = settings.view !== 'fpv';
  }

  function frame(seconds, dt) {
    let input = controls.read(dt);
    const waiting = portrait();
    $('rotate').hidden = !waiting;
    if (!paused && !waiting) {
      accumulator += dt;
      while (accumulator >= STEP) {
        if (pilot && run.status === 'running') input = pilot(quad, run, mode, PRESETS.freestyle, STEP);
        step(quad, input, { mode, rates: demo ? PRESETS.freestyle : PRESETS[settings.rates] });
        const hit = environment(quad, level, run ? run.time : flown, STEP, collide(quad, colliders));
        if (hit.speed > 2 && navigator.vibrate && touch) navigator.vibrate(Math.min(80, hit.speed * 8));
        if (!mission && hit.gate >= 0 && !gates.has(hit.gate)) {
          gates.add(hit.gate);
          world.passed(hit.gate);
          navigator.vibrate?.(25);
          if (gates.size === level.gates.length) setTimeout(() => { gates.clear(); world.clearGates(); }, 1500);
        }
        if (quad.armed) flown += STEP;
        if (run && !result) {
          if (run.status === 'running') {
            tick(run, quad, hit, STEP);
            mark();
          } else if ((endIn += STEP) > 0.9) showResult();
        }
        accumulator -= STEP;
      }
    }
    world.flight(seconds, quad, accumulator / STEP, { view: settings.view, uptilt: settings.tilt, fov: settings.fov, lens: settings.lens, time: run ? run.time : flown });
    osd(dt, input);
  }

  return { start, stop, frame, get active() { return active; } };
}
