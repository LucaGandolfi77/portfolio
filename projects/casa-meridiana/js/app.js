/* Casa Meridiana — cabinet, complications and live 3D watch controller. */
import { WATCHES, WATCH_BY_ID, visibleWatches } from './watches-data.js';
import { createWatchViewer } from './viewer3d.js';
import { createAudio } from './audio.js';
import { loadProfile, saveProfile } from './state.js';
import { initLang, getLang, setLang, t, applyStatic, onLanguageChange, weekdayName, monthName } from './i18n.js';
import { ChordDetector, chordById } from './chords.js';

const TimeCore = window.TimeCore;
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TAU = Math.PI * 2;

let profile = loadProfile();
let current = null;
let viewer = null;
let audio = null;
let loadToken = 0;
let lumeOn = false;
let viewMode = 'front';
let exploded = false;
let showcase = false;
let hacking = false;
let solarShaded = false;
let balanceTaps = [];
let slideResult = null;
let lastReadoutAt = 0;
let lastSecond = -1;
let lastReadoutHtml = '';
let lastPersist = 0;

const chrono = { running: false, acc: 0, startPerf: 0, flyStart: 0 };
let suppressChronoUntil = 0;
const digitalChrono = { running: false, acc: 0, startPerf: 0 };
const digital = { mode: profile.digitalMode, alarm: profile.digitalAlarm, backlightUntil: 0, timerMs: profile.timerMinutes * 60000, timerRunning: false, timerLast: 0, chord: null, chordStart: 0, lastAlarmKey: '' };
const detector = new ChordDetector();
let suppressDigitalUntil = 0;
const pressedKeys = new Set();

function persist() {
  profile = saveProfile(profile);
}

function effectiveNow() {
  if (profile.timeMode === 'fixed' && Number.isFinite(profile.fixedTime)) return new Date(profile.fixedTime);
  return new Date();
}

function toast(message) {
  if (!message) return;
  if (window.ProjectShell && typeof window.ProjectShell.toast === 'function') {
    window.ProjectShell.toast(message);
    return;
  }
  const el = $('#cmToast');
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('is-visible'), 2300);
}

function showLoading(on) { $('#stageLoading').hidden = !on; }
function showError(on) { $('#stageError').hidden = !on; }

function cityById(id) {
  return TimeCore.CITIES.find((c) => c.id === id) || TimeCore.CITIES[0];
}

/* ------------------------------------------------------------------ cabinet */

function renderCabinet() {
  const list = visibleWatches(profile.unlockedSecret);
  const shown = profile.favoriteOnly ? list.filter((w) => profile.favorites.includes(w.id)) : list;
  const html = shown.map((w) => {
    const active = profile.selected === w.id;
    const fav = profile.favorites.includes(w.id);
    return `<div class="cm-watch-wrap" role="listitem">
      <button type="button" class="cm-watch ${active ? 'is-active' : ''}" data-watch="${w.id}" aria-pressed="${active}">
        <span class="cm-watch__thumb"><img src="${w.card}" alt="" width="256" height="256"></span>
        <span class="cm-watch__num">N° ${w.number} · ${esc(t('tag.' + w.tags[0]))}</span>
        <span class="cm-watch__name">${esc(w.name)}</span>
        <span class="cm-watch__tag">${esc(t('tag.' + w.tags[1]))} · ${esc(t('tag.' + w.tags[2]))}</span>
      </button>
      <button type="button" class="cm-fav" data-fav="${w.id}" aria-pressed="${fav}" aria-label="${fav ? '★' : '☆'} ${esc(w.name)}">${fav ? '★' : '☆'}</button>
    </div>`;
  }).join('');
  const locked = !profile.unlockedSecret ? `<div class="cm-watch-wrap" role="listitem">
      <button type="button" class="cm-watch is-locked" data-locked="1" aria-label="${esc(t('cabinet.locked'))}">
        <span class="cm-watch__thumb"><span class="cm-watch__lockedmark" aria-hidden="true">?</span></span>
        <span class="cm-watch__num">N° 00</span>
        <span class="cm-watch__name">${esc(t('cabinet.locked'))}</span>
        <span class="cm-watch__tag">${esc(t('cabinet.lockedHint'))}</span>
      </button>
    </div>` : '';
  $('#watchList').innerHTML = html + locked || `<p class="cm-hint">${esc(t('cabinet.lockedHint'))}</p>`;
  $('#cabinetCount').textContent = t('cabinet.count', { n: list.length + (profile.unlockedSecret ? 0 : 1) });
}

/* -------------------------------------------------------------------- panel */

function renderPanel() {
  const w = current;
  if (!w) return;
  $('#panelNumber').textContent = t('panel.number', { n: w.number });
  $('#watchNumberBadge').textContent = t('panel.number', { n: w.number });
  $('#watchTypeBadge').textContent = t('tag.' + w.tags[0]);
  $('#panelSecret').hidden = !w.hidden;
  $('#watchName').textContent = w.name;
  $('#watchTags').innerHTML = w.tags.map((key) => `<span class="cm-tag">${esc(t('tag.' + key))}</span>`).join('');
  $('#watchDesc').textContent = t('watch.' + w.id + '.desc');
  document.title = 'Casa Meridiana — ' + w.name;
  renderControls();
}

