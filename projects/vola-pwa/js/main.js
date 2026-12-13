/* ============================================================
 *  VOLA! 3D — orchestrator. Game rules live in js/core/ (pure, tested in Node);
 *  this file wires input, the 3D world, sound, UI and the saves together.
 *
 *  States: menu -> count (3-2-1) -> play <-> pause -> over -> (count | menu)
 *  Sources of control: finger drag, keyboard, arms (MediaPipe, only on request).
 * ============================================================ */
import { createUI } from './ui.js';
import { loadModels } from './models.js';
import { World } from './world.js';
import { Particles } from './fx.js';
import { Sfx } from './audio.js';
import { Pose } from './pose.js';
import { bindInput } from './input.js';
import { Controller, poseToTargets, LS, RS, LE, RE, LW, RW } from './core/control.js';
import { createBird, resetBird, stepBird, addStamina, difficulty, levelFor, TUNING } from './core/flight.js';
import { createCourse, resetCourse, updateCourse, targetRing } from './core/course.js';
import { createThermals, thermalAt, THERMAL_R } from './core/thermals.js';
import { createRun, collectRing, missRing, tickRun, medalFor, RING_STAMINA } from './core/score.js';
import { foldRun, newTrophies, TROPHIES } from './core/trophies.js';
import { loadSave, writeSave } from './core/save.js';
import { groundY } from './core/terrain.js';
import { clamp } from './core/util.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = matchMedia('(pointer: coarse)').matches;

let storage = null;
try { storage = window.localStorage; storage.getItem('x'); } catch (e) { storage = null; }
const save = loadSave(storage);
const unlocked = new Set(save.trophies);
const persist = () => { save.trophies = [...unlocked]; writeSave(storage, save); };

const ui = createUI();
const el = ui.el;
const sfx = new Sfx(); sfx.enabled = save.opts.sound;
const pose = new Pose(el.cam);
const ctrl = new Controller();
const bird = createBird();
const demo = createBird();
const course = createCourse(1);
const thermals = createThermals(77);
const th = { lift: 0, regen: 0, id: -1 };
const tmpTargets = { climb: 0, yaw: 0, roll: 0, dive: false };
const markerOut = { x: 0, y: 0, behind: false };
let run = createRun();
let folded = { time: 0, rings: 0, dives: 0, dist: 0, thermalT: 0, skims: 0 };
let world = null, fx = null;
let state = 'boot', mode = 'touch', countT = 0, lastCount = -1, graceT = 0, crashT = 0, overShown = false, crashCause = '';
let lastLm = null, prevDive = false, lastFlapSin = 0, trailT = 0, warnT = 0, trophyT = 0, noArmsT = 0, wake = null, shake = 0, thermalWas = -1, levelHint = 0;

/* ---------- small helpers ---------- */
const vibrate = (ms) => { if (save.opts.haptics && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } };
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) { wake = null; }
}
const status = (m) => { el.status.textContent = m || ''; };
const menuInfo = () => {
  const m = medalFor(save.bestRings);
  el.recordLine.textContent = save.best ? `Record: ${save.best} P · ${save.bestRings} anelli${m ? ' · 🏅 ' + m.name : ''}` : 'Ancora nessun volo: il cielo è tutto tuo.';
};

/* ---------- progress ---------- */
function foldProgress() {
  const d = { time: run.time - folded.time, rings: run.rings - folded.rings, dives: run.dives - folded.dives, dist: run.dist - folded.dist, thermalT: run.thermalT - folded.thermalT, skims: run.skims - folded.skims };
  foldRun(save.totals, d, run);
  folded = { time: run.time, rings: run.rings, dives: run.dives, dist: run.dist, thermalT: run.thermalT, skims: run.skims };
  const got = newTrophies(save.totals, unlocked);
  for (const t of got) { ui.toast(t.icon + ' TROFEO: ' + t.name + '!', 3000); sfx.trophy(); }
  if (got.length) ui.buildTrophies(unlocked);
  persist();
}

