/** ui.js — rendering dell'interfaccia di Orto Magico. */

import { SEEDS, UPGRADES, ACHIEVEMENTS, MODES, SEASONS, WEATHER, SPIRITS, findSeed, findUpgrade } from './config.js';
import { albumEntries } from './progress.js';
import { CHAPTERS, STORY_TITLE, currentChapter, chapterProgress, isStoryComplete, normalizeStory } from './story.js';
import { isSeedUnlocked, seedLockReason } from './garden.js';
import { modeBrief, dailySeed } from './modes.js';

const $ = (id) => document.getElementById(id);
const fmt = (number) => (Number(number) || 0).toLocaleString('it-IT');

const sigs = {};
function changed(key, value) {
  if (sigs[key] === value) return false;
  sigs[key] = value;
  return true;
}

let currentState = null;
let currentHandlers = null;
let pickerPlot = null;

const artFor = (seed) => `assets/generated/plants/${seed.id}.webp`;
const spiritArt = (id) => `assets/generated/spirits/${id}.webp`;

export function toast(message, ms = 2200) {
  const node = $('toasts');
  if (!node) return;
  const item = document.createElement('div');
  item.className = 'toast show';
  item.textContent = message;
  node.appendChild(item);
  setTimeout(() => { item.classList.remove('show'); setTimeout(() => item.remove(), 300); }, ms);
}

export function showOverlay(id, visible) {
  const node = $(id);
  if (node) node.classList.toggle('hidden', !visible);
}

export function showTab(name) {
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('on', tab.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('on', panel.id === 'panel-' + name));
}

/** Applica le immagini di sfondo e gli effetti meteo. */
function paintMood(state, env) {
  document.body.dataset.season = env.seasonId;
  document.body.dataset.weather = env.weatherId;
  document.documentElement.style.setProperty('--season-accent', env.season.color);
  document.documentElement.style.setProperty('--season-name', env.season.name);
}

export function renderHeader(state, env) {
  $('hudCoins').textContent = fmt(state.coins);
  $('hudGems').textContent = fmt(state.gems);
  $('hudLevel').textContent = String(state.level);
  $('hudSeason').textContent = env.season.emoji + ' ' + env.season.name;
  $('hudWeather').textContent = env.weather.emoji;
  $('hudMode').textContent = MODES.find((mode) => mode.id === state.mode).name;
  $('hudXpBar').style.width = Math.min(100, (state.xp / state.xpNext) * 100) + '%';
  $('hudStreak').textContent = '🔥 ' + (state.streak?.count || 0);
  const story = normalizeStory(state.story);
  const complete = isStoryComplete(state);
  $('hudChapter').textContent = complete ? '📜 ✓' : `📜 ${Math.min(story.chapter + 1, CHAPTERS.length)}`;
  $('hudChapter').title = complete ? 'La trama è conclusa' : 'Capitolo ' + CHAPTERS[Math.min(story.chapter, CHAPTERS.length - 1)].numeral;
  $('soundToggle').textContent = state.sound === false ? '🔇' : '🔊';
  $('hapticsBtn').textContent = state.haptics === false ? '📴' : '📳';
}

export function buildSelectors(state, env, handlers) {
  const modeHolder = $('modeRow');
  modeHolder.innerHTML = MODES.map((mode) => `<button class="pill ${mode.id === state.mode ? 'on' : ''}" data-mode="${mode.id}" title="${mode.desc}">${mode.emoji} ${mode.name}</button>`).join('');
  modeHolder.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => handlers.onMode(button.dataset.mode)));

  const seasonHolder = $('seasonRow');
  seasonHolder.innerHTML = SEASONS.map((season) => `<button class="pill ${season.id === env.seasonId ? 'on' : ''}" data-season="${season.id}" title="Crescita ×${season.growth} · acqua ×${season.water}">${season.emoji} ${season.name}</button>`).join('');
  seasonHolder.querySelectorAll('[data-season]').forEach((button) => button.addEventListener('click', () => handlers.onSeason(button.dataset.season)));

  const weatherHolder = $('weatherRow');
  weatherHolder.innerHTML = WEATHER.map((weather) => `<button class="pill ${weather.id === env.weatherId ? 'on' : ''}" data-weather="${weather.id}" title="Crescita ×${weather.growth} · acqua ×${weather.waterUse}">${weather.emoji} ${weather.name}</button>`).join('');
  weatherHolder.querySelectorAll('[data-weather]').forEach((button) => button.addEventListener('click', () => handlers.onWeather(button.dataset.weather)));

  const spiritHolder = $('spiritRow');
  spiritHolder.innerHTML = SPIRITS.map((spirit) => `<button class="pill ${(state.spirits || []).includes(spirit.id) ? 'on' : ''}" data-spirit="${spirit.id}" title="${spirit.desc}">${spirit.emoji} ${spirit.name}</button>`).join('');
  spiritHolder.querySelectorAll('[data-spirit]').forEach((button) => button.addEventListener('click', () => handlers.onSpirit(button.dataset.spirit)));
}

