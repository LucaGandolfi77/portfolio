/* ============================================================
   Dietro il Banco — screens, controls and the evening
   ============================================================ */
import { createI18n } from '../../_kit/i18n.js';
import { load, store } from '../../_kit/storage.js';
import { registerSW } from '../../_kit/pwa.js';
import { STRINGS } from './strings.js';
import { BOTTLES, BOTTLE, GLASSES, GLASS, TOOLS, TOOL_FOR, GARNISHES, GARNISH, LEVELS, LEVEL, WORK } from './data.js';
import * as B from './bar.js';
import { judge } from './judge.js';
import * as E from './evening.js';
import { createScene, SPOTS, SPOT_SIZE, W as SW, H as SH } from './scene.js';
import { createAudio } from './audio.js';

const $ = (s) => document.querySelector(s);
const i18n = createI18n(STRINGS, 'it');
const t = i18n.t;
const lang = () => i18n.getLang();
const SETTINGS_KEY = 'dietro-il-banco-settings';
const settings = load(SETTINGS_KEY, { sound: true, bigtext: false });
const save = load(E.SAVE_KEY, E.DEFAULTS);
save.best = save.best || {};
const audio = createAudio();
audio.enabled = settings.sound;

const screenEl = $('#screen'), playEl = $('#play'), sheet = $('#sheet'), desk = $('.desk');
const scene = createScene($('#scene'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nm = (o) => (o ? o[lang()] : '');
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', lang() === 'it' ? ',' : '.');
const persist = () => store(E.SAVE_KEY, save);

let mode = 'title', ev = null, level = null, bar = B.newBar(), waited = 0, peeked = false, frozen = false, holding = false, deskKey = '';
const ui = { pouring: false, working: false, straining: 0, smile: false };
const recipe = () => (ev ? E.recipeOf(ev) : null);

/* ---------- little pictures for the buttons ---------- */
const ICON = {
  'tumbler-basso': 'M5 7h14l-1.2 13H6.2z', 'tumbler-alto': 'M7 2h10l-1 20H8z', coppetta: 'M3 5h18l-7.5 7v8h4v2H6.5v-2h4v-8z',
  flute: 'M9 2h6l-.8 11H12.8v7h3v2H8.2v-2h3v-7H9.8z', calice: 'M6 2h12c0 7-3 10-5 10v8h4v2H7v-2h4v-8C9 12 6 9 6 2z',
  glass: 'M12 2v8M8.5 6.5 12 10l3.5-3.5M6 13h12l-1 9H7z', mixing: 'M6 6h12l-1 16H7zM16 2l-5 15', shaker: 'M7 10h10l-1 12H8zM8 10l1.2-4h5.6L16 10M10.5 6V2.5h3V6',
};
const svg = (d) => `<svg class="ic" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

/* ---------- menus ---------- */
function showScreen(html, next) {
  mode = next;
  playEl.hidden = true;
  sheet.hidden = true;
  screenEl.hidden = false;
  screenEl.innerHTML = html;
  screenEl.scrollTop = 0;
  screenEl.querySelector('button')?.focus({ preventScroll: true });
}
const head = (title, back = 'title') => `<header class="sc-head"><button type="button" class="btn icon" data-act="${back}" aria-label="${esc(t('back'))}">‹</button><h2>${esc(title)}</h2></header>`;

function title() {
  showScreen(`<div class="title"><div class="mark" aria-hidden="true">🍸</div><h1>${esc(t('title'))}</h1><p>${esc(t('tagline'))}</p>
    <div class="col"><button type="button" class="btn primary" data-act="levels">${esc(t('play'))}</button>
    <button type="button" class="btn" data-act="howto">${esc(t('howto'))}</button>
    <button type="button" class="btn" data-act="settings">${esc(t('settings'))}</button></div>
    <p class="small" style="margin-top:22px">${esc(t('credits'))}</p></div>`, 'title');
}

function levels() {
  const rows = LEVELS.map((lv) => {
    const open = lv.id <= save.unlocked, st = save.best[lv.id] || 0;
    return `<button type="button" class="level" data-act="start" data-id="${lv.id}" ${open ? '' : 'disabled'}>
      <span class="n">${lv.id}</span><span><b>${esc(nm(lv))}</b><small>${open ? esc(lv.recipes.map((r) => E.recipeName(r, lang())).join(' · ')) : esc(t('locked'))}</small></span>
      <span class="st" aria-label="${esc(t('stars', { n: st, t: 3 }))}">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span></button>`;
  }).join('');
  showScreen(`${head(t('evenings'))}<div class="levels">${rows}</div>
    <p class="small">${esc(t('stars', { n: E.totalStars(save), t: LEVELS.length * 3 }))} · ${esc(t('tips', { n: fmt(save.tips) }))} · ${esc(t('served', { n: save.served }))}</p>`, 'levels');
}

function howto() { showScreen(`${head(t('howto'))}<ol class="howto">${t('howtoText').map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`, 'howto'); }

function settingsScreen() {
  const seg = (key, opts, value) => `<fieldset><legend>${esc(t(`set.${key}`))}</legend><div class="chips">${opts.map(([v, label]) => `<button type="button" class="chip" data-act="set" data-key="${key}" data-v="${v}" aria-pressed="${String(value) === String(v)}">${esc(label)}</button>`).join('')}</div></fieldset>`;
  showScreen(`${head(t('settings'))}${seg('lang', [['it', 'Italiano'], ['en', 'English']], lang())}${seg('sound', [[true, t('set.on')], [false, t('set.off')]], settings.sound)}${seg('bigtext', [[true, t('set.on')], [false, t('set.off')]], settings.bigtext)}`, 'settings');
}

/* ---------- the evening ---------- */
function start(id) {
  level = LEVEL[id];
  ev = E.newEvening(id);
  mode = 'play';
  screenEl.hidden = true;
  sheet.hidden = true;
  playEl.hidden = false;
  buildDesk();
  scene.resize();
  placeHits();
  newDrink();
}

function newDrink() {
  bar = B.newBar();
  waited = 0;
  peeked = false;
  holding = false;
  deskKey = '';
  const r = recipe(), order = E.current(ev);
  $('.lv').textContent = nm(level);
  $('.count').textContent = t('hud.order', { i: ev.i + 1, n: ev.orders.length });
  $('.patience').hidden = !level.patience;
  $('.bubble').innerHTML = `<b>${esc(order.customer.name)}:</b> «${esc(order.customer[lang()].replace('{drink}', nm(r)))}»`;
  ticket();
}

function ticket() {
  const r = recipe();
  if (!r) return;
  const show = level.doses || peeked;
  const poured = { ...bar.inTool };
  for (const [k, v] of Object.entries(bar.inGlass)) poured[k] = (poured[k] || 0) + v;
  const done = (id, cl) => level.guided && (poured[id] || 0) >= cl - 0.25;
  const line = (id, cl, top) => `<li class="${done(id, cl * (top ? 0.6 : 1)) ? 'done' : ''}">${esc(nm(BOTTLE[id]))} <b>${top ? `${esc(t('ticket.top'))}${show ? ` ~${fmt(cl)}` : ''}` : show ? `${fmt(cl)} cl` : esc(t('ticket.hidden'))}</b></li>`;
  $('.ticket').innerHTML = `<div class="ticket-kicker">${esc(t('ticket.objective'))}</div><h3>${esc(nm(r))}</h3><span class="meta">${esc(nm(GLASS[r.glass]))} · ${esc(t(r.ice ? 'ticket.ice' : 'ticket.noIce'))} · ${esc(nm(TOOLS.find((x) => x.id === TOOL_FOR[r.method])))}</span>
    <ul>${r.parts.map(([id, cl]) => line(id, cl, false)).join('')}${r.top.map(([id, cl]) => line(id, cl, true)).join('')}${r.garnish ? `<li>${GARNISH[r.garnish].icon} ${esc(nm(GARNISH[r.garnish]))}</li>` : ''}
    ${show ? '' : `<li><button type="button" data-act="peek">${esc(t('ticket.book'))}</button></li>`}</ul>`;
}

function buildDesk() {
  $('.glasses').innerHTML = GLASSES.map((g) => `<button type="button" data-act="glass" data-id="${g.id}">${svg(ICON[g.id])}<span>${esc(nm(g))}</span></button>`).join('');
  $('.tools').innerHTML = `<button type="button" data-act="ice"><span class="ic" aria-hidden="true">🧊</span><span>${esc(t('ice'))}</span></button>${TOOLS.map((x) => `<button type="button" data-act="tool" data-id="${x.id}">${svg(ICON[x.id])}<span>${esc(nm(x))}</span></button>`).join('')}`;
  $('.garnishes').innerHTML = GARNISHES.map((g) => `<button type="button" data-act="garnish" data-id="${g.id}"><span class="ic" aria-hidden="true">${g.icon}</span><span>${esc(nm(g).split(' ').pop())}</span></button>`).join('');
  $('.glasses').setAttribute('aria-label', t('glass'));
  $('.tools').setAttribute('aria-label', t('tool'));
  $('.garnishes').setAttribute('aria-label', t('garnish'));
  $('[data-act="bin"]').setAttribute('aria-label', t('act.bin'));
  $('[data-act="bin"]').title = t('act.bin');
  $('[data-act="menu"]').setAttribute('aria-label', t('hud.menu'));
  deskKey = '';
}

/** Invisible buttons over the bottles of the picture. */
function placeHits() {
  $('.hits').innerHTML = BOTTLES.map((b) => {
    const p = SPOTS[b.id];
    const st = `left:${((p.x - SPOT_SIZE.w / 2) / SW) * 100}%;top:${((p.y - SPOT_SIZE.h) / SH) * 100}%;width:${(SPOT_SIZE.w / SW) * 100}%;height:${((SPOT_SIZE.h + 6) / SH) * 100}%`;
    return `<button type="button" data-act="bottle" data-id="${b.id}" style="${st}" aria-label="${esc(nm(b))}"></button>`;
  }).join('');
}

function guide() {
  if (!level?.guided) return null;
  const s = B.nextStep(recipe(), bar);
  if (s.kind === 'bottle' && bar.hand === s.id) return { ...s, kind: 'pour' };
  // the big button pours while a bottle is in hand: put it back first
  if (bar.hand && s.kind !== 'bottle') return { kind: 'putback', id: bar.hand };
  return s;
}

function hintText(s) {
  if (!s) return '';
  const x = s.kind === 'glass' ? nm(GLASS[s.id]) : s.kind === 'tool' ? nm(TOOLS.find((o) => o.id === s.id)) : s.kind === 'garnish' ? nm(GARNISH[s.id]) : s.id ? nm(BOTTLE[s.id]) : '';
  if (s.kind === 'pour') return t('hint.bottle', { x, cl: fmt(s.cl) });
  if (s.kind === 'ice') return t('hint.ice');
  if (s.kind === 'putback') return t('hint.putback', { x });
  return t(`hint.${s.kind}`, { x, cl: s.cl ? fmt(s.cl) : '' });
}

/** Updates buttons only when something they show has changed. */
function refreshDesk() {
  const r = recipe();
  const g = guide();
  const handAmount = bar.hand ? (bar.inTool[bar.hand] || 0) + (bar.inGlass[bar.hand] || 0) : 0;
  const key = JSON.stringify([bar.glass, bar.ice, bar.tool, bar.hand, bar.strained, bar.garnish, Math.round(handAmount * 10), Math.round(bar.worked * 50), B.total(bar.inGlass) > 0, g && [g.kind, g.id], holding, lang()]);
  if (key === deskKey) return;
  deskKey = key;
  const empty = !B.total(bar.inGlass) && !B.total(bar.inTool);
  desk.querySelectorAll('.glow').forEach((el) => el.classList.remove('glow'));
  // the glass cannot change once something is in it: its row becomes the garnishes
  const garnishing = !B.canPickGlass(bar);
  desk.querySelector('.glasses').hidden = garnishing;
  desk.querySelector('.garnishes').hidden = !garnishing;
  for (const el of desk.querySelectorAll('[data-act="glass"]')) { el.setAttribute('aria-pressed', String(bar.glass === el.dataset.id)); el.disabled = !B.canPickGlass(bar); }
  const ice = desk.querySelector('[data-act="ice"]');
  ice.setAttribute('aria-pressed', String(bar.ice)); ice.disabled = !bar.glass || B.total(bar.inGlass) > 0;
  for (const el of desk.querySelectorAll('[data-act="tool"]')) { el.setAttribute('aria-pressed', String(bar.tool === el.dataset.id)); el.disabled = !B.canPickTool(bar); }
  for (const el of desk.querySelectorAll('[data-act="garnish"]')) { el.setAttribute('aria-pressed', String(bar.garnish === el.dataset.id)); el.disabled = !bar.glass; }
  const act = desk.querySelector('.act'), label = act.querySelector('.label'), meter = act.querySelector('.meter'), read = act.querySelector('.read');
  const set = (el, k, v) => { el.style[k] = `${Math.max(0, Math.min(100, v * 100))}%`; };
  meter.hidden = true; read.textContent = '';
  if (bar.hand) {
    const where = B.target(bar);
    label.textContent = `${t('act.pour')} · ${nm(BOTTLE[bar.hand])}`;
    act.disabled = !where;
    read.textContent = t('poured', { n: fmt(handAmount) });
    const want = r && [...r.parts, ...r.top].find(([id]) => id === bar.hand)?.[1];
    if (level.doses && want) {
      const span = want * 1.6;
      meter.hidden = false;
      set(act.querySelector('.fill'), 'width', handAmount / span);
      const band = act.querySelector('.band'); set(band, 'left', (want * 0.88) / span); set(band, 'width', (want * 0.24) / span);
      set(act.querySelector('.mark'), 'left', want / span);
    }
    if (!where) label.textContent = t('act.first');
  } else if (B.canWork(bar)) {
    const m = WORK[bar.tool === 'shaker' ? 'shake' : 'stir'];
    label.textContent = t(bar.tool === 'shaker' ? 'act.shake' : 'act.stir');
    act.disabled = false;
    meter.hidden = false;
    set(act.querySelector('.fill'), 'width', bar.worked / 1.6);
    const band = act.querySelector('.band'); set(band, 'left', m.band[0] / 1.6); set(band, 'width', (m.band[1] - m.band[0]) / 1.6);
    set(act.querySelector('.mark'), 'left', 1 / 1.6);
  } else {
    label.textContent = !bar.glass || !bar.tool ? t('act.first') : t('act.pick');
    act.disabled = true;
  }
  act.classList.toggle('down', holding);
  // one button beside the big one: strain while there is something to strain, then serve
  const side = desk.querySelector('.side');
  const straining = (bar.tool === 'mixing' || bar.tool === 'shaker') && !bar.strained;
  side.dataset.act = straining ? 'strain' : 'serve';
  side.textContent = t(straining ? 'act.strain' : 'act.serve');
  side.disabled = straining ? !B.canStrain(bar) : !B.canServe(bar);
  $('[data-act="bin"]').disabled = empty && !bar.glass && !bar.tool;
  $('.hint').textContent = hintText(g) || (bar.hand && B.target(bar) ? t('act.hold') : '');
  if (g) {
    const target = { glass: `[data-act="glass"][data-id="${g.id}"]`, ice: '[data-act="ice"]', tool: `[data-act="tool"][data-id="${g.id}"]`, pour: '.act', work: '.act', strain: '[data-act="strain"]', garnish: `[data-act="garnish"][data-id="${g.id}"]`, serve: '[data-act="serve"]' }[g.kind];
    if (target) desk.querySelector(target)?.classList.add('glow');
  }
  if (level.guided) ticket();
}

function serve(left = false) {
  holding = false;
  audio.pour(false);
  const r = recipe();
  const res = left ? { score: 0, stars: 0, notes: [{ key: 'left' }], tip: 0 } : judge(r, bar, { waited });
  if (peeked) res.tip = Math.max(0, Math.round((res.tip - 1) * 10) / 10);
  const last = E.record(ev, res);
  if (res.stars >= 2) { audio.good(); ui.smile = true; } else audio.bad();
  const name = (id) => nm(BOTTLE[id]);
  const notes = res.notes.length ? res.notes.slice(0, 6).map((n) => `<li>${esc(t(`judge.${n.key}`, { b: n.bottle ? name(n.bottle) : '', got: fmt(n.got || 0), want: fmt(n.want || 0) }))}</li>`).join('') : `<li>${esc(t('judge.perfect'))}</li>`;
  openSheet(`<div class="card"><h2>${esc(nm(r))}</h2>
    <div class="st" aria-label="${esc(t('stars', { n: res.stars, t: 3 }))}">${'★'.repeat(res.stars)}${'☆'.repeat(3 - res.stars)}</div>
    <div class="big">${esc(t('result.score', { n: res.score }))}</div>
    <blockquote>«${esc(t('reaction')[res.stars])}»</blockquote>
    <ul>${notes}</ul><p>${esc(t('result.tip', { n: fmt(res.tip) }))}</p>
    <button type="button" class="btn primary wide" data-act="${last ? 'close' : 'next'}">${esc(t(last ? 'result.last' : 'result.next'))}</button></div>`);
}

function closeEvening() {
  const out = E.close(save, ev);
  persist();
  const nextLv = LEVEL[level.id + 1];
  const opened = out.passed && nextLv;
  openSheet(`<div class="card"><h2>${esc(t(out.passed ? 'end.passed' : 'end.failed'))}</h2>
    <div class="st">${'★'.repeat(out.stars)}${'☆'.repeat(3 - out.stars)}</div>
    <p>${esc(t('end.good', { g: out.good, n: ev.orders.length }))} · ${esc(t('tips', { n: fmt(out.tips) }))}</p>
    ${opened ? `<p><b>${esc(t('end.unlocked', { x: nm(nextLv) }))}</b></p>` : out.passed ? `<p>${esc(t('end.allDone'))}</p>` : ''}
    <button type="button" class="btn primary wide" data-act="levels">${esc(t('end.list'))}</button>
    <button type="button" class="btn wide" data-act="again">${esc(t('end.again'))}</button></div>`);
}

function openSheet(html) { sheet.innerHTML = html; sheet.hidden = false; sheet.querySelector('button')?.focus({ preventScroll: true }); }
function menu() {
  holding = false;
  openSheet(`<div class="card"><h2>${esc(nm(level))}</h2>
    <button type="button" class="btn primary wide" data-act="resume">▶</button>
    <button type="button" class="btn wide" data-act="levels">${esc(t('evenings'))}</button>
    <button type="button" class="btn wide" data-act="settings">${esc(t('settings'))}</button></div>`);
}

/* ---------- input ---------- */
const actions = {
  title, levels, howto, settings: settingsScreen,
  start: (el) => start(+el.dataset.id),
  again: () => start(level.id),
  menu, resume: () => { sheet.hidden = true; },
  next: () => { sheet.hidden = true; newDrink(); },
  close: closeEvening,
  glass: (el) => { if (B.pickGlass(bar, el.dataset.id)) audio.clink(); },
  ice: () => { if (B.toggleIce(bar)) audio.clink(); },
  tool: (el) => { if (B.pickTool(bar, el.dataset.id)) audio.tap(); },
  garnish: (el) => { if (B.garnish(bar, el.dataset.id)) audio.tap(); },
  bottle: (el) => { if (B.take(bar, el.dataset.id)) audio.tap(); },
  strain: () => { if (B.strain(bar)) { ui.straining = 0.9; audio.pour(true); setTimeout(() => audio.pour(false), 500); } },
  serve: () => serve(),
  bin: () => { bar = B.newBar(); deskKey = ''; audio.bad(); },
  peek: () => { peeked = true; ticket(); },
  set: (el) => {
    const v = el.dataset.v;
    if (el.dataset.key === 'lang') i18n.setLang(v);
    else { settings[el.dataset.key] = v === 'true'; store(SETTINGS_KEY, settings); }
    audio.enabled = settings.sound;
    document.body.classList.toggle('bigtext', settings.bigtext);
    settingsScreen();
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.dataset.act === 'hold') return;
  audio.unlock();
  actions[el.dataset.act]?.(el);
  deskKey = '';
});

const act = $('.act');
const press = (on) => { if (on && act.disabled) return; holding = on; if (on) audio.unlock(); deskKey = ''; };
act.addEventListener('pointerdown', (e) => { e.preventDefault(); try { act.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ } press(true); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(type, () => press(false));
act.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  if (mode !== 'play' || !sheet.hidden || e.repeat) return;
  if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement === act || document.activeElement === document.body) { e.preventDefault(); press(true); } }
  if (e.key === 'Escape') menu();
});
document.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') press(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { press(false); audio.pour(false); } });
window.addEventListener('resize', () => scene.resize());
i18n.onChange(() => { document.documentElement.lang = lang(); if (mode === 'play') { buildDesk(); placeHits(); ticket(); } });

/* ---------- the clock ---------- */
function step(dt) {
  if (mode !== 'play' || !sheet.hidden || !ev) return;
  ui.pouring = false; ui.working = false;
  if (holding && bar.hand) {
    const where = B.pour(bar, BOTTLE[bar.hand].rate * dt);
    ui.pouring = !!where;
    audio.pour(!!where, BOTTLE[bar.hand].rate > 3);
  } else if (holding && B.canWork(bar)) {
    ui.working = B.work(bar, dt);
    audio.shake(dt);
  } else audio.pour(false);
  ui.straining = Math.max(0, ui.straining - dt);
  waited += dt;
  if (level.patience) {
    const left = 1 - waited / level.patience;
    const bar$ = $('.patience i');
    bar$.style.transform = `scaleX(${Math.max(0, left)})`;
    bar$.style.background = left < 0.25 ? 'var(--red)' : left < 0.5 ? 'var(--brass)' : 'var(--green)';
    if (left <= 0) { serve(true); return; }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) step(dt);
  if (mode === 'play' && ev && sheet.hidden) {
    refreshDesk();
    const g = guide();
    const glow = g && (g.kind === 'pour' ? null : g.kind === 'putback' ? { kind: 'bottle', id: g.id } : g.kind === 'work' || g.kind === 'strain' ? { kind: g.kind } : g);
    scene.draw(bar, { ...ui, glow, cap: bar.glass ? GLASS[bar.glass].cap : 30 }, dt);
    ui.smile = false;
  }
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
document.documentElement.lang = lang();
document.body.classList.toggle('bigtext', !!settings.bigtext);
document.body.classList.toggle('calm', matchMedia('(prefers-reduced-motion: reduce)').matches);
title();
registerSW();
requestAnimationFrame(frame);

/** Hooks for tests. */
window.__banco = {
  get save() { return save; }, get ev() { return ev; }, get bar() { return bar; }, get mode() { return mode; }, get sheetOpen() { return !sheet.hidden; },
  freeze(v = true) { frozen = v; },
  start,
  /** Holds the big button for ms milliseconds of game time. */
  hold(ms) { holding = true; for (let left = ms; left > 0; left -= 16) step(Math.min(16, left) / 1000); holding = false; step(0); deskKey = ''; },
  wait(ms) { for (let left = ms; left > 0 && mode === 'play' && sheet.hidden; left -= 100) step(Math.min(100, left) / 1000); },
  perfect() { bar = B.perfect(recipe()); deskKey = ''; },
  serve: () => serve(),
};
document.documentElement.dataset.ready = '1';
