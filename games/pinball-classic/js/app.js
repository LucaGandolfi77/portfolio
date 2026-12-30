/* Pinball Classic 3D — UI, table selection, input, audio and game loop */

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
import {
  TABLES,
  TABLE_H,
  getTable
} from './tables.js';
import {
  actionMove,
  canFireCannon,
  createSession,
  drainFx,
  fireCannon,
  getHud,
  launch,
  nudgeSession,
  pauseSession,
  resumeSession,
  startSession,
  updateSession
} from './rules.js';
import { releaseCapturedBall, spawnBall } from './physics.js';
import { PinballRenderer, webglAvailable } from './renderer3d.js';
import { audio } from './audio.js';
import {
  CAMERAS,
  QUALITIES,
  loadPrefs,
  loadProfile,
  recordCircuit,
  recordScore,
  savePrefs,
  saveProfile
} from './storage.js';

const $ = (id) => document.getElementById(id);

const els = {
  app: $('app'),
  selectView: $('selectView'),
  gameView: $('gameView'),
  soundBtn: $('soundBtn'),
  previewCanvas: $('previewCanvas'),
  previewLoading: $('previewLoading'),
  previewFallback: $('previewFallback'),
  previewDifficulty: $('previewDifficulty'),
  previewBest: $('previewBest'),
  tableName: $('tableName'),
  tableTagline: $('tableTagline'),
  tableMoveName: $('tableMoveName'),
  tableMoveDesc: $('tableMoveDesc'),
  moveIconUse: $('moveIconUse'),
  tableMissions: $('tableMissions'),
  tableList: $('tableList'),
  playBtn: $('playBtn'),
  circuitBtn: $('circuitBtn'),
  rulesBtn: $('rulesBtn'),
  hudScore: $('hudScore'),
  hudMultiplier: $('hudMultiplier'),
  hudBalls: $('hudBalls'),
  hudBallSave: $('hudBallSave'),
  hudWidget: $('hudWidget'),
  pauseBtn: $('pauseBtn'),
  gameRulesBtn: $('gameRulesBtn'),
  changeTableBtn: $('changeTableBtn'),
  gameCanvas: $('gameCanvas'),
  gameLoading: $('gameLoading'),
  gameFallback: $('gameFallback'),
  banner: $('banner'),
  floats: $('floats'),
  tableBadge: $('tableBadge'),
  launchHint: $('launchHint'),
  flipL: $('flipL'),
  flipR: $('flipR'),
  launchBtn: $('launchBtn'),
  launchBtnLabel: $('launchBtnLabel'),
  launchFill: $('launchFill'),
  launchIconUse: $('launchIconUse'),
  moveBtn: $('moveBtn'),
  moveBtnLabel: $('moveBtnLabel'),
  movePips: $('movePips'),
  nudgeBtn: $('nudgeBtn'),
  pauseModal: $('pauseModal'),
  resumeBtn: $('resumeBtn'),
  restartBtn: $('restartBtn'),
  pauseChangeTable: $('pauseChangeTable'),
  qualitySelect: $('qualitySelect'),
  cameraSelect: $('cameraSelect'),
  soundCheck: $('soundCheck'),
  motionCheck: $('motionCheck'),
  rulesModal: $('rulesModal'),
  rulesTitle: $('rulesTitle'),
  rulesBody: $('rulesBody'),
  gameOverModal: $('gameOverModal'),
  gameOverEyebrow: $('gameOverEyebrow'),
  gameOverTitle: $('gameOverTitle'),
  newRecordBadge: $('newRecordBadge'),
  finalScore: $('finalScore'),
  gameOverMissions: $('gameOverMissions'),
  playAgainBtn: $('playAgainBtn'),
  gameOverTablesBtn: $('gameOverTablesBtn'),
  circuitModal: $('circuitModal'),
  circuitList: $('circuitList'),
  circuitStartBtn: $('circuitStartBtn'),
  toast: $('toast'),
  toastMsg: $('toastMsg')
};

const MOVE_ICONS = { orbital: 'orbit', clockwork: 'clock', abyssal: 'waves', vinyl: 'record' };
const MOVE_FX_KEYS = {
  orbital: 'overdriveRemaining',
  clockwork: 'timeDilationRemaining',
  abyssal: 'surgeRemaining',
  vinyl: 'scratchRemaining'
};
const MODALS = ['pauseModal', 'rulesModal', 'gameOverModal', 'circuitModal'];

let prefs = loadPrefs();
let profile = loadProfile();
let selectedId = TABLES[0].id;
let currentTableId = TABLES[0].id;
let view = 'select';
let session = null;
let previewRenderer = null;
let previewToken = 0;
let gameRenderer = null;
let rafId = 0;
let lastTs = 0;
let gameOverShown = false;
let pendingNextTable = null;
let circuit = null;
let activeModal = null;
let modalTrigger = null;
let rulesTable = null;
let resumeAfterRules = false;
let bannerTimer = 0;
let toastTimer = 0;
let launchHeld = false;
let launchCharge = 0;
let manualMode = false;
let hudSignature = '';
let widgetEls = [];
let lastGameOverData = null;
const input = { left: false, right: false };

/* ------------------------------------------------------------------ helpers */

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
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

