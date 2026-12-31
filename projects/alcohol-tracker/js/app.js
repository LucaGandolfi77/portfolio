/* AlcoTracker 3D — controller: state, profile, drinks, chart, timeline, 3D and modals */

import { initGlass } from './glass.js';
import {
  applyStatic,
  detectLang,
  localeFor,
  initLang,
  setLang,
  t
} from './i18n.js';
import * as M from './model.js';
import {
  DRINKS,
  FOODS,
  DRINK_CATEGORIES,
  drinkGrams,
  foodForFactor,
  resolveFavourite
} from './drinks.js';
import {
  STATE_KEY,
  defaultState,
  hasCompleteProfile,
  loadState,
  normalizeCustomDrinks,
  parseBackup,
  saveState,
  serializeBackup,
  sanitizeText
} from './storage.js';
import { AlcoholScene, webglAvailable } from './renderer3d.js';
import { drawChart, drawHover, clearHover, chartBacAtX } from './chart.js';
import { TimelineRenderer } from './timeline.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pad2 = (n) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ DOM helpers */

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

/* ------------------------------------------------------------------ state & vars */

const loaded = loadState();
let state = loaded.state;
if (loaded.migratedFrom) saveState(state);

let profileOpen = false;
let activeTab = 'dashboard';
let category = 'all';
let searchQuery = '';
let chartState = null;
let chartTipTimer = 0;
let activeModal = null;
let modalTrigger = null;
let confirmTextKey = 'confirmClearText';
let confirmAction = null;
let toastTimer = 0;
let toastAction = null;
let storageWarned = false;
let scene3d = null;
let sceneLoading = false;
let lastDeleted = null;
let selectedTimelineId = null;
let resizeTimer = 0;
const timeline = new TimelineRenderer($('tlCanvas'));

const els = {
  app: $('app'),
  profileCard: $('profileCard'),
  profileBar: $('profileBar'),
  mainGrid: $('mainGrid'),
  closeProfile: $('closeProfile'),
  weight: $('weight'),
  height: $('height'),
  age: $('age'),
  metab: $('metab'),
  profileError: $('profileError'),
  saveProfile: $('saveProfile'),
  profileAvatar: $('profileAvatar'),
  profileName: $('profileName'),
  profileSub: $('profileSub'),
  editProfile: $('editProfile'),
  liveClock: $('liveClock'),
  tabDashboard: $('tabDashboard'),
  tabTimeline: $('tabTimeline'),
  dashboardView: $('dashboardView'),
  timelineView: $('timelineView'),
  heroCard: $('heroCard'),
  stageCanvas: $('stageCanvas'),
  stageLoading: $('stageLoading'),
  stageFallback: $('stageFallback'),
  stageReset: $('stageReset'),
  stageLimitChip: $('stageLimitChip'),
  liquidFill: $('liquidFill'),
  meterLimit: $('meterLimit'),
  meterLimitLabel: $('meterLimitLabel'),
  bacNow: $('bacNow'),
  bacState: $('bacState'),
  bacUpdated: $('bacUpdated'),
  driveBox: $('driveBox'),
  driveTitle: $('driveTitle'),
  driveTime: $('driveTime'),
  driveNote: $('driveNote'),
  mPeak: $('mPeak'),
  mPeakTime: $('mPeakTime'),
  mSober: $('mSober'),
  mSoberSub: $('mSoberSub'),
  mGrams: $('mGrams'),
  mUA: $('mUA'),
  mCount: $('mCount'),
  chart: $('chart'),
  chartHover: $('chartHover'),
  chartTip: $('chartTip'),
  chartSummary: $('chartSummary'),
  legendLimit: $('legendLimit'),
  when: $('when'),
  whenNow: $('whenNow'),
  foodSel: $('foodSel'),
  addFood: $('addFood'),
  drinkSearch: $('drinkSearch'),
  customDrinkBtn: $('customDrinkBtn'),
  drinkCats: $('drinkCats'),
  drinkGrid: $('drinkGrid'),
  itemsCount: $('itemsCount'),
  items: $('items'),
  repeatBtn: $('repeatBtn'),
  clearAll: $('clearAll'),
  tlCanvas: $('tlCanvas'),
  tlWrap: $('tlWrap'),
  tlDrop: $('tlDrop'),
  tlZoomOut: $('tlZoomOut'),
  tlZoomIn: $('tlZoomIn'),
  tlZoomLbl: $('tlZoomLbl'),
  tlDelSel: $('tlDelSel'),
  tlSelBar: $('tlSelBar'),
  tlSelInfo: $('tlSelInfo'),
  tlDelSelBar: $('tlDelSelBar'),
  favChips: $('favChips'),
  tlDrinkChips: $('tlDrinkChips'),
  tlFoodChips: $('tlFoodChips'),
  tlQuickItem: $('tlQuickItem'),
  tlQuickWhen: $('tlQuickWhen'),
  tlQuickAdd: $('tlQuickAdd'),
  tlAgenda: $('tlAgenda'),
  toast: $('toast'),
  toastMsg: $('toastMsg'),
  toastBtn: $('toastBtn'),
  underage: $('underage'),
  underageEdit: $('underageEdit'),
  infoModal: $('infoModal'),
  infoOk: $('infoOk'),
  settingsModal: $('settingsModal'),
  limitSelect: $('limitSelect'),
  qualitySelect: $('qualitySelect'),
  motionCheck: $('motionCheck'),
  exportBtn: $('exportBtn'),
  importBtn: $('importBtn'),
  importInput: $('importInput'),
  resetDataBtn: $('resetDataBtn'),
  settingsDone: $('settingsDone'),
  settingsBtn: $('settingsBtn'),
  infoBtn: $('infoBtn'),
  customModal: $('customModal'),
  customName: $('customName'),
  customVol: $('customVol'),
  customAbv: $('customAbv'),
  customError: $('customError'),
  customCancel: $('customCancel'),
  customSave: $('customSave'),
  confirmModal: $('confirmModal'),
  confirmTitle: $('confirmTitle'),
  confirmText: $('confirmText'),
  confirmCancel: $('confirmCancel'),
  confirmOk: $('confirmOk')
};

/* ------------------------------------------------------------------ formatting */

function fmtNum(value, digits = 2) {
  const num = Number(value);
  try {
    return new Intl.NumberFormat(localeFor(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number.isFinite(num) ? num : 0);
  } catch (err) {
    return (Number.isFinite(num) ? num : 0).toFixed(digits);
  }
}

function fmtInt(value) {
  const num = Math.round(Number(value) || 0);
  try {
    return new Intl.NumberFormat(localeFor(), { maximumFractionDigits: 0 }).format(num);
  } catch (err) {
    return String(num);
  }
}

function fmtLimit(limit) {
  return fmtNum(M.normalizeLimit(limit), 1);
}

function fmtTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  try {
    return new Intl.DateTimeFormat(localeFor(), { hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  } catch (err) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
}

function fmtDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  try {
    return new Intl.DateTimeFormat(localeFor(), { day: '2-digit', month: '2-digit' }).format(d);
  } catch (err) {
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  }
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function fmtWhen(date, base = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const n = base instanceof Date ? base : new Date(base);
  if (sameDay(d, n)) return `${t('whenToday')} ${fmtTime(d)}`;
  const tomorrow = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  const yesterday = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
  if (sameDay(d, tomorrow)) return `${t('whenTomorrow')} ${fmtTime(d)}`;
  if (sameDay(d, yesterday)) return `${t('whenYesterday')} ${fmtTime(d)}`;
  return `${fmtDate(d)} ${fmtTime(d)}`;
}

function fmtDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const minutes = Math.ceil(ms / 60000);
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs <= 0) return t('durationMin', { m: mins });
  if (mins === 0) return t('durationHour', { h: hrs });
  return t('durationHourMin', { h: hrs, m: mins });
}

