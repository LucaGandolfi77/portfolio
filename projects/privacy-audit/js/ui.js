/* Privacy Audit 3D — Liquid Glass UI, details, controls, modals and log */
import {
  dangerMessageKey, dangerPhrase, formatBytes, permissionLabelKey, scoreLabelKey, tokenLevels,
  validateDangerPhrase
} from './model.js';
import { t, applyStatic, localeFor } from './i18n.js';
import { iconSvg } from './icons.js';

const $ = (id) => document.getElementById(id);
const RING_CIRC = 2 * Math.PI * 50;
const SECTION_ORDER = ['cookies', 'storage', 'idb', 'permissions', 'pwa'];
const SECTION_META = {
  cookies: { icon: 'cookie', labelKey: 'cookiesSection' },
  storage: { icon: 'storage', labelKey: 'lsSection' },
  idb: { icon: 'database', labelKey: 'idbSection' },
  permissions: { icon: 'bell', labelKey: 'permSection' },
  pwa: { icon: 'shield', labelKey: 'pwaSection' }
};
const CAT_TO_SECTION = { cookies: 'cookies', storage: 'storage', database: 'idb', permissions: 'permissions' };

let H = {};
let modalOpen = false;
let modalTrigger = null;
let toastTimer = 0;
const openSections = new Set(['cookies', 'storage', 'idb']);
let flashSection = null;
let flashTimer = 0;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function toast(msg) {
  const node = $('toast');
  const label = $('toastMsg');
  if (!node || !label) return;
  label.textContent = msg;
  node.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-on'), 2400);
}

/* ------------------------------------------------------------------ modal */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(ev, container) {
  const items = focusable(container);
  if (!items.length) { ev.preventDefault(); return; }
  const first = items[0];
  const last = items[items.length - 1];
  const cur = document.activeElement;
  if (ev.shiftKey && (cur === first || !container.contains(cur))) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && cur === last) {
    ev.preventDefault();
    first.focus();
  }
}

export function isModalOpen() {
  return modalOpen;
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  modalOpen = false;
  const target = modalTrigger;
  modalTrigger = null;
  if (restore && target && document.contains(target) && typeof target.focus === 'function') {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

export function openModal({ title, body, actions = [], onMount = null }) {
  const modal = $('modal');
  if (!modal) return;
  if (!modalOpen) modalTrigger = document.activeElement;
  modalOpen = true;
  $('modalTitle').textContent = title;
  const bodyEl = $('modalBody');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else {
    bodyEl.replaceChildren();
    if (body instanceof Node) bodyEl.appendChild(body);
  }
  const bar = $('modalActions');
  bar.replaceChildren();
  actions.forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pa-btn ' + (action.danger ? 'pa-btn--danger' : action.primary ? 'pa-btn--primary' : 'pa-btn--ghost');
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      let shouldClose = true;
      if (typeof action.onClick === 'function') {
        const result = action.onClick();
        if (result === false) shouldClose = false;
      }
      if (shouldClose) closeModal();
    });
    bar.appendChild(btn);
  });
  modal.hidden = false;
  const target = modal.querySelector('.pa-btn--primary') || modal.querySelector('button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
  if (typeof onMount === 'function') onMount(bodyEl, modal.querySelector('.pa-modal__box'));
}

export function openTutorial() {
  const body = `
    <p class="pa-modal__lead">${esc(t('tutorialText'))}</p>
    <div class="pa-tut">
      <div class="pa-tut__step">
        <span class="pa-tut__num">${iconSvg('shield')}</span>
        <div><h3>${esc(t('tutorialStep1Title'))}</h3><p>${esc(t('tutorialStep1Text'))}</p></div>
      </div>
      <div class="pa-tut__step">
        <span class="pa-tut__num">${iconSvg('cube')}</span>
        <div><h3>${esc(t('tutorialStep2Title'))}</h3><p>${esc(t('tutorialStep2Text'))}</p></div>
      </div>
      <div class="pa-tut__step">
        <span class="pa-tut__num">${iconSvg('download')}</span>
        <div><h3>${esc(t('tutorialStep3Title'))}</h3><p>${esc(t('tutorialStep3Text'))}</p></div>
      </div>
    </div>
    <div class="pa-keys">
      <h4>${esc(t('shortcutsTitle'))}</h4>
      <ul>
        <li><kbd>R</kbd><span>${esc(t('shortcutRefresh'))}</span></li>
        <li><kbd>1–4</kbd><span>${esc(t('shortcutTabs'))}</span></li>
        <li><kbd>Home</kbd><span>${esc(t('shortcutOrbit'))}</span></li>
      </ul>
    </div>`;
  openModal({ title: t('tutorial'), body, actions: [{ label: t('ok'), primary: true }] });
}

