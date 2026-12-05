/**
 * app.js — DUMB//PHONE: a small feature-phone OS in the browser.
 *
 * The phone is a state machine; the LCD is re-rendered from data on every
 * action. SMS, call log, contacts, settings and battery live in localStorage.
 */

import { T9Input } from './t9.js';
import { SnakeGame } from './snake.js';
import { calculate, nextOperator } from './calc.js';
import {
  STORAGE_KEY, THEMES, RINGTONES, seedPhone, normalizePhone, drainBattery,
  contactById, threadById, threadForContact, addMessage, addCall,
  formatClock, formatDate, formatWhen
} from './store.js';

const $ = (id) => document.getElementById(id);
const screenEl = $('screen');
const phoneEl = $('phone');
const toastEl = $('toast');

const MENU = [
  { id: 'messages', label: 'Messages', icon: '✉' },
  { id: 'contacts', label: 'Contacts', icon: '☎' },
  { id: 'calls', label: 'Calls', icon: '↕' },
  { id: 'snake', label: 'Snake', icon: '▤' },
  { id: 'clock', label: 'Clock / Alarm', icon: '◷' },
  { id: 'calculator', label: 'Calculator', icon: '∑' },
  { id: 'settings', label: 'Settings', icon: '⚙' }
];

function loadPhone() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
  catch (error) { return null; }
}

const phone = normalizePhone(loadPhone(), Date.now());
drainBattery(phone, Date.now());
applyTheme();

const state = {
  screen: 'boot',
  menuIndex: 0,
  messagesIndex: 0,
  contactsIndex: 0,
  callsIndex: 0,
  settingsIndex: 0,
  threadId: null,
  contactId: null,
  composeTo: 0,
  compose: new T9Input(),
  calcExpr: '',
  calcResult: '',
  pin: '',
  resetArmed: false,
  call: null
};

let snake = new SnakeGame({ best: phone.snakeBest });
let snakeTimer = null;
let callTimer = null;
let ringTimer = null;
let lastAlarmAt = 0;
let lowBatteryWarned = false;
let audio = null;

/* ── storage / audio / feedback ──────────────────────────────── */

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(phone)); } catch (error) { /* quota */ }
}

function applyTheme() {
  document.documentElement.dataset.lcd = phone.theme;
}

function tone(freq, duration = 0.06, type = 'square', gain = 0.025, delay = 0) {
  if (!freq) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    const start = audio.currentTime + delay;
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  } catch (error) { /* audio unavailable */ }
}

function feedback() {
  if (phone.keySounds) tone(820, 0.025, 'square', 0.018);
  if (phone.vibration && navigator.vibrate) navigator.vibrate(7);
}

function melody(notes, gap = 0.14) {
  notes.forEach((note, index) => {
    if (note) tone(note, 0.11, 'square', 0.035, index * gap);
  });
}

function playRingtone() {
  stopRing();
  const ringtone = RINGTONES[phone.ringtone] || RINGTONES[0];
  melody(ringtone.notes);
  ringTimer = setInterval(() => melody(ringtone.notes), 1900);
}

function stopRing() {
  if (ringTimer) clearInterval(ringTimer);
  ringTimer = null;
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('on');
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => toastEl.classList.remove('on'), 1800);
}

/* ── formatting ──────────────────────────────────────────────── */

