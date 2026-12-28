/* Walkie Talkie — liquid-glass UI, radio screen, peers, chat and dialogs */
import { QUICK_MSGS } from './config.js';
import { t, getLang, applyStatic } from './i18n.js';
import { profile } from './storage.js';

const $ = id => document.getElementById(id);
let H = {};
let chatEnabled = false;
let busyKind = null;
let lastFocus = null;

const STATE_KEYS = new Set(['offline', 'connecting', 'listening', 'connected', 'transmitting', 'receiving']);

export function toast(msg, bad = false) {
  const box = $('toasts');
  if (!box) return;
  while (box.children.length >= 4) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.textContent = msg;
  box.appendChild(el);
  const wait = bad ? 4200 : 2800;
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 320);
  }, wait);
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
}

/* ---------------------------------------------------------------- modals */

function focusable(modal) {
  return [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(el => el.offsetParent !== null || el === document.activeElement);
}

function openModal(id, trigger) {
  const m = $(id);
  if (!m) return;
  const alreadyOpen = m.classList.contains('on');
  if (!alreadyOpen) lastFocus = trigger || document.activeElement;
  document.querySelectorAll('.modal.on').forEach(x => { if (x !== m) { x.classList.remove('on'); x.setAttribute('aria-hidden', 'true'); } });
  m.classList.add('on');
  m.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  setTimeout(() => {
    if (!m.classList.contains('on')) return;
    const target = m.querySelector('[autofocus]') || m.querySelector('.code-input') ||
      m.querySelector('.modal-card button:not([disabled]), .modal-card input:not([disabled]), .modal-card select:not([disabled])');
    try { target?.focus({ preventScroll: true }); } catch (e) {}
  }, 60);
}

export function showModal(id) { openModal(id, document.activeElement); }

export function closeModal(id) {
  const m = $(id);
  if (!m || !m.classList.contains('on')) return;
  m.classList.remove('on');
  m.setAttribute('aria-hidden', 'true');
  if (document.querySelector('.modal.on')) return;
  document.body.classList.remove('modal-open');
  const back = m._returnFocus || lastFocus;
  lastFocus = null;
  if (back && back.isConnected) {
    try { back.focus({ preventScroll: true }); } catch (e) {}
  }
}

export function menu(name) {
  const main = $('menu-main'), join = $('menu-join');
  if (main) main.classList.toggle('hidden', name !== 'main');
  if (join) join.classList.toggle('hidden', name !== 'join');
  if (name === 'join') {
    setTimeout(() => {
      const input = $('join-id-input');
      if (input && input.offsetParent !== null) { try { input.focus({ preventScroll: true }); } catch (e) {} }
    }, 80);
  }
}

function trapFocus(e, modal) {
  const items = focusable(modal);
  if (!items.length) { e.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
    e.preventDefault(); first.focus();
  }
}

/* ------------------------------------------------------------- radio view */

export function setScreen(key, extra = '') {
  const state = STATE_KEYS.has(key) ? key : 'offline';
  const label = t(state);
  const app = $('app');
  if (app) app.dataset.radioState = state;
  const stage = $('walkieStage');
  if (stage) stage.dataset.state = state;
  const pill = $('statusPill');
  if (pill) pill.dataset.state = state;
  const pillText = $('statusPillText');
  if (pillText) pillText.textContent = label;
  const screen = $('screen-status');
  if (screen) screen.textContent = label;
  const detail = $('screenDetail');
  if (detail) {
    if (state === 'receiving') detail.textContent = extra ? `${t('rxFrom')} ${extra}` : '';
    else detail.textContent = extra || '';
  }
}

/* Backwards-compatible alias used by the language-change refresh. */
export const setRadioState = setScreen;

export function setChannel(id, isHost = false) {
  const code = id || '····';
  const codeEl = $('channelCode');
  if (codeEl) codeEl.textContent = code;
  const pill = $('channelPill');
  if (pill) pill.disabled = !id;
  const copy = $('btnCopy'), link = $('btnLink');
  if (copy) copy.disabled = !id;
  if (link) link.disabled = !id;
  const disc = $('btnDisconnect');
  if (disc) disc.hidden = !id;
  const channelPill = $('channelPill');
  if (channelPill) channelPill.dataset.host = isHost ? '1' : '0';
}

export function setSessionActive(active) {
  const idle = $('idleActions');
  const stage = $('walkieStage');
  if (idle) idle.hidden = !!active;
  if (stage) stage.classList.toggle('is-idle', !active);
  const disc = $('btnDisconnect');
  if (disc) disc.hidden = !active;
  setChatEnabled(!!active);
}

export function setChatEnabled(enabled) {
  const on = !!enabled;
  if (chatEnabled === on && $('chatInput')?.disabled === !on) return;
  chatEnabled = on;
  const input = $('chatInput'), send = $('chatSend');
  if (input) input.disabled = !on;
  if (send) send.disabled = !on;
  document.querySelectorAll('#quickMsgs [data-quick]').forEach(b => { b.disabled = !on; });
  const clear = $('btnClearChat');
  if (clear) clear.disabled = !on || !profile.messages.length;
  if (!profile.messages.length) renderChat(profile.messages);
}

export function setClients(n) { const el = $('client-count'); if (el) el.textContent = String(Math.max(0, Number(n) || 0)); }

export function setVU(level) {
  const bars = $('vu-bars')?.children;
  if (!bars) return;
  const v = Math.max(0, Math.min(1, Number(level) || 0));
  for (let i = 0; i < bars.length; i++) {
    const envelope = 1 - Math.abs(i - (bars.length - 1) / 2) / (bars.length / 2);
    const h = Math.max(4, Math.min(32, v * 34 * envelope + (i % 3 === 0 ? 2 : 0)));
    bars[i].style.height = h.toFixed(1) + 'px';
    bars[i].classList.toggle('hot', h > 23);
  }
}

export function setMuted(muted) {
  const on = !!muted;
  const btn = $('btnMute');
  if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  const label = $('muteLabel');
  if (label) label.textContent = t(on ? 'unmuteSpeaker' : 'muteSpeaker');
  const use = $('muteIconUse');
  if (use) use.setAttribute('href', on ? '#i-speaker-off' : '#i-speaker');
}

export function setPTT(active, locked, enabled) {
  const b = $('ptt-btn');
  if (!b) return;
  b.disabled = !enabled;
  b.classList.toggle('active', !!active);
  b.classList.toggle('locked', !!locked);
  b.setAttribute('aria-pressed', active ? 'true' : 'false');
  const main = active ? t('release') : (locked ? t('tapToTalk') : t('hold'));
  const sub = active ? (locked ? t('tapToStop') : t('toStop')) : (locked ? t('lockShort') : t('toTalk'));
  const pm = $('pttMain'), ps = $('pttSub');
  if (pm) pm.textContent = main;
  if (ps) ps.textContent = sub;
  const lock = $('btnLock');
  if (lock) lock.setAttribute('aria-pressed', locked ? 'true' : 'false');
  const onHint = $('pttHintOn'), offHint = $('pttDisabledHint');
  if (onHint) onHint.hidden = !enabled;
  if (offHint) offHint.hidden = !!enabled;
  setMuted(!!profile.settings.muted);
}

export function setAutoplayBlocked(blocked) {
  const p = $('unmutePrompt');
  if (p) p.classList.toggle('hidden', !blocked);
}

export function setBusy(kind) {
  busyKind = kind || null;
  const app = $('app');
  if (app) app.setAttribute('aria-busy', busyKind ? 'true' : 'false');
  [['create', ['btnCreate', 'btnCreateHero']], ['join', ['btnJoinGo']]].forEach(([key, ids]) => {
    ids.forEach(id => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle('busy', busyKind === key);
      el.disabled = !!busyKind;
      el.setAttribute('aria-busy', busyKind === key ? 'true' : 'false');
    });
  });
  ['btnJoin', 'btnJoinHero', 'btnBack'].forEach(id => {
    const el = $(id);
    if (el) el.disabled = !!busyKind;
  });
}

