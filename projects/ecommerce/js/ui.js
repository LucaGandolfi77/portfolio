/* Matcha Gacha — HTML views, modals, toast and gacha rendering */
import {
  CATEGORIES, NORMAL_CATEGORIES, CHAOS_CATEGORIES, ITEMS, ITEM_BY_ID,
  CHESTS, CHEST_BY_ID, UPGRADES, UPGRADE_BY_ID, MILESTONES, RARITIES,
  TOTAL_ITEMS, NORMAL_TOTAL, CHAOS_TOTAL, CHAOS_UNLOCK_NORMAL, CHAOS_CATEGORY_STEP
} from './catalog.js';
import { t, tr, getLang } from './i18n.js';
import {
  fmt, shopPrice, chaosUnlocked, categoryUnlocked, categoryOwned,
  normalOwnedCount, chaosOwnedCount, totalOwned, upgradeCost, chestPrice,
  previousChaosCategory
} from './economy.js';

const $ = (id) => document.getElementById(id);

export function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function rarityName(index) {
  return tr(RARITIES[index] && RARITIES[index].name);
}

export function chestImg(kind, state = 'closed') {
  return `assets/blender/chests/${kind}-${state}.webp`;
}

export function itemArtHTML(item, extra = '') {
  if (item.art) {
    return `<img class="mg-item__art ${extra}" src="assets/blender/items/item-${item.art}.webp" alt="" loading="lazy" decoding="async">`;
  }
  return `<span class="mg-item__emoji ${extra}" aria-hidden="true">${item.emoji}</span>`;
}

/* ------------------------------------------------------------------ toasts & modals */

let toastTimer = 0;
export function toast(message, ms = 2300) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

let lastFocus = null;
let modalKeyHandler = null;

