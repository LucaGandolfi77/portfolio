/**
 * main.js — Pulse: Liquid Glass Training Club.
 * State machine, drift-free timer, exercises/GIFs, dialogs, storage, i18n and debug hooks.
 */

import {
  DEFAULTS, WORK_RANGE, REST_RANGE, ROUNDS_RANGE, CATEGORIES
} from './config.js';
import { initLang, getLang, setLang, t, applyStatic, onLanguageChange } from './i18n.js';
import { loadSave, saveProfile, hasProgress, recordSession } from './storage.js';
import { EXERCISES, exerciseById, filterExercises } from './exercises.js';
import { clampInt, formatTime, ringOffset, estimateSessionSeconds } from './timer.js';
import { createCoach } from './audio.js';
import { initTurntable } from './turntable.js';
import { renderCircuitList, fillDetail, renderStatsPills, formatMinutes } from './ui.js';
import { createConfetti } from './confetti.js';
import * as glass from './glass.js';

const $ = (id) => document.getElementById(id);

const state = {
  profile: null,
  category: 'all',
  query: '',
  list: [],
  pos: 0,
  round: 1,
  phase: 'ready',
  running: false,
  done: new Set(),
  endTime: 0,
  remain: 0,
  phaseTotal: 1,
  lastShown: null,
  timerId: null,
  heroOpen: true,
  view: 'timer',
  detailId: null,
  wakeLock: null
};

let coach = null;
let confetti = null;
let turntable = null;

function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

function toast(message, kind = 'ok') {
  const box = $('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = message;
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, 3200);
}

function openDialog(dlg) {
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
  glass.enhance(dlg);
}

function closeDialog(dlg) {
  if (!dlg) return;
  if (dlg.open && typeof dlg.close === 'function') dlg.close();
  else dlg.removeAttribute('open');
}

function bindDialogBackdrop(dlg) {
  if (!dlg) return;
  dlg.addEventListener('click', (event) => {
    if (event.target === dlg) closeDialog(dlg);
  });
}

/* ------------------------------------------------------------------ rendering */

function currentEx() {
  return state.list[state.pos] || null;
}

function nextEx() {
  if (!state.list.length) return null;
  if (state.pos + 1 < state.list.length) return state.list[state.pos + 1];
  if (state.round < state.profile.rounds) return state.list[0];
  return null;
}

function renderHero() {
  if (!state.profile) return;
  const has = hasProgress(state.profile);
  const label = $('heroStartLabel');
  if (label) label.textContent = t(has ? 'hero.continue' : 'hero.start');
  const resume = $('heroResume');
  if (!resume) return;
  if (state.profile.history.sessions > 0) {
    const h = state.profile.history;
    resume.textContent = t('hero.resume', {
      exercises: h.lastExercises || state.list.length || EXERCISES.length,
      minutes: formatMinutes(h.lastSec || h.totalSec),
      sessions: h.sessions
    });
  } else {
    resume.textContent = t('hero.fresh');
  }
}

function renderStats() {
  renderStatsPills(state.profile, t);
}

function syncToggles() {
  const sound = $('toggleSound');
  const voice = $('toggleVoice');
  if (sound) {
    sound.setAttribute('aria-pressed', String(!!state.profile.sound));
    const key = state.profile.sound ? 'header.soundOn' : 'header.soundOff';
    sound.title = t(key);
    sound.setAttribute('aria-label', t(key));
  }
  if (voice) {
    voice.setAttribute('aria-pressed', String(!!state.profile.voice));
    const key = state.profile.voice ? 'header.voiceOn' : 'header.voiceOff';
    voice.title = t(key);
    voice.setAttribute('aria-label', t(key));
  }
}

function syncInputs() {
  const w = $('workInput'); const r = $('restInput'); const rd = $('roundsInput');
  if (w) w.value = String(state.profile.work);
  if (r) r.value = String(state.profile.rest);
  if (rd) rd.value = String(state.profile.rounds);
}

