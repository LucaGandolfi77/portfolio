/* Spike Sands — M1: menus, settings, athlete choice and the dig drill (a coach sends ten balls, the player times the dig,
   the partner sets it). Gameplay maths lives in the pure modules; this file wires them to Three (world.js) and the DOM. */
import { createWorld, createAthlete, loadContacts, QUALITY } from './world.js';
import { createInput } from './input.js';
import { createBall, stepBall, predict, aim, R } from './ball.js';
import { judge, ring, LATE, touchScale } from './timing.js';
import { chooseDig, moveToward, speedOf, spotFor } from './positioning.js';
import { createDrill, nextToss, record, finished, stars, digTarget } from './drill.js';
import { ATHLETES, byId, KITS } from './roster.js';
import { createGame } from './match.js';
import { sanitize, rebind, label, ACTIONS } from './keymap.js';
import { LEVEL_IDS } from './ai.js';
import { STOPS, STOP_RULES, KIT_OPTIONS, emptyTour, playable, win as tourWin, cleared as tourCleared, openAthletes, openKits, foesFor } from './tour.js';
import { emptyStats, addMatch, earned, progress, DEFS } from './achievements.js';
import { createTutorial, feed as tutFeed, promptOf, STEPS } from './tutorial.js';
import { t, setLang, getLang, detectLang } from './strings.js';
import { createGovernor, defaultReduce } from './perf.js';
import * as sound from './sound.js';
import { load, store } from '../../_kit/storage.js';
import { registerSW } from '../../_kit/pwa.js';

const $ = (id) => document.getElementById(id);
const KEY = 'spike-sands:v1';
const DEFAULTS = { lang: null, quality: 'auto', volume: 0.8, reduce: defaultReduce(), athlete: 'kai', mate: null, best: 0, beach: 'day', len: '21', level: 'pro', tutorialDone: false, played: 0, won: 0, kit: 'coral', keys: null, contrast: defaultContrast(), easy: false, captions: false, lefty: false, tour: emptyTour(), stats: emptyStats(), ach: [] };
function defaultContrast() { try { return !!matchMedia('(prefers-contrast: more)').matches; } catch { return false; } }
const settings = load(KEY, DEFAULTS);
let keymap = sanitize(settings.keys);
if (!Array.isArray(settings.tour) || settings.tour.length !== STOPS.length) settings.tour = emptyTour();
if (!Array.isArray(settings.ach)) settings.ach = [];
settings.stats = { ...emptyStats(), ...(settings.stats || {}) };
const openIds = () => openAthletes(settings.tour), kitColor = () => (KIT_OPTIONS.find((k) => k.id === settings.kit && openKits(settings.tour).includes(k.id)) || KIT_OPTIONS[0]).color;
if (!openIds().includes(settings.athlete)) settings.athlete = 'kai';
/** The partner: the one the player picked if it is unlocked and is not the player; else the first other unlocked athlete. */
const partnerFor = (me = settings.athlete) => { const ok = openIds().filter((i) => i !== me); return ok.includes(settings.mate) ? settings.mate : (ok[0] || 'noa'); };
const params = new URLSearchParams(location.search), dev = params.has('dev');
setLang(settings.lang || detectLang());
document.body.classList.toggle('reduce', !!settings.reduce); document.body.classList.toggle('hc', !!settings.contrast); document.body.classList.toggle('lefty', !!settings.lefty);
const saveSettings = () => store(KEY, settings);

const HOME = [0, 5.4], MATE = [1.4, 2.2], COACH = [0, -3.2], SET_TO = [-1.6, 2.6, 1.0];
const NET_FACE = [0, -1];
let world = null, contacts = null, input = null, me = null, mate = null, coach = null, gov = createGovernor(), curQ = 'medium';
let running = false, paused = true, last = 0, clock = 0, prevClock = 0, prevWall = 0, fpsAcc = 0, fpsN = 0;
let mode = 'match', M = null, drill = null, ball = null, R1 = null, stats = byId(settings.athlete), lastDig = null;
const bot = { band: params.get('bot') || null };

