/* Rally Beans: M1 + M2 (tracking, calibration, swing events) + M3 (court, ball physics, Wall Marathon).
   Camera or swipe -> body space -> swing events -> the rally controller (marathon.js) -> the 3D court (world.js). */
import { startCamera, stopCamera, BrightnessMeter } from './camera.js';
import { PoseTracker } from './tracker.js';
import { Session } from './session.js';
import { bindPointer } from './fallback-input.js';
import { drawBackdrop, drawSkeleton, drawRacket, drawFraming, drawTrail, makeMapper } from './overlay.js';
import { S, setLang, getLang, applyDom, say, oppName, oppBlurb } from './strings.js';
import { MarathonGame } from './marathon.js';
import { MatchGame } from './match.js';
import { OPPONENT_ORDER } from './ai.js';
import { courtEnv } from './court-meta.js';
import { createProgress } from './progress.js';
import { FIXTURES, isUnlocked, nextFixture, openedOpponents, openedCourts, tourStars } from './tour.js';
import { dailyChallenge, ruleFor } from './daily.js';
import { TargetRally, ServeLab } from './training.js';
import { createSound } from './sound.js';
import { wideFor } from './difficulty.js';
import { createTutorial, gameFor } from './tutorial.js';
import { MODES } from './party.js';
import { SKINS, HATS, RACKETS, ACHIEVEMENTS, owns, setLook, lookOf, itemKey } from './wardrobe.js';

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
const cfg = { opp: 'wall', len: 3, court: 'hard', versus: false, party: 'off' };
let session2 = null, unbind2 = null;
const OPP_COLORS = { wall: 0x6bd0ff, tito: 0xff5b7a, nonna: 0xb48cff, spin: 0xffd23f, mirror: 0xe8e8e8, boss: 0xff7a1a };
const prog = createProgress();
const sound = createSound({ on: prog.state.sound.on, judge: prog.state.sound.judge });
let tut = null, tutTimer = 0;
const PREVIEW = { win: { perfect: 60, good: 120, ok: 200 }, view: { phase: 'idle', ball: null, ring: null, shots: 0, best: 0, tempo: 1 } };
let toastTimer = 0;
const devTune = { lat: 70, wide: 1, ai: 1 };
let run = { game: 'match', mode: 'quick' }, hubDirty = true, tab = 'tour', rally = 0, frames = [], lastRally = null, replay = null;
const CAMERA_LATENCY_MS = 70;   // pose inference + camera pipeline: the swing is seen this much later than it happened

const paintStatic = () => { applyDom(); $('privacy').textContent = S.privacy; hubDirty = true; };
$('btn-lang').addEventListener('click', () => { setLang(getLang() === 'it' ? 'en' : 'it'); paintStatic(); });
paintStatic();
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
  if (game && world && !replay) { world.swing(ev); tutorialFeed({ type: 'swing' }); const r = game.swing(ev, performance.now()); if (r && r.type === 'hit') rally++; onGameResult(r, ev); }
}