/* ── sfide ─────────────────────────────────────────────────────────────── */

export function renderChallenge(state, view = {}) {
  const panel = $('challengePanel');
  const brief = modeBrief(state.mode);
  panel.classList.toggle('hidden', !brief);
  if (!brief) return;
  const button = $('challengeBtn');
  const bar = $('timeBar');
  const session = view.sessionHarvests || 0;
  const reward = brief.reward ? ` · +${brief.reward.coins}🪙 ${brief.reward.gems ? '+ ' + brief.reward.gems + '💎' : ''}` : '';

  if (state.mode === 'time') {
    const duration = view.duration || 60;
    $('challengeTitle').textContent = '⏱️ Sfida 60 secondi';
    $('challengeText').textContent = `${session}/${brief.goal} raccolti · ${Math.max(0, Math.ceil(view.timeLeft ?? duration))}s${reward}`;
    bar.style.width = Math.max(0, Math.min(100, ((view.timeLeft ?? duration) / duration) * 100)) + '%';
    button.classList.remove('hidden');
    button.textContent = view.timeRunning ? 'In corso…' : 'Avvia sfida';
    button.disabled = !!view.timeRunning;
  } else if (state.mode === 'daily') {
    const doneToday = String(state.challenge?.dailyDone || '') === String(dailySeed());
    $('challengeTitle').textContent = '📅 Sfida quotidiana';
    $('challengeText').textContent = doneToday
      ? `Completata oggi · serie 🔥 ${state.streak?.count || 0}`
      : `${session}/${brief.goal} raccolti oggi${reward}`;
    bar.style.width = Math.min(100, (doneToday ? 100 : (session / brief.goal) * 100)) + '%';
    button.classList.toggle('hidden', doneToday);
    button.textContent = 'Inizia giornata';
    button.disabled = false;
  } else {
    const mutants = view.sessionMutants || 0;
    $('challengeTitle').textContent = '🏡 Serra mutanti';
    $('challengeText').textContent = `${mutants}/${brief.goal} frutti mutanti${reward}`;
    bar.style.width = Math.min(100, (mutants / brief.goal) * 100) + '%';
    button.classList.add('hidden');
  }
}

/* ── orto ──────────────────────────────────────────────────────────────── */

function emptyPlotMarkup(index) {
  return `<div class="plot empty" data-plot="${index}">
    <div class="plot-emoji">🕳️</div>
    <div class="plot-name">Campo vuoto</div>
    <p class="empty-hint">La terra aspetta un seme.</p>
    <button class="btn primary" data-pick="${index}">🌱 Scegli un seme</button>
  </div>`;
}

function plantMarkup(plot, index) {
  const seed = findSeed(plot.seedId);
  return `<div class="plot" data-plot="${index}">
    <div class="plot-art">
      <span class="plot-emoji">${seed.emoji}</span>
      <img class="plant-art" src="${artFor(seed)}" alt="" loading="lazy" decoding="async">
    </div>
    <div class="plot-name">${seed.name}${seed.mutant ? ' <span class="mutant">🧬</span>' : ''}</div>
    <div class="progress"><i style="width:0%"></i></div>
    <div class="water">💧 100 / 100</div>
    <div class="ready hidden">✨ Pronta!</div>
    <div class="plot-actions">
      <button class="btn" data-water="${index}">💧 Annaffia</button>
      <button class="btn primary" data-harvest="${index}">🧺 Raccogli</button>
    </div>
  </div>`;
}