/* ---------- run lifecycle ---------- */
function newRun() {
  resetBird(bird); ctrl.reset(); resetCourse(course, params.has('seed') ? +params.get('seed') : (Math.random() * 2147483647) | 0, bird.x, bird.y, bird.z, 0);
  run = createRun(); folded = { time: 0, rings: 0, dives: 0, dist: 0, thermalT: 0, skims: 0 };
  save.totals.runs++; prevDive = false; trailT = 0; warnT = 0; crashT = 0; overShown = false; crashCause = ''; shake = 0; noArmsT = 0; thermalWas = -1;
  world.setSky(Math.max(0, save.totals.runs - 1)); world.snapCamera(bird);
  for (const p of ui.overlays) ui.close(p);
  el.hud.hidden = false; ui.hint(null); ui.toast('Pronti…', 900);
  state = 'count'; countT = 0; lastCount = -1; graceT = TUNING.grace;
  keepAwake(true); persist();
}

function endRun(cause) {
  state = 'over'; crashT = 0; overShown = false; crashCause = cause;
  fx.crash(bird.x, bird.y, bird.z); sfx.crash(); vibrate(80); shake = reduceMotion ? 0 : 1.1;
  keepAwake(false);
}

function showGameOver() {
  overShown = true;
  const record = run.score > save.best;
  if (record) { save.best = run.score; }
  if (run.rings > save.bestRings) save.bestRings = run.rings;
  foldProgress();
  const exhausted = crashCause === 'exhausted';
  ui.showOver({
    title: exhausted ? '😮‍💨 SENZA FIATO!' : '💥 SCHIANTO!',
    sub: exhausted ? 'Senza fiato si plana verso il suolo: cerca una termica o un anello.' : 'Il suolo era più vicino del previsto.',
    run, medal: medalFor(run.rings), record,
  });
  menuInfo(); persist();
}

function pause() {
  if (state !== 'play' && state !== 'count') return;
  state = 'pause'; ctrl.reset(); input.clear(); sfx.update(0, false, false, false); keepAwake(false);
  foldProgress(); ui.open(el.pauseOverlay);
}
function resume() {
  if (state !== 'pause') return;
  ui.close(el.pauseOverlay); state = 'play'; graceT = Math.max(graceT, 1.2); ctrl.reset(); sfx.unlock(); keepAwake(true);
}
function toMenu() {
  state = 'menu'; ctrl.reset(); input.clear(); el.hud.hidden = true; ui.countdown(null); ui.hint(null);
  for (const p of ui.overlays) ui.close(p);
  pose.stop(); ui.setCamera(false); keepAwake(false); sfx.update(0, false, false, false);
  menuInfo(); ui.open(el.startOverlay);
}

async function begin(wantCamera) {
  sfx.unlock(); sfx.click();
  if (!world) return;
  let cam = false;
  if (wantCamera) {
    el.camBtn.disabled = el.startBtn.disabled = true;
    try {
      await pose.loadModel(status); status('Avvio la videocamera…'); await pose.startCamera(); cam = true; status('');
    } catch (e) {
      status(e && e.name === 'NotAllowedError' ? 'Videocamera non consentita: gioco con dito e tastiera.' : 'Braccia non disponibili ora (serve la rete la prima volta): gioco con dito e tastiera.');
    }
    el.camBtn.disabled = el.startBtn.disabled = false;
  }
  mode = cam ? 'camera' : 'touch'; save.opts.mode = mode; persist();
  ui.setCamera(cam); resizeAll();
  newRun();
  ui.hint(cam ? 'Braccia su/giù: quota · di lato: gira · una su e una giù: virata · vicine: picchiata' : (lowPower ? 'Trascina il dito: su/giù = quota, di lato = gira · tieni PICCHIATA per scendere' : 'Frecce o WASD per volare · Spazio = picchiata · P = pausa'), 10000);
}

