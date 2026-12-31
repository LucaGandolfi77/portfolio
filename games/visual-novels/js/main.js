/* Visual Novels — hub, reader, director, saves and PWA glue. */
import { STORIES, STORY_BY_ID } from './stories/index.js';
import {
  createState, enter, next as engineNext, choose as engineChoose,
  restore as engineRestore, serialize
} from './engine.js';
import { createStage } from './stage.js';
import { createAudio } from './audio.js';
import { initLang, setLang, getLang, t, tr, applyStatic, onLanguageChange } from './i18n.js';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'pf.visualNovels.v1';
const params = new URLSearchParams(location.search);
const audio = createAudio();

let profile = loadProfile();
let activeStory = null;
let activeState = null;
let activeLog = [];
let activeLogKey = null;
let lastChapterKey = null;
let view = 'hub';
let panelKind = null;
let lastFocused = null;
let stage = null;
let stagePromise = null;
let stageDisabledReason = null;
let stageToken = 0;
let stageErrorShown = false;
let syncedScene = null;
let typing = null;
let typingRaf = 0;
let autoOn = false;
let autoTimer = 0;
let chapterTimer = 0;
let toastTimer = 0;
let endingSoundPending = false;

/* ------------------------------------------------------------------ storage */

function defaultProfile() {
  return {
    version: 1,
    settings: {
      textSpeed: 38,
      autoDelay: 1.8,
      volume: 0.65,
      scene3d: true,
      reduceMotion: false,
      sound: true
    },
    stories: {}
  };
}

function sanitizeSettings(raw) {
  const base = defaultProfile().settings;
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    textSpeed: Math.max(12, Math.min(70, Number.isFinite(Number(s.textSpeed)) ? Number(s.textSpeed) : base.textSpeed)),
    autoDelay: Math.max(0.6, Math.min(4, Number.isFinite(Number(s.autoDelay)) ? Number(s.autoDelay) : base.autoDelay)),
    volume: Math.max(0, Math.min(1, Number.isFinite(Number(s.volume)) ? Number(s.volume) : base.volume)),
    scene3d: s.scene3d !== false,
    reduceMotion: s.reduceMotion === true,
    sound: s.sound !== false
  };
}

function loadProfile() {
  const base = defaultProfile();
  let parsed = null;
  try { parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { parsed = null; }
  if (!parsed || typeof parsed !== 'object') return base;
  base.settings = sanitizeSettings(parsed.settings);
  if (parsed.stories && typeof parsed.stories === 'object') {
    for (const [id, sp] of Object.entries(parsed.stories)) {
      if (!sp || typeof sp !== 'object') continue;
      base.stories[id] = {
        auto: sp.auto && sp.auto.engine ? sp.auto : null,
        slots: Array.isArray(sp.slots) ? [sp.slots[0] || null, sp.slots[1] || null, sp.slots[2] || null] : [null, null, null],
        endings: Array.isArray(sp.endings) ? sp.endings.slice() : [],
        memories: Array.isArray(sp.memories) ? sp.memories.slice() : [],
        visited: Array.isArray(sp.visited) ? sp.visited.slice() : [],
        startedAt: Number(sp.startedAt) || 0,
        updatedAt: Number(sp.updatedAt) || 0
      };
    }
  }
  return base;
}

function saveProfile() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch (e) { /* storage may be full or blocked */ }
}

function getStoryProfile(id, create = false) {
  if (!profile.stories[id] && create) {
    profile.stories[id] = { auto: null, slots: [null, null, null], endings: [], memories: [], visited: [], startedAt: 0, updatedAt: 0 };
  }
  return profile.stories[id] || null;
}

function union(list, extra) {
  const set = new Set(list || []);
  (extra || []).forEach((item) => set.add(item));
  return Array.from(set);
}

/* ------------------------------------------------------------------ helpers */

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, value);
  }
  const append = (child) => {
    if (child == null || child === false) return;
    if (Array.isArray(child)) { child.forEach(append); return; }
    el.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  };
  children.forEach(append);
  return el;
}

function icon(name, className = 'vn-ico') {
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#i-' + name);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.appendChild(use);
  return svg;
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2800);
}

function confirmDialog(opts) {
  if (window.ProjectShell && typeof window.ProjectShell.confirm === 'function') return window.ProjectShell.confirm(opts);
  return Promise.resolve(window.confirm(opts.message || opts.title || ''));
}

function isSceneQueryOff() { return params.get('scene') === 'off'; }

function systemReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function effectiveReducedMotion() {
  return profile.settings.reduceMotion || systemReducedMotion();
}

function effective3d() {
  return profile.settings.scene3d && !isSceneQueryOff() && !stageDisabledReason;
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return ''; }
}