export function openNotifGuide() {
  const body = `
    <p class="pa-modal__lead">${esc(t('notifHint'))}</p>
    <div class="pa-guide">
      <p>${esc(t('notifGuideChrome'))}</p>
      <p>${esc(t('notifGuideFirefox'))}</p>
      <p>${esc(t('notifGuideSafari'))}</p>
    </div>`;
  openModal({ title: t('notifTitle'), body, actions: [{ label: t('ok'), primary: true }] });
}

export function openDangerConfirm({ kind, scope, onConfirm }) {
  const messageKey = dangerMessageKey(kind);
  const phrase = dangerPhrase(scope);
  const body = document.createElement('div');
  body.className = 'pa-danger';
  const lead = el('p', 'pa-danger__lead', `${t(messageKey)} ${t('dangerPhrase')} “${phrase}”.`);
  body.appendChild(lead);
  if (scope === 'all') {
    const warning = el('p', 'pa-danger__warning');
    warning.innerHTML = `${iconSvg('alert')}<span>${esc(t('warningAll'))}</span>`;
    body.appendChild(warning);
  }
  const label = el('label', null, t('dangerPhrase'));
  label.setAttribute('for', 'dangerConfirmInput');
  const input = document.createElement('input');
  input.id = 'dangerConfirmInput';
  input.className = 'pa-input';
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', t('dangerPhrase'));
  input.placeholder = phrase;
  const error = el('p', 'pa-danger__error');
  error.id = 'dangerConfirmError';
  error.hidden = true;
  body.append(label, input, error);

  openModal({
    title: t('dangerTitle'),
    body,
    actions: [
      { label: t('cancel'), primary: false },
      {
        label: t('confirm'),
        danger: true,
        onClick: () => {
          if (!validateDangerPhrase(input.value, scope)) {
            error.hidden = false;
            error.textContent = t('invalidPhrase');
            input.setAttribute('aria-invalid', 'true');
            input.focus();
            return false;
          }
          if (typeof onConfirm === 'function') onConfirm();
          return true;
        }
      }
    ],
    onMount: () => {
      input.addEventListener('input', () => {
        if (!error.hidden) error.hidden = true;
        input.removeAttribute('aria-invalid');
      });
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          const primary = document.querySelector('#modalActions .pa-btn--danger');
          if (primary) primary.click();
        }
      });
      input.focus();
    }
  });
}

/* ------------------------------------------------------------------ render */

export function renderTabs() {
  // tabs are controlled by main via setActiveTab
}

export function setActiveTab(name) {
  const tabs = document.querySelectorAll('.pa-tab');
  tabs.forEach((tab) => {
    const on = tab.dataset.tab === name;
    tab.classList.toggle('is-on', on);
    tab.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.pa-pane').forEach((pane) => {
    pane.hidden = pane.id !== `panel-${name}`;
  });
}

export function getActiveTab() {
  const active = document.querySelector('.pa-tab.is-on');
  return active ? active.dataset.tab : 'details';
}

function sectionIcon(name) {
  return iconSvg(name);
}

