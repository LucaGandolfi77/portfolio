/* Seconds Distance — view controller (DOM, live clock, persistence, shell sync) */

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
  DAY,
  DEFAULT_END_OFFSET_MS,
  PLANETS,
  STATE_KEY,
  UNITS,
  YEAR,
  applyEndPreset,
  applyStartPreset,
  breakdownRows,
  decimalsFor,
  defaultState,
  floorMinute,
  formatAdaptive,
  formatInput,
  formatNumber,
  funRows,
  isSingular,
  parseInput,
  parseStoredState,
  planetYears,
  serializeState,
  unitValue
} from './time-logic.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';

const els = {
  app: $('app'),
  signTxt: $('signTxt'),
  bigVal: $('bigVal'),
  unitTxt: $('unitTxt'),
  equivTxt: $('equivTxt'),
  unitSeg: $('unitSeg'),
  liveBtn: $('liveBtn'),
  whenTxt: $('whenTxt'),
  startDt: $('startDt'),
  endDt: $('endDt'),
  swapBtn: $('swapBtn'),
  brkRows: $('brkRows'),
  planetRows: $('planetRows'),
  planetNote: $('planetNote'),
  funRows: $('funRows'),
  toast: $('toast'),
  toastMsg: $('toastMsg')
};

let state = defaultState(Date.now());
let toastTimer = 0;
let lastSecond = -1;
let breakdownRefs = [];
let planetRefs = [];
let funRefs = [];

const BREAKDOWN_META = [
  { id: 'y', label: 'brkYears', abbr: 'abbrY' },
  { id: 'mo', label: 'brkMonths', abbr: 'abbrMo' },
  { id: 'd', label: 'brkDays', abbr: 'abbrD' },
  { id: 'h', label: 'brkHours', abbr: 'abbrH' },
  { id: 'm', label: 'brkMinutes', abbr: 'abbrM' },
  { id: 's', label: 'brkSeconds', abbr: 'abbrS' }
];
const FUN_ICONS = {
  sunrises: 'sun',
  moons: 'moon',
  heartbeats: 'heart',
  breaths: 'wind',
  light: 'zap'
};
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

function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

const UNIT_SINGULAR = {
  seconds: 'second',
  minutes: 'minute',
  hours: 'hour',
  days: 'day',
  weeks: 'week',
  second: 'second',
  minute: 'minute',
  hour: 'hour',
  day: 'day',
  week: 'week',
  year: 'year',
  month: 'month'
};

function pluralUnit(unit, value) {
  const form = isSingular(value) ? 'one' : 'many';
  return t(`u_${UNIT_SINGULAR[unit] || unit}_${form}`);
}

function unitAmount(value, unit, maxDecimals, locale) {
  const rounded = Number(Number(value).toFixed(maxDecimals));
  return `${formatNumber(value, locale, maxDecimals)} ${pluralUnit(unit, rounded)}`;
}

function formatDateTime(date, locale) {
  const datePart = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
  const timeOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (date.getSeconds() !== 0) timeOptions.second = '2-digit';
  const timePart = new Intl.DateTimeFormat(locale, timeOptions).format(date);
  return `${datePart} · ${timePart}`;
}

function showToast(message) {
  els.toastMsg.textContent = message;
  els.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('on'), 2200);
}

/* ------------------------------------------------------------------ state */

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return parseStoredState(raw, Date.now());
  } catch (err) { /* ignore */ }
  return defaultState(Date.now());
}

function save() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(serializeState(state)));
  } catch (err) { /* ignore */ }
}

function computeInfo(now = new Date()) {
  const nowMs = now.getTime();
  const startMs = state.mode === 'live' ? nowMs : state.startMs;
  const endMs = state.endMs;
  const valid = Number.isFinite(startMs) && Number.isFinite(endMs);
  const sec = valid ? (endMs - startMs) / 1000 : null;
  return {
    nowMs,
    startMs,
    endMs,
    valid: valid && Number.isFinite(sec),
    sec,
    abs: valid && Number.isFinite(sec) ? Math.abs(sec) : 0,
    past: valid && Number.isFinite(sec) ? sec < 0 : false
  };
}

