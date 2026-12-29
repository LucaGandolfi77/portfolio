/* Walkie Talkie — bootstrap and orchestration */

import { detect, initLang, setLang, getLang, t } from './i18n.js';
import { profile, setSettings, addRecent, pushMessage, clearMessages } from './storage.js';
import { QUICK_MSGS } from './config.js';
import { AudioEngine } from './audio.js';
import { WalkieNetwork, normalizeChannel } from './network.js';
import { ui } from './ui.js';
import * as glass from './glass.js';
import { createStage } from './stage.js';

const $ = id => document.getElementById(id);
const audio = new AudioEngine(profile.settings);
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let net = null;
let stage = null;
let selfId = null;
let talking = false;
let lockArmed = false;
let remoteVoices = new Map();
let activeSpeakers = new Set();
let netStatus = 'offline';
let wasConnected = false;
let busy = false;
let busyDetail = '';
let sessionToken = 0;
let audioApplyBusy = false;
let audioApplyAgain = false;
let audioErrorShown = false;

/* ------------------------------------------------------------ view helpers */

function connected() { return !!net?.ready; }

function peerDisplay(id) {
  if (!id) return t('operatorOne');
  if (id === 'self') return t('you');
  if (net && id === net.hostId) return net.channel || t('hostTag');
  const raw = String(id);
  return raw.length > 8 ? raw.slice(-4).toUpperCase() : raw.toUpperCase();
}

function peerEntries() {
  if (!net || !net.selfId || netStatus === 'offline') return [];
  const entries = [{ id: 'self', self: true, label: t('you'), role: net.isHost ? t('hostTag') : '', talking }];
  net.records.forEach((rec, id) => {
    entries.push({ id, label: peerDisplay(id), role: '', talking: activeSpeakers.has(id) });
  });
  return entries;
}

function refreshPeers() { ui.renderPeers(peerEntries()); }

function currentState() {
  if (!net || netStatus === 'offline') return { state: 'offline', detail: '' };
  if (talking) return { state: 'transmitting', detail: '' };
  if (activeSpeakers.size) return { state: 'receiving', detail: peerDisplay([...activeSpeakers][0]) };
  if (netStatus === 'connecting') return { state: 'connecting', detail: busyDetail };
  if (netStatus === 'listening') return { state: 'listening', detail: t('waiting') };
  if (netStatus === 'connected') {
    const n = net.records?.size || 0;
    return { state: 'connected', detail: n ? `${n} ${t(n === 1 ? 'operatorOne' : 'operatorMany')}` : '' };
  }
  return { state: 'offline', detail: '' };
}

function updateRadio() {
  const { state, detail } = currentState();
  ui.setScreen(state, detail);
  ui.setPTT(talking, !!profile.settings.pttLock, connected());
  stage?.setState(state);
}

/* ------------------------------------------------------------- remote audio */

function remoteEl(id) {
  let rec = remoteVoices.get(id);
  if (!rec) {
    const el = document.createElement('audio');
    el.id = 'remote-' + id;
    el.autoplay = true;
    el.playsInline = true;
    el.volume = Math.max(0, Math.min(1, profile.settings.volume ?? 0.8));
    el.muted = !!profile.settings.muted;
    $('remote-audio-container').appendChild(el);
    rec = { el, talking: false };
    remoteVoices.set(id, rec);
  }
  return rec.el;
}

function attachRemote(id, stream) {
  const el = remoteEl(id);
  el.srcObject = stream;
  el.volume = Math.max(0, Math.min(1, profile.settings.volume ?? 0.8));
  el.muted = !!profile.settings.muted;
  audio.trackRemote(id, stream);
  const played = el.play?.();
  if (played?.catch) played.catch(() => { ui.setAutoplayBlocked(true); });
  ui.closeModal('connectModal');
  refreshPeers();
  updateRadio();
}

function removeRemote(id) {
  const rec = remoteVoices.get(id);
  if (rec) {
    try { rec.el.pause?.(); } catch (e) {}
    try { rec.el.srcObject = null; } catch (e) {}
    rec.el.remove();
    remoteVoices.delete(id);
  }
  audio.untrackRemote(id);
  activeSpeakers.delete(id);
  if (!remoteVoices.size) ui.setAutoplayBlocked(false);
}

function removeAllRemote() {
  for (const id of [...remoteVoices.keys()]) removeRemote(id);
  activeSpeakers.clear();
}

async function playAll() {
  audio.resume();
  let blocked = false;
  for (const rec of remoteVoices.values()) {
    if (!rec.el.srcObject) continue;
    try { await rec.el.play(); } catch (e) { blocked = true; }
  }
  ui.setAutoplayBlocked(blocked);
}