function buildDetailSection(section, snapshot) {
  const meta = SECTION_META[section];
  const wrap = document.createElement('details');
  wrap.className = 'pa-detail-section';
  wrap.dataset.section = section;
  if (openSections.has(section)) wrap.open = true;
  wrap.addEventListener('toggle', () => {
    if (wrap.open) openSections.add(section);
    else openSections.delete(section);
  });
  if (flashSection === section) wrap.classList.add('is-flash');

  const summary = document.createElement('summary');
  const ico = document.createElement('span');
  ico.innerHTML = sectionIcon(meta.icon);
  const label = el('span', null, t(meta.labelKey));
  const count = el('span', 'pa-count');
  summary.append(ico.firstChild, label, count);
  wrap.appendChild(summary);

  const body = el('div', 'pa-detail-body');
  if (section === 'cookies') {
    count.textContent = String(snapshot.cookies.total);
    body.appendChild(el('p', 'pa-detail-note', t('httpOnlyNote')));
    if (!snapshot.cookies.items.length) {
      body.appendChild(el('p', 'pa-empty', t('noCookies')));
    } else {
      snapshot.cookies.items.forEach((c) => {
        const row = el('div', 'pa-detail-row');
        const name = el('code', 'pa-key', c.name);
        const tag = el('span', `pa-tag ${c.prefix}`, t(c.prefix === 'app' ? 'appOnly' : c.prefix === 'other' ? 'otherScope' : 'unknownScope'));
        row.append(name, tag);
        body.appendChild(row);
      });
    }
  } else if (section === 'storage') {
    count.textContent = String(snapshot.localStorage.total);
    if (!snapshot.localStorage.items.length) {
      body.appendChild(el('p', 'pa-empty', t('noKeys')));
    } else {
      const sorted = snapshot.localStorage.items.slice().sort((a, b) => b.size - a.size);
      sorted.forEach((i) => {
        const row = el('div', 'pa-detail-row');
        const key = el('code', 'pa-key', i.key);
        const right = el('span', null);
        const sizeTag = el('span', 'pa-tag', `${formatBytes(i.size)}`);
        const scopeTag = el('span', `pa-tag ${i.prefix}`, t(i.prefix === 'app' ? 'appOnly' : i.prefix === 'other' ? 'otherScope' : 'unknownScope'));
        right.append(sizeTag, document.createTextNode(' '), scopeTag);
        row.append(key, right);
        body.appendChild(row);
      });
    }
  } else if (section === 'idb') {
    count.textContent = String(snapshot.indexedDb.totalDbs);
    if (!snapshot.indexedDb.dbs.length) {
      body.appendChild(el('p', 'pa-empty', snapshot.indexedDb.error ? `${t('noDbs')} (${snapshot.indexedDb.error})` : t('noDbs')));
    } else {
      snapshot.indexedDb.dbs.forEach((db) => {
        const card = el('div', 'pa-db-card');
        const head = el('div', 'pa-db-card__head');
        const name = el('b', null, db.name);
        const info = el('small', null, `v${db.version || '?'} · ${db.stores.length} ${t('stores')}${db.error ? ' · ' + db.error : ''}`);
        head.append(name, info);
        card.appendChild(head);
        db.stores.forEach((st) => {
          const row = el('div', 'pa-detail-row');
          row.append(el('code', 'pa-key', st.name), el('span', 'pa-tag', `${st.count == null ? '?' : st.count} ${t('records')}`));
          card.appendChild(row);
        });
        body.appendChild(card);
      });
    }
  } else if (section === 'permissions') {
    count.textContent = `${snapshot.permissions.notifications === 'granted' ? 1 : 0}/${snapshot.permissions.geolocation === 'granted' ? 1 : 0}`;
    [['notifications', 'bell'], ['geolocation', 'pin']].forEach(([key, icon]) => {
      const row = el('div', 'pa-detail-row');
      const left = el('span', null);
      left.innerHTML = `${iconSvg(icon)} `;
      left.appendChild(document.createTextNode(t(key === 'notifications' ? 'notifTitle' : 'pinTitle')));
      const state = snapshot.permissions[key];
      row.append(left, el('span', 'pa-tag', t(permissionLabelKey(state))));
      body.appendChild(row);
    });
  } else if (section === 'pwa') {
    const granted = [snapshot.secure, snapshot.pwa.swRegistration, snapshot.pwa.standalone].filter(Boolean).length;
    count.textContent = `${granted}/3`;
    const grid = el('div', 'pa-pwa-grid');
    const items = [
      [t(snapshot.secure ? 'secure' : 'insecure'), snapshot.secure],
      [t('swActive'), snapshot.pwa.swRegistration],
      [t('standalone'), snapshot.pwa.standalone]
    ];
    items.forEach(([text, ok]) => {
      const row = el('div', 'pa-detail-row');
      row.append(el('span', null, text), el('span', `pa-tag ${ok ? 'app' : ''}`, ok ? '✓' : '—'));
      grid.appendChild(row);
    });
    body.appendChild(grid);
  }
  wrap.appendChild(body);
  return wrap;
}