function tableName(table) {
  return getLang() === 'it' && table.nameIt ? table.nameIt : table.name;
}

function formatScore(value) {
  try {
    return new Intl.NumberFormat(localeFor()).format(Math.max(0, Math.trunc(Number(value) || 0)));
  } catch (err) {
    return String(Math.trunc(Number(value) || 0));
  }
}

function tableProfile(tableId) {
  return profile.tables[tableId] || { best: 0, plays: 0, top: [], missions: {} };
}

function showToast(message) {
  els.toastMsg.textContent = message;
  els.toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-on'), 2300);
}

function showBanner(key, tone = 'info', vars) {
  const translatedVars = { ...(vars || {}) };
  if (translatedVars.name) translatedVars.name = t(translatedVars.name);
  els.banner.textContent = t(key, translatedVars);
  els.banner.dataset.tone = tone || 'info';
  els.banner.hidden = false;
  els.banner.classList.add('is-on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    els.banner.classList.remove('is-on');
    bannerTimer = setTimeout(() => { els.banner.hidden = true; }, 220);
  }, 1450);
}

function spawnFloat(x, y, text, tone = 'gold') {
  const pctX = Math.max(6, Math.min(94, (x / 100) * 100));
  const pctY = Math.max(6, Math.min(92, (y / TABLE_H) * 100));
  const el = h('span', { class: `pc-float pc-float--${tone}`, text, style: `left:${pctX}%;top:${pctY}%` });
  els.floats.appendChild(el);
  setTimeout(() => el.remove(), 820);
}

/* ------------------------------------------------------------------ preview / select UI */

function updateSoundUi() {
  els.soundBtn.setAttribute('aria-pressed', String(prefs.sound));
  els.soundBtn.setAttribute('aria-label', t('soundLabel'));
  els.soundBtn.title = t('soundLabel');
  els.soundBtn.replaceChildren(iconNode(prefs.sound ? 'sound' : 'mute'));
  if (els.soundCheck) els.soundCheck.checked = prefs.sound;
}

function applyPrefs() {
  audio.setMuted(!prefs.sound);
  updateSoundUi();
  if (els.qualitySelect) els.qualitySelect.value = prefs.quality;
  if (els.cameraSelect) els.cameraSelect.value = prefs.camera;
  if (els.motionCheck) els.motionCheck.checked = prefs.reducedMotion;
  if (previewRenderer) {
    previewRenderer.setQuality(prefs.quality);
    previewRenderer.setReducedMotion(prefs.reducedMotion);
  }
  if (gameRenderer) {
    gameRenderer.setQuality(prefs.quality);
    gameRenderer.setCameraMode(prefs.camera);
    gameRenderer.setReducedMotion(prefs.reducedMotion);
  }
  document.documentElement.classList.toggle('reduce-motion', prefs.reducedMotion);
}

function renderTableList() {
  const fragment = document.createDocumentFragment();
  for (const table of TABLES) {
    const saved = tableProfile(table.id);
    const card = h('button', {
      class: 'pc-table-card',
      type: 'button',
      'aria-pressed': String(table.id === selectedId),
      style: `--card-accent:${table.accent}`,
      dataset: { table: table.id }
    }, [
      h('img', { src: table.preview, alt: '', loading: 'lazy', width: 54, height: 58 }),
      h('span', { class: 'pc-table-card__text' }, [
        h('strong', { text: tableName(table) }),
        h('small', { text: saved.best > 0 ? formatScore(saved.best) : t('bestScore') })
      ])
    ]);
    card.addEventListener('click', () => selectTable(table.id));
    fragment.appendChild(card);
  }
  els.tableList.replaceChildren(fragment);
}

function renderMissionsList(container, table, saved) {
  container.replaceChildren();
  for (const mission of table.missions) {
    const done = Boolean(saved && saved.missions && saved.missions[mission.id]);
    container.appendChild(h('li', { class: done ? 'is-done' : '' }, [
      iconNode(done ? 'check' : 'star'),
      h('span', { text: t(mission.key) })
    ]));
  }
}

function refreshSelectUi() {
  const table = getTable(selectedId);
  const saved = tableProfile(table.id);
  els.tableName.textContent = tableName(table);
  els.tableTagline.textContent = t(table.taglineKey);
  els.tableMoveName.textContent = t(table.specialKey);
  els.tableMoveDesc.textContent = t(table.specialDescKey);
  els.moveIconUse.setAttribute('href', `#i-${MOVE_ICONS[table.id] || 'bolt'}`);
  els.previewDifficulty.textContent = `${t('difficulty')} ${'★'.repeat(table.difficulty)}${'☆'.repeat(Math.max(0, 3 - table.difficulty))}`;
  els.previewBest.textContent = `${t('bestScore')}: ${formatScore(saved.best)}`;
  renderMissionsList(els.tableMissions, table, saved);
  els.tableList.querySelectorAll('.pc-table-card').forEach((card) => {
    card.setAttribute('aria-pressed', String(card.dataset.table === selectedId));
  });
}

