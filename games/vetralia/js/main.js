/* Vetralia — avvio, ciclo di gioco, interfaccia. */

import { HEROES, HERO_IDS, LEVEL_IDS, RULES, SPRING, STEP } from './config.js';
import { createMatch, step, NO_INPUT } from './sim.js';
import { commands } from './ai.js';
import { BASES } from './map.js';
import { createRenderer, TEAM } from './render.js';
import { createInput } from './input.js';
import * as audio from './audio.js';
import { load, save } from './store.js';
import { T, setLang, translate } from './i18n.js';

const $ = (s) => document.querySelector(s);
const prefs = load();
const coarse = matchMedia('(pointer: coarse)').matches;
let R = null, input = null, match = null, player = null;
let screen = 'loading', running = false, acc = 0, lastT = 0, endT = 0, hold = NO_INPUT, frozen = 0;
let lesson = 0, lessonT = 0, portraits = {}, cameFrom = 'title', crankT = 0, wasReady = false, noticeT = 0, clockShown = '';

/* ---------- Schermate ---------- */

const SHEETS = ['title', 'choose', 'options', 'paused', 'result'];
function show(name) {
  screen = name; document.body.dataset.screen = name;
  for (const s of SHEETS) $('#' + s).hidden = s !== name;
  $('#game').hidden = !(name === 'play' || name === 'paused' || (name === 'options' && cameFrom === 'paused'));
  running = name === 'play';
  if (name !== 'play') { input?.reset(); if (!coarse) $(`#${name} .brass`)?.focus({ preventScroll: true }); }
}

function applyPrefs() {
  setLang(prefs.lang); translate(document);
  document.body.classList.toggle('lefty', prefs.lefty);
  document.body.classList.toggle('reduce', prefs.reduce);
  audio.setAudio({ sound: prefs.sound, music: prefs.music });
  $('#btn-pause').setAttribute('aria-label', T('pause'));
  save(prefs);
  drawChoices(); drawSwitches();
}

function radio(box, ids, current, html, onPick) {
  box.replaceChildren(...ids.map((id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.id = id;
    b.setAttribute('aria-checked', id === current); b.tabIndex = id === current ? 0 : -1;
    b.innerHTML = html(id);
    b.onclick = () => { audio.play('click'); onPick(id); box.querySelector('[aria-checked="true"]').focus({ preventScroll: true }); };
    b.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      box.children[(ids.indexOf(id) + d + ids.length) % ids.length].click();
    };
    return b;
  }));
}
function drawChoices() {
  const name = (id) => id[0].toUpperCase() + id.slice(1);
  const h = HEROES[prefs.hero], wins = LEVEL_IDS.reduce((n, l) => n + (prefs.wins[`${h.id}.${l}`] || 0), 0);
  const gauge = (k, v) => `<span class="gauge">${T(k)}<i style="--v:${v}"></i></span>`;
  $('#card').innerHTML = `<div><strong>${name(h.id)}</strong> <em>${T(h.role)}</em><small>${T('wins', { n: wins })}</small>${gauge('life', h.hp / 170)}${gauge('speed', (h.speed - 3) / 1.7)}${gauge('range', h.attack.range / 11)}</div><div><p><b>${T('hit')}:</b> ${T(h.id + 'Hit')}</p><p><b>${T('full')}:</b> ${T(h.id + 'Full')}</p></div>`;
  radio($('#heroes'), HERO_IDS, prefs.hero, (id) => `<img alt="" src="${portraits[id] || ''}"><strong>${name(id)}</strong><em>${T(HEROES[id].role)}</em>`, (id) => { prefs.hero = id; save(prefs); drawChoices(); });
  for (const b of $('#heroes').children) b.className = 'hero';
  $('#heroes').setAttribute('aria-label', T('pick'));
  radio($('#levels'), LEVEL_IDS, prefs.level, (id) => T(id), (id) => { prefs.level = id; save(prefs); drawChoices(); });
  $('#levels').setAttribute('aria-label', T('level'));
}
function drawSwitches() {
  const row = (k, label, value, act, pressed) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.k = k; b.innerHTML = `<span>${label}</span><b>${value}</b>`;
    if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
    b.onclick = () => { act(); applyPrefs(); audio.play('click'); $(`#switches [data-k="${k}"]`).focus(); };
    return b;
  };
  $('#switches').replaceChildren(
    ...['sound', 'music', 'haptics', 'lefty', 'reduce'].map((k) => row(k, T(k), T(prefs[k] ? 'on' : 'off'), () => { prefs[k] = !prefs[k]; if (k === 'music' && prefs.music) { audio.setAudio(prefs); audio.startMusic(); } }, prefs[k])),
    row('lang', T('lang'), T('langName'), () => { prefs.lang = prefs.lang === 'it' ? 'en' : 'it'; }),
    row('teach', T('teach'), T(prefs.taught ? 'off' : 'on'), () => { prefs.taught = !prefs.taught; }, !prefs.taught)
  );
}

