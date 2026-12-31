/* Crochet Studio 3D — controller: guided 3D learn, rhythm practice, storage, i18n, modals */

import { initGlass } from './glass.js';
import {
  applyStatic,
  detectLang,
  getLang,
  initLang,
  localeFor,
  setLang,
  t
} from './i18n.js';
import { STITCHES, TOTAL_STEPS, getStitch } from './stitches.js';
import {
  DIFFS,
  MAX_LEVELS,
  MODES,
  TARGET_PHASE,
  accuracy,
  createGame,
  getDiff,
  getMode,
  multiplier,
  pauseGame,
  resetGame,
  resumeGame,
  setDiff,
  setMode,
  startGame,
  stepGame,
  tap as gameTap
} from './game.js';
import {
  STATE_KEY,
  getBest,
  loadState,
  markProgress,
  masteredCount,
  recordBest,
  resetProgress,
  resetRecords,
  saveState,
  totalStepsDone
} from './storage.js';
import { LearnScene, PracticeScene, webglAvailable } from './renderer3d.js';
import { Practice2D } from './fallback2d.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const ART_DURATION = 1900;
const ART_HOLD = 1100;
const MAX_FLOATS = 6;

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'on') {
      for (const [event, handler] of Object.entries(value)) node.addEventListener(event, handler);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function iconNode(name, className = 'ico') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

const els = {
  app: $('app'),
  soundBtn: $('soundBtn'),
  soundIconUse: $('soundIconUse'),
  settingsBtn: $('settingsBtn'),
  tabLearn: $('tabLearn'),
  tabPractice: $('tabPractice'),
  masteryChip: $('masteryChip'),
  learnView: $('learnView'),
  practiceView: $('practiceView'),
  stitchChips: $('stitchChips'),
  learnCanvas: $('learnCanvas'),
  learnLoading: $('learnLoading'),
  learnFallback: $('learnFallback'),
  learnPreview: $('learnPreview'),
  learnResetView: $('learnResetView'),
  progLabel: $('progLabel'),
  progFill: $('progFill'),
  progPct: $('progPct'),
  scrub: $('scrub'),
  btnPrev: $('btnPrev'),
  btnPlay: $('btnPlay'),
  playIconUse: $('playIconUse'),
  btnReplay: $('btnReplay'),
  btnNext: $('btnNext'),
  stepDots: $('stepDots'),
  stepList: $('stepList'),
  capStep: $('capStep'),
  capStatus: $('capStatus'),
  capTitle: $('capTitle'),
  capDesc: $('capDesc'),
  capBadges: $('capBadges'),
  capTip: $('capTip'),
  capMistake: $('capMistake'),
  modePills: $('modePills'),
  diffPills: $('diffPills'),
  scoreV: $('scoreV'),
  stitchV: $('stitchV'),
  accV: $('accV'),
  bestV: $('bestV'),
  comboV: $('comboV'),
  extraK: $('extraK'),
  extraV: $('extraV'),
  practiceStage: $('practiceStage'),
  practiceCanvas: $('practiceCanvas'),
  practiceFallback: $('practiceFallback'),
  practiceFallbackCanvas: $('practiceFallbackCanvas'),
  practiceLoading: $('practiceLoading'),
  floatLayer: $('floatLayer'),
  ovStart: $('ovStart'),
  ovPause: $('ovPause'),
  ovOver: $('ovOver'),
  btnStart: $('btnStart'),
  btnResume: $('btnResume'),
  btnPauseReset: $('btnPauseReset'),
  btnAgain: $('btnAgain'),
  btnUnravel: $('btnUnravel'),
  overTitle: $('overTitle'),
  overSub: $('overSub'),
  newBest: $('newBest'),
  overStats: $('overStats'),
  toast: $('toast'),
  toastMsg: $('toastMsg'),
  settingsModal: $('settingsModal'),
  soundCheck: $('soundCheck'),
  settingsProgress: $('settingsProgress'),
  resetProgressBtn: $('resetProgressBtn'),
  resetRecordsBtn: $('resetRecordsBtn'),
  settingsDone: $('settingsDone'),
  confirmModal: $('confirmModal'),
  confirmTitle: $('confirmTitle'),
  confirmText: $('confirmText'),
  confirmCancel: $('confirmCancel'),
  confirmOk: $('confirmOk')
};

/* ------------------------------------------------------------------ state */

const loaded = loadState(typeof localStorage !== 'undefined' ? localStorage : null);
let profile = loaded.state;
if (loaded.migratedFrom) saveState(profile);
let view = 'learn';
let manualMode = false;
let activeModal = null;
let modalTrigger = null;
let confirmAction = null;
let toastTimer = 0;
let rafId = 0;
let lastTs = 0;
let prefersReduced = false;
try {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch (err) {
  prefersReduced = false;
}

const learn = {
  cur: 0,
  step: 0,
  playing: false,
  progress: 1,
  animating: false,
  holdTimer: 0
};

let game = createGame('zen', 'normal');
let sessionStartBest = 0;
let sessionWasRecord = false;
let practiceReady = false;
let practiceLoading = false;
let learnScene3d = null;
let practiceScene3d = null;
let fallback2d = null;
let learnFallbackActive = false;
let practiceFallbackActive = false;

/* ------------------------------------------------------------------ formatting & toast */

function fmtInt(value) {
  const num = Math.round(Number(value) || 0);
  try {
    return new Intl.NumberFormat(localeFor(), { maximumFractionDigits: 0 }).format(num);
  } catch (err) {
    return String(num);
  }
}

function showToast(message, duration = 2600) {
  els.toastMsg.textContent = message;
  els.toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-on'), duration);
}

function persist() {
  try {
    saveState(profile, typeof localStorage !== 'undefined' ? localStorage : null);
  } catch (err) { /* ignore */ }
}

/* ------------------------------------------------------------------ audio / preferences */

function applySoundUi() {
  const on = profile.prefs.sound !== false;
  audio.setMuted(!on);
  els.soundBtn.setAttribute('aria-pressed', String(on));
  els.soundIconUse.setAttribute('href', on ? '#i-sound' : '#i-mute');
  els.soundCheck.checked = on;
}

function toggleSound(force) {
  profile = { ...profile, prefs: { ...profile.prefs, sound: force == null ? !profile.prefs.sound : Boolean(force) } };
  persist();
  applySoundUi();
  if (profile.prefs.sound) {
    audio.unlock();
    audio.play('click');
  }
  showToast(t(profile.prefs.sound ? 'toastSoundOn' : 'toastSoundOff'));
}

/* ------------------------------------------------------------------ modals */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(event, container) {
  const items = focusable(container);
  if (!items.length) {
    event.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const current = document.activeElement;
  if (event.shiftKey && (current === first || !container.contains(current))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && current === last) {
    event.preventDefault();
    first.focus();
  }
}

function openModal(modal, trigger) {
  if (!modal) return;
  if (activeModal && activeModal !== modal) closeModal(activeModal, false);
  activeModal = modal;
  modalTrigger = trigger || document.activeElement;
  modal.hidden = false;
  const target = modal.querySelector('.cr-btn--primary, button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

function closeModal(modal = activeModal, restore = true) {
  if (!modal) return;
  modal.hidden = true;
  const wasActive = activeModal === modal;
  if (wasActive) activeModal = null;
  if (wasActive && restore && modalTrigger && document.contains(modalTrigger) && typeof modalTrigger.focus === 'function') {
    const trigger = modalTrigger;
    modalTrigger = null;
    try { trigger.focus(); } catch (err) { /* ignore */ }
  }
}

function openSettings() {
  els.soundCheck.checked = profile.prefs.sound !== false;
  els.settingsProgress.textContent = t('settingsProgress', {
    mastered: masteredCount(profile),
    total: STITCHES.length,
    steps: totalStepsDone(profile)
  });
  openModal(els.settingsModal, els.settingsBtn);
}

function openConfirm(titleKey, textKey, action) {
  if (activeModal) closeModal(activeModal, false);
  els.confirmTitle.textContent = t(titleKey);
  els.confirmText.textContent = t(textKey);
  confirmAction = action;
  openModal(els.confirmModal, document.activeElement);
}

/* ------------------------------------------------------------------ learn view */

function activeStitch() {
  return STITCHES[learn.cur] || STITCHES[0];
}

function updateMasteryChip() {
  els.masteryChip.textContent = t('mastery', { done: masteredCount(profile), total: STITCHES.length });
}

function renderStitchChips() {
  els.stitchChips.replaceChildren();
  STITCHES.forEach((stitch, index) => {
    const done = (profile.progress[stitch.id] || 0) >= stitch.steps.length;
    const btn = h('button', {
      class: 'cr-chip' + (index === learn.cur ? ' is-on' : ''),
      type: 'button',
      'aria-pressed': String(index === learn.cur),
      dataset: { stitch: stitch.id }
    }, [
      h('span', { class: 'cr-chip__dot', style: `background:${stitch.color}` }),
      h('span', { text: t(stitch.key) }),
      done ? h('span', { class: 'cr-chip__done' }, [iconNode('check')]) : null
    ]);
    btn.addEventListener('click', () => selectStitch(index));
    els.stitchChips.appendChild(btn);
  });
  updateMasteryChip();
}

function renderStepDots() {
  const stitch = activeStitch();
  els.stepDots.replaceChildren();
  stitch.steps.forEach((_, index) => {
    const dot = h('button', {
      class: 'cr-dot' + (index === learn.step ? ' is-on' : ''),
      type: 'button',
      'aria-label': t('goStepAria', { n: index + 1, title: t(stitch.steps[index].titleKey) }),
      'aria-current': index === learn.step ? 'step' : false
    });
    dot.addEventListener('click', () => goStep(index));
    els.stepDots.appendChild(dot);
  });
}

function renderStepList() {
  const stitch = activeStitch();
  els.stepList.replaceChildren();
  stitch.steps.forEach((step, index) => {
    const li = h('li', {}, [
      h('button', {
        class: 'cr-stepbtn' + (index === learn.step ? ' is-on' : ''),
        type: 'button',
        'aria-current': index === learn.step ? 'step' : false
      }, [
        h('span', { class: 'num', text: String(index + 1) }),
        h('span', { text: t(step.titleKey) })
      ])
    ]);
    li.querySelector('button').addEventListener('click', () => goStep(index));
    els.stepList.appendChild(li);
  });
}

function updateLearnProgressUi() {
  const stitch = activeStitch();
  const total = stitch.steps.length;
  const pct = Math.round(clamp(learn.progress, 0, 1) * 100);
  els.progLabel.textContent = t('stepLabel', { n: learn.step + 1, total });
  els.progFill.style.width = `${pct}%`;
  els.progPct.textContent = `${pct}%`;
  els.scrub.value = String(pct);
  const playing = learn.playing;
  els.playIconUse.setAttribute('href', playing ? '#i-pause' : '#i-play');
  els.btnPlay.setAttribute('aria-label', t(playing ? 'pauseSteps' : 'playSteps'));
  els.btnPlay.title = t(playing ? 'pauseSteps' : 'playSteps');
  els.btnPrev.disabled = learn.step === 0;
  els.btnNext.disabled = learn.step === total - 1;
  Array.from(els.stepDots.children).forEach((dot, index) => {
    dot.classList.toggle('is-on', index === learn.step);
    if (index === learn.step) dot.setAttribute('aria-current', 'step');
    else dot.removeAttribute('aria-current');
  });
  Array.from(els.stepList.querySelectorAll('.cr-stepbtn')).forEach((btn, index) => {
    btn.classList.toggle('is-on', index === learn.step);
    if (index === learn.step) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  });
}

function renderLearn() {
  const stitch = activeStitch();
  const step = stitch.steps[learn.step];
  const done = profile.progress[stitch.id] || 0;
  const mastered = done >= stitch.steps.length;
  // stitch chips active state
  Array.from(els.stitchChips.children).forEach((chip, index) => {
    chip.classList.toggle('is-on', index === learn.cur);
    chip.setAttribute('aria-pressed', String(index === learn.cur));
  });
  els.capStep.textContent = t('stepLabel', { n: learn.step + 1, total: stitch.steps.length });
  els.capStatus.textContent = t(mastered ? 'mastered' : done > 0 ? 'inProgress' : 'notStarted');
  els.capStatus.className = `cr-badge${mastered ? ' is-done' : ''}`;
  els.capTitle.textContent = t(step.titleKey);
  els.capDesc.textContent = t(step.descKey);
  els.capTip.textContent = t(stitch.tipKey);
  els.capMistake.textContent = t(stitch.mistakeKey);
  els.capBadges.replaceChildren(
    h('span', { class: 'cr-badge', text: `${t('levelLabel')} ${'★'.repeat(stitch.lvl)}${'☆'.repeat(Math.max(0, 4 - stitch.lvl))}` }),
    h('span', { class: 'cr-badge' }, [h('b', { text: `${t('usLabel')}: ` }), t(stitch.usKey)]),
    h('span', { class: 'cr-badge' }, [h('b', { text: `${t('ukLabel')}: ` }), t(stitch.ukKey)]),
    h('span', { class: 'cr-badge', text: t('stepsLabel', { n: done, total: stitch.steps.length }) })
  );
  els.learnPreview.src = stitch.preview;
  els.learnPreview.alt = t('previewAlt', { name: t(stitch.key) });
  renderStepDots();
  renderStepList();
  updateLearnProgressUi();
  updateMasteryChip();
}

function markLearnProgress() {
  const stitch = activeStitch();
  const result = markProgress(profile, stitch.id, learn.step + 1);
  if (result.updated) {
    profile = result.state;
    persist();
    renderStitchChips();
    updateMasteryChip();
  }
}

function applyStep(animate) {
  learn.holdTimer = 0;
  learn.progress = animate && !prefersReduced ? 0 : 1;
  learn.animating = Boolean(animate && !prefersReduced);
  markLearnProgress();
  renderLearn();
  renderLearnFrame(0, true);
}

function selectStitch(index) {
  stopPlay();
  learn.cur = clamp(Number(index) || 0, 0, STITCHES.length - 1);
  learn.step = 0;
  audio.play('click');
  applyStep(true);
}

function goStep(index) {
  stopPlay();
  const stitch = activeStitch();
  const next = clamp(Number(index) || 0, 0, stitch.steps.length - 1);
  if (next === learn.step && learn.progress < 1) {
    // rewind current step
  }
  learn.step = next;
  audio.play('step');
  applyStep(true);
}

function goStepPlay(index) {
  const stitch = activeStitch();
  learn.step = clamp(Number(index) || 0, 0, stitch.steps.length - 1);
  if (prefersReduced) audio.play('step');
  applyStep(!prefersReduced);
}

function prevStepManual() {
  if (learn.step <= 0) return;
  stopPlay();
  learn.step -= 1;
  audio.play('step');
  applyStep(true);
}

function nextStepManual() {
  const stitch = activeStitch();
  if (learn.step >= stitch.steps.length - 1) {
    markLearnProgress();
    renderLearn();
    return;
  }
  stopPlay();
  learn.step += 1;
  audio.play('step');
  applyStep(true);
}

function replayStep() {
  stopPlay();
  audio.play('click');
  applyStep(true);
}

function stopPlay() {
  learn.playing = false;
  learn.holdTimer = 0;
  updateLearnProgressUi();
}

function startPlay() {
  const stitch = activeStitch();
  learn.playing = true;
  learn.holdTimer = 0;
  if (learn.progress >= 1) {
    // Play the current step from the start, then keep advancing until the last one.
    goStepPlay(clamp(learn.step, 0, stitch.steps.length - 1));
  } else {
    learn.animating = !prefersReduced;
  }
  updateLearnProgressUi();
}

function togglePlay() {
  if (learn.playing) stopPlay();
  else startPlay();
}

function stepLearn(dt) {
  if (view !== 'learn') return;
  let uiChanged = false;
  if (learn.animating) {
    learn.progress = Math.min(1, learn.progress + (dt * 1000) / ART_DURATION);
    if (learn.progress >= 1) {
      learn.progress = 1;
      learn.animating = false;
      learn.holdTimer = 0;
    }
    uiChanged = true;
  } else if (learn.playing) {
    learn.holdTimer += dt;
    if (learn.holdTimer >= ART_HOLD / 1000) {
      const stitch = activeStitch();
      if (learn.step < stitch.steps.length - 1) {
        goStepPlay(learn.step + 1);
        uiChanged = false;
      } else {
        stopPlay();
        uiChanged = true;
      }
    }
  }
  if (uiChanged) updateLearnProgressUi();
}

function renderLearnFrame(dt, draw = true) {
  if (view !== 'learn') return;
  if (learnScene3d && learnScene3d.loaded) {
    const stitch = activeStitch();
    learnScene3d.showStep(stitch.id, learn.step, learn.progress);
    if (draw) learnScene3d.render(dt);
  }
}

async function initLearnScene() {
  if (!webglAvailable()) {
    learnFallbackActive = true;
    els.learnLoading.hidden = true;
    els.learnFallback.hidden = false;
    els.learnCanvas.hidden = true;
    els.learnResetView.hidden = true;
    return;
  }
  try {
    learnScene3d = new LearnScene(els.learnCanvas, { reducedMotion: prefersReduced });
    const ok = await learnScene3d.init();
    if (!ok) throw new Error('renderer');
    await learnScene3d.load();
    learnFallbackActive = false;
    els.learnLoading.hidden = true;
    els.learnFallback.hidden = true;
    els.learnCanvas.hidden = false;
    els.learnResetView.hidden = false;
    renderLearnFrame(0, true);
  } catch (err) {
    if (learnScene3d) {
      try { learnScene3d.dispose(); } catch (e) { /* ignore */ }
      learnScene3d = null;
    }
    learnFallbackActive = true;
    els.learnLoading.hidden = true;
    els.learnFallback.hidden = false;
    els.learnCanvas.hidden = true;
    els.learnResetView.hidden = true;
  }
}

/* ------------------------------------------------------------------ practice view */

function currentBest() {
  return getBest(profile, game.mode, game.diff);
}

function renderSetup() {
  els.modePills.replaceChildren();
  for (const mode of MODES) {
    const btn = h('button', {
      class: 'cr-pill' + (game.mode === mode.id ? ' is-on' : ''),
      type: 'button',
      'aria-pressed': String(game.mode === mode.id),
      dataset: { mode: mode.id }
    }, [t(mode.key), h('small', { text: t(mode.subKey) })]);
    btn.addEventListener('click', () => changeMode(mode.id));
    els.modePills.appendChild(btn);
  }
  els.diffPills.replaceChildren();
  for (const diff of DIFFS) {
    const btn = h('button', {
      class: 'cr-pill' + (game.diff === diff.id ? ' is-on' : ''),
      type: 'button',
      'aria-pressed': String(game.diff === diff.id),
      dataset: { diff: diff.id },
      text: t(diff.key)
    });
    btn.addEventListener('click', () => changeDiff(diff.id));
    els.diffPills.appendChild(btn);
  }
}

function changeMode(mode) {
  if (game.mode === mode && game.status === 'idle') return;
  if (game.status === 'running') pauseGame(game);
  setMode(game, mode);
  afterGameReset();
  showToast(t('toastModeChanged'));
}

function changeDiff(diff) {
  if (game.diff === diff && game.status === 'idle') return;
  if (game.status === 'running') pauseGame(game);
  setDiff(game, diff);
  afterGameReset();
}

function afterGameReset() {
  sessionStartBest = currentBest();
  sessionWasRecord = false;
  renderSetup();
  renderHud();
  showOverlay('start');
  syncPracticeScene();
}

function renderHud() {
  els.scoreV.textContent = fmtInt(game.score);
  els.stitchV.textContent = String(game.stitches);
  els.accV.textContent = game.stitches ? `${accuracy(game)}%` : '—';
  els.bestV.textContent = fmtInt(Math.max(currentBest(), game.score));
  els.comboV.textContent = t('comboValue', { n: multiplier(game) });
  if (game.mode === 'timed') {
    els.extraK.textContent = t('hudTime');
    els.extraV.textContent = t('hudTimeValue', { n: Math.ceil(game.timeLeft) });
  } else if (game.mode === 'levels') {
    els.extraK.textContent = t('hudLevel');
    els.extraV.textContent = t('hudLevelValue', {
      level: Math.min(game.level, MAX_LEVELS),
      done: Math.min(game.levelHits, game.levelGoal),
      goal: game.levelGoal
    });
  } else {
    els.extraK.textContent = t('hudMode');
    els.extraV.textContent = t('hudZen');
  }
  els.app.dataset.status = game.status;
}

function showOverlay(which) {
  els.ovStart.hidden = which !== 'start';
  els.ovPause.hidden = which !== 'pause';
  els.ovOver.hidden = which !== 'over';
}

function renderOverOverlay() {
  const won = Boolean(game.won);
  els.overTitle.textContent = t(won && game.mode === 'levels' ? 'ovOverTitleWin' : 'ovOverTitle');
  let subKey = 'ovOverSubZen';
  if (game.mode === 'timed') subKey = 'ovOverSubTimed';
  else if (game.mode === 'levels') subKey = won ? 'ovOverSubLevels' : 'ovOverSubLevelsLost';
  els.overSub.textContent = t(subKey);
  els.newBest.hidden = !sessionWasRecord;
  els.newBest.textContent = t('newBest');
  const stats = [
    [t('statScore'), fmtInt(game.score)],
    [t('statStitches'), String(game.stitches)],
    [t('statAccuracy'), `${accuracy(game)}%`],
    [t('statCombo'), `×${Math.max(1, multiplier({ combo: game.maxCombo }))}`]
  ];
  els.overStats.replaceChildren(...stats.map(([label, value]) => h('div', {}, [h('b', { text: value }), h('span', { text: label })])));
}

function persistBest() {
  const current = currentBest();
  if (game.score > current) {
    const result = recordBest(profile, game.mode, game.diff, game.score);
    if (result.record) {
      profile = result.state;
      persist();
    }
  }
  if (game.score > sessionStartBest && game.score > 0) sessionWasRecord = true;
}

function spawnFloat(text, tone = '') {
  while (els.floatLayer.children.length >= MAX_FLOATS) els.floatLayer.firstChild.remove();
  const left = 66 + Math.random() * 14;
  const top = 42 + Math.random() * 10;
  const node = h('span', { class: `cr-float${tone ? ` is-${tone}` : ''}`, text, style: `left:${left.toFixed(1)}%;top:${top.toFixed(1)}%` });
  els.floatLayer.appendChild(node);
  setTimeout(() => node.remove(), 900);
}

function processEvents(events) {
  for (const ev of events) {
    if (ev.type === 'start') {
      audio.play('start');
    } else if (ev.type === 'pause') {
      audio.play('pause');
    } else if (ev.type === 'resume') {
      audio.play('resume');
    } else if (ev.type === 'hit') {
      if (practiceScene3d) practiceScene3d.flash();
      if (ev.grade === 'perfect') {
        audio.play('perfect');
        spawnFloat(t('floatPerfect', { points: ev.points }), '');
      } else {
        audio.play('good');
        spawnFloat(t('floatGood', { points: ev.points }), 'good');
      }
      if (ev.combo >= 5 && ev.combo % 5 === 0) {
        audio.play('click');
        spawnFloat(t('comboMilestone', { n: ev.multiplier }), 'gold');
      }
    } else if (ev.type === 'miss') {
      audio.play('miss');
      spawnFloat(t(ev.reason === 'slow' ? 'floatSlow' : 'floatMiss'), 'miss');
    } else if (ev.type === 'levelup') {
      audio.play('levelup');
      spawnFloat(t('floatLevel', { level: ev.level }), 'gold');
    } else if (ev.type === 'gameover') {
      handleGameOver(ev);
    }
  }
}

function handleGameOver(ev) {
  persistBest();
  renderHud();
  renderOverOverlay();
  showOverlay('over');
  syncPracticeScene();
  audio.play(ev.won ? 'win' : 'gameover');
}

function startPractice() {
  if (view !== 'practice') setView('practice');
  audio.unlock();
  sessionStartBest = currentBest();
  sessionWasRecord = false;
  const events = startGame(game);
  processEvents(events);
  showOverlay(null);
  renderHud();
  syncPracticeScene();
  ensurePracticeScene();
  try { els.practiceCanvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
}

function pausePractice(show = true) {
  const events = pauseGame(game);
  if (!events.length) return;
  processEvents(events);
  if (show) showOverlay('pause');
  renderHud();
  syncPracticeScene();
}

function resumePractice() {
  const events = resumeGame(game);
  if (!events.length) return;
  processEvents(events);
  showOverlay(null);
  renderHud();
  syncPracticeScene();
  try { els.practiceCanvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
}

function unravelPractice() {
  resetGame(game);
  afterGameReset();
  audio.play('reset');
}

function tapPractice() {
  if (game.status !== 'running') return [];
  audio.unlock();
  const events = gameTap(game);
  // Avoid stacking a "Wait…" float on every touch while the cycle is already hit.
  if (events.length && events[0].type === 'wait') {
    spawnFloat(t('floatWait'), 'miss');
    return events;
  }
  processEvents(events);
  persistBest();
  renderHud();
  syncPracticeScene();
  return events;
}

function stepPractice(dt) {
  if (view !== 'practice' || game.status !== 'running') return;
  const events = stepGame(game, dt * 1000);
  if (events.length) {
    processEvents(events);
    persistBest();
    renderHud();
    syncPracticeScene();
  }
}

function syncPracticeScene() {
  if (practiceScene3d && practiceScene3d.loaded) practiceScene3d.update(game);
  else if (fallback2d && view === 'practice') fallback2d.draw(game, 0);
}

function renderPractice(dt, draw = true) {
  if (view !== 'practice') return;
  if (practiceScene3d && practiceScene3d.loaded) {
    practiceScene3d.update(game);
    if (draw) practiceScene3d.render(dt);
  } else if (fallback2d) {
    if (draw) fallback2d.draw(game, dt);
  }
}

function showPracticeFallback() {
  practiceFallbackActive = true;
  els.practiceLoading.hidden = true;
  els.practiceFallback.hidden = false;
  els.practiceCanvas.hidden = true;
  if (!fallback2d) {
    fallback2d = new Practice2D(els.practiceFallbackCanvas);
    fallback2d.init();
  }
  renderPractice(0, true);
}

async function ensurePracticeScene() {
  if (practiceReady || practiceLoading) return;
  practiceLoading = true;
  if (!webglAvailable()) {
    practiceLoading = false;
    practiceReady = true;
    showPracticeFallback();
    return;
  }
  els.practiceLoading.hidden = false;
  els.practiceFallback.hidden = true;
  try {
    practiceScene3d = new PracticeScene(els.practiceCanvas, { reducedMotion: prefersReduced });
    const ok = await practiceScene3d.init();
    if (!ok) throw new Error('renderer');
    await practiceScene3d.load();
    practiceReady = true;
    practiceFallbackActive = false;
    els.practiceLoading.hidden = true;
    els.practiceCanvas.hidden = false;
    practiceScene3d.update(game);
    practiceScene3d.render(0);
  } catch (err) {
    if (practiceScene3d) {
      try { practiceScene3d.dispose(); } catch (e) { /* ignore */ }
      practiceScene3d = null;
    }
    practiceReady = true;
    showPracticeFallback();
  } finally {
    practiceLoading = false;
  }
}

/* ------------------------------------------------------------------ tabs & loop */

function setView(next) {
  const target = next === 'practice' ? 'practice' : 'learn';
  if (view === 'practice' && target === 'learn' && game.status === 'running') pausePractice(true);
  view = target;
  els.app.dataset.view = view;
  const learnActive = view === 'learn';
  els.learnView.hidden = !learnActive;
  els.practiceView.hidden = learnActive;
  els.tabLearn.classList.toggle('is-on', learnActive);
  els.tabPractice.classList.toggle('is-on', !learnActive);
  els.tabLearn.setAttribute('aria-selected', String(learnActive));
  els.tabPractice.setAttribute('aria-selected', String(!learnActive));
  if (learnActive) {
    stopPlay();
    renderLearn();
    renderLearnFrame(0, true);
  } else {
    ensurePracticeScene();
    renderSetup();
    renderHud();
    renderPractice(0, true);
  }
}

function stepLearnOrPractice(dt) {
  if (view === 'learn') stepLearn(dt);
  else stepPractice(dt);
}

function renderActive(dt, draw = true) {
  if (view === 'learn') renderLearnFrame(dt, draw);
  else renderPractice(dt, draw);
}

function frame(ts) {
  rafId = requestAnimationFrame(frame);
  if (manualMode) return;
  const dt = lastTs ? Math.min(0.06, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
  lastTs = ts;
  stepLearnOrPractice(dt);
  if (!document.hidden) renderActive(dt, true);
}

/* ------------------------------------------------------------------ events */

function isFormTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable;
}

function isButtonTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'BUTTON' || tag === 'A';
}

function bindEvents() {
  els.soundBtn.addEventListener('click', () => toggleSound());
  els.settingsBtn.addEventListener('click', openSettings);

  els.tabLearn.addEventListener('click', () => { audio.play('click'); setView('learn'); });
  els.tabPractice.addEventListener('click', () => { audio.play('click'); setView('practice'); });
  const tablist = els.tabLearn.parentElement;
  tablist.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    if (isFormTarget(ev.target)) return;
    ev.preventDefault();
    const next = view === 'learn' ? 'practice' : 'learn';
    setView(next);
    (next === 'learn' ? els.tabLearn : els.tabPractice).focus();
  });

  // Learn controls.
  els.btnPrev.addEventListener('click', prevStepManual);
  els.btnNext.addEventListener('click', nextStepManual);
  els.btnPlay.addEventListener('click', togglePlay);
  els.btnReplay.addEventListener('click', replayStep);
  els.scrub.addEventListener('input', () => {
    const value = Number(els.scrub.value);
    stopPlay();
    learn.animating = false;
    learn.progress = clamp(value / 100, 0, 1);
    learn.holdTimer = 0;
    updateLearnProgressUi();
    renderLearnFrame(0, true);
  });
  els.learnResetView.addEventListener('click', () => {
    if (learnScene3d) learnScene3d.resetView();
  });

  // Practice controls.
  els.btnStart.addEventListener('click', startPractice);
  els.btnResume.addEventListener('click', resumePractice);
  els.btnPauseReset.addEventListener('click', unravelPractice);
  els.btnAgain.addEventListener('click', () => { resetGame(game); startPractice(); });
  els.btnUnravel.addEventListener('click', unravelPractice);
  const onPracticePointer = (ev) => {
    ev.preventDefault();
    if (game.status === 'running') tapPractice();
  };
  els.practiceCanvas.addEventListener('pointerdown', onPracticePointer, { passive: false });
  els.practiceFallbackCanvas.addEventListener('pointerdown', onPracticePointer, { passive: false });

  // Settings.
  els.soundCheck.addEventListener('change', () => toggleSound(els.soundCheck.checked));
  els.settingsDone.addEventListener('click', () => closeModal(els.settingsModal));
  els.resetProgressBtn.addEventListener('click', () => {
    openConfirm('confirmResetProgress', 'confirmResetProgressText', () => {
      profile = resetProgress(profile);
      persist();
      renderStitchChips();
      renderLearn();
      renderLearnFrame(0, true);
      showToast(t('toastProgressReset'));
    });
  });
  els.resetRecordsBtn.addEventListener('click', () => {
    openConfirm('confirmResetRecords', 'confirmResetRecordsText', () => {
      profile = resetRecords(profile);
      persist();
      sessionStartBest = 0;
      sessionWasRecord = false;
      renderSetup();
      renderHud();
      if (!els.ovOver.hidden) renderOverOverlay();
      showToast(t('toastRecordsReset'));
    });
  });

  // Confirm.
  els.confirmCancel.addEventListener('click', () => closeModal(els.confirmModal));
  els.confirmOk.addEventListener('click', () => {
    const action = confirmAction;
    confirmAction = null;
    closeModal(els.confirmModal, false);
    if (action) action();
  });

  // Modals generic.
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.cr-modal');
      if (modal) closeModal(modal);
    });
  });
  document.querySelectorAll('.cr-modal').forEach((modal) => {
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeModal(modal);
    });
  });

  // Global keyboard.
  document.addEventListener('keydown', (ev) => {
    if (activeModal) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeModal(activeModal);
        return;
      }
      if (ev.key === 'Tab') {
        const box = activeModal.querySelector('.cr-modal__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    if (isFormTarget(ev.target)) return;
    if (view === 'learn') {
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); prevStepManual(); return; }
      if (ev.key === 'ArrowRight') { ev.preventDefault(); nextStepManual(); return; }
      if (ev.code === 'Space' && !isButtonTarget(ev.target)) {
        ev.preventDefault();
        togglePlay();
      }
      return;
    }
    if (view === 'practice') {
      if (ev.code === 'Space' && !isButtonTarget(ev.target)) {
        ev.preventDefault();
        if (game.status === 'running') tapPractice();
        else if (game.status === 'idle' || game.status === 'over') {
          if (game.status === 'over') resetGame(game);
          startPractice();
        } else if (game.status === 'paused') resumePractice();
        return;
      }
      if (ev.code === 'KeyP') {
        if (game.status === 'running') pausePractice(true);
        else if (game.status === 'paused') resumePractice();
      }
      if (ev.key === 'Escape' && game.status === 'paused') resumePractice();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && view === 'practice' && game.status === 'running') pausePractice(true);
  });

  window.addEventListener('resize', () => {
    if (view === 'practice' && fallback2d) fallback2d.resize();
  });

  window.addEventListener('pagehide', () => {
    audio.close();
    if (learnScene3d) learnScene3d.dispose();
    if (practiceScene3d) practiceScene3d.dispose();
    if (fallback2d) fallback2d.dispose();
  });
}

