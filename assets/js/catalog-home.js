(function (root) {
  'use strict';
  const catalog = root.PORTFOLIO_CATALOG;
  if (!catalog) return;

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const labels = { ai: 'AI', audio: 'Audio', 'computer-vision': 'Vision', creative: 'Creative', data: 'Data', engineering: 'Engineering', tools: 'Tools', games: 'Games', quiz: 'Quiz', arcade: 'Arcade', multiplayer: 'Multiplayer', cards: 'Cards', party: 'Party', strategy: 'Strategy', puzzle: 'Puzzle', story: 'Story', simulation: 'Simulation', action: 'Action', educational: 'Educational' };
  const symbols = { prototype: '◇', alpha: '◐', beta: '◆', 'release-candidate': '◈', stable: '●', maintenance: '▣', archived: '▤', 'rough-cut': '✂', 'final-cut': '★' };
  let versionMeta = null;

  function metaFor(item) { return versionMeta && versionMeta.resolve ? versionMeta.resolve(item.id) : null; }
  function versionLine(item) {
    const meta = metaFor(item);
    if (!meta) return '';
    return `<div class="catalog-card__version">
      <span class="version-badge">v${escapeHtml(meta.version)}</span>
      <span class="status-badge status-${escapeHtml(meta.status)}"><span aria-hidden="true">${symbols[meta.status] || '◈'}</span> ${escapeHtml(meta.statusLabel || meta.status)}</span>
      ${meta.preRelease ? '<span class="pre1-badge">Pre-1.0</span>' : ''}
      <span class="catalog-version-date">${escapeHtml(meta.updated)}</span>
    </div>`;
  }
  function changelogLink(item) {
    const meta = metaFor(item);
    if (!meta || !meta.changelogUrl) return '';
    return `<a class="catalog-item__changelog" href="${escapeHtml(meta.changelogUrl)}" target="_blank" rel="noopener noreferrer">Changelog ↗</a>`;
  }

  function mergedLink(item) {
    if (!item.mergedInto || !item.mergedHref) return '';
    return `<a class="catalog-merged" href="${escapeHtml(item.mergedHref)}">↳ Now in MIRA →</a>`;
  }
  function renderCards(container, items) {
    container.innerHTML = items.map((item, index) => `<div class="catalog-item" data-item-id="${escapeHtml(item.id)}">
      <a class="catalog-card" href="${escapeHtml(item.href)}">
      <div class="catalog-card__header"><span class="catalog-card__icon" aria-hidden="true">${escapeHtml(item.icon || item.emoji || '◈')}</span><span class="catalog-card__index">${String(index + 1).padStart(2, '0')}</span></div>
      <h3 class="catalog-card__title">${escapeHtml(item.title)}</h3>
      <p class="catalog-card__description">${escapeHtml(item.description)}</p>
      <div class="catalog-badges">${(item.badges || [item.badge]).filter(Boolean).slice(0, 3).map((badge) => `<span class="catalog-badge">${escapeHtml(badge)}</span>`).join('')}</div>
      ${versionLine(item)}
      <div class="catalog-card__footer"><span class="catalog-card__meta">${escapeHtml(labels[item.category] || item.category || 'Project')} · Open →</span></div>
    </a>${mergedLink(item)}${changelogLink(item)}</div>`).join('');
  }

  /* The other featured games wait in a closed section under the showcase. */
  function addMore(after, items) {
    if (!items.length || document.getElementById('gamesMore')) return;
    const more = document.createElement('details');
    more.id = 'gamesMore';
    more.className = 'home-more-games';
    more.innerHTML = `<summary>More featured games (${items.length})</summary><div class="catalog-grid" id="gamesMoreGrid"></div>`;
    after.after(more);
    renderCards(more.querySelector('#gamesMoreGrid'), items);
  }

  async function init() {
    versionMeta = root.PORTFOLIO_VERSION_META ? await root.PORTFOLIO_VERSION_META.load() : null;
    const footerVersion = document.querySelector('[data-website-version]');
    if (footerVersion && versionMeta && versionMeta.website) {
      const site = versionMeta.website;
      footerVersion.textContent = `Site v${site.version} · ${site.statusLabel}`;
    }
    const projects = document.getElementById('projectsContainer');
    const games = document.getElementById('gamesFeaturedGrid') || document.getElementById('gamesContainer');

    if (projects) {
      renderCards(projects, catalog.projects.filter(function (item) { return item.featured; }));
    }
    if (games) {
      const featured = catalog.games.filter(function (item) { return item.featured; });
      const showcase = featured.filter(function (item) { return item.showcase; }).sort(function (a, b) { return a.showcase - b.showcase; });
      renderCards(games, showcase.length ? showcase : featured);
      if (showcase.length) addMore(games, featured.filter(function (item) { return !item.showcase; }));
    }
    const legacy = document.getElementById('legacyGamesContainer');
    if (legacy) legacy.remove();
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
}(window));