/* ------------------------------------------------------------------ rendering */

function updateUnitButtons() {
  els.unitSeg.querySelectorAll('button[data-unit]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
  });
}

function updateLiveButton() {
  els.liveBtn.setAttribute('aria-pressed', String(state.mode === 'live'));
}

function syncInputs(now = new Date()) {
  els.startDt.readOnly = state.mode === 'live';
  els.startDt.value = state.mode === 'live'
    ? formatInput(now)
    : (state.startMs != null ? formatInput(new Date(state.startMs)) : '');
  els.endDt.value = state.endMs != null ? formatInput(new Date(state.endMs)) : '';
}

function renderRowsStructure() {
  const locale = localeFor();
  els.brkRows.replaceChildren();
  breakdownRefs = [];
  const emptyBreakdown = breakdownRows(0);
  const fragment = document.createDocumentFragment();
  emptyBreakdown.forEach((item) => {
    const meta = BREAKDOWN_META.find((entry) => entry.id === item.id);
    const numEl = h('span', { class: 'sd-row__num' });
    const barEl = h('i');
    barEl.style.background = item.color;
    const row = h('div', { class: 'sd-row', role: 'listitem' }, [
      h('span', { class: 'sd-row__label' }, [
        h('i', { class: 'sd-dot', style: `background:${item.color}`, 'aria-hidden': 'true' }),
        h('span', { text: t(meta.label) })
      ]),
      h('span', { class: 'sd-bar', 'aria-hidden': 'true' }, [barEl]),
      h('span', { class: 'sd-row__value' }, [numEl, h('small', { text: t(meta.abbr) })])
    ]);
    fragment.appendChild(row);
    breakdownRefs.push({ numEl, barEl });
  });
  els.brkRows.replaceChildren(fragment);

  els.planetRows.replaceChildren();
  planetRefs = [];
  const planets = planetYears(0);
  const planetFragment = document.createDocumentFragment();
  planets.forEach((planet) => {
    const numEl = h('span', { class: 'sd-row__num' });
    const barEl = h('i');
    barEl.style.background = planet.color;
    const row = h('div', { class: 'sd-row', role: 'listitem' }, [
      h('span', { class: 'sd-row__label' }, [
        h('i', { class: 'sd-dot sd-dot--planet', style: `background:${planet.color}`, 'aria-hidden': 'true' }),
        h('span', { text: t(`planet_${planet.id}`) })
      ]),
      h('span', { class: 'sd-bar', 'aria-hidden': 'true' }, [barEl]),
      h('span', { class: 'sd-row__value' }, [numEl, h('small', { text: t('planetYearShort') })])
    ]);
    planetFragment.appendChild(row);
    planetRefs.push({ numEl, barEl });
  });
  els.planetRows.replaceChildren(planetFragment);

  els.funRows.replaceChildren();
  funRefs = [];
  const funValues = funRows(0);
  const funFragment = document.createDocumentFragment();
  funValues.forEach((entry) => {
    const numEl = h('span', { class: 'sd-row__num' });
    const unitEl = h('small', { text: entry.unit === 'km' ? t('unitKm') : '' });
    const row = h('div', { class: 'sd-row sd-row--plain', role: 'listitem' }, [
      h('span', { class: 'sd-row__label' }, [
        h('span', { class: 'sd-fun-ico', 'aria-hidden': 'true' }, [icon(FUN_ICONS[entry.id] || 'orbit')]),
        h('span', { text: t(`fun_${entry.id}`) })
      ]),
      h('span', { class: 'sd-row__value sd-row__value--fun' }, [numEl, unitEl])
    ]);
    funFragment.appendChild(row);
    funRefs.push({ numEl });
  });
  els.funRows.replaceChildren(funFragment);

  const mars = PLANETS.find((planet) => planet.id === 'mars');
  const pluto = PLANETS.find((planet) => planet.id === 'pluto');
  els.planetNote.textContent = t('planetNote', {
    mars: t('planet_mars'),
    marsDays: formatNumber(mars.days, locale, 2),
    pluto: t('planet_pluto'),
    plutoDays: formatNumber(pluto.days, locale, 0)
  });
}