/* ---------- per-frame game step ---------- */
function stepPlay(dt) {
  const d = difficulty(run.rings);
  thermalAt(thermals, bird.x, bird.y, bird.z, th);
  if (graceT > 0) graceT -= dt;
  const was = bird.exhausted;
  const ev = stepBird(bird, ctrl, dt, { d, grace: graceT, lift: th.lift, regen: th.regen });
  tickRun(run, dt); run.dist += bird.speed * dt; if (bird.y > run.maxAlt) run.maxAlt = bird.y;
  if (ctrl.dive && !prevDive && !bird.exhausted) { run.dives++; sfx.dive(); }
  prevDive = ctrl.dive;
  if (th.id >= 0) { run.thermalT += dt; if (thermalWas < 0) { sfx.thermal(); ui.toast('🌀 Termica! Sali e riprendi fiato', 1500); } }
  thermalWas = th.id;
  if (bird.exhausted && !was) { ui.toast('Senza fiato! Cerca una termica o un anello', 2400); sfx.warn(true); }

  const evs = updateCourse(course, bird.x, bird.y, bird.z, bird.yaw);
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.type === 'got') {
      const r = collectRing(run, bird.ground);
      addStamina(bird, RING_STAMINA); sfx.ring(r.combo); vibrate(15); ui.flashScore();
      fx.ring(e.ring.x, e.ring.y, e.ring.z, 1 + Math.min(r.combo, 6) * 0.1);
      if (r.skim) ui.toast('🌾 RADENTE! +50', 1400);
      if (r.levelUp) { ui.toast('⭐ LIVELLO ' + run.level + '!', 2000); sfx.levelUp(); }
    } else if (e.type === 'miss') { missRing(run); sfx.miss(); ui.toast('Anello mancato — vai al prossimo', 1300); }
  }

  const s = Math.sin(bird.flap);
  if (lastFlapSin > 0 && s <= 0 && !ctrl.dive && !bird.exhausted) sfx.flap();
  lastFlapSin = s;

  // gentle warnings: ground, edge, no breath
  const descending = bird.vy < -1 || bird.pitch < -0.25;
  const warn = descending && graceT <= 0 ? clamp(1 - (bird.ground - 4) / 22, 0, 1) : 0;
  if (warn > 0.15 && (warnT -= dt) <= 0) { sfx.warn(warn > 0.6); warnT = 0.55 - warn * 0.35; }
  bird.warn = warn;

  if (ev === 'crash') { endRun(bird.exhausted ? 'exhausted' : 'ground'); return; }

  trailT += dt;
  if (trailT > 0.07) { trailT = 0; fx.trail(bird.x - Math.sin(bird.yaw) * 1.5, bird.y, bird.z - Math.cos(bird.yaw) * 1.5, ctrl.dive); }
  if (mode === 'camera' && ctrl.arms === 0) { noArmsT += dt; if (noArmsT > 2) { ui.hint('Mostra le braccia alla videocamera', 1500); noArmsT = 0; } } else noArmsT = 0;
  trophyT += dt; if (trophyT > 1) { trophyT = 0; foldProgress(); }
}

function stepOver(dt) {
  crashT += dt;
  bird.roll += 7 * dt; bird.pitch += 2.2 * dt; bird.yaw += 3 * dt;
  bird.y = Math.max(bird.y - 24 * dt, groundY(bird.x, bird.z) + 0.7);
  if (!overShown && crashT > 1.2) showGameOver();
}