function setUrlStory(id) {
  try {
    const url = new URL(location.href);
    if (id) url.searchParams.set('story', id); else url.searchParams.delete('story');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch (e) { /* file:// or old browser */ }
}

/* ------------------------------------------------------------------ hub */

function storyPercent(story, sp) {
  if (!sp) return 0;
  if (sp.auto && sp.auto.engine && sp.auto.engine.phase === 'ending') return 100;
  const labels = Object.keys(story.labels).length || 1;
  const visited = (sp.visited || []).length;
  const pct = Math.round(Math.min(1, visited / labels) * 100);
  return Math.max(0, Math.min(100, pct));
}

function renderHub() {
  const grid = $('storyGrid');
  grid.innerHTML = '';
  const sorted = STORIES.slice().sort((a, b) => a.order - b.order);
  sorted.forEach((story) => {
    const sp = getStoryProfile(story.id);
    const pct = storyPercent(story, sp);
    const endings = sp ? sp.endings.length : 0;
    const totalEndings = Object.keys(story.endings).length;
    const hasAuto = Boolean(sp && sp.auto && sp.auto.engine && sp.auto.engine.phase !== 'ending');
    const actionLabel = hasAuto ? t('continue') : (endings > 0 ? t('playAgain') : t('open'));
    const cover = h('img', { src: story.cover, alt: '', loading: 'lazy', width: 960, height: 600 });
    const coverWrap = h('span', { class: 'vn-card__cover' },
      cover,
      h('span', { class: 'vn-card__num', text: story.number }),
      h('span', { class: 'vn-card__kind', text: tr(story.kind) })
    );
    const progress = h('span', { class: 'vn-card__bar' }, h('span', { style: { width: pct + '%' }, class: 'vn-card__fill' }));
    const body = h('span', { class: 'vn-card__body' },
      h('span', { class: 'vn-card__titles' },
        h('strong', { class: 'vn-card__title', text: tr(story.title) }),
        h('span', { class: 'vn-card__subtitle', text: tr(story.subtitle) })
      ),
      h('span', { class: 'vn-card__blurb', text: tr(story.blurb) }),
      h('span', { class: 'vn-card__meta' },
        h('span', { class: 'vn-card__dur', text: tr(story.duration) }),
        h('span', { class: 'vn-dot vn-card__d1', text: '·' }),
        h('span', { class: 'vn-card__prog', text: t('progress', { n: pct }) }),
        h('span', { class: 'vn-dot vn-card__d2', text: '·' }),
        h('span', { class: 'vn-card__end', text: t('endings', { n: endings, total: totalEndings }) })
      ),
      progress
    );
    const foot = h('span', { class: 'vn-card__foot' },
      h('span', { class: 'vn-card__action', text: actionLabel }),
      icon('chevron', 'vn-ico vn-card__arrow')
    );
    const btn = h('button', { type: 'button', class: 'vn-card', dataset: { story: story.id }, style: { '--story-accent': story.accent }, onclick: () => openStory(story.id) },
      coverWrap, body, foot
    );
    const item = h('div', { class: 'vn-cardwrap', role: 'listitem' }, btn);
    grid.appendChild(item);
  });
  document.title = 'Visual Novels — Teatro 3D';
}

/* ------------------------------------------------------------------ stage */

async function ensureStage() {
  if (stage && stage.enabled) return stage;
  if (stagePromise) return stagePromise;
  stagePromise = (async () => {
    try {
      const instance = await createStage($('stageCanvas'), { reducedMotion: effectiveReducedMotion() });
      if (!instance.enabled) { stageDisabledReason = 'webgl'; return null; }
      stage = instance;
      return stage;
    } catch (error) {
      console.warn('[VN] stage init failed', error);
      stageDisabledReason = 'webgl';
      return null;
    }
  })();
  return stagePromise;
}

function currentSpeaker() {
  if (!activeState || !activeState.view || activeState.view.kind !== 'say') return null;
  return activeState.view.who || null;
}

function showFallback() {
  const shell = $('stageShell');
  shell.dataset.scene3d = 'off';
  $('stageCanvas').hidden = true;
  $('stageFallback').hidden = false;
  $('stageFallback').src = activeStory ? activeStory.cover : '';
  $('stageFallback').alt = activeStory ? tr(activeStory.title) : '';
  $('stageOffBadge').hidden = false;
  $('stageOffBadge').querySelector('span').textContent = t(stageDisabledReason ? 'stageError' : 'sceneOffLabel');
  if (stage) stage.pause();
  syncedScene = null;
}

async function applyStage(force = false) {
  if (!activeStory || !activeState) return;
  const shell = $('stageShell');
  if (!effective3d()) {
    showFallback();
    return;
  }
  if (!force && stage && stage.enabled && stage.sceneId === activeState.scene && shell.dataset.scene3d === 'on') {
    stage.updateCast(activeState.stage || {});
    stage.setSpeaker(typing && !typing.done ? typing.who : null);
    return;
  }
  const token = ++stageToken;
  const s = await ensureStage();
  if (token !== stageToken) return;
  if (!s) {
    showFallback();
    if (!stageErrorShown) { stageErrorShown = true; toast(t('stageError')); }
    return;
  }
  shell.dataset.scene3d = 'on';
  $('stageCanvas').hidden = false;
  $('stageFallback').hidden = true;
  $('stageOffBadge').hidden = true;
  s.setReducedMotion(effectiveReducedMotion());
  s.resume();
  if (force || s.sceneId !== activeState.scene) {
    $('stageLoading').hidden = false;
    const ok = await s.setScene(activeState.scene);
    if (token !== stageToken) return;
    $('stageLoading').hidden = true;
    if (!ok) {
      stageDisabledReason = 'missing';
      showFallback();
      return;
    }
  }
  s.updateCast(activeState.stage || {});
  s.setSpeaker(typing && !typing.done ? typing.who : null);
  syncedScene = activeState.scene;
}

/* ------------------------------------------------------------------ typewriter */

function cancelTyping() {
  if (typingRaf) cancelAnimationFrame(typingRaf);
  typingRaf = 0;
  if (typing) typing.done = true;
}

function showHint(visible) {
  $('dialogueHint').hidden = !visible;
}

function finishTyping() {
  if (!typing) return;
  cancelAnimationFrame(typingRaf);
  typingRaf = 0;
  typing.pos = typing.full.length;
  typing.done = true;
  $('dialogueText').textContent = typing.full;
  $('typeCaret').hidden = true;
  $('dialogueBox').classList.remove('is-typing');
  showHint(true);
  if (stage) stage.setSpeaker(null);
  scheduleAuto();
}

function typeTick(now) {
  if (!typing || typing.done) { typingRaf = 0; return; }
  const dt = Math.min(0.12, Math.max(0.001, (now - typing.last) / 1000));
  typing.last = now;
  if (typing.pause > 0) {
    typing.pause -= dt;
    typingRaf = requestAnimationFrame(typeTick);
    return;
  }
  const speed = profile.settings.textSpeed || 38;
  typing.acc += dt * speed;
  let changed = false;
  while (typing.acc >= 1 && typing.pos < typing.full.length) {
    typing.acc -= 1;
    const ch = typing.full[typing.pos];
    typing.pos += 1;
    changed = true;
    if ('.,;:!?…—'.includes(ch)) {
      typing.pause = ch === '.' || ch === '!' || ch === '?' || ch === '…' ? 0.2 : 0.09;
      break;
    }
  }
  if (changed) $('dialogueText').textContent = typing.full.slice(0, typing.pos);
  if (typing.pos >= typing.full.length) { finishTyping(); return; }
  typingRaf = requestAnimationFrame(typeTick);
}

function startTyping(v) {
  cancelTyping();
  clearTimeout(autoTimer);
  const text = tr(v.text);
  const box = $('dialogueText');
  const isNarration = !v.who;
  $('dialogueBox').classList.toggle('is-narration', isNarration);
  $('speakerName').hidden = isNarration;
  if (!isNarration) {
    const character = activeStory.characters[v.who];
    const name = tr(character.name);
    const color = character.color || '#d9b46a';
    $('speakerText').textContent = name;
    $('speakerName').style.setProperty('--speaker-color', color);
    $('speakerDot').style.background = color;
    $('speakerName').style.color = color;
  }
  if (effectiveReducedMotion()) {
    box.textContent = text;
    typing = { full: text, pos: text.length, done: true, who: v.who, acc: 0, pause: 0, last: performance.now() };
    $('typeCaret').hidden = true;
    $('dialogueBox').classList.remove('is-typing');
    showHint(true);
    if (stage) stage.setSpeaker(null);
    scheduleAuto();
    return;
  }
  box.textContent = '';
  typing = { full: text, pos: 0, done: false, who: v.who, acc: 0, pause: 0, last: performance.now() };
  $('typeCaret').hidden = false;
  $('dialogueBox').classList.add('is-typing');
  showHint(false);
  if (stage) stage.setSpeaker(v.who || null);
  typingRaf = requestAnimationFrame(typeTick);
}

/* ------------------------------------------------------------------ auto */

function clearAutoTimer() {
  clearTimeout(autoTimer);
  autoTimer = 0;
}

function updateAutoButton() {
  const btn = $('autoBtn');
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(autoOn));
  btn.querySelector('span').textContent = t(autoOn ? 'autoOn' : 'autoOff');
  btn.classList.toggle('is-on', autoOn);
}

