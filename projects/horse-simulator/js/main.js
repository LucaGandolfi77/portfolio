/**
 * main.js — The Royal Derby: Liquid Glass Meeting.
 * State machine, betting, race loop, verdict, 3D replay, export and UI wiring.
 */

import {
  createRace, stepRace, ranking, oddsOf, settleBet, applySeason,
  photoFinishMargin, recordSample, pickMeeting
} from './sim.js';
import { createTrack } from './track.js';
import { createFinishScene } from './finish3d.js';
import { createAudio } from './audio.js';
import { initLang, getLang, setLang, t, applyStatic, onLanguageChange } from './i18n.js';
import { coatForHorse } from './coats.js';
import { loadSave, saveProfile, hasProgress, careerOf } from './storage.js';
import {
  renderMeeting, renderBoard, renderSlip, renderStable, renderResults,
  renderSeason, addLog, betTypeButtons
} from './ui.js';
import { SILKS, STAKES, STATE_ART } from './config.js';
import { initTurntable } from './turntable.js';
import * as glass from './glass.js';

const $ = (id) => document.getElementById(id);

const state = {
  profile: null,
  race: null,
  bets: {},
  stake: 50,
  betType: 'win',
  forecastFirst: null,
  phase: 'idle',
  heroOpen: true,
  panel: 'racing',
  selectedId: null,
  resultData: null,
  samples: [],
  countdownTimer: null,
  lastT: 0,
  lastHoof: 0,
  boardTick: 0,
  resultOpen: false,
  replayOpen: false,
  replayPlaying: false,
  replayRaf: 0,
  lastReplayT: 0
};

let track = null;
let finish = null;
let audio = null;
let turntable = null;
const imageCache = new Map();

/* ------------------------------------------------------------------ helpers */

function preloadImage(src) {
  if (!imageCache.has(src)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    imageCache.set(src, img);
  }
  return imageCache.get(src);
}

function walletText() {
  return '€' + Math.round(state.profile.wallet);
}

function topStanding(standings) {
  const rows = Object.values(standings || {}).sort((a, b) => b.points - a.points);
  return rows[0] || null;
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
    setTimeout(() => el.remove(), 340);
  }, 3400);
}

function log(text, kind = '') {
  addLog($('feed'), text, kind);
}

function persist() {
  state.profile = saveProfile(state.profile);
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
  dlg.classList.remove('on');
}

/* ------------------------------------------------------------------ rendering */

function updateWallet() {
  const el = $('walletAmt');
  if (el) el.textContent = walletText();
}

function refreshSoundButton() {
  const btn = $('soundToggle');
  if (!btn) return;
  const on = audio.enabled;
  btn.textContent = on ? '♪' : '×';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  const label = t(on ? 'header.soundOn' : 'header.soundOff');
  btn.setAttribute('aria-label', label);
  btn.title = label;
}

function renderHint() {
  const el = $('betHint');
  if (!el) return;
  if (state.phase !== 'idle') {
    el.textContent = t('race.inProgress');
    return;
  }
  if (state.betType === 'forecast') {
    if (state.forecastFirst && state.race) {
      const horse = state.race.horses.find((h) => h.id === state.forecastFirst);
      el.textContent = t('bet.forecastPicked', { name: horse ? horse.name : '' });
    } else {
      el.textContent = t('bet.forecastFirst');
    }
    return;
  }
  el.textContent = t('bet.hint');
}

function syncStakeChips() {
  document.querySelectorAll('.stake').forEach((button) => {
    button.classList.toggle('on', Number(button.dataset.v) === state.stake);
  });
}

function renderBetTypes() {
  const box = $('betTypes');
  if (!box) return;
  box.innerHTML = betTypeButtons(t, state.betType);
  box.querySelectorAll('.bet-type').forEach((button) => {
    button.addEventListener('click', () => {
      if (state.phase !== 'idle') return;
      state.betType = button.dataset.type;
      state.forecastFirst = null;
      renderBetTypes();
      renderAll();
    });
  });
}

function renderBoardNow() {
  if (!state.race) return;
  renderBoard(state.race, state.bets, state.betType, t, backHorse, {
    selectedId: state.selectedId,
    onSelect: selectHorse,
    forecastFirst: state.forecastFirst
  });
}

function renderAll() {
  updateWallet();
  if (state.race) renderMeeting(state.race, t);
  renderBoardNow();
  renderSlip(state.bets, state.race ? state.race.horses : [], t, removeBet);
  renderStable(state.race ? state.race.horses : [], state.profile, t, renameHorse, recolorHorse, SILKS);
  renderSeason(state.profile.standings, t);
  renderHint();
  refreshSoundButton();
}

