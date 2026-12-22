// Glue: fixed-step loop, screens, HUD, tutorial, saves.
import { TICK, NIGHTS, SHOP, GLYPHS, ENEMIES, DIFFICULTIES, RULES, pylonCount } from './data.js';
import { createWorld, step, act, bossOf, stars, strikeCost } from './sim.js';
import { makeBot } from './bots.js';
import { View } from './render.js';
import { bindInput } from './input.js';
import { Sound } from './audio.js';
import { STRINGS } from './strings.js';
import { loadProfile, saveProfile, nightReward, glyphTierFor, buy, perkBonuses, SAVE_KEY } from './save.js';
import { dateSeed } from './rng.js';
import { createI18n } from '../../_kit/i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const profile = loadProfile(window.localStorage);
const i18n = createI18n(STRINGS, profile.lang || ((navigator.language || '').startsWith('it') ? 'it' : 'en'));
if (profile.lang) i18n.setLang(profile.lang, false);
const T = (k, v) => i18n.t(k, v);
const save = () => saveProfile(window.localStorage, profile);

const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
function effQuality() { const q = profile.settings.quality; return q === 'auto' ? (isTouch ? 'medium' : 'high') : q; }
function effReduced() { return profile.settings.reducedMotion ?? !!prefersReduced; }

const view = new View($('#scene'), { quality: effQuality(), reducedMotion: effReduced() });
const sound = new Sound();
sound.setVolumes(profile.settings);

const game = {
  world: null, run: null, paused: false, screen: 'title', attract: null, attractBot: makeBot('adaptive'),
  tut: null, seenTypes: new Set(), hintTimer: 0, lastWave: -1,
};
// Test hooks: ?speed=N fast-forwards the simulation; autoplay() lets a bot play.
const SPEED = Math.max(1, Math.min(16, Number(new URLSearchParams(location.search).get('speed')) || 1));
window.__aether = {
  game, profile, view, get world() { return game.world || game.attract; },
  start: (run) => startRun(run), autoplay: (kind = 'adaptive') => { game.autoBot = kind ? makeBot(kind) : null; },
};

// ---------- attract world behind menus ----------
function newAttract() {
  game.attract = createWorld({ seed: 1000 + Math.floor(Math.random() * 1000), endless: true, pylons: 4, glyphTier: 2, difficulty: 'breeze' });
  game.attractBot = makeBot('adaptive');
  view.bindWorld(game.attract);
}

// ---------- screens ----------
const ui = $('#ui');
function show(screen) {
  game.screen = screen;
  for (const s of ui.querySelectorAll('.screen')) s.hidden = s.dataset.screen !== screen;
  $('#hud').hidden = screen !== 'game';
  sound.setMusic(true, screen === 'game' ? 0.3 : 0);
  render[screen]?.();
  i18n.apply(document);
  $('#langBtn').textContent = i18n.getLang() === 'it' ? 'EN' : 'IT';
}

const render = {};

render.title = () => {
  const s = $('[data-screen="title"] .menu');
  s.innerHTML = '';
  const any = profile.unlocked > 1 || profile.stars[0] > 0;
  const b = (label, fn, cls = '') => { const x = el('button', 'btn ' + cls, label); x.onclick = () => { sound.unlock(); sound.play('ui'); fn(); }; s.appendChild(x); return x; };
  b(any ? T('continue') : T('play'), () => (profile.seenIntro ? show('map') : story(T('intro'), () => { profile.seenIntro = true; save(); show('map'); })), 'primary');
  b(T('endless'), () => startRun({ kind: 'endless' }));
  b(T('daily'), () => startRun({ kind: 'daily' }));
  const row = el('div', 'row');
  s.appendChild(row);
  for (const [k, fn] of [['shop', () => show('shop')], ['diary', () => show('diary')], ['settings', () => show('settings')]]) {
    const x = el('button', 'btn small', T(k)); x.onclick = () => { sound.unlock(); sound.play('ui'); fn(); }; row.appendChild(x);
  }
  $('#langBtn').textContent = i18n.getLang() === 'it' ? 'EN' : 'IT';
  const vet = $('#veteran');
  vet.hidden = !profile.veteran || profile.veteranSeen;
  if (profile.veteran) vet.textContent = T('veteran', { w: profile.veteran.wins, s: Math.min(20, 3 + profile.veteran.wins * 2) });
};

