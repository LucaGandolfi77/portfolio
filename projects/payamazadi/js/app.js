/**
 * Payamazadi — controller: identity, conversations, local-first queue,
 * manual WebRTC pairing, room tabs/PeerJS, E2EE and Persian glass UI.
 */

import { applyStatic, dayLabel, detectLang, formatNumber, formatTime, getLang, initLang, isRtl, t } from './i18n.js';
import { initGlass } from './glass.js';
import { createStage, stillFor } from './stage.js';
import { renderQr, loadJsQR, decodeCanvasQr } from './qr.js';
import {
  createDirectLinkId,
  conversationIdForDirect,
  conversationIdForRoom,
  formatIceServers,
  normalizeRoomCode,
  normalizeSettings,
  parseIceServers,
  randomRoomCode
} from './config.js';
import {
  canonicalJson,
  decryptJson,
  encryptJson,
  generateIdentity,
  randomId,
  shortNodeId,
  signText,
  verifyIdentity,
  verifyText
} from './crypto.js';
import {
  createEnvelope,
  createMessagePayload,
  createSyncRequestPayload,
  createSyncResponsePayload,
  envelopeSigningText,
  normalizeText,
  validateEnvelope,
  validateMessagePayload
} from './protocol.js';
import {
  HISTORY_LIMIT,
  MAX_TEXT_LENGTH,
  MAX_TTL,
  SYNC_LIMIT
} from './config.js';
import { PayamNetwork, newPeerMessageId } from './network.js';
import { BroadcastTransport } from './transport-broadcast.js';
import { createManualRtc, decodeRtcToken, parseRtcInput } from './transport-rtc.js';
import { PeerRoomTransport } from './transport-peer.js';
import { Store, validateBackup } from './storage.js';
import { computeMissingIds, mergeMessageLists, pickMessagesById, sortMessages } from './sync.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const el = {
  app: $('#app'),
  onboarding: $('#onboarding'),
  workspace: $('#workspace'),
  copyNodeIdTop: $('#copyNodeIdTop'),
  nodeShort: $('#nodeShort'),
  netStateChip: $('#netStateChip'),
  iranianToggle: $('#iranianToggle'),
  settingsBtn: $('#settingsBtn'),
  stageRoot: $('#stageRoot'),
  stageFrame: $('#stageFrame'),
  stageModel: $('#stageModel'),
  stageHint: $('#stageHint'),
  stageStateLabel: $('#stageStateLabel'),
  nicknameInput: $('#nicknameInput'),
  saveNicknameBtn: $('#saveNicknameBtn'),
  copyIdBtn: $('#copyIdBtn'),
  identityShort: $('#identityShort'),
  openRtcBtn: $('#openRtcBtn'),
  openRoomBtn: $('#openRoomBtn'),
  connectError: $('#connectError'),
  connectErrorText: $('#connectErrorText'),
  roomPanel: $('#roomPanel'),
  roomCodeInput: $('#roomCodeInput'),
  createRoomBtn: $('#createRoomBtn'),
  joinRoomBtn: $('#joinRoomBtn'),
  roomStatus: $('#roomStatus'),
  rtcPanel: $('#rtcPanel'),
  rtcOfferTabBtn: $('#rtcOfferTabBtn'),
  rtcJoinTabBtn: $('#rtcJoinTabBtn'),
  rtcOfferPane: $('#rtcOfferPane'),
  rtcJoinPane: $('#rtcJoinPane'),
  rtcCreateBtn: $('#rtcCreateBtn'),
  rtcOfferStatus: $('#rtcOfferStatus'),
  rtcOfferOutput: $('#rtcOfferOutput'),
  offerQr: $('#offerQr'),
  rtcQrNote: $('#rtcQrNote'),
  offerText: $('#offerText'),
  copyOfferBtn: $('#copyOfferBtn'),
  shareOfferBtn: $('#shareOfferBtn'),
  rtcNewOfferBtn: $('#rtcNewOfferBtn'),
  rtcAnswerInput: $('#rtcAnswerInput'),
  rtcCompleteBtn: $('#rtcCompleteBtn'),
  rtcInviteInput: $('#rtcInviteInput'),
  rtcAcceptBtn: $('#rtcAcceptBtn'),
  rtcScanBtn: $('#rtcScanBtn'),
  rtcJoinStatus: $('#rtcJoinStatus'),
  rtcAnswerOutput: $('#rtcAnswerOutput'),
  answerQr: $('#answerQr'),
  rtcAnswerQrNote: $('#rtcAnswerQrNote'),
  answerText: $('#answerText'),
  copyAnswerBtn: $('#copyAnswerBtn'),
  shareAnswerBtn: $('#shareAnswerBtn'),
  recentSection: $('#recentSection'),
  recentList: $('#recentList'),
  mobileNav: $('#mobileNav'),
  deckModel: $('#deckModel'),
  deckStateLabel: $('#deckStateLabel'),
  convTitle: $('#convTitle'),
  convSubtitle: $('#convSubtitle'),
  convKindChip: $('#convKindChip'),
  statPeers: $('#statPeers'),
  statMessages: $('#statMessages'),
  statLinks: $('#statLinks'),
  copyConvBtn: $('#copyConvBtn'),
  copyConvLabel: $('#copyConvLabel'),
  e2eeBtn: $('#e2eeBtn'),
  e2eeBtnLabel: $('#e2eeBtnLabel'),
  leaveBtn: $('#leaveBtn'),
  peerList: $('#peerList'),
  topologyCanvas: $('#topologyCanvas'),
  chatTitle: $('#chatTitle'),
  chatSubtitle: $('#chatSubtitle'),
  chatE2eeBtn: $('#chatE2eeBtn'),
  chatLockIcon: $('#chatLockIcon'),
  messageList: $('#messageList'),
  offlineBanner: $('#offlineBanner'),
  offlineQueueText: $('#offlineQueueText'),
  composer: $('#composer'),
  messageInput: $('#messageInput'),
  sendBtn: $('#sendBtn'),
  settingsModal: $('#settingsModal'),
  settingsClose: $('#settingsClose'),
  settingIranian: $('#settingIranian'),
  settingSignalingEnabled: $('#settingSignalingEnabled'),
  settingSignalingHost: $('#settingSignalingHost'),
  settingSignalingPort: $('#settingSignalingPort'),
  settingSignalingPath: $('#settingSignalingPath'),
  settingSignalingSecure: $('#settingSignalingSecure'),
  settingIce: $('#settingIce'),
  saveSettingsBtn: $('#saveSettingsBtn'),
  exportBackupBtn: $('#exportBackupBtn'),
  importBackupBtn: $('#importBackupBtn'),
  importBackupInput: $('#importBackupInput'),
  wipeDataBtn: $('#wipeDataBtn'),
  diagnosticsLog: $('#diagnosticsLog'),
  e2eeModal: $('#e2eeModal'),
  e2eeClose: $('#e2eeClose'),
  e2eeStatus: $('#e2eeStatus'),
  e2eeForm: $('#e2eeForm'),
  e2eePassInput: $('#e2eePassInput'),
  e2eeConfirmRow: $('#e2eeConfirmRow'),
  e2eeConfirmInput: $('#e2eeConfirmInput'),
  e2eeError: $('#e2eeError'),
  e2eeApplyBtn: $('#e2eeApplyBtn'),
  e2eeDisableBtn: $('#e2eeDisableBtn'),
  scanModal: $('#scanModal'),
  scanCancel: $('#scanCancel'),
  scanVideo: $('#scanVideo'),
  scanStatus: $('#scanStatus'),
  toast: $('#toast')
};

const state = {
  identity: null,
  settings: normalizeSettings({}),
  conversations: [],
  activeConv: null,
  messages: [],
  peers: new Map(),
  network: null,
  rtc: null,
  rtcConv: null,
  rtcRole: '',
  transports: [],
  peerTransport: null,
  sessionMode: '',
  sessionState: 'idle',
  netState: 'idle',
  stageState: 'idle',
  errorFlash: false,
  errorTimer: 0,
  e2eeMap: {},
  passphrases: new Map(),
  offerToken: '',
  scan: { stream: null, raf: 0, active: false, modalOpen: false },
  diag: [],
  eventQueue: Promise.resolve(),
  modalLastFocus: null,
  openModals: [],
  mobileView: 'chat',
  timer: 0,
  initialized: false,
  storagePersistent: false,
  primaryTab: null,
  leaseTimer: 0
};

let stage = null;

/* -------------------------------------------------------------------------- */
/* Utility                                                                    */
/* -------------------------------------------------------------------------- */

function toast(message) {
  if (!message) return;
  if (window.ProjectShell && typeof window.ProjectShell.toast === 'function') {
    window.ProjectShell.toast(message);
    return;
  }
  if (!el.toast) return;
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(state.timer);
  state.timer = setTimeout(() => { el.toast.hidden = true; }, 2400);
}

function confirmDialog(options) {
  if (window.ProjectShell && typeof window.ProjectShell.confirm === 'function') {
    return window.ProjectShell.confirm(options);
  }
  return Promise.resolve(window.confirm(options.message || options.title || ''));
}

function diag(text, level = 'info') {
  const line = `${formatTime(Date.now(), getLang())} [${level}] ${String(text || '').slice(0, 240)}`;
  state.diag.push(line);
  if (state.diag.length > 90) state.diag.shift();
  if (el.diagnosticsLog) el.diagnosticsLog.textContent = state.diag.join('\n');
  if (level === 'error') console.warn('Payamazadi:', text);
}

function showConnectError(message) {
  if (!el.connectError) return;
  if (!message) {
    el.connectError.hidden = true;
    if (el.connectErrorText) el.connectErrorText.textContent = '';
    return;
  }
  if (el.connectErrorText) el.connectErrorText.textContent = message;
  el.connectError.hidden = false;
}

function flashError() {
  state.errorFlash = true;
  clearTimeout(state.errorTimer);
  state.errorTimer = setTimeout(() => {
    state.errorFlash = false;
    updateNetState();
  }, 2200);
  updateNetState();
}