async function loadPreview(tableId) {
  if (!previewRenderer) return;
  const token = ++previewToken;
  const table = getTable(tableId);
  els.previewLoading.hidden = false;
  els.previewFallback.hidden = true;
  try {
    await previewRenderer.load(table);
    if (token !== previewToken || selectedId !== tableId) return;
    previewRenderer.resize();
    els.previewLoading.hidden = true;
  } catch (err) {
    if (token !== previewToken) return;
    els.previewLoading.hidden = true;
    els.previewFallback.hidden = false;
  }
}

async function initPreview() {
  if (!webglAvailable()) {
    els.previewLoading.hidden = true;
    els.previewFallback.hidden = false;
    return;
  }
  previewRenderer = new PinballRenderer(els.previewCanvas, {
    mode: 'preview',
    quality: prefs.quality,
    reducedMotion: prefs.reducedMotion
  });
  const ok = await previewRenderer.init();
  if (!ok) {
    previewRenderer = null;
    els.previewLoading.hidden = true;
    els.previewFallback.hidden = false;
    return;
  }
  await loadPreview(selectedId);
}

function selectTable(tableId) {
  if (view !== 'select') return;
  const table = getTable(tableId);
  if (selectedId === table.id) return;
  selectedId = table.id;
  audio.setTable(table.id);
  refreshSelectUi();
  void loadPreview(table.id);
}