function localInputValue(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function parseInputDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}

function whenBounds() {
  const n = new Date();
  return {
    min: new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1, 0, 0, 0, 0),
    max: new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 23, 59, 0, 0)
  };
}

function inWhenWindow(date) {
  const ms = date instanceof Date ? date.getTime() : NaN;
  if (!Number.isFinite(ms)) return false;
  const b = whenBounds();
  return ms >= b.min.getTime() && ms <= b.max.getTime();
}

function configureWhenInput(input, value) {
  const b = whenBounds();
  input.min = localInputValue(b.min);
  input.max = localInputValue(b.max);
  input.value = localInputValue(value || new Date());
}

function newId(prefix = 'it') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/* ------------------------------------------------------------------ persistence & toast */

function persist() {
  const ok = saveState(state);
  if (!ok && !storageWarned) {
    storageWarned = true;
    showToast(t('toastStorageError'));
  }
  return ok;
}

function hideToast() {
  els.toast.classList.remove('is-on');
  toastAction = null;
}

function showToast(message, options = {}) {
  clearTimeout(toastTimer);
  els.toastMsg.textContent = message;
  toastAction = typeof options.action === 'function' ? options.action : null;
  els.toastBtn.hidden = !toastAction;
  els.toastBtn.textContent = options.actionLabel || t('toastUndo');
  els.toast.classList.add('is-on');
  const duration = options.duration || (toastAction ? 6500 : 3200);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-on');
    toastAction = null;
    setTimeout(() => { if (!toastAction) els.toastBtn.hidden = true; }, 220);
  }, duration);
}

els.toastBtn.addEventListener('click', () => {
  const action = toastAction;
  hideToast();
  if (action) action();
});

/* ------------------------------------------------------------------ item display helpers */

function staticDrinkById(id) {
  return DRINKS.find((d) => d.id === id) || null;
}

function customDrinkById(id) {
  if (!id) return null;
  return state.customDrinks.find((d) => d.id === id) || null;
}

function drinkForItem(it) {
  if (!it || it.food) return null;
  const custom = customDrinkById(it.customId) || customDrinkById(it.drinkId);
  if (custom) return { ...custom, nm: custom.nm, em: custom.em, custom: true };
  const fixed = staticDrinkById(it.drinkId);
  if (fixed) return { ...fixed, nm: t(fixed.key), em: fixed.em };
  return null;
}

function itemName(it) {
  if (!it) return '';
  if (it.food) return t(foodForFactor(it.foodFactor).key);
  const d = drinkForItem(it);
  return d ? d.nm : (it.nm || t('drinkBeerSmall'));
}

function itemEmoji(it) {
  if (!it) return '🍺';
  if (it.food) return '🍽️';
  const d = drinkForItem(it);
  return d ? d.em : (it.em || '🍺');
}

function displayItems() {
  return state.items.map((it) => ({
    ...it,
    t: new Date(it.t),
    ts: M.toMs(it.t),
    food: Boolean(it.food),
    name: itemName(it),
    em: itemEmoji(it)
  }));
}

function foodName(factor) {
  return t(foodForFactor(factor).key);
}

function metabShort(metab) {
  const raw = t(`metab${metab === 'slow' ? 'Slow' : metab === 'fast' ? 'Fast' : 'Medium'}`);
  return raw.split('·')[0].trim();
}

/* ------------------------------------------------------------------ evaluation */

function evaluateNow(nowD = new Date()) {
  const nowT = nowD.getTime();
  const limit = M.normalizeLimit(state.prefs.limit);
  const sim = M.simulate(state.items, state.profile);
  const hasDrinks = state.items.some((it) => !it.food && Number(it.grams) > 0);
  const bac = hasDrinks && sim.curve.length ? M.bacAt(sim.curve, nowD) : 0;
  const above = hasDrinks && sim.curve.length > 0 && (limit > 0 ? bac > limit + 1e-9 : bac > M.BAC_ZERO);
  const windows = sim.curve.length ? M.aboveWindows(sim.curve, limit, nowD) : [];
  const futureAbove = windows.length > 0;
  const peak = M.peakInfo(sim.curve);
  const firstBelow = above ? M.firstBelowAfter(sim.curve, limit, nowD) : null;
  const finalBelowLimit = above ? M.finalBelowAfter(sim.curve, limit, nowD) : null;
  const soberAt = sim.curve.length ? M.finalBelowAfter(sim.curve, M.BAC_ZERO, nowD) : null;
  let stateKey = 'neutral';
  let stateLabelKey = 'stateNeutral';
  let tone = 'neutral';
  if (hasDrinks && sim.curve.length) {
    if (above) {
      stateKey = 'danger';
      stateLabelKey = 'stateAbove';
      tone = 'danger';
    } else if (bac <= M.BAC_ZERO) {
      stateKey = futureAbove ? 'neutral' : 'ok';
      stateLabelKey = futureAbove ? 'stateSoberNow' : 'stateSober';
      tone = futureAbove ? 'neutral' : 'ok';
    } else {
      stateKey = 'warn';
      stateLabelKey = 'stateBelow';
      tone = 'warn';
    }
  }
  return {
    nowD, nowT, limit, sim, curve: sim.curve, hasDrinks, bac, above,
    windows, futureAbove, peak, firstBelow, finalBelowLimit, soberAt,
    stateKey, stateLabelKey, tone
  };
}

/* ------------------------------------------------------------------ profile UI */

function readProfileForm() {
  return {
    sex: state.profile.sex === 'female' ? 'female' : 'male',
    weight: els.weight.value === '' ? '' : Number(els.weight.value),
    height: els.height.value === '' ? '' : Number(els.height.value),
    age: els.age.value === '' ? '' : Math.trunc(Number(els.age.value)),
    metab: els.metab.value || 'medium'
  };
}