function bindArt(holder) {
  holder.querySelectorAll('img.plant-art, .seed-art img, .album-art img, .story-art img').forEach((img) => {
    const done = () => img.closest('.plot-art, .seed-art, .album-art, .story-art, .story-moment-art')?.classList.add('has-art');
    if (img.complete && img.naturalWidth) done();
    else img.addEventListener('load', done, { once: true });
    img.addEventListener('error', () => img.classList.add('no-art'), { once: true });
  });
}

export function buildGarden(state, handlers) {
  const holder = $('gardenGrid');
  holder.innerHTML = state.plots.map((plot, index) => (plot.seedId ? plantMarkup(plot, index) : emptyPlotMarkup(index))).join('');
  bindArt(holder);
  holder.querySelectorAll('[data-pick]').forEach((button) => button.addEventListener('click', () => openSeedPicker(Number(button.dataset.pick))));
  holder.querySelectorAll('[data-water]').forEach((button) => button.addEventListener('click', () => handlers.onWater(Number(button.dataset.water))));
  holder.querySelectorAll('[data-harvest]').forEach((button) => button.addEventListener('click', () => handlers.onHarvest(Number(button.dataset.harvest))));
}

export function updateGarden(state) {
  const holder = $('gardenGrid');
  state.plots.forEach((plot, index) => {
    const card = holder.children[index];
    if (!card || !plot.seedId) return;
    const seed = findSeed(plot.seedId);
    const percent = Math.min(100, (plot.progress / seed.growTime) * 100);
    const ready = plot.progress >= seed.growTime;
    const bar = card.querySelector('.progress i');
    if (bar) bar.style.width = percent + '%';
    card.classList.toggle('is-ready', ready);
    card.classList.toggle('thirsty', plot.water < seed.minWater);
    const readyLabel = card.querySelector('.ready');
    if (readyLabel) readyLabel.classList.toggle('hidden', !ready);
    const water = card.querySelector('.water');
    if (water) water.textContent = `💧 ${Math.round(plot.water)} / ${plot.maxWater}${plot.water < seed.minWater ? ' · sete!' : ''}`;
    const waterBtn = card.querySelector('[data-water]');
    if (waterBtn) waterBtn.disabled = plot.water >= plot.maxWater;
    const harvestBtn = card.querySelector('[data-harvest]');
    if (harvestBtn) harvestBtn.disabled = !ready;
  });
  const anyThirsty = state.plots.some((plot) => plot.seedId && plot.water < plot.maxWater);
  const anyReady = state.plots.some((plot) => plot.seedId && plot.progress >= findSeed(plot.seedId).growTime);
  $('waterAllBtn').disabled = !anyThirsty;
  $('harvestAllBtn').disabled = !anyReady;
  $('newPlotBtn').disabled = state.plots.length >= state.maxPlots || state.coins < state.nextPlotCost;
  $('newPlotBtn').textContent = `➕ Campo ${fmt(state.nextPlotCost)}🪙`;
  const empty = state.plots.filter((plot) => !plot.seedId).length;
  $('gardenHint').textContent = state.plots.length >= state.maxPlots
    ? 'Ogni filare è coltivato. Ora conta la cura.'
    : empty
      ? `${empty} ${empty === 1 ? 'filare libero' : 'filari liberi'} · i semi costano monete, la cura è gratis.`
      : 'L’acqua al momento giusto fa crescere tutto più in fretta.';
}

/* ── scelta del seme ───────────────────────────────────────────────────── */

export function openSeedPicker(index) {
  if (!currentState) return;
  pickerPlot = index;
  const grid = $('seedGrid');
  grid.innerHTML = Object.values(SEEDS).map((seed) => {
    const locked = !isSeedUnlocked(currentState, seed.id);
    const affordable = currentState.coins >= seed.cost;
    const reason = seedLockReason(currentState, seed.id);
    const note = locked ? '🔒 ' + reason : !affordable ? 'Monete insufficienti' : seed.mutant ? '🧬 mutante' : 'pronto';
    return `<button class="seed-card ${locked ? 'locked' : ''} ${!locked && !affordable ? 'poor' : ''}" data-seed="${seed.id}" ${locked ? 'disabled' : ''}>
      <span class="seed-art"><span>${seed.emoji}</span><img src="${artFor(seed)}" alt="" loading="lazy" decoding="async"></span>
      <b>${seed.name}</b>
      <small>${seed.cost}🪙 · ${seed.growTime}s</small>
      <small class="seed-note">${note}</small>
    </button>`;
  }).join('');
  bindArt(grid);
  grid.querySelectorAll('[data-seed]').forEach((button) => button.addEventListener('click', () => {
    const seedId = button.dataset.seed;
    showOverlay('seedOverlay', false);
    currentHandlers?.onPlant(pickerPlot, seedId);
  }));
  $('seedPickHint').textContent = seedPickerLabel(index);
  showOverlay('seedOverlay', true);
}