export function setThemeButton(theme) {
  const dark = theme !== 'light';
  const use = $('themeIcon');
  if (use) use.setAttribute('href', dark ? '#i-sun' : '#i-moon');
  const btn = $('btnTheme');
  if (btn) {
    btn.setAttribute('aria-label', t(dark ? 'themeToLight' : 'themeToDark'));
    btn.title = t(dark ? 'themeToLight' : 'themeToDark');
  }
}

/* ------------------------------------------------------------------ lists */

export function renderPeers(entries = []) {
  const box = $('peerList');
  if (!box) return;
  const list = Array.isArray(entries) ? entries : [];
  const others = list.filter(p => !p.self).length;
  setClients(others);
  const word = $('operatorWord');
  if (word) word.textContent = t(others === 1 ? 'operatorOne' : 'operatorMany');
  const activeChannel = !!$('channelCode')?.textContent && $('channelCode').textContent !== '····';
  if (!list.length) {
    box.innerHTML = `<div class="peer-empty">${esc(t(activeChannel ? 'emptyPeers' : 'emptyPeersOffline'))}</div>`;
    return;
  }
  box.innerHTML = list.map(p =>
    `<div class="peer-row ${p.self ? 'self' : ''} ${p.talking ? 'talking' : ''}" data-peer="${esc(p.id)}">
      <span class="dot" aria-hidden="true"></span>
      <span>${esc(p.label)}</span>
      <span class="peer-role">${esc(p.talking ? t('transmitting') : (p.role || t('idle')))}</span>
    </div>`).join('');
}