/* ------------------------------------------------------------------ screens and text */
const BEACHES = ['day', 'sunset', 'night'], LENS = ['11', '21', '3'];
let ts = 1, slowUntil = 0;      // time scale of the game clock (a short slow-down on a perfect spike or a stuff block)
const SCREENS = ['title', 'who', 'settings', 'pause', 'result', 'loading', 'tour', 'trophies', 'credits', 'keys'];
const fxOn = () => !settings.reduce && curQ !== 'low';      // camera punch, zoom and slow-motion
function show(id) {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  $('hud').classList.toggle('hidden', !!id && id !== 'pause' && id !== 'result' ? true : !running);
  if (id === 'title') { $('btn-tut').textContent = t('tutorial') + (settings.tutorialDone ? ' ✓' : ''); $('btn-tut').classList.toggle('pulse', !settings.tutorialDone); }
  if (id) $(id).querySelector('button')?.focus({ preventScroll: true });
}
function applyText() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $('btn-lang').setAttribute('lang', getLang() === 'en' ? 'it' : 'en');
  paintSettings(); paintRoster(); paintOpts(); if (typeof paintBinds === 'function') paintBinds();
}
const TOGGLES = [['set-reduce', 'reduce'], ['set-contrast', 'contrast'], ['set-easy', 'easy'], ['set-captions', 'captions'], ['set-lefty', 'lefty']];
const keyHint = () => t('keys.hint', { tap: label(keymap.tap[0]), l: label(keymap.left[0]), u: label(keymap.up[0]), r: label(keymap.right[0]) });
function paintSettings() {
  for (const [id, key] of TOGGLES) { const b = $(id); b.setAttribute('aria-pressed', String(!!settings[key])); b.querySelector('b').textContent = t(settings[key] ? 'set.on' : 'set.off'); }
  $('qual').textContent = t('set.' + settings.quality); $('set-volume').value = settings.volume;
  const b = $('set-reduce'); b.setAttribute('aria-pressed', String(!!settings.reduce)); b.querySelector('b').textContent = t(settings.reduce ? 'set.on' : 'set.off');
}
function paintRoster() {
  const box = $('roster'); box.textContent = '';
  for (const a of ATHLETES) {
    const b = document.createElement('button'); b.className = 'who'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(a.id === settings.athlete)); b.disabled = !openIds().includes(a.id);
    const n = document.createElement('b'); n.textContent = (openIds().includes(a.id) ? '' : '🔒 ') + a.name; b.append(n);
    const st = document.createElement('span'); st.className = 'st';
    for (const k of ['power', 'touch', 'jump', 'speed']) { const l = document.createElement('span'); l.textContent = t('stat.' + k); const bar = document.createElement('i'); bar.style.setProperty('--v', a[k]); bar.setAttribute('aria-label', `${t('stat.' + k)} ${a[k]}/5`); st.append(l, bar); }
    b.append(st); b.addEventListener('click', () => { settings.athlete = a.id; saveSettings(); paintRoster(); paintOpts(); box.querySelector('[aria-checked="true"]')?.focus(); });
    box.append(b);
  }
}

function paintOpts() {
  const fill = (id, list, key, label) => {
    const box = $(id); box.textContent = '';
    for (const v of list) { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(settings[key] === v)); b.textContent = t(label + v); b.addEventListener('click', () => { settings[key] = v; saveSettings(); paintOpts(); }); box.append(b); }
  };
  fill('o-beach', BEACHES, 'beach', 'beach.'); fill('o-level', LEVEL_IDS, 'level', 'level.'); fill('o-len', LENS, 'len', 'len.');
  $('btn-go').classList.toggle('hidden', mode === 'pick');
  $('opts-match').classList.toggle('hidden', mode !== 'match'); $('opts').classList.toggle('hidden', mode === 'drill');
  const mb = $('o-mate'); mb.textContent = '';
  for (const id of openIds()) {
    if (id === settings.athlete) continue;
    const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(partnerFor() === id)); b.textContent = byId(id).name;
    b.addEventListener('click', () => { settings.mate = id; saveSettings(); paintOpts(); }); mb.append(b);
  }
  const kb = $('o-kit'); kb.textContent = '';
  for (const k of KIT_OPTIONS) { const ok = openKits(settings.tour).includes(k.id), b = document.createElement('button'); b.className = 'chip kit'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(settings.kit === k.id)); b.disabled = !ok; b.style.setProperty('--c', k.color); const i = document.createElement('i'); b.append(i, (ok ? '' : '🔒 ') + t('kit.' + k.id)); b.addEventListener('click', () => { settings.kit = k.id; saveSettings(); paintOpts(); }); kb.append(b); }
  $('btn-tut').textContent = t('tutorial') + (settings.tutorialDone ? ' ✓' : '');
}

/* ------------------------------------------------------------------ boot of the 3D scene (once) */
async function ensureWorld() {
  if (world) return;
  show('loading');
  world = createWorld($('game'), settings.quality === 'auto' ? pickQuality() : settings.quality); curQ = world.quality;
  // on iOS the size is still the old one right after a rotation: measure again on the next frame too
  const fit = () => { world.resize(innerWidth, innerHeight); requestAnimationFrame(() => world.resize(innerWidth, innerHeight)); if (running && innerWidth > innerHeight) $('rotate').classList.add('hidden'); };
  fit(); addEventListener('resize', fit); addEventListener('orientationchange', fit); window.visualViewport?.addEventListener('resize', fit);
  [contacts] = await Promise.all([loadContacts(), world.setCourt('day'), world.makeBall()]);
  input = createInput($('court-touch')); input.setMap(keymap);
}
function pickQuality() { const small = Math.min(screen.width, screen.height) < 500, cores = navigator.hardwareConcurrency || 4; return small && cores <= 4 ? 'low' : small ? 'medium' : 'high'; }

async function spawnTeam() {
  const mateId = partnerFor(stats.id);
  for (const a of [me, mate, coach]) if (a) world.actors.remove(a.actor.root);
  const mk = async (id, kit, pos, face) => { const actor = await createAthlete(id, kit); world.actors.add(actor.root); const a = { actor, pos: [...pos], busy: 0 }; place(a); actor.face(face[0], face[1]); actor.play('idle_ready'); return a; };
  [me, mate, coach] = await Promise.all([mk(stats.id, kitColor(), HOME, NET_FACE), mk(mateId, kitColor(), MATE, NET_FACE), mk('marlo', KITS.coach, COACH, [0, 1])]);
}
const place = (a) => a.actor.root.position.set(a.pos[0], 0, a.pos[1]);

