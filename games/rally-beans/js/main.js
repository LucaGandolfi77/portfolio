/* Rally Beans: M1 + M2 (tracking, calibration, swing events) + M3 (court, ball physics, Wall Marathon).
   Camera or swipe -> body space -> swing events -> the rally controller (marathon.js) -> the 3D court (world.js). */
import { startCamera, stopCamera, BrightnessMeter } from './camera.js';
import { PoseTracker } from './tracker.js';
import { Session } from './session.js';
import { bindPointer } from './fallback-input.js';
import { drawBackdrop, drawSkeleton, drawRacket, drawFraming, drawTrail, makeMapper } from './overlay.js';
import { S } from './strings.js';
import { MarathonGame } from './marathon.js';
import { MatchGame } from './match.js';
import { PERSONALITIES } from './ai.js';

const $ = (id) => document.getElementById(id);
const video = $('cam'), canvas = $('stage'), ctx = canvas.getContext('2d');
const DEV = new URLSearchParams(location.search).has('dev');

let mode = null;                  // 'camera' | 'pointer'
let session = null, tracker = null, unbind = null, bright = null, wake = null;
let latest = { img: null, frame: null, infer: 0, fps: 0 };
let state = { phase: 'frame', hint: 'step_in', progress: 0, hand: null, sRef: null };
let seated = false, speed = 0, flashAt = 0, trail = [], dark = false, lastRaiseT = 0;
let rec = null;
let game = null, world = null, worldLoading = null, loadingWorld = false, kind = null;      // kind: 'marathon' | 'match'
const cfg = { opp: 'wall', len: 3, court: 'hard' };
const OPP_COLORS = { wall: 0x6bd0ff, tito: 0xff5b7a };
const CAMERA_LATENCY_MS = 70;   // pose inference + camera pipeline: the swing is seen this much later than it happened

$('privacy').textContent = S.privacy;
if (DEV) $('dev').classList.remove('hidden');

/* ---------- screens ---------- */
const show = (id) => { for (const s of ['title', 'loading', 'error']) $(s).classList.toggle('hidden', s !== id); };
function enterStage() {
  show(null);
  $('hud').classList.remove('hidden');
  $('btn-seated').classList.toggle('hidden', mode !== 'camera');
  $('btn-recal').classList.toggle('hidden', mode !== 'camera');
  try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { wake = w; }).catch(() => {}); } catch (e) { /* optional */ }
}
function leave() {
  stopMatch();
  if (tracker) { tracker.close(); tracker = null; }
  if (unbind) { unbind(); unbind = null; }
  stopCamera(video);
  try { wake && wake.release(); } catch (e) { /* ignore */ }
  $('hud').classList.add('hidden'); show('title'); mode = null; session = null;
}
function fail(code) { $('error-text').textContent = S.errors[code] || S.errors.generic; show('error'); }

/* ---------- input sources ---------- */
function handle(res) {
  state = res.state; speed = res.speed;
  if (res.event) onSwing(res.event);
}
function onSwing(ev) {
  const parts = [S.shot[ev.side], S.shot[ev.spin], S.shot[ev.kind]].filter(Boolean);
  const el = $('last');
  el.textContent = `${parts.join(' · ')} · ${Math.round(ev.ratio * 100)}%${ev.powerShot ? ' 💥' : ''}`;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  flashAt = performance.now();
  if (DEV) $('dev-out').textContent = JSON.stringify({ ...ev, dir: { x: +ev.dir.x.toFixed(2), y: +ev.dir.y.toFixed(2) }, power: +ev.power.toFixed(2), ratio: +ev.ratio.toFixed(2), peakSpeed: +ev.peakSpeed.toFixed(1) }, null, 1);
  try { navigator.vibrate && navigator.vibrate(ev.powerShot ? [30, 30, 60] : 25); } catch (e) { /* optional */ }
  if (game && world) { world.swing(ev); onGameResult(game.swing(ev, performance.now()), ev); }
}

