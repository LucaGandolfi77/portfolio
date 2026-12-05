/**
 * app.js — DUMB//PHONE: a small feature-phone OS in the browser.
 *
 * The phone is a state machine; the LCD is re-rendered from data on every
 * action. SMS, call log, contacts, settings and battery live in localStorage.
 */

import { T9Input } from './t9.js';
import { SnakeGame } from './snake.js';
import { calculate, nextOperator } from './calc.js';
import { CONVERT_CATEGORIES, convertValue, formatConversion, cycleIndex } from './convert.js';
import { TetrisGame, TETRIS_COLS, TETRIS_ROWS } from './games/tetris.js';
import { MemoryGame } from './games/memory.js';
import { PongGame, PONG_WIDTH, PONG_HEIGHT } from './games/pong.js';
import { InvadersGame, INVADERS_WIDTH, INVADERS_HEIGHT } from './games/invaders.js';
import {
  STORAGE_KEY, THEMES, RINGTONES, normalizePhone, drainBattery,
  contactById, threadById, threadForContact, addMessage, addCall,
  addNote, deleteNote, addEvent, deleteEvent, eventsForDate, eventCount,
  formatClock, formatDate, formatDateKey, parseDateKey, formatLongDate, formatWhen
} from './store.js';

const $ = (id) => document.getElementById(id);
const screenEl = $('screen');
const phoneEl = $('phone');
const toastEl = $('toast');

const MENU = [
  { id: 'messages', label: 'Messages', icon: '✉' },
  { id: 'contacts', label: 'Contacts', icon: '☎' },
  { id: 'calls', label: 'Calls', icon: '↕' },
  { id: 'games', label: 'Games', icon: '▦' },
  { id: 'notes', label: 'Notes', icon: '✎' },
  { id: 'calendar', label: 'Calendar', icon: '▤' },
  { id: 'converter', label: 'Converter', icon: '⇄' },
  { id: 'flashlight', label: 'Flashlight', icon: '☀' },
  { id: 'clock', label: 'Clock / Alarm', icon: '◷' },
  { id: 'calculator', label: 'Calculator', icon: '∑' },
  { id: 'settings', label: 'Settings', icon: '⚙' }
];

const GAMES = [
  { id: 'snake', label: 'Snake', icon: '▤' },
  { id: 'tetris', label: 'Tetris', icon: '▥' },
  { id: 'memory', label: 'Memory', icon: '◈' },
  { id: 'pong', label: 'Pong', icon: '●' },
  { id: 'invaders', label: 'Invaders', icon: '▲' }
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
  gamesIndex: 0,
  notesIndex: 0,
  threadId: null,
  contactId: null,
  composeTo: 0,
  compose: new T9Input(),
  calcExpr: '',
  calcResult: '',
  pin: '',
  resetArmed: false,
  call: null,
  noteId: null,
  noteCompose: new T9Input(),
  noteDeleteArmed: false,
  calendarCursor: formatDateKey(new Date()),
  calendarEventIndex: 0,
  calendarDeleteArmed: false,
  calDate: null,
  calCompose: new T9Input(),
  convertCategory: 0,
  convertFrom: 2,
  convertTo: 1,
  convertInput: '0',
  memoryCursor: 0,
  charging: false
};

let snake = new SnakeGame({ best: phone.snakeBest });
let tetris = new TetrisGame();
let memoryGame = new MemoryGame({ pairs: 8 });
let pong = new PongGame();
let invaders = new InvadersGame();
let snakeTimer = null;
let tetrisTimer = null;
let pongTimer = null;
let invadersTimer = null;
let memoryTimer = null;
let chargeTimer = null;
let shutdownTimer = null;
let callTimer = null;
let ringTimer = null;
let lastAlarmAt = 0;
let lowBatteryWarned = false;
let audio = null;
let speedDialTimer = null;
let speedDialFired = false;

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
  const airplaneIcon = $('airplaneIcon');
  if (airplaneIcon) airplaneIcon.classList.toggle('on', !!phone.airplane);
  const signal = document.querySelector('.signal');
  if (signal) signal.classList.toggle('off', !!phone.airplane);
  $('battery').classList.toggle('charging', !!state.charging);
  $('led').classList.toggle('on', state.screen !== 'boot' && state.screen !== 'off' && state.screen !== 'shutdown');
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

function menuValue(item) {
  if (item.id === 'messages') return phone.threads.length + ' chats';
  if (item.id === 'contacts') return phone.contacts.length + ' names';
  if (item.id === 'calls') return phone.calls.length + ' calls';
  if (item.id === 'games') return '5 games';
  if (item.id === 'notes') return phone.notes.length + ' notes';
  if (item.id === 'calendar') return eventCount(phone) + ' events';
  if (item.id === 'converter') return 'Length · Weight · Temp';
  if (item.id === 'flashlight') return 'Screen light';
  if (item.id === 'clock') return phone.alarm.enabled ? 'Alarm ' + phone.alarm.time : 'Alarm off';
  if (item.id === 'settings') return 'v0.2';
  return 'Open';
}