export function renderDetails(snapshot) {
  const box = $('detailsContent');
  if (!box || !snapshot) return;
  box.replaceChildren();
  SECTION_ORDER.forEach((section) => box.appendChild(buildDetailSection(section, snapshot)));
}

export function renderOverview(snapshot, summary) {
  if (!snapshot || !summary) return;
  const locale = localeFor();
  const timeEl = $('auditTime');
  if (timeEl) {
    try { timeEl.textContent = new Date(snapshot.timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
    catch (err) { timeEl.textContent = snapshot.timestamp; }
  }
  const score = summary.score;
  const scoreValue = $('scoreValue');
  if (scoreValue) scoreValue.textContent = String(score);
  const ring = $('scoreRing');
  if (ring) ring.style.strokeDashoffset = String(RING_CIRC * (1 - score / 100));
  const wrap = $('scoreRingWrap');
  if (wrap) wrap.dataset.tone = summary.tone;
  const label = $('scoreLabel');
  if (label) {
    label.textContent = t(scoreLabelKey(summary.tone));
    label.dataset.i18n = scoreLabelKey(summary.tone);
  }
  const tokens = summary.tokens || tokenLevels(snapshot);
  const setText = (id, value) => { const node = $(id); if (node) node.textContent = String(value); };
  setText('statCookies', snapshot.cookies.total);
  setText('statStorage', snapshot.localStorage.total);
  setText('statStorageSub', formatBytes(snapshot.localStorage.bytes));
  setText('statIdb', snapshot.indexedDb.totalRecords);
  setText('statIdbSub', `${snapshot.indexedDb.totalDbs} ${t('databases')}`);
  setText('statPermissions', t(permissionLabelKey(snapshot.permissions.notifications)));
  setText('statPwaSub', snapshot.pwa.standalone ? t('standalone') : t('browser'));
  const notifStatus = $('notifStatus');
  if (notifStatus) notifStatus.textContent = t(permissionLabelKey(snapshot.permissions.notifications));

  const secure = $('securePill');
  if (secure) {
    secure.textContent = t(snapshot.secure ? 'secure' : 'insecure');
    secure.className = `pa-pill ${snapshot.secure ? 'good' : 'bad'}`;
  }
  const sw = $('swPill');
  if (sw) {
    sw.textContent = t(snapshot.pwa.swRegistration ? 'swActive' : 'swInactive');
    sw.className = `pa-pill ${snapshot.pwa.swRegistration ? 'good' : ''}`;
  }
  const standalone = $('standalonePill');
  if (standalone) {
    standalone.textContent = t(snapshot.pwa.standalone ? 'standalone' : 'browser');
    standalone.className = `pa-pill ${snapshot.pwa.standalone ? 'good' : ''}`;
  }
  void tokens;
  renderDetails(snapshot);
}

export function renderLog(log) {
  const box = $('logList');
  if (!box) return;
  box.replaceChildren();
  if (!log || !log.length) {
    box.appendChild(el('li', 'pa-log__empty', t('logEmpty')));
    return;
  }
  const locale = localeFor();
  log.forEach((entry) => {
    const li = el('li', `pa-log__item ${entry.status}`);
    let time = entry.time;
    try { time = new Date(entry.time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
    catch (err) { /* keep iso */ }
    li.append(
      el('span', 'pa-log__time', time),
      el('span', 'pa-log__action', entry.action),
      el('span', null, entry.detail),
      el('span', 'pa-log__status', entry.status)
    );
    box.appendChild(li);
  });
}

export function renderExportLabel() {
  const txt = $('fmtTxt');
  const label = $('exportLabel');
  if (!label) return;
  const key = txt && txt.checked ? 'downloadTxt' : 'downloadJson';
  label.textContent = t(key);
  label.dataset.i18n = key;
}

export function selectCategory(category, flash = true) {
  const section = CAT_TO_SECTION[category] || 'cookies';
  openSections.add(section);
  setActiveTab('details');
  flashSection = flash ? section : null;
  clearTimeout(flashTimer);
  if (flash) {
    flashTimer = setTimeout(() => {
      flashSection = null;
      document.querySelectorAll('.pa-detail-section.is-flash').forEach((n) => n.classList.remove('is-flash'));
    }, 1400);
  }
  renderDetailsRefresh();
  const target = document.querySelector(`.pa-detail-section[data-section="${section}"]`);
  if (target) {
    target.open = true;
    if (flash) target.classList.add('is-flash');
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

let lastSnapshot = null;
function renderDetailsRefresh() {
  if (lastSnapshot) renderDetails(lastSnapshot);
}

export function renderAll({ snapshot, summary, log }) {
  lastSnapshot = snapshot || lastSnapshot;
  if (snapshot && summary) renderOverview(snapshot, summary);
  renderLog(log);
  renderExportLabel();
}

export function refreshLanguage(last) {
  applyStatic(document);
  if (last && last.snapshot && last.summary) {
    renderAll(last);
    if (last.tab) setActiveTab(last.tab);
  } else {
    renderExportLabel();
  }
}

export function initUI(handlers) {
  H = handlers;
  $('refreshBtn')?.addEventListener('click', () => H.refresh?.());
  $('tutorialBtn')?.addEventListener('click', () => H.tutorial?.());
  $('zoomIn')?.addEventListener('click', () => H.zoomIn?.());
  $('zoomOut')?.addEventListener('click', () => H.zoomOut?.());
  $('resetView')?.addEventListener('click', () => H.resetView?.());
  $('notifBtn')?.addEventListener('click', () => H.notifGuide?.());
  $('clearLogBtn')?.addEventListener('click', () => H.clearLog?.());
  $('exportBtn')?.addEventListener('click', () => H.export?.());
  $('fmtJson')?.addEventListener('change', renderExportLabel);
  $('fmtTxt')?.addEventListener('change', renderExportLabel);
  $('modalClose')?.addEventListener('click', () => closeModal());
  $('modal')?.addEventListener('click', (ev) => {
    if (ev.target === $('modal')) closeModal();
  });

  document.querySelectorAll('.pa-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      setActiveTab(tab.dataset.tab);
      if (tab.dataset.tab === 'export') renderExportLabel();
    });
  });
  document.querySelectorAll('.pa-stat[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => H.selectCategory?.(btn.dataset.category));
  });
  const controls = [
    ['clearCookiesApp', 'cookies', 'app'],
    ['clearCookiesAll', 'cookies', 'all'],
    ['clearLsApp', 'localStorage', 'app'],
    ['clearLsAll', 'localStorage', 'all'],
    ['clearIdbApp', 'indexedDB', 'app'],
    ['clearIdbAll', 'indexedDB', 'all']
  ];
  controls.forEach(([id, kind, scope]) => {
    $(id)?.addEventListener('click', () => H.clear?.(kind, scope));
  });

  document.addEventListener('keydown', (ev) => {
    const modal = $('modal');
    if (modal && !modal.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeModal(); return; }
      if (ev.key === 'Tab') {
        const box = modal.querySelector('.pa-modal__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const key = String(ev.key || '').toLowerCase();
    if (key === 'r') { ev.preventDefault(); H.refresh?.(); }
    else if (['1', '2', '3', '4'].includes(ev.key)) {
      const tab = ({ '1': 'details', '2': 'controls', '3': 'export', '4': 'log' })[ev.key];
      setActiveTab(tab);
      if (tab === 'export') renderExportLabel();
    }
  });
}

export const ui = {
  initUI,
  renderAll,
  renderOverview,
  renderDetails,
  renderLog,
  renderExportLabel,
  refreshLanguage,
  setActiveTab,
  getActiveTab,
  selectCategory,
  toast,
  openTutorial,
  openNotifGuide,
  openDangerConfirm,
  openModal,
  closeModal,
  isModalOpen,
  esc
};