function fillProfileForm() {
  document.querySelectorAll('.al-sexbtn').forEach((btn) => {
    const on = btn.dataset.sex === (state.profile.sex === 'female' ? 'female' : 'male');
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  els.weight.value = state.profile.weight === '' ? '' : state.profile.weight;
  els.height.value = state.profile.height === '' ? '' : state.profile.height;
  els.age.value = state.profile.age === '' ? '' : state.profile.age;
  els.metab.value = state.profile.metab || 'medium';
}

function updateProfileChrome() {
  const p = state.profile;
  const male = p.sex !== 'female';
  els.profileAvatar.textContent = male ? '♂' : '♀';
  if (hasCompleteProfile(p)) {
    els.profileName.textContent = t('profileSummary', {
      sex: t(male ? 'male' : 'female'),
      weight: fmtInt(p.weight)
    });
    els.profileSub.textContent = t('profileSub', {
      height: fmtInt(p.height),
      age: fmtInt(p.age),
      metab: metabShort(p.metab)
    });
  } else {
    els.profileName.textContent = t('profileSubShort');
    els.profileSub.textContent = '—';
  }
}

function isMinor() {
  return state.profile.age !== '' && Number(state.profile.age) > 0 && Number(state.profile.age) < 18;
}

function syncVisibility() {
  const complete = hasCompleteProfile(state.profile);
  if (isMinor()) {
    els.profileCard.hidden = false;
    els.profileBar.hidden = true;
    els.mainGrid.hidden = true;
    els.closeProfile.hidden = true;
    els.app.dataset.view = 'onboarding';
    return;
  }
  if (!complete) {
    profileOpen = true;
    els.profileCard.hidden = false;
    els.profileBar.hidden = true;
    els.mainGrid.hidden = true;
    els.closeProfile.hidden = true;
    els.app.dataset.view = 'onboarding';
    return;
  }
  els.mainGrid.hidden = false;
  els.profileCard.hidden = !profileOpen;
  els.profileBar.hidden = profileOpen;
  els.closeProfile.hidden = !profileOpen;
  els.app.dataset.view = profileOpen ? 'settings' : 'app';
}

function openProfile(scroll = false) {
  profileOpen = true;
  syncVisibility();
  if (scroll) {
    try { els.profileCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* ignore */ }
  }
}

function closeProfileCard() {
  if (!hasCompleteProfile(state.profile) || isMinor()) return;
  profileOpen = false;
  syncVisibility();
}

function showProfileError(errors) {
  const order = ['weight', 'height', 'age', 'metab', 'sex'];
  const first = order.find((key) => errors[key]);
  if (!first) {
    els.profileError.hidden = true;
    els.profileError.textContent = '';
    els.weight.removeAttribute('aria-invalid');
    els.height.removeAttribute('aria-invalid');
    els.age.removeAttribute('aria-invalid');
    return null;
  }
  const key = { weight: 'errWeight', height: 'errHeight', age: 'errAge', metab: 'errMetab', sex: 'errMetab' }[first];
  els.profileError.textContent = t(key);
  els.profileError.hidden = false;
  els.weight.setAttribute('aria-invalid', String(first === 'weight'));
  els.height.setAttribute('aria-invalid', String(first === 'height'));
  els.age.setAttribute('aria-invalid', String(first === 'age'));
  const focusEl = { weight: els.weight, height: els.height, age: els.age, metab: els.metab, sex: null }[first];
  if (focusEl) {
    try { focusEl.focus(); } catch (err) { /* ignore */ }
  }
  return first;
}

function saveProfile() {
  const candidate = readProfileForm();
  const errors = M.profileErrors(candidate);
  const first = showProfileError(errors);
  if (first) return;
  state.profile = {
    sex: candidate.sex === 'female' ? 'female' : 'male',
    weight: candidate.weight,
    height: candidate.height,
    age: candidate.age,
    metab: candidate.metab
  };
  persist();
  fillProfileForm();
  updateProfileChrome();
  if (isMinor()) {
    syncVisibility();
    openUnderage();
    return;
  }
  profileOpen = false;
  syncVisibility();
  renderAll();
  renderTimeline();
  updateProfileChrome();
  showToast(t('profileSaved'));
}

function openUnderage() {
  if (activeModal === els.underage) return;
  if (activeModal) closeModal(activeModal, false);
  activeModal = els.underage;
  modalTrigger = null;
  els.underage.hidden = false;
  const target = els.underage.querySelector('button');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ modals */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
  const box = modal.querySelector('.al-modal__box');
  const target = box.querySelector('.al-btn--primary, button:not([disabled]), select:not([disabled]), input:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

function closeModal(modal = activeModal, restore = true) {
  if (!modal) return;
  modal.hidden = true;
  const wasActive = activeModal === modal;
  if (wasActive) activeModal = null;
  if (modal === els.confirmModal) confirmAction = null;
  if (wasActive && restore && modalTrigger && document.contains(modalTrigger) && typeof modalTrigger.focus === 'function') {
    const trig = modalTrigger;
    modalTrigger = null;
    try { trig.focus(); } catch (err) { /* ignore */ }
  }
}

function openConfirm(textKey, action) {
  if (activeModal) closeModal(activeModal, false);
  confirmTextKey = textKey;
  confirmAction = action;
  els.confirmText.textContent = t(textKey);
  openModal(els.confirmModal, document.activeElement);
}

function openSettings() {
  els.limitSelect.value = state.prefs.limit === 0 ? '0' : '0.5';
  els.qualitySelect.value = state.prefs.quality;
  els.motionCheck.checked = Boolean(state.prefs.reducedMotion);
  openModal(els.settingsModal, els.settingsBtn);
}

function openCustomModal() {
  els.customName.value = '';
  els.customVol.value = '200';
  els.customAbv.value = '12';
  els.customError.hidden = true;
  els.customError.textContent = '';
  openModal(els.customModal, els.customDrinkBtn);
  try { els.customName.focus(); } catch (err) { /* ignore */ }
}

function applyPrefsUi() {
  document.documentElement.classList.toggle('reduce-motion', Boolean(state.prefs.reducedMotion));
  if (els.limitSelect) els.limitSelect.value = state.prefs.limit === 0 ? '0' : '0.5';
  if (els.qualitySelect) els.qualitySelect.value = state.prefs.quality;
  if (els.motionCheck) els.motionCheck.checked = Boolean(state.prefs.reducedMotion);
  if (scene3d) {
    scene3d.setQuality(state.prefs.quality);
    scene3d.setReducedMotion(state.prefs.reducedMotion);
  }
}

/* ------------------------------------------------------------------ drinks grid */

function allDrinkDefs() {
  const custom = state.customDrinks.map((d) => ({ ...d, custom: true, key: null }));
  return [...DRINKS.map((d) => ({ ...d, custom: false })), ...custom];
}

function drinkDisplayName(def) {
  if (!def) return '';
  if (def.custom) return def.nm || '';
  return (def.key && t(def.key)) || def.nm || '';
}

function renderCategories() {
  els.drinkCats.replaceChildren();
  for (const cat of DRINK_CATEGORIES) {
    const btn = h('button', {
      class: 'al-cat' + (category === cat.id ? ' is-on' : ''),
      type: 'button',
      'aria-pressed': String(category === cat.id),
      text: t(cat.key)
    });
    btn.addEventListener('click', () => {
      category = cat.id;
      renderCategories();
      renderDrinks();
    });
    els.drinkCats.appendChild(btn);
  }
}

function renderDrinks() {
  const query = searchQuery.trim().toLowerCase();
  const list = allDrinkDefs().filter((def) => {
    if (category !== 'all' && def.cat !== category) return false;
    if (!query) return true;
    const name = drinkDisplayName(def).toLowerCase();
    return name.includes(query) || String(def.vol).includes(query) || String(def.abv).includes(query);
  });
  els.drinkGrid.replaceChildren();
  if (!list.length) {
    els.drinkGrid.append(h('p', { class: 'al-empty', text: t('noDrinksFound') }));
    return;
  }
  for (const def of list) {
    const name = drinkDisplayName(def);
    const g = Math.round(Number(def.grams) || drinkGrams(def));
    const btn = h('button', {
      class: 'al-drink',
      type: 'button',
      'aria-label': t('addDrinkAria', { name, vol: def.vol, abv: fmtNum(def.abv, def.abv % 1 ? 1 : 0) }),
      dataset: { id: def.id }
    }, [
      h('img', { class: 'al-drink__img', src: def.img || 'assets/drinks/spirits.webp', alt: '', loading: 'lazy', width: 44, height: 44 }),
      h('span', { class: 'al-drink__name', text: name }),
      h('span', { class: 'al-drink__meta', text: t('drinkMeta', { vol: def.vol, abv: fmtNum(def.abv, def.abv % 1 ? 1 : 0), g }) }),
      def.custom
        ? h('span', { class: 'al-drink__badge', text: t('customBadge') })
        : h('span', { class: 'al-drink__plus', 'aria-hidden': 'true' }, [iconNode('plus')])
    ]);
    btn.addEventListener('click', () => addDrinkDef(def, currentWhen()));
    els.drinkGrid.appendChild(btn);
  }
  els.itemsCount.textContent = sessionCountText();
}

/* ------------------------------------------------------------------ items list */

function sessionCountText() {
  const n = state.items.length;
  if (!n) return t('sessionEmpty');
  return n === 1 ? t('sessionCountOne') : t('sessionCount', { n });
}

function currentWhen() {
  const parsed = parseInputDate(els.when.value);
  return parsed || new Date();
}

function normalizeMinutes(date) {
  const d = new Date(date);
  d.setSeconds(0, 0);
  return d;
}

function itemRow(it) {
  const name = itemName(it);
  const row = h('div', { class: 'al-item', dataset: { id: it.id } }, [
    h('span', { class: 'al-item__em', 'aria-hidden': 'true', text: itemEmoji(it) }),
    h('div', { class: 'al-item__main' }, [
      h('div', { class: 'al-item__name', text: name }),
      h('div', { class: 'al-item__sub' })
    ]),
    h('div', { class: 'al-item__actions' }, [
      h('button', {
        class: 'al-item__btn', type: 'button', 'aria-label': t('itemDuplicateAria', { name }), title: t('itemDuplicateAria', { name })
      }, [iconNode('copy')]),
      h('button', {
        class: 'al-item__btn al-item__btn--del', type: 'button', 'aria-label': t('itemRemoveAria', { name }), title: t('itemRemoveAria', { name })
      }, [iconNode('trash')])
    ])
  ]);
  const sub = row.querySelector('.al-item__sub');
  const timeInput = h('input', {
    class: 'al-item__time', type: 'datetime-local', value: localInputValue(new Date(it.t)),
    'aria-label': t('itemEditTimeAria', { name })
  });
  const bounds = whenBounds();
  timeInput.min = localInputValue(bounds.min);
  timeInput.max = localInputValue(bounds.max);
  timeInput.addEventListener('change', () => {
    const next = parseInputDate(timeInput.value);
    if (!next || !inWhenWindow(next)) {
      timeInput.value = localInputValue(new Date(it.t));
      showToast(t('toastTimeRange'));
      return;
    }
    const rounded = normalizeMinutes(next);
    it.t = rounded.toISOString();
    sortItems();
    persist();
    renderAll();
    renderItems();
    renderTimeline();
    showToast(t('toastTimeUpdated'));
  });
  sub.append(timeInput);
  if (it.food) {
    sub.append(h('span', { class: 'al-item__tag', text: t('itemMealTag') }));
  } else {
    sub.append(h('span', { text: t('itemGrams', { g: Math.round(Number(it.grams) || 0) }) }));
  }
  const [dupBtn, delBtn] = row.querySelectorAll('.al-item__btn');
  dupBtn.addEventListener('click', () => duplicateItem(it.id));
  delBtn.addEventListener('click', () => removeItem(it.id));
  return row;
}

function renderItems() {
  els.itemsCount.textContent = sessionCountText();
  els.items.replaceChildren();
  if (!state.items.length) {
    els.items.append(h('div', { class: 'al-empty', text: t('sessionEmptyHint') }));
    return;
  }
  const sorted = state.items.slice().sort((a, b) => M.toMs(a.t) - M.toMs(b.t) || a.id.localeCompare(b.id));
  for (const it of sorted) els.items.appendChild(itemRow(it));
}

/* ------------------------------------------------------------------ item actions */

function sortItems() {
  state.items.sort((a, b) => M.toMs(a.t) - M.toMs(b.t) || a.id.localeCompare(b.id));
}

function addDrinkDef(def, when) {
  const target = normalizeMinutes(when instanceof Date ? when : new Date(when));
  if (!inWhenWindow(target)) {
    showToast(t('toastTimeRange'));
    return false;
  }
  const fixed = staticDrinkById(def.id);
  const custom = fixed ? null : customDrinkById(def.id);
  const resolved = fixed ? { ...fixed, custom: false } : custom ? { ...custom, custom: true } : def;
  const name = drinkDisplayName(resolved);
  const vol = Number(resolved.vol);
  const abv = Number(resolved.abv);
  const item = {
    id: newId('it'),
    food: false,
    drinkId: resolved.id,
    customId: resolved.custom ? resolved.id : undefined,
    em: resolved.em || '🍺',
    nm: name,
    vol,
    abv,
    grams: M.grams(vol, abv),
    t: target.toISOString()
  };
  state.items.push(item);
  sortItems();
  persist();
  renderAll();
  renderItems();
  renderTimeline();
  renderQuickOptions();
  showToast(t('toastAdded', { name, g: Math.round(item.grams) }));
  return item;
}

function curvesDiffer(a, b) {
  if (!a.length || !b.length) return a.length !== b.length;
  const t0 = Math.min(M.toMs(a[0].t), M.toMs(b[0].t));
  const t1 = Math.max(M.toMs(a[a.length - 1].t), M.toMs(b[b.length - 1].t));
  const step = 5 * 60000;
  for (let ms = t0; ms <= t1; ms += step) {
    if (Math.abs(M.bacAt(a, new Date(ms)) - M.bacAt(b, new Date(ms))) > 1e-4) return true;
  }
  return false;
}

function addFoodItem(factor, when, announce = true) {
  const target = normalizeMinutes(when instanceof Date ? when : new Date(when));
  if (!inWhenWindow(target)) {
    showToast(t('toastTimeRange'));
    return false;
  }
  const f = Number(factor);
  if (!(f >= 0.6 && f <= 1)) return false;
  const before = state.items.some((it) => !it.food) ? M.simulate(state.items, state.profile).curve : null;
  const item = {
    id: newId('food'),
    food: true,
    foodFactor: f,
    em: '🍽️',
    grams: 0,
    t: target.toISOString()
  };
  state.items.push(item);
  sortItems();
  persist();
  renderAll();
  renderItems();
  renderTimeline();
  renderQuickOptions();
  if (announce) {
    const name = foodName(f);
    if (before) {
      const after = M.simulate(state.items, state.profile).curve;
      if (!curvesDiffer(before, after)) showToast(t('toastFoodLate'));
      else showToast(t('toastFoodAdded', { name }));
    } else {
      showToast(t('toastFoodAdded', { name }));
    }
  }
  return item;
}

function removeItem(id) {
  const idx = state.items.findIndex((it) => it.id === id);
  if (idx < 0) return;
  const removed = state.items.splice(idx, 1)[0];
  if (selectedTimelineId === id) selectedTimelineId = null;
  const snapshot = { item: removed, index: idx };
  lastDeleted = snapshot;
  persist();
  renderAll();
  renderItems();
  renderTimeline();
  renderQuickOptions();
  showToast(t('toastRemoved'), {
    duration: 6500,
    actionLabel: t('toastUndo'),
    action: () => {
      if (state.items.some((it) => it.id === snapshot.item.id)) return;
      state.items.splice(Math.min(snapshot.index, state.items.length), 0, snapshot.item);
      sortItems();
      persist();
      renderAll();
      renderItems();
      renderTimeline();
      renderQuickOptions();
      showToast(t('toastRestored'));
    }
  });
}

function duplicateItem(id) {
  const it = state.items.find((item) => item.id === id);
  if (!it) return;
  state.items.push({ ...it, id: newId(it.food ? 'food' : 'it') });
  sortItems();
  persist();
  renderAll();
  renderItems();
  renderTimeline();
  renderQuickOptions();
  showToast(t('toastDuplicated'));
}

function repeatLastDrink() {
  const drinks = state.items.filter((it) => !it.food);
  if (!drinks.length) {
    showToast(t('toastRepeatNone'));
    return;
  }
  const last = drinks.reduce((a, b) => (M.toMs(a.t) >= M.toMs(b.t) ? a : b));
  const def = drinkForItem(last) || {
    id: last.drinkId || '', custom: true, nm: last.nm, em: last.em, vol: last.vol, abv: last.abv
  };
  if (!def || !def.id) {
    // Fallback: duplicate the stored item at the selected time.
    const copy = { ...last, id: newId('it'), t: normalizeMinutes(currentWhen()).toISOString() };
    if (!inWhenWindow(new Date(copy.t))) {
      showToast(t('toastTimeRange'));
      return;
    }
    state.items.push(copy);
    sortItems();
    persist();
    renderAll();
    renderItems();
    renderTimeline();
    showToast(t('toastAdded', { name: itemName(copy), g: Math.round(copy.grams) }));
    return;
  }
  addDrinkDef(def, currentWhen());
}

/* ------------------------------------------------------------------ dashboard render */

function renderAll() {
  const nowD = new Date();
  const result = evaluateNow(nowD);
  const { limit, sim, curve, hasDrinks, bac, above, windows, futureAbove, stateKey, stateLabelKey, tone } = result;

  els.bacNow.textContent = fmtNum(bac, 2);
  els.bacState.textContent = t(stateLabelKey);
  els.bacState.className = `al-state is-${stateKey}`;
  els.heroCard.dataset.tone = tone;
  els.app.dataset.tone = tone;
  els.bacUpdated.textContent = t('liveUpdated', { time: fmtTime(nowD) });

  // Fallback meter + limit chips.
  els.liquidFill.style.width = `${(clamp(bac / 1, 0, 1) * 100).toFixed(1)}%`;
  els.meterLimit.style.left = `${(clamp(limit, 0, 1) * 100).toFixed(1)}%`;
  els.meterLimitLabel.textContent = fmtNum(limit, 1);
  els.stageLimitChip.textContent = t('stageLimit', { limit: fmtLimit(limit) });
  els.legendLimit.textContent = t('chartLegendLimit', { limit: fmtLimit(limit) });

  // Stats.
  const totalG = state.items.reduce((sum, it) => sum + (it.food ? 0 : Number(it.grams) || 0), 0);
  const drinkCount = state.items.filter((it) => !it.food).length;
  els.mGrams.textContent = `${fmtInt(Math.round(totalG))} g`;
  els.mUA.textContent = fmtNum(totalG / M.UA, 1);
  els.mCount.textContent = String(drinkCount);

  const pk = result.peak;
  if (pk && pk.bac > 0.005) {
    els.mPeak.textContent = `${fmtNum(pk.bac, 2)} g/L`;
    els.mPeakTime.textContent = t('statPeakAt', { when: fmtWhen(pk.t, nowD) });
  } else {
    els.mPeak.textContent = '—';
    els.mPeakTime.textContent = '—';
  }

  if (!hasDrinks || !curve.length) {
    els.mSober.textContent = '—';
    els.mSoberSub.textContent = '—';
  } else if (bac <= M.BAC_ZERO && !futureAbove) {
    els.mSober.textContent = t('statSoberNow');
    els.mSoberSub.textContent = t('statSoberSubNow');
  } else if (result.soberAt) {
    els.mSober.textContent = fmtWhen(result.soberAt, nowD);
    if (bac <= M.BAC_ZERO && futureAbove) {
      els.mSoberSub.textContent = t('statSoberSubFuture');
    } else {
      els.mSoberSub.textContent = t('statSoberSubIn', { duration: fmtDuration(result.soberAt.getTime() - nowD.getTime()) || '0 min' });
    }
  } else if (hasDrinks && sim.horizonReached) {
    els.mSober.textContent = '—';
    els.mSoberSub.textContent = t('statSoberSubOver');
  } else {
    els.mSober.textContent = '—';
    els.mSoberSub.textContent = '—';
  }

  // Driving estimate.
  const db = els.driveBox;
  db.classList.remove('is-ok', 'is-no', 'is-neutral');
  if (!hasDrinks || !curve.length) {
    db.classList.add('is-neutral');
    els.driveTitle.textContent = t('driveNoData');
    els.driveTime.textContent = '—';
    els.driveNote.textContent = t('driveNoDataNote');
  } else if (above) {
    db.classList.add('is-no');
    els.driveTitle.textContent = t('driveDontDrive');
    const final = result.finalBelowLimit;
    if (final) {
      els.driveTime.textContent = `${t(limit === 0 ? 'driveAtZero' : 'driveAt', { when: fmtWhen(final, nowD) })} · ${t('driveIn', { duration: fmtDuration(final.getTime() - nowD.getTime()) || '0 min' })}`;
      let note = limit === 0 ? t('driveNoteAboveZero') : t('driveNoteAbove', { limit: fmtLimit(limit) });
      const first = result.firstBelow;
      if (first && final.getTime() - first.getTime() > 2 * 60000) {
        note += ' ' + t('driveNoteFirstWindow', { first: fmtWhen(first, nowD), final: fmtWhen(final, nowD) });
      }
      els.driveNote.textContent = note;
    } else {
      els.driveTime.textContent = t('driveOverHorizon');
      els.driveNote.textContent = t('driveOverHorizon');
    }
  } else {
    db.classList.add('is-ok');
    els.driveTitle.textContent = limit === 0 ? t('driveZero') : t('driveBelow');
    els.driveTime.textContent = t('driveNow');
    if (futureAbove && windows.length) {
      els.driveNote.textContent = t('driveNoteFuture', { start: fmtWhen(windows[0].start, nowD) });
    } else {
      els.driveNote.textContent = limit === 0 ? t('driveNoteBelowZero') : t('driveNoteBelow', { limit: fmtLimit(limit) });
    }
  }

  // 3D scene.
  if (scene3d && scene3d.loaded) {
    scene3d.update({ bac, limit, state: above ? 'danger' : stateKey === 'neutral' ? 'neutral' : stateKey });
  }

  // Chart.
  const markers = displayItems();
  chartState = drawChart(els.chart, {
    curve,
    markers,
    nowMs: nowD.getTime(),
    limit,
    locale: localeFor(),
    nowLabel: t('chartNow'),
    limitLabelText: t('chartLimitLabel', { limit: fmtLimit(limit) }),
    emptyText: t('chartEmpty')
  });
  els.chartTip.hidden = true;
  clearHover(els.chartHover);
  if (!hasDrinks || !curve.length) {
    els.chartSummary.textContent = t('chartSummaryNoDrinks');
  } else {
    let summary = t('chartSummary', {
      peak: pk && pk.bac > 0.005 ? fmtNum(pk.bac, 2) : '0.00',
      peakTime: pk ? fmtWhen(pk.t, nowD) : '—',
      now: fmtNum(bac, 2),
      limit: fmtLimit(limit)
    });
    if (result.finalBelowLimit) {
      summary += ' ' + t('chartSummaryBelow', { time: fmtWhen(result.finalBelowLimit, nowD) });
    } else if (above) {
      summary += ' ' + t('chartSummaryOver');
    } else if (bac <= M.BAC_ZERO && !futureAbove) {
      summary += ' ' + t('chartSummaryBelow', { time: t('driveNow') });
    }
    els.chartSummary.textContent = summary;
  }

  if (activeTab === 'timeline') renderTimeline();
}

/* ------------------------------------------------------------------ chart hover */

function hideChartTip() {
  els.chartTip.hidden = true;
  clearHover(els.chartHover);
}

function showChartTipAt(clientX) {
  if (!chartState) return;
  const rect = els.chart.getBoundingClientRect();
  const hit = chartBacAtX(chartState, clientX, rect.left);
  if (!hit) {
    hideChartTip();
    return;
  }
  drawHover(els.chartHover, chartState, hit.x, hit.bac);
  const markers = displayItems();
  let near = null;
  let best = 25 * 60000;
  for (const it of markers) {
    const d = Math.abs(it.ts - hit.ms);
    if (d < best) {
      best = d;
      near = it;
    }
  }
  const parts = [
    h('span', { class: 'al-chart__tip-head' }, [
      h('b', { text: fmtTime(new Date(hit.ms)) }),
      h('span', { text: `${fmtNum(hit.bac, 2)} g/L` })
    ])
  ];
  if (near) parts.push(h('em', { text: `${near.food ? '🍽️' : near.em} ${near.name}` }));
  els.chartTip.replaceChildren(...parts);
  els.chartTip.style.left = `${clamp(hit.x, 66, chartState.W - 66)}px`;
  els.chartTip.style.top = `${clamp(chartState.Y(hit.bac) - 14, 58, chartState.H - 26)}px`;
  els.chartTip.hidden = false;
}

function initChartInteraction() {
  const wrap = $('chartWrap');
  if (!wrap) return;
  wrap.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'mouse') showChartTipAt(ev.clientX);
  });
  wrap.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'mouse') {
      clearTimeout(chartTipTimer);
      showChartTipAt(ev.clientX);
    }
  });
  wrap.addEventListener('pointerup', (ev) => {
    if (ev.pointerType !== 'mouse') {
      clearTimeout(chartTipTimer);
      chartTipTimer = setTimeout(hideChartTip, 2600);
    }
  });
  wrap.addEventListener('pointerleave', (ev) => {
    if (ev.pointerType === 'mouse') hideChartTip();
  });
}