/* ------------------------------------------------------------------ modals */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(event, container) {
  const items = focusable(container);
  if (!items.length) { event.preventDefault(); return; }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !container.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function openModal(modal, trigger) {
  if (activeModal && activeModal !== modal) activeModal.hidden = true;
  activeModal = modal;
  modalTrigger = trigger || document.activeElement;
  modal.hidden = false;
  const box = modal.querySelector('.pc-modal__box');
  const target = box.querySelector('[data-autofocus], .pc-btn--primary, button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

function closeModal(modal = activeModal) {
  if (!modal) return;
  modal.hidden = true;
  if (activeModal === modal) activeModal = null;
  const trigger = modalTrigger;
  modalTrigger = null;
  if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
    try { trigger.focus(); } catch (err) { /* ignore */ }
  }
}

function closeAllModals() {
  for (const id of MODALS) els[id].hidden = true;
  activeModal = null;
  modalTrigger = null;
}

function openPause(trigger) {
  if (view !== 'game' || !session) return;
  if (session.state === 'playing') pauseSession(session);
  applyPrefs();
  openModal(els.pauseModal, trigger || els.pauseBtn);
}

function closePauseModal(resume = true) {
  const wasOpen = !els.pauseModal.hidden;
  closeModal(els.pauseModal);
  if (wasOpen && resume && session && session.state === 'paused') resumeSession(session);
}

function renderRulesContent(table) {
  els.rulesTitle.textContent = tableName(table);
  const body = els.rulesBody;
  body.replaceChildren();
  const saved = tableProfile(table.id);
  const cap = table.id.charAt(0).toUpperCase() + table.id.slice(1);
  const section = (titleKey, children) => h('div', { class: 'pc-rules__section' }, [
    h('h3', { text: t(titleKey) }),
    ...children
  ]);
  body.append(
    section('rulesGoalLabel', [h('p', { text: t(table.taglineKey) })]),
    h('div', { class: 'pc-move' }, [
      h('span', { class: 'pc-move__icon', 'aria-hidden': 'true' }, [iconNode(MOVE_ICONS[table.id] || 'bolt')]),
      h('div', {}, [
        h('small', { text: t('rulesMovesLabel') }),
        h('strong', { text: t(table.specialKey) }),
        h('p', { text: t(table.specialDescKey) })
      ])
    ]),
    section('rulesBonusLabel', [
      h('ul', {}, [1, 2, 3, 4].map((i) => h('li', { text: t(`rules${cap}${i}`) })))
    ]),
    section('rulesMissionsLabel', [
      (() => {
        const ul = h('ul');
        renderMissionsList(ul, table, saved);
        return ul;
      })()
    ]),
    section('rulesControlsLabel', [
      h('p', { text: t('controlsKeyboard') }),
      h('p', { text: t('controlsTouch') })
    ])
  );
}

function openRules(table, trigger) {
  rulesTable = table;
  const playing = view === 'game' && session && session.state === 'playing';
  resumeAfterRules = Boolean(playing);
  if (playing) pauseSession(session);
  renderRulesContent(table);
  openModal(els.rulesModal, trigger || (view === 'game' ? els.gameRulesBtn : els.rulesBtn));
}

function closeRulesModal() {
  const wasOpen = !els.rulesModal.hidden;
  closeModal(els.rulesModal);
  rulesTable = null;
  if (wasOpen && resumeAfterRules && session && session.state === 'paused') resumeSession(session);
  resumeAfterRules = false;
}

function renderCircuitList() {
  const fragment = document.createDocumentFragment();
  for (const table of TABLES) {
    fragment.appendChild(h('div', {}, [
      h('img', { src: table.preview, alt: '', width: 32, height: 36 }),
      h('span', { text: tableName(table) })
    ]));
  }
  els.circuitList.replaceChildren(fragment);
}

function openCircuitModal(trigger) {
  renderCircuitList();
  openModal(els.circuitModal, trigger || els.circuitBtn);
}

/* ------------------------------------------------------------------ boot flow */

function updateTableBadge() {
  if (!session) return;
  const table = getTable(currentTableId);
  const name = tableName(table);
  els.tableBadge.textContent = circuit ? `${t('circuitTable', { n: circuit.index + 1 })} · ${name}` : name;
}

async function startGame(tableId, options = {}) {
  const table = getTable(tableId);
  selectedId = table.id;
  currentTableId = table.id;
  closeAllModals();
  audio.unlock();
  audio.setTable(table.id);
  view = 'game';
  els.app.dataset.view = 'game';
  els.selectView.hidden = true;
  els.gameView.hidden = false;
  session = createSession(table.id, { balls: 3, mode: options.circuit ? 'circuit' : 'single' });
  startSession(session);
  input.left = false;
  input.right = false;
  launchHeld = false;
  launchCharge = 0;
  gameOverShown = false;
  lastGameOverData = null;
  pendingNextTable = null;
  hudSignature = '';
  els.floats.replaceChildren();
  els.banner.hidden = true;
  els.banner.classList.remove('is-on');
  updateTableBadge();
  updateHud();
  els.gameLoading.hidden = false;
  els.gameFallback.hidden = true;

  if (!webglAvailable()) {
    els.gameLoading.hidden = true;
    els.gameFallback.hidden = false;
    return;
  }
  try {
    if (!gameRenderer) {
      gameRenderer = new PinballRenderer(els.gameCanvas, {
        mode: 'game',
        quality: prefs.quality,
        camera: prefs.camera,
        reducedMotion: prefs.reducedMotion
      });
      const ok = await gameRenderer.init();
      if (!ok) throw new Error('renderer');
    }
    await gameRenderer.load(table);
    if (view !== 'game' || !session || currentTableId !== table.id) return;
    gameRenderer.setQuality(prefs.quality);
    gameRenderer.setCameraMode(prefs.camera);
    gameRenderer.setReducedMotion(prefs.reducedMotion);
    gameRenderer.resize();
    els.gameLoading.hidden = true;
    updateHud();
  } catch (err) {
    els.gameLoading.hidden = true;
    els.gameFallback.hidden = false;
  }
}

function exitToSelect() {
  closeAllModals();
  session = null;
  circuit = null;
  pendingNextTable = null;
  view = 'select';
  els.app.dataset.view = 'select';
  els.selectView.hidden = false;
  els.gameView.hidden = true;
  input.left = false;
  input.right = false;
  launchHeld = false;
  launchCharge = 0;
  if (gameRenderer) gameRenderer.clearTable();
  audio.setTable(selectedId);
  refreshSelectUi();
  renderTableList();
  if (previewRenderer) {
    requestAnimationFrame(() => {
      previewRenderer.resize();
      if (previewRenderer.table && previewRenderer.table.id !== selectedId) void loadPreview(selectedId);
      else if (!previewRenderer.table) void loadPreview(selectedId);
    });
  }
}

/* ------------------------------------------------------------------ HUD */

function buildWidgetChips(hud) {
  const chips = [];
  const add = (text, opts = {}) => chips.push({
    text,
    on: Boolean(opts.on),
    hot: Boolean(opts.hot),
    pulse: Boolean(opts.pulse)
  });
  if (hud.skills && hud.skills.skillArmed) add(t('hudSkill'), { hot: true });
  const w = hud.widget || {};
  if (w.type === 'orbital') {
    for (const lane of ['C', 'D', 'T']) add(lane, { on: Boolean(w.lanes[lane]) });
    add(t('hudOrbits', { n: w.orbits }), { on: w.orbits > 0 });
    if (w.warpReady) add(t('hudWarpReady'), { hot: true });
    if (w.kickbackArmed) add(t('hudKickback'), { hot: true });
    if (w.overdriveRemaining > 0) add(t('hudOverdrive', { n: Math.ceil(w.overdriveRemaining) }), { hot: true });
  } else if (w.type === 'clockwork') {
    add(t('hudGearSeq', { n: w.gearIndex + 1 }), { on: w.gearIndex > 0 });
    const alchemyCount = Number(w.alchemy.ignis) + Number(w.alchemy.aqua) + Number(w.alchemy.aer);
    add(t('hudAlchemy', { n: alchemyCount }), { on: alchemyCount > 0 });
    if (w.transmuteRemaining > 0) add(t('hudTransmute', { n: Math.ceil(w.transmuteRemaining) }), { hot: true });
    add(t('hudSpinner', { n: w.spinnerCharge }), { on: w.spinnerCharge > 0 });
    if (w.kickbackArmed) add(t('hudKickback'), { hot: true });
    if (w.timeDilationRemaining > 0) add(t('hudTimeDilation', { n: Math.ceil(w.timeDilationRemaining) }), { hot: true });
  } else if (w.type === 'abyssal') {
    add(`${t('hudTide')}: ${t(w.tide > 0 ? 'hudTideRight' : 'hudTideLeft')}`, { hot: true });
    const pearls = Object.values(w.pearls).filter(Boolean).length;
    add(t('hudPearls', { n: pearls }), { on: pearls > 0 });
    if (w.clamOpen) add(t('hudClam'), { hot: true });
    if (w.cannonReady) add(t('hudCannon'), { hot: true });
    if (w.krakenWindow > 0) add(t('hudKraken', { n: Math.ceil(w.krakenWindow) }), { hot: true });
    if (w.surgeRemaining > 0) add(t('hudSurge', { n: Math.ceil(w.surgeRemaining) }), { hot: true });
    if (w.kickbackArmed) add(t('hudKickback'), { hot: true });
  } else if (w.type === 'vinyl') {
    add(t('hudGroove', { n: w.groove }), { on: w.groove > 0, hot: w.groove >= 6 });
    add(t('hudBeat', { bpm: w.bpm }), { pulse: w.beatPulse > 0.4 });
    const tracks = Object.values(w.tracks).filter(Boolean).length;
    add(t('hudTracks', { n: tracks }), { on: tracks > 0 });
    if (w.bassDropActive) add(t('hudBassDrop'), { hot: true });
    if (w.scratchRemaining > 0) add(t('hudScratch', { n: Math.ceil(w.scratchRemaining) }), { hot: true });
    if (w.kickbackArmed) add(t('hudKickback'), { hot: true });
  }
  return chips;
}

function updateHud() {
  if (!session) return;
  const hud = getHud(session);
  els.hudScore.textContent = formatScore(hud.score);
  els.hudMultiplier.textContent = `×${hud.multiplier}`;
  els.hudBalls.textContent = '●'.repeat(Math.max(0, hud.ballsLeft));
  els.hudBalls.title = `${t('ballsLabel')}: ${hud.ballsLeft}`;
  if (hud.ballSaveRemaining > 0) {
    els.hudBallSave.hidden = false;
    els.hudBallSave.textContent = `${t('ballSaveLabel')} ${Math.ceil(hud.ballSaveRemaining)}s`;
  } else {
    els.hudBallSave.hidden = true;
  }

  // Launch / cannon button state.
  const inLane = session.physics.balls.some((b) => b.active && b.inLane && !b.capturedBy);
  const cannon = canFireCannon(session);
  els.launchBtn.disabled = !(inLane || cannon);
  els.launchBtnLabel.textContent = cannon ? t('cannonFireBtn') : t('launchBtn');
  els.launchIconUse.setAttribute('href', cannon ? '#i-cannon' : '#i-up');
  els.launchBtn.style.setProperty('--charge', String(Math.round((launchHeld ? launchCharge : 0) * 100)));
  els.launchBtn.classList.toggle('is-charging', launchHeld);
  els.launchHint.textContent = cannon ? t('cannonFireBtn') : t('launchHint');

  // Move button.
  const moveRemaining = hud.widget && hud.widget[MOVE_FX_KEYS[getTable(currentTableId).id]] ? hud.widget[MOVE_FX_KEYS[getTable(currentTableId).id]] : 0;
  els.moveBtn.disabled = !hud.moveReady;
  els.moveBtn.classList.toggle('is-ready', hud.moveReady);
  els.moveBtn.classList.toggle('is-active', moveRemaining > 0);
  els.moveBtn.title = `${t(getTable(currentTableId).specialKey)} · ${t(getTable(currentTableId).specialDescKey)}`;
  if (els.movePips.children.length !== hud.moveMax) {
    els.movePips.replaceChildren(...Array.from({ length: hud.moveMax }, () => h('i')));
  }
  Array.from(els.movePips.children).forEach((pip, index) => {
    pip.classList.toggle('on', index < hud.moveCharge || moveRemaining > 0);
  });

  // Widget.
  const chips = buildWidgetChips(hud);
  const signature = JSON.stringify(chips);
  if (signature !== hudSignature) {
    hudSignature = signature;
    els.hudWidget.replaceChildren(...chips.map((chip) => h('span', {
      class: 'pc-widget-chip' + (chip.on ? ' is-on' : '') + (chip.hot ? ' is-hot' : '') + (chip.pulse ? ' is-pulse' : ''),
      text: chip.text
    })));
  }
}

/* ------------------------------------------------------------------ input / actions */

function ballInLane() {
  return session && session.physics.balls.some((b) => b.active && b.inLane && !b.capturedBy);
}

function releaseLaunch() {
  if (!launchHeld) return;
  launchHeld = false;
  els.launchBtn.classList.remove('is-charging');
  if (session && session.state === 'playing' && ballInLane()) {
    launch(session, 0.2 + launchCharge * 0.8);
  }
  launchCharge = 0;
  els.launchBtn.style.setProperty('--charge', '0');
}

function pressLaunch() {
  if (!session || session.state !== 'playing') return;
  if (canFireCannon(session)) {
    fireCannon(session);
    return;
  }
  if (!launchHeld && ballInLane()) {
    launchHeld = true;
    launchCharge = 0;
    els.launchBtn.classList.add('is-charging');
  }
}

function setFlipper(side, pressed) {
  if (!session) return;
  const was = input[side];
  input[side] = pressed;
  if (pressed && !was && session.state === 'playing') audio.play('flipper');
  const btn = side === 'left' ? els.flipL : els.flipR;
  if (btn) btn.classList.toggle('is-down', pressed);
}

function doMove() {
  if (!session) return;
  const ok = actionMove(session);
  if (!ok) audio.play('target');
}

function doNudge() {
  if (!session) return;
  nudgeSession(session, 1);
}

function cycleCamera() {
  const index = CAMERAS.indexOf(prefs.camera);
  prefs.camera = CAMERAS[(index + 1) % CAMERAS.length];
  savePrefs(prefs);
  if (gameRenderer) gameRenderer.setCameraMode(prefs.camera);
  if (els.cameraSelect) els.cameraSelect.value = prefs.camera;
}

function bindHoldButton(el, down, up) {
  el.addEventListener('pointerdown', (event) => {
    if (el.disabled) return;
    event.preventDefault();
    try { el.setPointerCapture?.(event.pointerId); } catch (err) { /* ignore */ }
    down();
  });
  const release = (event) => {
    if (event) event.preventDefault();
    up();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', () => up());
}

function bindEvents() {
  els.soundBtn.addEventListener('click', () => {
    prefs.sound = !prefs.sound;
    savePrefs(prefs);
    audio.setMuted(!prefs.sound);
    if (prefs.sound) audio.unlock();
    updateSoundUi();
    if (els.soundCheck) els.soundCheck.checked = prefs.sound;
  });

  els.playBtn.addEventListener('click', () => { circuit = null; void startGame(selectedId); });
  els.circuitBtn.addEventListener('click', () => openCircuitModal());
  els.rulesBtn.addEventListener('click', () => openRules(getTable(selectedId), els.rulesBtn));

  els.circuitStartBtn.addEventListener('click', () => {
    closeModal(els.circuitModal);
    circuit = { ids: TABLES.map((table) => table.id), index: 0, total: 0 };
    void startGame(circuit.ids[0], { circuit: true });
  });

  els.pauseBtn.addEventListener('click', () => openPause(els.pauseBtn));
  els.gameRulesBtn.addEventListener('click', () => openRules(getTable(currentTableId), els.gameRulesBtn));
  els.changeTableBtn.addEventListener('click', exitToSelect);
  els.resumeBtn.addEventListener('click', () => closePauseModal(true));
  els.restartBtn.addEventListener('click', () => {
    closeModal(els.pauseModal);
    void startGame(currentTableId, { circuit: Boolean(circuit) });
  });
  els.pauseChangeTable.addEventListener('click', () => {
    closeModal(els.pauseModal);
    exitToSelect();
  });

  els.qualitySelect.addEventListener('change', () => {
    if (!QUALITIES.includes(els.qualitySelect.value)) return;
    prefs.quality = els.qualitySelect.value;
    savePrefs(prefs);
    applyPrefs();
  });
  els.cameraSelect.addEventListener('change', () => {
    if (!CAMERAS.includes(els.cameraSelect.value)) return;
    prefs.camera = els.cameraSelect.value;
    savePrefs(prefs);
    applyPrefs();
  });
  els.soundCheck.addEventListener('change', () => {
    prefs.sound = els.soundCheck.checked;
    savePrefs(prefs);
    audio.setMuted(!prefs.sound);
    if (prefs.sound) audio.unlock();
    updateSoundUi();
  });
  els.motionCheck.addEventListener('change', () => {
    prefs.reducedMotion = els.motionCheck.checked;
    savePrefs(prefs);
    applyPrefs();
  });

  els.flipL.addEventListener('pointerdown', (e) => { e.preventDefault(); setFlipper('left', true); });
  els.flipR.addEventListener('pointerdown', (e) => { e.preventDefault(); setFlipper('right', true); });
  for (const [btn, side] of [[els.flipL, 'left'], [els.flipR, 'right']]) {
    const up = (e) => { if (e) e.preventDefault(); setFlipper(side, false); };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', (e) => { if (e.buttons) up(e); });
  }

  bindHoldButton(els.launchBtn, pressLaunch, releaseLaunch);
  els.launchBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  els.moveBtn.addEventListener('click', doMove);
  els.nudgeBtn.addEventListener('click', doNudge);

  for (const modal of [els.pauseModal, els.rulesModal, els.gameOverModal, els.circuitModal]) {
    modal.addEventListener('click', (event) => {
      if (event.target !== modal) return;
      if (modal === els.pauseModal) closePauseModal(true);
      else if (modal === els.rulesModal) closeRulesModal();
      else if (modal === els.circuitModal) closeModal(modal);
    });
  }
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.pc-modal');
      if (modal === els.pauseModal) closePauseModal(true);
      else if (modal === els.rulesModal) closeRulesModal();
      else if (modal) closeModal(modal);
    });
  });

  els.playAgainBtn.addEventListener('click', handlePlayAgain);
  els.gameOverTablesBtn.addEventListener('click', () => { closeModal(els.gameOverModal); exitToSelect(); });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    setFlipper('left', false);
    setFlipper('right', false);
    if (launchHeld) releaseLaunch();
  });
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
    applyStatic(document);
    refreshLanguage();
  });
  window.addEventListener('pagehide', () => {
    audio.close();
    if (previewRenderer) previewRenderer.dispose();
    if (gameRenderer) gameRenderer.dispose();
  });
}