/* ---------- the match (Wall Marathon) ---------- */
const judge = (text, cls) => { const j = $('judge'); j.textContent = text; j.className = cls || ''; void j.offsetWidth; j.classList.add('pop'); };
function updateScore() { $('score-n').textContent = game.score !== undefined ? game.score : game.shots; $('score-best').textContent = `${S.best} ${game.best} · ${S.tempo} ×${game.tempo.toFixed(2)}`; }
function onGameResult(r, ev) {
  if (!r) return;
  if (r.type === 'hit') {
    sound.hit(ev, r.grade); tutorialFeed({ type: 'hit', spin: ev.spin });
    judge(`${S.grades[r.grade]}${r.grade === 'perfect' || r.serve ? ` · ${r.kmh} km/h` : ''}`, r.grade === 'perfect' ? 'perfect' : '');
    world.burst(ev.spin === 'slice' ? 0x9bd4ff : 0xffd27a, ev.powerShot || ev.kind === 'smash');
  } else if (r.type === 'early') judge(S.grades.early, 'bad');
  else if (r.type === 'late') { judge(S.grades.late, 'bad'); tutorialFeed({ type: 'late' }); }
}
function updateBoard(b) {
  const rows = $('board').children;
  for (let i = 0; i < 2; i++) {
    rows[i].children[0].classList.toggle('on', b.server === i);
    rows[i].children[1].textContent = run.versus ? b.names[i] : i === 0 ? S.you : oppName(game.ai.id) || b.names[i];
    rows[i].children[2].textContent = b.games[i];
    rows[i].children[3].textContent = b.pts[i];
  }
}
function showOver(text) {
  $('over-text').textContent = text; $('over').classList.remove('hidden');
  $('btn-play').textContent = S.playAgain; $('btn-play').classList.remove('hidden');
  $('btn-menu').textContent = S.menu; $('btn-menu').classList.remove('hidden');
  $('btn-replay').classList.toggle('hidden', !(kind === 'match' && lastRally && lastRally.length > 20));
}
function matchSummary(e) {
  const g = e.board.games, won = e.winner === 0;
  if (run.versus) return S.vsWin(e.winner + 1, g[e.winner], g[1 - e.winner]);
  const res = prog.recordMatch({ mode: run.mode, diff: prog.state.difficulty, fixture: run.fixture, opp: run.opp, won, gamesLost: g[1], perfects: (e.stats && e.stats.perfects) || 0, aces: (e.stats && e.stats.aces) || 0 });
  let t = won ? S.youWin(g[0], g[1]) : S.youLose(g[0], g[1]);
  if (res.stars) t += `\n${'★'.repeat(res.stars)}${res.newStars ? '  +' + res.newStars : ''}`;
  if (res.elo) t += `\n${res.elo.text}`;
  if (res.unlocked.some((u) => u.startsWith('opp:'))) t += '\n' + S.msg.newBean;
  if (res.dailyDone) t += '\n' + S.msg.dailyDone;
  return t;
}
function soundFor(e) {
  switch (e.type) {
    case 'bounce': sound.bounce(game.surface, game.env && game.env.gravity); break;
    case 'wall': sound.wall(); break;
    case 'miss': if (kind === 'marathon') sound.ooh(); break;
    case 'announce': sound.call(say(e.text), getLang()); break;
    case 'swing': if (e.who === 'o') sound.hit({ spin: 'topspin' }, 'good'); break;
    case 'point': if (e.reason === 'net') sound.net(); sound.point(e.winner === 0); if (rally >= 4) sound.crowd(rally); break;
    case 'match': sound.match(e.winner === 0); break;
    default: break;
  }
}
function onGameEvents(evs) {
  for (const e of evs) {
    soundFor(e);
    if (run.game === 'serve') {
      if (e.type === 'announce') judge(say(e.text), e.kind === 'good' ? 'perfect' : e.kind === 'bad' ? 'bad' : '');
      if (e.type === 'point') { updateLab(); if (e.winner === 0) tutorialFeed({ type: 'serveIn' }); }
      if (e.type === 'match') {
        updateLab(); const L = e.lab; prog.recordTraining('serveKmh', L.best); prog.recordTraining('serveIn', L.inCount);
        showOver(`${S.msg.serveIn(L.inCount, L.serves)}\n${S.best} ${L.best} km/h · ${S.msg.serveAvg(L.avg)}`);
      }
      continue;
    }
    if (kind === 'marathon') {
      if (e.type === 'wall') { updateScore(); if (e.shots % 10 === 0) { judge(S.rally(e.shots), 'perfect'); world.wave(); } }
      if (e.type === 'targetHit') { updateScore(); judge(S.msg.target, 'perfect'); world.burst(0xffd23f, true); }
      if (e.type === 'miss') {
        updateScore(); const sc = game.score !== undefined ? game.score : e.shots;
        prog.recordTraining(run.game === 'target' ? 'target' : 'marathon', sc);
        showOver(`${S.over[e.why] || ''}\n${run.game === 'target' ? S.msg.score(sc, game.hits) : S.rally(e.shots)} · ${S.best} ${run.game === 'target' ? prog.state.training.target : game.best}`);
      }
    } else {
      if (e.type === 'announce') judge(say(e.text), e.kind === 'good' ? 'perfect' : e.kind === 'bad' ? 'bad' : '');
      if (e.type === 'toss') { frames = []; rally = 0; }
      if (e.type === 'swing') { world.oppSwing(e); rally++; }
      if (e.type === 'point') { updateBoard(e.board); lastRally = frames.length > 20 ? frames : lastRally; frames = []; if (rally >= 9) world.wave(); rally = 0; }
      if (e.type === 'match') { updateBoard(e.board); showOver(matchSummary(e)); }
    }
  }
}
async function ensureWorld() {
  if (world) return world;
  worldLoading = worldLoading || import('./world.js').then((m) => m.createWorld($('court')));
  world = await worldLoading; return world;
}
const lookForWorld = () => { const l = lookOf(prog.state); return { skin: SKINS[l.skin], hat: l.hat, racket: l.racket }; };
async function enterWardrobe() {
  try { await ensureWorld(); await Promise.all([world.useCourt('hard'), world.upgradeBeans()]); world.setMode('match'); world.setLook(lookForWorld()); world.setPreview(true); world.resize(); } catch (e) { console.warn('wardrobe preview unavailable:', e && e.message); }
}
function toast(list) {
  const ids = list.map((a) => `${S.toast(S.ach[a.id][0])}${a.reward ? ' · ' + S.gear.items[a.reward] : ''}`);
  const el = $('toast'); el.textContent = ids.join('  |  '); el.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 4200);
}
function renderWardrobe() {
  const st = prog.state, look = lookOf(st), box = $('wardrobe'), rows = [];
  const row = (slot, ids) => {
    const r = document.createElement('div'); r.className = 'row';
    const label = document.createElement('p'); label.className = 'lbl'; label.textContent = S.gear[slot]; box.append(label);
    for (const id of ids) {
      const b = document.createElement('button'), own = owns(st, slot, id), key = itemKey(slot, id);
      b.className = 'chip' + (look[slot] === id ? ' sel' : ''); b.dataset.slot = slot; b.dataset.id = id === null ? '' : id; b.disabled = !own;
      b.textContent = (own ? '' : '🔒 ') + (id === null ? S.gear.none : S.gear.items[key]);
      if (!own) { const a = ACHIEVEMENTS.find((x) => x.reward === key); b.title = a ? `${S.gear.unlockedBy}: ${S.ach[a.id][0]}` : S.gear.locked; }
      r.append(b);
    }
    box.append(r);
  };
  box.replaceChildren(); row('skin', Object.keys(SKINS)); row('hat', [null, ...HATS]); row('racket', RACKETS);
  $('ach-list').replaceChildren(...ACHIEVEMENTS.map((a) => { const li = document.createElement('li'), done = (st.achieved || []).includes(a.id); li.className = done ? 'done' : ''; li.textContent = `${done ? '✔' : '·'} ${S.ach[a.id][0]} — ${S.ach[a.id][1]}`; return li; }));
}
$('wardrobe').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b || b.disabled) return;
  if (setLook(prog.state, b.dataset.slot, b.dataset.id === '' ? null : b.dataset.id)) { prog.save(); renderWardrobe(); if (world) world.setLook(lookForWorld()); }
});
function startPlayer2() {
  stopPlayer2(); session2 = new Session({ mode: 'pointer' });
  $('zone2').classList.remove('hidden');
  const z = $('zone2'), same = { addEventListener: (...a) => z.addEventListener(...a), removeEventListener: (...a) => z.removeEventListener(...a), getBoundingClientRect: () => canvas.getBoundingClientRect() };   // events from the zone, scaled like the whole stage
  unbind2 = bindPointer(same, (smp) => {
    const res = session2.pushPointer(smp);
    if (res.event && game && world && !replay) { const ev = res.event; world.oppSwing(ev); const r = game.swing(ev, performance.now(), 'o'); if (r && r.type === 'hit') { rally++; sound.hit(ev, r.grade); judge(`P2 · ${S.grades[r.grade]}`, r.grade === 'perfect' ? 'perfect' : ''); } else if (r && (r.type === 'early' || r.type === 'late')) judge(`P2 · ${S.grades[r.type]}`, 'bad'); }
  });
}
function stopPlayer2() { if (unbind2) { unbind2(); unbind2 = null; } session2 = null; $('zone2').classList.add('hidden'); }
async function startMatch(spec) {
  if (!session || !session.ready) return;
  if (spec) run = spec;
  kind = run.game === 'match' || run.game === 'serve' ? 'match' : 'marathon'; rally = 0; frames = []; lastRally = null; replay = null; $('btn-replay').classList.add('hidden');
  for (const id of ['btn-play', 'btn-menu', 'over', 'menu']) $(id).classList.add('hidden');
  if (!world) {
    $('hint').textContent = S.loadingCourt; loadingWorld = true;
    try { await ensureWorld(); }
    catch (e) { worldLoading = null; console.error(e); return; }
    finally { loadingWorld = false; }
  }
  const best = game && game.best && kind === 'marathon' ? game.best : 0;
  const diff = run.mode === 'tutorial' ? 'easy' : prog.state.difficulty || 'normal';
  const common = { hand: session.hand, wide: wideFor(diff, seated, devTune.wide), latency: mode === 'camera' ? devTune.lat : 0 };
  const surfaceFor = () => courtEnv(world.courtMeta);
  await Promise.all([world.useCourt(run.court || cfg.court), world.upgradeBeans()]);          // the Blender models; falls back to the procedural ones
  world.setMode(kind); world.setLook(lookForWorld()); world.setHand(session.hand); world.resize();
  document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  document.body.classList.add('playing', mode === 'camera' ? 'cam' : 'ptr');
  if (run.game === 'serve') {
    game = new ServeLab({ ...common, surface: surfaceFor(), total: 10 });
    document.body.classList.add('match'); $('board').classList.add('hidden'); $('score').classList.remove('hidden'); updateLab();
    onGameEvents(game.start(performance.now() + 400));
  } else if (kind === 'match') {
    game = new MatchGame({ ...common, surface: surfaceFor(), opp: run.opp, games: run.len, diff, aiTweak: devTune.ai, rule: run.rule ? ruleFor(run.rule) : null, versus: !!run.versus, party: run.party && run.party !== 'off' ? MODES[run.party] : null });
    world.setOppColor(run.versus ? 0xff5b7a : OPP_COLORS[run.opp]); if (run.versus) startPlayer2(); document.body.classList.add('match');
    $('score').classList.add('hidden'); $('board').classList.remove('hidden'); updateBoard(game.board());
    onGameEvents(game.start(performance.now() + 400));
  } else {
    game = run.game === 'target' ? new TargetRally({ ...common, surface: surfaceFor() }) : new MarathonGame({ ...common, surface: surfaceFor() }); game.best = best;
    $('board').classList.add('hidden'); $('score').classList.remove('hidden'); updateScore();
    game.start(performance.now() + 600);
  }
}
function stopMatch() {
  stopPlayer2();
  tut = null; clearTimeout(tutTimer); $('coach').classList.add('hidden');
  hubDirty = true; replay = null; $('btn-replay').classList.add('hidden'); game = null; kind = null; document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  for (const id of ['score', 'board', 'over', 'btn-play', 'btn-menu']) $(id).classList.add('hidden');
}
function backToMenu() {
  stopPlayer2();
  tut = null; clearTimeout(tutTimer); $('coach').classList.add('hidden');
  hubDirty = true; replay = null; $('btn-replay').classList.add('hidden'); game = null; document.body.classList.remove('playing', 'cam', 'ptr', 'match');
  for (const id of ['score', 'board', 'over', 'btn-play', 'btn-menu']) $(id).classList.add('hidden');
  kind = null;
}
$('btn-play').addEventListener('click', () => startMatch(run));
$('btn-menu').addEventListener('click', backToMenu);
$('btn-quick').addEventListener('click', () => startMatch({ game: 'match', mode: cfg.versus ? 'versus' : 'quick', opp: cfg.opp, court: cfg.court, len: cfg.len, versus: cfg.versus, party: cfg.party }));
$('btn-marathon').addEventListener('click', () => startMatch({ game: 'marathon', mode: 'training', court: cfg.court }));
$('btn-target').addEventListener('click', () => startMatch({ game: 'target', mode: 'training', court: cfg.court }));
$('btn-serve').addEventListener('click', () => startMatch({ game: 'serve', mode: 'training', court: cfg.court }));
$('btn-daily').addEventListener('click', () => { const c = dailyChallenge(new Date()); prog.touchDaily(new Date()); startMatch({ game: 'match', mode: 'daily', opp: c.opp, court: c.court, len: c.len, rule: c.rule }); });
$('fx-list').addEventListener('click', (e) => { const b = e.target.closest('.fx'); if (!b || b.disabled) return; const f = FIXTURES.find((x) => x.id === b.dataset.fx); startMatch({ game: 'match', mode: 'tour', fixture: f.id, opp: f.opp, court: f.court, len: f.len }); });
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; hubDirty = true; if (tab === 'bean') enterWardrobe(); else if (world) world.setPreview(false); });
$('diff-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (!b) return; prog.state.difficulty = b.dataset.diff; prog.save(); hubDirty = true; });
const pick = (sel, attr, set) => $(sel).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b || b.disabled) return; set(b.dataset[attr]); for (const o of $(sel).children) o.classList.toggle('sel', o === b); });
pick('vs-chips', 'vs', (v) => { cfg.versus = v === '1'; }); pick('party-chips', 'party', (v) => { cfg.party = v; });
pick('opp-chips', 'opp', (v) => { cfg.opp = v; }); pick('court-chips', 'court', (v) => { cfg.court = v; }); pick('len-chips', 'len', (v) => { cfg.len = +v; });
$('btn-replay').addEventListener('click', () => { if (lastRally && lastRally.length > 20) { replay = { i: 0, frames: lastRally }; for (const id of ['over', 'btn-play', 'btn-menu', 'btn-replay']) $(id).classList.add('hidden'); } });