function seedPickerLabel(index) {
  const plot = currentState?.plots?.[index];
  return plot && !plot.seedId ? `Campo ${index + 1} · ${currentState.coins}🪙 disponibili` : 'Campo non disponibile';
}

/* ── negozio / obiettivi / album ──────────────────────────────────────── */

export function buildShop(state) {
  const holder = $('shopSection');
  holder.innerHTML = '<div class="shop-section"><h2>🛒 Potenziamenti</h2><p class="section-hint">Sblocchi permanenti: restano anche dopo la storia.</p>' +
    [1, 2, 3].map((tier) => `<div class="tier"><h3>Livello ${tier}</h3><div class="card-list">` +
      UPGRADES.filter((item) => item.tier === tier).map((item) => {
        const owned = state.upgrades.includes(item.id);
        const locked = tier > 1 && state.level < tier * 3;
        return `<button class="card ${owned ? 'owned' : ''} ${locked ? 'locked' : ''}" data-upgrade="${item.id}">
          <span class="card-emoji">${item.emoji}</span><b>${item.name}</b><small>${item.desc}</small><small>${item.cost}🪙 ${item.gems ? '· ' + item.gems + '💎' : ''}</small>
          <span class="card-state">${owned ? '✓ attivo' : locked ? `🔒 livello ${tier * 3}` : ''}</span></button>`;
      }).join('') + '</div></div>').join('') + '</div>';
  holder.querySelectorAll('[data-upgrade]').forEach((button) => button.addEventListener('click', () => currentHandlers?.onUpgrade(button.dataset.upgrade)));
}

export function updateShop(state) {
  $('shopSection').querySelectorAll('[data-upgrade]').forEach((button) => {
    const item = findUpgrade(button.dataset.upgrade);
    if (!item) return;
    const owned = state.upgrades.includes(item.id);
    const locked = item.tier > 1 && state.level < item.tier * 3;
    const affordable = state.coins >= item.cost && state.gems >= item.gems;
    button.classList.toggle('owned', owned);
    button.classList.toggle('locked', locked || (!affordable && !owned));
    button.disabled = owned || locked;
  });
}

export function buildGoals(state) {
  $('goalsSection').innerHTML = '<div class="goals-section"><h2>🏅 Obiettivi</h2><p class="section-hint">Traguardi permanenti dell’orto: si riscattano una volta sola.</p>' + ACHIEVEMENTS.map((achievement) => {
    const value = state[achievement.field] || 0;
    const percent = Math.min(100, (value / achievement.goal) * 100);
    const claimed = !!state.achievements[achievement.id];
    return `<div class="goal" data-goal="${achievement.id}"><b>${achievement.emoji} ${achievement.name}</b> — ${achievement.desc}
      <div class="goal-line"><span data-goal-value>${fmt(value)} / ${fmt(achievement.goal)}</span> · +${fmt(achievement.coins)}🪙 ${achievement.gems ? '+ ' + achievement.gems + '💎' : ''}</div>
      <div class="bar"><i data-goal-bar style="width:${percent}%"></i></div>
      ${claimed ? '<small>✓ ottenuto</small>' : value >= achievement.goal ? `<button class="btn small" data-claim="${achievement.id}">Riscatta</button>` : ''}</div>`;
  }).join('') + '</div>';
  $('goalsSection').querySelectorAll('[data-claim]').forEach((button) => button.addEventListener('click', () => currentHandlers?.onClaim(button.dataset.claim)));
}

export function updateGoals(state) {
  ACHIEVEMENTS.forEach((achievement) => {
    const node = $('goalsSection').querySelector(`[data-goal="${achievement.id}"]`);
    if (!node) return;
    const value = state[achievement.field] || 0;
    const bar = node.querySelector('[data-goal-bar]');
    const label = node.querySelector('[data-goal-value]');
    if (bar) bar.style.width = Math.min(100, (value / achievement.goal) * 100) + '%';
    if (label) label.textContent = `${fmt(value)} / ${fmt(achievement.goal)}`;
  });
}