function onKeyDown(event) {
  if (activeModal) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (activeModal === els.pauseModal) closePauseModal(true);
      else if (activeModal === els.rulesModal) closeRulesModal();
      else if (activeModal === els.circuitModal) closeModal(els.circuitModal);
      else if (activeModal === els.gameOverModal) exitToSelect();
      return;
    }
    if (event.key === 'Tab') trapFocus(event, activeModal.querySelector('.pc-modal__box'));
    return;
  }
  if (view === 'select') {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const active = document.activeElement;
      if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
      const index = TABLES.findIndex((table) => table.id === selectedId);
      const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + TABLES.length) % TABLES.length;
      selectTable(TABLES[next].id);
      event.preventDefault();
    }
    return;
  }
  if (view !== 'game' || !session) return;
  if (event.code === 'ArrowLeft' || event.code === 'KeyZ') {
    event.preventDefault();
    if (!event.repeat) setFlipper('left', true);
    return;
  }
  if (event.code === 'ArrowRight' || event.code === 'KeyM') {
    event.preventDefault();
    if (!event.repeat) setFlipper('right', true);
    return;
  }
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    if (event.repeat) return;
    pressLaunch();
    return;
  }
  if (event.repeat) return;
  if (event.code === 'KeyF' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
    event.preventDefault();
    doMove();
    return;
  }
  if (event.code === 'KeyN') {
    event.preventDefault();
    doNudge();
    return;
  }
  if (event.code === 'KeyP') {
    event.preventDefault();
    openPause(els.pauseBtn);
    return;
  }
  if (event.code === 'KeyC') {
    event.preventDefault();
    cycleCamera();
  }
}