/* ---------- HUD + overlays ---------- */
function updateHud() {
  const target = state === 'play' || state === 'count' ? targetRing(course) : null;
  let badge = '', good = false;
  if (state === 'play') {
    if (bird.warn > 0.5) badge = '⚠ TERRENO!';
    else if (bird.exhausted) badge = '😮‍💨 SENZA FIATO';
    else if (bird.edge > 0.35) badge = '↩ TORNA INDIETRO';
    else if (th.id >= 0) { badge = '🌀 TERMICA ↑'; good = true; }
    else if (ctrl.dive) badge = '⬇ PICCHIATA!';
  }
  ui.hud({
    score: run.score, rings: run.rings, level: run.level, time: run.time, stamina: bird.stamina, alt: bird.y, combo: run.combo, badge, badgeGood: good,
    warn: state === 'play' ? +(bird.warn || 0).toFixed(2) : 0, lines: !reduceMotion && state === 'play' && ctrl.dive ? 0.55 : 0,
  });
  if (target && (state === 'play' || state === 'count')) {
    world.project(target.x, target.y, target.z, markerOut);
    const w = el.gameWrap.clientWidth, h = el.gameWrap.clientHeight;
    let nx = markerOut.x, ny = markerOut.y, edge = markerOut.behind;
    if (Math.abs(nx) > 0.9 || Math.abs(ny) > 0.86) edge = true;
    if (edge) { const k = Math.max(Math.abs(nx) / 0.86, Math.abs(ny) / 0.8, 1e-3); nx /= k; ny /= k; if (markerOut.behind && Math.abs(nx) < 0.05 && Math.abs(ny) < 0.05) ny = -0.8; }
    const px = (nx + 1) / 2 * w, py = (1 - ny) / 2 * h, dx = target.x - bird.x, dy = target.y - bird.y, dz = target.z - bird.z;
    ui.marker(true, px, py, edge, Math.atan2(-ny, nx) * 180 / Math.PI + 135, Math.hypot(dx, dy, dz));
  } else ui.marker(false);
}

/* ---------- camera strip ---------- */
const POSE_CONN = [[LS, LE], [LE, LW], [RS, RE], [RE, RW], [LS, RS]];
function drawCam() {
  const c = el.camCanvas, ctx = c.getContext('2d'), cw = c.width, ch = c.height, v = el.cam;
  ctx.clearRect(0, 0, cw, ch);
  if (!v.videoWidth) return;
  const sc = Math.max(cw / v.videoWidth, ch / v.videoHeight), sw = cw / sc, sh = ch / sc;
  ctx.save(); ctx.translate(cw, 0); ctx.scale(-1, 1); ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, cw, ch); ctx.restore();
  if (!lastLm || ctrl.arms === 0) return;
  ctx.lineWidth = Math.max(2, cw / 300); ctx.strokeStyle = 'rgba(255,217,122,0.9)'; ctx.fillStyle = '#ffd97a';
  for (const [a, b] of POSE_CONN) { ctx.beginPath(); ctx.moveTo((1 - lastLm[a].x) * cw, lastLm[a].y * ch); ctx.lineTo((1 - lastLm[b].x) * cw, lastLm[b].y * ch); ctx.stroke(); }
  for (const i of [LS, RS, LE, RE, LW, RW]) { ctx.beginPath(); ctx.arc((1 - lastLm[i].x) * cw, lastLm[i].y * ch, Math.max(3, cw / 200), 0, Math.PI * 2); ctx.fill(); }
}