export function renderChat(messages) {
  const box = $('chatList');
  if (!box) return;
  const list = Array.isArray(messages) ? messages : [];
  const clear = $('btnClearChat');
  if (clear) clear.disabled = !chatEnabled || !list.length;
  if (!list.length) {
    box.innerHTML = `<div class="chat-empty">${esc(t(chatEnabled ? 'emptyChat' : 'emptyChatOffline'))}</div>`;
    return;
  }
  const loc = getLang() === 'it' ? 'it-IT' : 'en-GB';
  box.innerHTML = list.slice(-40).map(m => {
    const name = m.mine ? t('you') : (m.name || String(m.author || '').slice(-4).toUpperCase() || '·');
    const initial = (name.trim()[0] || '·').toUpperCase();
    let time = '';
    if (m.t) {
      try { time = new Date(m.t).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }); } catch (e) {}
    }
    return `<div class="chat-msg ${m.mine ? 'mine' : ''}">
      <span class="chat-avatar" aria-hidden="true">${esc(initial)}</span>
      <div class="chat-bubble">
        <div class="chat-meta"><b>${esc(name)}</b><time>${esc(time)}</time></div>
        <div class="chat-text">${esc(m.text)}</div>
      </div>
    </div>`;
  }).join('');
  box.scrollTop = box.scrollHeight;
}

export function renderQuick() {
  const box = $('quickMsgs');
  if (!box) return;
  const lang = getLang();
  box.innerHTML = QUICK_MSGS.map(m => `<button type="button" data-quick="${m.id}" ${chatEnabled ? '' : 'disabled'}>${esc(m[lang])}</button>`).join('');
  box.querySelectorAll('[data-quick]').forEach(b => { b.onclick = () => H.quick?.(b.dataset.quick); });
}

export function renderRecent() {
  const box = $('recentList');
  if (!box) return;
  if (!profile.recent.length) {
    box.innerHTML = `<span class="hint">${esc(t('recentEmpty'))}</span>`;
    return;
  }
  box.innerHTML = profile.recent.map(id => `<button type="button" data-recent="${esc(id)}">${esc(id)}</button>`).join('');
  box.querySelectorAll('[data-recent]').forEach(b => { b.onclick = () => H.recent?.(b.dataset.recent); });
}

