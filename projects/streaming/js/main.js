/* Streaming — Cinema Prism Mk II bootstrap: Liquid Glass UI, live stage, search, player and library orchestration */
import { CATEGORY_BY_ID, CACHE_TTL, STATE_ART } from './config.js';
import { detect, initLang, getLang, t } from './i18n.js';
import {
  profile, getSettings, setSettings, toggleFavorite, addHistory, clearHistory, clearFavorites,
  queueAdd, queueRemove, queueClear, setPosition, getPosition, cacheGet, cachePut, addRecent, clearRecent
} from './storage.js';
import { buildQuery, search as apiSearch, getVideo, ytIdOf, isYoutube, isDirectVideo } from './api.js';
import { Player } from './player.js';
import * as glass from './glass.js';
import { createCinemaStage } from './stage.js';
import { initUI, ui, toast } from './ui.js';

const $ = (id) => document.getElementById(id);

const els = {
  player: $('player'), empty: $('playerEmpty'), stage: $('playerStage'), area: $('playerArea'),
  loading: $('playerLoading'), error: $('playerError'), errorText: $('playerErrorText'), art: $('playerArt'),
  title: $('playerTitle'), meta: $('playerMeta'), archiveLink: $('playerArchiveLink'),
  shareBtn: $('shareBtn'), closeBtn: $('closePlayer'), transport: $('transport'),
  prevBtn: $('prevBtn'), playPauseBtn: $('playPauseBtn'), nextBtn: $('nextBtn'), seekBar: $('seekBar'),
  timeCur: $('timeCur'), timeDur: $('timeDur'), muteBtn: $('muteBtn'), volumeBar: $('volumeBar'),
  speedSel: $('speedSel'), pipBtn: $('pipBtn'), fsBtn: $('fsBtn'), retryBtn: $('retryBtn'),
  theaterBtn: $('theaterBtn'), autoplayBtn: $('autoplayBtn'),
  sourceWrap: $('sourceWrap'), sourceSel: $('sourceSel'),
  resumeChip: $('resumeChip'), resumeText: $('resumeText'), resumeAccept: $('resumeAccept'), resumeRestart: $('resumeRestart')
};

let category = 'popular';
let query = '';
let page = 1;
let allItems = [];
let total = 0;
let hasMore = false;
let loading = false;
let abort = null;
let searchSeq = 0;
let queueIndex = -1;
let lastFailed = false;
let searchVisual = 'idle';
let playerVisual = 'idle';
let cinemaStage = null;

function reduceMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

function updateVisual() {
  const visual = playerVisual !== 'idle' ? playerVisual : searchVisual;
  document.body.dataset.cinema = visual;
  try { cinemaStage?.setState(visual); } catch (e) {}
}

/* ------------------------------------------------------------------ player */

const player = new Player(els, {
  onOpen: (item) => {
    addHistory(item);
    refreshLibrary();
    updateUrl();
  },
  onTime: (id, sec) => { setPosition(id, sec); },
  onEnded: () => next({ silent: true }),
  onNext: () => next(),
  onPrev: () => prev(),
  onClose: () => { refreshLibrary(); updateUrl(); },
  onRetry: (item) => { if (item) play(item); },
  onShare: () => share(),
  onToast: (msg) => toast(msg),
  onVolumeChange: (v) => { setSettings({ volume: v }); },
  onSpeedChange: (s) => { setSettings({ speed: s }); },
  onMode: (mode) => { document.body.dataset.player = mode; },
  onVisual: (v) => { playerVisual = v; updateVisual(); },
  onTheater: () => {},
  autoplay: () => getSettings().autoplay !== false,
  onAutoplayChange: (value) => { setSettings({ autoplay: !!value }); },
  volume: () => getSettings().volume,
  speed: () => getSettings().speed,
  position: (id) => getPosition(id),
  online: () => navigator.onLine !== false
});

/* ------------------------------------------------------------------ data helpers */

function readUrl() {
  try {
    const u = new URL(location.href);
    return {
      q: (u.searchParams.get('q') || '').trim(),
      cat: u.searchParams.get('cat') || '',
      id: u.searchParams.get('id') || '',
      url: (u.searchParams.get('url') || '').trim()
    };
  } catch (e) {
    return { q: '', cat: '', id: '', url: '' };
  }
}