/* ---------- main loop ---------- */
let last = performance.now(), simT = 0, emaDt = 1 / 60, perfT = 0, slowFor = 0;
function frame(now) {
  requestAnimationFrame(frame);
  tick(now, Math.min(1 / 30, Math.max(0.0001, (now - last) / 1000)), true);
  last = now;
}
function tick(now, dt, draw) {
  simT += dt;

  if (pose.active) {
    const lm = pose.detect(now);
    if (lm !== undefined) {
      lastLm = lm;
      const n = lm ? poseToTargets(lm, save.opts, tmpTargets) : 0;
      ctrl.setPose(tmpTargets, n); el.handsLabel.textContent = 'braccia: ' + n; el.handsDot.classList.toggle('on', n > 0);
    }
    drawCam();
  }
  ctrl.update(dt);

  if (state === 'menu' || state === 'boot') {
    demo.stamina = 100; demo.y += (Math.max(120, groundY(demo.x, demo.z) + 45) - demo.y) * Math.min(1, dt * 0.6);
    stepBird(demo, { climb: 0, yaw: 0.28, roll: 0.3, dive: false }, dt, { d: 0, grace: 999 });
    world.placeBird(demo, ctrl, false); world.updateCamera(demo, ctrl, dt);
  } else {
    if (state === 'count') {
      countT += dt; bird.flap += dt * 10; bird.y += Math.sin(simT * 3) * 0.02;
      const n = 3 - Math.floor(countT / 0.7);
      if (n !== lastCount) { lastCount = n; if (n > 0) { ui.countdown(String(n)); sfx.tick(1); } else { ui.countdown('VOLA!'); sfx.tick(0); } }
      if (countT >= 3 * 0.7 + 0.55) { ui.countdown(null); state = 'play'; ctrl.reset(); }
    } else if (state === 'play') stepPlay(dt);
    else if (state === 'over') stepOver(dt);
    if (state !== 'pause') {
      shake = Math.max(0, shake - dt * 2.2);
      world.placeBird(bird, ctrl, bird.exhausted); world.updateCamera(bird, ctrl, dt, shake);
      world.syncRings(course, simT);
    }
    updateHud();
  }
  if (state !== 'pause') {
    fx.update(dt); world.updateAmbient(dt, simT, (state === 'menu' ? demo.y : bird.y) < 120);
    if (state === 'play' || state === 'count') {
      // sparkles in the nearest thermal column
      for (let i = 0; i < thermals.length; i++) {
        const t = thermals[i], d = Math.hypot(t.x - bird.x, t.z - bird.z);
        if (d < 320 && Math.random() < 0.9) fx.thermal(t.x, clamp(bird.y + (Math.random() - 0.5) * 80, t.base + 2, t.top), t.z, THERMAL_R * 0.85);
      }
    }
  }
  sfx.update(state === 'menu' ? 14 : bird.speed, ctrl.dive, bird.exhausted, state === 'play');
  if (draw) world.render();

  // keep the frame rate honest on slow phones: drop the pixel ratio a step when we stay under ~40 fps
  emaDt += (dt - emaDt) * 0.05; perfT += dt;
  if (perfT > 2) {
    perfT = 0; slowFor = emaDt > 0.025 && state !== 'pause' ? slowFor + 1 : 0;
    if (slowFor >= 2 && world.dpr > 1) { world.setPixelRatio(Math.max(1, world.dpr - 0.25)); resizeAll(); slowFor = 0; }
  }
}

/* ---------- sizing ---------- */
function resizeAll() {
  if (!world) return;
  const w = el.gameWrap.clientWidth, h = el.gameWrap.clientHeight;
  if (w && h) world.setSize(w, h);
  const cw = el.camWrap, dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.camCanvas.width = Math.round(cw.clientWidth * dpr) || 1; el.camCanvas.height = Math.round(cw.clientHeight * dpr) || 1;
}

/* ---------- wiring ---------- */
const input = bindInput({
  area: el.gameWrap, diveBtn: el.diveBtn, stickEl: el.stick, controller: ctrl, getOpts: () => save.opts,
  onPause: () => { if (state === 'play' || state === 'count') pause(); else if (state === 'pause') resume(); },
  isPlaying: () => state === 'play' || state === 'count',
});

const unlockAudio = () => sfx.unlock();
addEventListener('pointerdown', unlockAudio, { passive: true }); addEventListener('keydown', unlockAudio);