function toggleAuto(force) {
  autoOn = typeof force === 'boolean' ? force : !autoOn;
  clearAutoTimer();
  updateAutoButton();
  if (autoOn) {
    if (typing && !typing.done) {
      // wait for finishTyping to schedule
    } else if (activeState && activeState.phase === 'say') {
      scheduleAuto();
    }
  }
}

function scheduleAuto() {
  clearAutoTimer();
  if (!autoOn || !activeState || activeState.phase !== 'say' || panelKind) return;
  autoTimer = setTimeout(() => {
    if (!autoOn || panelKind || !activeState || activeState.phase !== 'say') return;
    if (typing && !typing.done) return;
    advanceStory();
  }, Math.max(400, profile.settings.autoDelay * 1000));
}

/* ------------------------------------------------------------------ story events */

function handleEvent(ev) {
  if (!ev) return;
  if (ev.type === 'memory') {
    const meta = activeStory.memories[ev.id];
    if (meta) toast(t('memoryUnlocked', { title: tr(meta.title) }));
    audio.sfx('memory');
  } else if (ev.type === 'sfx') {
    audio.sfx(ev.name);
  } else if (ev.type === 'effect') {
    if (ev.name === 'phone') audio.sfx('phone');
    else if (ev.name === 'shake') { audio.sfx('brake'); if (stage) stage.triggerEffect('shake'); }
    else if (ev.name === 'flash') { if (stage) stage.triggerEffect('flash'); }
  }
}