function renderHero() {
  if (!state.profile) return;
  const hasSave = hasProgress(state.profile);
  const label = $('heroStartLabel');
  if (label) label.textContent = t(hasSave ? 'hero.continue' : 'hero.start');
  const resume = $('heroResume');
  if (!resume) return;
  if (hasSave) {
    const leader = topStanding(state.profile.standings);
    resume.textContent = t('hero.resume', {
      wallet: walletText(),
      leader: leader ? leader.name : '—',
      points: leader ? leader.points : 0
    });
  } else {
    resume.textContent = t('hero.fresh');
  }
}

function updateClock() {
  const timer = state.race ? state.race.timer : 0;
  const el = $('raceClock');
  if (el) el.textContent = '⏱ ' + timer.toFixed(2) + 's';
}

function updateLapChip() {
  const el = $('lapChip');
  if (!el || !state.race) return;
  const laps = Math.ceil(state.race.course.laps);
  const leader = [...state.race.horses].sort((a, b) => b.progress - a.progress)[0];
  const lap = Math.min(laps, (leader?.laps || 0) + 1);
  el.textContent = t('course.lap', { lap, laps });
}

function drawTrack(now = performance.now()) {
  if (!track || !state.race) return;
  track.draw({
    race: state.race,
    bets: state.bets,
    timer: state.race.timer,
    selectedId: state.selectedId,
    weatherId: state.race.weather.id
  }, now);
}

/* ------------------------------------------------------------------ hero & tabs */

function startFromHero() {
  if (!state.heroOpen) return;
  state.heroOpen = false;
  $('heroOverlay').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if (track) {
    track.resize();
    drawTrack();
  }
  updateLapChip();
}

function setTab(name, focus = false) {
  const tabs = [...document.querySelectorAll('.tab')];
  const target = tabs.find((tab) => tab.dataset.tab === name);
  if (!target) return;
  state.panel = name;
  tabs.forEach((tab) => {
    const on = tab === target;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
    if (focus && on) tab.focus();
  });
  document.querySelectorAll('.panel').forEach((panel) => {
    panel.classList.toggle('on', panel.id === 'tab-' + name);
  });
}

function handleTabKeys(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...document.querySelectorAll('.tab')];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  let next = index;
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = tabs.length - 1;
  setTab(tabs[next].dataset.tab, true);
}

function selectHorse(id) {
  state.selectedId = state.selectedId === id ? null : id;
  renderBoardNow();
  drawTrack();
}

/* ------------------------------------------------------------------ meeting */

function clearCountdown() {
  if (state.countdownTimer) {
    clearInterval(state.countdownTimer);
    state.countdownTimer = null;
  }
}

function prepareMeeting(announce = true) {
  clearCountdown();
  const meeting = pickMeeting(Math.random);
  state.race = createRace({
    ...meeting,
    names: state.profile.names,
    colors: state.profile.colors,
    jockeys: state.profile.jockeys,
    rng: Math.random
  });
  state.bets = {};
  state.forecastFirst = null;
  state.phase = 'idle';
  state.samples = [];
  state.resultData = null;
  state.selectedId = null;
  state.lastT = 0;
  state.lastHoof = 0;
  state.boardTick = 0;
  closeDialog($('resultModal'));
  state.resultOpen = false;
  closeFinishPanel(true);
  const banner = $('banner');
  if (banner) banner.classList.remove('on');
  const countdown = $('countdown');
  if (countdown) { countdown.classList.remove('on', 'go'); countdown.textContent = ''; }
  const photoFlash = $('photoFlash');
  if (photoFlash) photoFlash.classList.remove('on');
  const feed = $('feed');
  if (feed) feed.innerHTML = '';
  const resultsList = $('resultsList');
  if (resultsList) resultsList.innerHTML = '';
  const resNetPanel = $('resNetPanel');
  if (resNetPanel) { resNetPanel.textContent = ''; resNetPanel.className = 'net'; }
  const resMargin = $('resMargin');
  if (resMargin) resMargin.textContent = '';
  const startBtn = $('startBtn');
  if (startBtn) startBtn.disabled = false;
  updateClock();
  updateLapChip();
  const replaySlider = $('replayProgress');
  if (replaySlider) replaySlider.value = '0';
  const replayTime = $('replayTime');
  if (replayTime) replayTime.textContent = '0.00s';
  if (announce) {
    log(t('header.meeting') + ': ' + state.race.course.name + ' · ' + t('weather.' + state.race.weather.id) + ' · ' + t('ground.' + state.race.ground.id), 'info');
    toast(t('toast.newMeeting', { course: state.race.course.name }), 'ok');
  }
  renderAll();
  drawTrack();
}