/* ------------------------------------------------------------------ language */

function refreshLanguage() {
  renderStitchChips();
  renderLearn();
  renderLearnFrame(0, true);
  renderSetup();
  renderHud();
  if (!els.ovOver.hidden) renderOverOverlay();
  if (!els.settingsModal.hidden) {
    els.settingsProgress.textContent = t('settingsProgress', {
      mastered: masteredCount(profile),
      total: STITCHES.length,
      steps: totalStepsDone(profile)
    });
  }
  if (activeModal === els.confirmModal) {
    // Keep the confirmation copy in sync while it is open.
    if (confirmAction) {
      // Copy was derived from the buttons; re-open is not needed for tests.
    }
  }
}

/* ------------------------------------------------------------------ init */

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);
  applySoundUi();
  renderStitchChips();
  applyStep(false);
  renderSetup();
  sessionStartBest = currentBest();
  renderHud();
  showOverlay('start');
  bindEvents();
  initGlass(document);
  if (typeof window.matchMedia === 'function') {
    try {
      window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (ev) => {
        prefersReduced = ev.matches;
        if (learnScene3d) learnScene3d.setReducedMotion(prefersReduced);
        if (practiceScene3d) practiceScene3d.setReducedMotion(prefersReduced);
      });
    } catch (err) { /* ignore */ }
  }
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang && lang !== getLang()) {
      // setLang applies static copy and emits cr:langchange (which refreshes dynamic UI).
      setLang(lang);
      return;
    }
    applyStatic(document);
    refreshLanguage();
  });
  window.addEventListener('cr:langchange', () => {
    refreshLanguage();
  });

  window.__CROQUET__ = {
    state: () => ({
      profile,
      view,
      learn: { ...learn, stitch: activeStitch().id },
      game: { ...game, fabric: game.fabric.slice() }
    }),
    storage: () => profile,
    stitches: STITCHES,
    game: () => game,
    setView,
    selectStitch,
    goStep,
    prevStep: prevStepManual,
    nextStep: nextStepManual,
    togglePlay,
    replayStep,
    setLearnProgress: (p) => {
      stopPlay();
      learn.animating = false;
      learn.progress = clamp(Number(p) || 0, 0, 1);
      updateLearnProgressUi();
      renderLearnFrame(0, false);
    },
    startPractice,
    pausePractice,
    resumePractice,
    unravelPractice,
    tapPractice,
    setPhase: (phase) => {
      game.phase = clamp(Number(phase) || 0, 0, 1);
      renderHud();
      syncPracticeScene();
      renderPractice(0, false);
    },
    tick: (dt = 1 / 60, draw = true) => {
      stepLearnOrPractice(dt);
      renderActive(dt, draw);
    },
    setManual: (value) => {
      manualMode = Boolean(value);
      lastTs = 0;
    },
    sceneDebug: () => ({
      webgl: webglAvailable(),
      learnFallback: learnFallbackActive,
      practiceFallback: practiceFallbackActive,
      learn: learnScene3d ? learnScene3d.debugInfo() : null,
      practice: practiceScene3d ? practiceScene3d.debugInfo() : null,
      fallback2d: fallback2d ? fallback2d.debugInfo() : null
    }),
    constants: { TARGET_PHASE, ART_DURATION, ART_HOLD }
  };

  initLearnScene();
  rafId = requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