export function buildAlbum(state) {
  $('albumSection').innerHTML = '<div class="album-section"><h2>📖 Album botanico</h2><p class="section-hint">17 varietà, 17 storie. Le immagini crescono con te.</p><div class="album-grid">' +
    albumEntries(state).map((entry) => `<div class="album-item ${entry.count ? '' : 'locked'}" data-album="${entry.id}">
      <div class="album-art"><span class="emoji">${entry.emoji}</span><img src="assets/generated/plants/${entry.id}.webp" alt="" loading="lazy" decoding="async"></div>
      <b>${entry.name}</b><small data-album-count>${entry.count ? entry.count + ' raccolti' : 'non scoperto'}</small><small>${entry.story}</small></div>`).join('') +
    '</div></div>';
  bindArt($('albumSection'));
}

export function updateAlbum(state) {
  $('albumSection').querySelectorAll('[data-album]').forEach((node) => {
    const count = state.collection?.[node.dataset.album] || 0;
    const label = node.querySelector('[data-album-count]');
    if (label) label.textContent = count ? count + ' raccolti' : 'non scoperto';
  });
}

/* ── storia ───────────────────────────────────────────────────────────── */

function chapterCardMarkup(state, chapter, progress) {
  const story = normalizeStory(state.story);
  const chosen = (chapter.choices || []).find((item) => item.id === story.choices[chapter.id]);
  return `<article class="story-card">
    <div class="story-art"><span class="plot-emoji">${chapter.emoji}</span><img src="${spiritArt(chapter.spirit)}" alt="" loading="lazy" decoding="async"></div>
    <div class="story-body">
      <p class="eyebrow">CAPITOLO ${chapter.numeral}</p>
      <h3>${chapter.title}</h3>
      ${chapter.text.map((line) => `<p>${line}</p>`).join('')}
      <div class="story-objectives">${progress.objectives.map((objective) => `<div class="story-objective ${objective.done ? 'done' : ''}" data-objective="${objective.stat}"><span class="story-mark">${objective.done ? '✓' : '•'}</span> ${objective.label}<span data-objective-value>${fmt(Math.min(objective.value, objective.goal))} / ${fmt(objective.goal)}</span></div>`).join('')}</div>
      <div class="story-reward">Ricompensa: +${fmt(chapter.reward.coins)}🪙 ${chapter.reward.gems ? '+ ' + chapter.reward.gems + '💎' : ''}</div>
      ${chosen ? `<div class="story-chosen">Dono scelto: <b>${chosen.label}</b> — ${chosen.blessing}</div>` : progress.ready ? `<div class="choice-list">${chapter.choices.map((choice) => `<button class="choice" data-story="${chapter.id}" data-choice="${choice.id}"><b>${choice.label}</b><small>${choice.desc}</small><em>${choice.blessing}</em></button>`).join('')}</div>` : '<p class="story-wait">Completa gli obiettivi per sbloccare la scelta.</p>'}
    </div>
  </article>`;
}

function journalMarkup(state) {
  const story = normalizeStory(state.story);
  if (!story.completed.length) return '';
  return `<div class="story-journal"><h3>📓 Diario</h3>${story.completed.map((id) => {
    const chapter = CHAPTERS.find((item) => item.id === id);
    if (!chapter) return '';
    const choice = (chapter.choices || []).find((item) => item.id === story.choices[id]);
    return `<div class="journal-row"><span>${chapter.numeral}</span><div><b>${chapter.title}</b><small>${choice ? choice.label + ' · ' + choice.blessing : 'concluso'}</small></div></div>`;
  }).join('')}</div>`;
}

export function buildStory(state) {
  const holder = $('storySection');
  const story = normalizeStory(state.story);
  const complete = isStoryComplete(state);
  const chapter = currentChapter(state);
  const progress = chapter ? chapterProgress(state, chapter) : null;
  holder.innerHTML = `<div class="story-head">
      <div><p class="eyebrow">LA TRAMA</p><h2>${STORY_TITLE}</h2><p class="section-hint">Sei spiriti, quattro stagioni, un Cuore da risvegliare.</p></div>
      <span class="story-count">${story.completed.length}/${CHAPTERS.length}</span>
    </div>
    ${complete || !chapter ? `<article class="story-card ending"><div class="story-body"><p class="eyebrow">EPILOGO</p><h3>Il Cuore batte ancora</h3><p>L’orto non finisce qui: resta tuo, con i doni che hai scelto e ogni seme che pianterai ancora.</p><div class="story-reward">Grazie per aver giocato la storia completa.</div></div></article>` : chapterCardMarkup(state, chapter, progress)}
    ${journalMarkup(state)}`;
  bindArt(holder);
  holder.querySelectorAll('[data-story]').forEach((button) => button.addEventListener('click', () => currentHandlers?.onStory(button.dataset.story, button.dataset.choice)));
  $('storyDot').classList.toggle('on', !!progress?.ready);
}

