/**
 * ui.js — rendering della libreria esercizi, dettagli e statistiche.
 */

import { stepsFor, categoryOf } from './exercises.js';

const $ = (id) => document.getElementById(id);

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function categoryLabel(exercise, t) {
  const key = 'categories.' + categoryOf(exercise);
  return t(key);
}

export function renderCircuitList(container, list, { currentId = null, doneIds = new Set(), t, locked = false } = {}) {
  if (!container) return;
  if (!list.length) {
    container.innerHTML = `<p class="empty">${escapeHtml(t('library.empty'))}</p>`;
    return;
  }
  container.innerHTML = list.map((exercise) => {
    const current = exercise.id === currentId;
    const done = doneIds.has(exercise.id);
    const classes = ['ex-row'];
    if (current) classes.push('is-current');
    if (done) classes.push('is-done');
    return `<div class="${classes.join(' ')}" role="listitem" data-id="${exercise.id}">
      <button class="ex-card" type="button" data-select="${exercise.id}" aria-current="${current ? 'true' : 'false'}" ${locked ? 'aria-disabled="true"' : ''}>
        <span class="ex-thumb"><img src="${exercise.thumb}" alt="" width="180" height="180" loading="lazy"><span class="ex-check" aria-hidden="true">✓</span></span>
        <span class="ex-info">
          <span class="ex-name">${escapeHtml(exercise.name)}</span>
          <span class="ex-muscle">${escapeHtml(categoryLabel(exercise, t))} · ${escapeHtml(exercise.target)}</span>
        </span>
        <span class="ex-play" aria-hidden="true">▶</span>
      </button>
      <button class="ex-detail" type="button" data-detail="${exercise.id}" aria-label="${escapeHtml(t('library.details', { name: exercise.name }))}">i</button>
    </div>`;
  }).join('');
}

export function fillDetail(exercise, { t, lang, animate = true }) {
  if (!exercise) return;
  const title = $('detailTitle');
  const meta = $('detailMeta');
  const target = $('detailTarget');
  const equipment = $('detailEquipment');
  const secondary = $('detailSecondary');
  const gif = $('detailGif');
  const steps = $('detailSteps');
  if (title) title.textContent = exercise.name;
  if (meta) meta.textContent = `${categoryLabel(exercise, t)} · ${exercise.target}`;
  if (target) target.textContent = exercise.target || '—';
  if (equipment) equipment.textContent = lang === 'it' ? 'Corpo libero' : 'Body weight';
  if (secondary) secondary.textContent = (exercise.secondaryMuscles || []).join(', ') || '—';
  if (gif) {
    gif.src = animate ? exercise.gif : exercise.thumb;
    gif.alt = exercise.name;
  }
  if (steps) {
    const list = stepsFor(exercise, lang);
    steps.innerHTML = list.map((step) => `<li>${escapeHtml(step)}</li>`).join('');
  }
  const use = $('detailUse');
  if (use) use.dataset.id = exercise.id;
}

export function renderStatsPills(profile, t) {
  const sessions = $('statSessions');
  const minutes = $('statMinutes');
  const count = profile?.history?.sessions || 0;
  const mins = Math.round((profile?.history?.totalSec || 0) / 60);
  if (sessions) {
    sessions.hidden = count <= 0;
    sessions.textContent = t('stats.sessions', { n: count });
  }
  if (minutes) {
    minutes.hidden = count <= 0;
    minutes.textContent = t('stats.minutes', { n: mins });
  }
}

export function formatMinutes(seconds) {
  return Math.max(1, Math.round((Number(seconds) || 0) / 60));
}