async function copyText(value) {
  const text = String(value == null ? '' : value);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* fallback */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (err) {
    return false;
  }
}

async function shareText(text) {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Payamazadi', text });
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
    }
  }
  const ok = await copyText(text);
  toast(ok ? t('copied') : t('shareUnavailable'));
  return ok;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function currentName() {
  return (state.identity && state.identity.name) || t('guestName', { n: '0000' });
}

function defaultGuestName(identity) {
  const digits = String(identity.shortId || '').replace(/[^0-9A-F]/g, '').slice(-4) || '0000';
  return t('guestName', { n: formatNumber(digits, getLang()) });
}

function convProtected(convId) {
  return Boolean(state.e2eeMap && state.e2eeMap[convId] && state.e2eeMap[convId].enabled);
}

function convUnlocked(convId) {
  return !convProtected(convId) || state.passphrases.has(convId);
}

/* Encrypted messages keep ciphertext + wire envelope on disk; plaintext lives
   only in memory for the unlocked session. */
async function persistMessage(msg) {
  if (!msg) return;
  if (msg.encrypted) {
    const clean = { ...msg, text: '', locked: true };
    await Store.putMessage(clean);
  } else {
    await Store.putMessage(msg);
  }
}

function membersLabel(n) {
  const value = formatNumber(n, getLang());
  return n === 1 ? t('memberOne', { n: value }) : t('members', { n: value });
}

function kindLabel(conv) {
  if (!conv) return '';
  if (conv.kind === 'direct') return t('recentOffline');
  return t('recentRoom');
}

function conversationTitle(conv) {
  if (!conv) return '';
  if (conv.title) return conv.title;
  if (conv.id.startsWith('room:')) return `${t('recentRoom')} · ${conv.id.slice(5)}`;
  if (conv.id.startsWith('direct:')) return `${t('recentOffline')} · ${conv.id.slice(7, 11).toUpperCase()}`;
  return kindLabel(conv);
}

/* -------------------------------------------------------------------------- */
/* Identity & settings                                                        */
/* -------------------------------------------------------------------------- */

const TAB_ID_KEY = 'pf.payam.tabId';
const PRIMARY_KEY = 'pf.payam.primary';
const LEASE_KEY = 'pf.payam.primaryLease';
const GUEST_KEY = 'pf.payam.guestIdentity';
const LEASE_MS = 7000;

function tabId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = randomId('tab', 6);
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch (err) {
    return 'tab-memory';
  }
}