function renderChips() {
  document.querySelectorAll('#chipRow .chip').forEach((chip) => {
    const on = chip.dataset.category === state.category;
    chip.classList.toggle('on', on);
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function renderList() {
  const count = $('listCount');
  if (count) count.textContent = String(state.list.length);
  renderCircuitList($('exerciseList'), state.list, {
    currentId: currentEx() ? currentEx().id : null,
    doneIds: state.done,
    t,
    locked: state.running
  });
}

function renderCards() {
  const current = currentEx();
  document.querySelectorAll('#exerciseList .ex-row').forEach((row) => {
    const id = row.dataset.id;
    const isCurrent = !!current && current.id === id;
    row.classList.toggle('is-current', isCurrent);
    row.classList.toggle('is-done', state.done.has(id));
    const card = row.querySelector('.ex-card');
    if (card) card.setAttribute('aria-current', isCurrent ? 'true' : 'false');
  });
}

function preloadNext() {
  const next = nextEx();
  if (!next) return;
  try {
    const a = new Image(); a.src = next.thumb;
    if (!reducedMotion()) { const b = new Image(); b.src = next.gif; }
  } catch (e) { /* ignore */ }
}

function updateMediaSession(name) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: name || 'Pulse',
      artist: t('app.title'),
      album: t('app.subtitle'),
      artwork: [{ src: new URL('./icons/icon-192.png', document.baseURI).href, sizes: '192x192', type: 'image/png' }]
    });
    navigator.mediaSession.setActionHandler('play', () => { if (!state.running) toggle(); });
    navigator.mediaSession.setActionHandler('pause', () => { if (state.running) toggle(); });
  } catch (e) { /* ignore */ }
}

function updateCurrent() {
  const ex = currentEx();
  const nameEl = $('currentName');
  if (nameEl) nameEl.textContent = ex ? ex.name : '—';
  const gif = $('currentGif');
  if (gif) {
    if (ex) {
      const animate = !reducedMotion();
      gif.hidden = false;
      gif.src = animate ? ex.gif : ex.thumb;
      gif.alt = ex.name;
      gif.classList.toggle('is-static', !animate);
      gif.dataset.kind = animate ? 'gif' : 'thumb';
    } else {
      gif.hidden = true;
      gif.removeAttribute('src');
      gif.alt = '';
    }
  }
  const openDetail = $('openDetailBtn');
  if (openDetail) openDetail.disabled = !ex;
  preloadNext();
  updateMediaSession(ex ? ex.name : null);
  renderCards();
  renderMeta();
  renderNext();
}

function renderMeta() {
  const meta = $('progressMeta');
  if (!meta) return;
  if (!state.list.length) { meta.textContent = '—'; return; }
  let text = t('timer.progress', { current: state.pos + 1, total: state.list.length });
  if (state.profile.rounds > 1) text += ' · ' + t('timer.roundProgress', { current: state.round, total: state.profile.rounds });
  meta.textContent = text;
}

function renderNext() {
  const el = $('nextValue');
  if (!el) return;
  if (state.phase === 'complete') { el.textContent = '🎉'; return; }
  const next = nextEx();
  el.textContent = next ? next.name : '—';
}

function setPhase(phase) {
  state.phase = phase;
  const app = $('app');
  if (app) app.dataset.phase = phase;
  const label = $('phaseLabel');
  if (label) label.textContent = t('timer.phase.' + phase);
  const timeLabel = $('timeLabel');
  if (timeLabel) timeLabel.textContent = t('timer.label.' + phase).toUpperCase();
  const announcer = $('announcer');
  if (announcer) {
    if (phase === 'work') announcer.textContent = t('announce.work', { name: currentEx() ? currentEx().name : '' });
    else if (phase === 'rest') announcer.textContent = t('announce.rest');
    else if (phase === 'complete') announcer.textContent = t('announce.complete');
    else announcer.textContent = t('announce.ready');
  }
}

function renderTime() {
  const display = $('timerDisplay');
  if (!display) return;
  const show = state.phase === 'ready' ? 0 : state.remain;
  const txt = formatTime(show);
  if (txt !== state.lastShown) {
    state.lastShown = txt;
    display.textContent = txt;
    if (state.running && state.phase === 'work' && state.remain <= 3 && state.remain >= 1) coach.tickCue();
  }
  const ring = $('ringFill');
  if (ring) {
    const fraction = state.phase === 'ready' ? 1 : (state.phaseTotal ? state.remain / state.phaseTotal : 0);
    ring.style.strokeDashoffset = ringOffset(fraction).toFixed(1);
  }
}

function renderControls() {
  const start = $('btnStart');
  if (!start) return;
  start.disabled = !state.list.length;
  const skip = $('btnSkip');
  if (skip) skip.disabled = !state.running || !state.list.length;
  if (state.phase === 'complete') return;
  if (!state.running) {
    start.textContent = (state.phase === 'work' || state.phase === 'rest') ? t('controls.resume') : t('controls.start');
  } else {
    start.textContent = t('controls.pause');
  }
}

