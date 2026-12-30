/* People Simulator 3D — Liquid Glass UI, cards, modals and controls */
import { STATES, ACTIVITIES, EVENTS, COHORTS } from './config.js';
import { DB, USA, stateProfile, stateDensity, timezoneLabel, stateLocalDate, topActivities, metrics as computeMetrics, dominant } from './model.js';
import { t, applyStatic, getLang, localeFor } from './i18n.js';
import { activityBars, donut, sparkline, dayStrip } from './charts.js';
import { iconSvg } from './icons.js';

const $ = (id) => document.getElementById(id);
const ACT_BY_ID = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));
const EVENTS_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
const METRIC_KEYS = ['happiness', 'traffic', 'energy', 'productivity', 'sleepDebt'];
const METRIC_ICONS = {
  happiness: 'metric-happiness',
  traffic: 'metric-traffic',
  energy: 'metric-energy',
  productivity: 'metric-productivity',
  sleepDebt: 'metric-sleepdebt'
};
const COHORT_COLORS = { young: '#22d3ee', adult: '#a78bfa', senior: '#f472b6' };
const EVENT_DESC_KEYS = {
  none: 'eventNoneDesc',
  snow: 'eventSnowDesc',
  heat: 'eventHeatDesc',
  holiday: 'eventHolidayDesc',
  gameday: 'eventGameDayDesc',
  blackout: 'eventBlackoutDesc'
};

let H = {};
let modalTrigger = null;
let modalOpen = false;
let toastTimer = 0;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function actLabel(id, lang) {
  const a = ACT_BY_ID[id];
  if (!a) return id;
  return lang === 'it' ? a.it : a.en;
}

function eventLabel(id) {
  const e = EVENTS_BY_ID[id];
  return e ? (getLang() === 'it' ? e.it : e.en) : id;
}

function icon(name, cls = 'ico') {
  return iconSvg(name, cls);
}