/* ------------------------------------------------------------------ the drill */
async function startDrill() {
  mode = 'drill'; M = null; sound.ambience(true); $('hint').classList.remove('big'); $('score').classList.add('hidden'); $('bar').classList.remove('hidden'); $('swipe').classList.add('hidden');
  sound.unlock(); stats = byId(settings.athlete);
  await ensureWorld(); await spawnTeam();
  drill = createDrill({ seed: (Date.now() & 0xffff) || 1 }); ball = null; R1 = { stage: 'wait', next: 1.2 }; clock = 0;
  world.setBall([0, 2.6, -3], 0, false);
  $('hint').textContent = t('drill.intro') + (matchMedia('(pointer:coarse)').matches ? '' : ' ' + keyHint());
  const tall = innerHeight > innerWidth && matchMedia('(pointer:coarse)').matches; $('rotate').classList.toggle('hidden', !tall);
  if (tall) setTimeout(() => $('rotate').classList.add('hidden'), 4500);
  paintHud(); running = true; paused = false; show(null); $('hud').classList.remove('hidden'); last = performance.now(); prevWall = last; prevClock = 0;
  input.drain(); requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ the match (rules.js + rally.js through match.js) */
const OPPONENTS = ['marlo', 'teo', 'lulu', 'rina'];
const pairStats = (a) => ({ ...a });
let lastStop = null;
async function startMatch(tut = false, stopIdx = null) {
  mode = tut ? 'tutorial' : stopIdx !== null ? 'tour' : 'match'; lastStop = stopIdx; const stop = stopIdx !== null ? STOPS[stopIdx] : null;
  sound.unlock(); stats = byId(settings.athlete);
  await ensureWorld(); await world.setCourt(stop ? stop.beach : settings.beach);
  const mateId = partnerFor(stats.id), foes = stop ? foesFor(stop, [stats.id, mateId]) : OPPONENTS.filter((i) => i !== stats.id && i !== mateId).slice(0, 2);
  for (const a of [me, mate, coach]) if (a) world.actors.remove(a.actor.root);
  me = mate = coach = null; if (M) for (const a of M.actors) world.actors.remove(a.root);
  const ids = [[stats.id, mateId], foes], kits = [kitColor(), KITS.away], actors = [];
  for (let ti = 0; ti < 2; ti++) for (const id of ids[ti]) { const actor = await createAthlete(id, kits[ti]); world.actors.add(actor.root); actors.push(actor); }
  const sets = stop ? STOP_RULES.sets : !tut && settings.len === '3' ? 3 : 1, to = stop ? STOP_RULES.to : tut ? 25 : settings.len === '11' ? 11 : 21, level = stop ? stop.level : tut ? 'rookie' : settings.level, seed = (Date.now() & 0xffff) || 1;
  const game = createGame({ contacts, athletes: ids.map((l) => l.map((i) => pairStats(byId(i)))), sets, to, seed, bot: bot.band, human: [true, false], level, assist: tut ? 1.4 : settings.easy ? 1.25 : 1, first: tut ? 1 : 0 });
  M = { game, actors, level, stop: stopIdx, run: { aces: 0, stuffs: 0, perfects: 0, errors: 0 }, flip: 1, over: false, shown: [0, 0], sets, to, tut: tut ? createTutorial() : null, endAt: null, zoom: 1 };
  sound.ambience(true);
  clock = 0; prevClock = 0; running = true; paused = false;
  world.setBall([0, 2, 0], 0, false);
  const first = game.begin(true); applyServe(first); snapActors();
  paintScore();
  const coarse = matchMedia('(pointer:coarse)').matches;
  if (M.tut) tutHint(); else { $('hint').classList.remove('big'); $('hint').textContent = t('match.intro') + (coarse ? '' : ' ' + keyHint()); setTimeout(() => { if (M && !M.tut && $('hint').textContent.startsWith(t('match.intro').slice(0, 20))) $('hint').textContent = ''; }, 6000); }
  const tall = innerHeight > innerWidth && coarse; $('rotate').classList.toggle('hidden', !tall);
  if (tall) setTimeout(() => $('rotate').classList.add('hidden'), 4500);
  $('score').classList.remove('hidden'); $('bar').classList.add('hidden');
  show(null); $('hud').classList.remove('hidden'); last = performance.now(); prevWall = last;
  input.drain(); requestAnimationFrame(frame);
}
function snapActors() { M.game.rally.players.forEach((p, i) => { const a = M.actors[i]; a.root.position.set(p.pos[0], 0, p.pos[1]); a.face(p.face[0], p.face[1], 1); a.play('idle_ready'); }); }
function applyServe(e) { M.flip = e.sides[0]; M.serving = e.team; M.server = e.server; paintScore(); }
function paintScore() {
  const m = M.game.m; $('s0').textContent = m.score[0]; $('s1').textContent = m.score[1];
  $('d0').classList.toggle('on', M.serving === 0); $('d1').classList.toggle('on', M.serving === 1);
  document.querySelector('#score .mid').classList.toggle('hidden', M.sets <= 1);
  $('s-set').textContent = M.sets > 1 ? t('match.set', { n: m.set }) : '';
  $('s-sets').textContent = M.sets > 1 ? `${m.won[0]}–${m.won[1]}` : '';
}
const tutText = () => `${t('tut.step', { n: Math.min(M.tut.i + 1, STEPS.length), total: STEPS.length })} · ${t(promptOf(M.tut))}`;
function tutHint() { $('hint').textContent = tutText(); $('hint').classList.add('big'); }
function say(text, ms = 1800) { $('hint').textContent = text; clearTimeout(say.id); say.id = setTimeout(() => { if (M?.tut && running) tutHint(); else $('hint').textContent = ''; }, ms); }
function matchEvents(evs) {
  const rally = M.game.rally;
  for (const e of evs) {
    if (e.type === 'anim') { const a = M.actors[e.team * 2 + e.player], pl = rally.players[e.team * 2 + e.player]; a.play(e.clip, { at: Math.max(0, clock - e.at), fade: 0.08, restart: true }); pl.clip = e.clip; }
    else if (e.type === 'touch') {
      if (e.kind === 'block') sound.block(); else sound.hit(e.power); if (e.jump) sound.whoosh();
      if (e.team === 0 && e.band === 'perfect') M.run.perfects++; if (e.team === 0 && e.kind === 'block' && e.band === 'perfect') M.run.stuffs++;
      if (e.team === 0) { sound.good(e.band === 'perfect' ? 1.25 : 1); popup(e.band, e.p); }
      if (e.band === 'perfect' && (e.kind === 'spike' || e.kind === 'block') && fxOn()) { world.punch(1); slowUntil = performance.now() + 260; }
      if (e.kind === 'block' && e.band === 'perfect') sound.crowd(0.8);
    }
    else if (e.type === 'blockMiss') { if (e.team === 0) popup('miss', [0, 2.7, 0]); }
    else if (e.type === 'jump') say(t('serve.jump'), 1400);
    else if (e.type === 'whiff') { /* swung at air */ }
    else if (e.type === 'land') { sound.sand(); world.puff(e.p[0], e.p[2], 12); }
    else if (e.type === 'point') {
      if (e.reason === 'ace' && e.winner === 0) M.run.aces++;
      if (e.winner === 1 && ['net', 'antenna', 'out'].includes(e.reason)) M.run.errors++;      // our faults: the net, an antenna, out
      sound.whistle(); sound.crowd(e.reason === 'ace' ? 0.9 : e.winner === 0 ? 0.6 : 0.3); const mine = e.winner === 0;
      say(t('point.' + (e.reason === 'in' || e.reason === 'ace' ? e.reason : e.reason)), 1700);
      M.actors.forEach((a, i) => { const win = Math.floor(i / 2) === e.winner; a.play(win ? 'celebrate' : 'dejected', { fade: 0.2, restart: true }); });
    }
    else if (e.type === 'score') { paintScore(); $('sr').textContent = `${t('match.you')} ${e.score[0]}, ${t('match.cpu')} ${e.score[1]}`; }
    else if (e.type === 'sideSwitch') say(t('match.switch'), 2200);
    else if (e.type === 'setEnd') { say(t(e.winner === 0 ? 'match.setwin' : 'match.setlose'), 2200); paintScore(); }
    else if (e.type === 'serve') { applyServe(e); if (e.snap) snapActors(); }
    else if (e.type === 'matchOver') endMatch(e);
    if (M.tut && !M.tut.done) {
      const f = tutFeed(M.tut, e);
      if (f) { if (f.type === 'retry') say(t('tut.retry'), 2200); else { say(t('tut.pass'), 900); if (f.type === 'done') { M.endAt = null; M.tutDone = true; } } }
    }
    if (e.type === 'point' && M.tutDone && M.endAt === null) M.endAt = clock + 1.7;
  }
}
let toastQ = [], toastBusy = false;
function toast(text) { toastQ.push(text); if (!toastBusy) nextToast(); }
function nextToast() { const el = $('toast'), x = toastQ.shift(); if (!x) { toastBusy = false; el.classList.add('hidden'); return; } toastBusy = true; el.textContent = x; el.classList.remove('hidden'); setTimeout(nextToast, 2600); }
/** Trophies earned by what just happened: saved and announced. */
function checkTrophies() {
  const got = earned({ stats: settings.stats, tour: settings.tour, tutorialDone: settings.tutorialDone }, settings.ach);
  for (const id of got) { settings.ach.push(id); sound.good(1.4); toast(t('ach.unlocked', { name: t('ach.' + id) })); }
  if (got.length) saveSettings(); return got;
}
function endTutorial() {
  M.over = true; running = false; settings.tutorialDone = true; saveSettings(); checkTrophies(); sound.ambience(false); $('hint').classList.remove('big'); $('hint').textContent = '';
  $('result-title').textContent = t('tut.title'); $('stars').textContent = '★★★'; $('stars').removeAttribute('aria-label'); $('result-text').textContent = t('tut.result'); $('result-best').textContent = ''; $('result-stats').textContent = '';
  $('ring').classList.add('hidden'); $('swipe').classList.add('hidden'); show('result');
}
function endMatch(e) {
  if (M.tut) { endTutorial(); return; }
  M.over = true; running = false; sound.ambience(false); const won = e.winner === 0;
  settings.played = (settings.played || 0) + 1; if (won) settings.won = (settings.won || 0) + 1;
  addMatch(settings.stats, { won, level: M.level, foeScore: e.score[1], aces: M.run.aces, stuffs: M.run.stuffs, perfects: M.run.perfects });
  let extra = '', title = t(won ? 'match.win' : 'match.lose');
  if (M.stop !== null) {
    title = t(won ? 'tour.stopwin' : 'tour.stoplose');
    if (won) {
      const r = tourWin(settings.tour, M.stop), list = [];
      if (r.rewards.athlete) list.push(byId(r.rewards.athlete).name); if (r.rewards.kit) list.push(t('kit.' + r.rewards.kit));
      extra = list.length ? t('tour.unlocked', { list: list.join(', ') }) : ''; if (r.cleared && r.first) extra += (extra ? ' ' : '') + t('tour.cleared');
    }
  }
  saveSettings(); checkTrophies();
  $('result-title').textContent = title;
  const sc = M.game.m; $('stars').textContent = M.sets > 1 ? t('match.sets', { a: e.won[0], b: e.won[1] }) : ''; $('stars').removeAttribute('aria-label');
  $('result-text').textContent = t('match.score', { a: e.score[0], b: e.score[1] });
  $('result-best').textContent = extra || t('match.record', { w: settings.won, n: settings.played });
  $('result-stats').textContent = t('stats.line', { a: M.run.aces, s: M.run.stuffs, p: M.run.perfects, e: M.run.errors });
  $('ring').classList.add('hidden'); $('swipe').classList.add('hidden'); show('result');
}
function updateMatch(dt) {
  const inputs = [];
  for (const e of input.drain()) {
    if (e.type === 'pause') { pause(); return; }
    const conv = (w) => Math.min(clock, prevClock + Math.max(0, w - prevWall) / 1000 * ts);
    if (e.type === 'down') inputs.push({ type: 'down', t: conv(e.at) });
    else if (e.type === 'gesture') inputs.push({ type: 'gesture', kind: e.kind, dir: e.dir, short: e.short, t: conv(e.at), tEnd: conv(e.end) });
  }
  const g = M.game, rally = g.rally;
  matchEvents(g.step(dt, inputs));
  if (M.endAt !== null && clock >= M.endAt && running) { endTutorial(); return; }
  rally.players.forEach((p, i) => {
    const a = M.actors[i]; a.root.position.set(p.pos[0], 0, p.pos[1]);
    if (p.loco) a.play(p.loco, p.loco === 'run' ? { speed: 1.1 } : {});
    if (p.face) a.face(p.face[0], p.face[1], dt * 10);
  });
  const bv = rally.ballView(); M.ballP = bv;
  if (bv) world.setBall(bv, rally.ball ? rally.ball.spin || 0 : 0, true); else world.setBall([0, -5, 0], 0, false);
  const rg = rally.ring(), el = $('ring');
  if (rg && rg.p) {
    const r = ring(clock, rg.tc, { scale: rg.scale }), p = r.visible ? world.project(rg.p) : null;
    if (p) { el.classList.remove('hidden'); el.classList.toggle('hot', r.k < 0.08); el.style.transform = `translate(${p.x}px,${p.y}px) scale(${1 + 1.8 * r.k})`; $('ring-target').style.transform = `scale(${1 / (1 + 1.8 * r.k)})`; } else el.classList.add('hidden');
    $('swipe').textContent = rg.kind === 'block' ? t('hud.block') : '← ↑ →'; $('swipe').classList.toggle('hidden', !['attack', 'serve', 'block'].includes(rg.kind) || !r.visible);
    $('hint').classList.toggle('lift', !$('swipe').classList.contains('hidden'));
    M.zoom = rg.kind === 'attack' ? 1.07 : 1;
  } else { el.classList.add('hidden'); $('swipe').classList.add('hidden'); $('hint').classList.remove('lift'); M.zoom = 1; }
  M.serveFrame = rally.stage === 'prep' && !rally.ball && M.serving === 0 ? 1.38 : 1;     // the server stands behind the bottom edge of the normal shot: pull back to keep them in view
}

function paintHud() { $('h-ball').textContent = `${Math.min(drill.i || 1, drill.balls)}/${drill.balls}`; $('h-score').textContent = drill.score; $('h-streak').textContent = drill.streak; }

function startToss() {
  const toss = nextToss(drill), c = contacts.serve_float, from = [toss.from[0], c.y, toss.from[2]];
  coach.pos = spotFor(from, c, 1); place(coach); coach.actor.root.rotation.y = Math.PI; coach.actor.play('serve_float', { fade: 0.1 });
  R1 = { stage: 'toss', from, toss, launch: clock + c.t, t0: clock };
  paintHud(); if (drill.i === 2) $('hint').textContent = '';
}
function launch() {
  const { from, toss } = R1; ball = createBall(from, aim(from, toss.to, toss.apex).v); ball.fresh = true; sound.hit(0.55);
  const c = contacts.dig, pr = predict(ball, c.y), plan = pr ? chooseDig(me.pos, pr.p, pr.t, speedOf(stats.speed), contacts, -1) : { clip: null, spot: me.pos };
  R1 = { stage: 'flight', tc: clock + (pr ? pr.t : 1), plan, clipAt: clock + (pr ? pr.t : 1) - (contacts[plan.clip || 'dig'].t), started: false, tapAt: null, band: null, resolved: false, scale: touchScale(stats.touch) };
}
function tap(tp) {
  if (!R1 || R1.stage !== 'flight' || R1.tapAt !== null) return;
  const b = judge(tp, R1.tc, { scale: R1.scale }); if (b === null) return;
  R1.tapAt = tp; R1.band = b;
}
function resolveDig(via = 'time') {
  const r = R1; r.resolved = true;
  const gap = Math.hypot(me.pos[0] - r.plan.spot[0], me.pos[1] - r.plan.spot[1]), near = gap < 0.45;
  lastDig = { clip: r.plan.clip, gap: +gap.toFixed(3), tapped: r.tapAt !== null, band: r.band, via, dt: +(clock - r.tc).toFixed(3) };
  const band = !r.plan.clip || !near ? 'miss' : (r.band || 'miss');
  record(drill, band); popup(band); paintHud();
  if (band === 'miss') {
    if (r.tapAt !== null && r.plan.clip && near) { ball.v = [(Math.random() - 0.5) * 4, 2.6, 3.5]; sound.hit(0.2); }   // a shank: off the arms and away
    r.stage = 'dead'; return;
  }
  const tg = digTarget(band, [MATE[0], 0, MATE[1]], drill.rand); ball.v = aim(ball.p, tg.to, tg.apex).v; sound.hit(0.35); sound.good(band === 'perfect' ? 1.25 : 1);
  if (r.plan.clip === 'dive') world.puff(me.pos[0], me.pos[1], 14);
  const c = contacts.set, pr = predict(ball, c.y);
  r.stage = 'dig'; r.set = pr ? { tc: clock + pr.t, spot: spotFor(pr.p, c, -1), started: false } : null;
}
function popup(band, at = null) {
  const el = $('pop'), p = world.project(at || (ball ? ball.p : [0, 1, 4])); el.className = band; el.textContent = t('band.' + band);
  if (p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
  void el.offsetWidth; el.classList.remove('hidden');
  // hide it by timer too: with reduced motion there is no animation, so 'animationend' never comes
  clearTimeout(popup.t); popup.t = setTimeout(() => el.classList.add('hidden'), 900);
}
function endDrill() {
  running = false; const s = stars(drill), isBest = drill.score > (settings.best || 0);
  if (isBest) { settings.best = drill.score; saveSettings(); }
  $('stars').textContent = '★'.repeat(s) + '☆'.repeat(3 - s); $('stars').setAttribute('aria-label', `${s}/3`);
  $('result-text').textContent = t('drill.result', { score: drill.score, streak: drill.best });
  $('result-best').textContent = isBest ? t('drill.newBest') : `${t('drill.best')}: ${settings.best}`; $('result-stats').textContent = '';
  $('ring').classList.add('hidden'); show('result');
}

/* athletes: run to a spot (shuffle when it is a short side step), then wait in the ready stance */
function drive(a, spot, dt, face = NET_FACE, speed = speedOf(3)) {
  if (clock < a.busy) return;
  const m = moveToward(a.pos, spot, speed, dt); a.pos = m.pos; place(a);
  const d = Math.hypot(spot[0] - a.pos[0], spot[1] - a.pos[1]);
  if (!m.arrived && d > 0.04) {
    const side = Math.abs(m.dir[0]) > 0.8 && d < 2 && face === NET_FACE;
    if (side) { a.actor.play(m.dir[0] < 0 ? 'shuffle_l' : 'shuffle_r'); a.actor.face(face[0], face[1], dt * 8); }
    else { a.actor.play('run', { speed: 1.1 }); a.actor.face(m.dir[0], m.dir[1], dt * 12); }
  } else { a.actor.play('idle_ready'); a.actor.face(face[0], face[1], dt * 6); }
}
function playAt(a, clip, startAt, dir = NET_FACE) {
  a.actor.play(clip, { at: Math.max(0, clock - startAt), fade: 0.08, restart: true }); a.actor.face(dir[0], dir[1], 1);
  a.busy = startAt + a.actor.duration(clip) * 0.92;
}

function update(dt) {
  for (const e of input.drain()) {
    if (e.type === 'pause') { pause(); return; }
    if (e.type === 'down') tap(Math.min(clock, prevClock + Math.max(0, e.at - prevWall) / 1000));
  }
  const r = R1;
  if (r.stage === 'wait') {
    drive(me, HOME, dt); drive(mate, MATE, dt); drive(coach, COACH, dt, [0, 1]);
    if (clock >= r.next) { if (finished(drill)) { endDrill(); return; } startToss(); }
  } else if (r.stage === 'toss') {
    const k = Math.min(1, (clock - r.t0) / Math.max(0.01, r.launch - r.t0));
    world.setBall([r.from[0], r.from[1] - 1.1 * (1 - k) * (1 - k), r.from[2] - 0.05], 0, true);
    drive(me, HOME, dt); drive(mate, MATE, dt);
    if (clock >= r.launch) launch();
  }
  const s = R1;
  if (s.stage === 'flight') {
    if (bot.band && s.tapAt === null && clock >= s.tc - 0.004) { s.tapAt = s.tc; s.band = bot.band; }
    if (!s.started && clock >= s.clipAt) { s.started = true; if (s.plan.clip) playAt(me, s.plan.clip, s.clipAt, s.plan.face || NET_FACE); }
    if (!s.started) drive(me, s.plan.spot, dt, NET_FACE, speedOf(stats.speed));
    else if (clock < s.tc) { const m = moveToward(me.pos, s.plan.spot, speedOf(stats.speed) * 1.4, dt); me.pos = m.pos; place(me); }
    drive(mate, MATE, dt);
    if (!s.resolved && ((s.tapAt !== null && clock >= Math.max(s.tc, s.tapAt)) || clock > s.tc + LATE * s.scale)) resolveDig();
  } else if (s.stage === 'dig' && s.set) {
    const st = s.set, c = contacts.set;
    if (!st.started && clock >= st.tc - c.t) { st.started = true; if (Math.hypot(mate.pos[0] - st.spot[0], mate.pos[1] - st.spot[1]) < 0.5) playAt(mate, 'set', st.tc - c.t); }
    if (!st.started) drive(mate, st.spot, dt, NET_FACE, speedOf(4));
    if (clock >= st.tc && !st.done) {
      st.done = true;
      if (Math.hypot(mate.pos[0] - st.spot[0], mate.pos[1] - st.spot[1]) < 0.5) { ball.v = aim(ball.p, SET_TO, 5.0).v; sound.hit(0.15); s.stage = 'set'; }
    }
    drive(me, HOME, dt);
  } else if (s.stage === 'dead' || s.stage === 'set') { drive(me, HOME, dt); drive(mate, MATE, dt); }
  if (coach && clock >= coach.busy) drive(coach, COACH, dt, [0, 1]);
  // the ball moves after the touches of this frame are settled, so a touch can never lose a race with the sand
  if (ball && ball.fresh) ball.fresh = false;
  else if (ball) {
    for (const ev of stepBall(ball, dt)) {
      if (ev.type === 'land') { sound.sand(); world.puff(ev.p[0], ev.p[2], 12); if (!R1.resolved && R1.stage === 'flight') resolveDig('land'); R1 = { stage: 'wait', next: clock + 1.1 }; ball = null; break; }
    }
  }

  if (ball) world.setBall(ball.p, ball.spin, true);
  paintRing();
}
function paintRing() {
  const el = $('ring'), s = R1;
  if (!ball || !s || s.stage !== 'flight' || s.resolved) { el.classList.add('hidden'); return; }
  const r = ring(clock, s.tc, { scale: s.scale }); if (!r.visible) { el.classList.add('hidden'); return; }
  const p = world.project(ball.p); if (!p) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden'); el.classList.toggle('hot', r.k < 0.08);
  el.style.transform = `translate(${p.x}px,${p.y}px) scale(${1 + 1.8 * r.k})`;
  $('ring-target').style.transform = `scale(${1 / (1 + 1.8 * r.k)})`;
}

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000); ts = now < slowUntil && fxOn() ? 0.4 : 1; const dt = Math.min(0.05, raw) * ts; last = now;
  if (paused) { prevWall = now; return; }
  prevClock = clock; clock += dt;
  if (mode !== 'drill') updateMatch(dt); else update(dt);
  prevWall = now;
  if (mode !== 'drill') { for (const a of M.actors) a.update(dt); world.follow(raw, M.ballP, { reduce: settings.reduce, flip: M.flip, zoom: (M.serveFrame || 1) * (fxOn() ? M.zoom : 1) }); }
  else { for (const a of [me, mate, coach]) a?.actor.update(dt); world.follow(dt, ball ? ball.p : null, { reduce: settings.reduce }); }
  if (settings.quality === 'auto') { const nq = gov.frame(raw, curQ); if (nq) { curQ = nq; world.setQuality(nq); } }
  world.render(dt);
  if (dev) { fpsAcc += raw; fpsN++; if (fpsAcc > 0.5) { $('dev').textContent = `${Math.round(fpsN / fpsAcc)} fps · ${curQ} · calls ${world.renderer.info.render.calls} · tris ${world.renderer.info.render.triangles}`; fpsAcc = fpsN = 0; } }
}
function pause() { if (!running) return; paused = true; sound.ambience(false); show('pause'); $('hud').classList.remove('hidden'); }
function resume() { sound.unlock(); paused = false; sound.ambience(true); show(null); $('hud').classList.remove('hidden'); last = performance.now(); prevWall = last; input?.drain(); }
function quit() { running = false; paused = true; sound.ambience(false); $('hint').classList.remove('big'); $('hint').textContent = ''; $('hud').classList.add('hidden'); $('ring').classList.add('hidden'); if (mode === 'tour') { paintTour(); show('tour'); } else show('title'); }

