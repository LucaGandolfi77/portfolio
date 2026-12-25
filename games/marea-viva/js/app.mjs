import { bindAuto } from './autoplay.mjs';
import { motionClock } from './motion.mjs';
const clock = motionClock();
import { scene } from './scenes.mjs';
import * as E from './engine.mjs';
import { STRINGS } from './i18n.mjs';
import { rulesHtml } from './rules.mjs';

const $ = (id) => document.getElementById(id);
const KEY = 'marea-viva:v1';
const ACTIVE_KEY = 'marea-viva:active';
const board = $('board');
const world = scene('marea-viva',board);

// ── saved state ──
const state = { credits: E.START_CREDITS, bet: E.BETS[0], lang: navigator.language?.startsWith('it') ? 'it' : 'en', sound: true, seen: false };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  if (Number.isFinite(saved.credits) && saved.credits >= 0) state.credits = saved.credits;
  if (E.BETS.includes(saved.bet)) state.bet = saved.bet;
  if (STRINGS[saved.lang]) state.lang = saved.lang;
  state.sound = saved.sound !== false;
  state.seen = saved.seen === true;
} catch { /* storage blocked or damaged: play with defaults */ }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

const secure = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

let busy = false;
let fast = false;
let shownCredits = state.credits;
let shownWin = 0;
let grid = E.newGrid(secure);
let statusKey = ['ready', {}];

const t = () => STRINGS[state.lang];
const fmt = (n) => n.toLocaleString(state.lang, { useGrouping: 'always' });
const text = (key, vars = {}) => t()[key].replace(/\{(\w+)\}/g, (_, k) => (typeof vars[k] === 'number' ? fmt(vars[k]) : vars[k]));
function say(key, vars = {}) { statusKey = [key, vars]; $('status').textContent = text(key, vars); }

// ── sound: tiny synthesized bubbles ──
let audio;
function tone(from, to, seconds = 0.12, volume = 0.08, delay = 0) {
  if (!state.sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const at = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + seconds);
  } catch { /* no audio available */ }
}

// ── board ──
const nodes = new Map();
const place = (node, index, rowShift = 0) => {
  node.style.transform = `translate(${(index % E.SIZE) * 100}%, ${(Math.floor(index / E.SIZE) + rowShift) * 100}%)`;
};
function dress(node, cell) {
  node.className = `cell g${cell.size - 1}`;
  node.dataset.kind = cell.kind;
  node.querySelector('b')?.remove();
  if (cell.size > 1) node.appendChild(document.createElement('b')).textContent = `×${cell.size}`;
}
function draw(cells, drop = false) {
  const alive = new Set(cells.map((c) => c.id));
  for (const [id, node] of nodes) if (!alive.has(id)) { node.remove(); nodes.delete(id); }
  const incoming = Array(E.SIZE).fill(0);
  cells.forEach((c, i) => { if (!nodes.has(c.id)) incoming[i % E.SIZE]++; });
  const fresh = [];
  cells.forEach((cell, i) => {
    let node = nodes.get(cell.id);
    if (!node) {
      node = document.createElement('div');
      const img = node.appendChild(document.createElement('img'));
      img.src = `assets/${cell.kind}.webp`;
      img.alt = '';
      nodes.set(cell.id, node);
      board.appendChild(node);
      dress(node, cell);
      place(node, i, drop ? -(drop === 'all' ? E.SIZE : incoming[i % E.SIZE]) : 0);
      if (drop) fresh.push([node, i]);
    } else {
      dress(node, cell);
      place(node, i);
    }
  });
  if (fresh.length) {
    void board.offsetHeight; // commit the starting position before animating
    for (const [node, i] of fresh) place(node, i);
  }
  const count = {};
  for (const c of cells) count[c.kind] = (count[c.kind] || 0) + 1;
  board.setAttribute('aria-label', text('board', { list: Object.entries(count).map(([k, v]) => `${t().names[k]} ${v}`).join(', ') }));
}

const wait = clock.wait;
async function banner(message) {
  $('banner').textContent = message;
  $('banner').hidden = false;
  if (!fast) world.cue(true);
  [440, 554, 659, 880].forEach((f, i) => tone(f, f, 0.18, 0.07, i * 0.11));
  await wait(1500);
  $('banner').hidden = true;
}

function meters(multiplier) {
  $('credits').textContent = fmt(shownCredits);
  $('win').textContent = fmt(shownWin);
  $('bet').textContent = fmt(state.bet);
  if (multiplier) $('mult').textContent = `×${multiplier}`;
}

const refreshAuto = bindAuto(spin, () => !busy && state.credits >= state.bet);

function controls() {
  refreshAuto();
  const i = E.BETS.indexOf(state.bet);
  $('betDown').disabled = busy || i === 0;
  $('betUp').disabled = busy || i === E.BETS.length - 1;
  $('spin').disabled = busy || state.credits < state.bet;
  // Out of credits: the refill button takes the spin button's place.
  $('refill').hidden = busy || state.credits >= state.bet;
  $('spin').hidden = !$('refill').hidden;
  $('lang').disabled = busy;
  const canLeave = !busy && state.credits < E.BETS[0];
  $('lobby-back').setAttribute('aria-disabled', String(!canLeave));
  $('lobby-back').title = canLeave ? 'Torna alla sala slot' : 'Termina i crediti per cambiare macchina';
  try {
    if (canLeave) {
      if (localStorage.getItem(ACTIVE_KEY) === 'marea-viva') localStorage.removeItem(ACTIVE_KEY);
    } else localStorage.setItem(ACTIVE_KEY, 'marea-viva');
  } catch { /* The original slot remains playable without persistent session locking. */ }
}