/* ---------- the match (Wall Marathon) ---------- */
const judge = (text, cls) => { const j = $('judge'); j.textContent = text; j.className = cls || ''; void j.offsetWidth; j.classList.add('pop'); };
function updateScore() { $('score-n').textContent = game.shots; $('score-best').textContent = `${S.best} ${game.best} · ${S.tempo} ×${game.tempo.toFixed(2)}`; }
function onGameResult(r, ev) {
  if (!r) return;
  if (r.type === 'hit') {
    judge(`${S.grades[r.grade]}${r.grade === 'perfect' || r.serve ? ` · ${r.kmh} km/h` : ''}`, r.grade === 'perfect' ? 'perfect' : '');
    world.burst(ev.spin === 'slice' ? 0x9bd4ff : 0xffd27a, ev.powerShot || ev.kind === 'smash');
  } else if (r.type === 'early') judge(S.grades.early, 'bad');
  else if (r.type === 'late') judge(S.grades.late, 'bad');
}
function updateBoard(b) {
  const rows = $('board').children;
  for (let i = 0; i < 2; i++) {
    rows[i].children[0].classList.toggle('on', b.server === i);
    rows[i].children[1].textContent = b.names[i];
    rows[i].children[2].textContent = b.games[i];
    rows[i].children[3].textContent = b.pts[i];
  }
}
function showOver(text) {
  $('over-text').textContent = text; $('over').classList.remove('hidden');
  $('btn-play').textContent = S.playAgain; $('btn-play').classList.remove('hidden');
  $('btn-menu').textContent = S.menu; $('btn-menu').classList.remove('hidden');
}
function onGameEvents(evs) {
  for (const e of evs) {
    if (kind === 'marathon') {
      if (e.type === 'wall') { updateScore(); if (e.shots % 10 === 0) judge(S.rally(e.shots), 'perfect'); }
      if (e.type === 'miss') { updateScore(); showOver(`${S.over[e.why] || ''}\n${S.rally(e.shots)} · ${S.best} ${game.best}`); }
    } else {
      if (e.type === 'announce') judge(e.text, e.kind === 'good' ? 'perfect' : e.kind === 'bad' ? 'bad' : '');
      if (e.type === 'point') updateBoard(e.board);
      if (e.type === 'swing') world.oppSwing(e);
      if (e.type === 'match') {
        updateBoard(e.board); const g = e.board.games;
        showOver(e.winner === 0 ? S.youWin(g[0], g[1]) : S.youLose(g[0], g[1]));
      }
    }
  }
}
async function startMatch(k) {
  if (!session || !session.ready) return;
  kind = k || kind || 'marathon';
  for (const id of ['btn-play', 'btn-menu', 'over', 'menu']) $(id).classList.add('hidden');
  if (!world) {
    $('hint').textContent = S.loadingCourt; loadingWorld = true;
    try { worldLoading = worldLoading || import('./world.js').then((m) => m.createWorld($('court'))); world = await worldLoading; }
    catch (e) { worldLoading = null; console.error(e); return; }
    finally { loadingWorld = false; }
  }
  const best = game && kind === 'marathon' ? game.best : 0;
  const common = { hand: session.hand, wide: seated ? 1.5 : 1, latency: mode === 'camera' ? CAMERA_LATENCY_MS : 0 };
  const surfaceFor = () => (world.courtMeta && world.courtMeta.surface) || 'hard';
  await Promise.all([world.useCourt(cfg.court), world.upgradeBeans()]);          // the Blender models; falls back to the procedural ones
  world.setMode(kind); world.setHand(session.hand); world.resize();
  document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  document.body.classList.add('playing', mode === 'camera' ? 'cam' : 'ptr');
  if (kind === 'match') {
    game = new MatchGame({ ...common, surface: surfaceFor(), opp: cfg.opp, games: cfg.len });
    world.setOppColor(OPP_COLORS[cfg.opp]); document.body.classList.add('match');
    $('score').classList.add('hidden'); $('board').classList.remove('hidden'); updateBoard(game.board());
    onGameEvents(game.start(performance.now() + 400));
  } else {
    game = new MarathonGame({ ...common, surface: surfaceFor() }); game.best = best;
    $('board').classList.add('hidden'); $('score').classList.remove('hidden'); updateScore();
    game.start(performance.now() + 600);
  }
}
function stopMatch() {
  game = null; kind = null; document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  for (const id of ['score', 'board', 'over', 'btn-play', 'btn-menu']) $(id).classList.add('hidden');
}
function backToMenu() {
  game = null; document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  for (const id of ['score', 'board', 'over', 'btn-play', 'btn-menu']) $(id).classList.add('hidden');
  kind = null;
}
$('btn-play').addEventListener('click', () => startMatch(kind));
$('btn-menu').addEventListener('click', backToMenu);
$('btn-quick').addEventListener('click', () => startMatch('match'));
$('btn-marathon').addEventListener('click', () => startMatch('marathon'));
for (const b of document.querySelectorAll('#opp-chips .chip')) b.addEventListener('click', () => { cfg.opp = b.dataset.opp; for (const o of document.querySelectorAll('#opp-chips .chip')) o.classList.toggle('sel', o === b); });
for (const b of document.querySelectorAll('#court-chips .chip')) b.addEventListener('click', () => { cfg.court = b.dataset.court; for (const o of document.querySelectorAll('#court-chips .chip')) o.classList.toggle('sel', o === b); });
for (const b of document.querySelectorAll('#len-chips .chip')) b.addEventListener('click', () => { cfg.len = +b.dataset.len; for (const o of document.querySelectorAll('#len-chips .chip')) o.classList.toggle('sel', o === b); });