/* ------------------------------------------------------------------ betting */

function startCountdown() {
  if (state.phase !== 'idle' || !state.race) return;
  state.phase = 'countdown';
  state.selectedId = null;
  const startBtn = $('startBtn');
  if (startBtn) startBtn.disabled = true;
  const el = $('countdown');
  el.classList.add('on');
  el.classList.remove('go');
  el.textContent = '3';
  audio.unlock();
  audio.bell();
  toast(t('toast.raceStarted'), 'info');
  let count = 3;
  clearCountdown();
  state.countdownTimer = setInterval(() => {
    count -= 1;
    if (count > 0) {
      el.textContent = String(count);
      audio.bell();
      return;
    }
    clearCountdown();
    el.textContent = t('race.go');
    el.classList.add('go');
    audio.go();
    setTimeout(() => { el.classList.remove('on', 'go'); }, 650);
    beginRace();
  }, 850);
  renderHint();
  renderBoardNow();
}

function beginRace() {
  state.phase = 'racing';
  state.race.timer = 0;
  state.lastT = 0;
  state.lastHoof = 0;
  state.boardTick = 0;
  state.samples = [];
  state.race._homeShown = false;
  log(t('comment.off'), 'imp');
  updateClock();
  renderHint();
  requestAnimationFrame(loop);
}

function loop(now) {
  if (state.phase !== 'racing') return;
  if (!state.lastT) state.lastT = now;
  const dt = Math.min((now - state.lastT) / 1000, 0.05);
  state.lastT = now;
  const events = stepRace(state.race, dt);

  for (const event of events) {
    if (event.event === 'lap') {
      log('🔁 ' + event.horse.name + ' ' + t('comment.lap') + ' ' + event.horse.splitTimes.at(-1).time + 's', 'gold');
    }
    if (event.event === 'place') {
      if (event.place <= 3) log('🏆 ' + event.horse.name + ' — ' + event.place + '°', 'imp');
      audio.flash();
    }
  }
  if (!state.race._homeShown && ranking(state.race)[0].progress > 0.78) {
    state.race._homeShown = true;
    const banner = $('banner');
    banner.classList.add('on');
    log(t('comment.home'), 'imp');
    setTimeout(() => banner.classList.remove('on'), 4200);
    audio.cheer(0.6);
  }
  if (now - state.lastHoof > 260) {
    state.lastHoof = now;
    audio.hoof(Math.min(1, state.race.horses[0].progress));
  }

  state.samples.push(recordSample(state.race));
  if (state.samples.length > 180) state.samples.shift();

  updateClock();
  if (now - state.boardTick > 140) {
    state.boardTick = now;
    renderBoardNow();
    updateLapChip();
  }
  drawTrack(now);
  if (state.race.running) requestAnimationFrame(loop);
  else finishRace();
}

function finishRace() {
  state.phase = 'finish';
  const ranked = ranking(state.race);
  const winner = ranked[0];
  const margin = photoFinishMargin(state.race);
  const settlements = Object.entries(state.bets).map(([id, bet]) => {
    const result = settleBet({ ...bet, horseId: id }, ranked);
    const horse = state.race.horses.find((h) => h.id === id);
    return { id, name: horse ? horse.name : id, ...result };
  });
  const net = settlements.reduce((sum, s) => sum + s.gain, 0);
  // The stake was already debited when the bet was placed: credit the full payout.
  const payoutTotal = settlements.reduce((sum, s) => sum + s.payout, 0);
  state.profile.wallet = Math.max(0, Math.round(state.profile.wallet + payoutTotal));
  state.profile.standings = applySeason(state.profile.standings, ranked, state.race);
  ranked.forEach((horse, index) => {
    const career = careerOf(state.profile, horse.id);
    career.races += 1;
    if (index === 0) career.wins += 1;
    if (index < 3) career.places += 1;
    if (career.best === null || Number(horse.finishTime) < Number(career.best)) career.best = horse.finishTime;
  });
  state.resultData = { ranked, settlements, net, margin, winner };
  persist();
  const banner = $('banner');
  if (banner) banner.classList.remove('on');
  renderAll();
  audio.cheer(1.1);
  log(margin !== null && margin < 0.15 ? t('comment.photo') : t('race.winner') + ' ' + winner.name, 'gold');
  toast(t('toast.raceFinished', { name: winner.name }), 'ok');
  fillVerdict();
  openResultDialog();
  const startBtn = $('startBtn');
  if (startBtn) startBtn.disabled = false;
  renderHint();
}