/* ---------- Partita ---------- */

const TAGS = [];
function begin(demo) {
  const seed = Number(new URLSearchParams(location.search).get('seed')) || (Date.now() % 1e9);
  match = createMatch({ seed, hero: prefs.hero, level: demo ? 'veteran' : prefs.level, demo });
  player = demo ? null : match.units[0];
  acc = 0; endT = 0; frozen = 0; hold = NO_INPUT; wasReady = false;
  R.setMatch(match);
  $('#tags').replaceChildren(); $('#numbers').replaceChildren(); TAGS.length = 0; clockShown = '';
  if (demo) return;
  for (const u of match.units) {
    const el = document.createElement('div');
    el.className = `tagline t${u.team}${u === player ? ' me' : ''}`;
    el.innerHTML = `${u === player ? T('you') : u.hero[0].toUpperCase() + u.hero.slice(1)}<div class="bar"><i></i></div><div class="work" hidden><i></i></div>`;
    $('#tags').append(el);
    TAGS.push({ el, bar: el.querySelector('.bar i'), work: el.querySelector('.work'), fill: el.querySelector('.work i') });
  }
  for (const box of document.querySelectorAll('.gears')) box.innerHTML = '<i></i>'.repeat(RULES.goal);
  setLesson(prefs.taught ? 0 : 1);
  drawScore();
}
function start() {
  audio.unlock(); audio.startMusic();
  prefs.played++; save(prefs);
  begin(false); show('play');
}
function pause() {
  if (screen === 'play' && !match.over) { show('paused'); audio.stopMusic(); }
  else if (screen === 'paused') resume();
}
function resume() { audio.unlock(); audio.startMusic(); show('play'); }

function notice(text, bad = false, secs = 2) { const n = $('#notice'); n.textContent = text; n.className = 'on' + (bad ? ' bad' : ''); noticeT = secs; }

function drawScore() {
  const [a, b] = match.score;
  [a, b].forEach((n, t) => { const list = document.querySelectorAll('.gears')[t].children; for (let i = 0; i < RULES.goal; i++) list[i].classList.toggle('on', i < n); });
  $('#score-text').textContent = T('score', { a, b });
}

/* Istruzioni un passo alla volta, solo finché servono. */
const touch = () => coarse;
function setLesson(n) {
  lesson = n; lessonT = 0;
  $('#lesson').hidden = !n;
  if (!n) return;
  const alt = !touch() && n <= 3 ? 'k' : prefs.lefty && n <= 2 ? 'l' : '';
  $('#lesson span').textContent = T('t' + n + alt);
}
function endLessons() { setLesson(0); prefs.taught = true; save(prefs); drawSwitches(); }
function updateLesson(dt, events) {
  if (!lesson) return;
  lessonT += dt;
  const mine = (type) => events.some((e) => e.type === type && e.unit === 0);
  if (lesson === 1 && Math.hypot(player.vx, player.vz) > 1 && lessonT > 1.2) setLesson(2);
  else if (lesson === 2 && mine('shoot')) setLesson(3);
  else if (lesson === 3 && player.winding > 0.5) setLesson(player.gears ? 5 : 4);
  else if (lesson === 4 && (player.gears || mine('pick'))) setLesson(5);
  else if (lesson === 5 && mine('place')) setLesson(6);
  else if (lesson === 5 && !player.gears) setLesson(4);
  else if (lesson === 6 && lessonT > 5) endLessons();
}