function updateUrl() {
  try {
    const u = new URL(location.href);
    u.search = '';
    if (query) u.searchParams.set('q', query);
    if (category) u.searchParams.set('cat', category);
    const cur = player.current;
    if (cur) {
      if (cur.source === 'archive' && cur.id) u.searchParams.set('id', cur.id);
      else if ((cur.source === 'youtube' || cur.source === 'direct') && cur.url) u.searchParams.set('url', cur.url);
    }
    history.replaceState(null, '', u.pathname + (u.search ? u.search : ''));
  } catch (e) { /* history API may be unavailable on file:// */ }
}

function yearValues() {
  const from = String($('yearFrom')?.value || '').trim();
  const to = String($('yearTo')?.value || '').trim();
  return { from, to };
}

function currentFilters() {
  const { from, to } = yearValues();
  return {
    sort: getSettings().sort || 'week desc',
    publicDomain: !!getSettings().publicDomain,
    yearFrom: from,
    yearTo: to,
    page,
    rows: 24
  };
}

function categoryClause() {
  const cat = category ? CATEGORY_BY_ID[category] : null;
  const raw = cat ? (cat.query || '') : '';
  if (raw.startsWith('collection:')) return { collection: raw.slice('collection:'.length), term: '' };
  return { collection: '', term: raw };
}

function cacheKey() {
  return JSON.stringify({ q: query, cat: category, f: currentFilters() });
}

function getItemById(id) {
  if (!id) return null;
  return allItems.find((x) => x.id === id)
    || profile.favorites.find((x) => x.id === id)
    || profile.history.find((x) => x.id === id)
    || profile.queue.find((x) => x.id === id)
    || null;
}

/* ------------------------------------------------------------------ search */

async function doSearch({ append = false, force = false } = {}) {
  abort?.abort();
  abort = new AbortController();
  const signal = abort.signal;
  const seq = ++searchSeq;
  loading = true;
  searchVisual = 'searching';
  lastFailed = false;
  updateVisual();
  if (!append) {
    page = 1;
    allItems = [];
    ui.skeleton();
  } else {
    ui.isLoadingMore(true);
  }
  const offline = navigator.onLine === false;
  const key = cacheKey();
  try {
    let data = force ? null : cacheGet(key, offline ? Infinity : CACHE_TTL);
    const fromCache = !!data;
    if (!data) {
      if (offline) {
        const err = new Error('offline');
        err.name = 'OfflineError';
        throw err;
      }
      const clause = categoryClause();
      const terms = query || clause.term;
      const filters = { ...currentFilters(), category: clause.collection };
      data = await apiSearch(buildQuery(terms, filters), { ...filters, signal });
      if (signal.aborted || seq !== searchSeq) return;
      cachePut(key, data);
    }
    if (signal.aborted || seq !== searchSeq) return;
    if (append) {
      const known = new Set(allItems.map((x) => x.id));
      allItems = [...allItems, ...data.items.filter((it) => !known.has(it.id))];
    } else {
      allItems = data.items.slice();
    }
    total = data.total || 0;
    hasMore = allItems.length < total && allItems.length < 200;
    lastFailed = false;
    searchVisual = 'idle';
    ui.renderResults(allItems, { total, hasMore, query, category });
    if (fromCache && offline) ui.setOffline(true);
    updateUrl();
  } catch (error) {
    if (error?.name === 'AbortError' || seq !== searchSeq) return;
    lastFailed = true;
    searchVisual = 'error';
    const offlineNow = offline || error?.name === 'OfflineError' || navigator.onLine === false;
    const retry = () => doSearch({ append, force: true });
    if (offlineNow) {
      ui.setStatus(t('offlineError'), { error: true, hint: t('offlineNotice'), retry, art: STATE_ART.error });
    } else {
      ui.setStatus(t('error'), { error: true, retry, art: STATE_ART.error });
    }
    ui.isLoadingMore(false);
  } finally {
    if (seq === searchSeq) {
      loading = false;
      updateVisual();
    }
  }
}

function selectCategory(id) {
  if (!CATEGORY_BY_ID[id]) return;
  category = id;
  query = '';
  if ($('q')) $('q').value = '';
  const sort = CATEGORY_BY_ID[id].sort || 'week desc';
  setSettings({ sort, lastCategory: id });
  ui.renderSort(getSettings().sort);
  ui.renderCategories(category);
  doSearch();
}

function search(q) {
  query = String(q || '').trim();
  if (query) {
    category = '';
    if (addRecent(query)) ui.renderRecent(profile.recent);
  } else if (!category) {
    const saved = getSettings().lastCategory;
    category = CATEGORY_BY_ID[saved] ? saved : 'popular';
  }
  ui.renderCategories(category);
  doSearch();
}