/* ---------- the hub (tour map, quick match, training, daily) ---------- */
function renderHub() {
  const open = openedOpponents(prog.state), courts = openedCourts(prog.state);
  if (!open.includes(cfg.opp)) cfg.opp = 'wall'; if (!courts.includes(cfg.court)) cfg.court = 'hard';
  $('stat').textContent = S.hub.stat(prog.tier.name, prog.rating, prog.state.level || 1, tourStars(prog.state), FIXTURES.length * 3);
  for (const b of $('diff-chips').children) b.classList.toggle('sel', b.dataset.diff === (prog.state.difficulty || 'normal'));
  $('tut-banner').classList.toggle('hidden', prog.state.tutorial !== 'new');
  for (const b of document.querySelectorAll('#tabs [data-tab]')) b.classList.toggle('sel', b.dataset.tab === tab);
  if (tab === 'bean') renderWardrobe();
  for (const k of ['tour', 'quick', 'train', 'daily', 'bean']) $('p-' + k).classList.toggle('hidden', k !== tab);
  const nx = nextFixture(prog.state);
  $('fx-list').replaceChildren(...FIXTURES.map((f, i) => {
    const b = document.createElement('button'); b.className = 'fx' + (i === nx ? ' next' : ''); b.dataset.fx = f.id; b.disabled = !isUnlocked(prog.state, i);
    const st = prog.state.cleared[f.id] || 0;
    const l = document.createElement('span'); l.textContent = `${b.disabled ? '🔒 ' : ''}${f.boss ? S.hub.final : S.stage[f.id.replace(/-\d$/, '')]} · ${oppName(f.opp)}`;
    const r = document.createElement('span'); r.className = 'st'; r.textContent = st ? '★'.repeat(st) : f.boss ? '👑' : '';
    b.append(l, r); return b;
  }));
  $('opp-chips').replaceChildren(...OPPONENT_ORDER.map((id) => { const b = document.createElement('button'); b.className = 'chip' + (id === cfg.opp ? ' sel' : ''); b.dataset.opp = id; b.textContent = (open.includes(id) ? '' : '🔒 ') + oppName(id); b.disabled = !open.includes(id); b.title = oppBlurb(id); return b; }));
  for (const b of $('court-chips').children) { b.disabled = !courts.includes(b.dataset.court); b.classList.toggle('sel', b.dataset.court === cfg.court); }
  const t = prog.state.training;
  $('t-marathon').textContent = S.hub.bestRally(t.marathon); $('t-target').textContent = S.hub.bestTarget(t.target); $('t-serve').textContent = S.hub.bestServe(t.serveKmh, t.serveIn);
  const c = dailyChallenge(new Date());
  const rl = S.rules[c.rule]; $('d-title').textContent = `${oppName(c.opp)} · ${S.courts[c.court]} · ${rl[0]}${prog.dailyDone() ? ' ✔' : ''}`;
  $('d-hint').textContent = `${rl[1]} ${S.hub.streak((prog.state.streak && prog.state.streak.count) || 0)}`;
}
function updateLab() { const r = game.result(); $('score-n').textContent = `${r.inCount}/${r.serves}`; $('score-best').textContent = `${S.best} ${r.best} km/h · ${S.msg.left(game.total - r.serves)}`; }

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