async function startWithCamera() {
  mode = 'camera'; show('loading');
  try {
    $('loading-text').textContent = S.loadingCamera;
    await startCamera(video);
    $('loading-text').textContent = S.loadingModel;
    tracker = new PoseTracker({ video, onFrame: (r) => {
      latest = r;
      const res = session.pushFrame(r.frame);
      handle(res);
      if (rec && session.lastSample) rec.samples.push({ ...session.lastSample });
    } });
    await tracker.load();
  } catch (e) {
    stopCamera(video); if (tracker) { tracker.close(); tracker = null; }
    return fail(typeof e === 'string' ? e : 'model');
  }
  session = new Session({ mode: 'camera', seated });
  bright = new BrightnessMeter(video);
  tracker.start(); enterStage();
}
function startWithPointer() {
  mode = 'pointer'; session = new Session({ mode: 'pointer' }); state = session.cal.state();
  trail = [];
  unbind = bindPointer(canvas, (s) => {
    if (!s.flush) { const r = canvas.getBoundingClientRect(); trail.push({ t: performance.now(), x: ((s.x * 0.7 * Math.min(r.width, r.height)) + r.width / 2), y: (0.65 * r.height - s.y * 0.7 * Math.min(r.width, r.height)) }); if (trail.length > 40) trail.shift(); }
    handle(session.pushPointer(s));
    if (rec && session.lastSample) rec.samples.push({ ...session.lastSample });
  });
  enterStage();
}

/* ---------- UI events ---------- */
$('btn-camera').addEventListener('click', startWithCamera);
$('btn-pointer').addEventListener('click', startWithPointer);
$('btn-retry').addEventListener('click', startWithCamera);
$('btn-error-pointer').addEventListener('click', startWithPointer);
$('btn-back').addEventListener('click', leave);
$('btn-swap').addEventListener('click', () => { if (!session) return; session.swapHand(); if (game && world) { game.hand = session.hand; world.setHand(session.hand); } });
$('btn-recal').addEventListener('click', () => session && session.restart());
$('btn-seated').addEventListener('click', (e) => {
  seated = !seated; e.currentTarget.setAttribute('aria-pressed', String(seated));
  if (session) { session.setSeated(seated); session.restart(); }
});
document.addEventListener('visibilitychange', () => { if (!tracker) return; if (document.hidden) tracker.stop(); else tracker.start(); });