function renderControls() {
  const w = current;
  if (!w) return;
  const root = $('#watchControls');
  let html = '';
  if (w.type === 'dive') {
    html = `<div class="cm-control-group">
      <span class="cm-readout__label">${esc(t('ctrl.bezel'))}</span>
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="bezel-minus">${esc(t('ctrl.bezelMinus'))}</button>
        <button type="button" class="cm-btn" data-action="bezel-plus">${esc(t('ctrl.bezelPlus'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.bezelHint'))}</p>
    </div>`;
  } else if (w.type === 'chrono') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn cm-btn--primary cm-pusher" data-action="chrono-toggle" data-pusher="A">${esc(t('ctrl.start'))}</button>
        <button type="button" class="cm-btn cm-pusher" data-action="chrono-reset" data-pusher="B">${esc(t('ctrl.reset'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.tachHint'))} ${esc(t('ctrl.flybackHint'))}</p>
    </div>`;
  } else if (w.type === 'gmt') {
    const city = cityById(profile.gmtCity);
    html = `<div class="cm-control-group">
      <label class="cm-field"><span>${esc(t('ctrl.city'))}</span>
        <select id="citySelect" class="cm-select">${TimeCore.CITIES.map((c) => `<option value="${c.id}" ${c.id === city.id ? 'selected' : ''}>${esc(c.name)} · ${esc(TimeCore.formatOffset(c.offset))}</option>`).join('')}</select>
      </label>
      <p class="cm-hint">${esc(t('ctrl.gmtHint'))}</p>
    </div>`;
  } else if (w.type === 'moon') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="shift-day" data-days="-1">${esc(t('ctrl.prevDay'))}</button>
        <button type="button" class="cm-btn" data-action="shift-day" data-days="1">${esc(t('ctrl.nextDay'))}</button>
      </div>
      <p class="cm-hint">${esc(t('time.note'))}</p>
    </div>`;
  } else if (w.type === 'perpetual') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="perp" data-unit="day" data-dir="-1">− ${esc(t('ctrl.perpetualDate'))}</button>
        <button type="button" class="cm-btn" data-action="perp" data-unit="day" data-dir="1">+ ${esc(t('ctrl.perpetualDate'))}</button>
      </div>
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="perp" data-unit="month" data-dir="-1">${esc(t('ctrl.prevMonth'))}</button>
        <button type="button" class="cm-btn" data-action="perp" data-unit="month" data-dir="1">${esc(t('ctrl.nextMonth'))}</button>
      </div>
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="perp" data-unit="year" data-dir="-1">${esc(t('ctrl.prevYear'))}</button>
        <button type="button" class="cm-btn" data-action="perp" data-unit="year" data-dir="1">${esc(t('ctrl.nextYear'))}</button>
      </div>
      <p class="cm-hint">${esc(t('time.note'))}</p>
    </div>`;
  } else if (w.type === 'skeleton') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn cm-btn--primary" data-action="wind">${esc(t('ctrl.wind'))}</button>
        <button type="button" class="cm-btn" data-action="showcase" aria-pressed="${showcase}">${esc(t('ctrl.showcase'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.balanceHint'))}</p>
    </div>`;
  } else if (w.type === 'pilot') {
    html = `<div class="cm-control-group">
      <div class="cm-fieldrow">
        <label class="cm-field"><span>${esc(t('ctrl.valueA'))}</span><input id="slideA" class="cm-input" type="number" step="any" value="120" inputmode="decimal"></label>
        <label class="cm-field"><span>${esc(t('ctrl.valueB'))}</span><input id="slideB" class="cm-input" type="number" step="any" value="4" inputmode="decimal"></label>
      </div>
      <div class="cm-btnrow">
        <select id="slideOp" class="cm-select" style="max-width:150px"><option value="multiply">${esc(t('ctrl.multiply'))}</option><option value="divide">${esc(t('ctrl.divide'))}</option></select>
        <button type="button" class="cm-btn cm-btn--primary" data-action="slide">${esc(t('ctrl.compute'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.slideHint'))}</p>
    </div>`;
  } else if (w.type === 'digital') {
    html = `<div class="cm-control-group">
      <div class="cm-keypad" role="group" aria-label="Pulsanti Quarzo 84">
        <button type="button" class="cm-key" data-button="BtnMode">MODE<small>M</small></button>
        <button type="button" class="cm-key" data-button="BtnLight">LIGHT<small>L</small></button>
        <button type="button" class="cm-key" data-button="BtnStart">START<small>S</small></button>
        <button type="button" class="cm-key" data-button="BtnReset">RESET<small>R</small></button>
      </div>
      <div id="chordNote" class="cm-chord-note" hidden></div>
      <p class="cm-hint">${esc(t('ctrl.digitalHint'))}</p>
    </div>`;
  } else if (w.type === 'field') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn" data-action="hack">${esc(t('ctrl.hacking'))}</button>
        <button type="button" class="cm-btn" data-action="shift-day" data-days="1">${esc(t('ctrl.nextDay'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.compassHint'))}</p>
    </div>`;
  } else if (w.type === 'solar') {
    html = `<div class="cm-control-group">
      <div class="cm-btnrow">
        <button type="button" class="cm-btn cm-btn--primary" data-action="solar-expose">${esc(t('ctrl.solarExpose'))}</button>
        <button type="button" class="cm-btn" data-action="solar-shade" aria-pressed="${solarShaded}">${esc(t('ctrl.solarDark'))}</button>
      </div>
      <p class="cm-hint">${esc(t('ctrl.solarHint'))}</p>
    </div>`;
  } else if (w.type === 'astral') {
    html = `<div class="cm-control-group"><p class="cm-hint">${esc(t('ctrl.astralHint'))}</p></div>`;
  }
  root.innerHTML = html;
  bindControls();
  updateControlStates();
}

function updateControlStates() {
  const root = $('#watchControls');
  if (!root) return;
  const prefix = (extra) => ($(extra, root) ? $(extra, root) : null);
  const chronoBtn = $('[data-action="chrono-toggle"]', root);
  if (chronoBtn) chronoBtn.textContent = chrono.running ? t('ctrl.stop') : t('ctrl.start');
  const hackBtn = $('[data-action="hack"]', root);
  if (hackBtn) {
    hackBtn.textContent = t('ctrl.hacking') + ' · ' + (hacking ? t('ctrl.crownPulled') : t('ctrl.crownIn'));
    hackBtn.setAttribute('aria-pressed', String(hacking));
    hackBtn.classList.toggle('cm-btn--primary', hacking);
  }
  const shBtn = $('[data-action="solar-shade"]', root);
  if (shBtn) {
    shBtn.setAttribute('aria-pressed', String(solarShaded));
    shBtn.classList.toggle('cm-btn--primary', solarShaded);
    shBtn.textContent = t('ctrl.solarDark');
  }
  const showBtn = $('[data-action="showcase"]', root);
  if (showBtn) {
    showBtn.setAttribute('aria-pressed', String(showcase));
    showBtn.classList.toggle('cm-btn--primary', showcase);
  }
  const note = $('#chordNote', root);
  if (note) {
    const active = digital.chord && performance.now() - digital.chordStart < 3200;
    note.hidden = !active;
    if (active) {
      const chord = chordById(digital.chord);
      note.textContent = t('chord.found', { name: chord ? t(chord.titleKey) : digital.chord });
    }
  }
}

function bindControls() {
  const root = $('#watchControls');
  if (!root) return;
  const city = $('#citySelect', root);
  if (city) city.addEventListener('change', () => {
    profile.gmtCity = city.value;
    persist();
    audio.click();
    updateReadout(true);
  });
  const keys = $$('.cm-key', root);
  keys.forEach((btn) => {
    const id = btn.dataset.button;
    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      pressDigital(id, btn);
    });
    const up = () => releaseDigital(id, btn);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (performance.now() < suppressDigitalUntil || digital.chord) return;
      handleDigitalButton(id);
    });
  });
  // Pusher two-hand hold for the flyback show.
  const pushers = $$('[data-pusher]', root);
  if (pushers.length === 2) {
    const held = new Set();
    let timer = 0;
    pushers.forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        held.add(btn.dataset.pusher);
        btn.classList.add('is-pressed');
        if (held.size === 2) {
          clearTimeout(timer);
          timer = setTimeout(() => {
            if (held.size === 2) {
              held.clear();
              pushers.forEach((b) => b.classList.remove('is-pressed'));
              flybackShow();
            }
          }, 420);
        }
      });
      const release = () => {
        held.delete(btn.dataset.pusher);
        btn.classList.remove('is-pressed');
        if (held.size < 2) clearTimeout(timer);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });
  }
}

/* ------------------------------------------------------------------- readout */

function readoutItems() {
  const w = current;
  if (!w) return [];
  const now = effectiveNow();
  const p = TimeCore.localParts(now);
  const items = [];
  const push = (label, value, opts = {}) => items.push({ label, value: String(value), ...opts });
  if (w.type === 'dive') {
    const elapsed = ((p.minutes - profile.bezel) % 60 + 60) % 60;
    push(t('ctrl.bezel'), `${profile.bezel} min`);
    push(t('ctrl.diveElapsed', { n: elapsed }), `${elapsed} min`, { big: true });
    push(t('time.fixed'), p.hours + ':' + TimeCore.pad(p.minutes), { full: true });
  } else if (w.type === 'chrono') {
    const ms = currentChronoMs(performance.now());
    const flying = chrono.flyStart && performance.now() - chrono.flyStart < 1800;
    push(t('ctrl.elapsed'), flying ? 'FLYBACK' : TimeCore.formatChrono(ms), { big: true });
    if (!flying && ms > 100) push(t('ctrl.tach'), t('ctrl.tachValue', { v: TimeCore.tachymeterSpeed(ms / 1000).toFixed(0) }));
    else push(t('ctrl.tach'), '—');
    push(t('ctrl.chrono'), chrono.running ? t('ctrl.start') + ' ▶' : t('ctrl.stop'), { full: true });
  } else if (w.type === 'gmt') {
    const city = cityById(profile.gmtCity);
    const cityT = TimeCore.timeInZone(now, city.offset);
    push(t('ctrl.city'), `${city.name} · ${TimeCore.formatOffset(city.offset)}`);
    push(t('ctrl.home'), TimeCore.formatHM(cityT.hours, cityT.minutes), { big: true });
    push(t('ctrl.local'), TimeCore.formatHM(p.hours, p.minutes), { big: true });
  } else if (w.type === 'moon') {
    const phase = TimeCore.moonPhase(now);
    const nextFull = TimeCore.nextMoonPhase(now, 0.5);
    const nextNew = TimeCore.nextMoonPhase(now, 0);
    push(t('ctrl.phase'), t('moon.' + phase.key), { big: true, full: true });
    push(t('ctrl.illum'), Math.round(phase.illumination * 100) + '%');
    push(t('ctrl.nextFull'), TimeCore.formatDate(nextFull));
    push(t('ctrl.nextNew'), TimeCore.formatDate(nextNew));
    push(t('ctrl.blueMoon'), TimeCore.isBlueMoon(p.year, p.month - 1) ? t('ctrl.blueMoonYes') : t('ctrl.blueMoonNo'), { full: true });
  } else if (w.type === 'perpetual') {
    const full = `${weekdayName(p.weekday)} ${p.day} ${monthName(p.month - 1)} ${p.year}`;
    push(t('ctrl.perpetualDate'), full, { big: true, full: true });
    push(t('ctrl.weekday'), weekdayName(p.weekday));
    push(t('ctrl.leap'), TimeCore.isLeapYear(p.year) ? t('ctrl.yes') : t('ctrl.no'));
    if (p.year === 2100) push('2100', t('ctrl.gregorian2100'), { full: true });
  } else if (w.type === 'skeleton') {
    push(t('ctrl.power'), Math.round(profile.reserve) + '%', { big: true });
    push(t('ctrl.showcase'), showcase ? t('ctrl.showcaseOn') : t('ctrl.normal'), { full: true });
    items.push({ bar: profile.reserve, full: true });
  } else if (w.type === 'pilot') {
    const utc = TimeCore.timeInZone(now, 0);
    push(t('ctrl.utc'), TimeCore.formatHM(utc.hours, utc.minutes), { big: true });
    push(t('ctrl.result'), slideResult === null ? '—' : String(+slideResult.toFixed(4)), { big: true });
  } else if (w.type === 'digital') {
    const modeKey = { time: 'ctrl.modeTime', date: 'ctrl.modeDate', alarm: 'ctrl.modeAlarm', chrono: 'ctrl.modeChrono', timer: 'ctrl.modeTimer' };
    push(t('ctrl.mode'), t(modeKey[digital.mode] || 'ctrl.modeTime'), { full: true });
    push(t('ctrl.alarm'), digital.alarm ? t('ctrl.alarmOn') : t('ctrl.alarmOff'));
    if (digital.mode === 'chrono') push(t('ctrl.elapsed'), TimeCore.formatChrono(digitalChronoMs(performance.now())));
    else if (digital.mode === 'timer') push(t('ctrl.timer'), TimeCore.formatChrono(digital.timerMs));
    else push(t('ctrl.mode'), digital.mode === 'time' ? TimeCore.formatHM(p.hours, p.minutes) : TimeCore.formatDate(now));
    if (digital.chord) {
      const chord = chordById(digital.chord);
      push('Easter egg', chord ? t(chord.titleKey) : digital.chord, { full: true });
    }
  } else if (w.type === 'field') {
    const sun = TimeCore.sunBearing(now);
    push(t('ctrl.sunBearing'), Math.round(sun.bearing) + '°', { big: true });
    push('Sud (bisettrice)', Math.round(sun.southBisectorDeg) + '°', { big: true });
    push(t('ctrl.hacking'), hacking ? t('ctrl.crownPulled') : t('ctrl.crownIn'), { full: true });
  } else if (w.type === 'solar') {
    push(t('ctrl.solarCharge'), Math.round(profile.solar) + '%', { big: true });
    push(t('ctrl.solarLight'), solarShaded ? t('ctrl.solarShadeStatus') : t('ctrl.solarSun'));
    items.push({ bar: profile.solar, full: true });
    if (profile.solar <= 0.01) push('Status', t('ctrl.solarSleep'), { full: true });
  } else if (w.type === 'astral') {
    const sid = TimeCore.siderealHours(now);
    push(t('ctrl.sidereal'), TimeCore.formatSidereal(sid), { big: true });
    push(t('ctrl.starRotation'), Math.round((sid / 24) * 360) + '°');
    push(t('ctrl.phase'), t('moon.' + TimeCore.moonPhase(now).key), { full: true });
  }
  return items;
}

function updateReadout(force) {
  if (!current) return;
  if (!force && performance.now() - lastReadoutAt < 120) return;
  lastReadoutAt = performance.now();
  const items = readoutItems();
  const html = items.map((it) => {
    if (it.bar !== undefined) {
      return `<div class="cm-readout__full"><div class="cm-readout__bar"><span style="width:${Math.max(0, Math.min(100, it.bar))}%"></span></div></div>`;
    }
    return `<div class="${it.full ? 'cm-readout__full' : ''}"><span class="cm-readout__label">${esc(it.label)}</span><span class="cm-readout__value ${it.big ? 'cm-readout__value--big' : ''}">${esc(it.value)}</span></div>`;
  }).join('');
  if (html !== lastReadoutHtml) {
    $('#watchReadout').innerHTML = html;
    lastReadoutHtml = html;
  }
  updateControlStates();
}

/* ------------------------------------------------------------------ actions */

function currentChronoMs(perf) {
  if (chrono.flyStart && perf - chrono.flyStart < 1800) {
    return ((perf - chrono.flyStart) / 1800) * 600000;
  }
  return chrono.acc + (chrono.running ? Math.max(0, perf - chrono.startPerf) : 0);
}

function toggleChrono() {
  if (current.type !== 'chrono') return;
  const perf = performance.now();
  if (chrono.running) {
    chrono.acc += perf - chrono.startPerf;
    chrono.running = false;
  } else {
    chrono.startPerf = perf;
    chrono.running = true;
  }
  audio.click();
  updateReadout(true);
}

function resetChrono() {
  if (current.type !== 'chrono') return;
  if (chrono.running) return;
  chrono.acc = 0;
  chrono.flyStart = 0;
  audio.click();
  updateReadout(true);
}

function flybackShow() {
  if (!current || current.type !== 'chrono') return;
  const perf = performance.now();
  if (chrono.flyStart && perf - chrono.flyStart < 1800) return;
  chrono.running = false;
  chrono.acc = 0;
  chrono.flyStart = perf;
  suppressChronoUntil = perf + 800;
  audio.whoosh();
  toast(t('toast.flyback'));
  updateReadout(true);
}

function flybackActive(perf) {
  return !!(chrono.flyStart && perf - chrono.flyStart < 1800);
}

function toggleLume(force) {
  if (!current) return;
  if (!current.lume) { toast(t('stage.lume') + ': —'); return; }
  lumeOn = typeof force === 'boolean' ? force : !lumeOn;
  profile.lume = lumeOn;
  persist();
  viewer.setLume(lumeOn);
  updateStageButtons();
  audio.click();
  toast(t(lumeOn ? 'toast.lumeOn' : 'toast.lumeOff'));
}

function updateStageButtons() {
  $('#viewFront').classList.toggle('is-on', viewMode === 'front');
  $('#viewBack').classList.toggle('is-on', viewMode === 'back');
  $('#viewFront').setAttribute('aria-pressed', String(viewMode === 'front'));
  $('#viewBack').setAttribute('aria-pressed', String(viewMode === 'back'));
  $('#explodeBtn').setAttribute('aria-pressed', String(exploded));
  $('#explodeBtn').classList.toggle('is-on', exploded);
  const lumeBtn = $('#lumeBtn');
  lumeBtn.setAttribute('aria-pressed', String(lumeOn));
  lumeBtn.classList.toggle('is-on', lumeOn);
  lumeBtn.disabled = !current || !current.lume;
  $('#watchStage').classList.toggle('is-lume', lumeOn);
  $('#lumeBadge').hidden = !lumeOn;
  $('#atelierClock').textContent = TimeCore.formatHM(effectiveNow().getHours(), effectiveNow().getMinutes()) + ':' + TimeCore.pad(effectiveNow().getSeconds());
  const badge = $('#timeModeBadge');
  badge.hidden = profile.timeMode !== 'fixed';
  if (profile.timeMode === 'fixed') badge.textContent = 'SIM';
}

function shiftTime({ days = 0, months = 0, years = 0 }) {
  const base = effectiveNow();
  let next = base;
  if (days) next = TimeCore.addDays(next, days);
  if (months) next = TimeCore.addMonthsClamped(next, months);
  if (years) next = TimeCore.addYearsClamped(next, years);
  profile.timeMode = 'fixed';
  profile.fixedTime = next.getTime();
  persist();
  syncTimeInput();
  updateStageButtons();
  updateReadout(true);
  audio.tick();
}

function windReserve() {
  profile.reserve = Math.min(100, profile.reserve + 12);
  persist();
  audio.wind();
  updateReadout(true);
}

function toggleShowcase(force) {
  showcase = typeof force === 'boolean' ? force : !showcase;
  audio.click();
  toast(t(showcase ? 'toast.showcase' : 'toast.showcaseOff'));
  updateReadout(true);
  updateControlStates();
}

function exposeSolar() {
  profile.solar = TimeCore.solarCharge(profile.solar, 60, 1);
  persist();
  audio.chime();
  updateReadout(true);
}

function setTimeMachine() {
  const input = $('#timeInput');
  if (!input || !input.value) { toast(t('time.invalid')); return; }
  const d = new Date(input.value);
  if (Number.isNaN(d.getTime())) { toast(t('time.invalid')); return; }
  profile.timeMode = 'fixed';
  profile.fixedTime = d.getTime();
  persist();
  updateStageButtons();
  updateReadout(true);
  audio.click();
}

function syncTimeInput() {
  const d = effectiveNow();
  const pad = (n) => String(n).padStart(2, '0');
  $('#timeInput').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function computeSlide() {
  const a = Number($('#slideA') && $('#slideA').value);
  const b = Number($('#slideB') && $('#slideB').value);
  const op = $('#slideOp') ? $('#slideOp').value : 'multiply';
  const res = TimeCore.slideRule(a, b, op);
  if (!Number.isFinite(res)) { toast(t('time.invalid')); return; }
  slideResult = res;
  // Rotate the slide-rule bezel proportionally to the result.
  profile.pilotBezel = (res % 360 + 360) % 360;
  audio.click();
  updateReadout(true);
}

function handleAction(action, el) {
  if (!current) return;
  const perf = performance.now();
  if (action === 'bezel-minus' || action === 'bezel-plus') {
    profile.bezel = (profile.bezel + (action === 'bezel-plus' ? 1 : -1) + 60) % 60;
    persist();
    audio.click();
    updateReadout(true);
  } else if (action === 'chrono-toggle') {
    if (perf < suppressChronoUntil || flybackActive(perf)) return;
    toggleChrono();
  } else if (action === 'chrono-reset') {
    if (perf < suppressChronoUntil || flybackActive(perf)) return;
    resetChrono();
  } else if (action === 'shift-day') {
    shiftTime({ days: Number(el.dataset.days) || 1 });
  } else if (action === 'perp') {
    const unit = el.dataset.unit, dir = Number(el.dataset.dir) || 1;
    shiftTime({ days: unit === 'day' ? dir : 0, months: unit === 'month' ? dir : 0, years: unit === 'year' ? dir : 0 });
  } else if (action === 'wind') {
    windReserve();
  } else if (action === 'showcase') {
    toggleShowcase();
  } else if (action === 'slide') {
    computeSlide();
  } else if (action === 'hack') {
    hacking = !hacking;
    audio.click();
    updateReadout(true);
  } else if (action === 'solar-expose') {
    exposeSolar();
  } else if (action === 'solar-shade') {
    solarShaded = !solarShaded;
    audio.click();
    updateReadout(true);
  }
}

/* ------------------------------------------------------------------- digital */

function hiccupCap() {
  return 0;
}

function pressDigital(id, btn) {
  if (btn) btn.classList.add('is-pressed');
  const now = performance.now();
  const chord = detector.press(id, now);
  if (chord) triggerChord(chord);
}

function releaseDigital(id, btn) {
  detector.release(id);
  if (btn) btn.classList.remove('is-pressed');
}

function triggerChord(chord) {
  const now = performance.now();
  digital.chord = chord.id;
  digital.chordStart = now;
  suppressDigitalUntil = now + 3400;
  audio.whoosh();
  viewer.invalidateLcd();
  const name = t(chord.titleKey);
  toast(t('chord.found', { name }));
  if (chord.secret && !profile.unlockedSecret) {
    profile.unlockedSecret = true;
    persist();
    renderCabinet();
    setTimeout(() => toast(t('chord.unlocked')), 1300);
  }
  updateReadout(true);
}

function toggleDigitalChrono() {
  const perf = performance.now();
  if (digitalChrono.running) {
    digitalChrono.acc += perf - digitalChrono.startPerf;
    digitalChrono.running = false;
  } else {
    digitalChrono.startPerf = perf;
    digitalChrono.running = true;
  }
}

function digitalChronoMs(perf) {
  return digitalChrono.acc + (digitalChrono.running ? Math.max(0, perf - digitalChrono.startPerf) : 0);
}

function toggleDigitalTimer() {
  const perf = performance.now();
  if (digital.timerRunning) {
    digital.timerMs = Math.max(0, digital.timerMs - (perf - digital.timerLast));
    digital.timerRunning = false;
  } else {
    if (digital.timerMs <= 0) digital.timerMs = profile.timerMinutes * 60000;
    digital.timerLast = perf;
    digital.timerRunning = true;
  }
}

function handleDigitalButton(id) {
  if (!current || current.type !== 'digital') return;
  const perf = performance.now();
  if (id === 'BtnLight') {
    if (perf < digital.backlightUntil) digital.backlightUntil = 0;
    else { digital.backlightUntil = perf + 4000; audio.beep(); }
    viewer.invalidateLcd();
  } else if (id === 'BtnMode') {
    const modes = ['time', 'date', 'alarm', 'chrono', 'timer'];
    digital.mode = modes[(modes.indexOf(digital.mode) + 1) % modes.length];
    profile.digitalMode = digital.mode;
    persist();
    audio.beep();
    viewer.invalidateLcd();
  } else if (id === 'BtnStart') {
    if (digital.mode === 'alarm') {
      digital.alarm = !digital.alarm;
      profile.digitalAlarm = digital.alarm;
      persist();
      audio.beep();
    } else if (digital.mode === 'chrono') {
      toggleDigitalChrono();
      audio.click();
    } else if (digital.mode === 'timer') {
      toggleDigitalTimer();
      audio.click();
    } else {
      audio.beep();
    }
  } else if (id === 'BtnReset') {
    if (digital.mode === 'chrono') {
      if (!digitalChrono.running) digitalChrono.acc = 0;
    } else if (digital.mode === 'timer') {
      digital.timerRunning = false;
      digital.timerMs = profile.timerMinutes * 60000;
    } else if (digital.mode === 'alarm') {
      digital.alarm = !digital.alarm;
      profile.digitalAlarm = digital.alarm;
      persist();
    }
    audio.beep();
    viewer.invalidateLcd();
  }
  updateReadout(true);
}

function activateDigitalFrom3D(id) {
  if (!current || current.type !== 'digital') return;
  if (digital.chord || performance.now() < suppressDigitalUntil) return;
  const btn = $(`.cm-key[data-button="${id}"]`);
  if (btn) { btn.classList.add('is-pressed'); setTimeout(() => btn.classList.remove('is-pressed'), 150); }
  handleDigitalButton(id);
}

/* ------------------------------------------------------------------- viewer */

function updateViewerRuntime(now, perf) {
  if (!viewer) return;
  const sid = TimeCore.siderealHours(now);
  viewer.setRuntime({
    now,
    lang: getLang(),
    lume: lumeOn,
    bezelMinutes: profile.bezel,
    bezelDeg: profile.pilotBezel || 0,
    gmtOffset: cityById(profile.gmtCity).offset,
    hacking,
    chronoMs: currentChronoMs(perf),
    reserve: profile.reserve,
    showcase,
    solarCharge: profile.solar,
    solarSleep: profile.solar <= 0.01,
    skyAngle: (sid / 24) * TAU,
    digital: {
      mode: digital.mode,
      alarm: digital.alarm,
      backlight: perf < digital.backlightUntil,
      chord: digital.chord,
      chordStart: digital.chordStart,
      chronoMs: digitalChronoMs(perf),
      chronoRunning: digitalChrono.running,
      timerMs: digital.timerMs,
      timerRunning: digital.timerRunning
    }
  });
}

function handleModelTap(name) {
  if (!current) return;
  audio.click();
  if (name === 'Bezel') {
    if (current.type === 'dive') {
      profile.bezel = (profile.bezel + 1) % 60;
      persist();
      updateReadout(true);
    }
  } else if (name === 'Crown') {
    if (current.type === 'field') { hacking = !hacking; updateReadout(true); }
    else if (current.type === 'solar') { exposeSolar(); }
    else if (current.type === 'skeleton') { windReserve(); }
  } else if (name === 'PusherA') {
    if (current.type === 'chrono' && performance.now() >= suppressChronoUntil && !flybackActive(performance.now())) toggleChrono();
  } else if (name === 'PusherB') {
    if (current.type === 'chrono' && performance.now() >= suppressChronoUntil && !flybackActive(performance.now())) resetChrono();
  } else if (name === 'Balance' || name === 'Tourbillon') {
    const perf = performance.now();
    balanceTaps = balanceTaps.filter((x) => perf - x < 2200);
    balanceTaps.push(perf);
    audio.tick();
    if (balanceTaps.length >= 3) {
      balanceTaps = [];
      toggleShowcase();
    }
  } else if (name.indexOf('Btn') === 0) {
    activateDigitalFrom3D(name);
  }
}

async function selectWatch(id, opts = {}) {
  const cfg = WATCH_BY_ID[id];
  if (!cfg) return;
  if (cfg.hidden && !profile.unlockedSecret) {
    toast(t('toast.secretLocked'));
    return;
  }
  current = cfg;
  if (!opts.skipSave) {
    profile.selected = id;
    persist();
  }
  // Reset per-watch interaction state.
  lumeOn = !!profile.lume && !!cfg.lume;
  viewMode = 'front';
  exploded = false;
  showcase = false;
  hacking = false;
  solarShaded = false;
  balanceTaps = [];
  slideResult = null;
  chrono.running = false; chrono.acc = 0; chrono.startPerf = 0; chrono.flyStart = 0;
  digital.chord = null;
  viewMode = 'front';
  // Sync UI before loading.
  renderCabinet();
  renderPanel();
  updateStageButtons();
  updateDigitalNoteHidden();
  showError(false);
  showLoading(true);
  const token = ++loadToken;
  try {
    await viewer.load(cfg);
    if (token !== loadToken) return;
    viewer.setView('front');
    viewer.setExploded(false);
    viewer.setLume(lumeOn);
    showLoading(false);
    updateViewerRuntime(effectiveNow(), performance.now());
    updateStageButtons();
    updateReadout(true);
    viewer.invalidateLcd();
    if (!opts.skipSave) audio.select();
  } catch (err) {
    if (token !== loadToken) return;
    showLoading(false);
    showError(true);
    console.warn('Casa Meridiana model error', err);
    toast(t('toast.modelError'));
  }
}

function updateDigitalNoteHidden() {
  const note = $('#chordNote');
  if (note) note.hidden = true;
}

/* --------------------------------------------------------------------- time */

let lastDrainSecond = 0;
function tickSecond(now) {
  // Real-time drain / charging simulation, once per second.
  const nowMs = performance.now();
  if (nowMs - lastDrainSecond < 1000) return;
  lastDrainSecond = nowMs;
  if (current && current.type === 'solar') {
    if (solarShaded) profile.solar = Math.max(0, profile.solar - 0.6);
    else profile.solar = Math.max(0, profile.solar - 0.002);
  }
  if (current && current.type === 'skeleton') {
    profile.reserve = Math.max(0, profile.reserve - (showcase ? 0.05 : 0.008));
  }
  // Alarm at 07:30 when the digital alarm is enabled.
  if (current && current.type === 'digital' && digital.alarm) {
    const p = TimeCore.localParts(now);
    if (p.hours === 7 && p.minutes === 30 && p.seconds < 2) {
      const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-0730`;
      if (digital.lastAlarmKey !== key) {
        digital.lastAlarmKey = key;
        audio.alarm();
        digital.backlightUntil = nowMs + 3000;
      }
    }
  }
  if (nowMs - lastPersist > 5000) {
    lastPersist = nowMs;
    persist();
  }
}

function handleTimeExpiry(nowPerf) {
  if (chrono.flyStart && nowPerf - chrono.flyStart > 1800) {
    chrono.flyStart = 0;
    chrono.acc = 0;
    updateReadout(true);
  }
  if (digital.chord && nowPerf - digital.chordStart > 3200) {
    digital.chord = null;
    if (viewer) viewer.invalidateLcd();
    updateReadout(true);
  }
  if (digital.timerRunning) {
    const dt = nowPerf - digital.timerLast;
    digital.timerLast = nowPerf;
    digital.timerMs = Math.max(0, digital.timerMs - dt);
    if (digital.timerMs <= 0) {
      digital.timerRunning = false;
      digital.backlightUntil = nowPerf + 3000;
      audio.alarm();
      viewer.invalidateLcd();
    }
  }
}

function appFrame(ts) {
  const now = effectiveNow();
  handleTimeExpiry(ts);
  updateViewerRuntime(now, ts);
  updateReadout(false);
  const sec = now.getSeconds() + now.getMinutes() * 60;
  if (sec !== lastSecond) {
    lastSecond = sec;
    tickSecond(now);
    updateStageButtons();
  }
  requestAnimationFrame(appFrame);
}

/* ------------------------------------------------------------------- events */

function bindEvents() {
  $('#watchList').addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.stopPropagation();
      const id = fav.dataset.fav;
      const idx = profile.favorites.indexOf(id);
      if (idx >= 0) { profile.favorites.splice(idx, 1); toast(t('toast.unfavorite')); }
      else { profile.favorites.push(id); toast(t('toast.favorite')); }
      persist();
      renderCabinet();
      audio.tick();
      return;
    }
    const locked = e.target.closest('[data-locked]');
    if (locked) { toast(t('toast.secretLocked')); return; }
    const btn = e.target.closest('[data-watch]');
    if (btn) selectWatch(btn.dataset.watch);
  });

  $('#favoritesFilter').addEventListener('click', () => {
    profile.favoriteOnly = !profile.favoriteOnly;
    $('#favoritesFilter').setAttribute('aria-pressed', String(profile.favoriteOnly));
    persist();
    renderCabinet();
  });

  $('#soundToggle').addEventListener('click', () => {
    profile.sound = !profile.sound;
    persist();
    audio.setEnabled(profile.sound);
    updateSoundUI();
    if (profile.sound) audio.beep();
  });

  $('#timeMachineJump').addEventListener('click', () => {
    const details = $('#timeMachine');
    details.open = true;
    try { details.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }
    setTimeout(() => { const input = $('#timeInput'); if (input) input.focus(); }, 60);
  });
  $('#applyTimeBtn').addEventListener('click', setTimeMachine);
  $('#realTimeBtn').addEventListener('click', () => {
    profile.timeMode = 'real';
    profile.fixedTime = null;
    persist();
    syncTimeInput();
    updateStageButtons();
    updateReadout(true);
    audio.click();
    toast(t('time.real'));
  });
  $('#timeMachine').addEventListener('toggle', () => {
    if ($('#timeMachine').open) syncTimeInput();
  });

  $('#viewFront').addEventListener('click', () => { viewMode = 'front'; viewer.setView('front'); updateStageButtons(); audio.click(); });
  $('#viewBack').addEventListener('click', () => { viewMode = 'back'; viewer.setView('back'); updateStageButtons(); audio.click(); });
  $('#explodeBtn').addEventListener('click', () => { exploded = !exploded; viewer.setExploded(exploded); updateStageButtons(); audio.click(); });
  $('#lumeBtn').addEventListener('click', () => toggleLume());
  $('#resetViewBtn').addEventListener('click', () => {
    viewMode = 'front';
    viewer.setView('front');
    viewer.resetView(false);
    audio.click();
    updateStageButtons();
  });

  $('#watchControls').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    handleAction(btn.dataset.action, btn);
  });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (current && current.type === 'digital') {
      const map = { m: 'BtnMode', l: 'BtnLight', s: 'BtnStart', r: 'BtnReset' };
      const id = map[e.key.toLowerCase()];
      if (id && !e.repeat) {
        e.preventDefault();
        if (!pressedKeys.has(id)) {
          pressedKeys.add(id);
          pressDigital(id, $(`.cm-key[data-button="${id}"]`));
        }
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (!current || current.type !== 'digital') return;
    const map = { m: 'BtnMode', l: 'BtnLight', s: 'BtnStart', r: 'BtnReset' };
    const id = map[e.key.toLowerCase()];
    if (!id || !pressedKeys.has(id)) return;
    pressedKeys.delete(id);
    releaseDigital(id, $(`.cm-key[data-button="${id}"]`));
    if (performance.now() >= suppressDigitalUntil && !digital.chord) handleDigitalButton(id);
  });

  window.addEventListener('project:langchange', (e) => {
    const next = e && e.detail && e.detail.lang;
    if (next && next !== getLang()) setLang(next);
  });
  onLanguageChange(() => {
    applyStatic(document);
    updateSoundUI();
    if (current) { renderPanel(); renderCabinet(); updateStageButtons(); updateReadout(true); }
    if (viewer) viewer.invalidateLcd();
  });
}