function number(e) {
  if (!e.heal && (e.amount < 1) || (e.by !== 0 && e.unit !== 0)) return;
  const box = $('#numbers'), p = R.project(e.x, 1.7, e.z);
  if (p.off || box.children.length > 14) return;
  const el = document.createElement('div');
  el.className = 'num ' + (e.heal ? 'heal' : e.unit === 0 ? 'ouch' : 'mine'); el.textContent = e.amount;
  box.append(el);
  const x = p.x + (Math.random() - 0.5) * 26;
  el.animate([{ transform: `translate(${x}px, ${p.y}px)`, opacity: 1 }, { transform: `translate(${x}px, ${p.y - 34}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => el.remove();
}

const SPARKS = ['#ffd27a', '#ff9a4a', '#fff3c4'], GLASS = ['#a9e4e0', '#ffd27a', '#ffffff', '#58c4b6', '#d5608a'];
function react(events) {
  const quiet = !player;
  for (const e of events) {
    const near = quiet ? 0 : e.x === undefined ? 1 : Math.max(0, 1 - Math.hypot(e.x - player.x, e.z - player.z) / 15);
    const me = e.unit === 0 && !quiet, tint = e.unit !== undefined ? TEAM[match.units[e.unit].team] : '#fff';
    const buzz = (ms) => prefs.haptics && !quiet && audio.buzz(ms);
    switch (e.type) {
      case 'shoot': audio.play(e.kind, near * (me ? 1 : 0.55)); R.view.units[e.unit].kick = 1; if (e.kind === 'steam') { const a = match.units[e.unit].def.attack; R.fx.jet(e.x, e.z, e.face, a.arc, a.range); } break;
      case 'hit':
        R.view.units[e.unit].flash = 1; R.fx.burst(e.x, e.z, SPARKS, 4, 3); audio.play(me ? 'hurt' : 'hit', near);
        if (!quiet) number(e);
        if (me) { R.shake(0.3); buzz(18); $('#hurt').animate([{ opacity: 0.6 }, { opacity: 0 }], 260); }
        break;
      case 'spark': R.fx.burst(e.x, e.z, SPARKS, 2, 2); break;
      case 'clang': R.fx.burst(e.x, e.z, '#ffe9a8', 3, 3); audio.play('clang', near); break;
      case 'glass': R.fx.shatter(e.x, e.z, GLASS, 12, 5); for (let i = 0; i < 3; i++) R.fx.puff(e.x + Math.random() - 0.5, 0.4, e.z + Math.random() - 0.5, { size: 0.24, vy: 1.1, tint: '#ffe3bd' }); R.fx.wave(e.x, e.z, e.r, '#ffd27a'); audio.play('glass', near); break;
      case 'pop': R.fx.wave(e.x, e.z, 0.8, '#c4ecff'); R.fx.burst(e.x, e.z, ['#c4ecff', '#ffffff'], 5, 3); audio.play('pop', near); break;
      case 'ricochet': R.fx.burst(e.x, e.z, '#ffffff', 4, 3); if (e.mirror) R.fx.shatter(e.x, e.z, GLASS, 4, 3, 1); audio.play('ricochet', near); break;
      case 'heal': if (Math.random() < 0.6) R.fx.burst(e.x, e.z, ['#8ff0a4', '#e7ffe9'], 2, 1.2, 1.2); audio.play('heal', near * 0.7); if (!quiet && (me || e.by === 0) && e.amount >= 2) number({ ...e, amount: `+${Math.round(e.amount)}`, heal: true }); break;
      case 'rewound': R.fx.wave(e.x, e.z, 1.8, '#ffe28a'); R.fx.burst(e.x, e.z, ['#ffe28a', '#8ff0a4'], 10, 3); for (let i = 0; i < 4; i++) R.fx.puff(e.x, 0.5 + i * 0.4, e.z, { size: 0.28, vy: 1.3 }); if (me) { notice(T('rewound')); buzz(50); } break;
      case 'ko': for (let i = 0; i < 6; i++) R.fx.puff(e.x + Math.random() - 0.5, 0.6, e.z + Math.random() - 0.5, { size: 0.32, vy: 1.5, life: 0.9 }); R.fx.burst(e.x, e.z, ['#d9a441', '#c8693a', '#f3e3c3', tint], 22, 6); R.fx.wave(e.x, e.z, 2, tint); audio.play('ko', near); if (me) { R.shake(0.8); buzz(90); } else if (e.by === 0 && !quiet) { R.shake(0.35); buzz(30); } break;
      case 'spawn': R.fx.wave(e.x, e.z, 1.5, tint); break;
      case 'shift': for (let i = 0; i <= 5; i++) R.fx.burst(e.x + ((e.x2 - e.x) * i) / 5, e.z + ((e.z2 - e.z) * i) / 5, ['#2f9c95', '#9ff5e6', '#d9a441'], 5, 2); break;
      case 'full': R.fx.wave(e.x, e.z, 2.6, '#ffe28a'); audio.play(e.kind === 'tide' ? 'tide' : 'full', near); break;
      case 'eject': R.fx.burst(0, 0, SPARKS, 16, 4, 2.3); audio.play('eject', near); break;
      case 'pick': R.fx.burst(e.x, e.z, '#ffd76a', 5, 2.5); audio.play('pick', me ? 1 : near * 0.4); if (me) buzz(12); break;
      case 'empty': audio.play('empty'); if (!lesson) notice(T('empty'), true, 1.2); break;
      case 'place':
        R.fx.wave(BASES[e.team].x, BASES[e.team].z, 2.6, TEAM[e.team]); R.fx.burst(BASES[e.team].x, BASES[e.team].z, ['#ffd76a', TEAM[e.team]], 14, 4);
        if (quiet) break;
        audio.playMelody(e.score[e.team], e.team === 0); drawScore(); if (me) buzz(40);
        if (e.score[e.team] === RULES.goal - 1) notice(T(e.team ? 'lastFoe' : 'last'), !!e.team);
        break;
      case 'steal': R.fx.burst(e.x, e.z, '#ffd76a', 10, 4); if (quiet) break; audio.play('steal'); drawScore(); if (e.team === 1) notice(T('stealAlert'), true); break;
      case 'overtime': if (!quiet) notice(T('overtime'), true, 4); break;
      case 'over': if (!quiet) { audio.stopMusic(); if (e.winner >= 0) audio.playMelody(8, e.winner === 0, true); endT = 2.6; hold = NO_INPUT; } break;
    }
  }
}

function finish() {
  const { winner, reason } = match.over, won = winner === 0, full = reason === 'melody';
  if (won) { const k = `${prefs.hero}.${prefs.level}`; prefs.wins[k] = (prefs.wins[k] || 0) + 1; }
  if (lesson) endLessons();
  save(prefs); drawChoices();
  $('#result-title').textContent = T(winner < 0 ? 'draw' : won ? (full ? 'win' : 'winTime') : full ? 'lose' : 'loseTime');
  $('#result-sub').textContent = `${match.score[0]} – ${match.score[1]} · ${T(winner < 0 ? 'drawSub' : won ? 'winSub' : 'loseSub')}`;
  const cols = ['kos', 'placed', 'stolen', 'falls'];
  $('#result-table').innerHTML = `<table><thead><tr><th>${T('automaton')}</th>${cols.map((c) => `<th>${T(c)}</th>`).join('')}</tr></thead><tbody>${match.units.map((u) => `<tr class="t${u.team}${u === player ? ' me' : ''}"><td>${u.hero[0].toUpperCase() + u.hero.slice(1)}${u === player ? ` (${T('you')})` : ''}</td>${cols.map((c) => `<td>${u.stats[c]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  show('result');
}

/* ---------- HUD di ogni fotogramma ---------- */

const set = (el, k, v) => { if (el[`_${k}`] !== v) { el[`_${k}`] = v; el.style.setProperty(k, v); } };
function hud(dt) {
  const key = $('#btn-key'), full = $('#btn-full'), low = player.spring < SPRING.low;
  set(key, '--p', (player.spring / SPRING.max).toFixed(3)); key.classList.toggle('low', low && player.alive && !player.winding);
  key.classList.toggle('flooded', player.flooded > 0);
  if (player.flooded > 0 && hold.wind) notice(T('flooded'), true, 0.4);
  set(full, '--p', player.charge.toFixed(3));
  const ready = player.charge >= 1; full.classList.toggle('ready', ready); full.setAttribute('aria-disabled', !ready);
  if (ready && !wasReady) audio.play('ready');
  wasReady = ready;
  const left = Math.ceil(match.left), clock = match.overtime ? '+' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (clock !== clockShown) { clockShown = clock; $('#clock').textContent = clock; $('#clock').classList.toggle('late', left <= 20); }
  if (player.winding > SPRING.windDelay && (crankT -= dt) <= 0) { crankT = 0.085; audio.play('crank', 1, player.spring / 100); if (prefs.haptics) audio.buzz(6); }
  if (!player.alive) notice(T('back2', { n: Math.ceil(player.respawn) }), false, 0.2);
  if (noticeT > 0 && (noticeT -= dt) <= 0) $('#notice').className = '';
  match.units.forEach((u, i) => {
    const t = TAGS[i], p = R.project(u.x, 2.35, u.z);
    t.el.hidden = !u.alive || p.off;
    if (t.el.hidden) return;
    t.el.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - 24).toFixed(1)}px)`;
    t.bar.style.transform = `scaleX(${(u.hp / u.maxHp).toFixed(3)})`;
    t.work.hidden = !(u.working && u.work > 0);
    if (!t.work.hidden) t.fill.style.transform = `scaleX(${Math.min(1, u.work).toFixed(3)})`;
  });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (!match || document.hidden) return;
  const demo = !player, live = demo || running;
  let aim = null;
  if (live) {
    if (player) {
      hold = match.over ? NO_INPUT : { ...input.read(player, R.pick) };
      aim = { ax: hold.ax, az: hold.az, reach: hold.reach, on: !hold.wind && Math.hypot(hold.ax, hold.az) > 0.1, fire: hold.fire };
    }
    acc = Math.min(acc + dt * (match.over ? 0.4 : 1), 0.1);
    while (acc >= STEP) {
      acc -= STEP;
      step(match, STEP, commands(match, STEP, hold));
      // tocchi singoli: valgono per un solo passo
      if (hold.tap || hold.full) hold = { ...hold, tap: false, full: false };
      if (match.events.length) { react(match.events); if (player) updateLesson(0, match.events); match.events.length = 0; }
    }
    if (player) { updateLesson(dt, []); hud(dt); }
  }
  R.draw(match, live ? dt : 0, { player, aim, wide: demo, reduce: prefs.reduce });
  R.adapt(dt);
  if (demo && match.over && (endT += dt) > 3) begin(true);
  if (player && match.over && screen === 'play' && (endT -= dt) <= 0) finish();
}

/* ---------- Avvio ---------- */

async function boot() {
  setLang(prefs.lang); $('#loading').textContent = T('loading');
  try { R = await createRenderer($('#scene')); } catch (e) { console.warn(e); $('#loading').textContent = T('nogl'); return; }
  portraits = R.portraits();
  input = createInput(document, { onPause: pause, getLefty: () => prefs.lefty });
  applyPrefs();
  const on = (id, fn) => $(id).addEventListener('click', () => { audio.unlock(); audio.play('click'); fn(); });
  const options = (from) => () => { cameFrom = from; show('options'); };
  on('#btn-play', () => show('choose')); on('#btn-back', () => show('title')); on('#btn-start', start);
  on('#btn-options', options('title')); on('#btn-options2', options('paused')); on('#btn-close', () => show(cameFrom));
  on('#btn-pause', pause); on('#btn-resume', resume); on('#btn-quit', () => { begin(true); show('choose'); });
  on('#btn-again', start); on('#btn-menu', () => { begin(true); show('choose'); }); on('#btn-skip', endLessons);
  addEventListener('resize', R.resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'play') pause(); audio.suspend(); } else lastT = performance.now(); });
  begin(true); show('title');
  lastT = performance.now(); requestAnimationFrame(frame);
  document.body.dataset.ready = '1';
  // aggancio per le prove automatiche
  window.__vetralia = { get match() { return match; }, get player() { return player; }, get screen() { return screen; }, prefs, info: () => R.info() };
}
boot();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