/* ------------------------------------------------------------------ keys, captions */
let waiting = null;
function paintBinds() {
  const box = $('binds'); box.textContent = '';
  for (const a of ACTIONS) { const b = document.createElement('button'); b.className = 'row' + (waiting === a ? ' wait' : ''); const n = document.createElement('span'), k = document.createElement('b'); n.textContent = t('act.' + a); k.textContent = waiting === a ? t('keys.press') : label(keymap[a][0]); b.append(n, k); b.addEventListener('click', () => { sound.ui(); waiting = a; $('bind-msg').textContent = ''; paintBinds(); }); box.append(b); }
}
addEventListener('keydown', (e) => {
  if (!waiting) return; e.preventDefault(); e.stopPropagation();
  if (e.code !== 'Escape') { const m = rebind(keymap, waiting, e.code); if (m) { keymap = m; settings.keys = m; saveSettings(); input?.setMap(m); $('bind-msg').textContent = ''; } else $('bind-msg').textContent = t('keys.bad'); }
  waiting = null; paintBinds();
}, true);
let capT = 0;
function caption(text) { if (!settings.captions) return; const el = $('caption'); el.textContent = text; el.classList.remove('hidden'); clearTimeout(capT); capT = setTimeout(() => el.classList.add('hidden'), 1500); }
sound.onCue((name) => caption(t('cap.' + name)));