function readLease() {
  try {
    const raw = localStorage.getItem(LEASE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function touchLease() {
  try {
    localStorage.setItem(LEASE_KEY, JSON.stringify({ tabId: tabId(), ts: Date.now() }));
  } catch (err) { /* ignore */ }
}

function releaseLease() {
  const lease = readLease();
  const id = tabId();
  if (lease && lease.tabId === id) {
    try { localStorage.removeItem(LEASE_KEY); } catch (err) { /* ignore */ }
  }
}

/* Primary tab (per browser storage): holds the persistent device identity.
   Additional tabs in the same context are ephemeral peers for local chats. */
function claimPrimaryRole() {
  const id = tabId();
  let wasPrimary = false;
  try { wasPrimary = sessionStorage.getItem(PRIMARY_KEY) === '1'; } catch (err) { wasPrimary = false; }
  const lease = readLease();
  const leaseActive = Boolean(lease && lease.tabId !== id && Date.now() - Number(lease.ts || 0) < LEASE_MS);
  const primary = wasPrimary || !leaseActive;
  if (primary) {
    try { sessionStorage.setItem(PRIMARY_KEY, '1'); } catch (err) { /* ignore */ }
    touchLease();
  } else {
    try { sessionStorage.removeItem(PRIMARY_KEY); } catch (err) { /* ignore */ }
  }
  return primary;
}

async function loadIdentity() {
  if (state.primaryTab === null) state.primaryTab = claimPrimaryRole();
  const primary = state.primaryTab;
  if (!primary) {
    let guest = null;
    try { guest = JSON.parse(sessionStorage.getItem(GUEST_KEY) || 'null'); } catch (err) { guest = null; }
    if (!guest || !guest.id || !guest.publicJwk || !guest.privateJwk) {
      try {
        guest = await generateIdentity();
      } catch (err) {
        diag('crypto identity failed', 'error');
        toast(t('cryptoUnavailable'));
        return null;
      }
      guest.guest = true;
      guest.name = defaultGuestName(guest);
      try { sessionStorage.setItem(GUEST_KEY, JSON.stringify(guest)); } catch (err) { /* ignore */ }
      diag('local-tab guest identity created');
    } else if (!guest.shortId) {
      guest.shortId = shortNodeId(guest.id);
    }
    guest.guest = true;
    if (!guest.name) guest.name = defaultGuestName(guest);
    return guest;
  }
  let identity = await Store.loadIdentity();
  if (!identity || !identity.id || !identity.publicJwk || !identity.privateJwk) {
    try {
      identity = await generateIdentity();
    } catch (err) {
      diag('crypto identity failed', 'error');
      toast(t('cryptoUnavailable'));
      return null;
    }
    identity.name = state.settings.name || defaultGuestName(identity);
    await Store.saveIdentity(identity);
    diag('identity created');
  } else if (!identity.shortId) {
    identity.shortId = shortNodeId(identity.id);
  }
  if (!identity.name) identity.name = state.settings.name || defaultGuestName(identity);
  if (!state.settings.name) {
    state.settings.name = identity.name;
    await Store.saveSettings(state.settings);
  }
  identity.guest = false;
  return identity;
}

function renderIdentity() {
  if (!state.identity) return;
  const short = state.identity.shortId || shortNodeId(state.identity.id);
  if (el.nodeShort) el.nodeShort.textContent = short;
  if (el.identityShort) el.identityShort.textContent = short;
  if (el.nicknameInput && document.activeElement !== el.nicknameInput) el.nicknameInput.value = currentName();
  if (el.copyNodeIdTop) el.copyNodeIdTop.title = t('copyNodeId');
  if (el.nicknameInput) el.nicknameInput.placeholder = t('nicknamePlaceholder');
}

async function saveNickname() {
  if (!state.identity) return;
  let name = String(el.nicknameInput.value || '').trim().slice(0, 40);
  if (!name) name = defaultGuestName(state.identity);
  if (state.identity.guest) {
    state.identity.name = name;
    try { sessionStorage.setItem(GUEST_KEY, JSON.stringify(state.identity)); } catch (err) { /* ignore */ }
  } else {
    const updated = { ...state.identity, name };
    await Store.saveIdentity(updated);
    state.settings.name = name;
    await Store.saveSettings(state.settings);
    state.identity = updated;
  }
  el.nicknameInput.value = name;
  renderIdentity();
  if (state.network) {
    state.network.name = name;
    await state.network.broadcastHello();
  }
  toast(t('nicknameSaved'));
}

function applyMode(mode) {
  const next = mode === 'classic' ? 'classic' : 'iranian';
  state.settings.mode = next;
  if (el.app) el.app.dataset.mode = next;
  if (el.iranianToggle) el.iranianToggle.setAttribute('aria-pressed', String(next === 'iranian'));
  if (el.settingIranian) el.settingIranian.checked = next === 'iranian';
}

async function toggleIranianMode() {
  const next = state.settings.mode === 'iranian' ? 'classic' : 'iranian';
  applyMode(next);
  await Store.saveSettings(state.settings);
  updateStageState();
}

function formatDiag() {
  if (el.diagnosticsLog) el.diagnosticsLog.textContent = state.diag.length ? state.diag.join('\n') : t('diagnosticsEmpty');
}

/* -------------------------------------------------------------------------- */
/* Modals                                                                     */
/* -------------------------------------------------------------------------- */

function openModal(modal, focusSelector) {
  if (!modal) return;
  if (!state.openModals.includes(modal)) state.openModals.push(modal);
  modal.hidden = false;
  document.body.classList.add('modal-open');
  state.modalLastFocus = document.activeElement;
  bustModalInert(modal);
  const target = focusSelector ? modal.querySelector(focusSelector) : modal.querySelector('button, input, select, textarea');
  if (target) { try { target.focus(); } catch (err) { /* ignore */ } }
}

function closeModal(modal) {
  if (!modal) return;
  modal.hidden = true;
  state.openModals = state.openModals.filter(item => item !== modal);
  if (!state.openModals.length) document.body.classList.remove('modal-open');
  if (!state.openModals.length && state.modalLastFocus && typeof state.modalLastFocus.focus === 'function') {
    try { state.modalLastFocus.focus(); } catch (err) { /* ignore */ }
  }
}

function bustModalInert(modal) {
  modal.querySelectorAll('[aria-hidden="true"]').forEach(node => {
    if (node.matches && node.matches('input,button,select,textarea')) node.removeAttribute('aria-hidden');
  });
}

function trapFocus(event) {
  if (event.key !== 'Tab') return;
  const modal = state.openModals[state.openModals.length - 1];
  if (!modal) return;
  const box = modal.querySelector('[role="dialog"]') || modal;
  const focusable = $$('a[href], button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled)', box)
    .filter(node => node.offsetParent !== null && !node.closest('[hidden]'));
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/* -------------------------------------------------------------------------- */
/* Onboarding panels / recent                                                 */
/* -------------------------------------------------------------------------- */

function setPanel(panelId) {
  const rtc = panelId === 'rtcPanel';
  const room = panelId === 'roomPanel';
  if (el.rtcPanel) el.rtcPanel.hidden = !rtc;
  if (el.roomPanel) el.roomPanel.hidden = !room;
  if (el.openRtcBtn) el.openRtcBtn.setAttribute('aria-expanded', String(rtc));
  if (el.openRoomBtn) el.openRoomBtn.setAttribute('aria-expanded', String(room));
  if (room && el.roomCodeInput) setTimeout(() => el.roomCodeInput.focus(), 20);
}

function setRtcTab(mode) {
  const offer = mode !== 'join';
  if (el.rtcOfferTabBtn) el.rtcOfferTabBtn.setAttribute('aria-selected', String(offer));
  if (el.rtcJoinTabBtn) el.rtcJoinTabBtn.setAttribute('aria-selected', String(!offer));
  if (el.rtcOfferPane) el.rtcOfferPane.hidden = !offer;
  if (el.rtcJoinPane) el.rtcJoinPane.hidden = offer;
}

function renderRecent() {
  if (!el.recentSection || !el.recentList) return;
  const list = [...state.conversations].sort((a, b) => (Number(b.lastTs) || 0) - (Number(a.lastTs) || 0));
  el.recentSection.hidden = list.length === 0;
  el.recentList.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const conv of list) {
    const row = document.createElement('div');
    row.className = 'pa-recent-item';
    row.dataset.conv = conv.id;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'pa-recent-item__open';
    const strong = document.createElement('strong');
    strong.textContent = conversationTitle(conv);
    const small = document.createElement('small');
    const ts = conv.lastTs ? `${dayLabel(conv.lastTs, getLang())} · ${formatTime(conv.lastTs, getLang())}` : '';
    small.textContent = `${kindLabel(conv)}${ts ? ` · ${ts}` : ''}`;
    open.append(strong, small);
    open.addEventListener('click', () => openRecentConversation(conv.id));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'pa-recent-item__del';
    del.setAttribute('aria-label', `${t('deleteConversation')}: ${conversationTitle(conv)}`);
    del.title = t('deleteConversation');
    del.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg>';
    del.addEventListener('click', () => deleteConversationWithConfirm(conv.id));
    row.append(open, del);
    fragment.append(row);
  }
  el.recentList.append(fragment);
}

async function ensureConversation({ id, kind, title, role = '' }) {
  let conv = state.conversations.find(item => item.id === id);
  if (!conv) {
    conv = {
      id,
      kind,
      title: title || '',
      role,
      createdAt: Date.now(),
      lastTs: Date.now(),
      unread: 0
    };
    state.conversations.push(conv);
    await Store.putConversation(conv);
  } else {
    let changed = false;
    if (role && conv.role !== role) { conv.role = role; changed = true; }
    if (title && (!conv.title || conv.title === kindLabel(conv))) { /* keep user-visible title */ }
    if (changed) await Store.putConversation(conv);
  }
  return conv;
}

async function deleteConversationWithConfirm(convId) {
  const conv = state.conversations.find(item => item.id === convId);
  if (!conv) return;
  const ok = await confirmDialog({
    title: t('deleteConversation'),
    message: `${t('confirm')}: ${conversationTitle(conv)}`,
    confirmText: t('delete'),
    cancelText: t('cancel')
  });
  if (!ok) return;
  if (state.activeConv && state.activeConv.id === convId) await leaveView();
  await Store.deleteConversation(convId);
  state.conversations = state.conversations.filter(item => item.id !== convId);
  renderRecent();
}

async function openRecentConversation(convId) {
  const conv = state.conversations.find(item => item.id === convId);
  if (!conv) return;
  if (conv.kind === 'room') {
    const code = conv.id.startsWith('room:') ? conv.id.slice(5) : '';
    if (code) {
      await startRoomSession(code, conv.role === 'create' ? 'create' : 'join');
      return;
    }
  }
  stopSession();
  await activateConversation(conv);
  updateOfflineBanner();
  updateNetState();
}

/* -------------------------------------------------------------------------- */
/* Network/session helpers                                                    */
/* -------------------------------------------------------------------------- */

function currentPeers() {
  return state.network ? state.network.getPeers() : [];
}

function onlinePeers() {
  return currentPeers().filter(peer => peer.online);
}

function createNetwork(conv) {
  const net = new PayamNetwork({
    identity: state.identity,
    name: currentName(),
    conv: conv.id,
    onEvent: event => {
      state.eventQueue = state.eventQueue
        .then(() => handleNetworkEvent(net, event))
        .catch(err => console.warn('network event failed', err));
    }
  });
  state.network = net;
  state.peers = new Map();
  return net;
}

function stopSession() {
  if (state.rtc) {
    try { state.rtc.close(); } catch (err) { /* ignore */ }
    state.rtc = null;
  }
  if (state.peerTransport) {
    try { state.peerTransport.stop(); } catch (err) { /* ignore */ }
    state.peerTransport = null;
  }
  for (const transport of state.transports) {
    try { transport.stop(); } catch (err) { /* ignore */ }
  }
  state.transports = [];
  if (state.network) {
    try { state.network.stop(); } catch (err) { /* ignore */ }
    state.network = null;
  }
  state.peers = new Map();
  state.rtcConv = null;
  state.rtcRole = '';
  state.sessionMode = '';
  state.sessionState = 'idle';
  state.offerToken = '';
  renderPeers();
  drawTopology();
  updateNetState();
}

async function handleNetworkEvent(net, event) {
  if (state.network !== net) return;
  if (event.type === 'peer') {
    const peer = event.peer;
    state.peers.set(peer.id, peer);
    if (!state.activeConv && state.rtcConv) await activateConversation(state.rtcConv);
    renderPeers();
    drawTopology();
    updateNetState();
    updateOfflineBanner();
    diag(`peer online: ${peer.shortId || shortNodeId(peer.id)} (${peer.transport})`);
    await syncWithPeer(peer.id);
    await flushQueue();
    return;
  }
  if (event.type === 'peer-offline') {
    const existing = state.peers.get(event.peerId) || event.peer;
    if (existing) {
      state.peers.set(event.peerId, { ...existing, online: false });
    }
    renderPeers();
    drawTopology();
    updateNetState();
    updateOfflineBanner();
    diag(`peer offline: ${shortNodeId(event.peerId)}`);
    return;
  }
  if (event.type === 'links') {
    renderPeers();
    updateNetState();
    return;
  }
  if (event.type === 'message') {
    await ingestMessageEnvelope(event.envelope);
    return;
  }
  if (event.type === 'ack') {
    await handleAck(event.ids);
    return;
  }
  if (event.type === 'sync-request') {
    await handleSyncRequest(event.from, event.ids);
    return;
  }
  if (event.type === 'sync-response') {
    await handleSyncResponse(event.from, event.envelopes);
    return;
  }
  if (event.type === 'log') {
    diag(event.text || 'network log', event.level || 'info');
  }
}

async function createSignedEnvelope(convId, kind, { to = '*', payload = {}, id, ts, ttl = MAX_TTL, hops = 0 } = {}) {
  const envelope = createEnvelope({
    kind,
    conv: convId,
    from: state.identity.id,
    to,
    payload,
    id,
    ts,
    ttl,
    hops
  });
  envelope.sig = await signText(state.identity.privateJwk, envelopeSigningText(envelope));
  return envelope;
}

async function flushQueue() {
  if (!state.activeConv || !state.network) return;
  if (!onlinePeers().length) return;
  const queued = state.messages.filter(msg => msg.from === state.identity.id && (msg.status === 'queued' || msg.status === 'failed') && msg.envelope);
  if (!queued.length) return;
  for (const msg of queued) {
    await state.network.sendEnvelope(msg.envelope);
    msg.status = 'sent';
    await persistMessage(msg);
  }
  renderMessages();
  updateOfflineBanner();
}

async function syncWithPeer(peerId) {
  if (!state.network || !state.activeConv) return;
  const ids = state.messages.slice(-HISTORY_LIMIT).map(msg => msg.id);
  await state.network.sendSyncRequest(peerId, ids);
}

async function handleSyncRequest(from, ids) {
  if (!state.network || !state.activeConv) return;
  const missing = computeMissingIds(state.messages.map(msg => msg.id), ids, SYNC_LIMIT);
  const envelopes = pickMessagesById(state.messages, missing).map(msg => msg.envelope).filter(Boolean);
  if (envelopes.length) {
    await state.network.sendSyncResponse(from, envelopes);
    diag(`sync → ${shortNodeId(from)}: ${envelopes.length} messages`);
  }
}

async function handleSyncResponse(from, envelopes) {
  if (!state.network || !state.activeConv) return;
  const ackIds = [];
  for (const envelope of envelopes) {
    if (!envelope || envelope.kind !== 'msg' || envelope.conv !== state.activeConv.id) continue;
    const validity = validateEnvelope(envelope);
    if (!validity.ok) continue;
    const peer = state.peers.get(envelope.from);
    if (!peer || !peer.publicJwk) continue;
    const ok = await verifyText(peer.publicJwk, envelopeSigningText(envelope), envelope.sig);
    if (!ok) continue;
    await ingestMessageEnvelope(envelope, { fromSync: true });
    ackIds.push(envelope.payload.msg.id);
  }
  if (ackIds.length) await state.network.sendAck(ackIds);
  if (ackIds.length) diag(`sync ← ${shortNodeId(from)}: ${ackIds.length} messages`);
}

async function ingestMessageEnvelope(envelope, options = {}) {
  if (!state.activeConv || envelope.conv !== state.activeConv.id) return;
  const validated = validateMessagePayload(envelope.payload);
  if (!validated.ok) return;
  const wire = validated.msg;
  if (state.messages.some(msg => msg.id === wire.id)) {
    if (!options.fromSync && state.network) await state.network.sendAck([wire.id]);
    return;
  }
  let text = '';
  let locked = false;
  if (wire.encrypted) {
    if (!state.e2eeMap[envelope.conv] || !state.e2eeMap[envelope.conv].enabled) {
      state.e2eeMap[envelope.conv] = { enabled: true };
      await Store.saveE2eeMap(state.e2eeMap);
    }
    const pass = state.passphrases.get(envelope.conv);
    if (pass) {
      try {
        const obj = await decryptJson(wire.body, pass, envelope.conv);
        text = normalizeText(typeof obj === 'string' ? obj : obj.text);
      } catch (err) {
        locked = true;
      }
    } else {
      locked = true;
    }
  } else {
    text = normalizeText(wire.body);
  }
  const record = {
    id: wire.id,
    conv: envelope.conv,
    from: envelope.from,
    fromName: wire.fromName || shortNodeId(envelope.from),
    ts: Number(wire.ts) || Date.now(),
    text,
    encrypted: Boolean(wire.encrypted),
    body: wire.body,
    locked,
    status: 'received',
    envelope
  };
  await persistMessage(record);
  state.messages = mergeMessageLists(state.messages, [record]);
  updateConversationMeta(record.ts, wire.encrypted ? '' : record.text);
  await Store.putConversation(state.activeConv);
  renderMessages();
  updateStats();
  updateE2eeUi();
  renderRecent();
  if (!options.fromSync && state.network) await state.network.sendAck([wire.id]);
  diag(`message received from ${shortNodeId(envelope.from)}${locked ? ' (locked)' : ''}`);
}

async function handleAck(ids) {
  if (!Array.isArray(ids) || !ids.length) return;
  const wanted = new Set(ids);
  let changed = false;
  for (const msg of state.messages) {
    if (msg.from === state.identity.id && wanted.has(msg.id) && msg.status !== 'delivered') {
      msg.status = 'delivered';
      await persistMessage(msg);
      changed = true;
    }
  }
  if (changed) {
    renderMessages();
    diag(`ack: ${ids.length} messages`);
  }
}

function updateConversationMeta(ts, preview) {
  if (!state.activeConv) return;
  state.activeConv.lastTs = Math.max(Number(state.activeConv.lastTs) || 0, Number(ts) || Date.now());
  if (preview) state.activeConv.lastPreview = preview.slice(0, 90);
}

async function decryptLockedMessages(convId, passphrase) {
  let unlocked = 0;
  let failed = 0;
  for (const msg of state.messages) {
    if (msg.conv !== convId || !msg.encrypted || !msg.locked || !msg.body) continue;
    try {
      const obj = await decryptJson(msg.body, passphrase, convId);
      msg.text = normalizeText(typeof obj === 'string' ? obj : obj.text);
      msg.locked = false;
      unlocked += 1;
      await persistMessage(msg);
    } catch (err) {
      failed += 1;
    }
  }
  return { unlocked, failed };
}

/* -------------------------------------------------------------------------- */
/* Conversations UI                                                           */
/* -------------------------------------------------------------------------- */

async function activateConversation(conv) {
  if (!conv) return;
  if (state.activeConv && state.activeConv.id === conv.id) {
    updateConvHeader();
    return;
  }
  state.activeConv = conv;
  state.messages = sortMessages(await Store.listMessages(conv.id, HISTORY_LIMIT));
  if (state.messages.some(msg => msg.encrypted) && !convProtected(conv.id)) {
    state.e2eeMap[conv.id] = { enabled: true };
    await Store.saveE2eeMap(state.e2eeMap);
  }
  conv.unread = 0;
  await Store.putConversation(conv);
  showWorkspace();
  renderWorkspace();
  updateE2eeUi();
  updateOfflineBanner();
  updateNetState();
  scrollMessagesBottom();
  diag(`conversation opened: ${conv.id}`);
}

function showWorkspace() {
  if (el.onboarding) el.onboarding.hidden = true;
  if (el.workspace) el.workspace.hidden = false;
  if (stage) stage.setActive(false);
  setMobileView('chat');
}

function showOnboarding() {
  if (el.onboarding) el.onboarding.hidden = false;
  if (el.workspace) el.workspace.hidden = true;
  if (stage) stage.setActive(true);
  updateStageState();
}

function renderWorkspace() {
  if (!state.activeConv) return;
  updateConvHeader();
  renderPeers();
  drawTopology();
  renderMessages();
  updateStats();
  updateE2eeUi();
  updateOfflineBanner();
  updateStageState();
  setMobileView(state.mobileView || 'chat');
}

function updateConvHeader() {
  const conv = state.activeConv;
  if (!conv) return;
  const online = onlinePeers().length;
  if (el.convTitle) el.convTitle.textContent = conversationTitle(conv);
  if (el.convSubtitle) el.convSubtitle.textContent = conv.id;
  if (el.convKindChip) el.convKindChip.textContent = kindLabel(conv);
  if (el.chatTitle) el.chatTitle.textContent = conversationTitle(conv);
  if (el.chatSubtitle) el.chatSubtitle.textContent = `${membersLabel(online)} · ${kindLabel(conv)}`;
  if (el.copyConvLabel) el.copyConvLabel.textContent = conv.kind === 'room' ? t('roomCopyCode') : t('copy');
  if (el.copyConvBtn) el.copyConvBtn.dataset.copy = conv.id;
}

function updateStats() {
  const online = onlinePeers().length;
  const links = state.network ? state.network.openLinks().length : 0;
  if (el.statPeers) el.statPeers.textContent = formatNumber(online, getLang());
  if (el.statMessages) el.statMessages.textContent = formatNumber(state.messages.length, getLang());
  if (el.statLinks) el.statLinks.textContent = formatNumber(links, getLang());
  if (state.activeConv && el.chatSubtitle) {
    el.chatSubtitle.textContent = `${membersLabel(online)} · ${kindLabel(state.activeConv)}`;
  }
}

function scrollMessagesBottom() {
  if (!el.messageList) return;
  el.messageList.scrollTop = el.messageList.scrollHeight;
}

function renderMessages() {
  if (!el.messageList) return;
  const list = sortMessages(state.messages);
  el.messageList.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'pa-chat-empty';
    const strong = document.createElement('strong');
    strong.textContent = t('conversationEmptyTitle');
    const p = document.createElement('p');
    p.textContent = t('conversationEmptyLead');
    empty.append(strong, p);
    el.messageList.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  let lastDay = '';
  for (const msg of list) {
    const day = dayLabel(msg.ts, getLang());
    if (day !== lastDay) {
      lastDay = day;
      const sep = document.createElement('span');
      sep.className = 'pa-day';
      sep.textContent = day;
      fragment.append(sep);
    }
    const own = msg.from === state.identity.id;
    const article = document.createElement('article');
    article.className = `pa-msg${own ? ' pa-msg--own' : ''}`;
    article.dataset.msg = msg.id;
    if (!own) {
      const sender = document.createElement('span');
      sender.className = 'pa-msg__sender';
      sender.textContent = msg.fromName || shortNodeId(msg.from);
      article.append(sender);
    }
    const bubble = document.createElement('div');
    bubble.className = `pa-msg__bubble${msg.locked ? ' is-locked' : ''}`;
    bubble.textContent = msg.locked ? t('lockedMessage') : (msg.text || '');
    article.append(bubble);

    const meta = document.createElement('div');
    meta.className = 'pa-msg__meta';
    const time = document.createElement('time');
    time.dateTime = new Date(msg.ts).toISOString();
    time.textContent = formatTime(msg.ts, getLang());
    meta.append(time);
    if (msg.encrypted) {
      const badge = document.createElement('span');
      badge.className = 'pa-msg__badge pa-msg__badge--enc';
      const icon = document.createElement('svg');
      icon.setAttribute('class', 'ico');
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = `<use href="#${msg.locked ? 'i-lock' : 'i-unlock'}"/>`;
      badge.append(icon, document.createTextNode(t(msg.locked ? 'lockedBadge' : 'encryptedBadge')));
      meta.append(badge);
    }
    if (own) {
      const statusKey = msg.status === 'queued' ? 'pending' : msg.status === 'sent' ? 'sent' : msg.status === 'delivered' ? 'delivered' : msg.status === 'failed' ? 'failed' : '';
      if (statusKey) {
        const badge = document.createElement('span');
        badge.className = 'pa-msg__badge pa-msg__badge--status';
        badge.dataset.status = msg.status;
        badge.textContent = t(statusKey);
        meta.append(badge);
      }
    }
    const actions = document.createElement('span');
    actions.className = 'pa-msg__actions';
    if (!msg.locked && msg.text) {
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'pa-msg__action';
      copy.title = t('copyMessage');
      copy.setAttribute('aria-label', `${t('copyMessage')}`);
      copy.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-copy"/></svg>';
      copy.addEventListener('click', async () => {
        const ok = await copyText(msg.text);
        toast(ok ? t('messageCopied') : t('copyFailed'));
      });
      actions.append(copy);
    }
    if (own && (msg.status === 'queued' || msg.status === 'failed') && msg.envelope) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'pa-msg__action';
      retry.title = t('retrySend');
      retry.setAttribute('aria-label', t('retrySend'));
      retry.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-retry"/></svg>';
      retry.addEventListener('click', () => retryMessage(msg.id));
      actions.append(retry);
    }
    if (actions.childNodes.length) meta.append(actions);
    article.append(meta);
    fragment.append(article);
  }
  el.messageList.append(fragment);
  scrollMessagesBottom();
}

async function retryMessage(msgId) {
  const msg = state.messages.find(item => item.id === msgId);
  if (!msg || !msg.envelope) return;
  msg.status = 'queued';
  await persistMessage(msg);
  if (state.network && onlinePeers().length) {
    await state.network.sendEnvelope(msg.envelope);
    msg.status = 'sent';
    await persistMessage(msg);
  }
  renderMessages();
  updateOfflineBanner();
}

function renderPeers() {
  if (!el.peerList) return;
  const peers = currentPeers();
  el.peerList.replaceChildren();
  if (!peers.length) {
    const empty = document.createElement('li');
    empty.className = 'pa-empty-hint';
    empty.textContent = t('noPeersConnected');
    el.peerList.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const peer of peers) {
    const li = document.createElement('li');
    li.className = `pa-peer ${peer.online ? 'is-online' : 'is-offline'}`;
    li.dataset.peer = peer.id;
    const dot = document.createElement('span');
    dot.className = 'pa-peer__dot';
    const main = document.createElement('span');
    main.className = 'pa-peer__main';
    const name = document.createElement('span');
    name.className = 'pa-peer__name';
    name.textContent = peer.name || peer.shortId || shortNodeId(peer.id);
    const meta = document.createElement('span');
    meta.className = 'pa-peer__meta';
    meta.textContent = `${peer.shortId || shortNodeId(peer.id)} · ${peer.online ? t('peerOnline') : t('peerOffline')}`;
    main.append(name, meta);
    const kind = document.createElement('span');
    kind.className = 'pa-peer__kind';
    if (peer.transport === 'local') kind.textContent = t('peerLocal');
    else if (peer.transport === 'webrtc') kind.textContent = t('peerWebrtc');
    else if (peer.hops > 0 || peer.transport === 'relay') kind.textContent = t('peerRelayed', { n: formatNumber(Math.max(1, peer.hops || 1), getLang()) });
    else kind.textContent = t('peerPeerjs');
    li.append(dot, main, kind);
    fragment.append(li);
  }
  el.peerList.append(fragment);
  updateStats();
}

function drawTopology() {
  const canvas = el.topologyCanvas;
  if (!canvas) return;
  const width = canvas.clientWidth || 0;
  const height = canvas.clientHeight || 170;
  if (width < 10) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const css = getComputedStyle(el.app || document.documentElement);
  const primary = css.getPropertyValue('--pa-primary').trim() || '#3ec7c9';
  const gold = css.getPropertyValue('--pa-gold').trim() || '#f4c56a';
  const muted = css.getPropertyValue('--pa-ink-muted').trim() || '#90a6c6';
  const danger = css.getPropertyValue('--pa-danger').trim() || '#d14a62';

  const cx = width / 2;
  const cy = height / 2;
  const peers = currentPeers();
  const radius = Math.min(width, height) * 0.34;

  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  const positions = peers.map((peer, index) => {
    const angle = (index / Math.max(1, peers.length)) * Math.PI * 2 - Math.PI / 2;
    return {
      peer,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius
    };
  });

  for (const item of positions) {
    ctx.strokeStyle = item.peer.online ? (item.peer.transport === 'local' ? primary : gold) : 'rgba(144,166,198,.35)';
    ctx.lineWidth = item.peer.hops > 1 ? 1.2 : 2;
    ctx.setLineDash(item.peer.online ? [] : [3, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(item.x, item.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // self node
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  ctx.font = '700 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(t('you'), cx, cy + 12);

  for (const item of positions) {
    ctx.fillStyle = item.peer.online ? (item.peer.transport === 'local' ? primary : gold) : danger;
    ctx.globalAlpha = item.peer.online ? 1 : 0.5;
    ctx.beginPath();
    ctx.arc(item.x, item.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = muted;
    ctx.font = '600 9px ui-sans-serif, system-ui, sans-serif';
    const label = String(item.peer.name || item.peer.shortId || '').slice(0, 10);
    ctx.fillText(label, item.x, item.y + 10);
  }
}

function updateOfflineBanner() {
  if (!el.offlineBanner) return;
  if (!state.activeConv) {
    el.offlineBanner.hidden = true;
    return;
  }
  const online = onlinePeers().length;
  const queued = state.messages.filter(msg => msg.from === state.identity.id && (msg.status === 'queued' || msg.status === 'failed')).length;
  if (online > 0) {
    el.offlineBanner.hidden = true;
  } else {
    el.offlineBanner.hidden = false;
    if (el.offlineQueueText) {
      const base = t('offlineQueueNotice');
      el.offlineQueueText.textContent = queued > 0 ? `${base} · ${t('offlineQueueCount', { n: formatNumber(queued, getLang()) })}` : base;
    }
  }
  if (state.activeConv && el.chatSubtitle) {
    el.chatSubtitle.textContent = `${membersLabel(online)} · ${kindLabel(state.activeConv)}`;
  }
}

function updateNetState() {
  const online = onlinePeers().length;
  const waiting = Boolean(state.sessionMode) && online === 0 && ['rtc', 'room'].includes(state.sessionMode) && state.sessionState !== 'idle';
  let netState = 'idle';
  let stageState = 'idle';
  if (online > 0) {
    netState = 'connected';
    stageState = 'connected';
  } else if (waiting) {
    netState = 'connecting';
    stageState = 'seeking';
  } else if (state.errorFlash) {
    netState = 'error';
    stageState = 'error';
  }
  state.netState = netState;
  state.stageState = stageState;
  if (el.netStateChip) {
    el.netStateChip.dataset.state = netState;
    el.netStateChip.textContent = t(netState === 'connected' ? 'connected' : netState === 'connecting' ? 'connecting' : netState === 'error' ? 'offline' : 'idle');
  }
  updateStageState();
  updateStats();
  updateOfflineBanner();
}

function updateStageState() {
  if (!el.app) return;
  el.app.dataset.state = state.activeConv ? state.stageState : (state.stageState === 'seeking' ? 'seeking' : state.errorFlash ? 'error' : 'idle');
  const labelKey = state.stageState === 'connected' ? 'connected' : state.stageState === 'seeking' ? 'connecting' : state.stageState === 'error' ? 'offline' : 'idle';
  if (el.stageStateLabel) {
    el.stageStateLabel.dataset.state = state.stageState;
    el.stageStateLabel.textContent = t(labelKey);
  }
  if (el.deckStateLabel) el.deckStateLabel.textContent = t(labelKey);
  if (el.deckModel) {
    const src = stillFor(state.stageState);
    if (el.deckModel.getAttribute('src') !== src) el.deckModel.setAttribute('src', src);
  }
}

async function leaveView() {
  if (state.activeConv) {
    try { await Store.putConversation(state.activeConv); } catch (err) { /* ignore */ }
  }
  stopSession();
  state.activeConv = null;
  state.messages = [];
  state.sessionMode = '';
  state.sessionState = 'idle';
  state.errorFlash = false;
  showOnboarding();
  renderIdentity();
  renderRecent();
  updateNetState();
}

function setMobileView(view) {
  const next = ['chat', 'peers', 'connect'].includes(view) ? view : 'chat';
  state.mobileView = next;
  if (el.workspace) el.workspace.dataset.mobileView = next;
  $$('[data-mobile-view-btn]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.mobileViewBtn === next)));
  if (next === 'peers') requestAnimationFrame(() => drawTopology());
}

/* -------------------------------------------------------------------------- */
/* E2EE                                                                       */
/* -------------------------------------------------------------------------- */

function updateE2eeUi() {
  const conv = state.activeConv;
  const protectedConv = conv ? convProtected(conv.id) : false;
  const unlocked = conv ? convUnlocked(conv.id) : true;
  if (el.chatE2eeBtn) {
    el.chatE2eeBtn.classList.toggle('is-encrypted', protectedConv);
    el.chatE2eeBtn.title = t('e2eeTitle');
  }
  if (el.chatLockIcon) el.chatLockIcon.setAttribute('href', protectedConv && unlocked ? '#i-unlock' : '#i-lock');
  if (el.e2eeBtnLabel) el.e2eeBtnLabel.textContent = t('e2eeTitle');
  if (el.messageInput && el.sendBtn) {
    const locked = protectedConv && !unlocked;
    el.messageInput.disabled = locked;
    el.sendBtn.disabled = locked;
    el.messageInput.placeholder = locked ? t('lockedMessage') : t('composerPlaceholder');
  }
}

function refreshE2eeModal() {
  if (!state.activeConv) return;
  const convId = state.activeConv.id;
  const protectedConv = convProtected(convId);
  const unlocked = state.passphrases.has(convId);
  const passLabel = el.e2eePassInput ? el.e2eePassInput.previousElementSibling : null;
  if (el.e2eeError) el.e2eeError.hidden = true;
  if (!protectedConv) {
    if (el.e2eeStatus) el.e2eeStatus.textContent = t('e2eeStatusOff');
    if (passLabel) passLabel.hidden = false;
    if (el.e2eePassInput) { el.e2eePassInput.hidden = false; el.e2eePassInput.value = ''; }
    if (el.e2eeConfirmRow) el.e2eeConfirmRow.hidden = false;
    if (el.e2eeConfirmInput) el.e2eeConfirmInput.value = '';
    if (el.e2eeApplyBtn) { el.e2eeApplyBtn.hidden = false; el.e2eeApplyBtn.querySelector('span').textContent = t('e2eeApply'); }
    if (el.e2eeDisableBtn) el.e2eeDisableBtn.hidden = true;
  } else if (!unlocked) {
    if (el.e2eeStatus) el.e2eeStatus.textContent = t('e2eeStatusLocked');
    if (passLabel) passLabel.hidden = false;
    if (el.e2eePassInput) { el.e2eePassInput.hidden = false; el.e2eePassInput.value = ''; }
    if (el.e2eeConfirmRow) el.e2eeConfirmRow.hidden = true;
    if (el.e2eeApplyBtn) { el.e2eeApplyBtn.hidden = false; el.e2eeApplyBtn.querySelector('span').textContent = t('e2eeUnlock'); }
    if (el.e2eeDisableBtn) el.e2eeDisableBtn.hidden = true;
  } else {
    if (el.e2eeStatus) el.e2eeStatus.textContent = t('e2eeStatusOn');
    if (passLabel) passLabel.hidden = true;
    if (el.e2eePassInput) { el.e2eePassInput.hidden = true; el.e2eePassInput.value = ''; }
    if (el.e2eeConfirmRow) el.e2eeConfirmRow.hidden = true;
    if (el.e2eeApplyBtn) el.e2eeApplyBtn.hidden = true;
    if (el.e2eeDisableBtn) el.e2eeDisableBtn.hidden = false;
  }
}

function openE2eeModal() {
  if (!state.activeConv) return;
  refreshE2eeModal();
  openModal(el.e2eeModal, el.e2eePassInput && !el.e2eePassInput.hidden ? '#e2eePassInput' : '#e2eeDisableBtn');
}

function setE2eeError(key) {
  if (!el.e2eeError) return;
  if (!key) {
    el.e2eeError.hidden = true;
    return;
  }
  el.e2eeError.textContent = t(key);
  el.e2eeError.hidden = false;
}

async function applyE2ee() {
  if (!state.activeConv) return;
  const convId = state.activeConv.id;
  const pass = String(el.e2eePassInput.value || '');
  const protectedConv = convProtected(convId);
  const unlocked = state.passphrases.has(convId);
  setE2eeError('');
  if (!protectedConv) {
    if (pass.trim().length < 6) { setE2eeError('e2eeTooShort'); return; }
    if (pass !== el.e2eeConfirmInput.value) { setE2eeError('e2eeMismatch'); return; }
    state.passphrases.set(convId, pass);
    state.e2eeMap[convId] = { enabled: true };
    await Store.saveE2eeMap(state.e2eeMap);
    await decryptLockedMessages(convId, pass);
    toast(t('e2eeApplied'));
    closeModal(el.e2eeModal);
    updateE2eeUi();
    renderMessages();
    return;
  }
  if (!unlocked) {
    if (!pass.trim()) { setE2eeError('e2eeNeedsPassphrase'); return; }
    const lockedCount = state.messages.filter(msg => msg.encrypted && msg.locked).length;
    if (lockedCount > 0) {
      const result = await decryptLockedMessages(convId, pass);
      if (result.unlocked === 0) { setE2eeError('e2eeWrong'); return; }
      state.passphrases.set(convId, pass);
      toast(t('e2eeUnlockMessages', { n: formatNumber(result.unlocked, getLang()) }));
    } else {
      state.passphrases.set(convId, pass);
      toast(t('e2eeUnlocked'));
    }
    closeModal(el.e2eeModal);
    updateE2eeUi();
    renderMessages();
  }
}

async function disableE2ee() {
  if (!state.activeConv) return;
  const convId = state.activeConv.id;
  state.passphrases.delete(convId);
  delete state.e2eeMap[convId];
  await Store.saveE2eeMap(state.e2eeMap);
  toast(t('e2eeDisabled'));
  closeModal(el.e2eeModal);
  updateE2eeUi();
}

/* -------------------------------------------------------------------------- */
/* RTC manual pairing                                                         */
/* -------------------------------------------------------------------------- */

function iceServersFromSettings() {
  return parseIceServers(state.settings.iceText);
}

function handleRtcState(rtcState) {
  if (rtcState === 'gathering') {
    state.sessionState = 'seeking';
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcGathering');
    if (el.rtcJoinStatus) el.rtcJoinStatus.textContent = t('rtcGathering');
  } else if (rtcState === 'waiting') {
    state.sessionState = 'seeking';
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcWaiting');
  } else if (rtcState === 'connecting') {
    state.sessionState = 'seeking';
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcConnecting');
    if (el.rtcJoinStatus) el.rtcJoinStatus.textContent = t('rtcConnecting');
  } else if (rtcState === 'connected') {
    state.sessionState = 'connected';
    showConnectError('');
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcConnected');
    if (el.rtcJoinStatus) el.rtcJoinStatus.textContent = t('rtcConnected');
    diag('WebRTC connected');
  } else if (rtcState === 'error') {
    state.sessionState = 'error';
    flashError();
  } else if (rtcState === 'closed') {
    if (state.sessionMode === 'rtc') state.sessionState = 'idle';
  }
  updateNetState();
}

function handleRtcError(error) {
  const code = error && error.code ? error.code : '';
  let key = 'rtcConnectionFailed';
  if (code === 'timeout') key = 'rtcTimeout';
  else if (code === 'bad-package') key = 'rtcBadPackage';
  else if (code === 'no-rtc') key = 'rtcNoRtc';
  diag(`WebRTC error: ${code || (error && error.message) || 'unknown'}`, 'error');
  const message = t(key);
  showConnectError(message);
  if (state.activeConv) toast(message);
  flashError();
}

function rtcErrorMessage(error) {
  const code = error && error.code ? error.code : '';
  if (code === 'bad-package') return t('rtcBadPackage');
  if (code === 'no-rtc') return t('rtcNoRtc');
  if (code === 'timeout') return t('rtcTimeout');
  return t('rtcConnectionFailed');
}

function ensureRtcConversation(conv) {
  if (!state.network || state.network.conv !== conv.id) {
    if (state.network) { try { state.network.stop(); } catch (err) { /* ignore */ } }
    createNetwork(conv);
  }
  state.rtcConv = conv;
}

function renderQrSafe(canvas, note, token) {
  if (!canvas) return;
  const wrap = canvas.closest('.pa-qr-wrap');
  if (wrap) wrap.hidden = false;
  if (note) note.hidden = true;
  try {
    renderQr(canvas, token, { size: 260 });
  } catch (err) {
    if (wrap) wrap.hidden = true;
    if (note) note.hidden = false;
  }
}

async function createRtcInvite() {
  if (!state.identity) return;
  showConnectError('');
  if (state.rtc || state.network) stopSession();
  const linkId = createDirectLinkId();
  const convId = conversationIdForDirect(linkId);
  const conv = await ensureConversation({
    id: convId,
    kind: 'direct',
    title: '',
    role: 'join'
  });
  ensureRtcConversation(conv);
  state.sessionMode = 'rtc';
  state.rtcRole = 'offer';
  state.sessionState = 'seeking';
  state.offerToken = '';
  if (el.rtcOfferOutput) el.rtcOfferOutput.hidden = true;
  if (el.rtcAnswerInput) el.rtcAnswerInput.value = '';
  if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcGathering');
  el.rtcCreateBtn.disabled = true;
  updateNetState();
  try {
    const session = createManualRtc({
      convId,
      iceServers: iceServersFromSettings(),
      onLink: link => {
        if (state.network) state.network.attachLink(link);
        if (state.rtcConv) activateConversation(state.rtcConv);
      },
      onState: handleRtcState,
      onError: handleRtcError
    });
    state.rtc = session;
    const token = await session.createOffer();
    if (!token) return;
    state.offerToken = token;
    if (el.offerText) el.offerText.value = token;
    renderQrSafe(el.offerQr, el.rtcQrNote, token);
    if (el.rtcOfferOutput) el.rtcOfferOutput.hidden = false;
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcWaiting');
    diag('WebRTC invite created');
  } catch (error) {
    showConnectError(rtcErrorMessage(error));
    diag(`WebRTC offer failed: ${error && error.message}`, 'error');
  } finally {
    if (el.rtcCreateBtn) el.rtcCreateBtn.disabled = false;
  }
}

async function completeRtcConnection() {
  showConnectError('');
  if (!state.rtc || state.rtcRole !== 'offer') {
    showConnectError(t('rtcBadPackage'));
    return;
  }
  const token = String(el.rtcAnswerInput.value || '').trim();
  const pkg = parseRtcInput(token);
  if (!pkg || pkg.t !== 'answer') {
    showConnectError(t('rtcBadPackage'));
    return;
  }
  el.rtcCompleteBtn.disabled = true;
  try {
    await state.rtc.acceptAnswer(token);
    if (el.rtcOfferStatus) el.rtcOfferStatus.textContent = t('rtcConnecting');
    diag('WebRTC answer accepted');
  } catch (error) {
    showConnectError(rtcErrorMessage(error));
    diag(`WebRTC answer failed: ${error && error.message}`, 'error');
  } finally {
    if (el.rtcCompleteBtn) el.rtcCompleteBtn.disabled = false;
  }
}

async function acceptRtcInvite() {
  showConnectError('');
  const token = String(el.rtcInviteInput.value || '').trim();
  const pkg = parseRtcInput(token);
  if (!pkg || pkg.t !== 'offer') {
    showConnectError(t('rtcBadPackage'));
    return;
  }
  el.rtcAcceptBtn.disabled = true;
  if (el.rtcJoinStatus) el.rtcJoinStatus.textContent = t('rtcGathering');
  if (el.rtcAnswerOutput) el.rtcAnswerOutput.hidden = true;
  try {
    if (state.rtc || state.network) stopSession();
    let createdConv = null;
    const session = createManualRtc({
      iceServers: iceServersFromSettings(),
      onLink: link => {
        if (state.network) state.network.attachLink(link);
        if (state.rtcConv) activateConversation(state.rtcConv);
      },
      onState: handleRtcState,
      onError: handleRtcError
    });
    const answer = await session.acceptOffer(token);
    if (!answer) return;
    const convId = session.getConvId();
    createdConv = await ensureConversation({
      id: convId,
      kind: 'direct',
      title: '',
      role: 'join'
    });
    state.rtc = session;
    state.sessionMode = 'rtc';
    state.rtcRole = 'answer';
    state.sessionState = 'seeking';
    ensureRtcConversation(createdConv);
    if (el.answerText) el.answerText.value = answer;
    renderQrSafe(el.answerQr, el.rtcAnswerQrNote, answer);
    if (el.rtcAnswerOutput) el.rtcAnswerOutput.hidden = false;
    if (el.rtcJoinStatus) el.rtcJoinStatus.textContent = t('rtcAnswerReady');
    diag('WebRTC answer created');
  } catch (error) {
    showConnectError(rtcErrorMessage(error));
    diag(`WebRTC accept failed: ${error && error.message}`, 'error');
  } finally {
    if (el.rtcAcceptBtn) el.rtcAcceptBtn.disabled = false;
  }
}

/* -------------------------------------------------------------------------- */
/* QR scanning                                                                */
/* -------------------------------------------------------------------------- */

async function startQrScan() {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    toast(t('rtcScanUnsupported'));
    return;
  }
  state.scan.modalOpen = true;
  if (el.scanStatus) el.scanStatus.textContent = t('rtcScanHint');
  openModal(el.scanModal, '#scanCancel');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (!state.scan.modalOpen) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    state.scan.stream = stream;
    el.scanVideo.srcObject = stream;
    el.scanVideo.muted = true;
    el.scanVideo.setAttribute('playsinline', '');
    await el.scanVideo.play().catch(() => {});
    const jsQR = await loadJsQR();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = () => {
      if (!state.scan.active) return;
      if (el.scanVideo.readyState >= 2 && el.scanVideo.videoWidth) {
        const scale = Math.min(1, 640 / Math.max(el.scanVideo.videoWidth, el.scanVideo.videoHeight));
        canvas.width = Math.max(1, Math.round(el.scanVideo.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(el.scanVideo.videoHeight * scale));
        ctx.drawImage(el.scanVideo, 0, 0, canvas.width, canvas.height);
        const text = decodeCanvasQr(canvas, jsQR);
        const pkg = text ? parseRtcInput(text) : null;
        if (pkg && pkg.t === 'offer') {
          if (el.rtcInviteInput) el.rtcInviteInput.value = text;
          stopQrScan(true);
          acceptRtcInvite();
          return;
        }
      }
      state.scan.raf = requestAnimationFrame(tick);
    };
    state.scan.active = true;
    state.scan.raf = requestAnimationFrame(tick);
  } catch (err) {
    if (el.scanStatus) el.scanStatus.textContent = t('rtcScanError');
    diag(`QR scan error: ${err && err.message}`, 'warn');
  }
}

function stopQrScan(closeModalToo = false) {
  state.scan.active = false;
  state.scan.modalOpen = false;
  cancelAnimationFrame(state.scan.raf);
  if (state.scan.stream) {
    for (const track of state.scan.stream.getTracks()) {
      try { track.stop(); } catch (err) { /* ignore */ }
    }
    state.scan.stream = null;
  }
  if (el.scanVideo) el.scanVideo.srcObject = null;
  if (closeModalToo) closeModal(el.scanModal);
}

/* -------------------------------------------------------------------------- */
/* Room flow (BroadcastChannel + optional PeerJS)                             */
/* -------------------------------------------------------------------------- */

function roomStatus(text) {
  if (el.roomStatus) el.roomStatus.textContent = text || '';
  if (text && el.connectError) showConnectError('');
}

async function startRoomSession(rawCode, mode = 'join') {
  const code = normalizeRoomCode(rawCode);
  if (!code) {
    roomStatus(t('roomInvalid'));
    return;
  }
  showConnectError('');
  const convId = conversationIdForRoom(code);
  const role = mode === 'create' ? 'create' : 'join';
  const conv = await ensureConversation({
    id: convId,
    kind: 'room',
    title: '',
    role
  });
  stopSession();
  state.sessionMode = 'room';
  state.sessionState = 'seeking';
  createNetwork(conv);
  state.activeConv = conv;
  state.messages = sortMessages(await Store.listMessages(conv.id, HISTORY_LIMIT));
  if (state.messages.some(msg => msg.encrypted) && !convProtected(conv.id)) {
    state.e2eeMap[conv.id] = { enabled: true };
    await Store.saveE2eeMap(state.e2eeMap);
  }
  conv.unread = 0;
  await Store.putConversation(conv);
  showWorkspace();
  renderWorkspace();
  updateNetState();

  const broadcast = new BroadcastTransport({
    convId,
    selfId: state.identity.id,
    name: currentName(),
    onLink: link => {
      if (state.network) state.network.attachLink(link);
    },
    onLog: message => diag(message)
  });
  if (broadcast.start()) {
    state.transports.push(broadcast);
  }

  if (state.settings.signaling && state.settings.signaling.enabled) {
    const transport = new PeerRoomTransport({
      code,
      mode: role,
      settings: state.settings,
      onLink: link => {
        if (state.network) state.network.attachLink(link);
      },
      onStatus: status => {
        diag(`PeerJS status: ${status}`);
        if (status === 'open') state.sessionState = 'seeking';
        updateNetState();
      },
      onError: error => {
        const errCode = error && error.code ? error.code : '';
        diag(`PeerJS error: ${errCode}`, 'warn');
        if (!onlinePeers().length) {
          const msg = errCode === 'id-taken' ? t('roomError', { msg: 'code in use' }) : errCode === 'no-host' ? t('roomUnavailable') : errCode === 'timeout' ? t('roomTimeout') : t('roomError', { msg: errCode || 'signaling' });
          toast(msg);
          if (el.roomStatus) el.roomStatus.textContent = msg;
        }
      },
      onLog: message => diag(message)
    });
    state.peerTransport = transport;
    state.transports.push(transport);
    transport.start();
  } else {
    diag('PeerJS signaling disabled; local tabs only');
  }

  const msg = mode === 'create' ? t('roomCreated', { code }) : t('roomJoined', { code });
  roomStatus(msg);
  diag(`${mode === 'create' ? 'created' : 'joined'} room ${code}`);
  renderRecent();
  updateNetState();
}

/* -------------------------------------------------------------------------- */
/* Chat send                                                                  */
/* -------------------------------------------------------------------------- */

async function sendMessage() {
  if (!state.activeConv || !state.identity) return;
  const text = normalizeText(el.messageInput.value);
  if (!text) return;
  const convId = state.activeConv.id;
  const protectedConv = convProtected(convId);
  const pass = state.passphrases.get(convId) || '';
  if (protectedConv && !pass) {
    toast(t('lockedMessage'));
    return;
  }
  const encrypted = Boolean(pass);
  let body = text;
  if (encrypted) {
    try {
      body = await encryptJson({ text }, pass, convId);
    } catch (err) {
      diag(`encrypt failed: ${err && err.message}`, 'error');
      toast(t('e2eeWrong'));
      return;
    }
  }
  const msgId = newPeerMessageId();
  const ts = Date.now();
  const payload = createMessagePayload({ id: msgId, fromName: currentName(), ts, encrypted, body });
  const envelope = await createSignedEnvelope(convId, 'msg', { to: '*', payload });
  const record = {
    id: msgId,
    conv: convId,
    from: state.identity.id,
    fromName: currentName(),
    ts,
    text,
    encrypted,
    body,
    locked: false,
    status: 'queued',
    envelope
  };
  el.messageInput.value = '';
  autoGrowComposer();
  state.messages = mergeMessageLists(state.messages, [record]);
  updateConversationMeta(ts, encrypted ? '' : text);
  await persistMessage(record);
  await Store.putConversation(state.activeConv);
  renderMessages();
  updateStats();
  renderRecent();
  if (state.network && onlinePeers().length) {
    await state.network.sendEnvelope(envelope);
    record.status = 'sent';
    await persistMessage(record);
    renderMessages();
  }
  updateOfflineBanner();
  diag(`message queued/sent (${encrypted ? 'encrypted' : 'plain'})`);
}

function autoGrowComposer() {
  if (!el.messageInput) return;
  el.messageInput.style.height = 'auto';
  el.messageInput.style.height = `${Math.min(150, el.messageInput.scrollHeight)}px`;
}

/* -------------------------------------------------------------------------- */
/* Settings / backup / wipe                                                   */
/* -------------------------------------------------------------------------- */

function fillSettingsForm() {
  const s = state.settings;
  if (el.settingIranian) el.settingIranian.checked = s.mode === 'iranian';
  if (el.settingSignalingEnabled) el.settingSignalingEnabled.checked = Boolean(s.signaling.enabled);
  if (el.settingSignalingHost) el.settingSignalingHost.value = s.signaling.host;
  if (el.settingSignalingPort) el.settingSignalingPort.value = String(s.signaling.port);
  if (el.settingSignalingSecure) el.settingSignalingSecure.checked = Boolean(s.signaling.secure);
  if (el.settingSignalingPath) el.settingSignalingPath.value = s.signaling.path;
  if (el.settingIce) el.settingIce.value = s.iceText;
  formatDiag();
}

function openSettings() {
  fillSettingsForm();
  openModal(el.settingsModal, '#settingsClose');
}

async function saveSettingsFromForm() {
  const port = Number(el.settingSignalingPort.value);
  const next = normalizeSettings({
    mode: el.settingIranian.checked ? 'iranian' : 'classic',
    name: state.settings.name,
    signaling: {
      enabled: el.settingSignalingEnabled.checked,
      host: el.settingSignalingHost.value,
      port: Number.isFinite(port) && port >= 1 && port <= 65535 ? port : 443,
      secure: el.settingSignalingSecure.checked,
      path: el.settingSignalingPath.value
    },
    iceText: el.settingIce.value,
    autoReconnect: state.settings.autoReconnect
  });
  state.settings = next;
  await Store.saveSettings(next);
  applyMode(next.mode);
  toast(t('settingsSaved'));
  closeModal(el.settingsModal);
  updateNetState();
}

async function exportBackup() {
  try {
    const data = await Store.exportBackup();
    if (state.identity && state.identity.guest) data.identity = state.identity;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `payamazadi-backup-${date}.json`);
    toast(t('backupExported'));
  } catch (err) {
    toast(t('genericError'));
  }
}

async function importBackupFile(file) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    const valid = validateBackup(raw);
    if (!valid.ok) throw new Error('invalid');
    await Store.importBackup(raw);
    await reloadFromStore();
    toast(t('backupImported'));
    closeModal(el.settingsModal);
  } catch (err) {
    toast(t('backupInvalid'));
  }
}

async function reloadFromStore() {
  stopSession();
  state.activeConv = null;
  state.messages = [];
  state.settings = await Store.loadSettings();
  state.e2eeMap = await Store.loadE2eeMap();
  state.passphrases.clear();
  state.conversations = await Store.listConversations();
  state.identity = await loadIdentity();
  applyMode(state.settings.mode);
  renderIdentity();
  renderRecent();
  showOnboarding();
  updateNetState();
}

async function wipeAllData() {
  const ok = await confirmDialog({
    title: t('wipeConfirmTitle'),
    message: t('wipeConfirmText'),
    confirmText: t('delete'),
    cancelText: t('cancel')
  });
  if (!ok) return;
  stopSession();
  closeModal(el.settingsModal);
  await Store.clearAll();
  state.activeConv = null;
  state.messages = [];
  state.conversations = [];
  state.e2eeMap = {};
  state.passphrases.clear();
  try { sessionStorage.removeItem(GUEST_KEY); } catch (err) { /* ignore */ }
  state.settings = normalizeSettings({});
  await Store.saveSettings(state.settings);
  state.identity = await loadIdentity();
  applyMode(state.settings.mode);
  renderIdentity();
  renderRecent();
  showOnboarding();
  updateNetState();
  toast(t('wipeDone'));
}

/* -------------------------------------------------------------------------- */
/* Language                                                                   */
/* -------------------------------------------------------------------------- */

async function updateLanguage() {
  applyStatic(document);
  if (isRtl()) {
    // Persian is RTL; automatically reveal Iranian mode if the user has not chosen classic explicitly.
    if (getLang() === 'fa' && state.settings.mode !== 'iranian') {
      applyMode('iranian');
      await Store.saveSettings(state.settings);
    }
  }
  renderIdentity();
  renderRecent();
  updateNetState();
  updateStageState();
  if (state.activeConv) {
    renderWorkspace();
    updateE2eeUi();
    if (!el.e2eeModal.hidden) refreshE2eeModal();
  }
  if (!el.settingsModal.hidden) fillSettingsForm();
  formatDiag();
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */

function bindEvents() {
  if (el.copyNodeIdTop) el.copyNodeIdTop.addEventListener('click', async () => {
    if (!state.identity) return;
    const ok = await copyText(state.identity.id);
    toast(ok ? t('nodeIdCopied') : t('copyFailed'));
  });
  if (el.copyIdBtn) el.copyIdBtn.addEventListener('click', async () => {
    if (!state.identity) return;
    const ok = await copyText(state.identity.id);
    toast(ok ? t('nodeIdCopied') : t('copyFailed'));
  });
  if (el.iranianToggle) el.iranianToggle.addEventListener('click', toggleIranianMode);
  if (el.settingIranian) el.settingIranian.addEventListener('change', () => {
    applyMode(el.settingIranian.checked ? 'iranian' : 'classic');
    Store.saveSettings(state.settings).then(updateStageState).catch(() => {});
  });
  if (el.settingsBtn) el.settingsBtn.addEventListener('click', openSettings);
  if (el.settingsClose) el.settingsClose.addEventListener('click', () => closeModal(el.settingsModal));
  if (el.settingsModal) el.settingsModal.addEventListener('click', event => { if (event.target === el.settingsModal) closeModal(el.settingsModal); });
  if (el.saveSettingsBtn) el.saveSettingsBtn.addEventListener('click', saveSettingsFromForm);
  if (el.exportBackupBtn) el.exportBackupBtn.addEventListener('click', exportBackup);
  if (el.importBackupBtn) el.importBackupBtn.addEventListener('click', () => el.importBackupInput && el.importBackupInput.click());
  if (el.importBackupInput) el.importBackupInput.addEventListener('change', () => {
    const file = el.importBackupInput.files && el.importBackupInput.files[0];
    el.importBackupInput.value = '';
    if (file) importBackupFile(file);
  });
  if (el.wipeDataBtn) el.wipeDataBtn.addEventListener('click', wipeAllData);

  if (el.saveNicknameBtn) el.saveNicknameBtn.addEventListener('click', saveNickname);
  if (el.nicknameInput) el.nicknameInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); saveNickname(); }
  });

  if (el.openRtcBtn) el.openRtcBtn.addEventListener('click', () => {
    if (el.rtcPanel && !el.rtcPanel.hidden) { setPanel(''); return; }
    setPanel('rtcPanel');
    setRtcTab('offer');
  });
  if (el.openRoomBtn) el.openRoomBtn.addEventListener('click', () => {
    if (el.roomPanel && !el.roomPanel.hidden) { setPanel(''); return; }
    setPanel('roomPanel');
  });
  $$('[data-close-panel]').forEach(btn => btn.addEventListener('click', () => setPanel('')));
  if (el.rtcOfferTabBtn) el.rtcOfferTabBtn.addEventListener('click', () => setRtcTab('offer'));
  if (el.rtcJoinTabBtn) el.rtcJoinTabBtn.addEventListener('click', () => setRtcTab('join'));
  if (el.rtcCreateBtn) el.rtcCreateBtn.addEventListener('click', createRtcInvite);
  if (el.rtcCompleteBtn) el.rtcCompleteBtn.addEventListener('click', completeRtcConnection);
  if (el.rtcAcceptBtn) el.rtcAcceptBtn.addEventListener('click', acceptRtcInvite);
  if (el.rtcNewOfferBtn) el.rtcNewOfferBtn.addEventListener('click', createRtcInvite);
  if (el.rtcScanBtn) el.rtcScanBtn.addEventListener('click', startQrScan);
  if (el.scanCancel) el.scanCancel.addEventListener('click', () => stopQrScan(true));
  if (el.scanModal) el.scanModal.addEventListener('click', event => { if (event.target === el.scanModal) stopQrScan(true); });

  const copyBtn = (button, getter, okKey) => {
    if (!button) return;
    button.addEventListener('click', async () => {
      const ok = await copyText(getter());
      toast(ok ? t(okKey) : t('copyFailed'));
    });
  };
  copyBtn(el.copyOfferBtn, () => el.offerText.value, 'copied');
  copyBtn(el.copyAnswerBtn, () => el.answerText.value, 'copied');
  copyBtn(el.copyConvBtn, () => (state.activeConv ? state.activeConv.id.replace(/^room:/, '') : ''), 'roomCodeCopied');
  if (el.shareOfferBtn) el.shareOfferBtn.addEventListener('click', () => shareText(el.offerText.value));
  if (el.shareAnswerBtn) el.shareAnswerBtn.addEventListener('click', () => shareText(el.answerText.value));

  if (el.createRoomBtn) el.createRoomBtn.addEventListener('click', async () => {
    const code = randomRoomCode();
    if (el.roomCodeInput) el.roomCodeInput.value = code;
    await startRoomSession(code, 'create');
  });
  if (el.joinRoomBtn) el.joinRoomBtn.addEventListener('click', async () => {
    const code = normalizeRoomCode(el.roomCodeInput.value);
    if (!code) { roomStatus(t('roomInvalid')); return; }
    await startRoomSession(code, 'join');
  });
  if (el.roomCodeInput) el.roomCodeInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); if (el.joinRoomBtn) el.joinRoomBtn.click(); }
  });

  if (el.leaveBtn) el.leaveBtn.addEventListener('click', leaveView);
  if (el.mobileNav) {
    el.mobileNav.addEventListener('click', event => {
      const btn = event.target.closest('[data-mobile-view-btn]');
      if (btn) setMobileView(btn.dataset.mobileViewBtn);
    });
  }

  if (el.chatE2eeBtn) el.chatE2eeBtn.addEventListener('click', openE2eeModal);
  if (el.e2eeBtn) el.e2eeBtn.addEventListener('click', openE2eeModal);
  if (el.e2eeClose) el.e2eeClose.addEventListener('click', () => closeModal(el.e2eeModal));
  if (el.e2eeModal) el.e2eeModal.addEventListener('click', event => { if (event.target === el.e2eeModal) closeModal(el.e2eeModal); });
  if (el.e2eeApplyBtn) el.e2eeApplyBtn.addEventListener('click', applyE2ee);
  if (el.e2eeDisableBtn) el.e2eeDisableBtn.addEventListener('click', disableE2ee);

  if (el.composer) el.composer.addEventListener('submit', event => {
    event.preventDefault();
    sendMessage();
  });
  if (el.messageInput) {
    el.messageInput.addEventListener('input', autoGrowComposer);
    el.messageInput.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  window.addEventListener('payam:langchange', () => { updateLanguage(); });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.openModals.length) {
      const modal = state.openModals[state.openModals.length - 1];
      event.preventDefault();
      if (modal === el.scanModal) stopQrScan(true);
      else closeModal(modal);
      return;
    }
    trapFocus(event);
  });

  window.addEventListener('resize', () => {
    clearTimeout(state.resizeTimer);
    state.resizeTimer = setTimeout(() => drawTopology(), 140);
  });

  window.addEventListener('pagehide', () => {
    stopQrScan();
    stopSession();
    if (state.primaryTab) releaseLease();
  });
}

