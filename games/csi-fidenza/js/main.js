/* Voci di Nebbia — interfaccia e regia.
   Collega motore (js/engine), casi (js/cases), mondo 3D (js/render) e audio. */
import { createI18n } from '../../_kit/i18n.js';
import { STRINGS } from './strings.js';
import { CASES, caseById } from './cases/index.js';
import { perform, available, lockedByTrust, rumourStatus, factsForSlot, hint as engineHint, outOfTime, costOf, SLOTS, DIFF_RULES, trustMinOf, meets } from './engine/run.js';
import { newCampaign, startCase, campaignAccuse, campaignOutOfTime, ending } from './engine/campaign.js';
import { pickStore, loadSettings, saveSettings, loadCampaign, saveCampaign, clearCampaign } from './engine/save.js';
import * as AU from './audio.js';
import { h, $, clear, wait } from './ui/dom.js';
import { runLab } from './ui/lab.js';
import { avatarSVG } from './looks.js';
import { ENDINGS } from './cases/endings.js';

const defaultLang = (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';
const i18n = createI18n(STRINGS, defaultLang);
const t = (k, v) => i18n.t(k, v);
const L = (o) => (o ? (o[i18n.getLang()] ?? o.it ?? '') : '');

const { store, persistent } = pickStore();
const settings = loadSettings(store);
let camp = loadCampaign(store);
let cd = null; // caso corrente
let world = null; // mondo 3D (o null in 2D)
let use3D = false;
const portraits = {};
const view = { tab: null, person: null, busy: false };

const reducedMotion = () => settings.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ======================== utilità ======================== */
function fmtClock(min) { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
function fmtCost(min) { if (min < 60) return `${min} min`; const hh = Math.floor(min / 60), mm = min % 60; return mm ? `${hh} h ${mm}` : `${hh} h`; }
function personName(pid) { return L(cd?.people[pid]?.name) || pid; }
function portrait(pid) {
  if (pid === 'narr') return null;
  if (portraits[pid]) return portraits[pid];
  const look = cd?.people[pid]?.look || pid;
  return avatarSVG(look);
}
function save() { if (camp) saveCampaign(store, camp); }
function persistSettings() { saveSettings(store, settings); AU.setVolumes(settings.music, settings.sfx, settings.muted); }

function toast(text, kind = '') {
  const el = h('div', { class: `toast ${kind}` }, text);
  $('toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3200);
}

function modal(title, body, buttons = [{ label: t('ok'), value: true, primary: true }]) {
  return new Promise((resolve) => {
    const m = $('modal');
    clear(m);
    const box = h('div', { class: 'modal-box card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [
      title ? h('h2', {}, title) : null,
      typeof body === 'string' ? h('p', {}, body) : body,
      h('div', { class: 'modal-btns' }, buttons.map((b) => h('button', { class: `btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}`, type: 'button', onclick: () => { m.hidden = true; AU.sfx.tap(); resolve(b.value); } }, b.label))),
    ]);
    m.append(box);
    m.hidden = false;
    box.querySelector('button')?.focus();
  });
}

/* ======================== dialoghi ======================== */
let sayResolve = null, typing = null;
function textDelay() { return settings.textSpeed === 'instant' || reducedMotion() ? 0 : settings.textSpeed === 'slow' ? 34 : 18; }

async function say(lines, opts = {}) {
  const box = $('talk');
  box.hidden = false;
  document.body.classList.add('talking');
  for (const line of lines) {
    const who = line.who;
    const text = L(line.t) || line.text || '';
    $('talk-name').textContent = who === 'narr' ? '' : who === 'agnese' ? personName('agnese') : personName(who);
    $('talk-role').textContent = who === 'narr' || !cd?.people[who] ? '' : L(cd.people[who].role);
    const img = $('talk-portrait');
    const src = portrait(who);
    img.hidden = !src; if (src) img.src = src;
    box.classList.toggle('narr', who === 'narr');
    if (world && who !== 'narr' && who !== 'agnese') {
      world.expression(who, line.mood || 'neutral');
      if (line.g) world.gesture(who, line.g);
      world.talk(who, true);
    }
    AU.sfx.paper();
    await typeText($('talk-text'), text);
    if (world && who !== 'narr') world.talk(who, false);
    if (opts.noWait) continue;
    await new Promise((r) => { sayResolve = r; });
  }
  if (!opts.keep) { box.hidden = true; document.body.classList.remove('talking'); }
}

function typeText(el, text) {
  return new Promise((res) => {
    const d = textDelay();
    if (typing) typing.finish();
    if (!d) { el.textContent = text; res(); return; }
    let i = 0;
    el.textContent = '';
    const id = setInterval(() => {
      i += 2;
      el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(id); typing = null; res(); }
    }, d);
    typing = { finish: () => { clearInterval(id); typing = null; el.textContent = text; res(); } };
  });
}

function advanceTalk() {
  if (typing?.finish) { typing.finish(); return; }
  if (sayResolve) { const r = sayResolve; sayResolve = null; AU.sfx.tap(); r(); }
}

/* Consiglio di Tecla (tutorial), non bloccante */
function coach(key) {
  if (!cd?.tutorial || !settings.tutorial || !camp?.current) return;
  const s = camp.current;
  if (s.tutorial[key]) return;
  const step = cd.tutorialSteps?.[key];
  if (!step) return;
  s.tutorial[key] = true;
  const el = $('coach');
  clear(el);
  el.append(h('img', { src: portrait(step.who), alt: '' }), h('div', {}, [h('b', {}, personName(step.who)), h('p', {}, L(step.t))]), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('close'), onclick: hideCoach }, '×'));
  el.hidden = false;
  document.body.style.setProperty('--coach-h', `${el.offsetHeight + 8}px`);
  clearTimeout(coach.tm);
  coach.tm = setTimeout(hideCoach, 11000);
}
function hideCoach() {
  $('coach').hidden = true;
  document.body.style.setProperty('--coach-h', '0px');
}