function logSay(view) {
  if (!activeState) return;
  const key = activeState.label + ':' + activeState.index;
  if (activeLogKey === key) return;
  activeLogKey = key;
  activeLog.push({ who: view.who || null, text: view.text });
  if (activeLog.length > 80) activeLog = activeLog.slice(-80);
}

function persistAuto() {
  if (!activeStory || !activeState) return;
  const sp = getStoryProfile(activeStory.id, true);
  sp.auto = {
    engine: serialize(activeState),
    log: activeLog.slice(-60),
    updatedAt: Date.now()
  };
  sp.memories = union(sp.memories, activeState.memories);
  sp.updatedAt = Date.now();
  saveProfile();
}

function processTransition(result, { animate = true } = {}) {
  if (!result) return;
  const prevScene = activeState ? activeState.scene : null;
  activeState = result;
  const sp = getStoryProfile(activeStory.id, true);
  sp.visited = union(sp.visited, [activeState.label]);
  sp.memories = union(sp.memories, activeState.memories);
  const events = activeState.events || [];
  events.forEach(handleEvent);
  persistAuto();
  renderState({ animate, sceneChanged: prevScene !== activeState.scene });
}

/* ------------------------------------------------------------------ render reader */

function updateReaderChrome() {
  if (!activeStory) return;
  const story = activeStory;
  $('readerStoryNum').textContent = 'VOL. ' + story.number + ' · ' + tr(story.kind);
  $('readerStoryTitle').textContent = tr(story.title);
  const chapter = activeState && activeState.chapter;
  $('readerChapter').textContent = chapter ? tr(chapter.title) : tr(story.subtitle);
  const sp = getStoryProfile(story.id);
  const memories = new Set([...(sp && sp.memories ? sp.memories : []), ...(activeState ? activeState.memories : [])]);
  $('journalCount').textContent = String(memories.size);
  $('readerBack').setAttribute('aria-label', t('readerBack'));
  document.title = tr(story.title) + ' — Visual Novels';
}

function flashChapter(chapter) {
  const card = $('chapterCard');
  $('chapterCardNum').textContent = t('chapterLabel', { n: String(chapter.num).padStart(2, '0') });
  $('chapterCardTitle').textContent = tr(chapter.title);
  card.classList.remove('is-visible');
  void card.offsetWidth;
  card.classList.add('is-visible');
  clearTimeout(chapterTimer);
  chapterTimer = setTimeout(() => card.classList.remove('is-visible'), 2400);
}

function renderChoices(viewData) {
  const box = $('choiceBox');
  box.innerHTML = '';
  const options = viewData.options || [];
  if (viewData.prompt) {
    box.appendChild(h('p', { class: 'vn-choice-prompt', text: tr(viewData.prompt) }));
  }
  const list = h('div', { class: 'vn-choice-list' });
  options.forEach((option, index) => {
    const locked = Boolean(option.locked);
    const lockText = option.lockText ? tr(option.lockText) : t('choiceLockHint');
    const label = h('span', { class: 'vn-choice-label', text: tr(option.text) });
    const btn = h('button', {
      type: 'button',
      class: 'vn-choice' + (locked ? ' is-locked' : ''),
      dataset: { option: String(index) },
      disabled: locked || false,
      onclick: (event) => { event.stopPropagation(); if (!locked) handleChoice(index); }
    },
    h('span', { class: 'vn-choice-key', text: String(index + 1) }),
    label,
    locked ? h('span', { class: 'vn-choice-lock' }, icon('lock', 'vn-ico'), h('span', { text: lockText })) : icon('chevron', 'vn-ico vn-choice-arrow')
    );
    if (locked) btn.title = lockText;
    list.appendChild(btn);
  });
  box.appendChild(list);
  box.hidden = false;
  $('dialogueBox').hidden = true;
}

function renderEnding(animate) {
  const viewData = activeState.view;
  const endingId = viewData.ending;
  const meta = viewData.meta || { title: { it: endingId, en: endingId }, text: { it: '', en: '' } };
  const sp = getStoryProfile(activeStory.id, true);
  const isNew = !sp.endings.includes(endingId);
  if (isNew) {
    sp.endings.push(endingId);
    sp.memories = union(sp.memories, activeState.memories);
    saveProfile();
    if (animate) {
      toast(t('endingUnlocked', { title: tr(meta.title) }));
      audio.sfx('memory');
    }
  }
  $('endingTitle').textContent = tr(meta.title);
  $('endingText').textContent = tr(meta.text);
  $('endingProgress').textContent = t('endingCount', { n: sp.endings.length, total: Object.keys(activeStory.endings).length });
  $('endingScreen').hidden = false;
  document.querySelector('.vn-dialogue-wrap').hidden = true;
  $('choiceBox').hidden = true;
  if (stage) stage.setSpeaker(null);
  updateReaderChrome();
}