function fillVerdict() {
  const data = state.resultData;
  if (!data) return;
  const { winner, margin, net, settlements } = data;
  $('resTitle').textContent = t('result.title');
  $('resWinner').textContent = '🏆 ' + winner.name + ' ' + t('race.winner');
  const img = $('resPortrait');
  const coat = coatForHorse(winner.id);
  img.src = coat.portrait;
  img.alt = t('horse.portraitAlt', { name: winner.name });
  img.hidden = false;
  $('resTime').textContent = t('result.time') + ': ' + Number(winner.finishTime).toFixed(3) + 's';
  $('resVerdict').textContent = t('result.stewards') + (margin !== null
    ? ' · ' + t('result.margin') + ' ' + margin.toFixed(3) + 's' : '');
  renderResults(state.race, settlements, net, margin, t);
}

function openResultDialog() {
  const dlg = $('resultModal');
  if (!dlg) return;
  state.resultOpen = true;
  dlg.classList.add('on');
  openDialog(dlg);
}

function closeResultDialog(restoreFocus = true) {
  const dlg = $('resultModal');
  if (!dlg) return;
  closeDialog(dlg);
  state.resultOpen = false;
  if (restoreFocus) {
    const startBtn = $('startBtn');
    if (startBtn && !state.heroOpen) startBtn.focus({ preventScroll: true });
  }
}

function backHorse(id) {
  if (!state.race || state.phase !== 'idle') return;
  if (state.betType === 'forecast') {
    const horse = state.race.horses.find((h) => h.id === id);
    if (!horse) return;
    if (!state.forecastFirst || state.forecastFirst === id) {
      state.forecastFirst = id;
      log(t('bet.forecast') + ': ' + horse.name + ' → ' + t('bet.forecastSecond'), 'gold');
      renderAll();
      return;
    }
    const first = state.race.horses.find((h) => h.id === state.forecastFirst);
    const price = oddsOf(state.race.horses, first) * oddsOf(state.race.horses, horse);
    placeBet(id, price, 'forecast', state.forecastFirst);
    state.forecastFirst = null;
    return;
  }
  const horse = state.race.horses.find((h) => h.id === id);
  if (!horse) return;
  placeBet(id, oddsOf(state.race.horses, horse), state.betType);
}

function placeBet(id, odds, type, forecastId) {
  if (!state.race) return;
  if (state.profile.wallet < state.stake) {
    log(t('bet.noFunds'), 'imp');
    toast(t('bet.noFunds'), 'warn');
    audio.error();
    return;
  }
  if (state.bets[id]) {
    state.profile.wallet += state.bets[id].stake;
    delete state.bets[id];
  }
  state.profile.wallet -= state.stake;
  const price = +Number(odds).toFixed(1);
  state.bets[id] = { stake: state.stake, odds: price, type, forecastId };
  persist();
  const horse = state.race.horses.find((h) => h.id === id);
  const name = horse ? horse.name : id;
  log(t('bet.placed') + ': ' + t('bet.accepted', { name, stake: state.stake, odds: price.toFixed(1) }), 'gold');
  toast(t('toast.betPlaced', { name, stake: state.stake, odds: price.toFixed(1) }), 'ok');
  audio.bell();
  renderAll();
}

function removeBet(id) {
  if (state.phase !== 'idle' || !state.bets[id]) return;
  state.profile.wallet += state.bets[id].stake;
  delete state.bets[id];
  persist();
  toast(t('toast.betRemoved'), 'info');
  renderAll();
}

function clearBets() {
  if (state.phase !== 'idle') return;
  Object.values(state.bets).forEach((bet) => { state.profile.wallet += bet.stake; });
  state.bets = {};
  state.forecastFirst = null;
  persist();
  log(t('bet.cleared'), 'info');
  toast(t('toast.betsCleared'), 'info');
  renderAll();
}

function renameHorse(id, name) {
  if (!name || !state.race) return;
  const horse = state.race.horses.find((h) => h.id === id);
  if (!horse) return;
  horse.name = name;
  state.profile.names[id] = name;
  if (state.profile.standings[id]) state.profile.standings[id].name = name;
  persist();
  renderAll();
}

function recolorHorse(id, color) {
  if (!state.race) return;
  const horse = state.race.horses.find((h) => h.id === id);
  if (!horse) return;
  horse.color = color;
  state.profile.colors[id] = color;
  persist();
  renderAll();
  drawTrack();
}

function toggleSound() {
  audio.setEnabled(!audio.enabled);
  state.profile.sound = audio.enabled;
  persist();
  refreshSoundButton();
}

/* ------------------------------------------------------------------ replay */