function escapeHTML(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function duration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function sortedThreads() {
  return [...phone.threads].sort((a, b) => {
    const at = a.messages[a.messages.length - 1]?.at || 0;
    const bt = b.messages[b.messages.length - 1]?.at || 0;
    return bt - at;
  });
}

function selectedContact() {
  return phone.contacts[state.contactsIndex] || phone.contacts[0];
}

function selectedCallContact() {
  const call = phone.calls[state.callsIndex];
  return (call && contactById(phone, call.contactId)) || phone.contacts[0];
}

function currentThread() {
  return threadById(phone, state.threadId);
}

function currentComposeContact() {
  return phone.contacts[state.composeTo] || phone.contacts[0];
}

/* ── status / time ───────────────────────────────────────────── */

function updateStatus() {
  $('statusClock').textContent = formatClock();
  $('batteryFill').style.width = Math.max(0, Math.min(100, phone.battery)) + '%';
  $('batteryText').textContent = Math.round(phone.battery) + '%';
  $('alarmIcon').classList.toggle('on', !!phone.alarm.enabled);
  $('led').classList.toggle('on', state.screen !== 'boot');
  document.title = state.screen === 'boot' ? 'DUMB//PHONE — Classic Feature Phone' : formatClock() + ' · DUMB//PHONE';
}

function updateTimeViews() {
  updateStatus();
  const now = new Date();
  const homeTime = $('homeTime');
  if (homeTime) homeTime.textContent = formatClock();
  const homeDate = $('homeDate');
  if (homeDate) homeDate.textContent = formatDate();
  const clockTime = $('clockTime');
  if (clockTime) clockTime.textContent = formatClock();
  const clockDate = $('clockDate');
  if (clockDate) clockDate.textContent = formatDate();
  checkAlarm();
}

/* ── screen views ────────────────────────────────────────────── */

function menuCount() {
  return phone.threads.reduce((sum, thread) => sum + thread.messages.filter((m) => m.from === 'them').length, 0);
}

function menuHTML() {
  return `<div class="lcd-title">Menu <small>${MENU.length} apps</small></div>
    <div class="lcd-list">${MENU.map((item, index) => {
      const value = item.id === 'messages' ? phone.threads.length + ' chats'
        : item.id === 'contacts' ? phone.contacts.length + ' names'
          : item.id === 'calls' ? phone.calls.length + ' calls'
            : item.id === 'snake' ? 'Best ' + Math.max(phone.snakeBest, snake.best)
              : item.id === 'settings' ? 'v0.1' : 'Open';
      return `<button class="lcd-row${index === state.menuIndex ? ' selected' : ''}" type="button" data-action="menu" data-id="${item.id}">
        <span class="row-icon">${item.icon}</span>
        <span class="row-main">${item.label}<span class="row-sub">${value}</span></span>
        <span class="row-end">${index === state.menuIndex ? '▸' : ''}</span>
      </button>`;
    }).join('')}</div>`;
}

function messagesHTML() {
  const threads = sortedThreads();
  return `<div class="lcd-title">Inbox <small>${threads.length} chats</small></div>
    <div class="lcd-list">${threads.length ? threads.map((thread, index) => {
      const contact = contactById(phone, thread.contactId) || { name: thread.contactId };
      const last = thread.messages[thread.messages.length - 1] || { text: '', at: 0 };
      return `<button class="lcd-row${index === state.messagesIndex ? ' selected' : ''}" type="button" data-action="thread" data-id="${thread.id}">
        <span class="row-icon">${index === state.messagesIndex ? '▸' : '·'}</span>
        <span class="row-main">${escapeHTML(contact.name)}<span class="row-sub">${escapeHTML(last.text)}</span></span>
        <span class="row-end">${formatWhen(last.at)}</span>
      </button>`;
    }).join('') : '<p class="lcd-small">No messages.</p>'}</div>`;
}

function threadHTML() {
  const thread = currentThread();
  if (!thread) return '<p class="lcd-small">Thread not found.</p>';
  const contact = contactById(phone, thread.contactId) || { name: thread.contactId, number: '' };
  return `<div class="lcd-title">${escapeHTML(contact.name)} <small>${escapeHTML(contact.number)}</small></div>
    <div class="lcd-list" style="border:0">
      ${thread.messages.map((message) => `<div class="lcd-msg ${message.from === 'me' ? 'me' : 'them'}">${escapeHTML(message.text)}<time>${formatClock(message.at)}</time></div>`).join('')}
    </div>`;
}

function composeHTML() {
  const contact = currentComposeContact();
  const value = state.compose.value;
  return `<div class="lcd-title">New SMS <small>${value.length}/160</small></div>
    <div class="compose-to"><span>To: <b>${escapeHTML(contact.name)}</b></span><span>${escapeHTML(contact.number)}</span></div>
    <div class="compose-text">${escapeHTML(value)}<span class="compose-cursor"></span>${value ? '' : '<span class="lcd-small">Type with the keypad</span>'}</div>
    <div class="compose-meta"><span>◀ ▶ recipient · # ${state.compose.caps ? 'ABC' : 'abc'} · * symbols</span><span>${value.length}/160</span></div>`;
}

function contactsHTML() {
  return `<div class="lcd-title">Contacts <small>${phone.contacts.length}</small></div>
    <div class="lcd-list">${phone.contacts.map((contact, index) => `<button class="lcd-row${index === state.contactsIndex ? ' selected' : ''}" type="button" data-action="contact" data-id="${contact.id}">
      <span class="row-icon">${index === state.contactsIndex ? '▸' : '☎'}</span>
      <span class="row-main">${escapeHTML(contact.name)}<span class="row-sub">${escapeHTML(contact.number)}</span></span>
      <span class="row-end">${index === state.contactsIndex ? '▸' : ''}</span>
    </button>`).join('')}</div>`;
}

function contactHTML() {
  const contact = contactById(phone, state.contactId) || selectedContact();
  if (!contact) return '<p class="lcd-small">No contact.</p>';
  return `<div class="lcd-title">Contact <small>${escapeHTML(contact.name)}</small></div>
    <div class="lcd-center" style="height:auto;padding-top:10px">
      <div class="lcd-strong">${escapeHTML(contact.name)}</div>
      <div class="lcd-small">${escapeHTML(contact.number)}</div>
      <div class="lcd-small" style="margin-top:8px">Call · SMS</div>
    </div>`;
}

function callsHTML() {
  return `<div class="lcd-title">Calls <small>${phone.calls.length}</small></div>
    <div class="lcd-list">${phone.calls.length ? phone.calls.map((call, index) => {
      const contact = contactById(phone, call.contactId) || { name: call.contactId };
      const icon = call.type === 'incoming' ? '↙' : call.type === 'outgoing' ? '↗' : '✕';
      return `<button class="lcd-row${index === state.callsIndex ? ' selected' : ''}" type="button" data-action="call-row" data-id="${call.id}">
        <span class="row-icon">${icon}</span>
        <span class="row-main">${escapeHTML(contact.name)}<span class="row-sub">${call.type}</span></span>
        <span class="row-end">${formatWhen(call.at)}</span>
      </button>`;
    }).join('') : '<p class="lcd-small">No calls.</p>'}</div>`;
}

function callHTML() {
  const call = state.call;
  if (!call) return '<p class="lcd-small">No call.</p>';
  const status = call.status === 'incoming' ? 'INCOMING CALL' : 'ON CALL';
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-small">${status}</div>
    <div class="lcd-strong">${escapeHTML(call.name)}</div>
    <div class="lcd-small">${escapeHTML(call.number)}</div>
    <div class="lcd-big" style="font-size:24px" id="callTime">${call.status === 'incoming' ? 'ring…' : duration(call.seconds)}</div>
    <div class="lcd-small">${call.status === 'incoming' ? 'Press OK to answer' : 'Line open'}</div>
  </div>`;
}

function snakeHTML() {
  return `<div class="snake-wrap">
    <div class="snake-head"><span id="snakeScore">Score ${snake.score}</span><span id="snakeBest">Best ${Math.max(snake.best, phone.snakeBest)}</span></div>
    <canvas id="snakeCanvas" width="240" height="192" aria-label="Snake game"></canvas>
    ${snake.over ? `<div class="snake-over">GAME OVER<br>Score ${snake.score}<br>OK to restart</div>` : ''}
    <div class="lcd-hint">▲ ▼ ◀ ▶ steer · OK ${snake.paused ? 'start' : 'pause'}</div>
  </div>`;
}

function clockHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="clock-big" id="clockTime">${formatClock()}</div>
    <div class="clock-date" id="clockDate">${formatDate()}</div>
    <div class="alarm-line"><span>Alarm</span><b>${phone.alarm.enabled ? 'ON' : 'OFF'} ${phone.alarm.time}</b></div>
    <div class="help">◀ ▶ hour · ▲ ▼ minute · OK toggle</div>
  </div>`;
}

function calculatorHTML() {
  return `<div class="lcd-title">Calculator <small># equals</small></div>
    <div class="calc-expression">${escapeHTML(state.calcExpr || '0')}</div>
    <div class="calc-result">${escapeHTML(state.calcResult)}</div>
    <div class="calc-hint">0–9 digits · * changes operator · # equals<br>Example: 12 * #</div>`;
}

function settingsItems() {
  return [
    { id: 'theme', label: 'Theme', value: THEMES.find((theme) => theme.id === phone.theme)?.name || 'LCD Green' },
    { id: 'sound', label: 'Key sounds', value: phone.keySounds ? 'On' : 'Off' },
    { id: 'vibration', label: 'Vibration', value: phone.vibration ? 'On' : 'Off' },
    { id: 'drain', label: 'Battery drain', value: phone.batteryDrain ? 'On' : 'Off' },
    { id: 'pin', label: 'PIN lock', value: phone.pinEnabled ? 'On' : 'Off' },
    { id: 'ringtone', label: 'Ringtone', value: RINGTONES[phone.ringtone].name },
    { id: 'charge', label: 'Charge battery', value: Math.round(phone.battery) + '%' },
    { id: 'reset', label: 'Reset phone', value: '→' },
    { id: 'about', label: 'About', value: 'v0.1' }
  ];
}

function settingsHTML() {
  const items = settingsItems();
  return `<div class="lcd-title">Settings <small>${items.length}</small></div>
    <div class="lcd-list">${items.map((item, index) => `<button class="lcd-row${index === state.settingsIndex ? ' selected' : ''}" type="button" data-action="setting" data-id="${index}">
      <span class="row-main">${item.label}<span class="row-sub">${item.value}</span></span>
      <span class="row-end">${index === state.settingsIndex ? '▸' : ''}</span>
    </button>`).join('')}</div>`;
}

function aboutHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-strong">DUMB//PHONE</div>
    <div class="lcd-small">v0.1 · a classic feature phone</div>
    <div class="lcd-small">No network. No accounts.<br>100% offline.</div>
    <div class="lcd-small">Built for the portfolio.</div>
  </div>`;
}

function pinHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-strong">ENTER PIN</div>
    <div class="lcd-big" style="font-size:22px;letter-spacing:8px">${'_'.repeat(4 - state.pin.length)}${'•'.repeat(state.pin.length)}</div>
    <div class="lcd-small">Default PIN: 1234</div>
  </div>`;
}

function alarmHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-strong">ALARM</div>
    <div class="lcd-big" style="font-size:27px">${phone.alarm.time}</div>
    <div class="lcd-small">Press OK to stop</div>
  </div>`;
}

function bootHTML() {
  return `<div class="boot">
    <div class="boot-logo">DUMB<b>//</b>PHONE</div>
    <div class="boot-sub">CLASSIC FEATURE PHONE</div>
    <div class="boot-hint">PRESS ANY KEY</div>
    <div class="lcd-small">T9 · Snake · Calls · 100% offline</div>
    <a class="boot-project" href="../../projects.html">← Projects</a>
  </div>`;
}

function view() {
  switch (state.screen) {
    case 'boot': return { html: bootHTML(), left: 'Power', center: 'Start', right: '' };
    case 'pin': return { html: pinHTML(), left: 'OK', center: 'OK', right: 'Clear' };
    case 'home': return {
      html: `<div class="lcd-center" style="height:100%">
        <div class="lcd-small" id="homeDate">${formatDate()}</div>
        <div class="lcd-big" id="homeTime">${formatClock()}</div>
        <div class="lcd-small">Signal 4/4 · Battery ${Math.round(phone.battery)}%</div>
        <div class="lcd-hint">1 Msg · 2 Names · 3 Calls · 4 Snake<br>5 Clock · 6 Calc · 7 Settings</div>
      </div>`, left: 'Menu', center: 'Menu', right: 'Names'
    };
    case 'menu': return { html: menuHTML(), left: 'Open', center: 'Open', right: 'Back' };
    case 'messages': return { html: messagesHTML(), left: 'New', center: 'Open', right: 'Back' };
    case 'thread': return { html: threadHTML(), left: 'Reply', center: 'Reply', right: 'Back' };
    case 'compose': return { html: composeHTML(), left: 'Send', center: 'Send', right: state.compose.value ? 'Del' : 'Back' };
    case 'contacts': return { html: contactsHTML(), left: 'Call', center: 'Open', right: 'Back' };
    case 'contact': return { html: contactHTML(), left: 'Call', center: 'SMS', right: 'Back' };
    case 'calls': return { html: callsHTML(), left: 'Demo', center: 'Call', right: 'Back' };
    case 'call': return { html: callHTML(), left: state.call?.status === 'incoming' ? 'Answer' : 'End', center: state.call?.status === 'incoming' ? 'Answer' : 'End', right: 'End' };
    case 'snake': return { html: snakeHTML(), left: snake.over ? 'Restart' : snake.paused ? 'Start' : 'Pause', center: snake.over ? 'Restart' : snake.paused ? 'Start' : 'Pause', right: 'Back' };
    case 'clock': return { html: clockHTML(), left: 'Toggle', center: 'Toggle', right: 'Back' };
    case 'calculator': return { html: calculatorHTML(), left: '=', center: '=', right: 'Clear' };
    case 'settings': return { html: settingsHTML(), left: 'Change', center: 'Change', right: 'Back' };
    case 'about': return { html: aboutHTML(), left: 'Back', center: 'Back', right: 'Back' };
    case 'alarm': return { html: alarmHTML(), left: 'Stop', center: 'Stop', right: 'Stop' };
    default: return { html: bootHTML(), left: 'Power', center: 'Start', right: '' };
  }
}

function render() {
  const current = view();
  screenEl.innerHTML = current.html;
  $('softLeft').textContent = current.left;
  $('softCenter').textContent = current.center;
  $('softRight').textContent = current.right;
  $('btnSoftLeftLabel').textContent = current.left;
  $('btnSoftRightLabel').textContent = current.right;
  phoneEl.dataset.screen = state.screen;
  updateStatus();
  if (state.screen === 'thread') {
    requestAnimationFrame(() => { screenEl.scrollTop = screenEl.scrollHeight; });
  }
  if (state.screen === 'snake') {
    drawSnake();
  }
}

/* ── navigation / actions ───────────────────────────────────── */

function go(screen) {
  if (state.screen === 'snake') stopSnakeLoop();
  if (state.screen === 'call' && screen !== 'call') endCall(true);
  state.screen = screen;
  if (screen === 'messages') state.messagesIndex = 0;
  if (screen === 'contacts') state.contactsIndex = 0;
  if (screen === 'calls') state.callsIndex = 0;
  if (screen === 'settings') state.settingsIndex = 0;
  if (screen === 'snake') enterSnake();
  render();
}

function back() {
  if (state.screen === 'boot' || state.screen === 'home') return;
  if (state.screen === 'snake') stopSnakeLoop();
  if (state.screen === 'pin' || state.screen === 'menu') { state.screen = 'home'; render(); return; }
  if (state.screen === 'about') { state.screen = 'settings'; render(); return; }
  if (state.screen === 'call') { endCall(); return; }
  if (state.screen === 'alarm') { stopAlarm(); return; }
  if (state.screen === 'thread') { state.screen = 'messages'; render(); return; }
  if (state.screen === 'compose') { state.screen = state.threadId ? 'thread' : 'messages'; render(); return; }
  if (state.screen === 'contact') { state.screen = 'contacts'; render(); return; }
  state.screen = 'menu';
  render();
}

function openMenu() {
  state.menuIndex = 0;
  go('menu');
}

function openSelectedMenu() {
  const item = MENU[state.menuIndex];
  if (!item) return;
  if (item.id === 'messages') go('messages');
  else if (item.id === 'contacts') go('contacts');
  else if (item.id === 'calls') go('calls');
  else if (item.id === 'snake') go('snake');
  else if (item.id === 'clock') go('clock');
  else if (item.id === 'calculator') go('calculator');
  else if (item.id === 'settings') go('settings');
}

function openThread(id) {
  state.threadId = id;
  state.screen = 'thread';
  render();
}

function openContact(id) {
  state.contactId = id;
  state.screen = 'contact';
  render();
}

function newCompose(contactId = null) {
  const index = contactId ? phone.contacts.findIndex((contact) => contact.id === contactId) : 0;
  state.composeTo = index >= 0 ? index : 0;
  state.threadId = contactId || null;
  state.compose.clear();
  state.screen = 'compose';
  render();
}

function reply() {
  const thread = currentThread();
  if (!thread) return;
  newCompose(thread.contactId);
}

function sendSMS() {
  const text = state.compose.value.trim();
  if (!text) { toast('Type a message first'); feedback(); return; }
  if (text.length > 160) { toast('Max 160 characters'); return; }
  const contact = currentComposeContact();
  const thread = addMessage(phone, contact.id, 'me', text, Date.now());
  phone.threads = [thread, ...phone.threads.filter((item) => item.id !== thread.id)];
  save();
  state.threadId = thread.id;
  state.compose.clear();
  state.screen = 'thread';
  render();
  toast('SMS sent to ' + contact.name);
  if (contact.reply) {
    setTimeout(() => {
      addMessage(phone, contact.id, 'them', contact.reply, Date.now());
      save();
      if (state.screen === 'thread' && state.threadId === thread.id) render();
    }, 1400);
  }
}

function callContact(contactId) {
  const contact = contactById(phone, contactId);
  if (!contact) { toast('No contact'); return; }
  stopRing();
  addCall(phone, contact.id, 'outgoing', Date.now());
  save();
  state.call = { contactId: contact.id, name: contact.name, number: contact.number, status: 'active', seconds: 0 };
  state.screen = 'call';
  startCallTimer();
  render();
  tone(440, 0.08, 'sine', 0.02);
}

function incomingCall(contactId = 'mum') {
  const contact = contactById(phone, contactId) || phone.contacts[0];
  if (!contact) return;
  stopRing();
  state.call = { contactId: contact.id, name: contact.name, number: contact.number, status: 'incoming', seconds: 0 };
  state.screen = 'call';
  playRingtone();
  if (phone.vibration && navigator.vibrate) navigator.vibrate([200, 120, 200]);
  render();
}

function answerCall() {
  if (!state.call || state.call.status !== 'incoming') return;
  stopRing();
  state.call.status = 'active';
  state.call.seconds = 0;
  addCall(phone, state.call.contactId, 'incoming', Date.now());
  save();
  startCallTimer();
  render();
  tone(660, 0.08, 'sine', 0.02);
}

function endCall(silent = false) {
  stopRing();
  if (callTimer) clearInterval(callTimer);
  callTimer = null;
  const call = state.call;
  if (call && call.status === 'incoming') {
    addCall(phone, call.contactId, 'missed', Date.now());
    save();
  }
  state.call = null;
  if (!silent) {
    state.screen = 'calls';
    render();
  } else {
    state.screen = 'calls';
  }
}

function startCallTimer() {
  if (callTimer) clearInterval(callTimer);
  callTimer = setInterval(() => {
    if (!state.call || state.call.status !== 'active') return;
    state.call.seconds += 1;
    const node = $('callTime');
    if (node) node.textContent = duration(state.call.seconds);
  }, 1000);
}

function toggleAlarm() {
  phone.alarm.enabled = !phone.alarm.enabled;
  save();
  render();
  toast('Alarm ' + (phone.alarm.enabled ? 'on' : 'off'));
}

function adjustAlarm(part, delta) {
  const [hour, minute] = phone.alarm.time.split(':').map(Number);
  let h = hour, m = minute;
  if (part === 'hour') h = (h + delta + 24) % 24;
  else m = (m + delta + 60) % 60;
  phone.alarm.time = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  save();
  render();
}

function checkAlarm() {
  if (!phone.alarm.enabled || state.screen === 'alarm') return;
  if (formatClock() !== phone.alarm.time) return;
  if (Date.now() - lastAlarmAt < 60000) return;
  lastAlarmAt = Date.now();
  state.screen = 'alarm';
  playRingtone();
  if (phone.vibration && navigator.vibrate) navigator.vibrate([300, 160, 300]);
  render();
}

function stopAlarm() {
  stopRing();
  state.screen = 'home';
  render();
}

function calcPress(key) {
  if (/^\d$/.test(key)) {
    state.calcExpr += key;
    state.calcResult = '';
  } else if (key === '*') {
    if (/[+\-*/]$/.test(state.calcExpr)) state.calcExpr = state.calcExpr.slice(0, -1) + nextOperator(state.calcExpr.slice(-1));
    else state.calcExpr += '+';
  } else if (key === '#') {
    state.calcResult = calculate(state.calcExpr);
  }
  render();
}

function clearCalc() {
  state.calcExpr = '';
  state.calcResult = '';
  render();
}

function equalsCalc() {
  state.calcResult = calculate(state.calcExpr);
  render();
}

function changeSetting(index) {
  const item = settingsItems()[index];
  if (!item) return;
  if (item.id === 'theme') {
    const at = THEMES.findIndex((theme) => theme.id === phone.theme);
    phone.theme = THEMES[(at + 1) % THEMES.length].id;
    applyTheme();
    save();
    render();
    toast('Theme: ' + THEMES.find((theme) => theme.id === phone.theme).name);
  } else if (item.id === 'sound') {
    phone.keySounds = !phone.keySounds;
    save();
    render();
    toast('Key sounds ' + (phone.keySounds ? 'on' : 'off'));
  } else if (item.id === 'vibration') {
    phone.vibration = !phone.vibration;
    save();
    render();
    toast('Vibration ' + (phone.vibration ? 'on' : 'off'));
  } else if (item.id === 'drain') {
    phone.batteryDrain = !phone.batteryDrain;
    phone.lastBatteryAt = Date.now();
    save();
    render();
    toast('Battery drain ' + (phone.batteryDrain ? 'on' : 'off'));
  } else if (item.id === 'pin') {
    phone.pinEnabled = !phone.pinEnabled;
    save();
    render();
    toast(phone.pinEnabled ? 'PIN lock on · PIN 1234' : 'PIN lock off');
  } else if (item.id === 'ringtone') {
    phone.ringtone = (phone.ringtone + 1) % RINGTONES.length;
    save();
    render();
    melody(RINGTONES[phone.ringtone].notes);
    toast('Ringtone: ' + RINGTONES[phone.ringtone].name);
  } else if (item.id === 'charge') {
    phone.battery = 100;
    phone.lastBatteryAt = Date.now();
    save();
    updateStatus();
    render();
    toast('Battery charged');
  } else if (item.id === 'reset') {
    if (!state.resetArmed) {
      state.resetArmed = true;
      toast('Press Change again to reset');
      setTimeout(() => { state.resetArmed = false; }, 3000);
    } else {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  } else if (item.id === 'about') {
    state.screen = 'about';
    render();
  }
}

function enterSnake() {
  stopSnakeLoop();
  snake = new SnakeGame({ best: Math.max(phone.snakeBest, snake.best) });
  snake.paused = true;
  toast('Snake · press OK to start');
}

function startSnakeLoop() {
  stopSnakeLoop();
  snakeTimer = setInterval(() => {
    if (state.screen !== 'snake') { stopSnakeLoop(); return; }
    if (snake.paused || snake.over) return;
    const result = snake.step();
    if (result.event === 'eat' || result.event === 'dead') {
      phone.snakeBest = Math.max(phone.snakeBest, snake.best);
      save();
    }
    if (result.event === 'dead') {
      stopSnakeLoop();
      drawSnake();
      render();
      return;
    }
    const score = $('snakeScore');
    if (score) score.textContent = 'Score ' + snake.score;
    const best = $('snakeBest');
    if (best) best.textContent = 'Best ' + Math.max(snake.best, phone.snakeBest);
    drawSnake();
  }, 130);
}

function stopSnakeLoop() {
  if (snakeTimer) clearInterval(snakeTimer);
  snakeTimer = null;
}

function toggleSnake() {
  if (snake.over) {
    snake.reset();
    snake.paused = false;
    startSnakeLoop();
    render();
    return;
  }
  snake.paused = !snake.paused;
  if (!snake.paused) startSnakeLoop();
  render();
}

function snakeDirection(direction) {
  if (state.screen !== 'snake') return;
  snake.setDirection(direction);
}

function drawSnake() {
  const canvas = $('snakeCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const bg = css.getPropertyValue('--lcd-bg').trim() || '#b8c98c';
  const ink = css.getPropertyValue('--lcd-ink').trim() || '#1c2a12';
  const line = css.getPropertyValue('--lcd-line').trim() || 'rgba(0,0,0,.2)';
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const cell = Math.min(w / snake.cols, h / snake.rows);
  const ox = (w - cell * snake.cols) / 2;
  const oy = (h - cell * snake.rows) / 2;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let x = 0; x <= snake.cols; x += 1) {
    ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + snake.rows * cell); ctx.stroke();
  }
  for (let y = 0; y <= snake.rows; y += 1) {
    ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + snake.cols * cell, oy + y * cell); ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.fillRect(ox + snake.food.x * cell + cell * 0.2, oy + snake.food.y * cell + cell * 0.2, cell * 0.6, cell * 0.6);
  snake.snake.forEach((part, index) => {
    ctx.globalAlpha = index === 0 ? 1 : 0.78;
    ctx.fillRect(ox + part.x * cell + 1, oy + part.y * cell + 1, cell - 2, cell - 2);
  });
  ctx.globalAlpha = 1;
  const head = snake.snake[0];
  if (head) {
    ctx.fillStyle = bg;
    const eye = Math.max(1.5, cell * 0.12);
    const cx = ox + head.x * cell + cell / 2;
    const cy = oy + head.y * cell + cell / 2;
    ctx.beginPath(); ctx.arc(cx - cell * 0.18, cy - cell * 0.12, eye, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + cell * 0.18, cy - cell * 0.12, eye, 0, Math.PI * 2); ctx.fill();
  }
}

/* ── key / softkey handling ─────────────────────────────────── */

function powerOn() {
  if (phone.pinEnabled) {
    state.pin = '';
    state.screen = 'pin';
  } else {
    state.screen = 'home';
  }
  render();
  tone(660, 0.06, 'square', 0.025);
}

function checkPin() {
  if (state.pin === '1234') {
    state.pin = '';
    state.screen = 'home';
    render();
    toast('Welcome back');
  } else {
    state.pin = '';
    render();
    toast('Wrong PIN');
    tone(180, 0.1, 'sawtooth', 0.03);
  }
}

function pressNumeric(key) {
  if (state.screen === 'boot') { powerOn(); return; }
  feedback();
  if (state.screen === 'pin') {
    if (/^\d$/.test(key) && state.pin.length < 4) {
      state.pin += key;
      render();
      if (state.pin.length === 4) checkPin();
    }
    return;
  }
  if (state.screen === 'compose') {
    state.compose.press(key, Date.now());
    render();
    return;
  }
  if (state.screen === 'calculator') {
    calcPress(key);
    return;
  }
  if (state.screen === 'home') {
    const quick = { 1: 'messages', 2: 'contacts', 3: 'calls', 4: 'snake', 5: 'clock', 6: 'calculator', 7: 'settings' }[key];
    if (quick) go(quick);
    return;
  }
  if (state.screen === 'menu') {
    const index = Number(key) - 1;
    if (index >= 0 && index < MENU.length) {
      state.menuIndex = index;
      openSelectedMenu();
    }
    return;
  }
  if (state.screen === 'settings') {
    const index = Number(key) - 1;
    if (index >= 0 && index < settingsItems().length) {
      state.settingsIndex = index;
      changeSetting(index);
    }
  }
}

function softLeft() {
  if (state.screen !== 'boot') feedback();
  switch (state.screen) {
    case 'boot': powerOn(); break;
    case 'pin': checkPin(); break;
    case 'home': openMenu(); break;
    case 'menu': openSelectedMenu(); break;
    case 'messages': newCompose(); break;
    case 'thread': reply(); break;
    case 'compose': sendSMS(); break;
    case 'contacts': { const c = selectedContact(); if (c) callContact(c.id); break; }
    case 'contact': callContact(state.contactId); break;
    case 'calls': incomingCall(selectedCallContact()?.id || 'mum'); break;
    case 'call': state.call?.status === 'incoming' ? answerCall() : endCall(); break;
    case 'snake': toggleSnake(); break;
    case 'clock': toggleAlarm(); break;
    case 'calculator': equalsCalc(); break;
    case 'settings': changeSetting(state.settingsIndex); break;
    case 'about': state.screen = 'settings'; render(); break;
    case 'alarm': stopAlarm(); break;
    default: break;
  }
}

function softRight() {
  if (state.screen !== 'boot') feedback();
  if (state.screen === 'compose') {
    if (state.compose.value) { state.compose.backspace(); render(); }
    else { state.screen = state.threadId ? 'thread' : 'messages'; render(); }
    return;
  }
  if (state.screen === 'calculator') { clearCalc(); return; }
  if (state.screen === 'home') { go('contacts'); return; }
  back();
}

function center() {
  if (state.screen !== 'boot') feedback();
  switch (state.screen) {
    case 'boot': powerOn(); break;
    case 'pin': checkPin(); break;
    case 'home': openMenu(); break;
    case 'menu': openSelectedMenu(); break;
    case 'messages': { const t = sortedThreads()[state.messagesIndex]; if (t) openThread(t.id); break; }
    case 'thread': reply(); break;
    case 'compose': sendSMS(); break;
    case 'contacts': { const c = selectedContact(); if (c) openContact(c.id); break; }
    case 'contact': newCompose(state.contactId); break;
    case 'calls': { const c = selectedCallContact(); if (c) callContact(c.id); break; }
    case 'call': state.call?.status === 'incoming' ? answerCall() : endCall(); break;
    case 'snake': toggleSnake(); break;
    case 'clock': toggleAlarm(); break;
    case 'calculator': equalsCalc(); break;
    case 'settings': changeSetting(state.settingsIndex); break;
    case 'about': state.screen = 'settings'; render(); break;
    case 'alarm': stopAlarm(); break;
    default: break;
  }
}

function navigate(direction) {
  if (state.screen !== 'boot') feedback();
  if (state.screen === 'snake') {
    if (direction === 'up' || direction === 'down' || direction === 'left' || direction === 'right') snakeDirection(direction);
    return;
  }
  if (state.screen === 'compose') {
    if (direction === 'left' || direction === 'right') {
      const step = direction === 'left' ? -1 : 1;
      state.composeTo = (state.composeTo + step + phone.contacts.length) % phone.contacts.length;
      render();
    }
    return;
  }
  if (state.screen === 'clock') {
    if (direction === 'left') adjustAlarm('hour', -1);
    else if (direction === 'right') adjustAlarm('hour', 1);
    else if (direction === 'up') adjustAlarm('minute', 1);
    else if (direction === 'down') adjustAlarm('minute', -1);
    return;
  }
  if (state.screen === 'thread') {
    screenEl.scrollTop += direction === 'up' ? -30 : 30;
    return;
  }
  const lists = {
    menu: [state, 'menuIndex', MENU.length],
    messages: [state, 'messagesIndex', phone.threads.length],
    contacts: [state, 'contactsIndex', phone.contacts.length],
    calls: [state, 'callsIndex', phone.calls.length],
    settings: [state, 'settingsIndex', settingsItems().length]
  };
  const entry = lists[state.screen];
  if (entry) {
    const [target, key, length] = entry;
    if (!length) return;
    target[key] = (target[key] + (direction === 'down' ? 1 : -1) + length) % length;
    render();
  }
}

/* ── event wiring ───────────────────────────────────────────── */

function wire() {
  document.querySelectorAll('.key').forEach((button) => {
    button.addEventListener('click', () => pressNumeric(button.dataset.key));
  });
  $('btnSoftLeft').addEventListener('click', softLeft);
  $('btnSoftRight').addEventListener('click', softRight);
  $('btnCenter').addEventListener('click', center);
  $('btnUp').addEventListener('click', () => navigate('up'));
  $('btnDown').addEventListener('click', () => navigate('down'));
  $('btnLeft').addEventListener('click', () => navigate('left'));
  $('btnRight').addEventListener('click', () => navigate('right'));
  $('btnCall').addEventListener('click', () => {
    if (state.screen === 'call') {
      if (state.call?.status === 'incoming') answerCall();
      else toast('Call already open');
    } else if (state.screen === 'contact') callContact(state.contactId);
    else if (state.screen === 'contacts') { const c = selectedContact(); if (c) callContact(c.id); }
    else if (state.screen === 'calls') { const c = selectedCallContact(); if (c) callContact(c.id); }
    else if (state.screen === 'compose') sendSMS();
    else toast('Pick a contact to call');
  });
  $('btnEnd').addEventListener('click', () => {
    if (state.screen === 'call') endCall();
    else if (state.screen === 'home') { state.screen = 'boot'; stopRing(); render(); }
    else back();
  });
  screenEl.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    feedback();
    const action = target.dataset.action;
    const id = target.dataset.id;
    if (action === 'menu') {
      const index = MENU.findIndex((item) => item.id === id);
      if (index >= 0) { state.menuIndex = index; openSelectedMenu(); }
    } else if (action === 'thread') {
      openThread(id);
    } else if (action === 'contact') {
      openContact(id);
    } else if (action === 'call-row') {
      const call = phone.calls.find((item) => item.id === id);
      if (call) callContact(call.contactId);
    } else if (action === 'setting') {
      state.settingsIndex = Number(id);
      changeSetting(Number(id));
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.target && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    const key = event.key;
    if (key === 'ArrowUp') { event.preventDefault(); navigate('up'); }
    else if (key === 'ArrowDown') { event.preventDefault(); navigate('down'); }
    else if (key === 'ArrowLeft') { event.preventDefault(); navigate('left'); }
    else if (key === 'ArrowRight') { event.preventDefault(); navigate('right'); }
    else if (key === 'Enter') { event.preventDefault(); center(); }
    else if (key === 'Escape' || key === 'Backspace') { event.preventDefault(); softRight(); }
    else if (key === 'c') { event.preventDefault(); $('btnCall').click(); }
    else if (key === 'x') { event.preventDefault(); $('btnEnd').click(); }
    else if (/^[0-9*#]$/.test(key)) { event.preventDefault(); pressNumeric(key); }
  });
}

/* ── boot / timers ─────────────────────────────────────────── */

setInterval(updateTimeViews, 1000);
setInterval(() => {
  drainBattery(phone, Date.now());
  save();
  updateStatus();
  if (phone.battery <= 5 && !lowBatteryWarned) {
    lowBatteryWarned = true;
    toast('Battery low — charge in Settings');
    if (phone.vibration && navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }
}, 60000);

applyTheme();
wire();
render();
