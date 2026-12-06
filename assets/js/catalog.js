(function (root) {
  'use strict';
  const catalog = root.PORTFOLIO_CATALOG;
  if (!catalog) return;

  const state = { query: '', category: 'all', sort: 'featured', favoritesOnly: false, archiveOpen: false };
  let versionMeta = null;
  const STATUS_SYMBOLS = {
    prototype: '◇', alpha: '◐', beta: '◆', 'release-candidate': '◈', stable: '●',
    maintenance: '▣', archived: '▤', 'rough-cut': '✂', 'final-cut': '★',
  };
  const labels = { all: 'All', ai: 'AI', audio: 'Audio', 'computer-vision': 'Vision', creative: 'Creative', data: 'Data', engineering: 'Engineering', tools: 'Tools', games: 'Games', quiz: 'Quiz', arcade: 'Arcade', action: 'Action', multiplayer: 'Multiplayer', cards: 'Cards', party: 'Party', strategy: 'Strategy', puzzle: 'Puzzle', story: 'Story', simulation: 'Simulation', accessibility: 'Accessibility', educational: 'Educational' };

  function tr(key, fallback) {
    const t = root.translations && root.translations.catalog;
    if (!t) return fallback;
    const parts = key.split('.');
    let v = t;
    for (const p of parts) { if (v && typeof v === 'object' && p in v) v = v[p]; else return fallback; }
    return typeof v === 'string' ? v : fallback;
  }

  /* The arcade has many small categories: on its filter bar they are
     gathered into a few families (the cards keep their own category). */
  const FAMILIES = {
    games: [
      ['story', 'Story', ['story']],
      ['action', 'Action & Arcade', ['action', 'arcade']],
      ['simulation', 'Simulation', ['simulation']],
      ['strategy', 'Cards & Strategy', ['cards', 'strategy']],
      ['puzzle', 'Puzzle & Quiz', ['puzzle', 'quiz', 'educational']],
      ['party', 'Party & Multiplayer', ['party', 'multiplayer']],
      ['more', 'More', null],
    ],
  };
  function families() { return FAMILIES[getRoot()?.dataset.catalog] || null; }
  function familyOf(item) {
    const list = families();
    if (!list) return item.category;
    const hit = list.find(([, , cats]) => cats && cats.includes(item.category));
    return hit ? hit[0] : 'more';
  }

  function getRoot() { return document.querySelector('[data-catalog]'); }
  function getItems() { return catalog[getRoot()?.dataset.catalog] || []; }
  function resolveHref(item) {
    const rootEl = getRoot();
    const siteRoot = rootEl?.dataset.siteRoot || '';
    return `${siteRoot}${item.href}`;
  }
  function favoriteKey(item) { return `portfolio.favorite.${item.type}.${item.id}`; }
  function isFavorite(item) { try { return localStorage.getItem(favoriteKey(item)) === '1'; } catch (e) { return false; } }
  function setFavorite(item, value) { try { localStorage.setItem(favoriteKey(item), value ? '1' : '0'); } catch (e) {} }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
  function metaFor(item) { return versionMeta && versionMeta.resolve ? versionMeta.resolve(item.id) : null; }
  function versionBadges(item) {
    const meta = metaFor(item);
    if (!meta) return '';
    const symbol = STATUS_SYMBOLS[meta.status] || '◈';
    return `<span class="version-badge">v${escapeHtml(meta.version)}</span>
      <span class="status-badge status-${escapeHtml(meta.status)}"><span aria-hidden="true">${symbol}</span> ${escapeHtml(meta.statusLabel || meta.status)}</span>
      ${meta.preRelease ? '<span class="pre1-badge">Pre-1.0</span>' : ''}
      <span class="catalog-version-date">${escapeHtml(meta.updated)}</span>`;
  }
  function changelogLink(item) {
    const meta = metaFor(item);
    if (!meta || !meta.changelogUrl) return '';
    return `<a class="catalog-item__changelog" href="${escapeHtml(meta.changelogUrl)}" target="_blank" rel="noopener noreferrer">Changelog ↗</a>`;
  }
  function mergedLink(item) {
    if (!item.mergedInto) return '';
    const target = getItems().find((entry) => entry.id === item.mergedInto);
    const href = target ? resolveHref(target) : item.mergedHref;
    if (!href) return '';
    return `<a class="catalog-merged" href="${escapeHtml(href)}">↳ Now in MIRA →</a>`;
  }
  function withMeta(item, content) {
    return `<div class="catalog-item" data-item-id="${escapeHtml(item.id)}">${content}${mergedLink(item)}${changelogLink(item)}</div>`;
  }
  function matches(item) {
    const haystack = [item.title, item.description, item.category, ...(item.badges || []), ...(item.technologies || [])].join(' ').toLowerCase();
    return (!state.query || haystack.includes(state.query)) && (state.category === 'all' || familyOf(item) === state.category) && (!state.favoritesOnly || isFavorite(item));
  }
  /* "Featured first": the showcase in its own order, then the featured, then the rest. */
  function rank(item) { return item.showcase || (item.featured ? 100 : 200); }
  function sorted(items) {
    return items.slice().sort((a, b) => state.sort === 'alpha' ? a.title.localeCompare(b.title) : rank(a) - rank(b) || a.title.localeCompare(b.title));
  }
  /* ---- raccolta "Quiz": tutti i quiz in un'unica card ---- */
  const QUIZ_GROUP = { category: 'quiz', hubId: 'quiz-lab', title: 'Quiz & Personality', icon: '🎯' };

  function groupBadges(children) {
    const freq = {};
    children.forEach((c) => (c.badges || []).forEach((b) => { freq[b] = (freq[b] || 0) + 1; }));
    return Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 3);
  }
  function groupItem(item, favorite) {
    const desc = String(item.description || '');
    const short = desc.length > 110 ? desc.slice(0, 110).replace(/\s+\S*$/, '') + '…' : desc;
    return `<div class="catalog-group__item${favorite ? ' is-favorite' : ''}">
      <a class="catalog-group__link" href="${escapeHtml(resolveHref(item))}" data-card-id="${escapeHtml(item.id)}">
        <span class="catalog-group__icon" aria-hidden="true">${escapeHtml(item.icon || '❓')}</span>
        <span class="catalog-group__text">
          <span class="catalog-group__title">${escapeHtml(item.title)}</span>
          <span class="catalog-group__desc">${escapeHtml(short)}</span>
          <span class="catalog-group__version">${versionBadges(item)}</span>
        </span>
      </a>
      <button class="catalog-group__fav" type="button" aria-label="${favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${favorite}" data-favorite-id="${escapeHtml(item.id)}">${favorite ? '★' : '☆'}</button>
      ${mergedLink(item)}
    </div>`;
  }
  function groupCard({ hub, children }, index) {
    const badges = groupBadges(children).map((b) => `<span class="catalog-badge">${escapeHtml(b)}</span>`).join('');
    const hubLink = hub ? `<a class="catalog-group__hub" href="${escapeHtml(resolveHref(hub))}">🧪 ${escapeHtml(hub.title)} — apri la collezione →</a>` : '';
    const hubMeta = hub || getItems().find((item) => item.id === QUIZ_GROUP.hubId) || null;
    return `<div class="catalog-card catalog-card--group" data-card-id="quiz-collection">
      <div class="catalog-card__header">
        <span class="catalog-card__icon" aria-hidden="true">${escapeHtml(QUIZ_GROUP.icon)}</span>
        <span class="catalog-card__index">${String(index + 1).padStart(2, '0')} · collection</span>
      </div>
      <h3 class="catalog-card__title">${escapeHtml(QUIZ_GROUP.title)} <span class="catalog-group__count">${children.length}</span></h3>
      <p class="catalog-card__description">Tutti i quiz in un’unica card: personalità, cultura, demenziali e test seri. Scegli un quiz qui sotto o apri il lab completo.</p>
      <div class="catalog-badges">${badges}</div>
      ${hubMeta ? `<div class="catalog-card__version">${versionBadges(hubMeta)}</div>` : ''}
      <div class="catalog-group__grid">${children.map((c) => groupItem(c, isFavorite(c))).join('')}</div>
      <div class="catalog-card__footer">
        <span class="catalog-card__meta">Quiz · ${children.length} test</span>
        <span>${hubLink}${hubMeta ? changelogLink(hubMeta) : ''}</span>
      </div>
    </div>`;
  }
  function card(item, index) {
    const favorite = isFavorite(item);
    const badges = (item.badges || []).slice(0, 3).map((badge) => `<span class="catalog-badge">${escapeHtml(badge)}</span>`).join('');
    return `<a class="catalog-card ${favorite ? 'is-favorite' : ''}" href="${escapeHtml(resolveHref(item))}" data-card-id="${escapeHtml(item.id)}">
      <div class="catalog-card__header"><span class="catalog-card__icon" aria-hidden="true">${escapeHtml(item.icon || '◈')}</span><span class="catalog-card__index">${String(index + 1).padStart(2, '0')}</span></div>
      <h3 class="catalog-card__title">${escapeHtml(item.title)}</h3>
      <p class="catalog-card__description">${escapeHtml(item.description)}</p>
      <div class="catalog-badges">${badges}</div>
      <div class="catalog-card__version">${versionBadges(item)}</div>
      <div class="catalog-card__footer"><span class="catalog-card__meta">${escapeHtml(labels[item.category] || item.category)} · Open →</span><button class="catalog-card__favorite" type="button" aria-label="${favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${favorite}" data-favorite-id="${escapeHtml(item.id)}">${favorite ? '★' : '☆'}</button></div>
    </a>`;
  }
  /* ---- shelves: showcase, main list, closed archive ---- */
  function stack(item, index) {
    let content;
    if (!item.addOns) {
      content = card(item, index);
    } else {
      const siteRoot = getRoot()?.dataset.siteRoot || '';
      const links = item.addOns.map((extra) => `<a href="${escapeHtml(siteRoot + extra.href)}">${escapeHtml(extra.label)}</a>`).join('');
      content = `<div class="catalog-stack">${card(item, index)}<p class="catalog-addons"><span>Add-ons</span>${links}</p></div>`;
    }
    return withMeta(item, content);
  }
  function heading(text, count) {
    return `<h3 class="catalog-heading">${text} <span class="catalog-group__count">${count}</span></h3>`;
  }
  function shelves() {
    const all = getItems();
    const found = sorted(all.filter(matches));
    const main = found.filter((item) => !item.archived);
    const old = found.filter((item) => item.archived);
    const untouched = !state.query && state.category === 'all' && !state.favoritesOnly && state.sort === 'featured';
    /* A search has to show what it found, even inside the archive. */
    const forced = old.length > 0 && Boolean(state.query || state.favoritesOnly || !main.length);

    let html = '';
    if (untouched) {
      const show = main.filter((item) => item.showcase);
      const rest = main.filter((item) => !item.showcase);
      if (show.length) html += `${heading('Showcase', show.length)}<div class="catalog-showcase">${show.map(stack).join('')}</div>${heading('All games', rest.length)}`;
      html += rest.map((item, i) => stack(item, i + show.length)).join('');
    } else {
      html += main.map(stack).join('');
    }
    if (old.length) {
      html += `<details class="catalog-archive"${forced || state.archiveOpen ? ' open' : ''}${forced ? ' data-forced' : ''}>
        <summary><span>Archive <span class="catalog-group__count">${old.length}</span></span><small>Other versions, classics and small experiments, all still playable.</small></summary>
        <div class="catalog-group__grid">${old.map((item) => groupItem(item, isFavorite(item))).join('')}</div>
      </details>`;
    }
    const total = all.length;
    const archived = all.filter((item) => item.archived).length;
    const name = getRoot().dataset.catalog;
    const status = untouched
      ? `${total - archived} ${name}${archived ? ` · ${archived} more in the archive` : ''}`
      : `Showing ${found.length} of ${total} ${name}${old.length ? ` · ${old.length} in the archive` : ''}`;
    return { html, status };
  }
  function bindFavorites(rootEl) {
    rootEl.querySelectorAll('[data-favorite-id]').forEach((button) => button.addEventListener('click', (event) => {
      event.preventDefault(); event.stopPropagation();
      const item = getItems().find((entry) => entry.id === button.dataset.favoriteId);
      if (item) { setFavorite(item, !isFavorite(item)); render(); }
    }));
  }

  function render() {
    const rootEl = getRoot(); if (!rootEl) return;
    const grid = rootEl.querySelector('[data-catalog-grid]');
    if (!grid) return;

    // La raccolta quiz vive solo nell'archivio dei progetti;
    // negli altri cataloghi (es. games) i quiz sono giochi veri e restano card singole.
    if ((rootEl.dataset.catalog || '') !== 'projects') {
      const view = shelves();
      grid.innerHTML = view.html || `<div class="catalog-empty">${escapeHtml(tr('empty', 'No matching items. Clear a filter or try another search.'))}</div>`;
      const status = rootEl.querySelector('[data-catalog-status]');
      if (status) status.textContent = view.status;
      const archive = grid.querySelector('.catalog-archive:not([data-forced])');
      archive?.addEventListener('toggle', () => { if (archive.isConnected) state.archiveOpen = archive.open; });
      bindFavorites(rootEl);
      return;
    }

    const items = getItems();
    const quiz = items.filter((i) => i.category === QUIZ_GROUP.category);
    const rest = items.filter((i) => i.category !== QUIZ_GROUP.category);
    const hub = quiz.find((i) => i.id === QUIZ_GROUP.hubId) || null;
    const children = quiz.filter((i) => i !== hub);
    const catOk = state.category === 'all' || state.category === QUIZ_GROUP.category;

    const restActive = rest.filter((item) => !item.archived);
    const restArchived = rest.filter((item) => item.archived);
    const restMatched = sorted(restActive.filter(matches));
    const archivedMatched = sorted(restArchived.filter(matches));
    const childrenMatched = catOk ? sorted(children.filter(matches)) : [];
    const hubMatched = !!(catOk && hub && matches(hub));
    const showGroup = !!(childrenMatched.length || hubMatched);

    // ordina le card visibili (la raccolta quiz partecipa come una card)
    const ordered = [];
    restMatched.forEach((i) => ordered.push({ kind: 'item', item: i }));
    if (showGroup) ordered.push({
      kind: 'group',
      featured: childrenMatched.some((c) => c.featured),
      title: QUIZ_GROUP.title
    });
    ordered.sort((a, b) => {
      const at = (a.item || a).title, bt = (b.item || b).title;
      const af = (a.item || a).featured, bf = (b.item || b).featured;
      return state.sort === 'alpha' ? at.localeCompare(bt) : Number(bf) - Number(af) || at.localeCompare(bt);
    });

    let html = ordered.length ? ordered.map((entry, i) => entry.kind === 'group'
      ? groupCard({ hub: hubMatched ? hub : null, children: childrenMatched }, i)
      : withMeta(entry.item, card(entry.item, i))).join('')
      : (archivedMatched.length
        ? ''
        : `<div class="catalog-empty">${escapeHtml(tr('empty', 'No matching items. Clear a filter or try another search.'))}</div>`);
    if (archivedMatched.length) {
      const forced = Boolean(state.query || state.favoritesOnly);
      html += `<details class="catalog-archive"${forced || state.archiveOpen ? ' open' : ''}${forced ? ' data-forced' : ''}>
        <summary><span>Archive <span class="catalog-group__count">${archivedMatched.length}</span></span><small>Source experiments now merged into MIRA; original URLs stay live.</small></summary>
        <div class="catalog-group__grid">${archivedMatched.map((item) => groupItem(item, isFavorite(item))).join('')}</div>
      </details>`;
    }
    grid.innerHTML = html;
    const archive = grid.querySelector('.catalog-archive:not([data-forced])');
    archive?.addEventListener('toggle', () => { if (archive.isConnected) state.archiveOpen = archive.open; });

    const visibleCount = restMatched.length + childrenMatched.length + (hubMatched ? 1 : 0);
    const totalCount = rest.length + children.length + (hub ? 1 : 0);
    const status = rootEl.querySelector('[data-catalog-status]');
    const catName = tr(`types.${rootEl.dataset.catalog}`, rootEl.dataset.catalog);
    if (status) status.textContent = tr('showing', 'Showing {visible} of {total} {type}')
      .replace('{visible}', visibleCount)
      .replace('{total}', totalCount)
      .replace('{type}', catName);
    bindFavorites(rootEl);
  }
  function renderFilters() {
    const rootEl = getRoot(); if (!rootEl) return;
    const fam = families();
    const present = new Set(getItems().map(familyOf));
    const used = fam ? fam.filter(([id]) => present.has(id)).map(([id]) => id) : [...present];
    const name = (id) => tr(`categories.${id}`, (fam && fam.find(([f]) => f === id)?.[1]) || labels[id] || id);
    const filters = rootEl.querySelector('[data-catalog-filters]');
    filters.innerHTML = ['all', ...used].map((category) => `<button class="catalog-filter" type="button" data-category="${category}" aria-pressed="${state.category === category}">${escapeHtml(name(category))}</button>`).join('');
    filters.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.category; renderFilters(); render(); }));
  }
  function init() {
    const rootEl = getRoot(); if (!rootEl) return;
    const search = rootEl.querySelector('[data-catalog-search]');
    const sort = rootEl.querySelector('[data-catalog-sort]');
    const favorites = rootEl.querySelector('[data-catalog-favorites]');
    const clear = rootEl.querySelector('[data-catalog-clear]');
    const updateFavText = () => {
      if (!favorites) return;
      favorites.textContent = state.favoritesOnly
        ? tr('showing_favorites', 'Showing favorites')
        : tr('favorites_only', 'Favorites only');
    };
    search?.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); render(); });
    sort?.addEventListener('change', () => { state.sort = sort.value; render(); });
    favorites?.addEventListener('click', () => { state.favoritesOnly = !state.favoritesOnly; favorites.setAttribute('aria-pressed', String(state.favoritesOnly)); updateFavText(); render(); });
    clear?.addEventListener('click', () => { state.query = ''; state.category = 'all'; state.sort = 'featured'; state.favoritesOnly = false; if (search) search.value = ''; if (sort) sort.value = 'featured'; if (favorites) { favorites.setAttribute('aria-pressed', 'false'); updateFavText(); } state.archiveOpen = false; renderFilters(); render(); });
    root.addEventListener('portfolio:langchange', () => { updateFavText(); renderFilters(); render(); });
    renderFilters(); render();
  }
  root.Catalog = { init, render };
  function start() {
    init();
    if (root.PORTFOLIO_VERSION_META) {
      root.PORTFOLIO_VERSION_META.load().then((meta) => {
        versionMeta = meta;
        render();
      });
    }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
}(window));