function updateRows(info) {
  const abs = info.valid ? info.abs : 0;
  const locale = localeFor();

  const breakdown = breakdownRows(abs);
  const breakdownMax = Math.max(1, ...breakdown.map((item) => item.value));
  breakdown.forEach((item, index) => {
    const ref = breakdownRefs[index];
    if (!ref) return;
    ref.numEl.textContent = formatNumber(item.value, locale, 0);
    ref.barEl.style.width = `${Math.max(2, (item.value / breakdownMax) * 100).toFixed(1)}%`;
  });

  const planets = planetYears(abs);
  const planetMax = Math.max(1e-12, ...planets.map((item) => item.value));
  planets.forEach((item, index) => {
    const ref = planetRefs[index];
    if (!ref) return;
    ref.numEl.textContent = formatAdaptive(item.value, locale);
    ref.barEl.style.width = `${Math.max(2, (item.value / planetMax) * 100).toFixed(1)}%`;
  });

  const fun = funRows(abs);
  fun.forEach((item, index) => {
    const ref = funRefs[index];
    if (!ref) return;
    ref.numEl.textContent = formatAdaptive(item.value, locale);
  });
}

function renderHero(info) {
  if (!info.valid) {
    els.signTxt.textContent = '';
    els.bigVal.textContent = '\u2014';
    els.unitTxt.textContent = t('pickTwo');
    els.equivTxt.textContent = '';
    els.app.dataset.state = 'empty';
    return;
  }
  const locale = localeFor();
  const signKey = state.mode === 'live'
    ? (info.past ? 'signPassed' : 'signCountdown')
    : (info.past ? 'signPast' : 'signBetween');
  els.signTxt.textContent = t(signKey);

  const value = unitValue(info.abs, state.unit);
  const decimals = state.unit === 'seconds' ? 0 : decimalsFor(value);
  els.bigVal.textContent = formatNumber(value, locale, decimals);
  els.unitTxt.textContent = pluralUnit(state.unit, value);
  els.equivTxt.textContent = equivText(info.abs, locale);
  els.app.dataset.state = state.mode === 'live'
    ? (info.past ? 'passed' : 'live')
    : (info.past ? 'past' : 'range');
}

function equivText(abs, locale) {
  const parts = [];
  if (abs < DAY) parts.push(unitAmount(unitValue(abs, 'seconds'), 'second', 0, locale));
  else if (abs < YEAR) parts.push(unitAmount(abs / DAY, 'day', 2, locale));
  else parts.push(unitAmount(abs / YEAR, 'year', 2, locale));
  if (state.unit !== 'seconds') {
    parts.push(unitAmount(unitValue(abs, 'seconds'), 'second', 0, locale));
  }
  return parts.join(' \u00b7 ');
}

function updateWhen(info) {
  if (!info.valid) {
    els.whenTxt.textContent = '';
    return;
  }
  const locale = localeFor();
  const endText = formatDateTime(new Date(info.endMs), locale);
  if (state.mode === 'live') {
    els.whenTxt.textContent = t('whenLive', { end: endText });
  } else {
    const startText = formatDateTime(new Date(info.startMs), locale);
    els.whenTxt.textContent = t('whenRange', { start: startText, end: endText });
  }
}

function renderAll() {
  const now = new Date();
  syncInputs(now);
  updateLiveButton();
  updateUnitButtons();
  renderRowsStructure();
  const info = computeInfo(now);
  renderHero(info);
  updateRows(info);
  updateWhen(info);
}

/* ------------------------------------------------------------------ actions */

function toggleLive() {
  const now = new Date();
  if (state.mode === 'live') {
    state.mode = 'range';
    state.startMs = floorMinute(now).getTime();
    showToast(t('toastLiveOff'));
  } else {
    state.mode = 'live';
    state.startMs = null;
    lastSecond = -1;
    if (!Number.isFinite(state.endMs)) {
      state.endMs = floorMinute(now.getTime() + DEFAULT_END_OFFSET_MS).getTime();
    }
    showToast(t('toastLiveOn'));
  }
  save();
  renderAll();
}