function renderCompleteTexts() {
  if (state.phase !== 'complete') return;
  const seconds = estimateSessionSeconds({
    exercises: state.list.length,
    work: state.profile.work,
    rest: state.profile.rest,
    rounds: state.profile.rounds
  });
  const stats = $('cnStats');
  if (stats) stats.textContent = t('complete.summary', { exercises: state.list.length, rounds: state.profile.rounds });
  const time = $('cnTime');
  if (time) time.textContent = t('complete.time', { minutes: formatMinutes(seconds) });
}

function renderAll() {
  renderCards();
  renderMeta();
  renderNext();
  renderTime();
  renderControls();
  renderChips();
}

function applyLock() {
  const locked = state.running;
  document.querySelectorAll('#chipRow .chip, .step-btn').forEach((el) => { el.disabled = locked; });
  const search = $('searchInput');
  if (search) search.disabled = locked;
  const panel = $('libraryPanel');
  if (panel) panel.classList.toggle('is-locked', locked);
  const use = $('detailUse');
  if (use) use.disabled = locked || !state.detailId;
  const start = $('btnStart');
  if (start) start.disabled = !state.list.length;
}

/* ------------------------------------------------------------------ filters & selection */

function filterAndRender() {
  state.list = filterExercises({ category: state.category, query: state.query });
  state.pos = 0;
  state.round = 1;
  state.done.clear();
  renderList();
  updateCurrent();
  resetTimer(false);
}

function setCategory(category) {
  if (state.running) return;
  if (!CATEGORIES.includes(category)) return;
  state.category = category;
  renderChips();
  filterAndRender();
}

function setQuery(query) {
  if (state.running) return;
  state.query = String(query || '');
  const input = $('searchInput');
  if (input && input.value !== state.query) input.value = state.query;
  filterAndRender();
}

function selectExercise(indexOrId) {
  if (state.running) return;
  let index = indexOrId;
  if (typeof indexOrId === 'string') index = state.list.findIndex((ex) => ex.id === indexOrId);
  if (!Number.isInteger(index) || index < 0 || !state.list[index]) return;
  state.pos = index;
  state.round = 1;
  state.done.clear();
  updateCurrent();
  resetTimer(false);
  toast(t('toast.exercise', { name: state.list[index].name }), 'ok');
  if (window.matchMedia('(max-width: 860px)').matches) setView('timer');
}