render.map = () => {
  const box = $('[data-screen="map"] .islands');
  box.innerHTML = '';
  const islands = T('islands'), names = T('nights');
  islands.forEach((iname, ii) => {
    const sec = el('section', 'island t' + ii);
    sec.appendChild(el('h3', '', iname));
    const row = el('div', 'nights');
    NIGHTS.forEach((n, ni) => {
      if (n.island !== ii) return;
      const locked = ni >= profile.unlocked;
      const btn = el('button', 'night' + (locked ? ' locked' : '') + (n.boss ? ' boss' : ''),
        `<b>${ni + 1}</b><span>${names[ni]}</span><i>${'★'.repeat(profile.stars[ni])}${'☆'.repeat(3 - profile.stars[ni])}</i>`);
      btn.disabled = locked;
      btn.onclick = () => { sound.play('ui'); startRun({ kind: 'campaign', night: ni }); };
      row.appendChild(btn);
    });
    sec.appendChild(row);
    box.appendChild(sec);
  });
  const dsel = $('#diffSel');
  dsel.innerHTML = '';
  for (const d of Object.keys(DIFFICULTIES)) {
    const x = el('button', 'chip' + (profile.difficulty === d ? ' on' : ''), T('diffs.' + d));
    x.title = T('diffDesc.' + d);
    x.onclick = () => { profile.difficulty = d; save(); sound.play('ui'); render.map(); };
    dsel.appendChild(x);
  }
  $('#diffDesc').textContent = T('diffDesc.' + profile.difficulty);
  $('#mapSparks').textContent = `${profile.sparks} ✦`;
};

render.shop = () => {
  const box = $('[data-screen="shop"] .shopItems');
  box.innerHTML = '';
  $('#shopSparks').textContent = `${profile.sparks} ✦`;
  for (const it of SHOP) {
    const [name, desc] = T('shopItems.' + it.id);
    const owned = profile.perks.includes(it.id);
    const needs = it.needs && !profile.perks.includes(it.needs);
    const card = el('div', 'card' + (owned ? ' owned' : ''), `<h4>${name}</h4><p>${desc}</p>`);
    const btn = el('button', 'btn small', owned ? T('owned') : needs ? T('locked', { x: T('shopItems.' + it.needs)[0] }) : T('buyFor', { n: it.cost }));
    btn.disabled = owned || needs || profile.sparks < it.cost;
    btn.onclick = () => { if (buy(profile, it.id)) { save(); sound.play('glyph'); render.shop(); } };
    card.appendChild(btn);
    box.appendChild(card);
  }
};

render.diary = () => {
  const box = $('[data-screen="diary"] .pages');
  box.innerHTML = '';
  const add = (title, lines) => { const p = el('article', 'page'); p.appendChild(el('h4', '', title)); for (const l of lines) p.appendChild(el('p', '', l)); box.appendChild(p); };
  add('—', T('intro'));
  const entries = T('entries'), names = T('nights');
  entries.forEach((e, i) => { if (profile.stars[i] > 0) add(`${T('night')} ${i + 1} · ${names[i]}`, [e]); });
  if (profile.finished) add('✦', T('ending'));
};