/* ------------------------------------------------------------------ tour, trophies, credits */
function paintTour() {
  const box = $('stops'); box.textContent = ''; const t0 = settings.tour, nextIdx = t0.findIndex((d) => !d);
  $('tour-sub').textContent = t('tour.sub');
  STOPS.forEach((st, i) => {
    const ok = playable(t0, i), b = document.createElement('button'); b.className = 'stop' + (t0[i] ? ' done' : i === nextIdx ? ' next' : ''); b.disabled = !ok; b.setAttribute('role', 'listitem');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
    const mid = document.createElement('span'); const rw = st.reward.athlete ? t('tour.reward.athlete', { name: byId(st.reward.athlete).name }) : t('tour.reward.kit', { name: t('kit.' + st.reward.kit) });
    mid.append(t('tour.s' + (i + 1))); const sm = document.createElement('small'); sm.textContent = `${t('beach.' + st.beach)} · ${t('level.' + st.level)} · ${rw}`; mid.append(sm);
    const state = document.createElement('span'); state.className = 'st'; state.textContent = t0[i] ? '✓' : ok ? '▶' : '🔒'; state.setAttribute('aria-label', t0[i] ? t('tour.won') : ok ? t('tour.go') : t('tour.locked'));
    b.append(n, mid, state); b.addEventListener('click', () => { sound.ui(); startMatch(false, i).catch((e) => { console.error(e); $('loading-text').textContent = t('loadError'); }); }); box.append(b);
  });
}
function paintTrophies() {
  const list = progress({ stats: settings.stats, tour: settings.tour, tutorialDone: settings.tutorialDone }, settings.ach), box = $('trophy-list'); box.textContent = '';
  $('trophy-sub').textContent = t('trophies.sub', { n: settings.ach.length, total: DEFS.length });
  for (const p of list) {
    const d = document.createElement('div'); d.className = 'trophy' + (p.done ? ' done' : ''); d.setAttribute('role', 'listitem');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = p.done ? '🏆' : '○'; const mid = document.createElement('span'); mid.append(t('ach.' + p.id));
    const sm = document.createElement('small'); sm.textContent = t('ach.' + p.id + '.d'); mid.append(sm);
    const v = document.createElement('span'); v.textContent = p.done ? '✓' : `${p.value}/${p.goal}`; const bar = document.createElement('i'); bar.className = 'bar'; bar.style.setProperty('--p', p.pct);
    d.append(n, mid, v, bar); box.append(d);
  }
}