function updateReplayBadge() {
  const badge = $('replayModelBadge');
  if (!badge) return;
  badge.textContent = t(finish && finish.modelKind === 'glb' ? 'ui.modelBlender' : 'ui.modelFallback');
}

function hideReplayLoading() {
  const loading = $('replayLoading');
  if (loading) loading.classList.add('hidden');
  const poster = $('replayPoster');
  if (poster) poster.classList.add('hidden');
  updateReplayBadge();
}

function setReplayPlayButton(playing) {
  state.replayPlaying = !!playing;
  const btn = $('replayPlay');
  if (!btn) return;
  btn.textContent = playing ? '❚❚' : '▶';
  btn.setAttribute('aria-label', t(playing ? 'ui.pause' : 'ui.play'));
}

function openReplay() {
  if (!state.samples.length || !state.race) return;
  closeResultDialog(false);
  const panel = $('finishPanel');
  panel.classList.add('on');
  panel.setAttribute('aria-hidden', 'false');
  state.replayOpen = true;
  const poster = $('replayPoster');
  poster.src = STATE_ART.photo;
  poster.classList.remove('hidden');
  const loading = $('replayLoading');
  loading.classList.remove('hidden');
  finish.setSamples(state.samples, state.race);
  finish.show();
  finish.setSpeed(Number($('replaySpeed').value));
  finish.setAngle($('replayAngle').value);
  setReplayPlayButton(state.samples.length > 1);
  if (finish.modelReady) hideReplayLoading();
  else updateReplayBadge();
  state.lastReplayT = 0;
  stopReplayLoop();
  state.replayRaf = requestAnimationFrame(replayLoop);
  $('replayClose').focus({ preventScroll: true });
}

function closeFinishPanel(silent = false) {
  if (!state.replayOpen && !silent) return;
  const panel = $('finishPanel');
  if (panel) {
    panel.classList.remove('on');
    panel.setAttribute('aria-hidden', 'true');
  }
  state.replayOpen = false;
  if (finish) finish.hide();
  stopReplayLoop();
  if (!silent) openResultDialog();
}

function closeReplay() {
  if (!state.replayOpen) return;
  closeFinishPanel(false);
}

function stopReplayLoop() {
  if (state.replayRaf) cancelAnimationFrame(state.replayRaf);
  state.replayRaf = 0;
  state.lastReplayT = 0;
}

function replayLoop(now) {
  if (!state.replayOpen) return;
  const dt = state.lastReplayT ? Math.min(0.05, (now - state.lastReplayT) / 1000) : 0;
  state.lastReplayT = now;
  finish.render(now, dt);
  const slider = $('replayProgress');
  if (slider) slider.value = String(Math.round(finish.progress() * 100));
  const time = $('replayTime');
  if (time) time.textContent = finish.time().toFixed(2) + 's';
  state.replayRaf = requestAnimationFrame(replayLoop);
}

function toggleReplayPlay() {
  if (!state.replayOpen) return;
  if (state.replayPlaying) {
    finish.pause();
    setReplayPlayButton(false);
  } else {
    finish.play();
    setReplayPlayButton(true);
  }
}

/* ------------------------------------------------------------------ export PNG */

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTartanBand(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#0e3b2f';
  ctx.fillRect(x, y, w, h);
  const bands = [
    [0.07, 0.16, '#1d3d69', 0.9], [0.28, 0.07, '#a33347', 0.95],
    [0.43, 0.025, '#e0b75a', 1], [0.55, 0.16, '#1d3d69', 0.85],
    [0.78, 0.07, '#a33347', 0.95], [0.93, 0.02, '#f2ead8', 0.85]
  ];
  bands.forEach(([pos, size, color, alpha]) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x + pos * w, y, size * w, h);
    ctx.fillRect(x, y + pos * h, w, size * h);
  });
  ctx.restore();
}

