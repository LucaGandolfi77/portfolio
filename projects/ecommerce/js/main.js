/* Matcha Gacha — bootstrap, game loop, events, gacha controller and persistence */
import {
  CHEST_BY_ID, TOTAL_ITEMS, NORMAL_TOTAL, CHAOS_TOTAL, CATEGORIES, NORMAL_CATEGORIES,
  CHAOS_CATEGORIES, ITEM_BY_ID, RARITIES
} from './catalog.js';
import { detect, initLang, getLang, t, tr, applyStatic } from './i18n.js';
import {
  fmt, formatDuration, tapValue, incomePerSecond, tap, buyItem, buyUpgrade, upgradeCost,
  shopPrice, dailyOffers, openChest, rollChest, chestPrice, syncOrders, claimOrder,
  orderSecondsLeft, claimDaily, dailyStatus, offerEndsAt, claimOffline, offlineEarnings,
  dateKey, chaosUnlocked, normalOwnedCount, totalOwned, categoryUnlocked, MIN_OFFLINE_SECONDS
} from './economy.js';
import { state, save, clearSave } from './storage.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);
const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const prefersReducedMotion = () => !!(reducedQuery && reducedQuery.matches);

let view = 'shop';
let viewState = {
  shopCat: 'all', shopSearch: '',
  collCat: 'bar', collSearch: '',
  chaosCat: 'persone'
};
let lastTick = Date.now();
let lastDate = dateKey(Date.now());
let saveTimer = 0;
let gacha = null;
let pending = { milestones: [], chaos: false, completed: false };
let turnFrame = 0;
let turnDrag = null;
let lastHeader = '';

/* ------------------------------------------------------------------ header & retention */

function updateHeader(force = false) {
  const coins = $('coinsVal'), leaves = $('leavesVal'), income = $('incomeVal'), coll = $('collectionVal');
  if (!coins) return;
  const text = fmt(state.coins) + '|' + fmt(state.leaves) + '|' + fmt(incomePerSecond(state)) + '|' + totalOwned(state);
  if (!force && text === lastHeader) return;
  lastHeader = text;
  coins.textContent = fmt(state.coins);
  leaves.textContent = fmt(state.leaves);
  income.textContent = fmt(incomePerSecond(state));
  coll.textContent = `${totalOwned(state)} / ${TOTAL_ITEMS}`;
}

function updateRetention() {
  const now = Date.now();
  syncOrders(state, now);
  const daily = dailyStatus(state, now);
  const dailyBtn = $('dailyBtn'), dailyInfo = $('dailyInfo');
  if (dailyBtn) {
    dailyBtn.textContent = daily.canClaim ? t('dailyClaim') : t('dailyDone');
    dailyBtn.disabled = !daily.canClaim;
  }
  if (dailyInfo) dailyInfo.textContent = daily.canClaim ? t('dailyStreak', { n: daily.streak }) : '✓';
  const ordersCount = $('ordersCount'), orderTimer = $('orderTimer'), ordersBtn = $('ordersBtn');
  const count = state.orders.length;
  if (ordersCount) ordersCount.textContent = `${count}/3`;
  if (orderTimer) {
    orderTimer.textContent = count > 0
      ? `${t('claimOrder')} · ${fmt(state.orders[0].coins)}🪙 + ${state.orders[0].leaves}🍃`
      : t('orderNext', { time: formatDuration(orderSecondsLeft(state, now)) });
  }
  if (ordersBtn) {
    ordersBtn.disabled = count === 0;
    ordersBtn.textContent = t('claimOrder');
  }
  updateOfferClock(now);
}

function updateOfferClock(now = Date.now()) {
  const seconds = Math.max(0, Math.floor((offerEndsAt(now) - now) / 1000));
  const text = `${t('offersReset')} ${formatDuration(seconds)}`;
  const clock = $('offerClock');
  if (clock) clock.textContent = text;
  document.querySelectorAll('[data-offer-timer]').forEach(el => { el.textContent = text; });
}

function updateMode() {
  const chaos = (view === 'chaos' && chaosUnlocked(state)) || (gacha && gacha.kind === 'chaos');
  document.documentElement.dataset.mode = chaos ? 'chaos' : 'matcha';
}

function updateNav() {
  const nav = $('nav');
  if (nav) nav.innerHTML = ui.navHTML(view, state);
}

function renderView(focusSearch = null) {
  const host = $('view');
  if (!host) return;
  const offers = dailyOffers(state, Date.now());
  host.innerHTML = ui.viewHTML(view, state, viewState, offers);
  bindTurntable();
  updateOfferClock();
  if (focusSearch) {
    const input = document.getElementById(focusSearch);
    if (input) {
      input.focus();
      const length = input.value.length;
      try { input.setSelectionRange(length, length); } catch (e) { /* ignore */ }
    }
  }
}