export function updateStory(state) {
  const chapter = currentChapter(state);
  if (!chapter) return;
  const progress = chapterProgress(state, chapter);
  $('storySection').querySelectorAll('[data-objective]').forEach((node, index) => {
    const objective = progress.objectives[index];
    if (!objective) return;
    node.classList.toggle('done', objective.done);
    const mark = node.querySelector('.story-mark');
    if (mark) mark.textContent = objective.done ? '✓' : '•';
    const value = node.querySelector('[data-objective-value]');
    if (value) value.textContent = `${fmt(Math.min(objective.value, objective.goal))} / ${fmt(objective.goal)}`;
  });
}

/* ── momento narrativo (overlay) ──────────────────────────────────────── */

export function showStoryMoment(state) {
  const chapter = currentChapter(state);
  if (!chapter) return false;
  const art = $('storyMomentArt');
  const artHolder = art.closest('.story-moment-art');
  artHolder?.classList.remove('has-art');
  art.classList.remove('no-art');
  art.onload = () => artHolder?.classList.add('has-art');
  art.onerror = () => art.classList.add('no-art');
  art.src = spiritArt(chapter.spirit);
  $('storyMomentChapter').textContent = 'CAPITOLO ' + chapter.numeral;
  $('storyMomentTitle').textContent = chapter.title;
  $('storyMomentText').innerHTML = chapter.text.map((line) => `<p>${line}</p>`).join('');
  $('storyMomentChoices').innerHTML = (chapter.choices || []).map((choice) => `<button class="choice" data-story="${chapter.id}" data-choice="${choice.id}"><b>${choice.label}</b><small>${choice.desc}</small><em>${choice.blessing}</em></button>`).join('');
  $('storyMomentChoices').querySelectorAll('[data-story]').forEach((button) => button.addEventListener('click', () => {
    showOverlay('storyOverlay', false);
    currentHandlers?.onStory(button.dataset.story, button.dataset.choice);
  }));
  showOverlay('storyOverlay', true);
  return true;
}

/* ── render completo ──────────────────────────────────────────────────── */

export function renderAll(state, env, handlers, view = {}) {
  currentState = state;
  currentHandlers = handlers;
  paintMood(state, env);
  renderHeader(state, env);

  const selectorsKey = `${state.mode}|${env.seasonId}|${env.weatherId}|${state.spirits.join(',')}`;
  if (changed('selectors', selectorsKey)) buildSelectors(state, env, handlers);

  renderChallenge(state, view);

  const gardenKey = state.plots.map((plot) => plot.seedId || '-').join(',');
  if (changed('garden', gardenKey)) buildGarden(state, handlers);
  updateGarden(state);

  if (changed('shop', `${state.upgrades.join(',')}|${state.level}`)) buildShop(state);
  updateShop(state);

  const claimable = ACHIEVEMENTS.filter((item) => !state.achievements[item.id] && (state[item.field] || 0) >= item.goal).map((item) => item.id).join(',');
  if (changed('goals', `${Object.keys(state.achievements).join(',')}|${claimable}`)) buildGoals(state);
  updateGoals(state);

  const discovered = Object.keys(state.collection || {}).sort().join(',');
  if (changed('album', discovered)) buildAlbum(state);
  updateAlbum(state);

  const storyKey = `${normalizeStory(state.story).chapter}|${normalizeStory(state.story).completed.join(',')}|${normalizeStory(state.story).choices ? Object.keys(normalizeStory(state.story).choices).join(',') : ''}|${chapterReadyKey(state)}`;
  if (changed('story', storyKey)) buildStory(state);
  updateStory(state);
}

function chapterReadyKey(state) {
  const chapter = currentChapter(state);
  if (!chapter) return 'end';
  return chapterProgress(state, chapter).ready ? 'ready' : 'wait';
}