function onKeyUp(event) {
  if (view !== 'game' || !session) return;
  if (event.code === 'ArrowLeft' || event.code === 'KeyZ') setFlipper('left', false);
  else if (event.code === 'ArrowRight' || event.code === 'KeyM') setFlipper('right', false);
  else if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    releaseLaunch();
  }
}

/* ------------------------------------------------------------------ game over / circuit */

function fillGameOverModal(data) {
  els.gameOverEyebrow.textContent = data.eyebrow || '';
  els.gameOverTitle.textContent = t(data.titleKey || 'gameOverTitle');
  els.finalScore.textContent = formatScore(data.score);
  els.newRecordBadge.hidden = !data.record;
  els.newRecordBadge.textContent = t('newRecord');
  renderMissionsList(els.gameOverMissions, data.table, data.saved);
  const label = els.playAgainBtn.querySelector('span');
  if (label) label.textContent = t(data.playAgainKey || 'playAgain');
  const eyebrow = els.gameOverEyebrow;
  if (eyebrow && data.eyebrowKey) eyebrow.textContent = t(data.eyebrowKey, data.eyebrowVars || {});
}

function showGameOverModal(data) {
  lastGameOverData = data;
  fillGameOverModal(data);
  openModal(els.gameOverModal, null);
}

function handleGameOver() {
  if (!session) return;
  const table = getTable(currentTableId);
  const score = session.score;
  const result = recordScore(profile, table.id, score, session.missions);
  profile = result.profile;
  saveProfile(profile);
  renderTableList();
  refreshSelectUi();

  if (circuit) {
    const index = circuit.index;
    circuit.total += score;
    if (index >= circuit.ids.length - 1) {
      const circuitResult = recordCircuit(profile, circuit.total);
      profile = circuitResult;
      saveProfile(profile);
      renderTableList();
      refreshSelectUi();
      showGameOverModal({
        eyebrow: t('circuitTotal'),
        eyebrowKey: 'circuitTotal',
        titleKey: 'circuitComplete',
        score: circuit.total,
        record: false,
        table,
        saved: tableProfile(table.id),
        playAgainKey: 'playAgain'
      });
      circuit = null;
      pendingNextTable = null;
    } else {
      pendingNextTable = { tableId: circuit.ids[index + 1], index: index + 1 };
      showGameOverModal({
        eyebrow: t('circuitProgress', { n: index + 1, total: formatScore(circuit.total) }),
        eyebrowKey: 'circuitProgress',
        eyebrowVars: { n: index + 1, total: formatScore(circuit.total) },
        titleKey: 'gameOverTitle',
        score,
        record: result.record,
        table,
        saved: tableProfile(table.id),
        playAgainKey: 'nextTable'
      });
    }
    return;
  }

  showGameOverModal({
    eyebrow: tableName(table),
    titleKey: 'gameOverTitle',
    score,
    record: result.record,
    table,
    saved: tableProfile(table.id),
    playAgainKey: 'playAgain'
  });
}