function fmtInt(n) {
  try { return new Intl.NumberFormat(localeFor(), { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }
  catch (err) { return String(Math.round(Number(n) || 0)); }
}

function compactPop(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return String(Math.round(v));
}

export function toast(msg) {
  const node = $('toast');
  const label = $('toastMsg');
  if (!node || !label) return;
  label.textContent = msg;
  node.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-on'), 2400);
}

/* ------------------------------------------------------------------ modal */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(ev, container) {
  const items = focusable(container);
  if (!items.length) { ev.preventDefault(); return; }
  const first = items[0];
  const last = items[items.length - 1];
  const cur = document.activeElement;
  if (ev.shiftKey && (cur === first || !container.contains(cur))) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && cur === last) {
    ev.preventDefault();
    first.focus();
  }
}

export function isModalOpen() {
  return modalOpen;
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  modalOpen = false;
  if (restore && modalTrigger && document.contains(modalTrigger) && typeof modalTrigger.focus === 'function') {
    const target = modalTrigger;
    modalTrigger = null;
    try { target.focus(); } catch (err) { /* ignore */ }
  } else {
    modalTrigger = null;
  }
}

export function openModal({ title, body, actions = [], onMount = null }) {
  const modal = $('modal');
  if (!modal) return;
  if (!modalOpen) modalTrigger = document.activeElement;
  modalOpen = true;
  $('modalTitle').textContent = title;
  const bodyEl = $('modalBody');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else {
    bodyEl.replaceChildren();
    if (body instanceof Node) bodyEl.appendChild(body);
  }
  const bar = $('modalActions');
  bar.replaceChildren();
  actions.forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ps-btn' + (action.primary ? ' ps-btn--primary' : ' ps-btn--ghost');
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      let shouldClose = true;
      if (typeof action.onClick === 'function') {
        const result = action.onClick();
        if (result === false) shouldClose = false;
      }
      if (shouldClose) closeModal();
    });
    bar.appendChild(btn);
  });
  modal.hidden = false;
  if (typeof onMount === 'function') onMount(bodyEl, modal.querySelector('.ps-modal__box'));
  const target = modal.querySelector('.ps-btn--primary') || modal.querySelector('button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

export function openTutorial() {
  const body = `
    <p class="ps-modal__lead">${esc(t('tutorialText'))}</p>
    <div class="ps-tut">
      <div class="ps-tut__step">
        <span class="ps-tut__num">${icon('spark')}</span>
        <div><h3>${esc(t('tutorialStep1Title'))}</h3><p>${esc(t('tutorialStep1Text'))}</p></div>
      </div>
      <div class="ps-tut__step">
        <span class="ps-tut__num">${icon('cube')}</span>
        <div><h3>${esc(t('tutorialStep2Title'))}</h3><p>${esc(t('tutorialStep2Text'))}</p></div>
      </div>
      <div class="ps-tut__step">
        <span class="ps-tut__num">${icon('sliders')}</span>
        <div><h3>${esc(t('tutorialStep3Title'))}</h3><p>${esc(t('tutorialStep3Text'))}</p></div>
      </div>
    </div>
    <div class="ps-keys">
      <h4>${esc(t('shortcutsTitle'))}</h4>
      <ul>
        <li><kbd>Space</kbd><span>${esc(t('shortcutPlay'))}</span></li>
        <li><kbd>F</kbd><span>${esc(t('shortcutHour'))}</span></li>
        <li><kbd>D</kbd><span>${esc(t('shortcutDay'))}</span></li>
        <li><kbd>Home</kbd><span>${esc(t('shortcutReset'))}</span></li>
      </ul>
    </div>`;
  openModal({
    title: t('tutorial'),
    body,
    actions: [{ label: t('ok'), primary: true }]
  });
}

function compareSide(name, time, event) {
  const lang = getLang();
  const profile = stateProfile(name || null, time, event);
  const record = name ? DB[name] : null;
  const population = record ? record.pop : USA.pop;
  const dom = dominant(profile.mix);
  const act = ACT_BY_ID[dom];
  const met = computeMetrics(profile.mix);
  const tops = topActivities(profile.mix, 5);
  const metricRows = METRIC_KEYS.map((k) => {
    const v = met[k];
    return `<div class="ps-cmp__metric"><span>${icon(METRIC_ICONS[k])}${esc(t(k))}</span><b>${v}</b><span class="ps-meter"><i style="width:${v}%"></i></span></div>`;
  }).join('');
  const actRows = tops.map(({ id, value }) => {
    const a = ACT_BY_ID[id];
    const color = a ? a.color : '#22d3ee';
    return `<div class="ps-cmp__act">
      <span class="ps-cmp__actico" style="color:${color}">${icon(a ? a.icon : 'act-home')}</span>
      <span class="ps-cmp__actname">${esc(actLabel(id, lang))}</span>
      <span class="ps-cmp__acttrack"><i style="width:${value}%;background:${color}"></i></span>
      <b>${value}%</b>
    </div>`;
  }).join('');
  return `<section class="ps-cmp">
    <div class="ps-cmp__head">
      <h3>${esc(name || t('national'))}</h3>
      <span class="ps-badge">${compactPop(population)}</span>
    </div>
    <p class="ps-cmp__dom"><span class="ps-cmp__domico" style="--act:${act ? act.color : '#22d3ee'}">${icon(act ? act.icon : 'act-home')}</span>
      <span><small>${esc(t('compareDominant'))}</small><b>${esc(act ? actLabel(act.id, lang) : dom)} · ${profile.mix[dom]}%</b></span></p>
    <div class="ps-cmp__metrics">${metricRows}</div>
    <div class="ps-cmp__acts">${actRows}</div>
  </section>`;
}

export function openCompare({ time, event, selectedName }) {
  const lang = getLang();
  const options = `<option value="">${esc(t('national'))}</option>`
    + STATES.map((s) => `<option value="${esc(s[0])}">${esc(s[0])}</option>`).join('');
  const body = `
    <p class="ps-modal__lead">${esc(t('compareHint'))}</p>
    <div class="ps-cmp__pickers">
      <label class="ps-field"><span>${esc(t('compareA'))}</span><select id="cmpA" aria-label="${esc(t('compareA'))}">${options}</select></label>
      <label class="ps-field"><span>${esc(t('compareB'))}</span><select id="cmpB" aria-label="${esc(t('compareB'))}">${options}</select></label>
    </div>
    <div id="cmpGrid" class="ps-cmp__grid"></div>`;
  openModal({
    title: t('compareTitle'),
    body,
    actions: [{ label: t('close'), primary: true }],
    onMount: (bodyEl) => {
      const aSel = bodyEl.querySelector('#cmpA');
      const bSel = bodyEl.querySelector('#cmpB');
      const grid = bodyEl.querySelector('#cmpGrid');
      const a = selectedName || 'California';
      const b = a === 'New York' ? 'Texas' : 'New York';
      aSel.value = a;
      bSel.value = b;
      const paint = () => {
        grid.innerHTML = compareSide(aSel.value || null, time, event) + compareSide(bSel.value || null, time, event);
      };
      aSel.addEventListener('change', paint);
      bSel.addEventListener('change', paint);
      paint();
    }
  });
}

function eventDescription(id) {
  return t(EVENT_DESC_KEYS[id] || 'eventNoneDesc');
}

function effectChips(eventDef) {
  const entries = Object.entries(eventDef.effect || {});
  if (!entries.length) return '';
  return entries.map(([k, v]) => {
    const sign = v > 0 ? '+' : '';
    const tone = v > 0 ? 'up' : 'down';
    return `<span class="ps-eff ps-eff--${tone}">${esc(actLabel(k, getLang()))} ${sign}${v}%</span>`;
  }).join('');
}

export function openScenario({ event, onApply }) {
  const cards = EVENTS.map((e) => `
    <label class="ps-evcard">
      <input type="radio" name="sc-event" value="${esc(e.id)}"${e.id === event ? ' checked' : ''}>
      <span class="ps-evcard__ico">${icon(e.icon)}</span>
      <span class="ps-evcard__body">
        <strong>${esc(getLang() === 'it' ? e.it : e.en)}</strong>
        <small>${esc(eventDescription(e.id))}</small>
        <span class="ps-evcard__fx">${effectChips(e)}</span>
      </span>
    </label>`).join('');
  openModal({
    title: t('scenarioTitle'),
    body: `<p class="ps-modal__lead">${esc(t('scenarioHint'))}</p><div class="ps-evgrid">${cards}</div>`,
    actions: [
      { label: t('cancel'), primary: false },
      {
        label: t('applyScenario'),
        primary: true,
        onClick: () => {
          const checked = document.querySelector('input[name="sc-event"]:checked');
          if (checked && typeof onApply === 'function') onApply(checked.value);
        }
      }
    ]
  });
}

/* ------------------------------------------------------------------ render */

export function renderEvent(eventId) {
  const sel = $('eventSelect');
  if (sel) sel.value = eventId;
  const ev = EVENTS_BY_ID[eventId] || EVENTS_BY_ID.none;
  const badge = $('eventLabel');
  if (badge) {
    badge.dataset.event = ev.id;
  }
  const use = $('eventBadgeIcon');
  if (use) use.setAttribute('href', `#i-${ev.icon}`);
  const text = $('eventBadgeText');
  if (text) text.textContent = eventLabel(ev.id);
}

export function rebuildOptions() {
  const stateSel = $('stateSelect');
  if (stateSel) {
    const current = stateSel.value;
    stateSel.innerHTML = `<option value="">${esc(t('national'))}</option>`
      + STATES.map((s) => `<option value="${esc(s[0])}">${esc(s[0])}</option>`).join('');
    stateSel.value = current;
  }
  const eventSel = $('eventSelect');
  if (eventSel) {
    const current = eventSel.value;
    eventSel.innerHTML = EVENTS.map((e) => `<option value="${esc(e.id)}">${esc(getLang() === 'it' ? e.it : e.en)}</option>`).join('');
    eventSel.value = current;
  }
}

export function renderFavorites(favorites = [], selectedName = null) {
  const box = $('favorites');
  if (!box) return;
  if (!favorites.length) {
    box.innerHTML = `<span class="ps-micro">${esc(t('noFavorites'))}</span>`;
    return;
  }
  box.innerHTML = favorites.map((name) => `
    <button type="button" class="ps-chip${name === selectedName ? ' is-on' : ''}" data-state="${esc(name)}" aria-pressed="${name === selectedName}">
      ${icon('star')}<span>${esc(name)}</span>
    </button>`).join('');
}

export function renderCohorts() {
  const box = $('cohorts');
  if (!box) return;
  const lang = getLang();
  const keyMap = { young: 'cohortYoungDesc', adult: 'cohortAdultDesc', senior: 'cohortSeniorDesc' };
  box.innerHTML = COHORTS.map((c) => {
    const share = Math.round(c.share * 100);
    const color = COHORT_COLORS[c.id] || '#22d3ee';
    return `<div class="ps-cohort" style="--coh:${color}">
      <div class="ps-cohort__head">
        <span class="ps-cohort__ico">${icon(c.icon)}</span>
        <div><strong>${esc(lang === 'it' ? c.it : c.en)}</strong><small>${esc(t(keyMap[c.id]))}</small></div>
        <b>${share}%</b>
      </div>
      <span class="ps-meter"><i style="width:${share}%;background:${color}"></i></span>
    </div>`;
  }).join('');
}

export function renderSnapshot(payload) {
  if (!payload || !payload.state) return;
  const { state, series = [], selectedName = null, eventId = 'none', running = true, speed = 4, favorites = [] } = payload;
  const lang = getLang();
  const locale = localeFor();
  const record = selectedName ? DB[selectedName] : null;
  const local = stateLocalDate(selectedName, state.time);

  const timeEl = $('clockTime');
  if (timeEl) {
    try { timeEl.textContent = local.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false }); }
    catch (err) { timeEl.textContent = `${String(state.time.getHours()).padStart(2, '0')}:00`; }
  }
  const dayEl = $('clockDay');
  if (dayEl) {
    try { dayEl.textContent = local.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' }); }
    catch (err) { dayEl.textContent = state.time.toDateString(); }
  }
  const zoneEl = $('clockZone');
  if (zoneEl) {
    zoneEl.textContent = timezoneLabel(selectedName);
    zoneEl.title = selectedName ? t('localTime') : t('clock');
  }

  const stateSel = $('stateSelect');
  if (stateSel) stateSel.value = selectedName || '';
  renderEvent(eventId);

  // Selected state panel
  const name = selectedName || t('national');
  const stName = $('stName'); if (stName) stName.textContent = name;
  const nick = record ? record.nick : t('allStates');
  const stNick = $('stNick'); if (stNick) stNick.textContent = nick;
  const pop = record ? record.pop : USA.pop;
  const stPop = $('stPop'); if (stPop) stPop.textContent = compactPop(pop);
  const stDensity = $('stDensity'); if (stDensity) stDensity.textContent = `${fmtInt(stateDensity(selectedName))}/mi²`;
  const gdp = record ? record.gdpB : USA.gdpB;
  const stGdp = $('stGdp'); if (stGdp) stGdp.textContent = `$${fmtInt(gdp)}B`;
  const nationalIncome = STATES.reduce((sum, s) => sum + s[8] * s[2], 0) / USA.pop;
  const income = record ? record.income : nationalIncome;
  const stIncome = $('stIncome'); if (stIncome) stIncome.textContent = `$${fmtInt(income)}`;

  // Pulse card
  const dom = state.dominant;
  const act = ACT_BY_ID[dom];
  const actColor = act ? act.color : '#22d3ee';
  const domText = act ? actLabel(act.id, lang) : dom;
  const domIcon = $('dominantIcon');
  if (domIcon) {
    domIcon.innerHTML = icon(act ? act.icon : 'act-home', 'ico ico--lg');
    domIcon.style.setProperty('--act', actColor);
  }
  const domName = $('dominantName'); if (domName) domName.textContent = domText;
  const domPct = $('dominantPct'); if (domPct) domPct.textContent = `${state.mix[dom]}%`;
  const pulsePop = $('pulsePop'); if (pulsePop) pulsePop.textContent = compactPop(state.population);
  const pulsePop2 = $('pulsePop2'); if (pulsePop2) pulsePop2.textContent = `${fmtInt(state.population)}`;
  const pulseState = $('pulseState'); if (pulseState) pulseState.textContent = name;
  const pulseEvent = $('pulseEvent'); if (pulseEvent) pulseEvent.textContent = eventLabel(eventId);
  const donutEl = $('activityDonut'); if (donutEl) donutEl.innerHTML = donut(state.mix);
  const barsEl = $('activityBars'); if (barsEl) barsEl.innerHTML = activityBars(state.mix, lang);

  // Metrics
  const metricsEl = $('metrics');
  if (metricsEl) {
    metricsEl.innerHTML = METRIC_KEYS.map((k) => {
      const value = state.metrics[k] ?? 0;
      return `<div class="ps-metric" data-k="${k}">
        <div class="ps-metric__top">
          <span class="ps-metric__name">${icon(METRIC_ICONS[k])}<span>${esc(t(k))}</span></span>
          <b>${value}</b>
        </div>
        <span class="ps-meter"><i style="width:${Math.max(0, Math.min(100, value))}%"></i></span>
      </div>`;
    }).join('');
  }
  const sparkEl = $('sparkline');
  if (sparkEl) sparkEl.innerHTML = sparkline(series, 'happiness');
  const sparkVal = $('sparkVal'); if (sparkVal) sparkVal.textContent = `${state.metrics.happiness ?? 0}/100`;

  const stripEl = $('dayStrip');
  if (stripEl) stripEl.innerHTML = dayStrip(series, lang);

  renderCohorts();
  renderFavorites(favorites, selectedName);

  // Favorite button
  const favBtn = $('favBtn');
  if (favBtn) {
    const isFav = Boolean(selectedName && favorites.includes(selectedName));
    favBtn.disabled = !selectedName;
    favBtn.setAttribute('aria-pressed', String(isFav));
    favBtn.setAttribute('aria-label', t(isFav ? 'favoriteRemove' : 'favoriteAdd'));
    favBtn.title = t(isFav ? 'favoriteRemove' : 'favoriteAdd');
    favBtn.classList.toggle('is-fav', isFav);
  }

  // Controls
  const playBtn = $('playBtn');
  const playLabel = $('playLabel');
  const playIcon = $('playIconUse');
  if (playLabel) {
    playLabel.textContent = t(running ? 'pause' : 'play');
    playLabel.dataset.i18n = running ? 'pause' : 'play';
  }
  if (playBtn) {
    playBtn.setAttribute('aria-label', t(running ? 'pause' : 'play'));
    playBtn.dataset.running = String(running);
  }
  if (playIcon) playIcon.setAttribute('href', running ? '#i-pause' : '#i-play');
  const speedLabel = $('speedLabel');
  if (speedLabel) speedLabel.textContent = `${speed}×`;
}