/* ------------------------------------------------------------------ wiring */
const click = (id, fn) => $(id).addEventListener('click', () => { sound.ui(); fn(); });
click('btn-tour', () => { mode = 'tour'; paintTour(); show('tour'); });
click('btn-tour-back', () => show('title')); click('btn-tour-pick', () => { mode = 'pick'; paintRoster(); paintOpts(); show('who'); });
click('btn-trophies', () => { paintTrophies(); show('trophies'); }); click('btn-trophies-back', () => show('title'));
click('btn-keys', () => { waiting = null; paintBinds(); show('keys'); }); click('btn-keys-back', () => { waiting = null; show('settings'); });
click('set-reset', () => { keymap = sanitize(null); settings.keys = null; saveSettings(); input?.setMap(keymap); waiting = null; $('bind-msg').textContent = ''; paintBinds(); });
for (const [id, key] of TOGGLES.slice(1)) click(id, () => { settings[key] = !settings[key]; document.body.classList.toggle(key === 'contrast' ? 'hc' : key, !!settings[key]); if (key === 'captions' && !settings.captions) $('caption').classList.add('hidden'); saveSettings(); paintSettings(); });
click('btn-credits', () => show('credits')); click('btn-credits-back', () => show('settings'));
click('btn-play', () => { mode = 'match'; paintRoster(); paintOpts(); show('who'); });
click('btn-tut', () => startMatch(true).catch((e) => { console.error(e); $('loading-text').textContent = t('loadError'); }));
click('btn-drill', () => { mode = 'drill'; paintRoster(); paintOpts(); show('who'); });
click('btn-go', () => (mode === 'pick' ? (paintTour(), show('tour'), Promise.resolve()) : mode === 'match' ? startMatch() : startDrill()).catch((e) => { console.error(e); $('loading-text').textContent = t('loadError'); }));
click('btn-who-back', () => { if (mode === 'pick') { paintTour(); show('tour'); } else show('title'); });
click('btn-settings', () => { paintSettings(); show('settings'); });
click('btn-back', () => show(running ? 'pause' : 'title'));
click('btn-lang', () => { settings.lang = getLang() === 'en' ? 'it' : 'en'; setLang(settings.lang); saveSettings(); applyText(); });
click('btn-pause', pause); click('btn-resume', resume); click('btn-quit', quit);
click('btn-again', () => (mode === 'drill' ? startDrill() : startMatch(mode === 'tutorial', mode === 'tour' ? lastStop : null)).catch((e) => console.error(e))); click('btn-result-back', quit);
click('set-quality', () => { const order = ['auto', 'low', 'medium', 'high'], i = order.indexOf(settings.quality); settings.quality = order[(i + 1) % order.length]; saveSettings(); paintSettings(); if (world) { curQ = settings.quality === 'auto' ? curQ : settings.quality; world.setQuality(curQ); } });
$('set-volume').addEventListener('input', (e) => { settings.volume = +e.target.value; sound.setVolume(settings.volume); saveSettings(); });
click('set-reduce', () => { settings.reduce = !settings.reduce; document.body.classList.toggle('reduce', settings.reduce); saveSettings(); paintSettings(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(); });
$('pop').addEventListener('animationend', () => $('pop').classList.add('hidden'));
sound.setVolume(settings.volume);
applyText(); show('title'); document.body.dataset.ready = '1';
registerSW();

/* debug / test hook */
window.__spikeSands = {
  get save() { return JSON.parse(JSON.stringify({ tour: settings.tour, ach: settings.ach, stats: settings.stats, kit: settings.kit, athlete: settings.athlete })); },
  get match() { return M && { m: M.game.m, stage: M.game.rally.stage, over: M.over, flip: M.flip, tut: M.tut && { i: M.tut.i, done: M.tut.done }, level: M.level, setting: settings.level }; },
  get state() { return { mode, running, paused, clock, stage: R1?.stage || null, tc: R1?.tc ?? null, ball: drill?.i || 0, score: drill?.score ?? 0, results: drill ? [...drill.results] : [], quality: curQ, athlete: stats.id, lastDig }; },
  bot, contacts: () => contacts, QUALITY, get world() { return world; }, get team() { return { me, mate, coach }; }, get rally() { return R1; },
};