function vuLevel() {
  if (talking) return audio.level();
  if (activeSpeakers.size) {
    let max = 0;
    activeSpeakers.forEach(id => { max = Math.max(max, audio.remoteLevel(id)); });
    return max;
  }
  return 0;
}

/* ------------------------------------------------------------- network glue */

function errorMessage(err) {
  const code = err?.code || '';
  if (code === 'no-peer') return t('noPeer');
  if (code === 'timeout') return t('joinTimeout');
  if (code === 'signaling') return t('signalingError');
  if (code === 'id-taken') return t('idTaken');
  if (code === 'invalid-id' || code === 'invalid') return t('invalidId');
  const raw = String(err?.message || err || '');
  if (/microphone|permission|notallowed/i.test(raw)) return t('micDenied');
  return raw || t('error');
}

function handleUnexpectedOffline() {
  busy = false; busyDetail = '';
  teardownSession();
  audio.dispose();
  clearMessages();
  ui.setBusy(null);
  resetToIdleUI();
  ui.toast(t('offline'), true);
}

function makeHandlers(token) {
  const live = () => token === sessionToken;
  return {
    onSelf(id) {
      if (!live()) return;
      selfId = id;
      refreshPeers();
    },
    onStatus(key) {
      if (!live()) return;
      if (key === 'offline') {
        if (netStatus !== 'offline') handleUnexpectedOffline();
        return;
      }
      netStatus = key;
      if (key === 'connected' && !wasConnected) {
        wasConnected = true;
        ui.toast(t('connected'));
      }
      updateRadio();
      refreshPeers();
    },
    onPeers() {
      if (!live()) return;
      refreshPeers();
      updateRadio();
    },
    onTalking(id, active) {
      if (!live()) return;
      const rec = remoteVoices.get(id);
      if (active) {
        activeSpeakers.add(id);
        if (rec) rec.talking = true;
        if (profile.settings.squelch) audio.beep(660, 0.05, 0.035);
      } else {
        activeSpeakers.delete(id);
        if (rec) rec.talking = false;
      }
      updateRadio();
      refreshPeers();
    },
    onStream(id, stream) {
      if (!live()) return;
      attachRemote(id, stream);
    },
    onCallEnd(id) {
      if (!live()) return;
      const rec = remoteVoices.get(id);
      if (rec) rec.talking = false;
      activeSpeakers.delete(id);
      updateRadio();
      refreshPeers();
    },
    onLeave(id) {
      if (!live()) return;
      removeRemote(id);
      refreshPeers();
      updateRadio();
    },
    onHostLeft() {
      if (!live()) return;
      if (!net || net.records.size === 0) {
        teardownSession();
        audio.dispose();
        clearMessages();
        ui.setBusy(null);
        resetToIdleUI();
        ui.toast(t('hostLeft'), true);
      } else {
        ui.toast(t('hostLeft'));
        updateRadio();
      }
    },
    onChat(id, text) {
      if (!live()) return;
      pushMessage(id, text, { name: peerDisplay(id), mine: false });
      ui.renderChat(profile.messages);
    },
    onAudioError() {
      if (!live() || audioErrorShown) return;
      audioErrorShown = true;
      ui.toast(t('audioUnavailable'), true);
    },
    onError(err) {
      if (!live()) return;
      ui.toast(errorMessage(err), true);
    }
  };
}

function teardownSession() {
  sessionToken++;
  const old = net;
  net = null;
  if (old) old.close(true);
  removeAllRemote();
  selfId = null;
  talking = false;
  lockArmed = false;
  hostLostReset();
  netStatus = 'offline';
  wasConnected = false;
  audioErrorShown = false;
  ui.setAutoplayBlocked(false);
}
function hostLostReset() { activeSpeakers.clear(); }

function resetToIdleUI() {
  netStatus = 'offline';
  busy = false; busyDetail = '';
  ui.setBusy(null);
  ui.setChannel('', false);
  ui.setSessionActive(false);
  ui.setAutoplayBlocked(false);
  updateRadio();
  refreshPeers();
  ui.renderChat(profile.messages);
}

/* ------------------------------------------------------------------ audio */

async function refreshDevices() {
  try {
    const devices = await audio.listDevices();
    ui.renderDevices(devices, profile.settings.deviceId);
    ui.fillSettings(profile.settings);
  } catch (e) {}
}

async function acquire() {
  if (audio.stream) return audio.stream;
  try {
    const stream = await audio.init();
    await refreshDevices();
    return stream;
  } catch (e) {
    ui.toast(t('micDenied'), true);
    return null;
  }
}

async function reapplyAudio() {
  if (!audio.stream) return;
  if (audioApplyBusy) { audioApplyAgain = true; return; }
  audioApplyBusy = true;
  try {
    do {
      audioApplyAgain = false;
      try {
        const stream = await audio.reconfigure(talking);
        const track = stream?.getAudioTracks?.()[0];
        if (stream) net?.setLocalStream(stream);
        if (track) net?.replaceTrack(track);
      } catch (e) {
        ui.toast(t('audioFailed'), true);
        break;
      }
    } while (audioApplyAgain);
  } finally {
    audioApplyBusy = false;
  }
  refreshDevices();
}