export function refreshStaticMeta() {
  rebuildOptions();
  applyStatic(document);
}

export function initUI(handlers) {
  H = handlers;
  rebuildOptions();
  renderCohorts();

  $('tutorialBtn')?.addEventListener('click', () => H.tutorial?.());
  $('playBtn')?.addEventListener('click', () => H.play?.());
  $('speedBtn')?.addEventListener('click', () => H.speed?.());
  $('stepHour')?.addEventListener('click', () => H.stepHour?.());
  $('stepDay')?.addEventListener('click', () => H.stepDay?.());
  $('compareBtn')?.addEventListener('click', () => H.compare?.());
  $('scenarioBtn')?.addEventListener('click', () => H.scenario?.());
  $('favBtn')?.addEventListener('click', () => H.favorite?.());
  $('resetView')?.addEventListener('click', () => H.resetView?.());
  $('zoomIn')?.addEventListener('click', () => H.zoomIn?.());
  $('zoomOut')?.addEventListener('click', () => H.zoomOut?.());
  $('stateSelect')?.addEventListener('change', (ev) => H.selectState?.(ev.target.value || null));
  $('eventSelect')?.addEventListener('change', (ev) => H.setEvent?.(ev.target.value));
  $('dayStrip')?.addEventListener('click', (ev) => {
    const cell = ev.target.closest?.('.day-cell');
    if (cell && cell.dataset.idx != null) H.jumpHours?.(Number(cell.dataset.idx));
  });
  $('favorites')?.addEventListener('click', (ev) => {
    const chip = ev.target.closest?.('[data-state]');
    if (chip) H.selectState?.(chip.dataset.state);
  });
  $('modalClose')?.addEventListener('click', () => closeModal());
  $('modal')?.addEventListener('click', (ev) => {
    if (ev.target === $('modal')) closeModal();
  });

  document.addEventListener('keydown', (ev) => {
    const modal = $('modal');
    if (modal && !modal.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeModal(); return; }
      if (ev.key === 'Tab') {
        const box = modal.querySelector('.ps-modal__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;
    const isButton = tag === 'BUTTON' || tag === 'A';
    if (ev.code === 'Space' && !isButton) {
      ev.preventDefault();
      H.play?.();
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = String(ev.key || '').toLowerCase();
    if (k === 'f') { ev.preventDefault(); H.stepHour?.(); }
    else if (k === 'd') { ev.preventDefault(); H.stepDay?.(); }
    else if (ev.key === 'Home') { ev.preventDefault(); H.resetView?.(); }
  });
}

export const ui = {
  initUI,
  renderSnapshot,
  renderEvent,
  renderFavorites,
  renderCohorts,
  rebuildOptions,
  refreshStaticMeta,
  openTutorial,
  openCompare,
  openScenario,
  openModal,
  closeModal,
  isModalOpen,
  toast,
  esc
};