/* ------------------------------------------------------------------ timeline */

function selectedItem() {
  return state.items.find((it) => it.id === selectedTimelineId) || null;
}

function renderChips() {
  // Build drink rows with explicit keys for static and custom items.
  const drinkKeys = [
    ...DRINKS.map((d) => `drink:${d.id}`),
    ...state.customDrinks.map((d) => `custom:${d.id}`)
  ];
  const foodKeys = FOODS.map((f) => `food:${f.factor}`);
  const definitions = [
    { box: els.favChips, keys: state.favs, favRow: true },
    { box: els.tlDrinkChips, keys: drinkKeys, favRow: false },
    { box: els.tlFoodChips, keys: foodKeys, favRow: false }
  ];
  for (const { box, keys, favRow } of definitions) {
    box.replaceChildren();
    if (favRow && !keys.length) {
      box.append(h('span', { class: 'al-micro', text: t('tlFavEmpty') }));
      continue;
    }
    for (const key of keys) {
      const resolved = resolveFavourite(key, state.customDrinks);
      if (!resolved) continue;
      const entry = resolved.entry;
      const isFood = resolved.kind === 'food';
      const name = isFood ? t(entry.key) : (entry.custom ? entry.nm : t(entry.key));
      const em = isFood ? '🍽️' : (entry.em || '🍺');
      const meta = isFood ? `${Math.round(M.mealStrength(entry.factor) * 100)}%` : `${Math.round(Number(entry.grams) || drinkGrams(entry))}g`;
      const favOn = state.favs.includes(key);
      const wrapper = h('div', { class: 'al-chip2' + (isFood ? ' food' : ''), dataset: { key } });
      const main = h('button', {
        class: 'al-chip2__main', type: 'button', 'data-drag': key, title: name
      }, [
        h('span', { 'aria-hidden': 'true', text: em }),
        h('span', { text: name }),
        h('span', { class: 'gr', text: meta })
      ]);
      const favBtn = h('button', {
        class: 'al-chip2__fav' + (favOn ? ' on' : ''), type: 'button',
        'aria-label': t(favOn ? 'tlFavRemove' : 'tlFavAdd'), 'aria-pressed': String(favOn),
        text: favOn ? '★' : '☆'
      });
      favBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleFavourite(key);
      });
      wrapper.append(main, favBtn);
      box.appendChild(wrapper);
    }
  }
  bindChipInteractions();
}