function applyStart(key) {
  const date = applyStartPreset(new Date(), key);
  if (!date) return;
  state.mode = 'range';
  state.startMs = date.getTime();
  save();
  renderAll();
}

function applyEnd(key) {
  const now = new Date();
  const base = state.mode === 'live'
    ? now
    : (state.startMs != null ? new Date(state.startMs) : now);
  const date = applyEndPreset(base, key);
  if (!date) return;
  state.endMs = date.getTime();
  if (key === 'ny') showToast(t('toastNewYear', { year: date.getFullYear() }));
  save();
  renderAll();
}

function swapMoments() {
  const now = new Date();
  const start = state.mode === 'live'
    ? floorMinute(now)
    : (state.startMs != null ? new Date(state.startMs) : null);
  const end = Number.isFinite(state.endMs) ? new Date(state.endMs) : null;
  if (!start || !end) {
    showToast(t('pickTwo'));
    return;
  }
  state.mode = 'range';
  state.startMs = end.getTime();
  state.endMs = start.getTime();
  save();
  renderAll();
  showToast(t('toastSwapped'));
}

function setUnit(unit) {
  if (!Object.prototype.hasOwnProperty.call(UNITS, unit)) return;
  if (state.unit === unit) {
    updateUnitButtons();
    return;
  }
  state.unit = unit;
  updateUnitButtons();
  save();
  const info = computeInfo(new Date());
  renderHero(info);
}

function onDateInput(which) {
  const input = which === 'start' ? els.startDt : els.endDt;
  if (which === 'start' && state.mode === 'live') return;
  const value = input.value;
  if (value && value.length < 16) return;
  const date = value ? parseInput(value) : null;
  if (value && !date) return;
  const ms = date ? date.getTime() : null;
  if (which === 'start') state.startMs = ms;
  else state.endMs = ms;
  save();
  renderAll();
}

/* ------------------------------------------------------------------ events */

function bindEvents() {
  els.liveBtn.addEventListener('click', toggleLive);
  els.swapBtn.addEventListener('click', swapMoments);

  document.querySelectorAll('.sd-chip[data-start]').forEach((button) => {
    button.addEventListener('click', () => applyStart(button.dataset.start));
  });
  document.querySelectorAll('.sd-chip[data-end]').forEach((button) => {
    button.addEventListener('click', () => applyEnd(button.dataset.end));
  });

  els.unitSeg.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-unit]');
    if (button) setUnit(button.dataset.unit);
  });

  els.startDt.addEventListener('input', () => onDateInput('start'));
  els.startDt.addEventListener('change', () => onDateInput('start'));
  els.endDt.addEventListener('input', () => onDateInput('end'));
  els.endDt.addEventListener('change', () => onDateInput('end'));

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderAll();
  });
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
    applyStatic(document);
    renderAll();
  });
}

function tick() {
  if (document.hidden || state.mode !== 'live') return;
  const now = new Date();
  const second = Math.floor(now.getTime() / 1000);
  if (second === lastSecond) return;
  lastSecond = second;
  const startText = formatInput(now);
  if (els.startDt.value !== startText) els.startDt.value = startText;
  const info = computeInfo(now);
  renderHero(info);
  updateRows(info);
}

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);

  state = loadState();
  bindEvents();
  renderAll();
  initGlass(document);
  setInterval(tick, 250);

  window.__secondsDistance = {
    storageKey: STATE_KEY,
    getState: () => ({ ...state }),
    getSnapshot: () => {
      const info = computeInfo(new Date());
      return {
        valid: info.valid,
        seconds: info.sec,
        absSeconds: info.abs,
        past: info.past,
        mode: state.mode,
        unit: state.unit,
        lang: getLang()
      };
    },
    setUnit,
    applyStart,
    applyEnd,
    renderAll
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