render.settings = () => {
  const box = $('[data-screen="settings"] .settingsList');
  box.innerHTML = '';
  const st = profile.settings;
  const row = (label, control) => { const r = el('label', 'set'); r.appendChild(el('span', '', label)); r.appendChild(control); box.appendChild(r); };
  const choice = (opts, cur, fn) => {
    const g = el('div', 'chips');
    for (const [v, l] of opts) { const c = el('button', 'chip' + (cur === v ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { fn(v); save(); sound.play('ui'); show('settings'); }; g.appendChild(c); }
    return g;
  };
  row(T('set.language'), choice([['it', 'Italiano'], ['en', 'English']], i18n.getLang(), (v) => { i18n.setLang(v); profile.lang = v; }));
  row(T('set.quality'), choice(['auto', 'low', 'medium', 'high'].map((q) => [q, T('set.q.' + q)]), st.quality, (v) => { st.quality = v; view.setQuality(effQuality()); }));
  row(T('set.motion'), choice([[true, T('set.on')], [false, T('set.off')]], effReduced(), (v) => { st.reducedMotion = v; view.reduced = v; }));
  for (const k of ['master', 'music', 'sfx']) {
    const r = el('input'); r.type = 'range'; r.min = 0; r.max = 1; r.step = 0.05; r.value = st[k];
    r.oninput = () => { st[k] = Number(r.value); sound.setVolumes(st); }; r.onchange = save;
    row(T('set.' + k), r);
  }
  row(T('set.haptics'), choice([[true, T('set.on')], [false, T('set.off')]], st.haptics, (v) => { st.haptics = v; }));
  row(T('set.hints'), choice([[true, T('set.on')], [false, T('set.off')]], st.hints, (v) => { st.hints = v; }));
  const reset = el('button', 'btn small danger', T('set.reset'));
  reset.onclick = () => { if (confirm(T('set.resetSure'))) { localStorage.removeItem(SAVE_KEY); location.reload(); } };
  box.appendChild(reset);
  box.appendChild(el('p', 'fine', T('controls')));
  box.appendChild(el('p', 'fine', T('credits')));
};

function story(lines, done) {
  show('story');
  const box = $('[data-screen="story"] .storyText');
  let i = 0;
  const next = () => {
    if (i >= lines.length) { done(); return; }
    box.innerHTML = '';
    box.appendChild(el('p', 'line', lines[i++]));
  };
  $('#storyNext').onclick = () => { sound.play('ui'); next(); };
  next();
}

// ---------- runs ----------
function startRun(run) {
  sound.unlock();
  if (game.autoBot) game.autoBot = makeBot('adaptive');
  const perks = run.kind === 'daily' ? ['pylon4'] : profile.perks;
  const bonus = perkBonuses(perks);
  const opts = {
    seed: run.kind === 'daily' ? dateSeed() : (Date.now() >>> 0) ^ 0x5a5a,
    difficulty: run.kind === 'campaign' ? profile.difficulty : 'wind',
    night: run.night || 0,
    endless: run.kind !== 'campaign',
    pylons: pylonCount(perks),
    glyphTier: run.kind === 'daily' ? 2 : glyphTierFor(profile),
    ...bonus,
  };
  game.world = createWorld(opts);
  game.run = { ...run, opts };
  game.paused = false;
  game.seenTypes = new Set();
  game.lastWave = -1;
  game.tut = run.kind === 'campaign' && run.night === 0 ? { step: 0, t: 0 } : null;
  if (game.tut) game.world.holdPrep = true;
  view.bindWorld(game.world);
  $('#result').hidden = true;
  $('#draft').hidden = true;
  $('#pauseMenu').hidden = true;
  show('game');
  updateHudStatic();
}

function endRun(won) {
  const w = game.world, run = game.run;
  profile.stats.kills += w.stats.kills; profile.stats.strikes += w.stats.strikes; profile.stats.moves += w.stats.moves;
  const box = $('#result');
  box.innerHTML = '';
  box.hidden = false;
  const actions = el('div', 'row');
  const btn = (label, fn, cls = '') => { const b = el('button', 'btn ' + cls, label); b.onclick = () => { sound.play('ui'); fn(); }; actions.appendChild(b); };
  if (run.kind === 'campaign') {
    if (won) {
      const st = stars(w);
      const first = profile.stars[run.night] === 0;
      const reward = nightReward(run.night, st, w.diff.sparks) - (first ? 0 : Math.round(nightReward(run.night, profile.stars[run.night], w.diff.sparks) * 0.5));
      const gain = Math.max(1, reward);
      profile.sparks += gain;
      profile.stars[run.night] = Math.max(profile.stars[run.night], st);
      profile.unlocked = Math.max(profile.unlocked, Math.min(NIGHTS.length, run.night + 2));
      profile.stats.nights++;
      box.appendChild(el('h2', 'win', T('nightWon')));
      box.appendChild(el('div', 'stars', '★'.repeat(st) + '☆'.repeat(3 - st)));
      box.appendChild(el('p', '', `+${gain} ✦ ${T('sparks')}`));
      box.appendChild(el('blockquote', 'entry', T('entries')[run.night]));
      if (NIGHTS[run.night].finale) {
        profile.finished = true;
        btn(T('next'), () => story([...T('ending'), T('theEnd')], () => show('title')), 'primary');
      } else if (run.night + 1 < NIGHTS.length) btn(T('next'), () => startRun({ kind: 'campaign', night: run.night + 1 }), 'primary');
      btn(T('map'), () => show('map'));
    } else {
      profile.stats.losses++;
      box.appendChild(el('h2', 'lose', T('nightLost')));
      btn(T('retry'), () => startRun(run), 'primary');
      btn(T('map'), () => show('map'));
    }
  } else {
    const n = w.stats.waves;
    if (run.kind === 'endless') profile.endlessBest = Math.max(profile.endlessBest, n);
    else { const d = dateSeed(); profile.daily = { date: d, best: profile.daily.date === d ? Math.max(profile.daily.best, n) : n }; }
    box.appendChild(el('h2', 'lose', T('endlessOver')));
    box.appendChild(el('p', '', T('reached', { n })));
    box.appendChild(el('p', 'fine', `${T('best')}: ${run.kind === 'endless' ? profile.endlessBest : profile.daily.best}`));
    btn(T('retry'), () => startRun(run), 'primary');
    btn(T('quit'), () => { game.world = null; newAttract(); show('title'); });
  }
  box.appendChild(actions);
  save();
  sound.play(won ? 'win' : 'lose');
}

// ---------- HUD ----------
function updateHudStatic() {
  const w = game.world, run = game.run;
  $('#hudTitle').textContent = run.kind === 'campaign'
    ? `${T('night')} ${run.night + 1} · ${T('nights')[run.night]}`
    : run.kind === 'daily' ? `${T('daily')} · ${dateSeed()}` : T('endless');
  const pips = $('#chargePips');
  pips.innerHTML = '';
  for (let i = 0; i < RULES.maxCharge; i++) pips.appendChild(el('i'));
}

function hud() {
  const w = game.world;
  if (!w) return;
  if (w.phase !== 'draft' && !$('#draft').hidden) $('#draft').hidden = true;
  $('#beaconFill').style.width = `${(w.beacon.hp / w.beacon.max) * 100}%`;
  $('#beaconTxt').textContent = `${Math.ceil(w.beacon.hp)}`;
  $('#hudWave').textContent = `${T('wave')} ${Math.min(w.waveIndex + 1, w.waveCount === Infinity ? w.waveIndex + 1 : w.waveCount)}${w.waveCount === Infinity ? '' : ' / ' + w.waveCount}`;
  const pips = $('#chargePips').children;
  const cost = strikeCost(w);
  for (let i = 0; i < pips.length; i++) {
    const f = Math.max(0, Math.min(1, w.charge - i));
    pips[i].style.setProperty('--f', f);
    pips[i].classList.toggle('cost', i === cost - 1);
  }
  $('#chargeNum').textContent = w.charge.toFixed(1);
  $('#hud').classList.toggle('canStrike', w.charge >= cost);
  const boss = bossOf(w);
  $('#bossBar').hidden = !boss;
  if (boss) { $('#bossName').textContent = T('enemies.' + boss.type)[0]; $('#bossFill').style.width = `${(boss.hp / boss.max) * 100}%`; }
  const banner = $('#banner');
  if (w.phase === 'prep' && !w.holdPrep) {
    banner.hidden = false;
    $('#bannerTxt').textContent = T('prepIn', { s: Math.ceil(w.prepLeft) });
  } else banner.hidden = true;
}

function toast(text, ms = 3200) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
  game.hintTimer = ms / 1000;
}

function openDraft() {
  const w = game.world;
  const box = $('#draft');
  box.hidden = false;
  const cards = $('#draftCards');
  cards.innerHTML = '';
  $('#draftTitle').textContent = T('pickGlyph');
  for (const g of w.offer) {
    const [name, desc] = T('glyphs.' + g);
    const c = el('button', 'glyph g-' + g, `<span class="sigil"></span><h4>${name}</h4><p>${desc}</p>`);
    c.onclick = () => { if (act(w, { type: 'pick', glyph: g })) { sound.play('glyph'); box.hidden = true; } };
    cards.appendChild(c);
  }
  const rr = $('#rerollBtn');
  rr.hidden = w.rerolls <= 0;
  rr.onclick = () => { if (act(w, { type: 'reroll' })) { sound.play('ui'); openDraft(); } };
  sound.play('cleared');
}

// ---------- tutorial ----------
const TUT_STEPS = ['drag', 'second', 'third', 'calm', 'move', 'strike', 'hold', 'done'];
function tutorial(dt) {
  const tut = game.tut, w = game.world;
  if (!tut) return;
  tut.t += dt;
  const placed = w.pylons.filter((p) => !p.docked && !p.flying).length;
  const name = TUT_STEPS[tut.step];
  const adv = () => { tut.step++; tut.t = 0; };
  if (name === 'drag' && placed >= 1) adv();
  else if (name === 'second' && placed >= 2) adv();
  else if (name === 'third' && w.cages.length >= 1) adv();
  else if (name === 'calm' && tut.t > 3.5) { adv(); w.holdPrep = false; }
  else if (name === 'move' && (w.stats.moves >= 4 || tut.t > 10) && w.phase === 'wave') adv();
  else if (name === 'strike') { if (w.charge < strikeCost(w) && tut.t < 1) w.charge = strikeCost(w); if (w.stats.strikes > 0 || tut.t > 16) adv(); }
  else if (name === 'hold') { if (w.charge < RULES.overchargeCost && tut.t < 1) w.charge = RULES.overchargeCost; if (w.stats.overcharges > 0 || tut.t > 14) adv(); }
  else if (name === 'done' && tut.t > 4) { game.tut = null; }
  const box = $('#coach');
  const cur = TUT_STEPS[tut.step];
  box.hidden = !game.tut || (cur === 'move' && w.phase !== 'wave');
  if (game.tut) box.textContent = T('tut.' + cur, { c: strikeCost(w) });
  const finger = $('#finger');
  finger.hidden = !(game.tut && cur === 'drag');
  if (!finger.hidden) {
    const p = view.worldToScreen(0, 0.5, 0), q = view.worldToScreen(0, 0, 5);
    finger.style.setProperty('--x0', p.x + 'px'); finger.style.setProperty('--y0', p.y + 'px');
    finger.style.setProperty('--x1', q.x + 'px'); finger.style.setProperty('--y1', q.y + 'px');
  }
}

// ---------- events → sound / hints ----------
function react(events, w) {
  view.handle(events, w);
  for (const e of events) {
    switch (e.k) {
      case 'kill': sound.play('kill', e.caged ? 2 : 0); break;
      case 'thunder': sound.play('thunder'); break;
      case 'strike': sound.play('strike'); if (profile.settings.haptics) navigator.vibrate?.(25); break;
      case 'aim': sound.play('aim'); break;
      case 'hit': sound.play('hit'); if (profile.settings.haptics) navigator.vibrate?.([40, 30, 40]); break;
      case 'pulse': sound.play('pulse'); break;
      case 'lift': sound.play('lift'); break;
      case 'over': sound.play('over'); break;
      case 'leech': sound.play('leech'); hint('leech'); break;
      case 'split': sound.play('split'); break;
      case 'deny': sound.play('deny'); if (Math.hypot(e.x, e.z) < RULES.calmR) hint('calm', true); break;
      case 'nocharge': sound.play('deny'); hint('nocharge', true); break;
      case 'wave': sound.play('wave'); break;
      case 'boss': sound.play('boss'); hint(e.type); break;
      case 'steal': sound.play('steal'); break;
      case 'spawn': if (!game.seenTypes.has(e.type)) { game.seenTypes.add(e.type); if (T('hints.' + e.type) !== 'hints.' + e.type) hint(e.type); } break;
      case 'won': endRun(true); break;
      case 'lost': endRun(false); break;
    }
  }
  if (w.phase === 'draft' && $('#draft').hidden) openDraft();
}

function hint(key, always = false) {
  if (!profile.settings.hints && !always) return;
  if (game.tut && !always) return;
  toast(T('hints.' + key));
}

// ---------- loop ----------
let last = performance.now(), acc = 0;
const inputState = bindInput(view.canvas, {
  view,
  getWorld: () => (game.screen === 'game' && !game.paused ? game.world : null),
  act: (a) => act(game.world, a),
  onAction: (ok, kind) => {
    if (!ok && kind === 'move') sound.play('deny');
    if (!ok && kind === 'overcharge') { sound.play('deny'); hint(game.world.charge < RULES.overchargeCost ? 'nocharge' : 'docked', true); }
    if (kind === 'tapPylon') hint('tapPylon', true);
  },
  enabled: () => game.screen === 'game' && !game.paused,
  canOvercharge: (id) => { const w = game.world, p = w?.pylons[id]; return !!p && !p.docked && !p.stolen && p.over <= 0 && w.charge >= RULES.overchargeCost; },
});

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const inGame = game.screen === 'game' && game.world;
  const w = inGame ? game.world : game.attract;
  if (!w) return;
  if (!(inGame && game.paused)) {
    acc += dt * SPEED;
    let n = 0;
    const events = [];
    while (acc >= TICK && n < 8 * SPEED) {
      if (inGame && game.autoBot) game.autoBot(w);
      if (!inGame) { game.attractBot(w); if (w.phase === 'lost' || w.phase === 'won') { newAttract(); break; } }
      step(w);
      events.push(...w.events);
      acc -= TICK; n++;
    }
    if (inGame) { react(events, w); tutorial(dt); hud(); }
    else view.handle(events, w);
  }
  inputState.tick?.();
  if (game.hintTimer > 0) { game.hintTimer -= dt; if (game.hintTimer <= 0) $('#toast').hidden = true; }
  const intensity = inGame ? (w.phase === 'wave' ? 0.35 + Math.min(0.6, w.enemies.length / 30) + (bossOf(w) ? 0.3 : 0) : 0.2) : 0;
  sound.setMusic(true, Math.min(1, intensity));
  sound.setHum(inGame ? w.links.filter((l) => !l.blocked).length : 0, w.pylons.some((p) => p.over > 0));
  view.render(w, game.paused && inGame ? 0 : dt, { hold: inputState.hold });
}