function handlePlayAgain() {
  closeModal(els.gameOverModal);
  if (pendingNextTable) {
    const next = pendingNextTable.tableId;
    pendingNextTable = null;
    if (circuit) circuit.index += 1;
    void startGame(next, { circuit: Boolean(circuit) });
    return;
  }
  void startGame(currentTableId, { circuit: Boolean(circuit) });
}

/* ------------------------------------------------------------------ FX / update loop */

function processFx(list) {
  for (const fx of list) {
    if (fx.type === 'score') {
      spawnFloat(fx.x, fx.y, `+${formatScore(fx.amount)}`);
    } else if (fx.type === 'banner') {
      showBanner(fx.key, fx.tone, fx.vars);
    } else if (fx.type === 'sound') {
      audio.play(fx.name);
    } else if (fx.type === 'burst') {
      if (gameRenderer && gameRenderer.root) gameRenderer.burst(fx.x, fx.y, fx.color, fx.count);
    } else if (fx.type === 'beat') {
      spawnFloat(fx.x, fx.y - 8, t('bannerBeatSync'), 'mint');
    } else if (fx.type === 'newBall') {
      launchHeld = false;
      launchCharge = 0;
    }
  }
}

function updateGame(dt, render = true) {
  if (!session || session.state !== 'playing') return;
  if (launchHeld) {
    launchCharge = Math.min(1, launchCharge + dt);
    els.launchBtn.style.setProperty('--charge', String(Math.round(launchCharge * 100)));
  }
  updateSession(session, dt, input);
  const fx = drainFx(session);
  processFx(fx);
  if (session.state === 'gameover') {
    if (!gameOverShown) {
      gameOverShown = true;
      if (render && gameRenderer && gameRenderer.root) {
        gameRenderer.syncGame(session, dt, fx.filter((item) => item.type === 'burst'));
        gameRenderer.render();
      }
      updateHud();
      handleGameOver();
    }
    return;
  }
  if (render && gameRenderer && gameRenderer.root) {
    gameRenderer.syncGame(session, dt, fx.filter((item) => item.type === 'burst'));
    gameRenderer.render();
  }
  updateHud();
  audio.beat(session.beatIndex, session.bpm);
}

