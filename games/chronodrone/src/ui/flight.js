/* Flying, free or on a mission: runs the fixed-step sim, draws the OSD and owns the pause menu. */
import { actorAt, environment, spawnQuad } from '../sim/env.js';
import { createMusic } from '../audio/music.js';
import { arm, MODES, SPEC, step, STEP } from '../sim/quad.js';
import { buildColliders, collide } from '../sim/collide.js';
import { PRESETS } from '../sim/rates.js';
import { vec } from '../sim/math.js';
import { createControls } from '../input/controls.js';
import { createRun, levelFor, progress, tick } from '../missions/engine.js';
import { traceAt } from '../missions/modes.js';
import { createPilot } from '../missions/autopilot.js';
import { stars } from './missions.js';
import { createCalibration, validMap } from '../input/calibrate.js';
import { THEMES, themes } from '../missions/atlas.js';
import { emptySave } from '../missions/progress.js';
import { load, store } from '../../../_kit/storage.js';

const KEY = 'chronodrone.settings.v1';
const VIEWS = ['fpv', 'chase', 'los'];
const REPLAY_VIEWS = ['orbit', 'chase', 'fpv', 'los'];
const $ = id => document.getElementById(id);

export function createFlight({ world, i18n, onExit, onFinish }) {
  const t = key => i18n.t(`fly.${key}`);
  const touch = matchMedia('(pointer: coarse)').matches;
  const settings = load(KEY, { mode: touch ? 'assist' : 'angle', rates: 'freestyle', tilt: 20, fov: 120, lens: true, view: 'fpv' });
  if (!MODES.includes(settings.mode)) settings.mode = 'assist';
  if (!PRESETS[settings.rates]) settings.rates = 'freestyle';
  let level = levelFor(null, 'hangar');
  let colliders = buildColliders(level);
  const music = createMusic();
  const spawn = () => spawnQuad(level);

  let quad = spawn();
  let active = false, paused = false, accumulator = 0, flown = 0, message = '', messageFor = 0;
  const gates = new Set();
  let wake = null;
  let mission = null, run = null, demo = false, pilot = null, mode = settings.mode, endIn = 0, result = null;

  const controls = createControls({
    zones: { left: $('zone-left'), right: $('zone-right') },
    getMode: () => mode,
    getRadio: () => settings.radio,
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
      const saved = mission?.arcade === 'race' ? load(ghostKey()) : {};
      ghost = saved.line ? saved : null;        // load() gives {} when there is nothing yet
      tape = [];
      endReplay();
      world.setExtras([]);
      world.setEra(null);
      shownEra = null;
      if (demo) {
        pilot = createPilot(level);
        arm(quad, mode === 'assist' ? 0.5 : 0, mode);
      }
      mark();
    },
    mode() { if (!locked()) setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]); },
    camera() { settings.view = VIEWS[(VIEWS.indexOf(settings.view) + 1) % VIEWS.length]; save(); },
    pause() { if (!result) setPaused(!paused); },
    phase() { if (run && !paused && !result && !demo) run.era = run.era === 'past' ? 'future' : 'past'; }
  };

  let ghost = null, shownEra = null;
  /* the replay: the whole flight at 30 Hz, played back with other cameras */
  let tape = [], replay = null, recorder = null;
  const record = () => {
    if (flown * 30 < tape.length || tape.length > 30 * 300) return;
    tape.push([quad.pos.x, quad.pos.y, quad.pos.z, quad.q.x, quad.q.y, quad.q.z, quad.q.w, quad.motor]);
  };
  const clipType = () => globalThis.MediaRecorder && world.canvas.captureStream
    ? ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type)) : null;

  function startReplay() {
    if (!tape.length) return;
    replay = { t: 0, view: 0 };
    $('results').hidden = true;
    $('flight').classList.add('replaying');
    $('replaybar').hidden = false;
    $('r-clip').hidden = !clipType();
    $('r-clip').textContent = t('clip');
    $('r-close').focus();
  }
  function endReplay() {
    replay = null;
    stopClip();
    $('replaybar').hidden = true;
    $('flight').classList.remove('replaying');
  }
  function stopClip() {
    if (recorder?.state === 'recording') recorder.stop();
  }
  function clip() {
    if (recorder?.state === 'recording') return stopClip();
    const type = clipType();
    const parts = [];
    recorder = new MediaRecorder(world.canvas.captureStream(30), { mimeType: type });
    recorder.ondataavailable = e => parts.push(e.data);
    recorder.onstop = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(parts, { type }));
      link.download = `chronodrone-clip.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      $('r-clip').textContent = t('clip');
    };
    recorder.start();
    replay.t = 0;
    $('r-clip').textContent = t('stopClip');
  }
  function playReplay(seconds, dt) {
    replay.t += dt;
    if (replay.t * 30 >= tape.length) { replay.t = 0; stopClip(); }
    const f = tape[Math.floor(replay.t * 30)] ?? tape[0];
    const pos = { x: f[0], y: f[1], z: f[2] };
    world.flight(seconds, { pos, prev: pos, q: { x: f[3], y: f[4], z: f[5], w: f[6] }, motor: f[7], armed: true }, 1,
      { view: REPLAY_VIEWS[replay.view], uptilt: settings.tilt, fov: settings.fov, lens: false, time: replay.t });
  }
  const ghostKey = () => `chronodrone.ghost.${mission.id}`;
  const at = (key, kind, p, more) => ({ key, kind, x: p[0] ?? p.x, y: p[1] ?? p.y, z: p[2] ?? p.z, ...more });

  /* what this objective puts in the world right now */
  function extras() {
    const o = run && run.mission.objectives[Math.min(run.index, run.mission.objectives.length - 1)];
    const list = [];
    const era = o?.type === 'paradox' ? run.era : null;
    if (era !== shownEra) { shownEra = era; world.setEra(era); }
    $('b-phase').hidden = !era || demo;
    if (!o) return list;
    const s = run.state;
    for (const a of mission.actors ?? []) {
      const there = actorAt(a, run.time);
      list.push(a.fall ? at(a.id, 'diver', there, { open: there.open }) : at(a.id, 'hazard', there, { size: a.hit }));
    }
    if (o.type === 'ball') list.push(at('ball', 'ball', s.ball.pos), at('goal', 'goal', o.hoop, { yaw: o.hoop.yaw }));
    if (o.type === 'deliver') {
      const p = s.carrying ? { x: quad.pos.x, y: quad.pos.y - 0.45, z: quad.pos.z } : o.from;
      list.push(at('parcel', 'parcel', p));
    }
    if (o.type === 'paradox') o.hoops.forEach((h, i) => {
      if (i >= run.passed) list.push(at(`hoop-${i}`, 'hoop', h, { yaw: h.yaw, color: h.era === 'past' ? 0x4da8ff : 0xff6bb0, faint: i > run.passed + 1 || h.era !== run.era }));
    });
    if (o.type === 'race' && ghost?.line.length) list.push(at('ghost', 'ghost', traceAt(ghost.line, run.time)));
    if (o.type === 'echo') s.past.forEach((line, i) => {
      const p = line[Math.floor((run.time - s.lapStart) * 30)];
      if (p) list.push(at(`echo-${i}`, 'ghost', p));
    });
    return list;
  }

  /* a finished race keeps its line when it beats the stored one */
  function keepGhost() {
    if (demo || mission.arcade !== 'race' || (ghost && ghost.time <= run.time)) return;
    store(ghostKey(), { time: run.time, line: run.state.line, splits: run.state.splits });
  }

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
    // race and echo light the gate of the lap you are on
    const key = o ? `${run.index}:${run.passed}:${run.taken.size}:${run.state?.carrying}` : '';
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
    else if (o?.type === 'race' || o?.type === 'echo') nextGate = o.course[run.passed % o.course.length];
    else if (o?.type === 'deliver') {
      markers = run.state.carrying ? [{ x: o.to.x, y: 0.06, z: o.to.z, r: 1.5, kind: 'floor' }] : [{ ...o.from, r: 0.9, kind: 'ring' }];
    }
    world.setMarkers(markers, nextGate);
  }

  function showResult() {
    const done = run.status === 'done';
    if (done && !settings.slow) keepGhost();
    $('results-replay').hidden = tape.length < 30;
    // slow-motion practice leaves no record
    result = done && !demo && !settings.slow ? onFinish(run) : { earned: 0, next: null, practice: Boolean(done && settings.slow) };
    const q = key => i18n.t(`quest.${key}`);
    $('results-title').textContent = demo ? q('demoOver') : done ? q('done') : q(`fail.${run.reason}`);
    $('results-stars').textContent = done && !demo ? stars(run.stars) : '';
    $('results-text').textContent = done ? `${run.time.toFixed(1)} s${result.practice ? ` · ${t('practice')}` : demo ? '' : ` · +${result.earned} FP · ${q('rank')} ${result.rank}`}` : '';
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
    if (on) { controls.read(0).yaw = 0; $('b-resume').focus({ preventScroll: true }); $('pause').scrollTop = 0; } else document.activeElement?.blur();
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
    $('r-camera').textContent = t('camera');
    $('r-close').textContent = t('closeReplay');
    $('b-phase').textContent = t('phase');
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
  for (const [id, name] of [['b-arm', 'arm'], ['b-reset', 'reset'], ['b-camera', 'camera'], ['b-pause', 'pause'], ['b-phase', 'phase']]) {
    $(id).addEventListener('click', () => { actions[name](); $(id).blur(); });
  }
  $('b-resume').addEventListener('click', () => setPaused(false));

  /* accessibility, quality and cosmetics */
  settings.palette ??= 'standard';
  settings.contrast ??= false;
  settings.calm ??= matchMedia('(prefers-reduced-motion: reduce)').matches;
  settings.slow ??= false;
  settings.tier ??= 'auto';
  settings.theme ??= 'classic';
  function dress() {
    const theme = THEMES.find(x => x.id === settings.theme) ?? THEMES[0];
    $('flight').style.setProperty('--osd', theme.color);
    $('flight').classList.toggle('contrast', settings.contrast);
    world.configure({ palette: settings.palette, reducedMotion: settings.calm, tier: settings.tier });
  }
  function options() {
    const earned = themes(load('chronodrone.progress.v1', emptySave()));
    if (!earned.some(x => x.id === settings.theme)) settings.theme = 'classic';
    $('s-theme').replaceChildren(...earned.map(x => new Option(t(`themes.${x.id}`), x.id)));
    $('s-palette').replaceChildren(...['standard', 'safe'].map(id => new Option(t(`palettes.${id}`), id)));
    $('s-tier').replaceChildren(...['auto', 'low', 'medium', 'high'].map(id => new Option(t(`tiers.${id}`), id)));
    for (const name of ['theme', 'palette', 'tier']) $(`s-${name}`).value = settings[name];
  }
  for (const name of ['theme', 'palette', 'tier']) {
    $(`s-${name}`).addEventListener('change', e => { settings[name] = e.target.value; save(); dress(); mark(); });
  }
  for (const name of ['contrast', 'calm', 'slow']) {
    $(`s-${name}`).checked = settings[name];
    $(`s-${name}`).addEventListener('change', e => { settings[name] = e.target.checked; save(); dress(); });
  }

  /* the radio wizard: one button, one stick at a time */
  let wizard = null;
  const pad = () => [...(navigator.getGamepads?.() ?? [])].find(Boolean);
  const radioSay = key => { $('radio-msg').textContent = key ? t(`radio.${key}`) : ''; };
  function radioLabels() {
    $('b-radio').textContent = t(wizard ? 'radio.next' : 'radio.start');
    $('b-radio-reset').hidden = !validMap(settings.radio);
    $('b-radio-reset').textContent = t('radio.reset');
  }
  $('b-radio').addEventListener('click', () => {
    const device = pad();
    if (!device) { wizard = null; radioSay('none'); radioLabels(); return; }
    if (!wizard) {
      wizard = createCalibration();
      radioSay(wizard.step);
    } else if (!wizard.take(device.axes)) radioSay(`${wizard.step}`);
    else if (wizard.step) radioSay(wizard.step);
    else {
      settings.radio = wizard.result();
      wizard = null;
      save();
      radioSay('done');
    }
    radioLabels();
  });
  $('b-radio-reset').addEventListener('click', () => { delete settings.radio; wizard = null; save(); radioSay(''); radioLabels(); });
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
  $('results-replay').addEventListener('click', startReplay);
  $('r-camera').addEventListener('click', () => { replay.view = (replay.view + 1) % REPLAY_VIEWS.length; });
  $('r-clip').addEventListener('click', clip);
  $('r-close').addEventListener('click', () => { endReplay(); $('results').hidden = false; $('results-retry').focus(); });

  let home = 'hangar';
  function start(chosen = null, watch = false, where = 'hangar') {
    mission = chosen;
    home = mission?.world ?? where;
    level = levelFor(mission, home);
    colliders = buildColliders(level);
    world.setLevel(home);
    world.setCourse(mission?.gates ?? null);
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
    wizard = null;
    radioSay('');
    radioLabels();
    options();
    dress();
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
    world.setExtras([]);
    world.setEra(null);
    endReplay();
    world.setCourse(null);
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
    // arcade extras on the goal line: gap to the ghost, framing quality, combo
    let note = '';
    if (run?.state && run.status === 'running') {
      const s = run.state;
      if (goal?.type === 'race' && ghost && run.passed && ghost.splits[run.passed - 1] !== undefined) {
        const gap = s.splits[run.passed - 1] - ghost.splits[run.passed - 1];
        note = ` · ${gap > 0 ? '+' : ''}${gap.toFixed(2)}`;
      }
      if (goal?.type === 'frame') note = ` · ${'▮'.repeat(Math.round(s.quality * 5))}${'▯'.repeat(5 - Math.round(s.quality * 5))}`;
      if (goal?.type === 'score' && s.combo > 1) note = ` · ×${s.combo}`;
      if (goal?.type === 'paradox') note = ` · ${i18n.t(`quest.era.${run.era}`)}`;
    }
    put('osd-goal', goal ? `${i18n.t(`quest.goal.${goal.type}`)}${goal.of ? ` ${goal.now}/${goal.of}` : ''} · ${Math.max(0, Math.ceil(mission.timeLimit - run.time))} s${note}` : '');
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
    if (replay) { playReplay(seconds, dt); return; }
    let input = controls.read(dt);
    const waiting = portrait();
    $('rotate').hidden = !waiting;
    if (!paused && !waiting) {
      accumulator += settings.slow ? dt / 2 : dt;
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
        if (quad.armed) { flown += STEP; record(); }
        if (run && !result) {
          if (run.status === 'running') {
            tick(run, quad, hit, STEP);
            mark();
          } else if ((endIn += STEP) > 0.9) showResult();
        }
        accumulator -= STEP;
      }
    }
    world.setExtras(extras());
    world.flight(seconds, quad, accumulator / STEP, { view: settings.view, uptilt: mission?.arcade === 'cinema' ? 0 : settings.tilt, fov: settings.fov, lens: settings.lens, time: run ? run.time : flown });
    osd(dt, input);
  }

  return { start, stop, frame, get active() { return active; } };
}
