/**
 * ui.js — rendering dei pannelli (header meeting, board, slip, paddock, results, season).
 */

import { BET_TYPES, oddsOf } from './sim.js';
import { coatForHorse } from './coats.js';
import { BET_ART, WEATHER_ART } from './config.js';

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderMeeting(race, t) {
  if (!race) return;
  const meeting = $('meetingName');
  if (meeting) meeting.textContent = race.course.name;
  const note = $('courseNote');
  if (note) note.textContent = race.course.note;
  const weatherText = $('weatherText');
  if (weatherText) weatherText.textContent = t('weather.' + race.weather.id);
  const weatherIcon = $('weatherIcon');
  if (weatherIcon) {
    weatherIcon.src = WEATHER_ART[race.weather.id] || WEATHER_ART.sun;
    weatherIcon.alt = '';
  }
  const groundText = $('groundText');
  if (groundText) groundText.textContent = t('ground.' + race.ground.id);
  const weatherPill = $('weatherPill');
  if (weatherPill) weatherPill.title = t('header.weather') + ': ' + t('weather.' + race.weather.id);
  const groundPill = $('groundPill');
  if (groundPill) groundPill.title = t('header.ground') + ': ' + t('ground.' + race.ground.id);
  const groundDot = $('groundDot');
  if (groundDot) groundDot.dataset.ground = race.ground.id;
}

export function renderBoard(race, bets, betType, t, onBack, opts = {}) {
  const list = $('lbList');
  if (!list || !race) return;
  const { selectedId = null, onSelect = null, forecastFirst = null } = opts;
  const ranked = [...race.horses].sort((a, b) => {
    if (race.timer === 0) return a.lane - b.lane;
    return b.progress - a.progress;
  });
  list.innerHTML = ranked.map((horse, index) => {
    const bet = bets[horse.id];
    const medal = ['r1', 'r2', 'r3'][index] || '';
    const odds = oddsOf(race.horses, horse).toFixed(1);
    const status = horse.finishTime !== null
      ? '🏁 ' + t('board.finished', { time: Number(horse.finishTime).toFixed(2) })
      : (race.timer > 0 ? t('board.lap', { lap: horse.laps + 1, time: race.timer.toFixed(1) }) : t('board.rating', { rating: horse.rating }));
    const tag = bet
      ? `${esc(horse.jockey)} · ${esc(t('board.betTag', { stake: bet.stake, type: t('bet.' + bet.type) }))} @ ${Number(bet.odds).toFixed(1)}`
      : `${esc(horse.jockey)} · @ ${odds}`;
    const classes = ['row'];
    if (bet) classes.push('bet');
    if (selectedId === horse.id) classes.push('sel');
    if (forecastFirst === horse.id) classes.push('forecast-first');
    return `<div class="${classes.join(' ')}" data-id="${horse.id}">
      <div class="rank ${medal}">${index + 1}</div>
      <div class="silk" style="--silk:${horse.color}"></div>
      <div class="nm">${esc(horse.name)}<span class="tag">${tag}</span></div>
      <div class="sp ${bet ? 'b' : ''}">${esc(status)}</div>
      <button class="back-btn ${bet ? 'on' : ''}" type="button" data-id="${horse.id}" aria-label="${esc(t('bet.back'))} ${esc(horse.name)}" ${race.timer > 0 ? 'disabled' : ''}>${bet ? '✓' : '+'}</button>
    </div>`;
  }).join('');
  list.querySelectorAll('.back-btn').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onBack(button.dataset.id);
    });
  });
  if (onSelect) {
    list.querySelectorAll('.row').forEach((row) => {
      row.addEventListener('click', (event) => {
        if (event.target.closest('.back-btn')) return;
        onSelect(row.dataset.id);
      });
    });
  }
  document.querySelectorAll('.bet-type').forEach((button) => button.classList.toggle('on', button.dataset.type === betType));
}

export function renderSlip(bets, horses, t, onRemove) {
  const list = $('slipList');
  if (!list) return;
  const entries = Object.entries(bets);
  if (!entries.length) {
    list.innerHTML = '<p class="empty">' + esc(t('bet.none')) + '</p>';
    return;
  }
  list.innerHTML = entries.map(([id, bet]) => {
    const horse = horses.find((h) => h.id === id);
    return `<div class="slip-row"><span class="silk small" style="--silk:${horse ? horse.color : '#999'}"></span>
      <span class="slip-name">${esc(horse ? horse.name : id)}</span><span class="odds">@ ${Number(bet.odds).toFixed(1)}</span>
      <span class="slip-stake">€${bet.stake}</span><button class="remove" type="button" data-id="${id}" aria-label="${esc(t('confirm.cancel'))}">×</button></div>`;
  }).join('');
  list.querySelectorAll('.remove').forEach((button) => button.addEventListener('click', () => onRemove(button.dataset.id)));
}