/* ---------- tutorial ---------- */
function paintCoach() {
  if (!tut) { $('coach').classList.add('hidden'); return; }
  const id = tut.id, pr = tut.progress(), T = S.tutorial;
  $('coach-text').textContent = tut.done ? T.done : id === 'rally' ? T.rally(pr.n) : id === 'spin' ? T.spin(pr.n) : T[id];
  $('coach-ok').classList.toggle('hidden', id !== 'welcome' || tut.done); $('coach').classList.remove('hidden');
}
function tutorialStart() {
  tut = createTutorial(); paintCoach(); $('menu').classList.add('hidden');
}
function tutorialFinish(skipped) {
  prog.state.tutorial = 'done'; prog.check();
  clearTimeout(tutTimer);
  if (skipped) { tut = null; paintCoach(); backToMenu(); return; }
  paintCoach(); tutTimer = setTimeout(() => { tut = null; paintCoach(); backToMenu(); }, 3500);
}
function tutorialFeed(ev) {
  if (!tut || tut.done) return;
  const before = tut.id, r = tut.feed(ev);
  paintCoach();
  if (r.done) return tutorialFinish(false);
  if (r.advanced && gameFor(tut.id) !== gameFor(before)) startMatch({ game: gameFor(tut.id), mode: 'tutorial', court: 'hard' });
}
$('btn-tutorial').addEventListener('click', () => { if (session && session.ready) tutorialStart(); });
$('btn-tut-start').addEventListener('click', () => { if (session && session.ready) tutorialStart(); });
$('btn-tut-skip').addEventListener('click', () => { prog.state.tutorial = 'skipped'; prog.save(); hubDirty = true; });
$('coach-ok').addEventListener('click', () => { tutorialFeed({ type: 'start' }); if (tut && !tut.done) startMatch({ game: 'marathon', mode: 'tutorial', court: 'hard' }); });
$('coach-skip').addEventListener('click', () => tutorialFinish(true));