function renderAll(focusSearch = null) {
  updateMode();
  updateNav();
  updateHeader(true);
  updateRetention();
  renderView(focusSearch);
}

function setView(next) {
  if (!next) return;
  view = next;
  document.documentElement.dataset.mode = (view === 'chaos' && chaosUnlocked(state)) ? 'chaos' : 'matcha';
  renderAll();
  const target = $('view');
  if (target && target.scrollIntoView) {
    try { target.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ announcements & modal */

function announce(res) {
  if (!res) return;
  if (res.milestones && res.milestones.length) {
    const leaves = res.milestones.reduce((sum, m) => sum + m.leaves, 0);
    ui.toast(`🏅 ${t('milestones')}: +${leaves} 🍃`);
  }
  if (res.completedNow) {
    ui.openModal({
      title: '🏆 ' + t('completeAll'),
      body: `<div class="mg-welcome"><img src="assets/blender/hero.webp" alt=""><p>${ui.esc(t('completeToast'))}</p></div>`,
      actions: [{ label: t('ok'), primary: true }]
    });
  } else if (res.chaosUnlockedNow) {
    ui.openModal({
      title: '🌀 ' + t('chaosTitle'),
      body: `<p><b>${ui.esc(t('chaosUnlockToast'))}</b></p><p>${ui.esc(t('chaosReady'))}</p>`,
      actions: [
        { label: t('close') },
        { label: t('navChaos'), primary: true, fn: () => setView('chaos') }
      ]
    });
  }
}

function showWelcome(info) {
  ui.openModal({
    title: '🍵 ' + t('welcomeTitle'),
    body: `<div class="mg-welcome">
      <img src="assets/blender/hero.webp" alt="">
      <p>${ui.esc(t('welcomeText'))}</p>
      <div class="mg-welcome__reward">+${ui.esc(fmt(info.claimed))} 🪙</div>
      <small>${ui.esc(t('welcomeTime', { time: formatDuration(info.seconds) }))}${info.capped ? ' · ' + ui.esc(t('welcomeCap', { time: formatDuration(info.cap) })) : ''}</small>
    </div>`,
    actions: [{ label: t('welcomeCollect'), primary: true }]
  });
}

/* ------------------------------------------------------------------ actions */

function failReason(reason) {
  if (reason === 'leaves') return t('notEnoughLeaves');
  if (reason === 'locked') return t('chestChaosLocked');
  if (reason === 'coins') return t('notEnoughCoins');
  return t('noResults');
}

function handleBuy(itemId, price) {
  const res = buyItem(state, itemId, price == null ? null : Number(price));
  if (!res.ok) {
    if (res.reason !== 'owned' && res.reason !== 'chestOnly') ui.toast(failReason(res.reason));
    return;
  }
  save(Date.now());
  renderAll();
  announce(res);
}

function handleUpgrade(id) {
  const res = buyUpgrade(state, id);
  if (!res.ok) {
    if (res.reason === 'coins') ui.toast(t('notEnoughCoins'));
    return;
  }
  save(Date.now());
  renderAll();
  ui.toast('⚡ ' + t('upgraded', { name: tr(res.upgrade.name) }));
}

function handleDaily() {
  const res = claimDaily(state, Date.now());
  if (!res.ok) return;
  save(Date.now());
  updateHeader(true);
  updateRetention();
  ui.toast('🎁 ' + t('dailyToast', { leaves: res.leaves, coins: fmt(res.coins) }));
}

function handleOrder() {
  const now = Date.now();
  syncOrders(state, now);
  if (!state.orders.length) { ui.toast(t('orderEmpty')); return; }
  const order = claimOrder(state, 0, now);
  if (!order) { ui.toast(t('orderEmpty')); return; }
  save(now);
  updateHeader(true);
  updateRetention();
  ui.toast('📦 ' + t('orderToast', { coins: fmt(order.coins), leaves: order.leaves }));
}

function handleReset() {
  ui.openModal({
    title: t('resetTitle'),
    body: `<p>${ui.esc(t('resetConfirm'))}</p>`,
    actions: [
      { label: t('cancel') },
      {
        label: t('ok'), primary: true, fn: () => {
          clearSave(Date.now());
          view = 'shop';
          viewState = { shopCat: 'all', shopSearch: '', collCat: 'bar', collSearch: '', chaosCat: 'persone' };
          lastTick = Date.now();
          lastDate = dateKey(Date.now());
          lastHeader = '';
          document.documentElement.dataset.mode = 'matcha';
          renderAll();
          ui.toast(t('resetDone'));
        }
      }
    ]
  });
}

/* ------------------------------------------------------------------ gacha */

function startGacha(kind, count = 1) {
  const chest = CHEST_BY_ID[kind];
  if (!chest) return;
  const res = openChest(state, kind, count, Math.random);
  if (!res.ok) {
    ui.toast(failReason(res.reason));
    return;
  }
  if (gacha) {
    gacha.timers.forEach(clearTimeout);
    gacha = null;
  }
  if (res.milestones && res.milestones.length) pending.milestones.push(...res.milestones);
  if (res.chaosUnlockedNow) pending.chaos = true;
  if (res.completedNow) pending.completed = true;
  save(Date.now());
  updateHeader(true);
  updateRetention();
  gacha = { chest, kind, count, res, revealed: false, timers: [] };
  updateMode();
  const overlay = $('gacha');
  overlay.classList.remove('hidden', 'is-revealed', 'is-open');
  overlay.classList.add('is-opening');
  $('gachaTitle').textContent = tr(chest.name);
  $('gachaStage').innerHTML = ui.gachaStageHTML(chest, count);
  $('gachaResults').innerHTML = '';
  $('gachaActions').innerHTML = '';
  const skip = $('gachaSkip');
  if (skip) skip.hidden = false;
  document.documentElement.classList.add('mg-modal-open');
  if (prefersReducedMotion()) {
    revealGacha();
    return;
  }
  gacha.timers.push(setTimeout(() => {
    if (!gacha) return;
    overlay.classList.add('is-open');
    const img = overlay.querySelector('.mg-gacha__chest');
    if (img) img.src = ui.chestImg(chest.id, 'open');
  }, 700));
  gacha.timers.push(setTimeout(() => revealGacha(), 1220));
}

function revealGacha() {
  if (!gacha || gacha.revealed) return;
  gacha.revealed = true;
  gacha.timers.forEach(clearTimeout);
  gacha.timers = [];
  const overlay = $('gacha');
  const chest = gacha.chest;
  overlay.classList.remove('is-opening');
  overlay.classList.add('is-open', 'is-revealed');
  const img = overlay.querySelector('.mg-gacha__chest');
  if (img) img.src = ui.chestImg(chest.id, 'open');
  const content = ui.gachaResultsHTML(gacha.res, chest);
  $('gachaTitle').textContent = content.title;
  $('gachaResults').innerHTML = content.html;
  const price = chestPrice(chest, gacha.count);
  const have = chest.currency === 'leaves' ? state.leaves >= price : state.coins >= price;
  const canAgain = have && !(chest.chaosOnly && !chaosUnlocked(state));
  $('gachaActions').innerHTML = ui.gachaActionsHTML(canAgain, gacha.kind, gacha.count);
  const skip = $('gachaSkip');
  if (skip) skip.hidden = true;
  const first = $('gachaActions').querySelector('button');
  if (first) first.focus();
}

function closeGacha() {
  if (!gacha) return;
  gacha.timers.forEach(clearTimeout);
  gacha = null;
  const overlay = $('gacha');
  overlay.classList.add('hidden');
  overlay.classList.remove('is-opening', 'is-open', 'is-revealed');
  document.documentElement.classList.remove('mg-modal-open');
  const events = pending;
  pending = { milestones: [], chaos: false, completed: false };
  renderAll();
  const res = {
    milestones: events.milestones,
    chaosUnlockedNow: events.chaos,
    completedNow: events.completed
  };
  announce(res);
}

/* ------------------------------------------------------------------ turntable */

function bindTurntable() {
  const el = $('turntable');
  const img = $('turntableImg');
  if (!el || !img) return;
  const total = 12;
  const show = () => { img.src = `assets/blender/turntable/chest-${String(turnFrame % total).padStart(2, '0')}.webp`; };
  show();
  el.onpointerdown = (event) => {
    turnDrag = { x: event.clientX };
    try { el.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  };
  el.onpointermove = (event) => {
    if (!turnDrag) return;
    const dx = event.clientX - turnDrag.x;
    const step = Math.trunc(dx / 16);
    if (!step) return;
    turnDrag.x += step * 16;
    turnFrame = (turnFrame + step + total * 10) % total;
    show();
  };
  el.onpointerup = () => { turnDrag = null; };
  el.onpointercancel = () => { turnDrag = null; };
  el.onkeydown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turnFrame = (turnFrame + (event.key === 'ArrowRight' ? 1 : total - 1)) % total;
    show();
  };
}

/* ------------------------------------------------------------------ events */

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (action === 'view') setView(target.dataset.view);
  else if (action === 'tap') doTap(target);
  else if (action === 'daily') handleDaily();
  else if (action === 'order') handleOrder();
  else if (action === 'reset') handleReset();
  else if (action === 'buy') handleBuy(target.dataset.id);
  else if (action === 'offer-buy') handleBuy(target.dataset.id, target.dataset.price);
  else if (action === 'shop-cat') { viewState.shopCat = target.dataset.cat || 'all'; renderView(); }
  else if (action === 'coll-cat') { viewState.collCat = target.dataset.cat || 'bar'; viewState.collSearch = ''; renderView(); }
  else if (action === 'coll-mode') {
    const mode = target.dataset.mode;
    viewState.collCat = mode === 'chaos' ? CHAOS_CATEGORIES[0].id : NORMAL_CATEGORIES[0].id;
    viewState.collSearch = '';
    renderView();
  }
  else if (action === 'chaos-cat') { viewState.chaosCat = target.dataset.cat || 'persone'; renderView(); }
  else if (action === 'goto') setView(target.dataset.view);
  else if (action === 'open-chest') startGacha(target.dataset.chest, Number(target.dataset.count) || 1);
  else if (action === 'buy-upgrade') handleUpgrade(target.dataset.id);
  else if (action === 'gacha-again' && gacha) startGacha(gacha.kind, gacha.count);
  else if (action === 'gacha-close') closeGacha();
  else if (action === 'gacha-skip') revealGacha();
});

$('view').addEventListener('input', (event) => {
  const id = event.target.id;
  if (id === 'shopSearch') {
    viewState.shopSearch = event.target.value;
    renderView('shopSearch');
  } else if (id === 'collSearch') {
    viewState.collSearch = event.target.value;
    renderView('collSearch');
  }
});

const gachaEl = $('gacha');
if (gachaEl) {
  gachaEl.addEventListener('click', (event) => {
    if (event.target === gachaEl && gacha && gacha.revealed) closeGacha();
  });
  $('gachaStage').addEventListener('click', () => { if (gacha && !gacha.revealed) revealGacha(); });
}

const modalEl = $('modal');
if (modalEl) modalEl.addEventListener('click', (event) => { if (event.target === modalEl) ui.closeModal(); });

document.addEventListener('keydown', (event) => {
  if (!gacha) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (gacha.revealed) closeGacha();
    else revealGacha();
    return;
  }
  if (event.key === 'Tab') {
    const box = gachaEl.querySelector('.mg-gacha__box');
    const items = Array.from(box.querySelectorAll('button:not([disabled]):not([hidden])')).filter(el => el.getClientRects().length);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

function doTap(button) {
  const amount = tap(state);
  const float = $('tapFloat');
  if (float) {
    float.textContent = `+${fmt(amount)}`;
    float.classList.remove('show');
    void float.offsetWidth;
    float.classList.add('show');
  }
  if (button) {
    button.classList.remove('is-tapped');
    void button.offsetWidth;
    button.classList.add('is-tapped');
  }
  updateHeader(true);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => save(Date.now()), 500);
}

window.addEventListener('matcha:langchange', () => {
  applyStatic(document);
  lastHeader = '';
  renderAll();
});

document.addEventListener('visibilitychange', () => {
  const now = Date.now();
  if (document.hidden) {
    save(now);
  } else {
    lastTick = now;
    const info = offlineEarnings(state, now);
    if (info.seconds >= MIN_OFFLINE_SECONDS && info.coins > 0) {
      const claimed = claimOffline(state, now);
      save(now);
      updateHeader(true);
      updateRetention();
      if (claimed.claimed > 0) showWelcome(claimed);
    } else {
      state.lastSeen = now;
    }
  }
});

window.addEventListener('pagehide', () => save(Date.now()));

/* ------------------------------------------------------------------ loop & boot */

function tick() {
  const now = Date.now();
  if (document.hidden) { lastTick = now; return; }
  const dt = Math.max(0, Math.min(1.5, (now - lastTick) / 1000));
  lastTick = now;
  if (dt > 0) {
    const gain = incomePerSecond(state) * dt;
    if (gain > 0) {
      state.coins += gain;
      state.stats.coinsEarned = (state.stats.coinsEarned || 0) + gain;
    }
  }
  syncOrders(state, now);
  updateHeader();
  updateRetention();
  const today = dateKey(now);
  if (today !== lastDate) {
    lastDate = today;
    if (view === 'shop') renderView();
  }
}

initLang(detect());
applyStatic(document);
const bootNow = Date.now();
const offline = claimOffline(state, bootNow);
save(bootNow);
view = 'shop';
lastTick = bootNow;
lastDate = dateKey(bootNow);
renderAll();
if (offline.claimed > 0 && offline.seconds >= MIN_OFFLINE_SECONDS) showWelcome(offline);
setInterval(tick, 250);

window.__matchaDebug = {
  get state() { return state; },
  get view() { return view; },
  get gacha() { return gacha ? { kind: gacha.kind, count: gacha.count, revealed: gacha.revealed } : null; },
  fmt,
  tapValue: () => tapValue(state),
  income: () => incomePerSecond(state)
};