function toggleFavourite(key) {
  const idx = state.favs.indexOf(key);
  if (idx >= 0) {
    state.favs.splice(idx, 1);
    showToast(t('toastFavRemoved'));
  } else {
    state.favs.push(key);
    showToast(t('toastFavAdded'));
  }
  persist();
  renderChips();
}

let chipDrag = null;

function addByKey(key, when, announce = true) {
  const parts = String(key || '').split(':');
  const kind = parts[0];
  const id = parts.slice(1).join(':');
  if (kind === 'drink') {
    const def = staticDrinkById(id);
    return def ? addDrinkDef(def, when) : false;
  }
  if (kind === 'custom') {
    const def = customDrinkById(id);
    return def ? addDrinkDef({ ...def, custom: true }, when) : false;
  }
  if (kind === 'food') {
    const f = FOODS.find((food) => String(food.factor) === id);
    if (!f) return false;
    return addFoodItem(f.factor, when, announce);
  }
  return false;
}

function bindChipInteractions() {
  document.querySelectorAll('.al-chip2__main[data-drag]').forEach((chip) => {
    if (chip.dataset.bound) return;
    chip.dataset.bound = '1';
    chip.addEventListener('pointerdown', (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      try { chip.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      const ghost = h('div', { class: 'al-chip2 al-tl-ghost' }, [chip.cloneNode(true)]);
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY}px`;
      document.body.appendChild(ghost);
      chipDrag = { key: chip.dataset.drag, ghost, chip, moved: false, pointerId: ev.pointerId };
      ev.preventDefault();
    });
  });
}

document.addEventListener('pointermove', (ev) => {
  if (!chipDrag) return;
  chipDrag.ghost.style.left = `${ev.clientX}px`;
  chipDrag.ghost.style.top = `${ev.clientY}px`;
  chipDrag.moved = true;
  const r = els.tlWrap.getBoundingClientRect();
  const inside = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  els.tlDrop.hidden = !inside;
  if (inside) els.tlDrop.style.left = `${ev.clientX - r.left}px`;
});

document.addEventListener('pointerup', (ev) => {
  if (!chipDrag) return;
  const drag = chipDrag;
  chipDrag = null;
  drag.ghost.remove();
  els.tlDrop.hidden = true;
  if (!drag.moved) {
    const now = normalizeMinutes(new Date());
    addByKey(drag.key, now, true);
    return;
  }
  const r = els.tlWrap.getBoundingClientRect();
  if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
  const when = timeline.timeAtClientX(ev.clientX);
  if (!when) return;
  const snapped = new Date(Math.round(when.getTime() / (5 * 60000)) * 5 * 60000);
  snapped.setSeconds(0, 0);
  if (!inWhenWindow(snapped)) {
    showToast(t('toastTimeRange'));
    return;
  }
  addByKey(drag.key, snapped, true);
});

function renderQuickOptions() {
  const current = els.tlQuickItem.value;
  els.tlQuickItem.replaceChildren();
  for (const d of allDrinkDefs()) {
    const key = d.custom ? `custom:${d.id}` : `drink:${d.id}`;
    els.tlQuickItem.append(h('option', { value: key, text: `${d.em || '🍺'} ${drinkDisplayName(d)}` }));
  }
  for (const f of FOODS) {
    els.tlQuickItem.append(h('option', { value: `food:${f.factor}`, text: `${f.em} ${t(f.key)}` }));
  }
  if (current && Array.from(els.tlQuickItem.options).some((opt) => opt.value === current)) {
    els.tlQuickItem.value = current;
  }
}

function renderAgenda() {
  if (!els.tlAgenda) return;
  els.tlAgenda.replaceChildren();
  const sorted = displayItems().slice().sort((a, b) => a.ts - b.ts);
  if (!sorted.length) {
    els.tlAgenda.append(h('li', { class: 'al-empty', text: t('tlAgendaEmpty') }));
    return;
  }
  for (const it of sorted) {
    const li = h('li', {}, [
      h('span', { text: `${fmtTime(it.t)}` }),
      h('strong', { text: `${it.food ? '🍽️' : it.em} ${it.name}` }),
      h('button', {
        class: 'al-item__btn al-item__btn--del', type: 'button', 'aria-label': t('itemRemoveAria', { name: it.name }), title: t('itemRemoveAria', { name: it.name })
      }, [iconNode('trash')])
    ]);
    li.querySelector('button').addEventListener('click', () => removeItem(it.id));
    els.tlAgenda.appendChild(li);
  }
}

function renderTimeline() {
  renderChips();
  renderQuickOptions();
  renderAgenda();
  els.tlZoomLbl.textContent = `${timeline.zoomHours}h`;
  els.tlSelBar.classList.toggle('is-on', Boolean(selectedTimelineId));
  els.tlDelSel.style.visibility = selectedTimelineId ? 'visible' : 'hidden';
  const sel = selectedItem();
  if (sel) els.tlSelInfo.textContent = `${itemEmoji(sel)} ${itemName(sel)} · ${fmtWhen(new Date(sel.t))}`;
  const display = displayItems();
  timeline.draw(display, selectedTimelineId, Date.now(), localeFor(), t('tlCanvasEmpty'), t('chartNow'));
  els.tlCanvas.setAttribute('aria-label', t('tlTitle'));
  if (!els.tlQuickWhen.value) configureWhenInput(els.tlQuickWhen, new Date());
}

function deleteSelected() {
  if (!selectedTimelineId) return;
  removeItem(selectedTimelineId);
  selectedTimelineId = null;
  renderTimeline();
}

/* ------------------------------------------------------------------ 3D scene */

function showStageFallback() {
  els.stageLoading.hidden = true;
  els.stageFallback.hidden = false;
  els.stageCanvas.hidden = true;
  els.stageReset.hidden = true;
}

async function initScene() {
  if (!webglAvailable()) {
    showStageFallback();
    return;
  }
  sceneLoading = true;
  els.stageLoading.hidden = false;
  els.stageFallback.hidden = true;
  scene3d = new AlcoholScene(els.stageCanvas, {
    quality: state.prefs.quality,
    reducedMotion: state.prefs.reducedMotion
  });
  const ok = await scene3d.init();
  if (!ok) {
    scene3d = null;
    sceneLoading = false;
    showStageFallback();
    return;
  }
  try {
    await scene3d.load(new URL('models/bar.glb', document.baseURI).href);
  } catch (err) {
    try { scene3d.dispose(); } catch (e) { /* ignore */ }
    scene3d = null;
    sceneLoading = false;
    showStageFallback();
    return;
  }
  sceneLoading = false;
  els.stageLoading.hidden = true;
  els.stageReset.hidden = false;
  scene3d.setQuality(state.prefs.quality);
  scene3d.setReducedMotion(state.prefs.reducedMotion);
  scene3d.setActive(activeTab === 'dashboard' && !document.hidden);
  renderAll();
}

/* ------------------------------------------------------------------ tabs & clock */

function setTab(which) {
  activeTab = which === 'timeline' ? 'timeline' : 'dashboard';
  const dash = activeTab === 'dashboard';
  els.tabDashboard.classList.toggle('is-on', dash);
  els.tabTimeline.classList.toggle('is-on', !dash);
  els.tabDashboard.setAttribute('aria-selected', String(dash));
  els.tabTimeline.setAttribute('aria-selected', String(!dash));
  els.dashboardView.hidden = !dash;
  els.timelineView.hidden = dash;
  if (scene3d) scene3d.setActive(dash && !document.hidden);
  if (dash) renderAll();
  else renderTimeline();
}

function updateClock() {
  const now = new Date();
  els.liveClock.textContent = fmtTime(now);
}

function configureInputs() {
  configureWhenInput(els.when, new Date());
  configureWhenInput(els.tlQuickWhen, new Date());
}

/* ------------------------------------------------------------------ language refresh */

function refreshLanguage() {
  fillProfileForm();
  updateProfileChrome();
  renderCategories();
  renderDrinks();
  renderItems();
  renderQuickOptions();
  if (activeTab === 'timeline') renderTimeline();
  else renderTimeline();
  if (!els.confirmModal.hidden) els.confirmText.textContent = t(confirmTextKey);
  if (!els.customModal.hidden && !els.customError.hidden) els.customError.textContent = t(els.customError.dataset.key || 'customErrorName');
  renderAll();
  if (activeTab === 'timeline') renderTimeline();
}

/* ------------------------------------------------------------------ events */

function handleProfileErrorFocus() {
  showProfileError({});
}

function bindEvents() {
  // Header.
  els.settingsBtn.addEventListener('click', openSettings);
  els.infoBtn.addEventListener('click', () => openModal(els.infoModal, els.infoBtn));
  els.infoOk.addEventListener('click', () => closeModal(els.infoModal));

  // Profile.
  document.querySelectorAll('.al-sexbtn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.sex = btn.dataset.sex === 'female' ? 'female' : 'male';
      fillProfileForm();
      updateProfileChrome();
      persist();
      if (hasCompleteProfile(state.profile) && !isMinor() && !els.mainGrid.hidden) {
        renderAll();
        renderTimeline();
      }
    });
  });
  els.saveProfile.addEventListener('click', saveProfile);
  [els.weight, els.height, els.age, els.metab].forEach((input) => {
    input.addEventListener('input', () => {
      if (!els.profileError.hidden) handleProfileErrorFocus();
    });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') saveProfile();
    });
  });
  els.closeProfile.addEventListener('click', closeProfileCard);
  els.editProfile.addEventListener('click', () => openProfile(true));
  els.underageEdit.addEventListener('click', () => {
    closeModal(els.underage, false);
    openProfile(true);
    try { els.age.focus(); } catch (err) { /* ignore */ }
  });

  // Tabs.
  els.tabDashboard.addEventListener('click', () => setTab('dashboard'));
  els.tabTimeline.addEventListener('click', () => setTab('timeline'));
  const tablist = els.tabDashboard.parentElement;
  tablist.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    const next = activeTab === 'dashboard' ? 'timeline' : 'dashboard';
    setTab(next);
    (next === 'dashboard' ? els.tabDashboard : els.tabTimeline).focus();
  });

  // Add controls.
  els.whenNow.addEventListener('click', () => configureWhenInput(els.when, new Date()));
  els.addFood.addEventListener('click', () => {
    addFoodItem(Number(els.foodSel.value), currentWhen(), true);
  });
  els.drinkSearch.addEventListener('input', () => {
    searchQuery = els.drinkSearch.value || '';
    renderDrinks();
  });
  els.customDrinkBtn.addEventListener('click', openCustomModal);
  els.repeatBtn.addEventListener('click', repeatLastDrink);
  els.clearAll.addEventListener('click', () => {
    if (!state.items.length) return;
    openConfirm('confirmClearText', () => {
      state.items = [];
      selectedTimelineId = null;
      persist();
      renderAll();
      renderItems();
      renderTimeline();
      showToast(t('toastCleared'));
    });
  });

  // Chart hover already bound in initChartInteraction.

  // Timeline.
  els.tlZoomOut.addEventListener('click', () => { timeline.zoom(-1); renderTimeline(); });
  els.tlZoomIn.addEventListener('click', () => { timeline.zoom(1); renderTimeline(); });
  els.tlDelSel.addEventListener('click', deleteSelected);
  els.tlDelSelBar.addEventListener('click', deleteSelected);
  els.tlCanvas.addEventListener('click', (ev) => {
    const hit = timeline.hitTest(ev.clientX, ev.clientY, displayItems());
    selectedTimelineId = hit ? hit.id : null;
    renderTimeline();
  });
  els.tlCanvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    timeline.zoom(ev.deltaY > 0 ? 1 : -1);
    renderTimeline();
  }, { passive: false });
  els.tlQuickAdd.addEventListener('click', () => {
    const key = els.tlQuickItem.value;
    const when = parseInputDate(els.tlQuickWhen.value) || new Date();
    if (!key) return;
    const snapped = normalizeMinutes(when);
    addByKey(key, snapped, true);
  });

  // Settings.
  els.limitSelect.addEventListener('change', () => {
    state.prefs.limit = M.normalizeLimit(els.limitSelect.value);
    persist();
    applyPrefsUi();
    renderAll();
    showToast(t('toastLimitChanged'));
  });
  els.qualitySelect.addEventListener('change', () => {
    state.prefs.quality = els.qualitySelect.value;
    persist();
    applyPrefsUi();
  });
  els.motionCheck.addEventListener('change', () => {
    state.prefs.reducedMotion = els.motionCheck.checked;
    persist();
    applyPrefsUi();
    renderAll();
  });
  els.settingsDone.addEventListener('click', () => closeModal(els.settingsModal));
  els.exportBtn.addEventListener('click', () => {
    const text = serializeBackup(state);
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      a.href = url;
      a.download = `alcotracker-3d-backup-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('exportDone'));
    } catch (err) {
      showToast(t('importError'));
    }
  });
  els.importBtn.addEventListener('click', () => els.importInput.click());
  els.importInput.addEventListener('change', async () => {
    const file = els.importInput.files && els.importInput.files[0];
    els.importInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBackup(text);
      if (!imported) {
        showToast(t('importError'));
        return;
      }
      state = imported;
      persist();
      applyPrefsUi();
      updateProfileChrome();
      fillProfileForm();
      syncVisibility();
      renderAll();
      renderItems();
      renderTimeline();
      if (isMinor()) openUnderage();
      showToast(t('importDone'));
    } catch (err) {
      showToast(t('importError'));
    }
  });
  els.resetDataBtn.addEventListener('click', () => {
    openConfirm('confirmResetText', () => {
      state = defaultState();
      persist();
      selectedTimelineId = null;
      profileOpen = true;
      fillProfileForm();
      updateProfileChrome();
      applyPrefsUi();
      syncVisibility();
      renderAll();
      renderItems();
      renderTimeline();
      showToast(t('toastReset'));
    });
  });

  // Custom drink.
  els.customCancel.addEventListener('click', () => closeModal(els.customModal));
  els.customSave.addEventListener('click', () => {
    const name = sanitizeText(els.customName.value, 60);
    const vol = Number(els.customVol.value);
    const abv = Number(els.customAbv.value);
    let errorKey = '';
    if (!name) errorKey = 'customErrorName';
    else if (!Number.isFinite(vol) || vol < 10 || vol > 5000) errorKey = 'customErrorVol';
    else if (!Number.isFinite(abv) || abv < 0 || abv > 100) errorKey = 'customErrorAbv';
    if (errorKey) {
      els.customError.dataset.key = errorKey;
      els.customError.textContent = t(errorKey);
      els.customError.hidden = false;
      return;
    }
    els.customError.hidden = true;
    const created = normalizeCustomDrinks([{
      id: `custom_${Date.now().toString(36)}`,
      nm: name,
      vol,
      abv,
      em: abv >= 25 ? '🥃' : abv <= 8 ? '🍺' : '🍹'
    }])[0];
    if (!created) {
      els.customError.dataset.key = 'customErrorVol';
      els.customError.textContent = t('customErrorVol');
      els.customError.hidden = false;
      return;
    }
    state.customDrinks.push(created);
    persist();
    renderDrinks();
    renderQuickOptions();
    renderChips();
    closeModal(els.customModal);
    showToast(t('toastCustomAdded'));
  });

  // Confirm.
  els.confirmCancel.addEventListener('click', () => closeModal(els.confirmModal));
  els.confirmOk.addEventListener('click', () => {
    const action = confirmAction;
    closeModal(els.confirmModal, false);
    confirmAction = null;
    if (action) action();
  });

  // Generic modal close buttons, backdrop, Escape, focus trap.
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.al-modal');
      if (modal) closeModal(modal);
    });
  });
  document.querySelectorAll('.al-modal').forEach((modal) => {
    modal.addEventListener('click', (ev) => {
      if (ev.target !== modal) return;
      if (modal === els.underage) return;
      if (modal === els.confirmModal) {
        closeModal(modal);
      } else {
        closeModal(modal);
      }
    });
  });
  document.addEventListener('keydown', (ev) => {
    if (!activeModal) return;
    if (ev.key === 'Escape') {
      if (activeModal === els.underage) return;
      ev.preventDefault();
      closeModal(activeModal);
      return;
    }
    if (ev.key === 'Tab') {
      const box = activeModal.querySelector('.al-modal__box');
      if (box) trapFocus(ev, box);
    }
  });

  // Stage controls.
  els.stageReset.addEventListener('click', () => { if (scene3d) scene3d.resetView(); });

  // Page-level events.
  document.addEventListener('keydown', (ev) => {
    const tag = document.activeElement && document.activeElement.tagName;
    const editing = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    if (!editing && (ev.key === 'n' || ev.key === 'N')) {
      configureWhenInput(els.when, new Date());
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      updateClock();
      renderAll();
      if (scene3d && activeTab === 'dashboard') scene3d.setActive(true);
    } else if (scene3d) {
      scene3d.setActive(false);
    }
  });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (activeTab === 'timeline') renderTimeline();
      else drawChart(els.chart, chartOptsFromState());
    }, 140);
  });
}