function updateSoundUI() {
  const btn = $('#soundToggle');
  btn.textContent = profile.sound ? '♪' : '×';
  btn.setAttribute('aria-pressed', String(profile.sound));
  btn.setAttribute('aria-label', t('header.sound'));
  btn.title = t('header.sound');
}

async function init() {
  initLang();
  applyStatic(document);
  profile = loadProfile();
  if (!WATCH_BY_ID[profile.selected] || (WATCH_BY_ID[profile.selected].hidden && !profile.unlockedSecret)) profile.selected = 'abisso-300';
  audio = createAudio();
  audio.setEnabled(profile.sound);
  audio.unlock();
  $('#favoritesFilter').setAttribute('aria-pressed', String(profile.favoriteOnly));
  updateSoundUI();
  syncTimeInput();

  viewer = createWatchViewer($('#watchCanvas'), {
    onTap: handleModelTap,
    onError: () => { showError(true); toast(t('toast.modelError')); }
  });

  bindEvents();
  renderCabinet();
  updateStageButtons();
  await selectWatch(profile.selected, { skipSave: true });
  requestAnimationFrame(appFrame);
  document.documentElement.dataset.ready = '1';
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
}

window.__MERIDIANA__ = {
  get state() {
    return {
      selected: current ? current.id : null,
      type: current ? current.type : null,
      profile: { ...profile, favorites: profile.favorites.slice() },
      lume: lumeOn,
      view: viewMode,
      exploded,
      chord: digital.chord,
      digitalMode: digital.mode,
      chronoMs: currentChronoMs(performance.now()),
      slideResult,
      showcase,
      hacking,
      solarShaded,
      modelLoaded: !!(viewer && viewer.loadedId === (current && current.id))
    };
  },
  select: (id) => selectWatch(id),
  setTime: (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return false;
    profile.timeMode = 'fixed';
    profile.fixedTime = d.getTime();
    persist();
    syncTimeInput();
    updateReadout(true);
    return true;
  },
  realTime: () => {
    profile.timeMode = 'real';
    profile.fixedTime = null;
    persist();
    syncTimeInput();
    updateReadout(true);
  },
  get viewer() { return viewer; }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