function menuHTML() {
  return `<div class="lcd-title">Menu <small>${MENU.length} apps</small></div>
    <div class="lcd-list">${MENU.map((item, index) => {
      const value = menuValue(item);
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
    <div class="lcd-list">${phone.contacts.map((contact, index) => {
      const slot = Object.keys(phone.speedDial).find((key) => phone.speedDial[key] === contact.id);
      return `<button class="lcd-row${index === state.contactsIndex ? ' selected' : ''}" type="button" data-action="contact" data-id="${contact.id}">
      <span class="row-icon">${index === state.contactsIndex ? '▸' : '☎'}</span>
      <span class="row-main">${escapeHTML(contact.name)}<span class="row-sub">${escapeHTML(contact.number)}</span></span>
      <span class="row-end">${slot ? 'D' + slot : ''}${index === state.contactsIndex ? '▸' : ''}</span>
    </button>`;
    }).join('')}</div>
    <div class="game-hint">Press 1–9 to assign speed dial</div>`;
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
    { id: 'airplane', label: 'Airplane mode', value: phone.airplane ? 'On' : 'Off' },
    { id: 'pin', label: 'PIN lock', value: phone.pinEnabled ? 'On' : 'Off' },
    { id: 'ringtone', label: 'Ringtone', value: RINGTONES[phone.ringtone].name },
    { id: 'charge', label: 'Charge battery', value: Math.round(phone.battery) + '%' },
    { id: 'reset', label: 'Reset phone', value: '→' },
    { id: 'about', label: 'About', value: 'v0.2' }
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
    <div class="lcd-small">v0.2 · a classic feature phone</div>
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

function gamesHTML() {
  const values = {
    snake: 'Best ' + Math.max(phone.snakeBest, snake.best),
    tetris: 'Best ' + phone.tetrisBest,
    memory: phone.memoryBest ? 'Best ' + phone.memoryBest + ' moves' : 'Match the pairs',
    pong: phone.pongBest ? 'Wins ' + phone.pongBest : 'First to 5',
    invaders: 'Best ' + phone.invadersBest
  };
  return `<div class="lcd-title">Games <small>${GAMES.length} games</small></div>
    <div class="lcd-list">${GAMES.map((game, index) => `<button class="lcd-row${index === state.gamesIndex ? ' selected' : ''}" type="button" data-action="game" data-id="${game.id}">
      <span class="row-icon">${game.icon}</span>
      <span class="row-main">${game.label}<span class="row-sub">${values[game.id] || 'Open'}</span></span>
      <span class="row-end">${index === state.gamesIndex ? '▸' : ''}</span>
    </button>`).join('')}</div>`;
}

function tetrisHTML() {
  const overlay = tetris.over
    ? `<div class="game-overlay">GAME OVER<br>Score ${tetris.score}<br>OK to restart</div>`
    : tetris.paused
      ? `<div class="game-overlay">PAUSED<br>OK to start</div>`
      : '';
  return `<div class="game-wrap">
    <div class="game-head"><span id="tetrisScore">Score ${tetris.score}</span><span id="tetrisLines">Lines ${tetris.lines}</span><span id="tetrisLevel">L${tetris.level}</span></div>
    <canvas id="tetrisCanvas" width="${TETRIS_COLS * 12}" height="${TETRIS_ROWS * 12}" aria-label="Tetris"></canvas>
    ${overlay}
    <div class="game-hint">◀ ▶ move · ▲ rotate · ▼ soft · OK drop</div>
  </div>`;
}

function memoryHTML() {
  const overlay = memoryGame.over
    ? `<div class="game-overlay">CLEARED<br>${memoryGame.moves} moves · ${memoryGame.score} pts<br>OK to play again</div>`
    : '';
  return `<div class="memory-wrap">
    <div class="game-head"><span id="memoryMoves">Moves ${memoryGame.moves}</span><span id="memoryPairs">Pairs ${memoryGame.matched}/${memoryGame.pairs}</span><span id="memoryScore">${memoryGame.score} pts</span></div>
    <div class="memory-grid" id="memoryGrid">${memoryGame.cards.map((card, index) => {
      const classes = ['mem-card'];
      if (card.flipped || card.matched) classes.push('flipped');
      if (card.matched) classes.push('matched');
      if (index === state.memoryCursor) classes.push('cursor');
      return `<button class="${classes.join(' ')}" type="button" data-action="memory-card" data-id="${index}" aria-label="Card ${index + 1}">${card.flipped || card.matched ? card.value : ''}</button>`;
    }).join('')}</div>
    ${overlay}
    <div class="game-hint">D-pad pick · OK flip · Left restart</div>
  </div>`;
}

function pongHTML() {
  const overlay = pong.over
    ? `<div class="game-overlay">${pong.winner === 'player' ? 'YOU WIN' : 'CPU WINS'}<br>${pong.score.player} — ${pong.score.cpu}<br>OK to play again</div>`
    : pong.paused
      ? `<div class="game-overlay">PONG<br>OK to serve</div>`
      : '';
  return `<div class="game-wrap">
    <div class="game-head"><span id="pongScore">You ${pong.score.player} · CPU ${pong.score.cpu}</span><span id="pongState">${pong.paused ? 'PAUSED' : 'PLAY'}</span></div>
    <canvas id="pongCanvas" width="${PONG_WIDTH * 2}" height="${PONG_HEIGHT * 2}" aria-label="Pong"></canvas>
    ${overlay}
    <div class="game-hint">▲ ▼ move paddle · OK ${pong.paused ? 'start' : 'pause'}</div>
  </div>`;
}

function invadersHTML() {
  const overlay = invaders.over
    ? `<div class="game-overlay">GAME OVER<br>Score ${invaders.score} · Wave ${invaders.wave}<br>OK to restart</div>`
    : invaders.paused
      ? `<div class="game-overlay">INVADERS<br>OK to start</div>`
      : '';
  return `<div class="game-wrap">
    <div class="game-head"><span id="invadersScore">Score ${invaders.score}</span><span id="invadersLives">Lives ${invaders.lives}</span><span id="invadersWave">Wave ${invaders.wave}</span></div>
    <canvas id="invadersCanvas" width="${INVADERS_WIDTH * 2}" height="${INVADERS_HEIGHT * 2}" aria-label="Space Invaders"></canvas>
    ${overlay}
    <div class="game-hint">◀ ▶ move · OK fire · Left pause</div>
  </div>`;
}

function sortedNotes() {
  return [...phone.notes].sort((a, b) => b.at - a.at);
}

function noteSnippet(text) {
  return String(text).replace(/\s+/g, ' ').trim().slice(0, 42);
}

function notesHTML() {
  const notes = sortedNotes();
  return `<div class="lcd-title">Notes <small>${notes.length}</small></div>
    <div class="lcd-list">${notes.length ? notes.map((note, index) => `<button class="lcd-row${index === state.notesIndex ? ' selected' : ''}" type="button" data-action="note" data-id="${note.id}">
      <span class="row-icon">${index === state.notesIndex ? '▸' : '✎'}</span>
      <span class="row-main">${escapeHTML(noteSnippet(note.text))}<span class="row-sub">${formatWhen(note.at)}</span></span>
    </button>`).join('') : '<p class="lcd-small">No notes yet. Press New to write one.</p>'}</div>`;
}

function noteHTML() {
  const note = phone.notes.find((item) => item.id === state.noteId);
  if (!note) return '<p class="lcd-small">Note not found.</p>';
  return `<div class="lcd-title">Note <small>${formatWhen(note.at)}</small></div>
    <div class="note-text">${escapeHTML(note.text)}</div>
    ${state.noteDeleteArmed ? '<div class="lcd-small">Press Del again to delete.</div>' : ''}`;
}

function noteEditHTML() {
  const value = state.noteCompose.value;
  return `<div class="lcd-title">${state.noteId ? 'Edit note' : 'New note'} <small>${value.length}/240</small></div>
    <div class="compose-text">${escapeHTML(value)}<span class="compose-cursor"></span>${value ? '' : '<span class="lcd-small">Type with the keypad</span>'}</div>
    <div class="compose-meta"><span># ${state.noteCompose.caps ? 'ABC' : 'abc'} · 1 punct · * symbols</span><span>${value.length}/240</span></div>`;
}

function calendarHTML() {
  const cursor = parseDateKey(state.calendarCursor);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const today = formatDateKey(new Date());
  const label = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const cells = [];
  for (let blank = 0; blank < offset; blank += 1) cells.push('<span class="cal-blank"></span>');
  for (let day = 1; day <= days; day += 1) {
    const key = formatDateKey(new Date(year, month, day));
    const classes = ['cal-day'];
    if (key === state.calendarCursor) classes.push('selected');
    if (key === today) classes.push('today');
    if (eventsForDate(phone, key).length) classes.push('has-event');
    cells.push(`<button class="${classes.join(' ')}" type="button" data-action="calendar-day" data-id="${key}">${day}</button>`);
  }
  return `<div class="lcd-title">Calendar <small>${escapeHTML(label)}</small></div>
    <div class="cal-week">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => `<span>${day}</span>`).join('')}</div>
    <div class="cal-grid">${cells.join('')}</div>
    <div class="game-hint">D-pad day · OK events · Left add</div>`;
}

function calendarDayHTML() {
  const events = eventsForDate(phone, state.calendarCursor);
  return `<div class="lcd-title">${escapeHTML(formatLongDate(state.calendarCursor))} <small>${events.length}</small></div>
    <div class="lcd-list">${events.length ? events.map((event, index) => `<button class="lcd-row${index === state.calendarEventIndex ? ' selected' : ''}" type="button" data-action="calendar-event" data-id="${event.id}">
      <span class="row-icon">${index === state.calendarEventIndex ? '▸' : '◷'}</span>
      <span class="row-main">${escapeHTML(event.title)}</span>
    </button>`).join('') : '<p class="lcd-small">Nothing planned. Press Add.</p>'}</div>
    ${state.calendarDeleteArmed ? '<div class="lcd-small">Press Del again to remove the event.</div>' : ''}`;
}

function calComposeHTML() {
  const value = state.calCompose.value;
  return `<div class="lcd-title">New event <small>${escapeHTML(formatLongDate(state.calDate || state.calendarCursor))}</small></div>
    <div class="compose-text">${escapeHTML(value)}<span class="compose-cursor"></span>${value ? '' : '<span class="lcd-small">What is happening?</span>'}</div>
    <div class="compose-meta"><span># ${state.calCompose.caps ? 'ABC' : 'abc'} · 1 punct · * symbols</span><span>${value.length}/60</span></div>`;
}

function converterHTML() {
  const category = CONVERT_CATEGORIES[state.convertCategory] || CONVERT_CATEGORIES[0];
  const from = category.units[state.convertFrom] || category.units[0];
  const to = category.units[state.convertTo] || category.units[1] || category.units[0];
  const raw = state.convertInput === '' || state.convertInput === '-' ? 0 : Number(state.convertInput);
  const result = convertValue(category.id, from.id, to.id, raw);
  return `<div class="lcd-title">Converter <small>${category.name}</small></div>
    <div class="conv-value">${escapeHTML(state.convertInput || '0')} <b>${from.id}</b></div>
    <div class="conv-result">${formatConversion(result)} <b>${to.id}</b></div>
    <div class="conv-hint">◀ ▶ category · ▲ ▼ from unit · OK swap<br>* decimal · 1 ± · # clear</div>`;
}

function flashlightHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-small">SCREEN LIGHT</div>
    <div class="lcd-big" style="font-size:32px">☀</div>
    <div class="lcd-small">Press any key or End to turn off</div>
  </div>`;
}

function chargingHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-strong">CHARGING</div>
    <div class="charge-battery"><i id="chargeFill" style="width:${Math.round(phone.battery)}%"></i></div>
    <div class="lcd-big" style="font-size:26px" id="chargePercent">${Math.round(phone.battery)}%</div>
    <div class="lcd-small" id="chargeStatus">${phone.battery >= 100 ? 'FULL' : 'Cable connected'}</div>
    <div class="lcd-small">Any key to exit</div>
  </div>`;
}