export function renderDevices(devices = [], selected = '') {
  const sel = $('deviceSelect');
  if (!sel) return;
  const opts = [`<option value="">${esc(t('micDefault'))}</option>`];
  devices.forEach((d, i) => {
    const label = d.label || `${t('mic')} ${i + 1}`;
    opts.push(`<option value="${esc(d.deviceId)}">${esc(label)}</option>`);
  });
  sel.innerHTML = opts.join('');
  const has = [...sel.options].some(o => o.value === (selected || ''));
  sel.value = has ? (selected || '') : '';
}

export function fillSettings(s) {
  if (!s) return;
  const set = (id, val) => { const el = $(id); if (el) el.value = val; };
  const chk = (id, val) => { const el = $(id); if (el) el.checked = !!val; };
  const dev = $('deviceSelect');
  if (dev) {
    const target = s.deviceId || '';
    dev.value = [...dev.options].some(o => o.value === target) ? target : '';
  }
  const vol = Math.round((s.volume ?? 0.8) * 100);
  set('volumeRange', String(vol));
  set('volumeValue', vol + '%');
  chk('echoCheck', s.echoCancel); chk('noiseCheck', s.noiseSuppression); chk('gainCheck', s.autoGain);
  chk('squelchCheck', s.squelch); chk('lockCheck', s.pttLock);
  set('signalingHost', s.signalingHost || '0.peerjs.com');
  set('signalingPort', String(s.signalingPort || 443));
  chk('signalingSecure', s.signalingSecure);
  set('turnUrl', s.turnUrl || ''); set('turnUser', s.turnUser || ''); set('turnCred', s.turnCred || '');
}

/* ------------------------------------------------------------------- init */

function isTyping(target) {
  const tag = target?.tagName || '';
  return /INPUT|TEXTAREA|SELECT/.test(tag) || target?.isContentEditable;
}