export function renderStable(horses, profile, t, onRename, onColor, silks) {
  const list = $('stableList');
  if (!list) return;
  list.innerHTML = horses.map((horse) => {
    const career = (profile.career && profile.career[horse.id]) || {};
    const coat = coatForHorse(horse.id);
    const bar = (value) => '<div class="sbar"><i style="width:' + Math.round(Math.min(1, Math.max(0, value)) * 100) + '%"></i></div>';
    return `<div class="hcard">
      <div class="portrait-wrap">
        <img class="horse-portrait" src="${coat.portrait}" alt="${esc(t('horse.portraitAlt', { name: horse.name }))}" loading="lazy" width="112" height="112">
        <span class="silk big" style="--silk:${horse.color}" title="${esc(t('horse.silk'))}"></span>
      </div>
      <div class="info">
        <div class="hcard__top">
          <input class="rename" data-id="${horse.id}" value="${esc(horse.name)}" maxlength="22" aria-label="${esc(t('horse.nameLabel'))}">
          <span class="coat-tag">${esc(t('coat.' + coat.id))}</span>
        </div>
        <div class="jockey-line">${esc(t('horse.jockey'))}: <b>${esc(horse.jockey)}</b></div>
        <div class="swatches">${silks.map((color) => `<button class="sw ${color.toLowerCase() === String(horse.color).toLowerCase() ? 'on' : ''}" type="button" data-id="${horse.id}" data-color="${color}" style="--silk:${color}" aria-label="${esc(t('horse.silkLabel', { color }))}"></button>`).join('')}</div>
        <div class="stats">
          <div><span>${esc(t('horse.speed'))}</span><b>${Math.round(horse.baseSpeed)}</b>${bar(horse.baseSpeed / 100)}</div>
          <div><span>${esc(t('horse.accel'))}</span><b>${Math.round(horse.accel)}</b>${bar(horse.accel / 28)}</div>
          <div><span>${esc(t('horse.stamina'))}</span><b>${Math.round(horse.stamina * 100)}</b>${bar(horse.stamina)}</div>
          <div><span>${esc(t('horse.form'))}</span><b>${Math.round(horse.form * 100)}</b>${bar(horse.form)}</div>
          <div><span>${esc(t('horse.rating'))}</span><b>${horse.rating}</b></div>
          <div><span>${esc(t('horse.career'))}</span><b>${career.races || 0} / ${career.wins || 0}</b></div>
          <div><span>${esc(t('horse.podiums'))}</span><b>${career.places || 0}</b></div>
          <div><span>${esc(t('horse.best'))}</span><b>${career.best !== null && career.best !== undefined ? Number(career.best).toFixed(2) + 's' : '—'}</b></div>
        </div>
      </div></div>`;
  }).join('');
  list.querySelectorAll('.rename').forEach((input) => {
    input.addEventListener('change', () => onRename(input.dataset.id, input.value.trim()));
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
  });
  list.querySelectorAll('.sw').forEach((button) => button.addEventListener('click', () => onColor(button.dataset.id, button.dataset.color)));
  list.querySelectorAll('.horse-portrait').forEach((img) => img.addEventListener('error', () => { img.hidden = true; }));
}

export function renderResults(race, settlements, net, margin, t) {
  const list = $('resultsList');
  if (!list) return;
  const rows = settlements.length
    ? settlements.map((s) => `<div class="result-row">
        <div class="rank r${s.place || 0}">${s.place || '—'}</div>
        <div class="nm">${esc(s.name)}</div>
        <div class="payout ${s.gain >= 0 ? '' : 'loss'}">${s.gain >= 0 ? '+' : '−'}€${Math.abs(s.gain)}</div>
      </div>`).join('')
    : '<p class="empty">' + esc(t('result.noBets')) + '</p>';
  list.innerHTML = rows;
  const modalList = $('resList');
  if (modalList) modalList.innerHTML = rows;
  const marginEl = $('resMargin');
  if (marginEl) marginEl.textContent = margin !== null && margin !== undefined
    ? t('result.margin') + ': ' + Number(margin).toFixed(3) + 's' : '';
  const text = (net >= 0 ? '+' : '−') + '€' + Math.abs(Math.round(net));
  const className = 'net ' + (net >= 0 ? 'win' : 'loss');
  ['resNet', 'resNetPanel'].forEach((id) => {
    const el = $(id);
    if (el) { el.textContent = text; el.className = className; }
  });
}

export function renderSeason(standings, t) {
  const list = $('seasonList');
  if (!list) return;
  const rows = Object.values(standings || {}).sort((a, b) => b.points - a.points);
  if (!rows.length) { list.innerHTML = '<p class="empty">' + esc(t('season.empty')) + '</p>'; return; }
  list.innerHTML = '<div class="season-head"><span>#</span><span>' + esc(t('season.title')) + '</span><span>' + esc(t('season.points')) + '</span><span>' + esc(t('season.wins')) + '</span><span>' + esc(t('season.trophy')) + '</span></div>' +
    rows.map((row, i) => `<div class="season-row">
      <span class="rank ${['r1', 'r2', 'r3'][i] || ''}">${i + 1}</span>
      <span>${esc(row.name)}</span><span>${row.points}</span><span>${row.wins}</span>
      <span>${row.wins > 0 ? '🏆'.repeat(Math.min(3, row.wins)) : '—'}</span>
    </div>`).join('');
}

export function addLog(feed, text, kind = '') {
  if (!feed) return;
  const row = document.createElement('div');
  row.className = 'log-row ' + kind;
  row.textContent = text;
  feed.prepend(row);
  while (feed.children.length > 40) feed.lastChild.remove();
}

export function betTypeButtons(t, active = 'win') {
  return BET_TYPES.map((type) => `<button class="bet-type ${type === active ? 'on' : ''}" type="button" data-type="${type}" aria-pressed="${type === active}"><img src="${BET_ART[type]}" alt="" width="28" height="28"><span>${esc(t('bet.' + type))}</span></button>`).join('');
}