function frame(ts) {
  rafId = requestAnimationFrame(frame);
  const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
  lastTs = ts;
  if (view === 'select') {
    if (previewRenderer && previewRenderer.root) previewRenderer.renderPreview(dt);
  } else if (view === 'game' && session) {
    if (manualMode) return;
    if (session.state === 'playing') updateGame(dt);
    else if (session.state === 'paused' && gameRenderer) gameRenderer.render();
  }
}

function refreshLanguage() {
  renderTableList();
  refreshSelectUi();
  updateSoundUi();
  if (activeModal === els.rulesModal && rulesTable) renderRulesContent(rulesTable);
  if (view === 'game' && session) {
    updateTableBadge();
    hudSignature = '';
    updateHud();
    if (!els.gameOverModal.hidden && lastGameOverData) {
      fillGameOverModal(lastGameOverData);
    }
  }
  if (!els.circuitModal.hidden) renderCircuitList();
}

/* ------------------------------------------------------------------ init */

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);
  audio.setTable(selectedId);
  applyPrefs();
  renderTableList();
  refreshSelectUi();
  renderTableList();
  refreshSelectUi();
  bindEvents();
  initGlass(document);
  els.movePips.replaceChildren(...Array.from({ length: 5 }, () => h('i')));
  void initPreview();
  rafId = requestAnimationFrame(frame);

  window.__pinball = {
    tables: TABLES,
    getState: () => ({
      view,
      selectedId,
      currentTableId,
      prefs: { ...prefs },
      profile,
      circuit: circuit ? { ...circuit } : null,
      pendingNextTable,
      activeModal: activeModal ? activeModal.id : null,
      session: session ? {
        state: session.state,
        score: session.score,
        ballsLeft: session.ballsLeft,
        ballNumber: session.ballNumber,
        multiplier: session.multiplier,
        elapsed: session.elapsed,
        missions: session.missions.map((m) => ({ id: m.id, progress: m.progress, target: m.target, done: m.done })),
        stats: { ...session.stats },
        hud: getHud(session),
        balls: session.physics.balls.map((b) => ({ id: b.id, x: b.x, y: b.y, vx: b.vx, vy: b.vy, active: b.active, inLane: b.inLane, capturedBy: b.capturedBy, extra: b.extra })),
        physics: {
          timeScale: session.physics.timeScale,
          currentX: session.physics.currentX,
          kickbackArmed: session.physics.kickbackArmed,
          objects: session.physics.objects.map((o) => ({ id: o.id, kind: o.kind, active: o.active })),
          sensors: session.physics.sensors.map((s) => ({ id: s.id, kind: s.kind, active: s.active }))
        }
      } : null
    }),
    getSession: () => session,
    selectTable,
    startGame,
    exitToSelect,
    launch: (power) => (session ? launch(session, power) : false),
    actionMove: () => (session ? actionMove(session) : false),
    fireCannon: () => (session ? fireCannon(session) : false),
    canFireCannon: () => (session ? canFireCannon(session) : false),
    nudge: (dir) => (session ? nudgeSession(session, dir) : null),
    spawnBall: (options) => (session ? spawnBall(session.physics, options) : null),
    releaseCaptured: (sensorId, vx, vy) => (session ? releaseCapturedBall(session.physics, sensorId, vx, vy) : false),
    tick: (dt = 1 / 60, render = true) => updateGame(dt, render),
    setManual: (value) => { manualMode = Boolean(value); },
    setInput: (left, right) => { input.left = Boolean(left); input.right = Boolean(right); },
    setLaunchCharge: (value) => { launchCharge = Math.max(0, Math.min(1, Number(value) || 0)); if (session) launch(session, 0.2 + launchCharge * 0.8); },
    pressLaunch,
    releaseLaunch,
    openRules: () => openRules(getTable(view === 'game' ? currentTableId : selectedId), view === 'game' ? els.gameRulesBtn : els.rulesBtn),
    openPause: () => openPause(els.pauseBtn),
    closePause: () => closePauseModal(true),
    renderer: () => gameRenderer,
    previewRenderer: () => previewRenderer,
    hud: () => (session ? getHud(session) : null)
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