function setView(view) {
  if (!['timer', 'circuit'].includes(view)) return;
  state.view = view;
  const hud = $('hud');
  if (hud) hud.dataset.view = view;
  document.querySelectorAll('.sheet-tab').forEach((tab) => {
    const on = tab.dataset.view === view;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

/* ------------------------------------------------------------------ detail & help */

function openDetail(id) {
  const exercise = exerciseById(id);
  if (!exercise) return;
  state.detailId = exercise.id;
  fillDetail(exercise, { t, lang: getLang(), animate: !reducedMotion() });
  const use = $('detailUse');
  if (use) {
    use.dataset.id = exercise.id;
    use.disabled = state.running || !state.list.some((ex) => ex.id === exercise.id);
  }
  openDialog($('detailDialog'));
}

function closeDetail() {
  closeDialog($('detailDialog'));
  state.detailId = null;
}

function openHelp() {
  openDialog($('helpDialog'));
}

/* ------------------------------------------------------------------ settings */

function stepSetting(key, delta) {
  if (state.running) return;
  const p = state.profile;
  if (key === 'work') p.work = clampInt(p.work + delta, WORK_RANGE[0], WORK_RANGE[1], DEFAULTS.work);
  if (key === 'rest') p.rest = clampInt(p.rest + delta, REST_RANGE[0], REST_RANGE[1], DEFAULTS.rest);
  if (key === 'rounds') p.rounds = clampInt(p.rounds + delta, ROUNDS_RANGE[0], ROUNDS_RANGE[1], DEFAULTS.rounds);
  state.profile = saveProfile(p);
  syncInputs();
  renderStats();
  renderMeta();
  renderNext();
  renderHero();
  if (state.phase === 'ready') { state.lastShown = null; renderTime(); }
  else if (!state.running && (state.phase === 'work' || state.phase === 'rest')) {
    state.phaseTotal = Math.max(1, state.phase === 'rest' ? state.profile.rest : state.profile.work);
    if (state.remain > state.phaseTotal) state.remain = state.phaseTotal;
    state.lastShown = null;
    renderTime();
  }
}

function setSettings(next) {
  if (state.running || !next || typeof next !== 'object') return;
  const p = state.profile;
  if (next.work !== undefined) p.work = clampInt(next.work, WORK_RANGE[0], WORK_RANGE[1], DEFAULTS.work);
  if (next.rest !== undefined) p.rest = clampInt(next.rest, REST_RANGE[0], REST_RANGE[1], DEFAULTS.rest);
  if (next.rounds !== undefined) p.rounds = clampInt(next.rounds, ROUNDS_RANGE[0], ROUNDS_RANGE[1], DEFAULTS.rounds);
  state.profile = saveProfile(p);
  syncInputs();
  renderStats();
  renderMeta();
  renderNext();
  renderHero();
  state.lastShown = null;
  renderTime();
}

function toggleSound() {
  state.profile.sound = !state.profile.sound;
  state.profile = saveProfile(state.profile);
  coach.setSound(state.profile.sound);
  syncToggles();
  if (state.profile.sound) { coach.unlock(); coach.workCue(); }
  renderHero();
}

function toggleVoice() {
  state.profile.voice = !state.profile.voice;
  state.profile = saveProfile(state.profile);
  coach.setVoice(state.profile.voice);
  syncToggles();
  if (state.profile.voice) coach.say(t('voice.ready'));
  renderHero();
}

/* ------------------------------------------------------------------ timer engine */

function startTicker() {
  if (state.timerId) clearInterval(state.timerId);
  state.timerId = setInterval(tick, 200);
}

function startPhase(phase) {
  const secs = phase === 'rest' ? state.profile.rest : state.profile.work;
  state.phaseTotal = Math.max(1, secs);
  state.remain = state.phaseTotal;
  state.endTime = performance.now() + state.remain * 1000;
  state.lastShown = null;
  setPhase(phase);
  renderTime();
  renderControls();
  if (state.running) startTicker();
}

function tick() {
  if (!state.running) return;
  const rem = Math.max(0, Math.ceil((state.endTime - performance.now()) / 1000));
  if (rem !== state.remain) {
    state.remain = rem;
    renderTime();
  }
  if (rem <= 0) endPhase();
}

function toggle() {
  if (state.phase === 'complete') return;
  if (state.running) { pause(); return; }
  if (!state.list.length) return;
  coach.unlock();
  if (state.phase === 'ready') {
    state.running = true;
    startPhase('work');
    coach.workCue();
    coach.say(t('voice.work', { name: currentEx() ? currentEx().name : '' }));
  } else {
    state.running = true;
    state.endTime = performance.now() + state.remain * 1000;
    startTicker();
    renderControls();
  }
  wakeLockOn();
  applyLock();
}

function pause() {
  if (!state.running) return;
  state.running = false;
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  state.remain = Math.max(0, Math.ceil((state.endTime - performance.now()) / 1000));
  state.lastShown = null;
  renderTime();
  renderControls();
  wakeLockOff();
  applyLock();
}

function hasNextTarget() {
  if (state.pos + 1 < state.list.length) return true;
  return state.round < state.profile.rounds;
}

function endPhase() {
  if (state.phase === 'work') onWorkEnd();
  else if (state.phase === 'rest') onRestEnd();
}

function onWorkEnd() {
  const ex = currentEx();
  if (ex) state.done.add(ex.id);
  renderCards();
  if (hasNextTarget()) {
    if (state.profile.rest > 0) {
      state.running = true;
      startPhase('rest');
      coach.restCue();
      coach.say(t('voice.rest', { seconds: state.profile.rest }));
    } else {
      advance();
    }
  } else {
    finish();
  }
}

function onRestEnd() {
  advance();
}

function advance() {
  if (state.pos + 1 < state.list.length) {
    state.pos += 1;
  } else if (state.round < state.profile.rounds) {
    state.round += 1;
    state.pos = 0;
    state.done.clear();
  }
  updateCurrent();
  state.running = true;
  startPhase('work');
  coach.workCue();
  coach.say(t('voice.work', { name: currentEx() ? currentEx().name : '' }));
}

function skip() {
  if (!state.running) return;
  if (state.phase === 'rest') onRestEnd();
  else if (state.phase === 'work') onWorkEnd();
}

function finish() {
  state.running = false;
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  state.remain = 0;
  setPhase('complete');
  renderTime();
  renderMeta();
  renderNext();
  const controls = $('controls');
  if (controls) controls.hidden = true;
  const note = $('completeNote');
  if (note) note.hidden = false;
  renderCompleteTexts();
  state.profile = recordSession(state.profile, {
    exercises: state.list.length,
    work: state.profile.work,
    rest: state.profile.rest,
    rounds: state.profile.rounds
  });
  renderStats();
  renderHero();
  coach.doneCue();
  coach.say(t('voice.complete'));
  wakeLockOff();
  applyLock();
  toast(t('toast.completed'), 'ok');
  if (confetti) confetti.burst();
}

function resetTimer(notify = false) {
  state.running = false;
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  state.remain = 0;
  state.lastShown = null;
  state.done.clear();
  const controls = $('controls');
  if (controls) controls.hidden = false;
  const note = $('completeNote');
  if (note) note.hidden = true;
  setPhase('ready');
  renderAll();
  wakeLockOff();
  applyLock();
  if (notify) toast(t('toast.reset'), 'info');
}

/* ------------------------------------------------------------------ wake lock */

async function wakeLockOn() {
  if (!('wakeLock' in navigator) || state.wakeLock) return;
  try {
    state.wakeLock = await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release', () => { state.wakeLock = null; });
  } catch (e) { /* ignore */ }
}

function wakeLockOff() {
  if (state.wakeLock) {
    try { state.wakeLock.release(); } catch (e) { /* ignore */ }
    state.wakeLock = null;
  }
}

/* ------------------------------------------------------------------ navigation */

function startFromHero() {
  if (!state.heroOpen) return;
  state.heroOpen = false;
  const hero = $('heroOverlay');
  if (hero) hero.classList.add('hidden');
  const hud = $('hud');
  if (hud) hud.classList.remove('hidden');
  renderAll();
  updateCurrent();
}

/* ------------------------------------------------------------------ language */

function handleLanguageChange() {
  applyStatic(document);
  syncToggles();
  syncInputs();
  renderHero();
  renderStats();
  renderList();
  updateCurrent();
  renderAll();
  renderCompleteTexts();
  if (state.detailId && $('detailDialog')?.open) {
    const ex = exerciseById(state.detailId);
    if (ex) fillDetail(ex, { t, lang: getLang(), animate: !reducedMotion() });
  }
}

/* ------------------------------------------------------------------ events */

function bindEvents() {
  $('heroStartBtn').addEventListener('click', startFromHero);
  $('heroHelpBtn').addEventListener('click', openHelp);
  $('helpBtn').addEventListener('click', openHelp);
  $('helpClose').addEventListener('click', () => closeDialog($('helpDialog')));
  bindDialogBackdrop($('helpDialog'));

  $('detailClose').addEventListener('click', closeDetail);
  $('detailClose2').addEventListener('click', closeDetail);
  bindDialogBackdrop($('detailDialog'));
  $('detailDialog').addEventListener('close', () => { state.detailId = null; });
  $('openDetailBtn').addEventListener('click', () => {
    const ex = currentEx();
    if (ex) openDetail(ex.id);
  });
  $('detailUse').addEventListener('click', (event) => {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    if (state.running) { closeDetail(); return; }
    const index = state.list.findIndex((ex) => ex.id === id);
    closeDetail();
    if (index >= 0) selectExercise(index);
  });

  $('chipRow').addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    setCategory(chip.dataset.category);
  });
  $('searchInput').addEventListener('input', (event) => setQuery(event.target.value));
  $('exerciseList').addEventListener('click', (event) => {
    const detail = event.target.closest('[data-detail]');
    if (detail) {
      openDetail(detail.dataset.detail);
      return;
    }
    const card = event.target.closest('[data-select]');
    if (card) {
      if (state.running) return;
      const index = state.list.findIndex((ex) => ex.id === card.dataset.select);
      if (index >= 0) selectExercise(index);
    }
  });

  document.querySelectorAll('.step-btn').forEach((button) => {
    button.addEventListener('click', () => stepSetting(button.dataset.key, parseInt(button.dataset.delta, 10)));
  });

  $('btnStart').addEventListener('click', toggle);
  $('btnSkip').addEventListener('click', skip);
  $('btnReset').addEventListener('click', () => resetTimer(true));
  $('btnAgain').addEventListener('click', () => {
    if (!state.list.length) return;
    state.round = 1;
    state.pos = 0;
    state.done.clear();
    updateCurrent();
    resetTimer(false);
    toggle();
  });

  $('toggleSound').addEventListener('click', toggleSound);
  $('toggleVoice').addEventListener('click', toggleVoice);

  document.querySelectorAll('.sheet-tab').forEach((tab) => {
    tab.addEventListener('click', () => setView(tab.dataset.view));
  });

  window.addEventListener('project:langchange', (event) => {
    const next = event && event.detail && event.detail.lang;
    if (next && next !== getLang()) setLang(next);
  });
  onLanguageChange(handleLanguageChange);

  document.addEventListener('pointerdown', () => { if (coach) coach.unlock(); }, { once: true });

  document.addEventListener('keydown', (event) => {
    const tag = (event.target && event.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        toggle();
        break;
      case 'KeyR':
        resetTimer(true);
        break;
      case 'KeyS':
        skip();
        break;
      case 'KeyH':
        event.preventDefault();
        openHelp();
        break;
      case 'ArrowRight':
        if (!state.running && state.list.length) selectExercise(Math.min(state.pos + 1, state.list.length - 1));
        break;
      case 'ArrowLeft':
        if (!state.running && state.list.length) selectExercise(Math.max(state.pos - 1, 0));
        break;
      default:
        break;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.running) wakeLockOn();
  });

  window.addEventListener('resize', () => {
    if (window.matchMedia('(max-width: 860px)').matches) setView(state.view);
  });
}

/* ------------------------------------------------------------------ init */

function init() {
  const loaded = loadSave();
  state.profile = loaded.data;
  initLang();
  applyStatic(document);

  coach = createCoach({
    sound: state.profile.sound,
    voice: state.profile.voice,
    getLang
  });
  confetti = createConfetti($('confettiCanvas'));

  state.list = filterExercises({ category: 'all', query: '' });
  state.category = 'all';
  state.query = '';

  bindEvents();
  renderHero();
  renderStats();
  syncToggles();
  syncInputs();
  renderChips();
  renderList();
  updateCurrent();
  resetTimer(false);

  turntable = initTurntable($('pulseStage'));
  try { glass.enhance($('heroOverlay')); } catch (e) { /* optional */ }

  if (loaded.migrated) {
    setTimeout(() => toast(t('hero.continue'), 'info'), 500);
  }

  window.__PULSE__ = {
    snapshot() {
      const ex = currentEx();
      const next = nextEx();
      return {
        phase: state.phase,
        running: state.running,
        heroOpen: state.heroOpen,
        view: state.view,
        category: state.category,
        query: state.query,
        listLength: state.list.length,
        pos: state.pos,
        round: state.round,
        done: [...state.done],
        currentId: ex ? ex.id : null,
        currentName: ex ? ex.name : null,
        currentGif: $('currentGif') ? $('currentGif').getAttribute('src') : null,
        nextName: next ? next.name : null,
        timeText: $('timerDisplay') ? $('timerDisplay').textContent : null,
        phaseLabel: $('phaseLabel') ? $('phaseLabel').textContent : null,
        progressMeta: $('progressMeta') ? $('progressMeta').textContent : null,
        work: state.profile.work,
        rest: state.profile.rest,
        rounds: state.profile.rounds,
        sound: state.profile.sound,
        voice: state.profile.voice,
        history: { ...state.profile.history },
        detailOpen: !!$('detailDialog')?.open,
        detailId: state.detailId,
        detailTitle: $('detailTitle') ? $('detailTitle').textContent : null,
        helpOpen: !!$('helpDialog')?.open,
        lang: getLang(),
        theme: document.documentElement.getAttribute('data-theme') || null,
        completeVisible: $('completeNote') ? !$('completeNote').hidden : false
      };
    },
    start: toggle,
    pause,
    skip,
    reset: () => resetTimer(false),
    complete: () => { if (state.phase !== 'complete') finish(); },
    hideHero: startFromHero,
    setCategory,
    setQuery,
    selectExercise,
    setView,
    openDetail,
    closeDetail,
    openHelp,
    closeHelp: () => closeDialog($('helpDialog')),
    setSettings,
    step: stepSetting,
    toggleSound,
    toggleVoice
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