export function initUI(handlers) {
  H = handlers || {};
  applyStatic(document);

  const vu = $('vu-bars');
  if (vu && !vu.children.length) {
    for (let i = 0; i < 12; i++) vu.appendChild(document.createElement('i'));
  }

  renderQuick(); renderRecent(); setChatEnabled(false);
  setThemeButton(profile.settings.theme || 'dark');
  setMuted(!!profile.settings.muted);

  const bind = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  bind('btnCreate', () => H.create?.('modal'));
  bind('btnCreateHero', () => H.create?.('hero'));
  bind('btnJoin', () => menu('join'));
  bind('btnJoinGo', () => H.join?.($('join-id-input')?.value || ''));
  bind('btnBack', () => menu('main'));
  bind('btnConnect', () => { menu('main'); openModal('connectModal', $('btnConnect')); });
  bind('btnJoinHero', () => { menu('join'); openModal('connectModal', $('btnJoinHero')); });
  bind('btnSettings', () => openModal('settingsModal', $('btnSettings')));
  bind('btnHelp', () => openModal('helpModal', $('btnHelp')));
  bind('btnLang', () => H.lang?.());
  bind('btnTheme', () => H.theme?.());
  bind('btnMute', () => H.mute?.());
  bind('btnLock', () => H.lock?.());
  bind('btnCopy', () => H.copyId?.());
  bind('channelPill', () => H.copyId?.());
  bind('btnLink', () => H.copyLink?.());
  bind('btnDisconnect', () => H.reset?.());
  bind('btnReset', () => H.reset?.());
  bind('btnClearChat', () => H.clearChat?.());
  bind('unmutePrompt', () => H.unmute?.());

  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => closeModal(b.dataset.close); });
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) closeModal(m.id); }));

  /* PTT pointer + keyboard */
  const ptt = $('ptt-btn');
  if (ptt) {
    ptt.addEventListener('pointerdown', e => {
      if (ptt.disabled) return;
      e.preventDefault();
      try { ptt.setPointerCapture(e.pointerId); } catch (err) {}
      H.pttDown?.();
    });
    const up = () => H.pttUp?.();
    ptt.addEventListener('pointerup', up);
    ptt.addEventListener('pointercancel', up);
    document.addEventListener('pointerup', up);
    ptt.addEventListener('contextmenu', e => e.preventDefault());
  }
  let spaceHeld = false;
  const releaseSpace = () => { if (spaceHeld) { spaceHeld = false; H.pttUp?.(); } };
  document.addEventListener('keydown', e => {
    const open = document.querySelector('.modal.on');
    if (open) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(open.id); return; }
      if (e.key === 'Tab') { trapFocus(e, open); return; }
    }
    if (e.code !== 'Space' || e.repeat) return;
    if (ptt?.disabled) return;
    if (open || isTyping(e.target)) return;
    const active = document.activeElement;
    const activeIsOtherControl = active && /BUTTON|A|SUMMARY|SELECT|INPUT|TEXTAREA/.test(active.tagName || '') && active !== ptt;
    if (activeIsOtherControl || e.target?.closest?.('summary, a, button:not(#ptt-btn)')) return;
    e.preventDefault();
    spaceHeld = true;
    H.pttDown?.();
  });
  document.addEventListener('keyup', e => {
    if (e.code !== 'Space' || !spaceHeld) return;
    e.preventDefault();
    releaseSpace();
  });
  window.addEventListener('blur', releaseSpace);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseSpace(); });

  /* chat */
  const chatForm = $('chatForm');
  if (chatForm) chatForm.addEventListener('submit', e => {
    e.preventDefault();
    const input = $('chatInput');
    if (!input || input.disabled) return;
    const ok = H.chat?.(input.value);
    if (ok !== false) input.value = '';
  });

  /* join input */
  const joinInput = $('join-id-input');
  if (joinInput) {
    joinInput.addEventListener('input', () => {
      const clean = joinInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (clean !== joinInput.value) joinInput.value = clean;
    });
    joinInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!busyKind) H.join?.(joinInput.value); }
    });
  }

  /* settings controls */
  const settingsHandler = (id, key, read) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      if (el.type === 'range') { const out = $('volumeValue'); if (out) out.textContent = Math.round(+el.value) + '%'; }
      H.settings?.({ [key]: read(el) });
    });
  };
  settingsHandler('volumeRange', 'volume', el => Math.max(0, Math.min(100, +el.value)) / 100);
  settingsHandler('deviceSelect', 'deviceId', el => el.value);
  settingsHandler('echoCheck', 'echoCancel', el => el.checked);
  settingsHandler('noiseCheck', 'noiseSuppression', el => el.checked);
  settingsHandler('gainCheck', 'autoGain', el => el.checked);
  settingsHandler('squelchCheck', 'squelch', el => el.checked);
  settingsHandler('lockCheck', 'pttLock', el => el.checked);
  settingsHandler('signalingHost', 'signalingHost', el => el.value.trim() || '0.peerjs.com');
  settingsHandler('signalingPort', 'signalingPort', el => Math.max(1, Math.min(65535, Number(el.value) || 443)));
  settingsHandler('signalingSecure', 'signalingSecure', el => el.checked);
  settingsHandler('turnUrl', 'turnUrl', el => el.value.trim());
  settingsHandler('turnUser', 'turnUser', el => el.value.trim());
  settingsHandler('turnCred', 'turnCred', el => el.value);

  window.addEventListener('walkie:langchange', () => {
    applyStatic(document);
    renderQuick(); renderRecent();
    setThemeButton(profile.settings.theme || 'dark');
    H.renderAll?.();
  });
}

export const ui = {
  initUI, toast, esc, showModal, closeModal, menu, setScreen, setRadioState, setChannel, setSessionActive,
  setChatEnabled, setClients, setVU, setMuted, setPTT, setAutoplayBlocked, setBusy, setThemeButton,
  renderPeers, renderChat, renderQuick, renderRecent, renderDevices, fillSettings
};