/* ---------- sound ---------- */
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => sound.unlock(), { capture: true, passive: true });
const paintSound = () => { $('btn-sound').textContent = sound.st.on ? '🔊' : '🔇'; $('btn-sound').setAttribute('aria-pressed', String(sound.st.on)); $('btn-judge').classList.toggle('off', !sound.st.judge); $('btn-judge').setAttribute('aria-pressed', String(sound.st.judge)); };
$('btn-sound').addEventListener('click', () => { sound.setOn(!sound.st.on); prog.state.sound.on = sound.st.on; prog.save(); paintSound(); });
$('btn-judge').addEventListener('click', () => { sound.setJudge(!sound.st.judge); prog.state.sound.judge = sound.st.judge; prog.save(); paintSound(); });
paintSound();

/* ---------- keyboard / switch access: Space or Enter swings (timing is the skill), in either input mode ---------- */
addEventListener('keydown', (e) => {
  if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || !game || !world || e.target.closest('button,select,a,input')) return;
  e.preventDefault();
  onSwing({ side: 'forehand', spin: 'topspin', kind: 'drive', ratio: 1, power: 1, powerShot: false, tPeak: performance.now(), dir: { x: 0, y: 0 }, peakSpeed: 0 });
});

for (const [id, key, f, fmt] of [['dev-lat', 'lat', 1, (v) => v], ['dev-wide', 'wide', 0.01, (v) => v.toFixed(2)], ['dev-ai', 'ai', 0.01, (v) => v.toFixed(2)]]) $(id).addEventListener('input', (e) => { devTune[key] = +e.target.value * f; $(id + '-v').textContent = fmt(devTune[key]); });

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
  const wardrobe = !game && !tut && !loadingWorld && !!world && state.phase === 'ready' && tab === 'bean';
  document.body.classList.toggle('wardrobe', wardrobe);
  if (wardrobe) world.render(PREVIEW, performance.now());
  { const a = prog.takeAchievements(); if (a.length) { toast(a); hubDirty = true; } }
  if (game && world) {
    const t = performance.now();
    if (replay) {
      const f = replay.frames[Math.floor(replay.i)]; replay.i += 0.5;
      if (!f) { replay = null; $('over').classList.remove('hidden'); for (const id of ['btn-play', 'btn-menu', 'btn-replay']) $(id).classList.remove('hidden'); }
      else world.render({ win: game.win, view: { phase: 'flight', ball: f.b, pTarget: f.p, oTarget: f.o, ring: null, shots: 0, best: 0, tempo: 1 } }, t);
    } else {
      onGameEvents(game.update(t)); world.render(game, t);
      if (kind === 'match' && (game.phase === 'flight' || game.phase === 'toss') && game.ball && frames.length < 1400) { const b = game.ball, v = game.view; frames.push({ b: { x: b.x, y: b.y, z: b.z, wx: b.wx, vz: b.vz }, p: v.pTarget, o: v.oTarget }); }
    }
  }
  if (mode) {
    if (mode === 'camera') {
      const m = wardrobe ? (ctx.clearRect(0, 0, W, H), null) : drawBackdrop(ctx, W, H, video);
      if (m && latest.img) { drawSkeleton(ctx, m, latest.img, state.hand); drawRacket(ctx, m, latest.img, state.hand, Math.min(1, speed / 10)); }
      if (state.phase === 'frame') drawFraming(ctx, W, H, state.progress, state.hint);
      if (now - lastBright > 1000 && bright) { lastBright = now; dark = bright.sample() < 45; }
    } else {
      if (game || wardrobe) ctx.clearRect(0, 0, W, H);          // swipes are drawn over the 3D court
      else {
        ctx.fillStyle = '#0f3a20'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 8; i += 2) ctx.fillRect(0, (H / 8) * i, W, H / 8);
      }
      drawTrail(ctx, trail, now);
    }
    // the menu appears as soon as the player is calibrated, and when a match was left
    const showMenu = !game && !loadingWorld && !tut && state.phase === 'ready';
    if (showMenu && hubDirty) { hubDirty = false; renderHub(); }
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
    $('btn-swap').textContent = `⇄ ${state.hand === 'left' ? S.ui.left : S.ui.right}${getLang() === 'it' ? '' : ' hand'}`; $('btn-swap').setAttribute('aria-label', S.ui.swap);
    if (DEV && latest.fps) $('dev-out').dataset.fps = `${latest.fps.toFixed(0)} fps · ${latest.infer.toFixed(0)} ms · ${tracker ? tracker.delegate : ''}`;
  } else {
    ctx.fillStyle = '#07140d'; ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- debug hooks (used by the e2e tests, harmless in production) ---------- */
window.__dbg = {
  get session2() { return session2; },
  get prog() { return prog; },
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