function loadMore() {
  if (loading || !hasMore) return;
  page++;
  doSearch({ append: true });
}

function onFilters() {
  doSearch();
}

function resetFilters() {
  const from = $('yearFrom');
  const to = $('yearTo');
  if (from) from.value = '';
  if (to) to.value = '';
  const cat = category && CATEGORY_BY_ID[category];
  setSettings({ publicDomain: false, sort: cat ? cat.sort : 'week desc' });
  ui.renderSort(getSettings().sort);
  ui.renderPublicDomain(false);
  doSearch();
}

/* ------------------------------------------------------------------ playback */

function scrollPlayerIntoView() {
  const el = els.player;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.top < 0 || rect.top > window.innerHeight * 0.6) {
    try { el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); }
    catch (e) { el.scrollIntoView(); }
  }
}

async function play(item) {
  if (!item) return;
  let target = item;
  if (item.source === 'archive' && !item.url) {
    if (navigator.onLine === false) {
      player.showError(item, `${t('offlineError')} ${t('videoErrorHint')}`);
      scrollPlayerIntoView();
      return;
    }
    player.showLoading(item);
    scrollPlayerIntoView();
    try {
      const video = await getVideo(item.id);
      if (!video) throw new Error('no-video');
      target = { ...item, ...video, source: 'archive' };
    } catch (e) {
      player.showError(item, t('error'));
      return;
    }
  }
  player.open(target);
  scrollPlayerIntoView();
}

function playId(id) {
  if (!id) return;
  const item = getItemById(id) || { id, title: id, source: 'archive' };
  play(item);
}