/* ----------------------------------------------------------------- actions */

async function create() {
  if (busy) return;
  busy = true;
  busyDetail = t('createBusy');
  ui.setBusy('create');
  const stream = await acquire();
  if (!stream) {
    busy = false; busyDetail = '';
    ui.setBusy(null);
    return;
  }
  teardownSession();
  const token = ++sessionToken;
  net = new WalkieNetwork(makeHandlers(token), profile.settings);
  clearMessages();
  ui.menu('main');
  ui.closeModal('connectModal');
  ui.setChannel('', true);
  ui.setSessionActive(true);
  ui.setChatEnabled(false);
  ui.renderChat(profile.messages);
  netStatus = 'connecting';
  updateRadio();
  refreshPeers();
  try {
    const code = await net.startHost(stream);
    if (token !== sessionToken) return;
    busy = false; busyDetail = '';
    ui.setBusy(null);
    addRecent(code);
    ui.setChannel(code, true);
    ui.setSessionActive(true);
    ui.renderRecent();
    netStatus = 'listening';
    updateRadio();
    refreshPeers();
    ui.toast(`${t('createTitle')}: ${code}`);
  } catch (e) {
    if (token !== sessionToken) return;
    teardownSession();
    clearMessages();
    resetToIdleUI();
    ui.toast(errorMessage(e), true);
  }
}

async function join(raw) {
  if (busy) return;
  const code = normalizeChannel(raw);
  if (!code) {
    ui.toast(t('invalidId'), true);
    $('join-id-input')?.focus();
    return;
  }
  busy = true;
  busyDetail = t('joinBusy');
  ui.setBusy('join');
  const stream = await acquire();
  if (!stream) {
    busy = false; busyDetail = '';
    ui.setBusy(null);
    return;
  }
  teardownSession();
  const token = ++sessionToken;
  net = new WalkieNetwork(makeHandlers(token), profile.settings);
  clearMessages();
  busyDetail = t('joinBusy');
  ui.setBusy('join');
  ui.setChannel(code, false);
  ui.setSessionActive(true);
  ui.setChatEnabled(false);
  ui.renderChat(profile.messages);
  netStatus = 'connecting';
  updateRadio();
  refreshPeers();
  try {
    const joined = await net.join(code, stream);
    if (token !== sessionToken) return;
    busy = false; busyDetail = '';
    ui.setBusy(null);
    addRecent(joined);
    ui.setChannel(joined, false);
    ui.setSessionActive(true);
    if (net?.ready) netStatus = 'connected';
    ui.closeModal('connectModal');
    ui.renderRecent();
    ui.renderChat(profile.messages);
    updateRadio();
    refreshPeers();
  } catch (e) {
    if (token !== sessionToken) return;
    teardownSession();
    clearMessages();
    resetToIdleUI();
    const input = $('join-id-input');
    if (input) input.value = code;
    ui.menu('join');
    ui.showModal('connectModal');
    ui.toast(errorMessage(e), true);
  }
}

function startTalk() {
  if (!connected() || talking) return false;
  const stream = audio.stream;
  if (!stream) return false;
  stream.getAudioTracks().forEach(track => { track.enabled = true; });
  audio.resume();
  talking = true;
  net.sendTalking(true);
  updateRadio();
  refreshPeers();
  return true;
}

function stopTalk() {
  if (!talking) return;
  audio.stream?.getAudioTracks().forEach(track => { track.enabled = false; });
  talking = false;
  lockArmed = false;
  net?.sendTalking(false);
  updateRadio();
  refreshPeers();
  if (profile.settings.squelch) audio.playNoise();
}

function pttDown() {
  if (busy || !connected()) return;
  if (profile.settings.pttLock && lockArmed) { stopTalk(); return; }
  if (!startTalk()) return;
  if (profile.settings.pttLock) { lockArmed = true; updateRadio(); refreshPeers(); }
}

function pttUp() {
  if (profile.settings.pttLock && lockArmed) return;
  stopTalk();
}

function toggleMute() {
  const muted = !profile.settings.muted;
  setSettings({ muted });
  audio.muteRemote($('remote-audio-container'), muted);
  ui.setMuted(muted);
  updateRadio();
  ui.toast(t(muted ? 'mutedToast' : 'unmutedToast'));
}

function toggleLock() {
  const pttLock = !profile.settings.pttLock;
  setSettings({ pttLock });
  if (!pttLock && lockArmed) { stopTalk(); }
  ui.fillSettings(profile.settings);
  updateRadio();
  ui.toast(t(pttLock ? 'lockOnToast' : 'lockOffToast'));
}