el.startBtn.addEventListener('click', () => begin(false));
el.camBtn.addEventListener('click', () => begin(true));
el.pauseBtn.addEventListener('click', pause);
el.resumeBtn.addEventListener('click', resume);
el.againBtn.addEventListener('click', () => { ui.close(el.pauseOverlay); newRun(); });
el.menuBtn.addEventListener('click', toMenu);
el.restartBtn.addEventListener('click', () => { ui.close(el.gameOverOverlay); newRun(); });
el.overMenuBtn.addEventListener('click', toMenu);
el.soundBtn.addEventListener('click', () => setOpt('sound', !save.opts.sound));
el.trophyBtn.addEventListener('click', () => { ui.buildTrophies(unlocked); ui.open(el.trophyPanel, el.trophyBtn); sfx.unlock(); sfx.click(); });
el.trophyClose.addEventListener('click', () => ui.close(el.trophyPanel));
el.optsBtn.addEventListener('click', () => { ui.syncOptions(save.opts); ui.open(el.optsPanel, el.optsBtn); sfx.unlock(); sfx.click(); });
el.optsClose.addEventListener('click', () => ui.close(el.optsPanel));
for (const p of [el.trophyPanel, el.optsPanel]) p.addEventListener('click', (e) => { if (e.target === p) ui.close(p); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const p of [el.trophyPanel, el.optsPanel]) if (!p.classList.contains('hidden')) ui.close(p); });

function setOpt(k, v) {
  save.opts[k] = v; persist(); ui.syncOptions(save.opts);
  if (k === 'sound') { sfx.setEnabled(v); sfx.unlock(); if (v) sfx.click(); }
}
for (const [id, k] of [['optSound', 'sound'], ['optHaptics', 'haptics'], ['optYaw', 'invYaw'], ['optClimb', 'invClimb'], ['optRoll', 'invRoll']]) el[id].addEventListener('change', () => setOpt(k, el[id].checked));
el.optSens.addEventListener('input', () => { save.opts.sensitivity = +el.optSens.value / 100; el.sensVal.textContent = el.optSens.value + '%'; });
el.optSens.addEventListener('change', persist);

document.addEventListener('visibilitychange', () => {
  if (params.has('nohide')) return;      // test hook: a hidden preview pane must not pause the game
  if (document.hidden) { if (state === 'play' || state === 'count') pause(); else foldProgress(); sfx.sleep(); }
  else sfx.wake();
});
addEventListener('pagehide', () => { if (state === 'play') foldProgress(); });
addEventListener('pageshow', () => sfx.wake());
addEventListener('resize', resizeAll);
if ('ResizeObserver' in window) new ResizeObserver(resizeAll).observe(el.gameWrap);

/* ---------- boot ---------- */
async function boot() {
  ui.syncOptions(save.opts); ui.buildTrophies(unlocked); menuInfo();
  el.startBtn.textContent = 'Preparo il cielo…';
  try {
    const models = await loadModels('./models/', { forceFallback: params.get('glb') === '0' });
    world = new World(el.gameCanvas, models, { reduceMotion, lowPower });
    world.setThermals(thermals);
    fx = new Particles(world.scene); if (reduceMotion) fx.scale = 0.4;
    world.camera.position.set(0, 120, -20);
    demo.x = 0; demo.z = 0; demo.y = 120; resizeAll();
    state = 'menu';
    el.startBtn.disabled = false; el.camBtn.disabled = false; el.startBtn.textContent = '▶ Vola';
    status(models.source === 'procedural' ? 'Modelli 3D non trovati: uso le forme di riserva.' : '');
    requestAnimationFrame(frame);
    ui.open(el.startOverlay);
  } catch (e) {
    console.error(e);
    el.startBtn.textContent = 'Non posso partire'; status('WebGL non disponibile su questo dispositivo.');
  }
}

if (DEBUG) window.__vola = { advance(sec, draw = true) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) tick(performance.now(), 1 / 60, draw && i === n - 1); }, get state() { return state; }, bird, get run() { return run; }, ctrl, course, save, get world() { return world; }, begin, pause, resume, toMenu, newRun, th, thermals, unlocked, get mode() { return mode; } };
boot();