function focusable(container) {
  return Array.from(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
    .filter(el => !el.disabled && !el.hidden && el.getClientRects().length > 0);
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  document.documentElement.classList.remove('mg-modal-open');
  if (modalKeyHandler) {
    document.removeEventListener('keydown', modalKeyHandler);
    modalKeyHandler = null;
  }
  if (restore && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  lastFocus = null;
}

export function openModal({ title, body, actions = [] }) {
  const modal = $('modal');
  const box = modal && modal.querySelector('.mg-modal__box');
  const titleEl = $('modalTitle'), bodyEl = $('modalBody'), actionsEl = $('modalActions');
  if (!modal || !box || !titleEl || !bodyEl || !actionsEl) return;
  lastFocus = document.activeElement;
  titleEl.textContent = title || '';
  bodyEl.innerHTML = body || '';
  actionsEl.innerHTML = '';
  let settled = false;
  const finish = (fn) => {
    if (settled) return;
    settled = true;
    closeModal(true);
    if (typeof fn === 'function') fn();
  };
  const list = actions && actions.length ? actions : [{ label: t('ok'), primary: true }];
  list.forEach((action, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mg-btn ' + (action.primary ? 'mg-btn--gold' : 'mg-btn--ghost');
    button.textContent = action.label;
    button.addEventListener('click', () => finish(action.fn));
    actionsEl.appendChild(button);
    if (index === 0) setTimeout(() => button.focus(), 0);
  });
  modal.classList.remove('hidden');
  document.documentElement.classList.add('mg-modal-open');
  modalKeyHandler = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); finish(null); return; }
    if (event.key !== 'Tab') return;
    const items = focusable(box);
    if (!items.length) { event.preventDefault(); box.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', modalKeyHandler);
}

/* ------------------------------------------------------------------ nav */

const NAV_ITEMS = [
  { view: 'shop', icon: '🛍️', key: 'navShop' },
  { view: 'chests', icon: '🎁', key: 'navChests' },
  { view: 'collection', icon: '🏆', key: 'navCollection' },
  { view: 'upgrades', icon: '⚡', key: 'navUpgrades' },
  { view: 'chaos', icon: '🌀', key: 'navChaos' }
];

export function navHTML(view, state) {
  const chaos = chaosUnlocked(state);
  return NAV_ITEMS.map(item => {
    const active = item.view === view;
    const lock = item.view === 'chaos' && !chaos ? '<span class="mg-nav__lock" aria-hidden="true">🔒</span>' : '';
    return `<button type="button" class="mg-nav__btn${active ? ' is-active' : ''}" role="tab" aria-selected="${active}" data-action="view" data-view="${item.view}" id="nav-${item.view}">
      <span class="mg-nav__ico" aria-hidden="true">${item.icon}</span><span>${esc(t(item.key))}</span>${lock}
    </button>`;
  }).join('');
}

/* ------------------------------------------------------------------ items */

function itemCardHTML(item, state, options = {}) {
  const owned = !!state.owned[item.id];
  const rarity = RARITIES[item.rarity];
  const price = options.price != null ? options.price : shopPrice(item, state);
  const canAfford = state.coins >= price;
  const badge = item.chestOnly ? `<span class="mg-tag mg-tag--chest">🎁 ${esc(t('chestOnly'))}</span>` : '';
  let button;
  if (owned) {
    button = `<button type="button" class="mg-btn mg-btn--disabled mg-item__buy" disabled>✓ ${esc(t('owned'))}</button>`;
  } else if (item.chestOnly) {
    button = `<button type="button" class="mg-btn mg-btn--ghost mg-item__buy" data-action="goto" data-view="chests">${esc(t('chestOnly'))}</button>`;
  } else {
    button = `<button type="button" class="mg-btn ${canAfford ? 'mg-btn--gold' : 'mg-btn--ghost'} mg-item__buy" data-action="${options.offer ? 'offer-buy' : 'buy'}" data-id="${item.id}"${options.offer ? ` data-price="${price}"` : ''}>🪙 ${esc(fmt(price))}</button>`;
  }
  const offerBadge = options.discount ? `<span class="mg-tag mg-tag--offer">${esc(t('offerOff', { n: Math.round(options.discount * 100) }))}</span>` : '';
  const art = options.compact && !item.art ? `<span class="mg-item__emoji" aria-hidden="true">${item.emoji}</span>` : itemArtHTML(item);
  return `<article class="mg-item rarity-${rarity.id}${owned ? ' is-owned' : ''}${item.chestOnly ? ' is-chestonly' : ''}" data-item="${item.id}">
    <div class="mg-item__media">
      ${art}
      <div class="mg-item__tags">${offerBadge}${badge}</div>
      ${owned ? '<span class="mg-item__check" aria-hidden="true">✓</span>' : ''}
    </div>
    <div class="mg-item__body">
      <span class="mg-rarity">${esc(rarityName(item.rarity))}</span>
      <h3 class="mg-item__name">${esc(item.name)}</h3>
      <p class="mg-item__income">+${esc(fmt(item.income))}${esc(t('perSecond'))}</p>
      ${button}
    </div>
  </article>`;
}

/* ------------------------------------------------------------------ shop */

export function shopHTML(state, viewState, offers) {
  const activeOffers = (offers || []).filter(o => !state.owned[o.id]);
  const offerCards = activeOffers.map((offer, i) => {
    const item = offer.item;
    const rarity = RARITIES[item.rarity];
    return `<article class="mg-offer rarity-${rarity.id}" data-item="${item.id}">
      <div class="mg-offer__media">${itemArtHTML(item)}</div>
      <div class="mg-offer__body">
        <span class="mg-tag mg-tag--offer">${esc(t('offerOff', { n: Math.round(offer.discount * 100) }))}</span>
        <h3>${esc(item.name)}</h3>
        <div class="mg-offer__price"><b>🪙 ${esc(fmt(offer.price))}</b><s>${esc(fmt(offer.base))}</s></div>
        <button type="button" class="mg-btn mg-btn--gold" data-action="offer-buy" data-id="${item.id}" data-price="${offer.price}">${esc(t('buy'))}</button>
      </div>
      <span class="mg-offer__timer" data-offer-timer></span>
    </article>`;
  }).join('');

  const cats = NORMAL_CATEGORIES;
  const activeCat = viewState.shopCat || 'all';
  const query = (viewState.shopSearch || '').trim().toLowerCase();
  let items = state ? ITEMS.filter(i => i.mode === 'normal') : [];
  if (activeCat !== 'all') items = items.filter(i => i.cat === activeCat);
  if (query) items = items.filter(i => i.name.toLowerCase().includes(query));

  const chips = [`<button type="button" class="mg-chip${activeCat === 'all' ? ' is-active' : ''}" data-action="shop-cat" data-cat="all">${esc(t('allCategories'))}</button>`]
    .concat(cats.map(cat => `<button type="button" class="mg-chip${activeCat === cat.id ? ' is-active' : ''}" data-action="shop-cat" data-cat="${cat.id}">${cat.icon} ${esc(tr(cat.name))}</button>`))
    .join('');

  const grid = items.length
    ? items.map(item => itemCardHTML(item, state)).join('')
    : `<p class="mg-empty">${esc(t('noResults'))}</p>`;

  return `
    <div class="mg-view__head">
      <div>
        <h2>${esc(t('shopTitle'))}</h2>
        <p>${esc(t('shopSub'))}</p>
      </div>
      <div class="mg-offer-clock" id="offerClock"></div>
    </div>
    ${offerCards ? `<section class="mg-offers" aria-label="${esc(t('offers'))}"><h3 class="mg-subhead">✨ ${esc(t('offers'))}</h3><div class="mg-offers__row">${offerCards}</div></section>` : ''}
    <div class="mg-toolbar">
      <label class="mg-search" for="shopSearch">
        <span aria-hidden="true">🔍</span>
        <input id="shopSearch" type="search" value="${esc(viewState.shopSearch || '')}" placeholder="${esc(t('search'))}" autocomplete="off" aria-label="${esc(t('search'))}">
      </label>
      <div class="mg-chips" role="group" aria-label="${esc(t('shopTitle'))}">${chips}</div>
    </div>
    <div class="mg-grid" id="shopGrid">${grid}</div>`;
}

/* ------------------------------------------------------------------ chests */

function oddsHTML(chest) {
  return RARITIES.map((rarity, index) => {
    const weight = chest.weights[index] || 0;
    if (weight <= 0) return '';
    const pct = weight * 100;
    const text = pct >= 1 ? pct.toFixed(pct < 10 ? 1 : 0) : pct.toFixed(2);
    return `<span class="mg-odds rarity-${rarity.id}"><i></i>${esc(tr(rarity.name))} ${text}%</span>`;
  }).join('');
}

function pityHTML(chest, state) {
  const p = state.pity[chest.id] || { pulls: 0, sinceEpic: 0, sinceLegendary: 0, sinceNew: 0 };
  const lamp = state.upgrades.lamp || 0;
  const parts = [];
  const newEvery = Math.max(5, chest.pity.newEvery - lamp);
  parts.push(`<span class="mg-pity">${esc(t('pityNew', { n: Math.max(1, newEvery - p.sinceNew) }))}</span>`);
  if (chest.pity.epicEvery > 0 && chest.minRarity < 2) {
    parts.push(`<span class="mg-pity">${esc(t('pityEpic', { n: Math.max(1, chest.pity.epicEvery - p.sinceEpic) }))}</span>`);
  }
  if (chest.pity.legendaryEvery > 0) {
    parts.push(`<span class="mg-pity">${esc(t('pityLegendary', { n: Math.max(1, chest.pity.legendaryEvery - p.sinceLegendary) }))}</span>`);
  }
  return parts.join('');
}

export function turntableHTML() {
  return `<div class="mg-turntable-wrap">
    <div class="mg-turntable" id="turntable" tabindex="0" role="img" aria-label="3D matcha chest turntable">
      <img id="turntableImg" src="assets/blender/turntable/chest-00.webp" alt="" draggable="false">
    </div>
    <span class="mg-turntable__hint">↔ 3D Blender chest</span>
  </div>`;
}

export function chestsHTML(state) {
  const chaos = chaosUnlocked(state);
  const cards = CHESTS.map(chest => {
    const locked = chest.chaosOnly && !chaos;
    const price1 = chestPrice(chest, 1);
    const price10 = chestPrice(chest, 10);
    const cur = chest.currency === 'leaves' ? '🍃' : '🪙';
    const disabled = locked ? ' disabled' : '';
    return `<article class="mg-chest rarity-${chest.tier}${locked ? ' is-locked' : ''}" data-chest="${chest.id}">
      <div class="mg-chest__stage">
        <img class="mg-chest__img" src="${chestImg(chest.id, 'closed')}" alt="" loading="lazy" decoding="async">
        <span class="mg-chest__tier">${chest.icon} ${esc(tr(chest.name))}</span>
      </div>
      <div class="mg-chest__body">
        <h3>${esc(tr(chest.name))}</h3>
        <p>${esc(tr(chest.desc))}</p>
        <div class="mg-odds-row">${oddsHTML(chest)}</div>
        <div class="mg-pity-row">${pityHTML(chest, state)}</div>
        ${locked ? `<p class="mg-locked-note">🔒 ${esc(t('chestLocked'))}</p>` : ''}
        <div class="mg-chest__actions">
          <button type="button" class="mg-btn mg-btn--gold" data-action="open-chest" data-chest="${chest.id}" data-count="1"${disabled}>${esc(t('open'))} · ${cur} ${esc(fmt(price1))}</button>
          <button type="button" class="mg-btn" data-action="open-chest" data-chest="${chest.id}" data-count="10"${disabled}>${esc(t('open10'))} · ${cur} ${esc(fmt(price10))}</button>
        </div>
      </div>
    </article>`;
  }).join('');
  return `
    <div class="mg-view__head">
      <div>
        <h2>${esc(t('chestsTitle'))}</h2>
        <p>${esc(t('chestsSub'))}</p>
      </div>
      ${turntableHTML()}
    </div>
    <div class="mg-chests">${cards}</div>`;
}

/* ------------------------------------------------------------------ collection */

export function collectionHTML(state, viewState) {
  const normal = normalOwnedCount(state);
  const chaos = chaosOwnedCount(state);
  const all = totalOwned(state);
  const unlocked = chaosUnlocked(state);
  const activeCat = viewState.collCat || 'bar';
  const query = (viewState.collSearch || '').trim().toLowerCase();

  const catChips = CATEGORIES.map(cat => {
    const open = categoryUnlocked(state, cat.id);
    const count = categoryOwned(state, cat.id);
    return `<button type="button" class="mg-chip${cat.id === activeCat ? ' is-active' : ''}${cat.mode === 'chaos' ? ' mg-chip--chaos' : ''}" data-action="coll-cat" data-cat="${cat.id}"${open ? '' : ' disabled'}>
      ${open ? cat.icon : '🔒'} ${esc(tr(cat.name))} <b>${count}/12</b>
    </button>`;
  }).join('');

  let items;
  let selectedCat = CATEGORIES.find(c => c.id === activeCat) || NORMAL_CATEGORIES[0];
  if (!categoryUnlocked(state, selectedCat.id)) selectedCat = NORMAL_CATEGORIES[0];
  if (query) {
    items = ITEMS.filter(i => i.name.toLowerCase().includes(query) &&
      (i.mode === 'normal' || (unlocked && categoryUnlocked(state, i.cat))));
  } else {
    items = selectedCat.items.map(id => ITEM_BY_ID[id]);
  }

  const grid = items.map(item => {
    const owned = !!state.owned[item.id];
    const rarity = RARITIES[item.rarity];
    if (!owned) {
      return `<article class="mg-slot rarity-${rarity.id} is-missing" data-item="${item.id}">
        <div class="mg-slot__media"><span aria-hidden="true">?</span></div>
        <div class="mg-slot__body"><span class="mg-rarity">${esc(rarityName(item.rarity))}</span><h4>${esc(t('missing'))}</h4><p>${item.chestOnly ? '🎁' : '🛍️'}</p></div>
      </article>`;
    }
    return `<article class="mg-slot rarity-${rarity.id} is-owned" data-item="${item.id}">
      <div class="mg-slot__media">${itemArtHTML(item)}</div>
      <div class="mg-slot__body"><span class="mg-rarity">${esc(rarityName(item.rarity))}</span><h4>${esc(item.name)}</h4><p>+${esc(fmt(item.income))}${esc(t('perSecond'))}</p></div>
    </article>`;
  }).join('');

  const milestones = MILESTONES.map(m => {
    const done = state.milestones.includes(m.id);
    const count = m.metric === 'normal' ? normal : m.metric === 'chaos' ? chaos : all;
    return `<div class="mg-milestone${done ? ' is-done' : ''}">
      <span class="mg-milestone__icon" aria-hidden="true">${done ? '✅' : '🎯'}</span>
      <div><b>${esc(m.metric === 'normal' ? t('normal') : m.metric === 'chaos' ? t('chaosMode') : t('collection'))} · ${Math.min(count, m.target)}/${m.target}</b><small>${done ? esc(t('milestoneDone')) : esc(t('milestoneReward', { leaves: m.leaves }))}</small></div>
    </div>`;
  }).join('');

  const modeChips = `<button type="button" class="mg-chip${selectedCat.mode === 'normal' ? ' is-active' : ''}" data-action="coll-mode" data-mode="normal">🍵 ${esc(t('normal'))} ${normal}/${NORMAL_TOTAL}</button>
    <button type="button" class="mg-chip${selectedCat.mode === 'chaos' ? ' is-active' : ''}" data-action="coll-mode" data-mode="chaos"${unlocked ? '' : ' disabled'}>🌀 ${esc(t('chaosMode'))} ${chaos}/${CHAOS_TOTAL}</button>`;

  return `
    <div class="mg-view__head">
      <div>
        <h2>${esc(t('collectionTitle'))}</h2>
        <p>${esc(t('collectionSub'))}</p>
      </div>
    </div>
    <div class="mg-progress-card glass">
      <div class="mg-progress"><span>${esc(t('ownedOf', { owned: all, total: TOTAL_ITEMS }))}</span><div class="mg-bar"><i style="width:${(all / TOTAL_ITEMS * 100).toFixed(1)}%"></i></div></div>
      <div class="mg-progress"><span>🍵 ${normal}/${NORMAL_TOTAL}</span><div class="mg-bar mg-bar--normal"><i style="width:${(normal / NORMAL_TOTAL * 100).toFixed(1)}%"></i></div></div>
      <div class="mg-progress"><span>🌀 ${chaos}/${CHAOS_TOTAL}</span><div class="mg-bar mg-bar--chaos"><i style="width:${(chaos / CHAOS_TOTAL * 100).toFixed(1)}%"></i></div></div>
    </div>
    <div class="mg-toolbar">
      <label class="mg-search" for="collSearch">
        <span aria-hidden="true">🔍</span>
        <input id="collSearch" type="search" value="${esc(viewState.collSearch || '')}" placeholder="${esc(t('searchCollection'))}" autocomplete="off" aria-label="${esc(t('searchCollection'))}">
      </label>
      <div class="mg-chips">${modeChips}</div>
    </div>
    <div class="mg-chips mg-chips--cats" role="group" aria-label="${esc(t('collectionTitle'))}">${catChips}</div>
    <div class="mg-slots">${grid || `<p class="mg-empty">${esc(t('noResults'))}</p>`}</div>
    <h3 class="mg-subhead">🏅 ${esc(t('milestones'))}</h3>
    <div class="mg-milestones">${milestones}</div>`;
}

/* ------------------------------------------------------------------ upgrades */

export function upgradesHTML(state) {
  const cards = UPGRADES.map(upgrade => {
    const level = state.upgrades[upgrade.id] || 0;
    const maxed = level >= upgrade.max;
    const cost = upgradeCost(upgrade.id, level);
    const can = state.coins >= cost;
    return `<article class="mg-upgrade${maxed ? ' is-max' : ''}">
      <div class="mg-upgrade__icon" aria-hidden="true">${upgrade.icon}</div>
      <div class="mg-upgrade__body">
        <div class="mg-upgrade__top"><h3>${esc(tr(upgrade.name))}</h3><span class="mg-level">${maxed ? esc(t('maxLevel')) : esc(t('level', { n: level }))}</span></div>
        <p>${esc(tr(upgrade.desc))}</p>
        <button type="button" class="mg-btn ${maxed ? 'mg-btn--disabled' : can ? 'mg-btn--gold' : 'mg-btn--ghost'}" data-action="buy-upgrade" data-id="${upgrade.id}"${maxed ? ' disabled' : ''}>
          ${maxed ? esc(t('maxLevel')) : `⚡ ${esc(t('upgrade'))} · 🪙 ${esc(fmt(cost))}`}
        </button>
      </div>
    </article>`;
  }).join('');
  return `
    <div class="mg-view__head">
      <div><h2>${esc(t('upgradesTitle'))}</h2><p>${esc(t('upgradesSub'))}</p></div>
    </div>
    <div class="mg-upgrades">${cards}</div>`;
}

/* ------------------------------------------------------------------ chaos */

export function chaosHTML(state, viewState) {
  const unlocked = chaosUnlocked(state);
  if (!unlocked) {
    const owned = normalOwnedCount(state);
    return `
      <div class="mg-view__head"><div><h2>${esc(t('chaosTitle'))}</h2></div></div>
      <section class="mg-chaos-lock glass">
        <img src="${chestImg('chaos', 'closed')}" alt="" loading="lazy" decoding="async">
        <h3>🔒 ${esc(t('chaosLocked'))}</h3>
        <p>${esc(t('chaosLockedHint', { n: CHAOS_UNLOCK_NORMAL, owned }))}</p>
        <div class="mg-bar mg-bar--chaos"><i style="width:${Math.min(100, owned / CHAOS_UNLOCK_NORMAL * 100).toFixed(1)}%"></i></div>
        <button type="button" class="mg-btn mg-btn--gold" data-action="goto" data-view="shop">${esc(t('navShop'))}</button>
      </section>`;
  }
  const activeCat = viewState.chaosCat || 'persone';
  let selected = CHAOS_CATEGORIES.find(c => c.id === activeCat) || CHAOS_CATEGORIES[0];
  if (!categoryUnlocked(state, selected.id)) selected = CHAOS_CATEGORIES[0];
  const chips = CHAOS_CATEGORIES.map((cat, index) => {
    const open = categoryUnlocked(state, cat.id);
    const count = categoryOwned(state, cat.id);
    const prev = previousChaosCategory(cat.id);
    const title = open ? '' : ` title="${esc(t('chaosCategoryLocked', { n: CHAOS_CATEGORY_STEP, prev: prev ? tr(prev.name) : '' }))}"`;
    return `<button type="button" class="mg-chip mg-chip--chaos${cat.id === selected.id ? ' is-active' : ''}" data-action="chaos-cat" data-cat="${cat.id}"${open ? '' : ' disabled'}${title}>
      ${open ? cat.icon : '🔒'} ${esc(tr(cat.name))} <b>${count}/12</b>
    </button>`;
  }).join('');
  const items = selected.items.map(id => ITEM_BY_ID[id]);
  const grid = items.map(item => itemCardHTML(item, state)).join('');
  const chaosChest = CHEST_BY_ID.chaos;
  return `
    <div class="mg-view__head">
      <div><h2>🌀 ${esc(t('chaosTitle'))}</h2><p>${esc(t('chaosReady'))}</p></div>
    </div>
    <div class="mg-chaos-banner glass">
      <img src="${chestImg('chaos', 'open')}" alt="" loading="lazy" decoding="async">
      <div class="mg-chaos-banner__copy">
        <h3>${esc(tr(chaosChest.name))}</h3>
        <p>${esc(t('chaosEarn'))}</p>
        <div class="mg-chaos-banner__actions">
          <button type="button" class="mg-btn mg-btn--gold" data-action="open-chest" data-chest="chaos" data-count="1">${esc(t('open'))} · 🍃 ${esc(fmt(chestPrice(chaosChest, 1)))}</button>
          <button type="button" class="mg-btn" data-action="open-chest" data-chest="chaos" data-count="10">${esc(t('open10'))} · 🍃 ${esc(fmt(chestPrice(chaosChest, 10)))}</button>
        </div>
      </div>
      <div class="mg-chaos-banner__pity">${pityHTML(chaosChest, state)}</div>
    </div>
    <div class="mg-chips mg-chips--cats" role="group" aria-label="${esc(t('chaosTitle'))}">${chips}</div>
    <div class="mg-grid">${grid}</div>`;
}

/* ------------------------------------------------------------------ gacha */

export function gachaStageHTML(chest, count) {
  return `<div class="mg-gacha__halo" aria-hidden="true"></div>
    <img class="mg-gacha__chest" src="${chestImg(chest.id, 'closed')}" alt="" draggable="false">
    <div class="mg-gacha__caption">
      <span class="mg-gacha__chestname">${chest.icon} ${esc(tr(chest.name))} · ×${count}</span>
      <span class="mg-gacha__taptext">${esc(t('tapToOpen'))}</span>
    </div>`;
}

export function gachaResultsHTML(result, chest) {
  const cards = result.results.map((entry, index) => {
    const item = entry.item;
    const rarity = RARITIES[entry.rarity];
    const dup = entry.duplicate
      ? `<span class="mg-gacha__dup">${esc(t('duplicate'))} +🍃${entry.duplicate.leaves} +🪙${fmt(entry.duplicate.coins)}</span>`
      : `<span class="mg-gacha__new">${esc(t('newItem'))}</span>`;
    return `<article class="mg-pull rarity-${rarity.id}${entry.isNew ? ' is-new' : ''}" style="--i:${index}">
      <div class="mg-pull__media">${itemArtHTML(item)}</div>
      <span class="mg-rarity">${esc(rarityName(entry.rarity))}</span>
      <h4>${esc(item.name)}</h4>
      ${dup}
    </article>`;
  }).join('');
  const title = chest.id === 'chaos' ? t('chaosTitle') : tr(chest.name);
  return {
    title: result.results.length > 1 ? `${title} · ${t('x10Title')}` : title,
    html: `<div class="mg-pulls${result.results.length > 1 ? ' mg-pulls--many' : ''}">${cards}</div>`
  };
}

export function gachaActionsHTML(canAgain, kind, count) {
  return `<button type="button" class="mg-btn mg-btn--gold" data-action="gacha-again" data-chest="${kind}" data-count="${count}"${canAgain ? '' : ' disabled'}>${esc(t('openAgain'))}</button>
    <button type="button" class="mg-btn mg-btn--ghost" data-action="gacha-close">${esc(t('close'))}</button>`;
}

/* ------------------------------------------------------------------ dispatch */

export function viewHTML(view, state, viewState, offers) {
  if (view === 'chests') return chestsHTML(state);
  if (view === 'collection') return collectionHTML(state, viewState);
  if (view === 'upgrades') return upgradesHTML(state);
  if (view === 'chaos') return chaosHTML(state, viewState);
  return shopHTML(state, viewState, offers);
}

export const ui = {
  esc, rarityName, chestImg, itemArtHTML, toast, closeModal, openModal,
  navHTML, shopHTML, chestsHTML, collectionHTML, upgradesHTML, chaosHTML,
  viewHTML, gachaStageHTML, gachaResultsHTML, gachaActionsHTML, turntableHTML
};