// Plays back one already decided spin. `limit` is what may still be paid (bet-100 units).
async function animate(spin, startMultiplier, limit) {
  const scale = state.bet / 100;
  let paid = 0;
  meters(startMultiplier);
  grid = spin.first;
  draw(grid, 'all');
  tone(300, 150, 0.18);
  await wait(420);
  for (const [k, s] of spin.steps.entries()) {
    const winners = new Set(s.clusters.flatMap((c) => c.cells.map((i) => grid[i].id)));
    for (const id of winners) nodes.get(id).classList.add('hit');
    if (!fast) for (const id of [...winners].slice(0,4)) world.spray(nodes.get(id),8);
    const add = Math.min(s.win, limit - paid);
    paid += add;
    shownWin += add * scale;
    meters(s.multiplier);
    say('cascade', { k: k + 1, n: add * scale });
    tone(420 + k * 90, 900 + k * 140, 0.16);
    await wait(520);
    for (const id of s.removedIds) { nodes.get(id).classList.remove('hit'); nodes.get(id).classList.add('gone'); }
    if (s.pearls) tone(1200, 1900, 0.2, 0.06, 0.05);
    await wait(240);
    grid = s.grid;
    draw(grid, true);
    await wait(420);
  }
}

async function spin() {
  if (busy || state.credits < state.bet) return;
  busy = true;
  clock.begin();
  world.clear();
  world.cue();
  board.classList.remove("skipped");
  fast = false;
  try {
  const bet = state.bet;
  const round = E.playRound(secure, { record: true });
  const total = (round.total * bet) / 100;
  // The outcome is settled and saved at once: closing the app mid-animation loses nothing.
  shownCredits = state.credits - bet;
  state.credits = shownCredits + total;
  persist();
  shownWin = 0;
  controls();
  const cap = E.MAX_WIN_X * 100;
  await animate(round.base, 1, cap);
  if (round.free.length) {
    const first = E.FREE_SPINS;
    say('tideStart', { n: first });
    await banner(text('tideStart', { n: first }));
    let multiplier = E.FREE_START_MULT;
    let soFar = Math.min(round.base.win, cap);
    let left = first;
    for (const free of round.free) {

      left--;
      say('tideSpin', { n: left });
      await animate(free, multiplier, cap - soFar);
      soFar += free.paid;
      multiplier = free.multiplier;
      left = free.left;
      if (free.extra) await banner(text('tideMore', { n: free.extra }));
      await wait(250);
    }
  }
  shownWin = total;
  shownCredits = state.credits;
  meters();
  if (round.total >= cap) say('cap');
  else if (round.free.length) say('tideEnd', { n: total });
  else if (total) say('won', { n: total });
  else say('noWin');
  } finally {
    busy = false;
    controls();
  }
}

function localize() {
  document.documentElement.lang = state.lang;
  refreshAuto();
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t()[el.dataset.i18n];
  for (const el of document.querySelectorAll('[data-i18n-label]')) {
    el.setAttribute('aria-label', t()[el.dataset.i18nLabel]);
    el.title = t()[el.dataset.i18nLabel];
  }
  $('lang').textContent = state.lang === 'it' ? 'EN' : 'IT';
  $('sound').classList.toggle('off', !state.sound);
  $('sound').setAttribute('aria-pressed', String(state.sound));
  say(...statusKey);
  meters();
  draw(grid);
}

function stepBet(delta) {
  const next = E.BETS[E.BETS.indexOf(state.bet) + delta];
  if (!next || busy) return;
  state.bet = next;
  persist();
  meters();
  controls();
  say(state.credits < next ? 'poor' : 'ready');
}

$('spin').addEventListener('click', spin);
$('lobby-back').addEventListener('click', (event) => {
  if ($('lobby-back').getAttribute('aria-disabled') === 'true') event.preventDefault();
});
history.pushState({ slotSession: true }, '', location.href);
window.addEventListener('popstate', () => {
  if (!busy && state.credits < E.BETS[0]) location.href = 'index.html';
  else {
    history.pushState({ slotSession: true }, '', location.href);
    say('poor');
  }
});
$('betDown').addEventListener('click', () => stepBet(-1));
$('betUp').addEventListener('click', () => stepBet(1));
board.addEventListener('click', () => { if (busy) { fast = true; clock.skip(); world.clear(); board.classList.add("skipped"); } });
$('lang').addEventListener('click', () => { state.lang = state.lang === 'it' ? 'en' : 'it'; persist(); localize(); });
$('sound').addEventListener('click', () => { state.sound = !state.sound; persist(); localize(); tone(500, 800); });
$('help').addEventListener('click', () => {
  $('rulesBody').innerHTML = rulesHtml(state.lang, t(), state.bet);
  $('rules').showModal();
  $('rules').scrollTop = 0;
});
$('refill').addEventListener('click', () => {
  state.credits = shownCredits = E.START_CREDITS;
  persist();
  meters();
  controls();
  say('ready');
});
$('welcome').addEventListener('close', () => { state.seen = true; persist(); });

localize();
controls();
if (state.credits < state.bet) say('poor');
if (!state.seen) $('welcome').showModal();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