function chartOptsFromState() {
  // Lightweight redraw helper for resize when the main thread is idle.
  return {
    curve: state.items.length ? M.buildCurve(state.items, state.profile) : [],
    markers: displayItems(),
    nowMs: Date.now(),
    limit: M.normalizeLimit(state.prefs.limit),
    locale: localeFor(),
    nowLabel: t('chartNow'),
    limitLabelText: t('chartLimitLabel', { limit: fmtLimit(state.prefs.limit) }),
    emptyText: t('chartEmpty')
  };
}

/* ------------------------------------------------------------------ self-test / debug */

function runSelfTest() {
  try {
    const out = M.selfTest();
    const fails = out.filter((x) => !x.pass);
    console[fails.length ? 'warn' : 'info']('[AlcoTracker] self-test', fails.length ? fails : `all ${out.length} checks passed`);
    return out;
  } catch (err) {
    console.warn('[AlcoTracker] self-test error', err);
    return [];
  }
}

/* ------------------------------------------------------------------ init */

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);
  configureInputs();
  fillProfileForm();
  updateProfileChrome();
  applyPrefsUi();
  profileOpen = !hasCompleteProfile(state.profile);
  syncVisibility();
  renderCategories();
  renderDrinks();
  renderItems();
  renderQuickOptions();
  renderTimeline();
  initChartInteraction();
  bindEvents();
  initGlass(document);
  updateClock();
  renderAll();
  renderTimeline();
  if (isMinor()) openUnderage();
  runSelfTest();

  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
    applyStatic(document);
    refreshLanguage();
  });

  window.__ALCO__ = {
    state: () => state,
    model: M,
    grams: M.grams,
    estimateVd: (p) => M.estimateVd(p || state.profile),
    buildCurve: (items, profile) => M.buildCurve(items || state.items, profile || state.profile),
    bacAt: M.bacAt,
    crossing: M.crossing,
    nextCrossing: M.nextCrossing,
    lastCrossing: M.lastCrossing,
    peaks: M.peakInfo,
    peakInfo: M.peakInfo,
    selfTest: runSelfTest,
    renderAll,
    renderItems,
    renderTimeline,
    addDrinkDef,
    addFoodItem,
    removeItem,
    duplicateItem,
    setTab,
    openSettings,
    openCustomModal,
    scene: () => scene3d,
    sceneDebug: () => (scene3d ? scene3d.debugInfo() : null),
    getSnapshot: () => {
      const r = evaluateNow(new Date());
      return {
        bac: r.bac, limit: r.limit, above: r.above, stateKey: r.stateKey, stateLabelKey: r.stateLabelKey,
        tone: r.tone, futureAbove: r.futureAbove, peak: r.peak, soberAt: r.soberAt,
        firstBelow: r.firstBelow, finalBelowLimit: r.finalBelowLimit, totalGrams: r.sim.totalGrams,
        vd: r.sim.vd, beta: r.sim.beta, capped: r.sim.capped, horizonReached: r.sim.horizonReached,
        points: r.curve.length
      };
    }
  };

  setInterval(() => {
    updateClock();
    if (!els.mainGrid.hidden && !document.hidden) renderAll();
  }, 15000);

  initScene();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