function renderState({ animate = true, sceneChanged = false } = {}) {
  if (!activeStory || !activeState) return;
  updateReaderChrome();
  const viewData = activeState.view;
  const chapter = activeState.chapter;
  if (chapter) {
    const key = String(chapter.num) + '|' + tr(chapter.title);
    if (key !== lastChapterKey) {
      lastChapterKey = key;
      if (animate) flashChapter(chapter);
    }
  }
  const endingVisible = activeState.phase === 'ending';
  $('endingScreen').hidden = !endingVisible;
  if (endingVisible) {
    renderEnding(animate);
    applyStage(false);
    return;
  }
  document.querySelector('.vn-dialogue-wrap').hidden = false;
  $('dialogueBox').hidden = activeState.phase === 'choice';
  if (activeState.phase === 'say') {
    $('choiceBox').hidden = true;
    logSay(viewData);
    startTyping(viewData);
  } else if (activeState.phase === 'choice') {
    cancelTyping();
    $('dialogueBox').classList.remove('is-typing');
    $('typeCaret').hidden = true;
    clearAutoTimer();
    renderChoices(viewData);
  } else if (activeState.phase === 'error') {
    $('dialogueBox').hidden = false;
    $('choiceBox').hidden = true;
    $('dialogueText').textContent = viewData && viewData.message ? viewData.message : '';
  }
  // Music / ambience
  const ambience = activeState.music || activeState.scene || null;
  if (ambience) audio.setAmbience(ambience);
  applyStage(sceneChanged || false);
}

/* ------------------------------------------------------------------ actions */

async function openStory(id) {
  const story = STORY_BY_ID[id];
  if (!story) return;
  closePanel(true);
  abortAuto();
  cancelTyping();
  activeStory = story;
  const sp = getStoryProfile(id, true);
  if (!sp.startedAt) sp.startedAt = Date.now();
  let restored = false;
  let state = null;
  const auto = sp.auto && sp.auto.engine ? sp.auto.engine : null;
  if (auto && auto.phase !== 'ending') {
    state = engineRestore(story, auto);
    if (state) {
      restored = true;
      activeLog = Array.isArray(sp.auto.log) ? sp.auto.log.slice(-60) : [];
    }
  }
  if (!state) {
    state = enter(story, createState(story), { silent: true });
    activeLog = [];
    restored = false;
  }
  activeState = state;
  activeLogKey = restored && state.phase === 'say' ? state.label + ':' + state.index : null;
  lastChapterKey = null;
  view = 'reader';
  document.body.classList.add('vn-in-reader');
  $('app').dataset.view = 'reader';
  $('viewHub').hidden = true;
  $('viewReader').hidden = false;
  $('endingScreen').hidden = true;
  $('choiceBox').hidden = true;
  $('dialogueBox').hidden = false;
  $('stageLoading').hidden = true;
  setUrlStory(id);
  if (restored && state.chapter) {
    // Reflect the chapter label without replaying an old flash.
    lastChapterKey = String(state.chapter.num) + '|' + tr(state.chapter.title);
    updateReaderChrome();
  }
  renderState({ animate: true, sceneChanged: true });
  persistAuto();
  audio.unlock();
  scrollReaderTop();
}

function abortAuto() {
  clearAutoTimer();
}

function backToHub() {
  if (!activeStory) return;
  persistAuto();
  cancelTyping();
  clearAutoTimer();
  closePanel(true);
  if (stage) stage.pause();
  audio.silence();
  activeStory = null;
  activeState = null;
  activeLog = [];
  activeLogKey = null;
  lastChapterKey = null;
  view = 'hub';
  document.body.classList.remove('vn-in-reader');
  $('app').dataset.view = 'hub';
  $('viewReader').hidden = true;
  $('viewHub').hidden = false;
  $('endingScreen').hidden = true;
  document.querySelector('.vn-dialogue-wrap').hidden = false;
  setUrlStory(null);
  renderHub();
  document.title = 'Visual Novels — Teatro 3D';
}

function advanceStory() {
  if (!activeStory || !activeState || activeState.phase !== 'say') return;
  clearAutoTimer();
  if (typing && !typing.done) { finishTyping(); return; }
  const result = engineNext(activeStory, activeState);
  processTransition(result);
}

function handleChoice(index) {
  if (!activeStory || !activeState || activeState.phase !== 'choice') return;
  const node = activeState.view;
  if (!node || !node.options) return;
  const option = node.options[index];
  if (!option || option.locked) return;
  const result = engineChoose(activeStory, activeState, index);
  if (!result) return;
  audio.sfx('ui');
  processTransition(result);
}

function handleDialogueClick(event) {
  if (event.target.closest('button')) return;
  if (!activeStory || !activeState) return;
  if (activeState.phase !== 'say') return;
  if (typing && !typing.done) finishTyping();
  else advanceStory();
}

function scrollReaderTop() {
  const reader = $('viewReader');
  if (reader && typeof reader.scrollTo === 'function') {
    try { reader.scrollTo({ top: 0 }); } catch (e) { reader.scrollTop = 0; }
  }
}