async function copy(text, key) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }
  ui.toast(t(key));
}

const channel = () => net?.channel || '';
const copyId = () => {
  if (channel()) copy(channel(), 'copied');
  else ui.toast(t('invalidId'), true);
};
const copyLink = () => {
  if (channel()) copy(location.href.split('#')[0] + '#channel=' + channel(), 'linkCopied');
  else ui.toast(t('invalidId'), true);
};

function disconnect(showToast = true) {
  teardownSession();
  audio.dispose();
  busy = false; busyDetail = '';
  clearMessages();
  resetToIdleUI();
  ui.setChannel('', false);
  ui.renderRecent();
  ui.closeModal('settingsModal');
  ui.closeModal('connectModal');
  if (showToast) ui.toast(t('offline'));
}

function sendChat(text) {
  const raw = String(text || '');
  if (!raw.trim()) return false;
  const clean = net?.sendChat(raw) || '';
  if (!clean) {
    if (!connected()) ui.toast(t('emptyChatOffline'), true);
    return false;
  }
  pushMessage(selfId || 'self', clean, { name: t('you'), mine: true });
  ui.renderChat(profile.messages);
  return true;
}

function clearChat() {
  clearMessages();
  ui.renderChat(profile.messages);
}

async function applySettings(patch) {
  const before = { ...profile.settings };
  setSettings(patch || {});
  const audioKeys = ['echoCancel', 'noiseSuppression', 'autoGain', 'deviceId'];
  const needsAudio = audioKeys.some(k => Object.prototype.hasOwnProperty.call(patch || {}, k) && patch[k] !== before[k]);
  if (Object.prototype.hasOwnProperty.call(patch || {}, 'volume')) {
    audio.applyVolume($('remote-audio-container'), profile.settings.volume);
  }
  if (needsAudio) {
    if (audio.stream) reapplyAudio();
    else if (Object.prototype.hasOwnProperty.call(patch || {}, 'deviceId')) refreshDevices();
  }
  if (Object.prototype.hasOwnProperty.call(patch || {}, 'pttLock')) {
    if (!profile.settings.pttLock && lockArmed) { lockArmed = false; stopTalk(); }
  }
  ui.fillSettings(profile.settings);
  updateRadio();
}

function renderAll() {
  const theme = profile.settings.theme || 'dark';
  document.body.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#070a1f' : '#e7ecff');
  ui.setThemeButton(theme);
  ui.fillSettings(profile.settings);
  ui.renderChat(profile.messages);
  ui.renderQuick();
  ui.renderRecent();
  refreshPeers();
  updateRadio();
}

/* -------------------------------------------------------------------- boot */

initLang(detect());
document.body.dataset.theme = profile.settings.theme || 'dark';
stage = createStage($('walkieStage'), { reducedMotion: reduceMotion });

ui.initUI({
  create: () => create(),
  join: raw => join(raw),
  copyId, copyLink,
  pttDown, pttUp,
  mute: toggleMute,
  lock: toggleLock,
  reset: () => disconnect(true),
  chat: sendChat,
  clearChat,
  quick: id => {
    const m = QUICK_MSGS.find(x => x.id === id);
    if (m) sendChat(m[getLang()]);
  },
  recent: id => {
    const input = $('join-id-input');
    if (input) input.value = id;
    ui.menu('join');
    ui.showModal('connectModal');
  },
  settings: patch => { applySettings(patch); },
  lang: () => setLang(getLang() === 'en' ? 'it' : 'en'),
  theme: () => {
    const next = profile.settings.theme === 'dark' ? 'light' : 'dark';
    setSettings({ theme: next });
    document.body.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#070a1f' : '#e7ecff');
    ui.setThemeButton(next);
  },
  unmute: () => { playAll(); },
  renderAll
});

refreshDevices();
renderAll();
resetToIdleUI();

glass.initSheen(document);
if (glass.supportsRefraction() && !reduceMotion && window.innerWidth >= 900) {
  document.querySelectorAll('.js-refract').forEach(el => {
    glass.enable(el, el.classList.contains('hero') ? 32 : 28, 22, 14);
  });
}

const unlockAudio = () => {
  audio.resume();
  if (remoteVoices.size) playAll();
};
document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
document.addEventListener('keydown', unlockAudio, { capture: true });

const hashMatch = location.hash.match(/channel=([A-Za-z0-9]{4,8})/);
if (hashMatch) {
  const code = normalizeChannel(hashMatch[1]);
  if (code) {
    const input = $('join-id-input');
    if (input) input.value = code;
    ui.menu('join');
    ui.showModal('connectModal');
  }
}

function frame() {
  requestAnimationFrame(frame);
  ui.setVU(vuLevel());
}
requestAnimationFrame(frame);