function exportResult() {
  if (!state.resultData || !state.race) return;
  const { winner, margin, net, settlements } = state.resultData;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');

  // background: hero art (if loaded) over an emerald/navy gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 760);
  grad.addColorStop(0, '#0a2e26');
  grad.addColorStop(0.55, '#071b24');
  grad.addColorStop(1, '#0a1524');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 760);
  const hero = imageCache.get('assets/derby/hero.webp');
  if (hero && hero.complete && hero.naturalWidth) {
    const ratio = Math.max(1200 / hero.naturalWidth, 760 / hero.naturalHeight);
    const dw = hero.naturalWidth * ratio, dh = hero.naturalHeight * ratio;
    ctx.globalAlpha = 0.42;
    ctx.drawImage(hero, (1200 - dw) * 0.62, (760 - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }
  const veil = ctx.createLinearGradient(0, 0, 1200, 760);
  veil.addColorStop(0, 'rgba(4, 18, 15, .86)');
  veil.addColorStop(0.55, 'rgba(4, 20, 22, .7)');
  veil.addColorStop(1, 'rgba(4, 16, 26, .82)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 1200, 760);

  drawTartanBand(ctx, 0, 0, 1200, 40);
  drawTartanBand(ctx, 0, 720, 1200, 40);
  drawTartanBand(ctx, 0, 40, 28, 680);
  drawTartanBand(ctx, 1172, 40, 28, 680);

  // glass card
  roundRectPath(ctx, 68, 68, 1064, 624, 34);
  const card = ctx.createLinearGradient(68, 68, 1132, 692);
  card.addColorStop(0, 'rgba(16, 60, 48, .78)');
  card.addColorStop(0.55, 'rgba(7, 28, 32, .8)');
  card.addColorStop(1, 'rgba(12, 30, 58, .8)');
  ctx.fillStyle = card;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 199, 117, .75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, .16)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 82, 82, 1036, 596, 26);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(240, 199, 117, .95)';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('♛  THE ROYAL DERBY · LIQUID GLASS MEETING  ♛', 600, 132);
  ctx.fillStyle = '#f6f4ea';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(t('result.title') + ' · ' + state.race.course.name, 600, 174);

  // winner portrait medallion
  const img = imageCache.get(coatForHorse(winner.id).portrait);
  const cx = 600, cy = 268, radius = 68;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  const pbg = ctx.createRadialGradient(cx, cy - 20, 4, cx, cy, radius);
  pbg.addColorStop(0, 'rgba(240, 199, 117, .75)');
  pbg.addColorStop(1, 'rgba(10, 60, 48, .95)');
  ctx.fillStyle = pbg;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  if (img && img.complete && img.naturalWidth) {
    const ps = Math.min((radius * 2) / img.naturalWidth, (radius * 2) / img.naturalHeight) * 0.96;
    const pw = img.naturalWidth * ps, ph = img.naturalHeight * ps;
    ctx.drawImage(img, cx - pw / 2, cy - ph / 2, pw, ph);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#e0b75a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffe2a1';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('🏆 ' + winner.name + ' ' + t('race.winner'), 600, 392);
  ctx.fillStyle = 'rgba(214, 234, 226, .9)';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(t('result.time') + ': ' + Number(winner.finishTime).toFixed(3) + 's' +
    (margin !== null ? '  ·  ' + t('result.margin') + ': ' + margin.toFixed(3) + 's' : ''), 600, 424);

  // settlements
  const rows = settlements.slice(0, 5);
  let y = 462;
  if (!rows.length) {
    ctx.fillStyle = 'rgba(190, 215, 205, .8)';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText(t('result.noBets'), 600, y + 6);
    y += 28;
  } else {
    rows.forEach((s) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(238, 246, 240, .92)';
      ctx.font = '650 18px Georgia, serif';
      ctx.fillText(`${s.place || '—'}°  ${s.name}`, 270, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = s.gain >= 0 ? '#7ef0bf' : '#ff9aa8';
      ctx.font = '700 18px Georgia, serif';
      ctx.fillText((s.gain >= 0 ? '+' : '−') + '€' + Math.abs(s.gain), 930, y);
      ctx.strokeStyle = 'rgba(255, 255, 255, .1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(270, y + 8);
      ctx.lineTo(930, y + 8);
      ctx.stroke();
      y += 28;
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = net >= 0 ? '#7ef0bf' : '#ff9aa8';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(t('result.net') + ': ' + (net >= 0 ? '+' : '−') + '€' + Math.abs(Math.round(net)), 600, 650);

  ctx.fillStyle = 'rgba(165, 196, 187, .75)';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Blender 5.3 · Three.js r170 · offline PWA · IT / EN', 600, 678);

  // wax seal
  ctx.save();
  ctx.translate(1068, 640);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#8f2435';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 210, .45)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fbe7c4';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RD', 0, 2);
  ctx.restore();

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'royal-derby-' + Date.now() + '.png';
  link.click();
  toast(t('toast.exported'), 'ok');
}

/* ------------------------------------------------------------------ dialogs */

function openHelp() {
  openDialog($('helpDialog'));
}

function openConfirm() {
  openDialog($('confirmDialog'));
}

function bindDialogBackdrop(dlg, close) {
  if (!dlg) return;
  dlg.addEventListener('click', (event) => {
    if (event.target === dlg) {
      if (close) close();
      else closeDialog(dlg);
    }
  });
  dlg.addEventListener('close', () => {
    dlg.classList.remove('on');
    if (dlg.id === 'resultModal') state.resultOpen = false;
  });
}

/* ------------------------------------------------------------------ language */

function updateReplayTexts() {
  updateReplayBadge();
  const btn = $('replayPlay');
  if (btn) btn.setAttribute('aria-label', t(state.replayPlaying ? 'ui.pause' : 'ui.play'));
  const poster = $('replayPoster');
  if (poster) poster.alt = '';
}

function handleLanguageChange() {
  applyStatic(document);
  renderBetTypes();
  renderHero();
  refreshSoundButton();
  renderAll();
  if (state.resultData) fillVerdict();
  updateReplayTexts();
}

/* ------------------------------------------------------------------ init */

function bindEvents() {
  $('heroStartBtn').addEventListener('click', startFromHero);
  $('heroHelpBtn').addEventListener('click', openHelp);
  $('helpBtn').addEventListener('click', openHelp);
  $('helpClose').addEventListener('click', () => closeDialog($('helpDialog')));
  bindDialogBackdrop($('helpDialog'));

  $('resetBtn').addEventListener('click', openConfirm);
  $('confirmCancel').addEventListener('click', () => closeDialog($('confirmDialog')));
  $('confirmOk').addEventListener('click', () => {
    closeDialog($('confirmDialog'));
    prepareMeeting(true);
    setTab('racing');
  });
  bindDialogBackdrop($('confirmDialog'));

  $('soundToggle').addEventListener('click', toggleSound);
  $('startBtn').addEventListener('click', startCountdown);
  $('clearBetsBtn').addEventListener('click', clearBets);

  document.querySelectorAll('.stake').forEach((button) => {
    button.addEventListener('click', () => {
      const value = Number(button.dataset.v);
      if (STAKES.includes(value)) {
        state.stake = value;
        syncStakeChips();
      }
    });
  });

  const tabs = [...document.querySelectorAll('.tab')];
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => setTab(tab.dataset.tab));
    tab.addEventListener('keydown', handleTabKeys);
  });

  // verdict dialog
  const resultDlg = $('resultModal');
  $('resultClose').addEventListener('click', () => closeResultDialog());
  $('replayBtn').addEventListener('click', openReplay);
  $('exportBtn').addEventListener('click', exportResult);
  $('againBtn').addEventListener('click', () => {
    closeResultDialog(false);
    prepareMeeting(true);
    setTab('racing');
  });
  bindDialogBackdrop(resultDlg, () => closeResultDialog());
  if (resultDlg) {
    resultDlg.addEventListener('close', () => {
      resultDlg.classList.remove('on');
      state.resultOpen = false;
    });
  }

  // 3D replay
  $('replayClose').addEventListener('click', closeReplay);
  $('replayPlay').addEventListener('click', toggleReplayPlay);
  $('replaySpeed').addEventListener('change', (event) => finish.setSpeed(Number(event.target.value)));
  $('replayAngle').addEventListener('change', (event) => finish.setAngle(event.target.value));
  $('replayProgress').addEventListener('input', (event) => finish.seek(Number(event.target.value) / 100));

  window.addEventListener('project:langchange', (event) => {
    const next = event && event.detail && event.detail.lang;
    if (next && next !== getLang()) setLang(next);
  });
  onLanguageChange(handleLanguageChange);

  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  document.addEventListener('keydown', (event) => {
    const tag = (event.target && event.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (event.key === 'Escape') {
      if (state.replayOpen) {
        event.preventDefault();
        closeReplay();
      }
      return;
    }
    const openDialogEl = document.querySelector('dialog[open]');
    if (openDialogEl) return;
    if (state.heroOpen) return;
    if (event.key >= '1' && event.key <= '4') {
      const names = ['racing', 'paddock', 'results', 'season'];
      setTab(names[Number(event.key) - 1]);
      return;
    }
    if (event.key === 'h' || event.key === 'H' || event.key === '?') {
      event.preventDefault();
      openHelp();
    }
  });

  window.addEventListener('resize', () => {
    if (state.race) drawTrack();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopReplayLoop();
    } else if (state.replayOpen) {
      state.lastReplayT = 0;
      state.replayRaf = requestAnimationFrame(replayLoop);
    }
  });
}

function init() {
  const loaded = loadSave();
  state.profile = loaded.data;
  initLang();
  applyStatic(document);

  track = createTrack($('trackCanvas'));
  finish = createFinishScene($('finishCanvas'), {
    onEnd: () => setReplayPlayButton(false)
  });
  finish.onModelReady(() => {
    if (state.replayOpen) hideReplayLoading();
  });
  audio = createAudio();
  audio.setEnabled(state.profile.sound !== false);

  bindEvents();
  renderBetTypes();
  syncStakeChips();
  renderHero();
  prepareMeeting(false);
  if (track && state.race) {
    track.resize();
    drawTrack();
  }
  if (loaded.migrated) {
    setTimeout(() => toast(t('hero.resume', {
      wallet: walletText(),
      leader: (topStanding(state.profile.standings) || {}).name || '—',
      points: (topStanding(state.profile.standings) || {}).points || 0
    }), 'info'), 500);
  }

  turntable = initTurntable($('derbyStage'));
  try { glass.enhance($('heroOverlay')); } catch (e) { /* optional */ }
  preloadImage('assets/derby/hero.webp');
  preloadImage(STATE_ART.verdict);
  preloadImage(STATE_ART.photo);
  for (let i = 0; i < 4; i += 1) preloadImage(coatForHorse('h' + i).portrait);

  window.__DERBY__ = {
    get race() { return state.race; },
    get bets() { return state.bets; },
    get profile() { return state.profile; },
    get phase() { return state.phase; },
    step: (dt) => stepRace(state.race, dt),
    start: beginRace,
    startCountdown,
    reset: () => prepareMeeting(false),
    newMeeting: () => prepareMeeting(true),
    toggleBet: backHorse,
    select: selectHorse,
    setStake(value) {
      const v = Number(value);
      if (STAKES.includes(v)) { state.stake = v; syncStakeChips(); }
    },
    setBetType(type) {
      if (['win', 'place', 'eachway', 'forecast'].includes(type)) {
        state.betType = type;
        state.forecastFirst = null;
        renderBetTypes();
        renderAll();
      }
    },
    clearBets,
    hideHero: startFromHero,
    setTab,
    finishInfo: () => finish.info(),
    snapshot() {
      const leader = topStanding(state.profile.standings);
      return {
        phase: state.phase,
        heroOpen: state.heroOpen,
        panel: state.panel,
        wallet: state.profile.wallet,
        bets: Object.keys(state.bets).length,
        betIds: Object.keys(state.bets),
        stake: state.stake,
        betType: state.betType,
        forecastFirst: state.forecastFirst,
        course: state.race ? state.race.course.id : null,
        weather: state.race ? state.race.weather.id : null,
        ground: state.race ? state.race.ground.id : null,
        timer: state.race ? state.race.timer : 0,
        career: Object.keys(state.profile.career).length,
        standings: Object.values(state.profile.standings).map((row) => ({ id: row.id, name: row.name, points: row.points, wins: row.wins })),
        leader: leader ? { id: leader.id, name: leader.name, points: leader.points } : null,
        resultOpen: state.resultOpen,
        replayOpen: state.replayOpen,
        replayPlaying: state.replayPlaying,
        selectedId: state.selectedId,
        sound: state.profile.sound,
        names: { ...state.profile.names },
        colors: { ...state.profile.colors },
        lang: getLang(),
        theme: document.documentElement.getAttribute('data-theme') || null,
        modelReady: finish.modelReady,
        modelKind: finish.modelKind,
        horseCount: finish.horseCount,
        result: state.resultData ? {
          winnerId: state.resultData.winner.id,
          winnerName: state.resultData.winner.name,
          winnerTime: state.resultData.winner.finishTime,
          margin: state.resultData.margin,
          net: state.resultData.net,
          settlements: state.resultData.settlements.map((s) => ({
            id: s.id, name: s.name, stake: s.stake, payout: s.payout, gain: s.gain, won: s.won, place: s.place
          }))
        } : null,
        finish: finish.info()
      };
    },
    get modelReady() { return finish.modelReady; },
    get modelKind() { return finish.modelKind; },
    get horseCount() { return finish.horseCount; },
    simulateRace() {
      if (state.phase !== 'idle' || !state.race) prepareMeeting(false);
      state.phase = 'racing';
      state.race.timer = 0;
      state.samples = [];
      state.resultData = null;
      state.race._homeShown = false;
      let guard = 0;
      while (state.race.running && guard++ < 20000) {
        stepRace(state.race, 0.05);
        const jumps = guard % 2 === 0 ? 2 : 1;
        for (let i = 0; i < jumps; i += 1) {
          state.samples.push(recordSample(state.race));
          if (state.samples.length > 180) state.samples.shift();
        }
        if (!state.race.running) break;
      }
      finishRace();
      return true;
    },
    runFull(cb) {
      prepareMeeting(false);
      beginRace();
      let guard = 0;
      const timer = setInterval(() => {
        if (state.phase === 'finish' || guard++ > 8000) {
          clearInterval(timer);
          if (cb) cb();
        }
      }, 10);
    }
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