/* ======================== schermate ======================== */
function screen(content) {
  const sc = $('screen');
  clear(sc);
  if (!content) { sc.hidden = true; return; }
  sc.append(content);
  sc.hidden = false;
  sc.scrollTop = 0;
}

function titleScreen() {
  AU.music(null);
  setPlaying(false);
  const hasSave = !!camp;
  screen(h('div', { class: 'title-screen' }, [
    h('div', { class: 'title-fog' }),
    h('div', { class: 'title-card' }, [
      h('p', { class: 'kicker' }, 'Fidenza · 2026'),
      h('h1', {}, t('title')),
      h('p', { class: 'subtitle' }, t('subtitle')),
      settings.veteran ? h('p', { class: 'veteran' }, t('veteran')) : null,
      persistent === 'memory' ? h('p', { class: 'warn' }, t('storageWarn')) : null,
      h('div', { class: 'menu-col' }, [
        hasSave ? h('button', { class: 'btn primary big', type: 'button', onclick: () => { AU.init(); casesScreen(); } }, t('continue')) : null,
        h('button', { class: `btn ${hasSave ? '' : 'primary'} big`, type: 'button', onclick: () => { AU.init(); newGameScreen(); } }, t('newGame')),
        h('button', { class: 'btn', type: 'button', onclick: () => settingsScreen(titleScreen) }, t('settings')),
        h('button', { class: 'btn ghost', type: 'button', onclick: creditsScreen }, t('credits')),
      ]),
    ]),
  ]));
}