/* ------------------------------------------------------------------ panel */

const PANEL_TITLES = { journal: 'journalTitle', menu: 'menuTitle', settings: 'settings', backlog: 'backlog' };

function openPanel(kind) {
  if (panelKind === kind) { closePanel(); return; }
  lastFocused = document.activeElement;
  panelKind = kind;
  clearAutoTimer();
  $('panelTitle').textContent = t(PANEL_TITLES[kind] || kind);
  $('scrim').hidden = false;
  $('sidePanel').hidden = false;
  buildPanel(kind);
  setTimeout(() => {
    const focusTarget = $('panelBody').querySelector('button, input, select');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }, 30);
}

function closePanel(silent = false) {
  if (!panelKind) return;
  $('scrim').hidden = true;
  $('sidePanel').hidden = true;
  panelKind = null;
  $('panelBody').innerHTML = '';
  if (!silent && lastFocused && document.contains(lastFocused)) {
    try { lastFocused.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  lastFocused = null;
  if (!silent && activeStory && activeState && activeState.phase === 'say' && autoOn) scheduleAuto();
}

function buildPanel(kind) {
  const body = $('panelBody');
  body.innerHTML = '';
  if (kind === 'journal') buildJournal(body);
  else if (kind === 'menu') buildMenu(body);
  else if (kind === 'settings') buildSettings(body);
  else if (kind === 'backlog') buildBacklog(body);
}

function buildJournal(body) {
  if (!activeStory) return;
  const sp = getStoryProfile(activeStory.id);
  const unlocked = new Set([...(sp ? sp.memories : []), ...(activeState ? activeState.memories : [])]);
  const entries = Object.entries(activeStory.memories || {});
  if (!entries.length) {
    body.appendChild(h('p', { class: 'vn-panel__empty', text: t('journalEmpty') }));
    return;
  }
  const list = h('div', { class: 'vn-journal' });
  entries.forEach(([id, meta]) => {
    const has = unlocked.has(id);
    const card = h('article', { class: 'vn-memory' + (has ? '' : ' is-locked') },
      h('div', { class: 'vn-memory__head' },
        has ? icon('spark', 'vn-ico') : icon('lock', 'vn-ico'),
        h('strong', { text: has ? tr(meta.title) : '???' })
      ),
      h('p', { text: has ? tr(meta.text) : t('journalLocked') })
    );
    list.appendChild(card);
  });
  body.appendChild(h('p', { class: 'vn-panel__lead', text: unlocked.size ? t('journalTitle') : t('journalEmpty') }));
  body.appendChild(list);
}

function buildMenu(body) {
  const stack = h('div', { class: 'vn-menu' });
  const addAction = (key, iconName, onClick, extraClass = '') => {
    const btn = h('button', { type: 'button', class: 'vn-linebtn ' + extraClass, onclick: onClick }, icon(iconName), h('span', { text: t(key) }));
    stack.appendChild(btn);
  };
  addAction('resume', 'play', () => closePanel());
  addAction('journalTitle', 'journal', () => openPanel('journal'));
  addAction('backlog', 'book', () => openPanel('backlog'));
  addAction('settings', 'settings', () => openPanel('settings'));

  const slots = h('div', { class: 'vn-slots' });
  slots.appendChild(h('p', { class: 'vn-panel__subhead', text: t('saveSlots') }));
  const sp = activeStory ? getStoryProfile(activeStory.id) : null;
  for (let i = 0; i < 3; i += 1) {
    const slot = sp && sp.slots ? sp.slots[i] : null;
    const status = slot && slot.engine
      ? h('span', { class: 'vn-slot__meta', text: (slot.engine.chapter ? tr(slot.engine.chapter.title) + ' · ' : '') + formatDate(slot.savedAt) })
      : h('span', { class: 'vn-slot__meta is-empty', text: t('slotEmpty') });
    const row = h('div', { class: 'vn-slot' },
      h('div', { class: 'vn-slot__info' },
        h('strong', { text: t('slot', { n: i + 1 }) }),
        status
      ),
      h('div', { class: 'vn-slot__actions' },
        h('button', { type: 'button', class: 'vn-minibtn', disabled: !activeState, onclick: () => { saveSlot(i); buildPanel('menu'); } }, icon('save'), h('span', { text: t('saveHere') })),
        h('button', { type: 'button', class: 'vn-minibtn', disabled: !slot, onclick: () => loadSlot(i) }, icon('play'), h('span', { text: t('loadHere') }))
      )
    );
    slots.appendChild(row);
  }
  stack.appendChild(slots);

  stack.appendChild(h('div', { class: 'vn-menu__sep' }));
  addAction('restart', 'reset', async () => {
    const ok = await confirmDialog({ title: t('restartTitle'), message: t('restartText'), confirmText: t('confirm'), cancelText: t('cancel') });
    if (ok) restartStory();
  }, 'is-danger');
  addAction('backToHub', 'book', () => backToHub(), 'is-danger');
  body.appendChild(stack);
}

function buildSettings(body) {
  const settings = profile.settings;
  const makeSlider = (labelKey, min, max, step, value, format, onInput) => {
    const output = h('output', { text: format(value) });
    const input = h('input', { type: 'range', min, max, step, value, 'aria-label': t(labelKey) });
    input.addEventListener('input', () => {
      const next = Number(input.value);
      output.textContent = format(next);
      onInput(next);
    });
    return h('div', { class: 'vn-setting' },
      h('label', { class: 'vn-setting__row' }, h('span', { text: t(labelKey) }), output),
      input
    );
  };
  const makeToggle = (labelKey, on, formatOn, formatOff, onToggle) => {
    const state = { value: on };
    const btn = h('button', { type: 'button', class: 'vn-toggle', 'aria-pressed': String(on), text: formatOn(on) });
    btn.addEventListener('click', () => {
      state.value = !state.value;
      btn.setAttribute('aria-pressed', String(state.value));
      btn.textContent = formatOn(state.value);
      btn.classList.toggle('is-on', state.value);
      onToggle(state.value);
    });
    if (on) btn.classList.add('is-on');
    return h('div', { class: 'vn-setting vn-setting--row' }, h('span', { class: 'vn-setting__label', text: t(labelKey) }), btn);
  };

  body.appendChild(h('div', { class: 'vn-settings' },
    makeSlider('textSpeed', 12, 70, 1, settings.textSpeed, (v) => v + ' c/s', (v) => { profile.settings.textSpeed = v; saveProfile(); }),
    makeSlider('autoDelay', 0.6, 4, 0.1, settings.autoDelay, (v) => v.toFixed(1) + ' s', (v) => { profile.settings.autoDelay = v; saveProfile(); }),
    makeSlider('volume', 0, 1, 0.05, settings.volume, (v) => Math.round(v * 100) + '%', (v) => {
      profile.settings.volume = v;
      audio.setVolume(v);
      if (v > 0 && profile.settings.sound) audio.unlock();
      saveProfile();
    }),
    makeToggle('scene3d', settings.scene3d, (v) => t(v ? 'scene3dOn' : 'scene3dOff'), null, (v) => {
      profile.settings.scene3d = v;
      saveProfile();
      if (activeStory) applyStage(true);
    }),
    makeToggle('reduceMotion', settings.reduceMotion, (v) => t(v ? 'reduceMotionOn' : 'reduceMotionOff'), null, (v) => {
      profile.settings.reduceMotion = v;
      saveProfile();
      if (stage) stage.setReducedMotion(effectiveReducedMotion());
      if (activeState) renderState({ animate: false });
    }),
    makeToggle('sound', settings.sound, (v) => t(v ? 'soundOn' : 'soundOff'), null, (v) => {
      profile.settings.sound = v;
      audio.setEnabled(v);
      if (v) { audio.setMuted(false); audio.unlock(); } else audio.setMuted(true);
      saveProfile();
    })
  ));
  body.appendChild(h('p', { class: 'vn-panel__note', text: t('languageHint') }));
}

function buildBacklog(body) {
  if (!activeLog.length) {
    body.appendChild(h('p', { class: 'vn-panel__empty', text: t('backlogEmpty') }));
    return;
  }
  const list = h('div', { class: 'vn-backlog' });
  activeLog.forEach((entry) => {
    const character = entry.who && activeStory ? activeStory.characters[entry.who] : null;
    const name = character ? tr(character.name) : null;
    const color = character ? character.color : null;
    list.appendChild(h('div', { class: 'vn-logline' },
      name ? h('strong', { style: color ? { color } : null, text: name }) : h('em', { text: '·' }),
      h('p', { text: tr(entry.text) })
    ));
  });
  body.appendChild(list);
  requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
}

/* ------------------------------------------------------------------ saves */

function saveSlot(index) {
  if (!activeStory || !activeState) return;
  const sp = getStoryProfile(activeStory.id, true);
  sp.slots[index] = {
    engine: serialize(activeState),
    log: activeLog.slice(-60),
    savedAt: Date.now()
  };
  saveProfile();
  audio.sfx('ui');
  toast(t('saved', { n: index + 1 }));
}

function loadSlot(index) {
  if (!activeStory || !activeState) return;
  const sp = getStoryProfile(activeStory.id);
  const slot = sp && sp.slots[index];
  if (!slot || !slot.engine) { toast(t('noSave')); return; }
  const restored = engineRestore(activeStory, slot.engine);
  if (!restored) { toast(t('noSave')); return; }
  cancelTyping();
  activeState = restored;
  activeLog = Array.isArray(slot.log) ? slot.log.slice(-60) : [];
  activeLogKey = restored.phase === 'say' ? restored.label + ':' + restored.index : null;
  lastChapterKey = restored.chapter ? String(restored.chapter.num) + '|' + tr(restored.chapter.title) : null;
  persistAuto();
  closePanel();
  renderState({ animate: false, sceneChanged: true });
  toast(t('loaded', { n: index + 1 }));
}

function restartStory() {
  if (!activeStory) return;
  cancelTyping();
  clearAutoTimer();
  closePanel(true);
  const sp = getStoryProfile(activeStory.id, true);
  sp.visited = union(sp.visited, ['start']);
  activeState = enter(activeStory, createState(activeStory), { silent: true });
  activeLog = [];
  activeLogKey = activeState.phase === 'say' ? activeState.label + ':' + activeState.index : null;
  lastChapterKey = null;
  persistAuto();
  renderState({ animate: true, sceneChanged: true });
  audio.unlock();
}

async function resetAllProgress() {
  const ok = await confirmDialog({ title: t('resetProgressTitle'), message: t('resetProgressText'), confirmText: t('resetProgress'), cancelText: t('cancel') });
  if (!ok) return;
  profile.stories = {};
  saveProfile();
  renderHub();
  toast(t('resetDone'));
}

/* ------------------------------------------------------------------ events */

function bindEvents() {
  $('dialogueBox').addEventListener('click', handleDialogueClick);
  $('autoBtn').addEventListener('click', (event) => { event.stopPropagation(); audio.unlock(); toggleAuto(); updateAutoButton(); });
  $('backlogBtn').addEventListener('click', (event) => { event.stopPropagation(); audio.unlock(); openPanel('backlog'); });
  $('journalBtn').addEventListener('click', () => { audio.unlock(); openPanel('journal'); });
  $('menuBtn').addEventListener('click', () => { audio.unlock(); openPanel('menu'); });
  $('readerBack').addEventListener('click', backToHub);
  $('panelClose').addEventListener('click', () => closePanel());
  $('scrim').addEventListener('click', () => closePanel());
  $('resetProgressBtn').addEventListener('click', resetAllProgress);
  $('endingAgain').addEventListener('click', () => { restartStory(); });
  $('endingHub').addEventListener('click', backToHub);

  document.addEventListener('keydown', (event) => {
    if (panelKind) {
      if (event.key === 'Escape') { event.preventDefault(); closePanel(); }
      return;
    }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target && event.target.tagName) || '')) return;
    if (view !== 'reader' || !activeStory || !activeState) return;
    if (event.key === 'Escape') {
      if (activeState.phase !== 'ending') openPanel('menu');
      return;
    }
    if (activeState.phase === 'ending') return;
    if (activeState.phase === 'choice') {
      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= 9) {
        const option = activeState.view && activeState.view.options ? activeState.view.options[num - 1] : null;
        if (option && !option.locked) { event.preventDefault(); handleChoice(num - 1); }
      }
      return;
    }
    if (activeState.phase === 'say') {
      if (event.key === ' ' || event.key === 'Enter') {
        if (event.target && event.target.closest && event.target.closest('button')) return;
        event.preventDefault();
        audio.unlock();
        if (typing && !typing.done) finishTyping(); else advanceStory();
      } else if (event.key.toLowerCase() === 'a' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        toggleAuto();
      }
    }
  });

  window.addEventListener('project:langchange', (event) => {
    const next = event && event.detail ? event.detail.lang : null;
    if (next && next !== getLang()) setLang(next);
  });
  onLanguageChange(() => refreshLanguage());
  document.addEventListener('pointerdown', () => { audio.unlock(); }, { passive: true });
  document.addEventListener('keydown', () => { audio.unlock(); }, { passive: true });
  window.addEventListener('pagehide', () => { if (activeStory) persistAuto(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && activeStory) persistAuto(); });
}