function hashId(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function customUrl(raw) {
  const url = String(raw || '').trim();
  const input = $('urlInput');
  if (!url) return;
  if (isYoutube(url)) {
    const id = ytIdOf(url);
    if (!id) {
      toast(t('invalidUrl'));
      input?.classList.add('invalid');
      setTimeout(() => input?.classList.remove('invalid'), 1400);
      return;
    }
    play({
      id: 'yt-' + id,
      title: 'YouTube · ' + id,
      url,
      source: 'youtube',
      thumb: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`
    });
    if (input) input.value = '';
    return;
  }
  if (isDirectVideo(url)) {
    let name = url;
    try { name = decodeURIComponent(new URL(url).pathname.split('/').pop() || url); } catch (e) { /* keep url */ }
    play({ id: 'url-' + hashId(url), title: name, url, source: 'direct' });
    if (input) input.value = '';
    return;
  }
  toast(t('invalidUrl'));
  input?.classList.add('invalid');
  setTimeout(() => input?.classList.remove('invalid'), 1400);
}

function queueCurrentIndex() {
  const cur = player.current;
  return cur ? profile.queue.findIndex((x) => x.id === cur.id) : -1;
}

function next(opts = {}) {
  const len = profile.queue.length;
  if (!len) { if (!opts.silent) toast(t('emptyQueue')); return; }
  const idx = queueCurrentIndex();
  queueIndex = idx >= 0 ? (idx + 1) % len : (queueIndex + 1 + len) % len;
  const item = profile.queue[queueIndex % len];
  if (item) play(item);
}

function prev() {
  const len = profile.queue.length;
  if (!len) { toast(t('emptyQueue')); return; }
  const idx = queueCurrentIndex();
  queueIndex = idx >= 0 ? (idx - 1 + len) % len : (queueIndex <= 0 ? len - 1 : queueIndex - 1);
  const item = profile.queue[queueIndex % len];
  if (item) play(item);
}

/* ------------------------------------------------------------------ library */

function refreshLibrary() {
  const cur = player.current?.id || null;
  ui.renderQueue(profile.queue, cur);
  ui.renderLibrary('favorites', profile.favorites, cur);
  ui.renderLibrary('history', profile.history, cur);
  ui.renderContinue(profile.history);
  ui.renderRecent(profile.recent);
}

function renderAll() {
  ui.renderCategories(category);
  ui.renderSort(getSettings().sort);
  ui.renderPublicDomain(getSettings().publicDomain);
  refreshLibrary();
  player._syncPlayButton?.();
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

async function share() {
  updateUrl();
  const url = location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: player.current?.title || 'Streaming', text: t('tagline'), url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  const ok = await copyText(url);
  toast(ok ? t('copied') : t('copyLink'));
}

/* ------------------------------------------------------------------ boot */

async function loadFromLocation(initial) {
  const params = readUrl();
  if (params.cat && CATEGORY_BY_ID[params.cat]) {
    category = params.cat;
    query = '';
    if ($('q')) $('q').value = '';
    setSettings({ sort: CATEGORY_BY_ID[params.cat].sort, lastCategory: params.cat });
  } else if (params.q) {
    query = params.q;
    category = '';
    if ($('q')) $('q').value = params.q;
  } else {
    query = '';
    if ($('q')) $('q').value = '';
    const saved = getSettings().lastCategory;
    category = CATEGORY_BY_ID[saved] ? saved : 'popular';
    if (!initial && player.current && !params.id && !params.url) player.close();
  }
  renderAll();
  await doSearch();
  if (params.id) playId(params.id);
  else if (params.url) customUrl(params.url);
}

async function boot() {
  initLang(detect());
  ui.setOffline(navigator.onLine === false);

  cinemaStage = createCinemaStage({
    stageEl: $('cinemaStage'),
    imgEl: $('cinemaFrame'),
    onMode: (mode) => { document.body.dataset.stage = mode; },
    onState: (state) => { document.body.dataset.cinemaState = state; }
  });
  updateVisual();

  initUI({
    search,
    selectCategory,
    loadMore,
    play,
    playId,
    customUrl,
    favorite: (item) => {
      const on = toggleFavorite(item);
      refreshLibrary();
      return on;
    },
    queueAdd: (item) => {
      const ok = queueAdd(item);
      if (ok) refreshLibrary();
      return ok;
    },
    queueRemove: (index) => {
      const item = profile.queue[index];
      if (item) queueRemove(item.id);
      refreshLibrary();
    },
    playQueue: (index) => {
      const item = profile.queue[index];
      if (item) { queueIndex = index; play(item); }
    },
    clearQueue: async () => {
      const ok = await ui.modalConfirm({ title: t('confirmClearQueue'), confirmLabel: t('clear'), danger: true });
      if (!ok) return;
      queueClear();
      refreshLibrary();
    },
    clearFavorites: async () => {
      const ok = await ui.modalConfirm({ title: t('confirmClearFav'), confirmLabel: t('clear'), danger: true });
      if (!ok) return;
      clearFavorites();
      refreshLibrary();
    },
    clearHistory: async () => {
      const ok = await ui.modalConfirm({ title: t('confirmClearHistory'), confirmLabel: t('clear'), danger: true });
      if (!ok) return;
      clearHistory();
      refreshLibrary();
    },
    clearRecent: () => {
      clearRecent();
      ui.renderRecent(profile.recent);
      toast(t('recentCleared'));
    },
    sort: (value) => { setSettings({ sort: value }); onFilters(); },
    filters: onFilters,
    publicDomain: (value) => { setSettings({ publicDomain: !!value }); onFilters(); },
    resetFilters,
    closePlayer: () => player.close(),
    next,
    prev,
    share,
    togglePlay: () => player.togglePlay(),
    seekBy: (delta) => player.seekBy(delta),
    toggleTheater: () => player.setTheater(!player.theater),
    exitTheater: () => player.setTheater(false),
    isPlaying: () => player.view === 'stage',
    getPosition,
    renderAll,
    onPanel: () => {}
  });

  await loadFromLocation(true);

  window.addEventListener('online', () => {
    ui.setOffline(false);
    if (lastFailed) doSearch({ force: true });
  });
  window.addEventListener('offline', () => ui.setOffline(true));
  window.addEventListener('popstate', () => { loadFromLocation(false); });
  window.addEventListener('pagehide', () => player.savePosition());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) player.savePosition();
  });

  // Chromium-only SVG refraction on the search glass (CSS glass remains everywhere).
  requestAnimationFrame(() => glass.enhance(document));
}

boot();

/* Test / debug hook */
window.__streaming = {
  player,
  stage: () => cinemaStage,
  get state() {
    return {
      category, query, page, items: allItems, total, hasMore, loading,
      profile, lang: getLang(), view: player.view, mode: player.mode, current: player.current,
      failed: lastFailed, visual: document.body.dataset.cinema || 'idle',
      stageEngine: cinemaStage?.mode?.() || 'still',
      theater: player.theater,
      sources: player.sources.slice(),
      sourceIndex: player.sourceIndex,
      resumePrompt: !!(els.resumeChip && !els.resumeChip.classList.contains('hidden')),
      recent: profile.recent.slice()
    };
  },
  search,
  selectCategory,
  play,
  playId,
  customUrl,
  next,
  prev,
  resetFilters,
  doSearch,
  clearCache: () => { profile.cache = {}; }
};
