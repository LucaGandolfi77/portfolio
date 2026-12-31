/* Silent Journal 3D — Liquid Glass UI: vault, auth, editor, archive, modals, gate */
import { PRIVACY_KEY, TABS } from './config.js';
import { entryCountKey, excerpt, filterEntries, formatEntryDate } from './model.js';
import { t, applyStatic, localeFor } from './i18n.js';
import { iconSvg } from './icons.js';

const $ = (id) => document.getElementById(id);

let H = {};
let modalOpen = false;
let modalTrigger = null;
let toastTimer = 0;
let gateOpen = false;
let gateTrigger = null;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function iconNode(id, className = 'ico') {
  const wrap = document.createElement('span');
  wrap.innerHTML = iconSvg(id, className);
  return wrap.firstChild;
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
    btn.className = 'sj-btn ' + (action.danger ? 'sj-btn--danger' : action.primary ? 'sj-btn--primary' : 'sj-btn--ghost');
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
  const target = modal.querySelector('.sj-btn--primary') || modal.querySelector('button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
  if (typeof onMount === 'function') onMount(bodyEl, modal.querySelector('.sj-modal__box'));
}

export function openTutorial() {
  const body = `
    <p class="sj-modal__lead">${esc(t('tutorialLead'))}</p>
    <div class="sj-tut">
      <div class="sj-tut__step">
        <span class="sj-tut__num">${iconSvg('key')}</span>
        <div><h3>${esc(t('tutorialStep1Title'))}</h3><p>${esc(t('tutorialStep1Text'))}</p></div>
      </div>
      <div class="sj-tut__step">
        <span class="sj-tut__num">${iconSvg('book')}</span>
        <div><h3>${esc(t('tutorialStep2Title'))}</h3><p>${esc(t('tutorialStep2Text'))}</p></div>
      </div>
      <div class="sj-tut__step">
        <span class="sj-tut__num">${iconSvg('cube')}</span>
        <div><h3>${esc(t('tutorialStep3Title'))}</h3><p>${esc(t('tutorialStep3Text'))}</p></div>
      </div>
    </div>
    <div class="sj-keys">
      <h4>${esc(t('shortcutsTitle'))}</h4>
      <ul>
        <li><kbd>${esc(t('shortcutSaveKey'))}</kbd><span>${esc(t('shortcutSaveText'))}</span></li>
        <li><kbd>${esc(t('shortcutTabsKey'))}</kbd><span>${esc(t('shortcutTabsText'))}</span></li>
        <li><kbd>${esc(t('shortcutOrbitKey'))}</kbd><span>${esc(t('shortcutOrbitText'))}</span></li>
        <li><kbd>${esc(t('shortcutLockKey'))}</kbd><span>${esc(t('shortcutLockText'))}</span></li>
      </ul>
    </div>`;
  openModal({ title: t('tutorialTitle'), body, actions: [{ label: t('ok'), primary: true }] });
}

export function openReader(entry) {
  if (!entry) return;
  const body = el('div', 'sj-reader');
  const meta = el('div', 'sj-reader__meta');
  meta.appendChild(iconNode('clock'));
  const date = formatEntryDate(entry.saved, localeFor());
  meta.appendChild(document.createTextNode(`${t('readerDate')}${date ? ' · ' + date : ''}`));
  const text = el('div', 'sj-reader__text', entry.text);
  body.append(meta, text);
  openModal({
    title: entry.title,
    body,
    actions: [
      { label: t('readerClose') },
      { label: t('deleteEntry'), danger: true, onClick: () => { H.requestDelete?.(entry.id); return false; } },
      { label: t('editEntry'), primary: true, onClick: () => { H.editEntry?.(entry.id); return true; } }
    ]
  });
}

export function openDeleteConfirm(entry) {
  if (!entry) return;
  const body = el('div', 'sj-danger');
  const lead = el('p', 'sj-danger__lead', t('deleteText', { title: entry.title }));
  const warning = el('p', 'sj-danger__warning');
  warning.innerHTML = `${iconSvg('alert')}<span>${esc(t('deleteWarn'))}</span>`;
  body.append(lead, warning);
  openModal({
    title: t('deleteTitle'),
    body,
    actions: [
      { label: t('cancel') },
      { label: t('deleteConfirm'), danger: true, onClick: () => { H.deleteEntry?.(entry.id); return true; } }
    ]
  });
}

/* ------------------------------------------------------------------ privacy gate */

export function openPrivacyGate() {
  const gate = $('privacyGate');
  if (!gate) return;
  if (!gateOpen) gateTrigger = document.activeElement;
  gate.hidden = false;
  gateOpen = true;
  const btn = $('privacyOkBtn');
  if (btn) {
    try { btn.focus(); } catch (err) { /* ignore */ }
  }
}

export function closePrivacyGate(restore = true) {
  const gate = $('privacyGate');
  if (!gate || gate.hidden) return;
  gate.hidden = true;
  gateOpen = false;
  const target = gateTrigger;
  gateTrigger = null;
  if (restore && target && document.contains(target) && typeof target.focus === 'function') {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

export function isPrivacyGateOpen() {
  return gateOpen;
}

/* ------------------------------------------------------------------ rendering */

export function setAuthError(message) {
  const error = $('authError');
  const pass = $('passInput');
  const confirm = $('confirmPass');
  if (!error) return;
  if (!message) {
    error.hidden = true;
    error.textContent = '';
    pass?.removeAttribute('aria-invalid');
    confirm?.removeAttribute('aria-invalid');
    return;
  }
  error.textContent = message;
  error.hidden = false;
  pass?.setAttribute('aria-invalid', 'true');
  confirm?.setAttribute('aria-invalid', 'true');
}

export function setAuthBusy(busy) {
  const form = $('authForm');
  const submit = $('authSubmit');
  const pass = $('passInput');
  const confirm = $('confirmPass');
  if (form) form.dataset.busy = busy ? 'true' : 'false';
  if (submit) submit.disabled = Boolean(busy);
  if (pass) pass.disabled = Boolean(busy);
  if (confirm) confirm.disabled = Boolean(busy);
}

function syncPassToggle() {
  const pass = $('passInput');
  const btn = $('togglePass');
  const icon = $('togglePassIcon');
  if (!pass || !btn || !icon) return;
  const shown = pass.type === 'text';
  const label = t(shown ? 'hidePass' : 'showPass');
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.setAttribute('aria-pressed', String(shown));
  icon.setAttribute('href', shown ? '#i-eye-off' : '#i-eye');
}

export function renderVault(state) {
  const status = state.status || 'setup';
  const entryCount = Number(state.entryCount) || 0;
  const stageState = $('stageState');
  if (stageState) stageState.dataset.status = status;
  const stageText = $('stageStateText');
  if (stageText) stageText.textContent = t(status === 'unlocked' ? 'stageStateUnlocked' : status === 'locked' ? 'stageStateLocked' : 'stageStateSetup');
  const stageEntries = $('stageEntries');
  if (stageEntries) stageEntries.textContent = String(entryCount);

  const titleKey = status === 'unlocked' ? 'vaultTitleUnlocked' : status === 'locked' ? 'vaultTitleLocked' : 'vaultTitleSetup';
  const descKey = status === 'unlocked' ? 'vaultDescUnlocked' : status === 'locked' ? 'vaultDescLocked' : 'vaultDescSetup';
  const badgeKey = status === 'unlocked' ? 'badgeUnlocked' : status === 'locked' ? 'badgeLocked' : 'badgeSetup';
  const title = $('vaultTitle');
  if (title) title.textContent = t(titleKey);
  const desc = $('vaultDesc');
  if (desc) desc.textContent = t(descKey);
  const badge = $('vaultStatusPill');
  if (badge) {
    badge.textContent = t(badgeKey);
    badge.className = `sj-badge ${status === 'unlocked' ? 'good' : status === 'locked' ? 'warn' : ''}`.trim();
  }

  const authPanel = $('authPanel');
  const unlockedPanel = $('unlockedPanel');
  if (authPanel) authPanel.hidden = status === 'unlocked';
  if (unlockedPanel) unlockedPanel.hidden = status !== 'unlocked';

  const form = $('authForm');
  if (form) form.dataset.mode = status === 'setup' ? 'create' : 'unlock';
  const confirmGroup = $('confirmGroup');
  if (confirmGroup) confirmGroup.hidden = status !== 'setup';
  const passLabel = $('passLabel');
  if (passLabel) passLabel.textContent = t(status === 'setup' ? 'authSetupLabel' : 'authUnlockLabel');
  const pass = $('passInput');
  if (pass) {
    pass.placeholder = t(status === 'setup' ? 'passPlaceholderSetup' : 'passPlaceholderUnlock');
    pass.autocomplete = status === 'setup' ? 'new-password' : 'current-password';
  }
  const confirm = $('confirmPass');
  if (confirm) confirm.placeholder = t('confirmPlaceholder');
  const submitLabel = $('authSubmitLabel');
  if (submitLabel) submitLabel.textContent = t(status === 'setup' ? 'createVault' : 'unlockJournal');
  const submitIcon = $('authSubmitIcon');
  if (submitIcon) submitIcon.setAttribute('href', status === 'setup' ? '#i-key' : '#i-unlock');
  const authHint = $('authHint');
  if (authHint) authHint.textContent = t(status === 'setup' ? 'setupHint' : 'forgotHint');
  syncPassToggle();

  const lockBtn = $('lockBtn');
  const lockLabel = $('lockBtnLabel');
  const lockIcon = $('lockBtnIcon');
  if (lockBtn) lockBtn.hidden = status === 'setup';
  if (lockBtn && lockLabel && lockIcon) {
    const unlocked = status === 'unlocked';
    const label = t(unlocked ? 'topLockLock' : 'topLockUnlock');
    lockLabel.textContent = label;
    lockBtn.setAttribute('aria-label', label);
    lockIcon.setAttribute('href', unlocked ? '#i-lock' : '#i-unlock');
  }

  const statEntries = $('statEntries');
  if (statEntries) statEntries.textContent = String(entryCount);
  const statCipher = $('statCipher');
  if (statCipher) statCipher.textContent = t('statAes');
  const statKdf = $('statKdf');
  if (statKdf) statKdf.textContent = t('statPbkdf');
  const statStorage = $('statStorage');
  if (statStorage) statStorage.textContent = t('statLocal');

  const securityState = $('securityState');
  if (securityState) securityState.textContent = t(status === 'unlocked' ? 'badgeUnlocked' : status === 'locked' ? 'badgeLocked' : 'badgeSetup');
  const securityEntries = $('securityEntries');
  if (securityEntries) securityEntries.textContent = String(entryCount);
  const securityLockBtn = $('securityLockBtn');
  if (securityLockBtn) securityLockBtn.hidden = status !== 'unlocked';
  const securityUnlockBtn = $('securityUnlockBtn');
  if (securityUnlockBtn) securityUnlockBtn.hidden = status === 'unlocked';
  const secUnlockLabel = $('securityUnlockLabel');
  if (secUnlockLabel) secUnlockLabel.textContent = status === 'setup' ? t('createVault') : t('unlockJournal');
}

export function renderWrite(state) {
  const locked = state.status !== 'unlocked';
  const writeLocked = $('writeLocked');
  const editorWrap = $('editorWrap');
  if (writeLocked) writeLocked.hidden = !locked;
  if (editorWrap) editorWrap.hidden = locked;
  const banner = $('editingBanner');
  if (banner) banner.hidden = !state.editingId;
  const editingText = $('editingText');
  if (editingText) editingText.textContent = state.editingTitle || '';
  const saveLabel = $('saveLabel');
  if (saveLabel) saveLabel.textContent = t(state.editingId ? 'updateEntry' : 'saveEntry');
  const clearLabel = $('clearLabel');
  if (clearLabel) clearLabel.textContent = t(state.editingId ? 'cancelEdit' : 'clearEditor');
  const charCount = $('charCount');
  if (charCount) charCount.textContent = t('charCount', { n: Number(state.charCount) || 0 });
  const statusEl = $('saveStatus');
  if (statusEl) {
    const key = state.saveStatusKey || (locked ? 'saveStatusLocked' : 'saveStatusIdle');
    statusEl.textContent = t(key);
    statusEl.classList.toggle('is-error', Boolean(state.saveStatusError));
  }
}

export function renderArchive(state) {
  const locked = state.status !== 'unlocked';
  const count = Number(state.entryCount) || 0;
  const countEl = $('archiveCount');
  if (countEl) countEl.textContent = t(entryCountKey(count), { n: count });
  const archiveLocked = $('archiveLocked');
  const tools = $('archiveTools');
  const list = $('archiveList');
  const empty = $('archiveEmpty');
  const noResults = $('archiveNoResults');
  const search = $('searchInput');
  if (archiveLocked) archiveLocked.hidden = !locked;
  if (tools) tools.hidden = locked;
  if (search) search.disabled = locked;
  if (locked) {
    if (list) { list.replaceChildren(); list.hidden = true; }
    if (empty) empty.hidden = true;
    if (noResults) noResults.hidden = true;
    return;
  }
  if (tools) tools.hidden = false;
  const query = state.query || '';
  if (search) {
    if (search.value !== query && document.activeElement !== search) search.value = query;
    search.placeholder = t('searchPlaceholder');
  }
  const all = Array.isArray(state.entries) ? state.entries : [];
  const filtered = filterEntries(all, query);
  const locale = localeFor();
  if (list) {
    list.replaceChildren();
    filtered.forEach((entry) => {
      const card = el('article', 'sj-entry');
      card.dataset.id = String(entry.id);
      const head = el('div', 'sj-entry__head');
      const title = el('h3', 'sj-entry__title', entry.title);
      const date = el('span', 'sj-entry__date');
      date.appendChild(iconNode('clock'));
      date.appendChild(document.createTextNode(formatEntryDate(entry.saved, locale) || '—'));
      head.append(title, date);
      const ex = el('p', 'sj-entry__excerpt', excerpt(entry.text, 150));
      const actions = el('div', 'sj-entry__actions');
      const makeBtn = (cls, icon, key, handler) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = cls;
        btn.appendChild(iconNode(icon));
        btn.appendChild(el('span', null, t(key)));
        btn.addEventListener('click', handler);
        return btn;
      };
      actions.append(
        makeBtn('sj-btn sj-btn--xs sj-btn--ghost', 'book', 'readEntry', () => H.openReader?.(entry.id)),
        makeBtn('sj-btn sj-btn--xs sj-btn--ghost', 'edit', 'editEntry', () => H.editEntry?.(entry.id)),
        makeBtn('sj-btn sj-btn--xs sj-btn--danger', 'trash', 'deleteEntry', () => H.requestDelete?.(entry.id))
      );
      card.append(head, ex, actions);
      list.appendChild(card);
    });
    list.hidden = filtered.length === 0;
  }
  if (empty) empty.hidden = all.length !== 0;
  if (noResults) noResults.hidden = !(all.length > 0 && filtered.length === 0);
}

export function setActiveTab(name) {
  const tab = TABS.includes(name) ? name : 'write';
  document.querySelectorAll('.sj-tab').forEach((btn) => {
    const on = btn.dataset.tab === tab;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.sj-pane').forEach((pane) => {
    pane.hidden = pane.id !== `panel-${tab}`;
  });
}

export function getActiveTab() {
  const active = document.querySelector('.sj-tab.is-on');
  return active ? active.dataset.tab : 'write';
}

export function refreshStatic() {
  applyStatic(document);
}

/* ------------------------------------------------------------------ init */

export function initUI(handlers) {
  H = handlers;
  $('lockBtn')?.addEventListener('click', () => H.lockBtn?.());
  $('tutorialBtn')?.addEventListener('click', () => H.tutorial?.());
  $('zoomIn')?.addEventListener('click', () => H.zoomIn?.());
  $('zoomOut')?.addEventListener('click', () => H.zoomOut?.());
  $('resetView')?.addEventListener('click', () => H.resetView?.());
  $('writeUnlockBtn')?.addEventListener('click', () => H.focusUnlock?.());
  $('archiveUnlockBtn')?.addEventListener('click', () => H.focusUnlock?.());
  $('securityUnlockBtn')?.addEventListener('click', () => H.focusUnlock?.());
  $('newEntryBtn')?.addEventListener('click', () => H.newEntry?.());
  $('lockNowBtn')?.addEventListener('click', () => H.lock?.());
  $('securityLockBtn')?.addEventListener('click', () => H.lock?.());
  $('showPrivacyBtn')?.addEventListener('click', () => H.showPrivacy?.());
  $('privacyOkBtn')?.addEventListener('click', () => H.privacyAccept?.());
  $('authForm')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    H.authSubmit?.();
  });
  $('passInput')?.addEventListener('input', () => setAuthError(null));
  $('confirmPass')?.addEventListener('input', () => setAuthError(null));
  $('togglePass')?.addEventListener('click', () => {
    const pass = $('passInput');
    if (!pass) return;
    pass.type = pass.type === 'password' ? 'text' : 'password';
    syncPassToggle();
  });
  $('saveBtn')?.addEventListener('click', () => H.save?.());
  $('clearEditorBtn')?.addEventListener('click', () => H.clearEditor?.());
  $('cancelEditBtn')?.addEventListener('click', () => H.cancelEdit?.());
  $('entryText')?.addEventListener('input', () => H.editorInput?.());
  $('searchInput')?.addEventListener('input', (ev) => H.search?.(ev.target.value));
  document.querySelectorAll('.sj-tab').forEach((tab) => {
    tab.addEventListener('click', () => H.setTab?.(tab.dataset.tab));
  });
  $('modalClose')?.addEventListener('click', () => closeModal());
  $('modal')?.addEventListener('click', (ev) => {
    if (ev.target === $('modal')) closeModal();
  });
  $('privacyGate')?.addEventListener('click', (ev) => {
    if (ev.target === $('privacyGate')) {
      let accepted = false;
      try { accepted = Boolean(localStorage.getItem(PRIVACY_KEY)); } catch (err) { accepted = false; }
      if (accepted) closePrivacyGate();
    }
  });

  document.addEventListener('keydown', (ev) => {
    const modal = $('modal');
    if (modal && !modal.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeModal(); return; }
      if (ev.key === 'Tab') {
        const box = modal.querySelector('.sj-modal__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    const gate = $('privacyGate');
    if (gate && !gate.hidden) {
      if (ev.key === 'Escape') {
        let accepted = false;
        try { accepted = Boolean(localStorage.getItem(PRIVACY_KEY)); } catch (err) { accepted = false; }
        if (accepted) { ev.preventDefault(); closePrivacyGate(); }
        return;
      }
      if (ev.key === 'Tab') {
        const box = gate.querySelector('.sj-gate__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    const target = ev.target;
    const tag = target && target.tagName;
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && (target?.id === 'entryText' || target?.id === 'entryTitle')) {
      ev.preventDefault();
      H.save?.();
      return;
    }
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (target && target.isContentEditable)) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (['1', '2', '3'].includes(ev.key)) {
      H.setTab?.(TABS[Number(ev.key) - 1]);
    }
  });
}

export const ui = {
  initUI,
  renderVault,
  renderWrite,
  renderArchive,
  setActiveTab,
  getActiveTab,
  refreshStatic,
  toast,
  openTutorial,
  openReader,
  openDeleteConfirm,
  openModal,
  closeModal,
  isModalOpen,
  setAuthError,
  setAuthBusy,
  openPrivacyGate,
  closePrivacyGate,
  isPrivacyGateOpen,
  esc
};