// ---------- wiring ----------
function setPaused(p) {
  if (game.screen !== 'game' || !game.world) return;
  game.paused = p;
  $('#pauseMenu').hidden = !p;
}

function wire() {
  $('#langBtn').onclick = () => { i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it'); profile.lang = i18n.getLang(); save(); show(game.screen); };
  i18n.onChange(() => { document.documentElement.lang = i18n.getLang(); });
  document.documentElement.lang = i18n.getLang();
  for (const b of ui.querySelectorAll('[data-back]')) b.onclick = () => { sound.play('ui'); show(b.dataset.back); };
  $('#pauseBtn').onclick = () => setPaused(true);
  $('#resumeBtn').onclick = () => setPaused(false);
  $('#restartBtn').onclick = () => startRun(game.run);
  $('#quitBtn').onclick = () => { game.world = null; game.paused = false; newAttract(); show(game.run.kind === 'campaign' ? 'map' : 'title'); };
  $('#readyBtn').onclick = () => act(game.world, { type: 'ready' });
  $('#veteran').onclick = () => { profile.veteranSeen = true; save(); $('#veteran').hidden = true; };
  window.addEventListener('keydown', (e) => {
    if (game.screen !== 'game') return;
    if (e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); setPaused(!game.paused); }
    if (e.code === 'Enter' && game.world?.phase === 'prep') act(game.world, { type: 'ready' });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  window.addEventListener('resize', () => view.resize());
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
}

async function boot() {
  wire();
  newAttract();
  show('title');
  requestAnimationFrame(frame);
  await view.load('./models/');
  view.bindWorld(game.world || game.attract);
  document.body.classList.add('ready');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
  const q = new URLSearchParams(location.search).get('mode');
  if (q === 'endless') startRun({ kind: 'endless' });
  else if (q === 'daily') startRun({ kind: 'daily' });
}
boot();