function refreshLanguage() {
  applyStatic(document);
  updateAutoButton();
  renderHub();
  if (panelKind) {
    $('panelTitle').textContent = t(PANEL_TITLES[panelKind] || panelKind);
    buildPanel(panelKind);
  }
  if (activeStory && activeState) {
    renderState({ animate: false });
  } else {
    document.title = 'Visual Novels — Teatro 3D';
  }
}

/* ------------------------------------------------------------------ boot */

async function init() {
  initLang();
  applyStatic(document);
  audio.setVolume(profile.settings.volume);
  audio.setEnabled(profile.settings.sound);
  renderHub();
  bindEvents();
  updateAutoButton();
  $('stageShell').dataset.scene3d = effective3d() ? 'pending' : 'off';
  const requested = params.get('story');
  if (requested && STORY_BY_ID[requested]) {
    await openStory(requested);
  }
  document.documentElement.dataset.ready = '1';
  window.__VN__ = {
    get storyId() { return activeStory ? activeStory.id : null; },
    get view() { return view; },
    get state() {
      if (!activeState) return null;
      return { ...serialize(activeState), view: activeState.view, memories: activeState.memories.slice(), flags: { ...activeState.flags } };
    },
    get profile() { return JSON.parse(JSON.stringify(profile)); },
    get stageInfo() {
      const shell = $('stageShell');
      return {
        enabled: Boolean(stage && stage.enabled),
        ready: Boolean(stage && stage.ready),
        sceneId: stage ? stage.sceneId : null,
        mode: shell ? shell.dataset.scene3d : 'off',
        reason: stageDisabledReason,
        castCount: stage && stage.castCount ? stage.castCount() : 0
      };
    },
    get logLength() { return activeLog.length; },
    openStory, backToHub, advance: advanceStory, choose: handleChoice,
    toggleAuto: (v) => { toggleAuto(v); updateAutoButton(); },
    settings: () => profile.settings
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
