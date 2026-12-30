/* Streaming — Liquid Glass interface: cards, library panels, continue rail, recent searches, dialogs */
import { CATEGORIES, CATEGORY_BY_ID, SORTS, FLAG_NAMES, CATEGORY_ART, STATE_ART } from './config.js';
import { t, getLang, applyStatic } from './i18n.js';
import { profile, isFavorite, getPosition } from './storage.js';
import { detailsUrl, formatTime, formatCount, parseDuration } from './api.js';

const $ = (id) => document.getElementById(id);
const TABS = ['results', 'queue', 'favorites', 'history', 'url'];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function icon(name, cls = '') {
  return `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

let toastTimer = 0;
export function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}

export function modalConfirm({ title, message = '', confirmLabel = null, cancelLabel = null, danger = false }) {
  return new Promise((resolve) => {
    const dlg = $('modal');
    if (!dlg) { resolve(true); return; }
    const lastFocus = document.activeElement;
    $('modalTitle').textContent = title || t('confirm');
    $('modalBody').textContent = message;
    const okBtn = $('modalConfirm');
    const cancelBtn = $('modalCancel');
    okBtn.textContent = confirmLabel || t('confirm');
    cancelBtn.textContent = cancelLabel || t('cancel');
    okBtn.classList.toggle('danger', !!danger);
    const finish = (value) => {
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      dlg.onclick = null;
      dlg.oncancel = null;
      if (dlg.open) dlg.close();
      resolve(value);
      if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
      }
    };
    okBtn.onclick = () => finish(true);
    cancelBtn.onclick = () => finish(false);
    dlg.onclick = (event) => { if (event.target === dlg) finish(false); };
    dlg.oncancel = (event) => { event.preventDefault(); finish(false); };
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    cancelBtn.focus();
  });
}

let H = {};

function iconFallback(root = document) {
  root.querySelectorAll('img.js-fallback').forEach((img) => {
    if (img.dataset.fbBound) return;
    img.dataset.fbBound = '1';
    const fail = () => {
      img.classList.add('is-broken');
      img.hidden = true;
      const ph = img.parentElement?.querySelector('.chip-emoji, .thumb-ph, .lib-ph');
      if (ph) ph.hidden = false;
    };
    img.addEventListener('error', fail, { once: true });
    if (img.complete && img.naturalWidth === 0) fail();
  });
}

export function renderCategories(active) {
  const box = $('catChips');
  if (!box) return;
  const lang = getLang();
  box.innerHTML = CATEGORIES.map((c) => `
    <button class="chip${c.id === active ? ' active' : ''}" type="button" data-cat="${c.id}" aria-pressed="${c.id === active}">
      <img class="chip-art js-fallback" src="${CATEGORY_ART}${c.id}.webp" alt="" loading="lazy" width="26" height="26">
      <span class="chip-emoji" hidden aria-hidden="true">${icon('i-film')}</span>
      <span class="chip-label">${esc(c[lang] || c.en)}</span>
    </button>`).join('');
  box.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => H.selectCategory?.(btn.dataset.cat));
  });
  iconFallback(box);
}

export function renderRecent(items) {
  const wrap = $('recentWrap');
  const box = $('recentChips');
  if (!wrap || !box) return;
  const list = Array.isArray(items) ? items.slice(0, 6) : [];
  if (!list.length) {
    wrap.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  wrap.classList.remove('hidden');
  box.innerHTML = list.map((term) => `<button class="recent-chip" type="button" data-recent="${esc(term)}">${icon('i-search')}<span>${esc(term)}</span></button>`).join('');
  box.querySelectorAll('[data-recent]').forEach((btn) => btn.addEventListener('click', () => H.search?.(btn.dataset.recent)));
}

export function renderSort(active) {
  const box = $('sortSel');
  if (!box) return;
  const lang = getLang();
  box.innerHTML = SORTS.map((s) => `<option value="${esc(s.id)}"${s.id === active ? ' selected' : ''}>${esc(s[lang] || s.en)}</option>`).join('');
}

export function renderPublicDomain(on) {
  const el = $('pdToggle');
  if (el) el.checked = !!on;
  const label = $('pdLabel');
  if (label) label.textContent = FLAG_NAMES[getLang()] || FLAG_NAMES.en;
  const hint = $('licenseHint');
  if (hint) hint.textContent = t('licenseHint');
}

export function skeleton() {
  const results = $('results');
  if (!results) return;
  results.innerHTML = `<div class="grid" aria-hidden="true">${Array.from({ length: 8 }, () => `
    <div class="card sk glass"><div class="sk-thumb"></div><div class="sk-line"></div><div class="sk-line short"></div><div class="sk-line tiny"></div></div>`).join('')}</div>`;
  const count = $('resCount');
  if (count) count.textContent = t('searching');
  $('loadMore')?.classList.add('hidden');
}

export function setStatus(message, opts = {}) {
  const results = $('results');
  if (!results) return;
  const art = opts.art || (opts.error ? STATE_ART.error : STATE_ART.idle);
  results.innerHTML = `<div class="status${opts.error ? ' err' : ''}">
      <img class="status-art" src="${art}" alt="" width="220" height="165" loading="lazy">
      <p class="status-title">${esc(message)}</p>
      ${opts.hint ? `<p class="status-hint">${esc(opts.hint)}</p>` : ''}
      ${opts.retry ? `<button class="btn primary" type="button" id="retrySearchBtn">${icon('i-reset')} ${esc(t('retrySearch'))}</button>` : ''}
    </div>`;
  $('retrySearchBtn')?.addEventListener('click', () => opts.retry?.());
  const count = $('resCount');
  if (count) count.textContent = '';
  $('loadMore')?.classList.add('hidden');
}

function cardHtml(item) {
  const fav = isFavorite(item.id);
  const queued = profile.queue.some((q) => q.id === item.id);
  const lang = getLang();
  const metaBits = [];
  if (item.creator) metaBits.push(esc(item.creator));
  if (item.year) metaBits.push(esc(item.year));
  if (item.downloads) metaBits.push(`${esc(formatCount(item.downloads, lang))} ${esc(t('downloads'))}`);
  const desc = item.description ? `<p class="desc">${esc(item.description)}</p>` : '';
  const duration = parseDuration(item.duration);
  return `<article class="card media-card glass" data-id="${esc(item.id)}">
    <div class="thumb${item.thumb ? '' : ' no-img'}">
      <span class="thumb-ph" aria-hidden="true">${icon('i-film')}</span>
      ${item.thumb ? `<img class="js-fallback" loading="lazy" decoding="async" src="${esc(item.thumb)}" alt="">` : ''}
      <span class="thumb-badges">
        ${item.publicDomain ? `<span class="badge pd">PD</span>` : ''}
        ${item.year ? `<span class="badge year">${esc(item.year)}</span>` : ''}
        ${duration ? `<span class="badge dur">${esc(formatTime(duration))}</span>` : ''}
      </span>
      <button class="thumb-play" type="button" data-play aria-label="${esc(t('play') + ' ' + item.title)}">${icon('i-play')}</button>
    </div>
    <div class="card-body">
      <h3 class="card-title">${esc(item.title)}</h3>
      <p class="meta">${metaBits.join(' · ')}</p>
      ${desc}
      <div class="card-actions">
        <button class="btn primary sm" type="button" data-play>${icon('i-play')}<span class="play-label">${esc(t('play'))}</span></button>
        <button class="icon-btn btn-fav${fav ? ' is-on' : ''}" type="button" data-fav aria-pressed="${fav}" title="${esc(t('favorites'))}" aria-label="${esc(t('favorites'))}">
          ${icon('i-heart', 'ico-heart')}${icon('i-heart-fill', 'ico-heart-fill')}
        </button>
        <button class="icon-btn btn-queue${queued ? ' is-on' : ''}" type="button" data-queue aria-pressed="${queued}" title="${esc(queued ? t('inQueue') : t('addToQueue'))}" aria-label="${esc(t('addToQueue'))}">
          ${icon('i-plus', 'ico-plus')}${icon('i-check', 'ico-check')}
        </button>
        ${item.source === 'archive' && item.id ? `<a class="icon-btn" href="${esc(detailsUrl(item.id))}" target="_blank" rel="noopener" title="${esc(t('openArchive'))}" aria-label="${esc(t('openArchive'))}">${icon('i-external')}</a>` : ''}
      </div>
    </div>
  </article>`;
}

function bindResultCard(card, item) {
  card.querySelectorAll('[data-play]').forEach((btn) => btn.addEventListener('click', () => H.play?.(item)));
  card.querySelector('[data-fav]')?.addEventListener('click', (event) => {
    const on = H.favorite?.(item);
    const btn = event.currentTarget;
    btn.classList.toggle('is-on', !!on);
    btn.setAttribute('aria-pressed', String(!!on));
    toast(on ? t('saved') : t('removed'));
  });
  card.querySelector('[data-queue]')?.addEventListener('click', (event) => {
    const ok = H.queueAdd?.(item);
    const btn = event.currentTarget;
    if (ok) {
      btn.classList.add('is-on');
      btn.setAttribute('aria-pressed', 'true');
      btn.title = t('inQueue');
      btn.setAttribute('aria-label', t('inQueue'));
    }
    toast(ok ? t('addedQueue') : t('alreadyQueued'));
  });
}

export function renderResults(items, opts = {}) {
  const results = $('results');
  if (!results) return;
  const count = $('resCount');
  if (count) count.textContent = `${t('showing')} ${items.length}${opts.total ? ' / ' + opts.total : ''}`;
  const filterLabel = $('activeFilterLabel');
  if (filterLabel) {
    const cat = opts.category && CATEGORY_BY_ID[opts.category];
    const lang = getLang();
    const bits = [];
    if (opts.query) bits.push(`“${opts.query}”`);
    if (cat) bits.push(cat[lang] || cat.en);
    filterLabel.textContent = bits.join(' · ');
  }
  if (!items.length) {
    setStatus(t('noResults'), { hint: t('noResultsHint') });
    return;
  }
  results.innerHTML = `<div class="grid">${items.map(cardHtml).join('')}</div>`;
  const byId = new Map(items.map((it) => [it.id, it]));
  results.querySelectorAll('.media-card').forEach((card) => {
    const item = byId.get(card.dataset.id);
    if (item) bindResultCard(card, item);
  });
  iconFallback(results);
  const more = $('loadMore');
  if (more) more.classList.toggle('hidden', !opts.hasMore);
}

function emptyContent(title, hint, art, extra = '') {
  return `<img class="empty-art" src="${art || STATE_ART.idle}" alt="" width="220" height="165" loading="lazy">
    <p class="empty-title">${esc(title)}</p>
    <p class="empty-hint">${esc(hint)}</p>${extra}`;
}

function emptyPanel(title, hint, art, extra = '') {
  return `<div class="empty-lib">${emptyContent(title, hint, art, extra)}</div>`;
}

export function renderQueue(items, currentId) {
  const box = $('queueList');
  if (box) {
    if (!items.length) {
      box.innerHTML = emptyPanel(t('emptyQueue'), t('emptyQueueHint'), STATE_ART.idle,
        `<button class="btn ghost sm" type="button" data-go="results">${esc(t('results'))}</button>`);
      box.querySelector('[data-go]')?.addEventListener('click', () => showPanel('results'));
    } else {
      box.innerHTML = items.map((it, i) => `
        <div class="queue-row lib-row${it.id === currentId ? ' playing' : ''}" data-id="${esc(it.id)}">
          <span class="lib-index">${it.id === currentId ? icon('i-play') : i + 1}</span>
          <span class="lib-thumb-wrap"><span class="lib-ph" aria-hidden="true">${icon('i-film')}</span>${it.thumb ? `<img class="lib-thumb js-fallback" loading="lazy" src="${esc(it.thumb)}" alt="">` : ''}</span>
          <div class="lib-body"><b>${esc(it.title)}</b><small>${esc([it.creator, it.year].filter(Boolean).join(' · '))}</small></div>
          <button class="icon-btn" type="button" data-play-index="${i}" title="${esc(t('playNow'))}" aria-label="${esc(t('playNow'))}">${icon('i-play')}</button>
          <button class="icon-btn" type="button" data-remove="${i}" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}">${icon('i-close')}</button>
        </div>`).join('');
      box.querySelectorAll('[data-remove]').forEach((btn) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        H.queueRemove?.(Number(btn.dataset.remove));
      }));
      box.querySelectorAll('[data-play-index]').forEach((btn) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        H.playQueue?.(Number(btn.dataset.playIndex));
      }));
      box.querySelectorAll('.queue-row').forEach((row) => row.addEventListener('click', () => H.playQueue?.(items.findIndex((x) => x.id === row.dataset.id))));
      iconFallback(box);
    }
  }
  setBadge('queueBadge', items.length);
}

export function renderLibrary(kind, items, currentId) {
  const box = $(kind === 'favorites' ? 'favList' : 'historyList');
  if (!box) return;
  if (!items.length) {
    box.innerHTML = kind === 'favorites'
      ? emptyPanel(t('emptyFavorites'), t('emptyFavoritesHint'), STATE_ART.idle)
      : emptyPanel(t('emptyHistory'), t('emptyHistoryHint'), STATE_ART.searching);
  } else {
    box.innerHTML = items.map((it) => {
      const pos = kind === 'history' ? getPosition(it.id) : 0;
      const duration = parseDuration(it.duration);
      const pct = pos > 0 && duration > 0 ? Math.min(100, Math.round(pos / duration * 100)) : 0;
      const progress = kind === 'history' && pos > 0
        ? `<span class="lib-progress" aria-hidden="true"><i style="width:${pct}%"></i></span>`
        : '';
      return `<button class="lib-row lib-btn${it.id === currentId ? ' playing' : ''}" type="button" data-id="${esc(it.id)}">
        <span class="lib-thumb-wrap"><span class="lib-ph" aria-hidden="true">${icon('i-film')}</span>${it.thumb ? `<img class="lib-thumb js-fallback" loading="lazy" src="${esc(it.thumb)}" alt="">` : ''}</span>
        <span class="lib-body"><b>${esc(it.title)}</b><small>${esc([it.creator, it.year].filter(Boolean).join(' · '))}</small>${progress}</span>
        ${pos > 5 ? `<span class="lib-pos">${icon('i-clock')} ${esc(formatTime(pos))}</span>` : ''}
      </button>`;
    }).join('');
    box.querySelectorAll('[data-id]').forEach((btn) => btn.addEventListener('click', () => H.playId?.(btn.dataset.id)));
    iconFallback(box);
  }
  setBadge(kind === 'favorites' ? 'favBadge' : null, items.length);
}

export function renderContinue(items) {
  const wrap = $('continueWrap');
  const box = $('continueList');
  if (!wrap || !box) return;
  const list = (items || []).filter((it) => getPosition(it.id) > 5).slice(0, 4);
  if (!list.length) {
    wrap.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  wrap.classList.remove('hidden');
  box.innerHTML = list.map((it) => {
    const pos = getPosition(it.id);
    const duration = parseDuration(it.duration);
    const pct = duration > 0 ? Math.min(100, Math.round(pos / duration * 100)) : 0;
    return `<button class="continue-card" type="button" data-continue="${esc(it.id)}">
      <span class="continue-thumb"><span class="lib-ph" aria-hidden="true">${icon('i-film')}</span>${it.thumb ? `<img class="lib-thumb js-fallback" loading="lazy" src="${esc(it.thumb)}" alt="">` : ''}<span class="continue-play">${icon('i-play')}</span></span>
      <span class="continue-body">
        <b>${esc(it.title)}</b>
        <small>${esc([it.creator, it.year].filter(Boolean).join(' · '))}${pos > 5 ? ` · ${esc(formatTime(pos))}${duration ? ' / ' + esc(formatTime(duration)) : ''}` : ''}</small>
        <span class="continue-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
      </span>
    </button>`;
  }).join('');
  box.querySelectorAll('[data-continue]').forEach((btn) => btn.addEventListener('click', () => H.playId?.(btn.dataset.continue)));
  iconFallback(box);
}

function setBadge(id, count) {
  const el = id ? $(id) : null;
  if (!el) return;
  el.textContent = String(count);
  el.classList.toggle('hidden', !count);
}

export function showPanel(name) {
  const valid = TABS.includes(name) ? name : 'results';
  document.querySelectorAll('.stab').forEach((btn) => {
    const on = btn.dataset.panel === valid;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', String(on));
    btn.tabIndex = on ? 0 : -1;
  });
  for (const panel of TABS) {
    $('panel-' + panel)?.classList.toggle('hidden', panel !== valid);
  }
  const panel = $('panel-' + valid);
  if (panel && H.onPanel) H.onPanel(valid);
}

export function setOffline(offline) {
  const bar = $('offlineBar');
  if (bar) bar.classList.toggle('hidden', !offline);
  document.body.classList.toggle('is-offline', !!offline);
}

export function isLoadingMore(on) {
  const btn = $('loadMore');
  if (!btn) return;
  btn.disabled = !!on;
  btn.classList.toggle('is-loading', !!on);
}

export function initUI(handlers) {
  H = handlers;
  applyStatic(document);

  $('searchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    H.search?.($('q')?.value.trim() || '');
  });
  $('urlForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    H.customUrl?.($('urlInput')?.value.trim() || '');
  });
  $('sortSel')?.addEventListener('change', (e) => H.sort?.(e.target.value));
  $('pdToggle')?.addEventListener('change', (e) => H.publicDomain?.(e.target.checked));
  $('yearFrom')?.addEventListener('change', () => H.filters?.());
  $('yearTo')?.addEventListener('change', () => H.filters?.());
  $('resetFilters')?.addEventListener('click', () => H.resetFilters?.());
  $('loadMore')?.addEventListener('click', () => H.loadMore?.());
  $('clearQueue')?.addEventListener('click', () => H.clearQueue?.());
  $('clearFav')?.addEventListener('click', () => H.clearFavorites?.());
  $('clearHistory')?.addEventListener('click', () => H.clearHistory?.());
  $('clearRecent')?.addEventListener('click', () => H.clearRecent?.());
  document.querySelectorAll('.stab').forEach((btn) => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
  const tabs = document.querySelector('.tabs-bar');
  tabs?.setAttribute('aria-label', t('libraryLabel'));
  tabs?.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const current = TABS.indexOf(document.querySelector('.stab.on')?.dataset.panel || 'results');
    let next = current;
    if (e.key === 'ArrowRight') next = (current + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    e.preventDefault();
    showPanel(TABS[next]);
    tabs.querySelector(`.stab[data-panel="${TABS[next]}"]`)?.focus();
  });
  document.querySelectorAll('.stab').forEach((btn) => {
    const on = btn.classList.contains('on');
    btn.tabIndex = on ? 0 : -1;
  });

  document.addEventListener('keydown', (e) => {
    const target = e.target;
    const typing = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
    const modalOpen = !!$('modal')?.open;
    if (e.key === 'Escape' && !modalOpen) {
      if (document.body.classList.contains('is-theater')) {
        if (!typing) H.exitTheater?.();
      } else if (!typing) H.closePlayer?.();
      return;
    }
    if (typing || modalOpen) return;
    const onButton = !!(target && target.closest && target.closest('button, a, [role="button"]'));
    if (e.code === 'Space' && H.isPlaying?.() && !onButton) {
      e.preventDefault();
      H.togglePlay?.();
    } else if (e.code === 'KeyN' && !e.metaKey && !e.ctrlKey && !e.altKey) H.next?.();
    else if (e.code === 'KeyP' && !e.metaKey && !e.ctrlKey && !e.altKey) H.prev?.();
    else if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); H.toggleTheater?.(); }
    else if (e.code === 'ArrowLeft' && H.isPlaying?.() && !onButton) { e.preventDefault(); H.seekBy?.(-5); }
    else if (e.code === 'ArrowRight' && H.isPlaying?.() && !onButton) { e.preventDefault(); H.seekBy?.(5); }
  });

  window.addEventListener('streaming:langchange', () => {
    applyStatic(document);
    tabs?.setAttribute('aria-label', t('libraryLabel'));
    H.renderAll?.();
  });
}

export const ui = {
  initUI, toast, modalConfirm, esc, icon, renderCategories, renderRecent, renderSort, renderPublicDomain,
  skeleton, setStatus, renderResults, renderQueue, renderLibrary, renderContinue, showPanel, setOffline, isLoadingMore
};