/* -------------------------------------------------------------------------- */
/* Init                                                                       */
/* -------------------------------------------------------------------------- */

async function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function' ? window.ProjectShell.getLang() : '';
  initLang(shellLang || detectLang());
  document.documentElement.lang = getLang();
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
  applyStatic(document);

  bindEvents();
  initGlass(document);
  stage = createStage(el.stageRoot, { reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches });

  const storage = await Store.init();
  state.storagePersistent = storage.persistent;
  state.settings = await Store.loadSettings();
  state.e2eeMap = await Store.loadE2eeMap();
  state.conversations = await Store.listConversations();
  state.identity = await loadIdentity();
  if (!state.identity) {
    toast(t('identityFailed'));
    return;
  }
  applyMode(state.settings.mode);
  applyStatic(document);
  renderIdentity();
  renderRecent();
  showOnboarding();
  updateNetState();
  updateStageState();
  formatDiag();

  if (!state.storagePersistent) {
    toast(t('storageUnavailable'));
    diag('IndexedDB unavailable: memory fallback', 'warn');
  }
  state.initialized = true;
  if (state.primaryTab) {
    state.leaseTimer = setInterval(() => { if (state.primaryTab) touchLease(); }, 2500);
  }
  diag('Payamazadi ready');

  window.__payamazadi = {
    getState: () => ({
      identity: state.identity ? { id: state.identity.id, shortId: state.identity.shortId, name: state.identity.name, guest: Boolean(state.identity.guest) } : null,
      settings: { ...state.settings },
      mode: state.settings.mode,
      lang: getLang(),
      dir: document.documentElement.dir,
      activeConv: state.activeConv ? { ...state.activeConv } : null,
      messages: state.messages.map(msg => ({ id: msg.id, conv: msg.conv, from: msg.from, fromName: msg.fromName, ts: msg.ts, text: msg.text, encrypted: msg.encrypted, locked: msg.locked, status: msg.status })),
      conversations: state.conversations.map(conv => ({ ...conv })),
      peers: currentPeers(),
      netState: state.netState,
      stageState: state.stageState,
      sessionMode: state.sessionMode,
      sessionState: state.sessionState,
      rtcRole: state.rtcRole,
      offerReady: Boolean(state.offerToken),
      e2ee: state.activeConv ? { protected: convProtected(state.activeConv.id), unlocked: state.passphrases.has(state.activeConv.id) } : { protected: false, unlocked: true },
      storagePersistent: state.storagePersistent,
      diagCount: state.diag.length
    }),
    joinRoom: code => startRoomSession(code, 'join'),
    createRoom: async () => { const code = randomRoomCode(); await startRoomSession(code, 'create'); return code; },
    openConversation: openRecentConversation,
    leaveView,
    sendMessage,
    openE2ee: openE2eeModal,
    applyMode,
    stop: () => stopSession(),
    stage: () => stage
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