/* ---------- dev recorder: records the racket-hand samples as a fixture ---------- */
if (DEV) $('dev-rec').addEventListener('click', () => {
  if (rec || !session) return;
  const label = $('dev-label').value;
  rec = { samples: [], label }; $('dev-rec').textContent = '● recording…';
  setTimeout(() => {
    const data = { name: label, note: 'recorded on device', handedness: session.hand, expect: { events: [] }, samples: rec.samples };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `${label}-${Date.now()}.json`; a.click();
    rec = null; $('dev-rec').textContent = '● Rec 3 s';
  }, 3000);
});

/* ---------- drawing ---------- */
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

let lastBright = 0;
function frame(now) {
  const W = innerWidth, H = innerHeight;
  if (game && world) {
    const t = performance.now();
    onGameEvents(game.update(t)); world.render(game, t);
  }
  if (mode) {
    if (mode === 'camera') {
      const m = drawBackdrop(ctx, W, H, video);
      if (m && latest.img) { drawSkeleton(ctx, m, latest.img, state.hand); drawRacket(ctx, m, latest.img, state.hand, Math.min(1, speed / 10)); }
      if (state.phase === 'frame') drawFraming(ctx, W, H, state.progress, state.hint);
      if (now - lastBright > 1000 && bright) { lastBright = now; dark = bright.sample() < 45; }
    } else {
      if (game) ctx.clearRect(0, 0, W, H);          // swipes are drawn over the 3D court
      else {
        ctx.fillStyle = '#0f3a20'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 8; i += 2) ctx.fillRect(0, (H / 8) * i, W, H / 8);
      }
      drawTrail(ctx, trail, now);
    }
    // the menu appears as soon as the player is calibrated, and when a match was left
    const showMenu = !game && !loadingWorld && state.phase === 'ready';
    $('menu').classList.toggle('hidden', !showMenu);
    $('btn-quick').textContent = S.quick; $('btn-marathon').textContent = S.play;
    // hud
    let hint = S.hints[state.hint] || '';
    if (mode === 'pointer') hint = S.hints.pointer;
    else if (dark && state.phase === 'frame') hint = S.hints.too_dark;
    if ($('hint').textContent !== hint) $('hint').textContent = hint;
    $('prog').classList.toggle('hidden', mode === 'pointer' || state.phase === 'ready' || state.phase === 'practice');
    $('prog').firstElementChild.style.width = `${Math.round(state.progress * 100)}%`;
    const ref = (session && session.detector.o.sRef) || 7;
    $('meter').firstElementChild.style.width = `${Math.min(100, (speed / (ref * 1.4)) * 100)}%`;
    $('btn-swap').textContent = `⇄ ${state.hand === 'left' ? 'Left' : 'Right'} hand`;
    if (DEV && latest.fps) $('dev-out').dataset.fps = `${latest.fps.toFixed(0)} fps · ${latest.infer.toFixed(0)} ms · ${tracker ? tracker.delegate : ''}`;
  } else {
    ctx.fillStyle = '#07140d'; ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- debug hooks (used by the e2e tests, harmless in production) ---------- */
window.__dbg = {
  get mode() { return mode; },
  get session() { return session; },
  get game() { return game; },
  get world() { return world; },
  startMatch, get kind() { return kind; }, cfg,
  get state() { return state; },
  feedPose(frames) { for (const f of frames) handle(session.pushFrame(f)); return state; },
  feedPointer(samples) { for (const s of samples) handle(session.pushPointer(s)); return state; },
  makeMapper
};