async function newGameScreen() {
  if (camp && !(await modal(t('newGame'), t('resetConfirm'), [{ label: t('cancel'), value: false }, { label: t('confirm'), value: true, danger: true }]))) return;
  let diff = 'normal';
  const opts = h('div', { class: 'diff-list', role: 'radiogroup', 'aria-label': t('difficulty') });
  const draw = () => {
    clear(opts);
    for (const d of ['easy', 'normal', 'hard']) {
      opts.append(h('button', { class: `diff ${d === diff ? 'on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(d === diff), onclick: () => { diff = d; draw(); } }, [h('b', {}, t('diff.' + d)), h('span', {}, t('diffDesc.' + d))]));
    }
  };
  draw();
  const tut = h('input', { type: 'checkbox', checked: settings.tutorial });
  screen(h('div', { class: 'panel-screen card' }, [
    h('h2', {}, t('difficulty')), opts,
    h('label', { class: 'check' }, [tut, h('span', {}, t('tutorialOn'))]),
    h('div', { class: 'row-btns' }, [
      h('button', { class: 'btn', type: 'button', onclick: titleScreen }, t('back')),
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        settings.tutorial = tut.checked; persistSettings();
        clearCampaign(store);
        camp = newCampaign(CASES.map((c) => c.id), { difficulty: diff });
        save();
        openCase(CASES[0].id);
      } }, t('start')),
    ]),
  ]));
}

function casesScreen() {
  setPlaying(false);
  AU.music('town');
  if (camp?.finished && !camp.current) return endingScreen();
  const list = h('div', { class: 'case-list' });
  CASES.forEach((c, i) => {
    const st = camp.cases[c.id];
    const inProgress = camp.current?.caseId === c.id;
    const status = inProgress ? t('inProgress') : t(st.status);
    const card = h('button', { class: `case-card ${st.status}`, type: 'button', disabled: st.status === 'locked', onclick: () => openCase(c.id) }, [
      h('span', { class: 'case-num' }, String(i + 1)),
      h('span', { class: 'case-body' }, [
        h('b', {}, st.status === 'locked' ? '· · ·' : L(c.title)),
        h('span', { class: 'case-tag' }, st.status === 'locked' ? '' : L(c.tagline)),
        h('span', { class: 'case-meta' }, [status, st.stars ? ' · ' + '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars) : '']),
      ]),
    ]);
    list.append(card);
  });
  const cred = h('div', { class: 'cred-line', title: t('credibilityHelp') }, [t('credibility') + ': ', credDots(camp.credibility)]);
  screen(h('div', { class: 'panel-screen card wide' }, [
    h('div', { class: 'screen-head' }, [h('h2', {}, t('cases')), h('span', { class: 'pill' }, t('diff.' + camp.difficulty))]),
    cred, list,
    h('div', { class: 'row-btns' }, [
      h('button', { class: 'btn', type: 'button', onclick: titleScreen }, t('back')),
      h('button', { class: 'btn', type: 'button', onclick: () => settingsScreen(casesScreen) }, t('settings')),
    ]),
  ]));
}

function credDots(n) { return h('span', { class: 'dots', 'aria-label': `${n}/3` }, [0, 1, 2].map((i) => h('i', { class: i < n ? 'on' : '' }))); }

function settingsScreen(back) {
  const row = (label, ctrl) => h('label', { class: 'set-row' }, [h('span', {}, label), ctrl]);
  const range = (key) => { const r = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: settings[key] }); r.oninput = () => { settings[key] = +r.value; persistSettings(); }; return r; };
  const select = (key, opts, map = (v) => v, unmap = (v) => v) => {
    const s = h('select', {}, Object.entries(opts).map(([v, lab]) => h('option', { value: v, selected: map(settings[key]) === v }, lab)));
    s.onchange = () => { settings[key] = unmap(s.value); persistSettings(); applySettings(); };
    return s;
  };
  const mute = h('input', { type: 'checkbox', checked: settings.muted });
  mute.onchange = () => { settings.muted = mute.checked; persistSettings(); };
  const lang = h('select', {}, [h('option', { value: 'it', selected: i18n.getLang() === 'it' }, 'Italiano'), h('option', { value: 'en', selected: i18n.getLang() === 'en' }, 'English')]);
  lang.onchange = () => { i18n.setLang(lang.value); settingsScreen(back); };
  const motionMap = (v) => (v === null || v === undefined ? 'system' : v ? 'on' : 'off');
  const motionUnmap = (v) => (v === 'system' ? null : v === 'on');
  screen(h('div', { class: 'panel-screen card' }, [
    h('h2', {}, t('settingsTitle')),
    row(t('language'), lang),
    row(t('music'), range('music')),
    row(t('sfx'), range('sfx')),
    row(t('mute'), mute),
    row(t('quality'), select('quality', STRINGS[i18n.getLang()].qualityOpt)),
    row(t('view'), select('view', STRINGS[i18n.getLang()].viewOpt)),
    row(t('motion'), select('reducedMotion', STRINGS[i18n.getLang()].motionOpt, motionMap, motionUnmap)),
    row(t('textSpeed'), select('textSpeed', STRINGS[i18n.getLang()].textSpeedOpt)),
    h('div', { class: 'row-btns' }, [
      h('button', { class: 'btn danger ghost', type: 'button', onclick: async () => {
        if (await modal(t('resetSave'), t('resetConfirm'), [{ label: t('cancel'), value: false }, { label: t('confirm'), value: true, danger: true }])) { clearCampaign(store); camp = null; titleScreen(); }
      } }, t('resetSave')),
      h('button', { class: 'btn primary', type: 'button', onclick: back }, t('back')),
    ]),
  ]));
}

function creditsScreen() {
  screen(h('div', { class: 'panel-screen card' }, [
    h('h2', {}, t('credits')),
    h('p', {}, t('creditsText')),
    h('div', { class: 'row-btns' }, [h('button', { class: 'btn primary', type: 'button', onclick: titleScreen }, t('back'))]),
  ]));
}

function applySettings() {
  document.documentElement.classList.toggle('reduce-motion', reducedMotion());
  if (world) { world.setQuality(settings.quality); world.setReducedMotion(reducedMotion()); }
}

/* ======================== gioco ======================== */
function setPlaying(on) {
  document.body.classList.toggle('playing', on);
  $('hud').hidden = !on; $('tabs').hidden = !on;
  if (!on) { closeSheet(); $('talk').hidden = true; hideCoach(); }
}

async function ensureWorld() {
  const want3D = settings.view === '3d' || (settings.view === 'auto' && webgl);
  if (!want3D) {
    if (world) { world.dispose(); world = null; }
    use3D = false;
    return;
  }
  if (world) return;
  try {
    const mod = await import('./render/world.js');
    world = new mod.World($('view'), { quality: settings.quality, reducedMotion: reducedMotion() });
    world.on('pick', onPick);
    use3D = true;
  } catch (e) {
    console.warn('3D non disponibile', e);
    world = null; use3D = false;
    toast(t('noWebgl'));
  }
}

async function openCase(id) {
  const c = caseById(id);
  const st = camp.cases[id];
  if (!c || st.status === 'locked') return;
  cd = c;
  let fresh = false;
  if (!camp.current || camp.current.caseId !== id) {
    if (st.status !== 'open' && !(await modal(L(c.title), t('restartCase') + '?', [{ label: t('cancel'), value: false }, { label: t('confirm'), value: true, primary: true }]))) return;
    if (st.status !== 'open') st.status = 'open';
    startCase(camp, c);
    fresh = true;
    save();
  }
  screen(h('div', { class: 'loading' }, [h('div', { class: 'spinner' }), h('p', {}, t('loading'))]));
  await ensureWorld();
  document.body.classList.toggle('mode-2d', !use3D);
  document.body.dataset.season = c.season;
  if (use3D) {
    try {
      await world.loadCase(c);
      for (const pid of Object.keys(c.people)) { const src = world.portrait(pid); if (src) portraits[pid] = src; }
    } catch (e) {
      console.warn('scena non caricata', e);
      world.dispose(); world = null; use3D = false; document.body.classList.add('mode-2d');
    }
  }
  screen(null);
  setPlaying(true);
  AU.music('town');
  refresh();
  if (fresh) {
    if (world) world.overview();
    AU.sfx.bell();
    await say(c.intro);
    coach('start');
  }
  if (!use3D) openTab('scene');
}

function refresh() {
  const s = camp.current;
  if (!s || !cd) return;
  $('hud-case').textContent = `${t('caseN', { n: cd.num })} · ${L(cd.title)}`;
  $('hud-clock').textContent = fmtClock(s.clock);
  $('hud-left').textContent = t('timeLeft', { h: fmtCost(s.timeLeft) });
  $('hud-bar').style.width = `${Math.max(0, (s.timeLeft / s.budget) * 100)}%`;
  $('hud-bar').classList.toggle('low', s.timeLeft < 120);
  const bz = $('hud-buzz'); clear(bz); bz.append(...[0, 1, 2].map((i) => h('i', { class: i < s.buzz ? 'on' : '' })));
  const cr = $('hud-cred'); clear(cr); cr.append(credDots(camp.credibility));
  // badge sulle schede
  const nTests = available(cd, s).filter((a) => a.type === 'test').length;
  $('tab-lab').dataset.badge = nTests || '';
  const open = Object.keys(s.rumours).filter((r) => rumourStatus(cd, s, r) === 'open').length;
  $('tab-rumours').dataset.badge = open || '';
  if (world) {
    world.setTime(s.clock);
    const spots = [];
    const seen = new Set();
    for (const a of cd.actions.filter((x) => x.type === 'search')) {
      if (seen.has(a.spot)) continue;
      const sameSpot = cd.actions.filter((x) => x.type === 'search' && x.spot === a.spot);
      const done = sameSpot.every((x) => s.done[x.id]);
      const can = sameSpot.some((x) => meets(cd, s, x));
      seen.add(a.spot);
      spots.push({ id: a.id, spot: a.spot, state: done ? 'done' : can ? 'new' : 'locked' });
    }
    world.setSpots(spots);
    world.setTalkable(Object.keys(cd.people).filter((p) => !cd.people[p].team));
  }
  if (view.tab) renderTab();
}

/* ---------- eventi del motore ---------- */
function handleEvents(ev) {
  let fact = false;
  for (const e of ev) {
    if (e.type === 'sample') { AU.sfx.sample(); toast(t('gotSample', { name: L(cd.samples[e.id].name) }), 'sample'); coach('sample'); }
    if (e.type === 'fact') { fact = true; AU.sfx.fact(); toast(t('gotFact', { name: shortText(L(cd.facts[e.id].t)) }), 'fact'); coach('fact'); }
    if (e.type === 'rumour') { AU.sfx.whisper(); toast(`${t('gotRumour')}: “${shortText(L(cd.rumours[e.id].t))}”`, 'rumour'); coach('rumour'); }
    if (e.type === 'refute' && e.heard) { setTimeout(() => AU.sfx.refute(), 500); toast(`${t('refuted')}: “${shortText(L(cd.rumours[e.id].t))}”`, 'refute'); coach('refute'); }
    if (e.type === 'confirm' && e.heard) { setTimeout(() => AU.sfx.confirm(), 500); toast(`${t('confirmed')}: “${shortText(L(cd.rumours[e.id].t))}”`, 'confirm'); }
    if (e.type === 'trust') { (e.delta > 0 ? AU.sfx.trustUp : AU.sfx.trustDown)(); toast(t(e.delta > 0 ? 'trustUp' : 'trustDown', { who: personName(e.who) }), e.delta > 0 ? 'up' : 'down'); if (e.delta < 0 && e.value === 0) coach('trustDown'); }
    if (e.type === 'buzz') { toast(t('buzzUp'), 'down'); coach('buzz'); }
    if (e.type === 'lost') { toast(t('lost', { name: L(cd[e.kind][e.id].name || cd[e.kind][e.id].t) }), 'down'); }
  }
  if (fact && SLOTS.every((sl) => factsForSlot(cd, camp.current, sl).length)) coach('ready');
}

function shortText(s, n = 70) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

async function doAction(a) {
  if (view.busy) return null;
  const s = camp.current;
  view.busy = true;
  try {
    AU.sfx.tick();
    const ev = perform(cd, s, a.id);
    save();
    return ev;
  } finally { view.busy = false; }
}

async function checkTime() {
  const s = camp.current;
  if (!s || s.outcome || !outOfTime(cd, s)) return;
  const ex = !s.extended;
  const choice = await modal(t('noMoreTime'), ex ? `${t('outOfTime', { time: fmtClock(s.clock) })} ${t('extendOffer', { h: fmtCost((cd.extension ?? 3) * 60) })}` : t('outOfTime', { time: fmtClock(s.clock) }),
    ex ? [{ label: t('goAccuse'), value: 'board' }, { label: t('extendTake'), value: 'extend', primary: true }] : [{ label: t('goAccuse'), value: 'board', primary: true }]);
  if (choice === 'extend') { campaignOutOfTime(camp, cd); save(); refresh(); }
  else openTab('board');
}

/* ---------- scelta nella scena ---------- */
function onPick(p) {
  if (view.busy || !$('talk').hidden) return;
  if (p.type === 'spot') {
    const a = cd.actions.find((x) => x.id === p.id);
    const sameSpot = cd.actions.filter((x) => x.type === 'search' && x.spot === a.spot);
    const next = sameSpot.find((x) => meets(cd, camp.current, x)) || a;
    openSearch(next);
  } else if (p.type === 'npc') {
    openPerson(p.id);
  }
}

/* ======================== schede ======================== */
function openSheet() { $('sheet').hidden = false; document.body.classList.add('sheet-open'); }
function closeSheet() {
  $('sheet').hidden = true; document.body.classList.remove('sheet-open');
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.remove('on'));
  if (view.person && world) { view.person = null; world.overview(); }
  view.tab = null; view.person = null;
  if (camp?.current) AU.music('town');
}

function openTab(tab) {
  if (!camp?.current) return;
  if (tab === 'hint') return showHint();
  if (tab === 'menu') return pauseMenu();
  // stessa scheda: chiude solo se si è già sull'elenco; da un dettaglio torna all'elenco
  if (view.tab === tab && !view.person && !view.search && !$('sheet').hidden) { closeSheet(); return; }
  if ((view.person || view.search) && world) world.overview();
  view.tab = tab; view.person = null; view.search = null; view.test = null;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  AU.music(tab === 'lab' ? 'lab' : tab === 'board' ? 'board' : 'town');
  renderTab();
  openSheet();
}

function sheetHead(title, extra) {
  return h('div', { class: 'sheet-head' }, [h('h2', {}, title), extra || null, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('close'), onclick: closeSheet }, '×')]);
}

function renderTab() {
  const body = $('sheet');
  clear(body);
  const s = camp.current;
  if (!s) return;
  if (view.person) return renderPerson(body, view.person);
  if (view.search) return renderSearch(body, view.search);
  if (view.tab === 'scene') return renderPlaces(body);
  if (view.tab === 'people') return renderPeople(body);
  if (view.tab === 'lab') return renderLab(body);
  if (view.tab === 'rumours') return renderRumours(body);
  if (view.tab === 'board') return renderBoard(body);
}

/* ---------- luoghi ---------- */
function renderPlaces(body) {
  const s = camp.current;
  body.append(sheetHead(t('tabs.scene')));
  const list = h('div', { class: 'list' });
  for (const a of cd.actions.filter((x) => x.type === 'search' || x.type === 'special')) {
    const done = s.done[a.id];
    const can = meets(cd, s, a);
    if (a.type === 'special' && !can && !done) continue;
    list.append(h('button', { class: `item ${done ? 'done' : ''}`, type: 'button', disabled: !can, onclick: () => openSearch(a) }, [
      h('span', { class: `ico ico-${a.type === 'special' ? 'team' : 'search'}` }),
      h('span', { class: 'item-body' }, [h('b', {}, L(a.label)), h('small', {}, done ? t('searched') : can ? fmtCost(costOf(cd, s, a)) : t('unavailable'))]),
    ]));
  }
  body.append(list);
  if (use3D) body.append(h('p', { class: 'hint-line' }, t('rotateHint')));
}

function openSearch(a) {
  view.search = a; view.person = null;
  if (!view.tab) { view.tab = 'scene'; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'scene')); }
  if (world && a.spot) world.focusSpot(a.id);
  renderTab(); openSheet();
}

function renderSearch(body, a) {
  const s = camp.current;
  const done = s.done[a.id];
  const can = meets(cd, s, a) && costOf(cd, s, a) <= s.timeLeft;
  body.append(sheetHead(L(a.label)));
  const back = h('button', { class: 'btn ghost', type: 'button', onclick: () => { view.search = null; if (world) world.overview(); renderTab(); } }, t('back'));
  if (done) {
    body.append(h('div', { class: 'card note' }, [h('p', {}, L(a.t))]), gainsList(a), h('div', { class: 'row-btns' }, [back]));
    return;
  }
  const go = h('button', { class: 'btn primary', type: 'button', disabled: !can, onclick: async () => {
    const ev = await doAction(a);
    if (!ev) return;
    renderTab();
    handleEvents(ev);
    refresh();
    if (a.type === 'special' && a.who) await say([{ who: a.who, t: a.t }]);
    checkTime();
  } }, a.type === 'special' ? `${t('confirm')} · ${fmtCost(costOf(cd, s, a))}` : t('searchCost', { c: fmtCost(costOf(cd, s, a)) }));
  body.append(h('p', { class: 'muted' }, a.type === 'special' ? L(a.label) : t('search')), h('div', { class: 'row-btns' }, [back, go]));
}

function gainsList(a) {
  const g = a.gives || {};
  const items = [];
  for (const id of g.samples || []) if (camp.current.samples[id]) items.push(h('li', { class: 'gain sample' }, L(cd.samples[id].name)));
  for (const id of g.facts || []) if (camp.current.facts[id]) items.push(h('li', { class: 'gain fact' }, L(cd.facts[id].t)));
  for (const id of g.rumours || []) if (camp.current.rumours[id]) items.push(h('li', { class: 'gain rumour' }, `“${L(cd.rumours[id].t)}”`));
  return items.length ? h('ul', { class: 'gains' }, items) : null;
}

/* ---------- persone ---------- */
function renderPeople(body) {
  const s = camp.current;
  body.append(sheetHead(t('peopleTitle')));
  const groups = [[t('suspects'), (p) => p.suspect], [t('others'), (p) => !p.suspect && !p.team], [t('team'), (p) => p.team && p !== cd.people.agnese]];
  for (const [label, f] of groups) {
    const ids = Object.keys(cd.people).filter((pid) => f(cd.people[pid]));
    if (!ids.length) continue;
    body.append(h('h3', { class: 'group' }, label));
    const list = h('div', { class: 'list people' });
    for (const pid of ids) {
      const p = cd.people[pid];
      const n = cd.actions.filter((a) => (a.who === pid) && meets(cd, s, a)).length;
      const tr = s.trust[pid];
      list.append(h('button', { class: 'item person', type: 'button', onclick: () => openPerson(pid) }, [
        h('img', { class: 'avatar', src: portrait(pid), alt: '' }),
        h('span', { class: 'item-body' }, [h('b', {}, L(p.name)), h('small', {}, L(p.role)), tr !== undefined ? trustMeter(tr) : null]),
        n ? h('span', { class: 'badge' }, String(n)) : null,
      ]));
    }
    body.append(list);
  }
}

function trustMeter(v) {
  return h('span', { class: `trust t${v}`, title: t('trustLabel') }, [h('span', { class: 'dots' }, [0, 1, 2].map((i) => h('i', { class: i < v ? 'on' : '' }))), ' ', t('trust')[v]]);
}

function openPerson(pid) {
  view.person = pid; view.search = null;
  if (!view.tab) view.tab = 'people';
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'people'));
  if (world) { world.focusPerson(pid).then(() => world.faceCamera(pid)); }
  renderTab(); openSheet();
}

function renderPerson(body, pid) {
  const s = camp.current;
  const p = cd.people[pid];
  const back = h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('back'), onclick: () => { view.person = null; if (world) world.overview(); renderTab(); } }, '‹');
  body.append(h('div', { class: 'sheet-head person-head' }, [back, h('img', { class: 'avatar big', src: portrait(pid), alt: '' }), h('div', {}, [h('h2', {}, L(p.name)), h('small', {}, L(p.role))]), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('close'), onclick: closeSheet }, '×')]));
  if (p.bio) body.append(h('p', { class: 'bio' }, L(p.bio)));
  if (s.trust[pid] !== undefined) body.append(h('div', { class: 'trust-line' }, [t('trustLabel') + ': ', trustMeter(s.trust[pid])]));
  const acts = cd.actions.filter((a) => a.who === pid && meets(cd, s, a));
  const locked = lockedByTrust(cd, s).filter((a) => a.who === pid);
  const list = h('div', { class: 'list questions' });
  for (const a of acts) {
    const enough = costOf(cd, s, a) <= s.timeLeft;
    const label = a.type === 'special' ? L(a.label) : L(a.q);
    list.append(h('button', { class: `item q style-${a.style || 'team'}`, type: 'button', disabled: !enough, onclick: () => ask(a) }, [
      h('span', { class: 'item-body' }, [h('b', {}, label), h('small', {}, [a.style ? h('span', { class: 'style-tag', title: t('styleHelp.' + a.style) }, t('style.' + a.style)) : null, ' · ', fmtCost(costOf(cd, s, a))])]),
    ]));
  }
  if (locked.length) list.append(h('p', { class: 'muted closed' }, `${t('closedUp')} (${locked.length})`));
  if (!acts.length && !locked.length) list.append(h('p', { class: 'muted' }, t('nothingToAsk')));
  body.append(list);
  body.append(h('details', { class: 'legend' }, [h('summary', {}, '?'), h('ul', {}, ['gentle', 'direct', 'evidence', 'rumour'].map((k) => h('li', {}, [h('b', {}, t('style.' + k)) , ': ', t('styleHelp.' + k)])))]));
}

async function ask(a) {
  const ev = await doAction(a);
  if (!ev) return;
  refresh();
  if (a.type === 'special') {
    await say([{ who: a.who, t: a.t }]);
  } else {
    if (world) world.faceCamera(a.who);
    await say([{ who: 'agnese', t: a.q }, { who: a.who, t: a.a, mood: a.mood, g: a.g }]);
  }
  handleEvents(ev);
  refresh();
  checkTime();
}

/* ---------- laboratorio ---------- */
function renderLab(body) {
  const s = camp.current;
  body.append(sheetHead(t('labTitle')));
  if (view.test) {
    const root = h('div', { class: 'lab-root' });
    body.append(root);
    const a = view.test;
    runLab(root, a, { t, L, fmtCost, onMistake: () => { s.timeLeft = Math.max(0, s.timeLeft - 15); s.clock += 15; AU.sfx.error(); refresh(); } }).then(async () => {
      const ev = await doAction(a);
      view.test = null;
      clear(root);
      root.append(h('div', { class: 'card note lab-result' }, [h('p', {}, L(a.t)), h('details', { class: 'how', open: true }, [h('summary', {}, t('how')), h('p', {}, L(a.how))])]),
        h('div', { class: 'row-btns' }, [h('button', { class: 'btn primary', type: 'button', onclick: () => renderTab() }, t('back'))]));
      handleEvents(ev || []);
      refresh();
      checkTime();
    });
    return;
  }
  body.append(h('p', { class: 'muted' }, t('labIntro')));
  const tests = cd.actions.filter((a) => a.type === 'test');
  const avail = tests.filter((a) => meets(cd, s, a));
  const done = tests.filter((a) => s.done[a.id]);
  if (!avail.length && !done.length) body.append(h('p', { class: 'empty' }, t('noTests')));
  const list = h('div', { class: 'list' });
  for (const a of avail) {
    const enough = costOf(cd, s, a) <= s.timeLeft;
    list.append(h('button', { class: 'item', type: 'button', disabled: !enough, onclick: () => { view.test = a; renderTab(); } }, [
      h('span', { class: `ico ico-${a.kind}` }), h('span', { class: 'item-body' }, [h('b', {}, L(a.label)), h('small', {}, t('analyse', { c: fmtCost(costOf(cd, s, a)) }))]),
    ]));
  }
  for (const a of done) list.append(h('details', { class: 'item done' }, [h('summary', {}, [h('span', { class: `ico ico-${a.kind}` }), h('b', {}, L(a.label))]), h('p', {}, L(a.t)), h('p', { class: 'how' }, [h('b', {}, t('how') + ': '), L(a.how)])]));
  body.append(list);
  const samples = Object.keys(s.samples);
  if (samples.length) body.append(h('h3', { class: 'group' }, t('samples')), h('ul', { class: 'chips' }, samples.map((id) => h('li', { class: 'chip sample' }, L(cd.samples[id].name)))));
}

/* ---------- voci ---------- */
function renderRumours(body) {
  const s = camp.current;
  body.append(sheetHead(t('rumoursTitle')));
  const ids = Object.keys(s.rumours);
  if (!ids.length) body.append(h('p', { class: 'empty' }, t('rumoursEmpty')));
  const order = { open: 0, confirmed: 1, refuted: 2 };
  ids.sort((a, b) => order[rumourStatus(cd, s, a)] - order[rumourStatus(cd, s, b)]);
  const list = h('div', { class: 'list rumours' });
  for (const id of ids) {
    const r = cd.rumours[id];
    const st = rumourStatus(cd, s, id);
    list.append(h('div', { class: `rumour ${st}` }, [
      h('p', {}, `“${L(r.t)}”`),
      h('small', {}, [r.from ? t('from', { who: personName(r.from) }) : '', ' · ', h('b', {}, t('rumourStatus.' + st))]),
    ]));
  }
  body.append(list);
}

/* ---------- bacheca e accusa ---------- */
const pick = { culprit: null, means: null, opportunity: null, motive: null };
function renderBoard(body) {
  const s = camp.current;
  if (pick.caseId !== cd.id) Object.assign(pick, { caseId: cd.id, culprit: null, means: null, opportunity: null, motive: null });
  body.append(sheetHead(t('boardTitle')));
  body.append(h('p', { class: 'muted' }, t('boardHelp')));
  // chi
  const suspects = Object.keys(cd.people).filter((p) => cd.people[p].suspect);
  body.append(h('h3', { class: 'group' }, t('who')));
  body.append(h('div', { class: 'suspects' }, suspects.map((pid) => h('button', { class: `suspect ${pick.culprit === pid ? 'on' : ''} ${camp.current.town?.[pid]?.scarred ? 'scarred' : ''}`, type: 'button', 'aria-pressed': String(pick.culprit === pid), onclick: () => { pick.culprit = pid; AU.sfx.paper(); renderTab(); } }, [h('img', { src: portrait(pid), alt: '' }), h('span', {}, L(cd.people[pid].name))]))));
  // come, occasione, perché
  for (const slot of SLOTS) {
    const facts = factsForSlot(cd, s, slot);
    body.append(h('h3', { class: 'group' }, [t('slot.' + slot), h('small', {}, ' — ' + t('slotHelp.' + slot))]));
    if (!facts.length) { body.append(h('p', { class: 'empty small' }, t('noFactsYet'))); continue; }
    body.append(h('div', { class: 'facts-pick' }, facts.map((fid) => h('button', { class: `fact-card ${pick[slot] === fid ? 'on' : ''}`, type: 'button', 'aria-pressed': String(pick[slot] === fid), onclick: () => { pick[slot] = pick[slot] === fid ? null : fid; AU.sfx.paper(); renderTab(); } }, L(cd.facts[fid].t)))));
  }
  const otherFacts = Object.keys(s.facts).filter((f) => !(cd.facts[f].slots || []).length);
  if (otherFacts.length) body.append(h('details', { class: 'other-facts' }, [h('summary', {}, `${t('facts')} (${otherFacts.length})`), h('ul', {}, otherFacts.map((f) => h('li', {}, L(cd.facts[f].t))))]));
  body.append(h('div', { class: 'row-btns sticky' }, [h('button', { class: 'btn primary big accuse', type: 'button', onclick: tryAccuse }, t('accuse'))]));
}

async function tryAccuse() {
  if (!pick.culprit) { toast(t('incomplete'), 'down'); return; }
  const ok = await modal(t('accuse'), t('accuseConfirm', { who: personName(pick.culprit) }), [{ label: t('cancel'), value: false }, { label: t('accuse'), value: true, danger: true }]);
  if (!ok) return;
  const picked = { culprit: pick.culprit, means: pick.means, opportunity: pick.opportunity, motive: pick.motive };
  const caseRef = cd;
  const s = camp.current;
  const v = campaignAccuse(camp, caseRef, picked);
  save();
  closeSheet();
  if (v.correct) {
    AU.sfx.verdict(true);
    AU.music('town');
    if (world) world.overview();
    await say(caseRef.resolve);
    resultScreen(caseRef, s, v);
    return;
  }
  AU.sfx.verdict(false);
  if (v.wrongPerson) {
    await modal(t('verdictWrong'), h('div', {}, [h('p', {}, L(caseRef.wrong[v.wrongPerson])), h('p', { class: 'cred-line' }, [t('credibility') + ': ', credDots(camp.credibility)])]));
  } else {
    await modal(t('verdictWrongFacts'), t('verdictWrongFactsText'));
  }
  if (v.archived) {
    await modal(t('archived'), t('archivedText'));
    casesScreen();
    return;
  }
  toast(t('reopened', { h: fmtCost(s.timeLeft) }));
  refresh();
}

function resultScreen(c, s, v) {
  setPlaying(false);
  const rumours = Object.keys(c.rumours);
  const resolved = rumours.filter((r) => rumourStatus(c, s, r) !== 'open').length;
  const next = CASES[CASES.indexOf(c) + 1];
  screen(h('div', { class: 'panel-screen card result' }, [
    h('p', { class: 'kicker' }, t('caseN', { n: c.num })),
    h('h2', {}, `${t('verdictRight')}: ${L(c.title)}`),
    h('p', { class: 'stars', 'aria-label': `${v.stars}/3` }, '★'.repeat(v.stars) + '☆'.repeat(3 - v.stars)),
    h('dl', { class: 'summary' }, [
      h('dt', {}, t('summary.time')), h('dd', {}, fmtCost(s.budget - s.timeLeft)),
      h('dt', {}, t('summary.rumours')), h('dd', {}, `${resolved}/${rumours.length}`),
      h('dt', {}, t('summary.buzz')), h('dd', {}, String(s.buzz)),
      h('dt', {}, t('summary.hints')), h('dd', {}, String(s.hintsUsed)),
    ]),
    c.epilogue ? h('p', { class: 'epilogue' }, L(c.epilogue)) : null,
    h('div', { class: 'row-btns' }, [
      h('button', { class: 'btn', type: 'button', onclick: casesScreen }, t('toCases')),
      next ? h('button', { class: 'btn primary', type: 'button', onclick: () => openCase(next.id) }, t('nextCase')) : h('button', { class: 'btn primary', type: 'button', onclick: endingScreen }, t('ending')),
    ]),
  ]));
}

function endingScreen() {
  setPlaying(false);
  AU.music('town');
  const e = ending(camp);
  const text = ENDINGS[e.kind];
  screen(h('div', { class: 'panel-screen card result ending' }, [
    h('p', { class: 'kicker' }, t('ending')),
    h('h2', {}, t('endingTitle.' + e.kind)),
    ...text.map((p) => h('p', {}, L(p))),
    e.scarred ? h('p', { class: 'muted' }, L(ENDINGS.scarredNote)) : null,
    h('div', { class: 'row-btns' }, [
      h('button', { class: 'btn', type: 'button', onclick: titleScreen }, t('back')),
      h('button', { class: 'btn primary', type: 'button', onclick: newGameScreen }, t('playAgain')),
    ]),
  ]));
}

/* ---------- aiuto e pausa ---------- */
async function showHint() {
  const s = camp.current;
  const rules = DIFF_RULES[s.diff];
  if (!rules.hints) { await modal(t('hintTitle'), t('hintNone')); return; }
  const go = await modal(t('hintTitle'), rules.hintCost ? t('hintCost', { c: fmtCost(rules.hintCost) }) : t('hintFree'), [{ label: t('cancel'), value: false }, { label: t('askHint'), value: true, primary: true }]);
  if (!go) return;
  const hnt = engineHint(cd, s);
  save(); refresh();
  if (hnt) {
    const who = /^Corrado/.test(hnt.t.it) ? 'corrado' : 'tecla';
    await say([{ who, t: { it: hnt.t.it.replace(/^\w+: /, ''), en: hnt.t.en.replace(/^\w+: /, '') } }]);
  }
  checkTime();
}

async function pauseMenu() {
  const c = await modal(t('menuTitle'), h('div', { class: 'menu-col' }, [
    h('p', { class: 'muted' }, `${L(cd.title)} · ${t('diff.' + camp.difficulty)}`),
  ]), [{ label: t('settings'), value: 'settings' }, { label: t('saveExit'), value: 'exit' }, { label: t('close'), value: 'close', primary: true }]);
  if (c === 'exit') { save(); toast(t('saved')); casesScreen(); }
  if (c === 'settings') settingsScreen(() => { screen(null); setPlaying(true); refresh(); });
}

/* ======================== avvio ======================== */
let webgl = false;
function boot() {
  try { const c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { webgl = false; }
  AU.setVolumes(settings.music, settings.sfx, settings.muted);
  applySettings();
  document.documentElement.lang = i18n.getLang();
  // schede
  for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => { AU.init(); AU.sfx.tap(); openTab(b.dataset.tab); });
  $('talk').addEventListener('click', advanceTalk);
  document.addEventListener('keydown', (e) => {
    if (!$('talk').hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); advanceTalk(); }
    if (e.key === 'Escape') { if (!$('modal').hidden) return; if (!$('sheet').hidden) closeSheet(); }
  });
  document.addEventListener('pointerdown', () => AU.init(), { once: true });
  window.addEventListener('portfolio:langchange', () => { i18n.sync(); relabel(); });
  i18n.onChange(() => relabel());
  document.addEventListener('visibilitychange', () => { if (world) world.pause(document.hidden); if (document.hidden) save(); });
  relabel();
  titleScreen();
  window.__voci = { get camp() { return camp; }, get cd() { return cd; }, perform: (id) => { const a = cd.actions.find((x) => x.id === id); return doAction(a).then((ev) => { handleEvents(ev); refresh(); return ev; }); }, openCase, get world() { return world; } };
}

function relabel() {
  document.documentElement.lang = i18n.getLang();
  document.title = `${t('title')} — ${t('subtitle')}`;
  for (const b of document.querySelectorAll('#tabs button')) b.querySelector('span').textContent = t('tabs.' + b.dataset.tab);
  $('talk-more').textContent = t('tapToContinue');
  if (!$('screen').hidden && !camp?.current) {
    const title = document.querySelector('.title-screen');
    if (title) titleScreen();
  }
  if (camp?.current && cd) refresh();
}

boot();