function shutdownHTML() {
  return `<div class="lcd-center" style="height:100%">
    <div class="lcd-strong">GOODBYE</div>
    <div class="lcd-small">Saving your phone…</div>
  </div>`;
}

function offHTML() {
  return `<div class="off-screen"><span>·</span></div>`;
}

function bootHTML() {
  return `<div class="boot">
    <div class="boot-logo">DUMB<b>//</b>PHONE</div>
    <div class="boot-sub">CLASSIC FEATURE PHONE</div>
    <div class="boot-bar"><i></i></div>
    <div class="boot-hint">PRESS ANY KEY</div>
    <div class="lcd-small">T9 · Games · Notes · 100% offline</div>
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
        <div class="lcd-small">${phone.airplane ? '✈ Airplane mode · No signal' : 'Signal 4/4'} · Battery ${Math.round(phone.battery)}%</div>
        <div class="lcd-hint">1 Msg · 2 Names · 3 Calls · 4 Games · 5 Notes<br>6 Calc · 7 Settings · 8 Cal · 9 Conv · 0 Torch<br>Hold 1–9 for speed dial</div>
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
    case 'games': return { html: gamesHTML(), left: 'Open', center: 'Open', right: 'Back' };
    case 'snake': return { html: snakeHTML(), left: snake.over ? 'Restart' : snake.paused ? 'Start' : 'Pause', center: snake.over ? 'Restart' : snake.paused ? 'Start' : 'Pause', right: 'Back' };
    case 'tetris': return { html: tetrisHTML(), left: tetris.over ? 'Restart' : tetris.paused ? 'Start' : 'Pause', center: tetris.over ? 'Restart' : tetris.paused ? 'Start' : 'Drop', right: 'Back' };
    case 'memory': return { html: memoryHTML(), left: 'Restart', center: memoryGame.over ? 'Again' : 'Flip', right: 'Back' };
    case 'pong': return { html: pongHTML(), left: pong.over ? 'Again' : pong.paused ? 'Start' : 'Pause', center: pong.over ? 'Again' : pong.paused ? 'Start' : 'Pause', right: 'Back' };
    case 'invaders': return { html: invadersHTML(), left: invaders.over ? 'Restart' : invaders.paused ? 'Start' : 'Pause', center: invaders.over ? 'Restart' : 'Fire', right: 'Back' };
    case 'notes': return { html: notesHTML(), left: 'New', center: 'Open', right: 'Back' };
    case 'note': return { html: noteHTML(), left: 'Edit', center: state.noteDeleteArmed ? 'Sure?' : 'Del', right: 'Back' };
    case 'noteEdit': return { html: noteEditHTML(), left: 'Save', center: 'Save', right: state.noteCompose.value ? 'Del' : 'Back' };
    case 'calendar': return { html: calendarHTML(), left: 'Add', center: 'Open', right: 'Back' };
    case 'calendarDay': return { html: calendarDayHTML(), left: 'Add', center: state.calendarDeleteArmed ? 'Sure?' : 'Del', right: 'Back' };
    case 'calCompose': return { html: calComposeHTML(), left: 'Save', center: 'Save', right: state.calCompose.value ? 'Del' : 'Back' };
    case 'converter': return { html: converterHTML(), left: 'Swap', center: 'Swap', right: state.convertInput.length > 1 ? 'Del' : 'Back' };
    case 'flashlight': return { html: flashlightHTML(), left: 'Off', center: 'Off', right: 'Off' };
    case 'charging': return { html: chargingHTML(), left: 'Exit', center: 'Exit', right: 'Exit' };
    case 'shutdown': return { html: shutdownHTML(), left: '', center: '', right: '' };
    case 'off': return { html: offHTML(), left: '', center: '', right: '' };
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
  document.body.classList.toggle('torch-on', state.screen === 'flashlight');
  updateStatus();
  if (state.screen === 'thread') {
    requestAnimationFrame(() => { screenEl.scrollTop = screenEl.scrollHeight; });
  }
  if (state.screen === 'snake') drawSnake();
  if (state.screen === 'tetris') drawTetris();
  if (state.screen === 'pong') drawPong();
  if (state.screen === 'invaders') drawInvaders();
}

/* ── navigation / actions ───────────────────────────────────── */

function go(screen) {
  stopAllGameLoops();
  if (state.screen === 'charging' && screen !== 'charging') stopCharging();
  if (state.screen === 'call' && screen !== 'call') endCall(true);
  if (state.screen === 'flashlight' && screen !== 'flashlight') releaseTorch();
  state.screen = screen;
  if (screen === 'messages') state.messagesIndex = 0;
  if (screen === 'contacts') state.contactsIndex = 0;
  if (screen === 'calls') state.callsIndex = 0;
  if (screen === 'settings') state.settingsIndex = 0;
  if (screen === 'games') state.gamesIndex = 0;
  if (screen === 'notes') state.notesIndex = 0;
  if (screen === 'calendar') {
    state.calendarEventIndex = 0;
    state.calendarDeleteArmed = false;
  }
  if (screen === 'snake') enterSnake();
  if (screen === 'tetris') enterTetris();
  if (screen === 'memory') enterMemory();
  if (screen === 'pong') enterPong();
  if (screen === 'invaders') enterInvaders();
  if (screen === 'charging') startCharging();
  if (screen === 'flashlight') enterTorch();
  render();
}

function back() {
  if (state.screen === 'boot' || state.screen === 'home' || state.screen === 'off' || state.screen === 'shutdown') return;
  const from = state.screen;
  stopAllGameLoops();
  if (from === 'charging') stopCharging();
  if (from === 'flashlight') releaseTorch();
  if (from === 'pin' || from === 'menu') { state.screen = 'home'; render(); return; }
  if (from === 'about') { state.screen = 'settings'; render(); return; }
  if (from === 'call') { endCall(); return; }
  if (from === 'alarm') { stopAlarm(); return; }
  if (from === 'thread') { state.screen = 'messages'; render(); return; }
  if (from === 'compose') { state.screen = state.threadId ? 'thread' : 'messages'; render(); return; }
  if (from === 'contact') { state.screen = 'contacts'; render(); return; }
  if (from === 'snake' || from === 'tetris' || from === 'memory' || from === 'pong' || from === 'invaders') { state.screen = 'games'; render(); return; }
  if (from === 'games') { state.screen = 'menu'; render(); return; }
  if (from === 'notes') { state.screen = 'menu'; render(); return; }
  if (from === 'note') { state.noteDeleteArmed = false; state.screen = 'notes'; render(); return; }
  if (from === 'noteEdit') { state.screen = state.noteId ? 'note' : 'notes'; render(); return; }
  if (from === 'calendar') { state.screen = 'menu'; render(); return; }
  if (from === 'calendarDay') { state.calendarDeleteArmed = false; state.screen = 'calendar'; render(); return; }
  if (from === 'calCompose') { state.screen = state.calDate ? 'calendarDay' : 'calendar'; render(); return; }
  if (from === 'converter' || from === 'flashlight') { state.screen = 'menu'; render(); return; }
  if (from === 'charging') { state.charging = false; state.screen = 'settings'; render(); return; }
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
  else if (item.id === 'games') go('games');
  else if (item.id === 'notes') go('notes');
  else if (item.id === 'calendar') go('calendar');
  else if (item.id === 'converter') go('converter');
  else if (item.id === 'flashlight') go('flashlight');
  else if (item.id === 'clock') go('clock');
  else if (item.id === 'calculator') go('calculator');
  else if (item.id === 'settings') go('settings');
}

function openSelectedGame() {
  const game = GAMES[state.gamesIndex];
  if (!game) return;
  if (game.id === 'snake') go('snake');
  else if (game.id === 'tetris') go('tetris');
  else if (game.id === 'memory') go('memory');
  else if (game.id === 'pong') go('pong');
  else if (game.id === 'invaders') go('invaders');
}

function openSelectedNote() {
  const note = sortedNotes()[state.notesIndex];
  if (!note) { startNewNote(); return; }
  state.noteId = note.id;
  state.noteDeleteArmed = false;
  state.screen = 'note';
  render();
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
  if (phone.airplane) { toast('Airplane mode: no signal'); feedback(); return; }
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
  if (phone.airplane) { toast('Airplane mode: calls disabled'); feedback(); return; }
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
  if (phone.airplane) { toast('Airplane mode: no incoming calls'); return; }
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
  if (!phone.alarm.enabled || state.screen === 'alarm' || state.screen === 'off' || state.screen === 'shutdown') return;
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
  } else if (item.id === 'airplane') {
    phone.airplane = !phone.airplane;
    save();
    render();
    toast(phone.airplane ? 'Airplane mode on · no signal' : 'Airplane mode off');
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
    go('charging');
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

/* ── new apps: notes, calendar, converter, torch ────────────── */

function startNewNote() {
  state.noteId = null;
  state.noteDeleteArmed = false;
  state.noteCompose.clear();
  state.screen = 'noteEdit';
  render();
}

function editNote() {
  const note = phone.notes.find((item) => item.id === state.noteId);
  if (!note) return;
  state.noteCompose.setValue(note.text);
  state.noteDeleteArmed = false;
  state.screen = 'noteEdit';
  render();
}

function saveNote() {
  const text = state.noteCompose.value.trim();
  if (!text) { toast('Write something first'); feedback(); return; }
  if (text.length > 240) { toast('Max 240 characters'); return; }
  if (state.noteId) {
    const note = phone.notes.find((item) => item.id === state.noteId);
    if (note) {
      note.text = text;
      note.at = Date.now();
    }
  } else {
    const note = addNote(phone, text, Date.now());
    state.noteId = note.id;
  }
  save();
  state.noteDeleteArmed = false;
  state.screen = 'note';
  render();
  toast('Note saved');
}

function armDeleteNote() {
  if (!state.noteDeleteArmed) {
    state.noteDeleteArmed = true;
    render();
    toast('Press Del again to delete');
    setTimeout(() => {
      if (state.screen === 'note' && state.noteDeleteArmed) {
        state.noteDeleteArmed = false;
        render();
      }
    }, 2600);
    return;
  }
  deleteNote(phone, state.noteId);
  save();
  state.noteDeleteArmed = false;
  state.noteId = null;
  state.screen = 'notes';
  state.notesIndex = 0;
  render();
  toast('Note deleted');
}

function moveCalendar(days) {
  const date = parseDateKey(state.calendarCursor);
  date.setDate(date.getDate() + days);
  state.calendarCursor = formatDateKey(date);
  state.calendarDeleteArmed = false;
  render();
}

function openCalendarDay() {
  state.calendarEventIndex = 0;
  state.calendarDeleteArmed = false;
  state.screen = 'calendarDay';
  render();
}

function startEventCompose() {
  state.calDate = state.calendarCursor;
  state.calCompose.clear();
  state.calendarDeleteArmed = false;
  state.screen = 'calCompose';
  render();
}

function saveEvent() {
  const text = state.calCompose.value.trim();
  if (!text) { toast('Write an event first'); feedback(); return; }
  if (text.length > 60) { toast('Max 60 characters'); return; }
  const date = state.calDate || state.calendarCursor;
  addEvent(phone, date, text, Date.now());
  save();
  state.calendarCursor = date;
  state.calendarEventIndex = 0;
  state.calendarDeleteArmed = false;
  state.screen = 'calendarDay';
  render();
  toast('Event added');
}

function armDeleteEvent() {
  const events = eventsForDate(phone, state.calendarCursor);
  const event = events[state.calendarEventIndex];
  if (!event) { toast('No event selected'); return; }
  if (!state.calendarDeleteArmed) {
    state.calendarDeleteArmed = true;
    render();
    toast('Press Del again to remove');
    setTimeout(() => {
      if (state.screen === 'calendarDay' && state.calendarDeleteArmed) {
        state.calendarDeleteArmed = false;
        render();
      }
    }, 2600);
    return;
  }
  deleteEvent(phone, event.id);
  save();
  state.calendarDeleteArmed = false;
  state.calendarEventIndex = 0;
  render();
  toast('Event deleted');
}

function moveCalendarEvent(direction) {
  const events = eventsForDate(phone, state.calendarCursor);
  if (!events.length) return;
  state.calendarEventIndex = (state.calendarEventIndex + direction + events.length) % events.length;
  render();
}

function converterNavigate(horizontal, step) {
  const category = CONVERT_CATEGORIES[state.convertCategory] || CONVERT_CATEGORIES[0];
  if (horizontal) {
    state.convertCategory = cycleIndex(state.convertCategory, CONVERT_CATEGORIES.length, step);
    state.convertFrom = 0;
    state.convertTo = 1;
  } else {
    state.convertFrom = cycleIndex(state.convertFrom, category.units.length, step);
    if (state.convertFrom === state.convertTo) {
      state.convertTo = cycleIndex(state.convertTo, category.units.length, 1);
    }
  }
  render();
}

function converterSwap() {
  const from = state.convertFrom;
  state.convertFrom = state.convertTo;
  state.convertTo = from;
  render();
}

function converterPress(key) {
  if (/^\d$/.test(key)) {
    if (state.convertInput === '0' || state.convertInput === '') state.convertInput = key;
    else if (state.convertInput.length < 12) state.convertInput += key;
  } else if (key === '*') {
    if (!state.convertInput.includes('.')) {
      state.convertInput = state.convertInput === '' ? '0.' : state.convertInput + '.';
    }
  } else if (key === '1') {
    state.convertInput = state.convertInput.startsWith('-') ? state.convertInput.slice(1) : '-' + state.convertInput;
  } else if (key === '#') {
    state.convertInput = '0';
  }
  render();
}

function converterBackspace() {
  if (state.convertInput.length > 1) {
    state.convertInput = state.convertInput.slice(0, -1);
    if (state.convertInput === '-' || state.convertInput === '') state.convertInput = '0';
    render();
  } else {
    go('menu');
  }
}

function assignSpeedDial(key) {
  const contact = selectedContact();
  if (!contact) return;
  if (phone.speedDial[key] === contact.id) {
    delete phone.speedDial[key];
    toast('Speed dial ' + key + ' cleared');
  } else {
    phone.speedDial[key] = contact.id;
    toast('Speed dial ' + key + ' → ' + contact.name);
  }
  save();
  render();
}

function callSpeedDial(key) {
  const contactId = phone.speedDial[key];
  if (!contactId) {
    toast('Speed dial ' + key + ' empty · assign in Contacts');
    return;
  }
  callContact(contactId);
}

/* ── charging / power / torch ───────────────────────────────── */

function startCharging() {
  state.charging = true;
  phone.lastBatteryAt = Date.now();
  if (chargeTimer) clearInterval(chargeTimer);
  chargeTimer = setInterval(() => {
    if (state.screen !== 'charging') { stopCharging(); return; }
    if (phone.battery >= 100) { stopCharging(); updateStatus(); return; }
    phone.battery = Math.min(100, phone.battery + 8);
    save();
    const fill = $('chargeFill');
    if (fill) fill.style.width = Math.round(phone.battery) + '%';
    const percent = $('chargePercent');
    if (percent) percent.textContent = Math.round(phone.battery) + '%';
    const status = $('chargeStatus');
    if (status) status.textContent = phone.battery >= 100 ? 'FULL' : 'Cable connected';
    updateStatus();
    if (phone.battery >= 100) {
      stopCharging();
      updateStatus();
      toast('Battery full');
    }
  }, 260);
  toast('Charging…');
}

function stopCharging() {
  if (chargeTimer) clearInterval(chargeTimer);
  chargeTimer = null;
  state.charging = false;
}

function shutdownPhone() {
  if (state.screen !== 'home') return;
  stopRing();
  stopAllGameLoops();
  state.screen = 'shutdown';
  render();
  tone(520, 0.12, 'sine', 0.018);
  tone(330, 0.2, 'sine', 0.018, 0.14);
  clearTimeout(shutdownTimer);
  shutdownTimer = setTimeout(() => {
    if (state.screen === 'shutdown') {
      state.screen = 'off';
      render();
    }
  }, 950);
}

let wakeLock = null;

async function enterTorch() {
  document.body.classList.add('torch-on');
  try {
    if ('wakeLock' in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request('screen');
  } catch (error) {
    wakeLock = null;
  }
}

function releaseTorch() {
  document.body.classList.remove('torch-on');
  try {
    if (wakeLock) wakeLock.release();
  } catch (error) { /* ignore */ }
  wakeLock = null;
}

function exitTorch() {
  releaseTorch();
  go('menu');
}

/* ── games ──────────────────────────────────────────────────── */

function stopAllGameLoops() {
  if (snakeTimer) clearInterval(snakeTimer);
  snakeTimer = null;
  if (tetrisTimer) clearTimeout(tetrisTimer);
  tetrisTimer = null;
  if (pongTimer) clearInterval(pongTimer);
  pongTimer = null;
  if (invadersTimer) clearInterval(invadersTimer);
  invadersTimer = null;
  if (memoryTimer) clearTimeout(memoryTimer);
  memoryTimer = null;
}

function enterTetris() {
  stopAllGameLoops();
  tetris = new TetrisGame();
  toast('Tetris · OK to start');
}

function finishTetris() {
  stopAllGameLoops();
  if (tetris.score > phone.tetrisBest) {
    phone.tetrisBest = tetris.score;
    save();
    toast('New Tetris best: ' + tetris.score);
  }
  if (state.screen === 'tetris') render();
}

function updateTetrisHud() {
  const score = $('tetrisScore');
  if (score) score.textContent = 'Score ' + tetris.score;
  const lines = $('tetrisLines');
  if (lines) lines.textContent = 'Lines ' + tetris.lines;
  const level = $('tetrisLevel');
  if (level) level.textContent = 'L' + tetris.level;
}

function startTetrisLoop() {
  if (tetrisTimer) clearTimeout(tetrisTimer);
  const step = () => {
    if (state.screen !== 'tetris' || tetris.paused || tetris.over) return;
    const result = tetris.tick();
    if (result.event === 'clear') {
      tone(880, 0.08, 'square', 0.03);
      tone(1180, 0.08, 'square', 0.025, 0.07);
    }
    updateTetrisHud();
    drawTetris();
    if (tetris.over) { finishTetris(); return; }
    tetrisTimer = setTimeout(step, tetris.dropInterval());
  };
  tetrisTimer = setTimeout(step, tetris.dropInterval());
}

function tetrisAction(action) {
  if (state.screen !== 'tetris') return;
  if (tetris.over) {
    if (action === 'ok') { enterTetris(); render(); }
    return;
  }
  if (tetris.paused) {
    if (action === 'ok') {
      tetris.paused = false;
      startTetrisLoop();
      render();
    }
    return;
  }
  if (action === 'left') tetris.move(-1);
  else if (action === 'right') tetris.move(1);
  else if (action === 'rotate') tetris.rotate(1);
  else if (action === 'down') tetris.softDrop();
  else if (action === 'drop') {
    const result = tetris.hardDrop();
    if (result.lines) {
      tone(660, 0.07, 'square', 0.03);
      tone(990, 0.09, 'square', 0.025, 0.06);
    }
  }
  updateTetrisHud();
  drawTetris();
  if (tetris.over) finishTetris();
}

function enterMemory() {
  stopAllGameLoops();
  memoryGame = new MemoryGame({ pairs: 8 });
  state.memoryCursor = 0;
  toast('Memory · OK to flip');
}

function flipMemory(index) {
  if (state.screen !== 'memory' || memoryGame.over) return;
  const result = memoryGame.flip(index);
  if (result.status === 'blocked') return;
  if (result.status === 'match') {
    tone(760, 0.06, 'triangle', 0.03);
    if (result.multiplier > 1) tone(1040, 0.07, 'triangle', 0.025, 0.06);
  } else if (result.status === 'miss') {
    tone(220, 0.08, 'sawtooth', 0.025);
    if (memoryTimer) clearTimeout(memoryTimer);
    memoryTimer = setTimeout(() => {
      memoryGame.resolveMismatch();
      if (state.screen === 'memory') render();
    }, 720);
  }
  if (memoryGame.over) {
    if (!phone.memoryBest || memoryGame.moves < phone.memoryBest) {
      phone.memoryBest = memoryGame.moves;
      save();
      toast('New Memory best: ' + memoryGame.moves + ' moves');
    }
  }
  render();
}

function moveMemory(dx, dy) {
  const total = memoryGame.cards.length;
  if (!total) return;
  const columns = memoryGame.columns;
  let next = state.memoryCursor + dx + dy * columns;
  next = ((next % total) + total) % total;
  state.memoryCursor = next;
  render();
}

function enterPong() {
  stopAllGameLoops();
  pong = new PongGame();
  toast('Pong · OK to serve');
}

function startPongLoop() {
  if (pongTimer) clearInterval(pongTimer);
  pongTimer = setInterval(() => {
    if (state.screen !== 'pong' || pong.paused || pong.over) return;
    const result = pong.step();
    if (result.event === 'point') {
      tone(result.who === 'player' ? 880 : 200, 0.09, 'square', 0.03);
    }
    const score = $('pongScore');
    if (score) score.textContent = 'You ' + pong.score.player + ' · CPU ' + pong.score.cpu;
    drawPong();
    if (pong.over) {
      if (pong.winner === 'player') {
        phone.pongBest = (phone.pongBest || 0) + 1;
        save();
        toast('You win · ' + pong.score.player + '—' + pong.score.cpu);
      } else {
        toast('CPU wins · ' + pong.score.cpu + '—' + pong.score.player);
      }
      stopAllGameLoops();
      render();
    }
  }, 28);
}

function togglePong() {
  if (pong.over) { enterPong(); render(); return; }
  pong.paused = !pong.paused;
  if (pong.paused) stopAllGameLoops();
  else startPongLoop();
  render();
}

function movePong(direction) {
  if (pong.paused || pong.over) return;
  pong.movePlayer(direction * 4);
  drawPong();
}

function enterInvaders() {
  stopAllGameLoops();
  invaders = new InvadersGame();
  toast('Invaders · OK to start');
}

function startInvadersLoop() {
  if (invadersTimer) clearInterval(invadersTimer);
  invadersTimer = setInterval(() => {
    if (state.screen !== 'invaders' || invaders.paused || invaders.over) return;
    const result = invaders.step();
    if (result.event === 'wave') toast('Wave ' + result.wave);
    if (invaders.lastEvent === 'hit') {
      invaders.lastEvent = '';
      tone(160, 0.1, 'sawtooth', 0.03);
    }
    if (result.event === 'over') {
      if (invaders.score > phone.invadersBest) {
        phone.invadersBest = invaders.score;
        save();
        toast('New Invaders best: ' + invaders.score);
      }
      stopAllGameLoops();
      render();
      return;
    }
    const score = $('invadersScore');
    if (score) score.textContent = 'Score ' + invaders.score;
    const lives = $('invadersLives');
    if (lives) lives.textContent = 'Lives ' + invaders.lives;
    const wave = $('invadersWave');
    if (wave) wave.textContent = 'Wave ' + invaders.wave;
    drawInvaders();
  }, 55);
}

function toggleInvaders() {
  if (invaders.over) { enterInvaders(); render(); return; }
  invaders.paused = !invaders.paused;
  if (invaders.paused) stopAllGameLoops();
  else startInvadersLoop();
  render();
}

function shootInvaders() {
  if (invaders.over) { enterInvaders(); render(); return; }
  if (invaders.paused) {
    invaders.paused = false;
    startInvadersLoop();
    render();
    return;
  }
  if (invaders.shoot()) {
    tone(1200, 0.045, 'square', 0.025);
    drawInvaders();
  }
}

function moveInvaders(direction) {
  if (invaders.paused || invaders.over) return;
  invaders.movePlayer(direction);
  drawInvaders();
}

/* ── LCD game renderers ─────────────────────────────────────── */

function lcdColors() {
  const style = getComputedStyle(document.documentElement);
  return {
    bg: style.getPropertyValue('--lcd-bg').trim() || '#b8c98c',
    ink: style.getPropertyValue('--lcd-ink').trim() || '#1c2a12',
    line: style.getPropertyValue('--lcd-line').trim() || 'rgba(0,0,0,.2)'
  };
}

function drawTetris() {
  const canvas = $('tetrisCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { bg, ink, line } = lcdColors();
  const cell = canvas.width / TETRIS_COLS;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let x = 0; x <= TETRIS_COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * cell, 0);
    ctx.lineTo(x * cell, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= TETRIS_ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * cell);
    ctx.lineTo(canvas.width, y * cell);
    ctx.stroke();
  }
  const paint = (x, y, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    ctx.globalAlpha = 1;
  };
  tetris.board.forEach((row, y) => row.forEach((value, x) => {
    if (value) paint(x, y, 0.72);
  }));
  if (tetris.current && !tetris.over) {
    const ghost = tetris.ghostY();
    if (ghost !== tetris.current.y) {
      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = ink;
      tetris.current.matrix.forEach((row, y) => row.forEach((value, x) => {
        if (value) ctx.strokeRect((tetris.current.x + x) * cell + 2, (ghost + y) * cell + 2, cell - 4, cell - 4);
      }));
      ctx.globalAlpha = 1;
    }
    tetris.current.matrix.forEach((row, y) => row.forEach((value, x) => {
      if (value) paint(tetris.current.x + x, tetris.current.y + y);
    }));
  }
}

function drawPong() {
  const canvas = $('pongCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { bg, ink, line } = lcdColors();
  const scale = canvas.width / pong.width;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = line;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, 0);
  ctx.lineTo(canvas.width / 2, canvas.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ink;
  ctx.fillRect(pong.paddleX * scale, pong.player.y * scale, pong.paddleW * scale, pong.paddleH * scale);
  ctx.fillRect((pong.width - pong.paddleX - pong.paddleW) * scale, pong.cpu.y * scale, pong.paddleW * scale, pong.paddleH * scale);
  ctx.fillRect((pong.ball.x - 1.5) * scale, (pong.ball.y - 1.5) * scale, 3 * scale, 3 * scale);
}

function drawInvaders() {
  const canvas = $('invadersCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { bg, ink, line } = lcdColors();
  const scale = canvas.width / invaders.width;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = line;
  ctx.beginPath();
  ctx.moveTo(0, (invaders.player.y + 8) * scale);
  ctx.lineTo(canvas.width, (invaders.player.y + 8) * scale);
  ctx.stroke();
  ctx.fillStyle = ink;
  invaders.aliens.forEach((alien) => {
    if (!alien.alive) return;
    const x = alien.x * scale;
    const y = alien.y * scale;
    const w = alien.w * scale;
    const h = alien.h * scale;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(x + w * 0.16, y + h * 0.22, w * 0.16, h * 0.22);
    ctx.fillRect(x + w * 0.68, y + h * 0.22, w * 0.16, h * 0.22);
    ctx.fillStyle = ink;
  });
  ctx.beginPath();
  ctx.moveTo(invaders.player.x * scale, invaders.player.y * scale);
  ctx.lineTo((invaders.player.x - invaders.player.w / 2) * scale, (invaders.player.y + invaders.player.h) * scale);
  ctx.lineTo((invaders.player.x + invaders.player.w / 2) * scale, (invaders.player.y + invaders.player.h) * scale);
  ctx.closePath();
  ctx.fill();
  invaders.bullets.forEach((bullet) => {
    ctx.fillRect((bullet.x - 0.5) * scale, bullet.y * scale, scale, 3 * scale);
  });
  invaders.alienBullets.forEach((bullet) => {
    ctx.fillRect((bullet.x - 0.5) * scale, bullet.y * scale, scale, 3 * scale);
  });
}



function powerOn() {
  clearTimeout(shutdownTimer);
  shutdownTimer = null;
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
  if (state.screen === 'boot' || state.screen === 'off') { powerOn(); return; }
  if (state.screen === 'shutdown') return;
  if (state.screen === 'flashlight') { exitTorch(); return; }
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
  if (state.screen === 'noteEdit') {
    state.noteCompose.press(key, Date.now());
    if (state.noteCompose.value.length > 240) {
      state.noteCompose.backspace();
      toast('Note is full');
    }
    render();
    return;
  }
  if (state.screen === 'calCompose') {
    state.calCompose.press(key, Date.now());
    if (state.calCompose.value.length > 60) {
      state.calCompose.backspace();
      toast('Event name is full');
    }
    render();
    return;
  }
  if (state.screen === 'calculator') {
    calcPress(key);
    return;
  }
  if (state.screen === 'converter') {
    converterPress(key);
    return;
  }
  if (state.screen === 'contacts') {
    if (/^[1-9]$/.test(key)) assignSpeedDial(key);
    return;
  }
  if (state.screen === 'memory') {
    const index = Number(key) - 1;
    if (index >= 0 && index < memoryGame.cards.length) {
      state.memoryCursor = index;
      flipMemory(index);
    }
    return;
  }
  if (state.screen === 'home') {
    const quick = {
      1: 'messages', 2: 'contacts', 3: 'calls', 4: 'games', 5: 'notes',
      6: 'calculator', 7: 'settings', 8: 'calendar', 9: 'converter', 0: 'flashlight'
    }[key];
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
  if (state.screen === 'games') {
    const index = Number(key) - 1;
    if (index >= 0 && index < GAMES.length) {
      state.gamesIndex = index;
      openSelectedGame();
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
  if (state.screen !== 'boot' && state.screen !== 'off') feedback();
  switch (state.screen) {
    case 'boot': powerOn(); break;
    case 'off': powerOn(); break;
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
    case 'games': openSelectedGame(); break;
    case 'snake': toggleSnake(); break;
    case 'tetris':
      if (tetris.over) { enterTetris(); render(); }
      else if (tetris.paused) { tetris.paused = false; startTetrisLoop(); render(); }
      else { tetris.paused = true; stopAllGameLoops(); render(); }
      break;
    case 'memory': enterMemory(); render(); break;
    case 'pong': togglePong(); break;
    case 'invaders': toggleInvaders(); break;
    case 'notes': startNewNote(); break;
    case 'note': editNote(); break;
    case 'noteEdit': saveNote(); break;
    case 'calendar': startEventCompose(); break;
    case 'calendarDay': startEventCompose(); break;
    case 'calCompose': saveEvent(); break;
    case 'converter': converterSwap(); break;
    case 'flashlight': exitTorch(); break;
    case 'charging': stopCharging(); state.screen = 'settings'; render(); break;
    case 'shutdown': break;
    case 'clock': toggleAlarm(); break;
    case 'calculator': equalsCalc(); break;
    case 'settings': changeSetting(state.settingsIndex); break;
    case 'about': state.screen = 'settings'; render(); break;
    case 'alarm': stopAlarm(); break;
    default: break;
  }
}

function softRight() {
  if (state.screen !== 'boot' && state.screen !== 'off') feedback();
  if (state.screen === 'compose') {
    if (state.compose.value) { state.compose.backspace(); render(); }
    else { state.screen = state.threadId ? 'thread' : 'messages'; render(); }
    return;
  }
  if (state.screen === 'noteEdit') {
    if (state.noteCompose.value) { state.noteCompose.backspace(); render(); }
    else back();
    return;
  }
  if (state.screen === 'calCompose') {
    if (state.calCompose.value) { state.calCompose.backspace(); render(); }
    else back();
    return;
  }
  if (state.screen === 'converter') { converterBackspace(); return; }
  if (state.screen === 'calculator') { clearCalc(); return; }
  if (state.screen === 'flashlight') { exitTorch(); return; }
  if (state.screen === 'off') { powerOn(); return; }
  if (state.screen === 'home') { go('contacts'); return; }
  back();
}

function center() {
  if (state.screen !== 'boot' && state.screen !== 'off') feedback();
  switch (state.screen) {
    case 'boot': powerOn(); break;
    case 'off': powerOn(); break;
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
    case 'games': openSelectedGame(); break;
    case 'snake': toggleSnake(); break;
    case 'tetris': tetrisAction('ok'); break;
    case 'memory':
      if (memoryGame.over) { enterMemory(); render(); }
      else flipMemory(state.memoryCursor);
      break;
    case 'pong': togglePong(); break;
    case 'invaders': shootInvaders(); break;
    case 'notes': openSelectedNote(); break;
    case 'note': armDeleteNote(); break;
    case 'noteEdit': saveNote(); break;
    case 'calendar': openCalendarDay(); break;
    case 'calendarDay': armDeleteEvent(); break;
    case 'calCompose': saveEvent(); break;
    case 'converter': converterSwap(); break;
    case 'flashlight': exitTorch(); break;
    case 'charging': stopCharging(); state.screen = 'settings'; render(); break;
    case 'shutdown': break;
    case 'clock': toggleAlarm(); break;
    case 'calculator': equalsCalc(); break;
    case 'settings': changeSetting(state.settingsIndex); break;
    case 'about': state.screen = 'settings'; render(); break;
    case 'alarm': stopAlarm(); break;
    default: break;
  }
}

function navigate(direction) {
  if (state.screen === 'off') { powerOn(); return; }
  if (state.screen === 'shutdown') return;
  if (state.screen === 'flashlight') { exitTorch(); return; }
  if (state.screen !== 'boot') feedback();
  if (state.screen === 'snake') {
    if (direction === 'up' || direction === 'down' || direction === 'left' || direction === 'right') snakeDirection(direction);
    return;
  }
  if (state.screen === 'tetris') {
    if (!tetris.paused && !tetris.over) {
      if (direction === 'left') tetrisAction('left');
      else if (direction === 'right') tetrisAction('right');
      else if (direction === 'up') tetrisAction('rotate');
      else if (direction === 'down') tetrisAction('down');
    }
    return;
  }
  if (state.screen === 'memory') {
    if (direction === 'left') moveMemory(-1, 0);
    else if (direction === 'right') moveMemory(1, 0);
    else if (direction === 'up') moveMemory(0, -1);
    else moveMemory(0, 1);
    return;
  }
  if (state.screen === 'pong') {
    if (direction === 'up') movePong(-1);
    else if (direction === 'down') movePong(1);
    return;
  }
  if (state.screen === 'invaders') {
    if (direction === 'left') moveInvaders(-1);
    else if (direction === 'right') moveInvaders(1);
    return;
  }
  if (state.screen === 'converter') {
    if (direction === 'left') converterNavigate(true, -1);
    else if (direction === 'right') converterNavigate(true, 1);
    else if (direction === 'up') converterNavigate(false, 1);
    else converterNavigate(false, -1);
    return;
  }
  if (state.screen === 'calendar') {
    if (direction === 'left') moveCalendar(-1);
    else if (direction === 'right') moveCalendar(1);
    else if (direction === 'up') moveCalendar(-7);
    else moveCalendar(7);
    return;
  }
  if (state.screen === 'calendarDay') {
    if (direction === 'up') moveCalendarEvent(-1);
    else if (direction === 'down') moveCalendarEvent(1);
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
  if (state.screen === 'note' || state.screen === 'noteEdit' || state.screen === 'calCompose') {
    screenEl.scrollTop += direction === 'up' ? -30 : 30;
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
    settings: [state, 'settingsIndex', settingsItems().length],
    games: [state, 'gamesIndex', GAMES.length],
    notes: [state, 'notesIndex', phone.notes.length]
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
    button.addEventListener('click', () => {
      if (speedDialFired) { speedDialFired = false; return; }
      pressNumeric(button.dataset.key);
    });
    button.addEventListener('pointerdown', () => {
      if (state.screen !== 'home' || !/^[1-9]$/.test(button.dataset.key)) return;
      if (speedDialTimer) clearTimeout(speedDialTimer);
      speedDialFired = false;
      speedDialTimer = setTimeout(() => {
        speedDialFired = true;
        speedDialTimer = null;
        callSpeedDial(button.dataset.key);
      }, 650);
    });
    const cancel = () => {
      if (speedDialTimer) clearTimeout(speedDialTimer);
      speedDialTimer = null;
      if (speedDialFired) setTimeout(() => { speedDialFired = false; }, 350);
    };
    button.addEventListener('pointerup', cancel);
    button.addEventListener('pointerleave', cancel);
    button.addEventListener('pointercancel', cancel);
  });
  $('btnSoftLeft').addEventListener('click', softLeft);
  $('btnSoftRight').addEventListener('click', softRight);
  $('btnCenter').addEventListener('click', center);
  $('btnUp').addEventListener('click', () => navigate('up'));
  $('btnDown').addEventListener('click', () => navigate('down'));
  $('btnLeft').addEventListener('click', () => navigate('left'));
  $('btnRight').addEventListener('click', () => navigate('right'));
  const torchOff = $('torchOff');
  if (torchOff) torchOff.addEventListener('click', () => { if (state.screen === 'flashlight') exitTorch(); });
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
    else if (state.screen === 'off') powerOn();
    else if (state.screen === 'home') shutdownPhone();
    else if (state.screen === 'flashlight') exitTorch();
    else if (state.screen === 'charging') { stopCharging(); state.screen = 'settings'; render(); }
    else if (state.screen === 'shutdown') { /* wait for the fade */ }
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
    } else if (action === 'game') {
      const index = GAMES.findIndex((game) => game.id === id);
      if (index >= 0) { state.gamesIndex = index; openSelectedGame(); }
    } else if (action === 'thread') {
      openThread(id);
    } else if (action === 'contact') {
      openContact(id);
    } else if (action === 'call-row') {
      const call = phone.calls.find((item) => item.id === id);
      if (call) callContact(call.contactId);
    } else if (action === 'note') {
      const notes = sortedNotes();
      const index = notes.findIndex((note) => note.id === id);
      if (index >= 0) { state.notesIndex = index; openSelectedNote(); }
    } else if (action === 'memory-card') {
      state.memoryCursor = Number(id);
      flipMemory(Number(id));
    } else if (action === 'calendar-day') {
      state.calendarCursor = id;
      state.calendarDeleteArmed = false;
      render();
    } else if (action === 'calendar-event') {
      const events = eventsForDate(phone, state.calendarCursor);
      const index = events.findIndex((item) => item.id === id);
      if (index >= 0) {
        state.calendarEventIndex = index;
        state.calendarDeleteArmed = false;
        render();
      }
    } else if (action === 'setting') {
      state.settingsIndex = Number(id);
      changeSetting(Number(id));
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.target && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (state.screen === 'off') { event.preventDefault(); powerOn(); return; }
    if (state.screen === 'shutdown') { event.preventDefault(); return; }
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
  if (state.screen === 'off' || state.screen === 'shutdown') return;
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
