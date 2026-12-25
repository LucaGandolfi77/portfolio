/* Nebbia e Reperti — app shell: screens, panels, dialogue, tutorial, saves. Rules live in engine.js,
   cases in cases/*.js, 3D in scene3d.js (2D fallback in scene2d.js). */
import * as E from './engine.js';
import { checkLab, solveLab } from './labs.js';
import { renderLab, autoLab } from './lab-ui.js';
import { CASES, caseById } from './cases/index.js';
import { STR, TEAM, LAB_NOTES } from './strings.js';
import { createStore, exposedCases } from './save.js';
import { createAudio } from './audio.js';
import { createScene2D } from './scene2d.js';
import { EPILOGUES, epilogueFor } from './cases/epilogue.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};

const store = createStore();
const audio = createAudio();
let D = store.load();
let lang = D.settings.lang || ((navigator.language || 'it').startsWith('it') ? 'it' : 'en');
try { const site = localStorage.getItem('lang') || localStorage.getItem('site_lang'); if (!D.settings.lang && (site === 'it' || site === 'en')) lang = site; } catch (e) { /* ignore */ }
const reducedMotionPref = () => D.settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

const S = () => STR[lang];
const t = (k, vars) => { let v = k.split('.').reduce((o, x) => o?.[x], STR[lang]) ?? k; if (vars) for (const [a, b] of Object.entries(vars)) v = String(v).replace(`{${a}}`, b); return v; };
const tr = (x) => E.tr(x, lang);

let C = null;         // current case data
let G = null;         // current engine state
let scene = null;     // scene adapter
let scene3dMod = null;
let busy = false;

/* ---------------- persistence ---------------- */
function persist() {
  if (C && G) D.current = { caseId: C.id, state: G }; else D.current = null;
  D.settings.lang = lang;
  store.save(D);
}

/* ---------------- people & portraits ---------------- */
function person(id) { return (C && C.people[id]) || TEAM[id] || { name: id, role: '' }; }
function portrait(id, cls = 'portrait') {
  const p = person(id);
  const wrap = el('div', { class: cls, 'data-who': id });
  if (p.model) {
    const img = el('img', { src: `art/portraits/${p.model}.webp`, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.remove(); wrap.append(el('span', {}, (p.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2))); });
    wrap.append(img);
  } else wrap.classList.add('narr');
  return wrap;
}

/* ---------------- screens ---------------- */
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));
  document.body.dataset.screen = id;
}

function applyLang() {
  document.documentElement.lang = lang;
  document.title = `${S().title} — ${S().subtitle}`;
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-ta]').forEach((n) => { n.setAttribute('aria-label', t(n.dataset.ta)); n.title = t(n.dataset.ta); });
  try { localStorage.setItem('lang', lang); localStorage.setItem('site_lang', lang); } catch (e) { /* ignore */ }
}

function applySettings() {
  document.body.classList.toggle('big-text', !!D.settings.bigText);
  document.body.classList.toggle('reduced-motion', reducedMotionPref());
  audio.setVolumes({ music: D.settings.music, sfx: D.settings.sfx });
  scene?.setReducedMotion?.(reducedMotionPref());
}

function titleScreen() {
  show('title'); applyLang();
  $('#btn-resume').classList.toggle('hidden', !D.current);
}

function caseStatus(id) { return D.cases[id]?.status || null; }
function unlocked(c) { return c.n === 1 || CASES.filter((x) => x.n < c.n).every((x) => caseStatus(x.id)); }

function filesScreen() {
  show('files');
  const list = $('#file-list'); list.innerHTML = '';
  for (const c of CASES) {
    const st = caseStatus(c.id), open = unlocked(c), rec = D.cases[c.id];
    const card = el('button', { class: `file-card ${open ? '' : 'locked'} ${st || ''}`, type: 'button', 'data-case': c.id, disabled: !open },
      el('span', { class: 'file-n' }, String(c.n).padStart(2, '0')),
      el('span', { class: 'file-body' },
        el('strong', {}, open ? tr(c.title) : '— — —'),
        el('small', {}, open ? tr(c.place) : t('locked')),
        open ? el('em', { class: 'file-brief' }, tr(c.brief)) : null),
      el('span', { class: 'file-stamp' }, st ? (st === 'solved' ? `${t('solved')} ${'★'.repeat(rec.grade || 1)}` : t('archived')) : (D.current?.caseId === c.id ? t('open') : open ? t('newCase') : '')));
    if (open) card.addEventListener('click', () => startCase(c.id));
    list.append(card);
  }
  const n = exposedCases(D).length;
  $('#notebook-count').textContent = `${t('notebook')}: ${n}/${CASES.filter((c) => c.planted).length}`;
  const allDone = CASES.every((c) => caseStatus(c.id));
  $('#btn-epilogue').classList.toggle('hidden', !allDone);
}

/* ---------------- dialogue ---------------- */
function say(lines) {
  return new Promise((resolve) => {
    const box = $('#dialogue'); let i = 0;
    box.classList.remove('hidden');
    const next = () => {
      if (i >= lines.length) { box.classList.add('hidden'); box.onclick = null; document.removeEventListener('keydown', key); resolve(); return; }
      const ln = lines[i++]; const p = person(ln.who);
      $('#dlg-portrait').replaceChildren(portrait(ln.who));
      $('#dlg-name').textContent = ln.who === 'narr' ? '' : p.name;
      $('#dlg-role').textContent = ln.who === 'narr' ? '' : tr(p.role);
      const txt = $('#dlg-text'); txt.textContent = tr(ln); box.classList.toggle('narr', ln.who === 'narr');
      if (scene && C && C.people[ln.who]) { scene.focusPerson(ln.who); scene.gesture(ln.who, ln.gesture || 'talk'); }
      audio.sfx('page');
    };
    const key = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); if (e.key === 'Escape') { i = lines.length; } next(); } };
    box.onclick = next; document.addEventListener('keydown', key);
    $('#dlg-skip').onclick = (e) => { e.stopPropagation(); i = lines.length; next(); };
    next();
  });
}

function toast(msg, kind = '') {
  const n = el('div', { class: `toast ${kind}`, role: 'status' }, msg);
  $('#toasts').append(n);
  setTimeout(() => n.classList.add('out'), 2600); setTimeout(() => n.remove(), 3200);
}

/* ---------------- tutorial (case 1 only) ---------------- */
function coach(key, who = 'colombo') {
  if (!C?.tutorial || D.tutorialSeen[key]) return;
  D.tutorialSeen[key] = 1; persist();
  const n = el('div', { class: 'coach', role: 'note' }, portrait(who, 'portrait small'), el('p', {}, t(`tut.${key}`)), el('button', { class: 'btn small', type: 'button' }, 'OK'));
  n.querySelector('button').addEventListener('click', () => n.remove());
  $('#coach').replaceChildren(n);
}
function tutorialCheck() {
  if (!C?.tutorial) return;
  if (G.evidence.length && !D.tutorialSeen.bag) return coach('bag');
  if (G.labs.length && !D.tutorialSeen.lab) return coach('lab', 'sangalli');
  if ((G.labs.length >= 2 || G.heard.length) && !D.tutorialSeen.talk) return coach('talk', 'brivio');
  if ((G.broken.length || G.heard.length >= 4) && !D.tutorialSeen.board) return coach('board', 'colombo');
  const th = E.theoryFrom(C, G); if (E.PILLARS.every((p) => th[p]) && !D.tutorialSeen.accuse) return coach('accuse', 'brivio');
}

/* ---------------- HUD ---------------- */
function hud() {
  $('#case-name').textContent = tr(C.title);
  const pips = $('#cred'); pips.innerHTML = '';
  pips.setAttribute('aria-label', `${t('cred')} ${G.cred}/${G.credMax}`);
  for (let i = 0; i < G.credMax; i++) pips.append(el('i', { class: i < G.cred ? 'on' : '' }));
  const badge = (sel, n) => { const b = $(sel); b.textContent = n ? String(n) : ''; b.classList.toggle('hidden', !n); };
  badge('#badge-bag', C.labs.filter((l) => E.labAvailable(C, G, l) && !G.labs.includes(l.id)).length);
  badge('#badge-talk', Object.keys(C.statements).filter((id) => !G.heard.includes(id) && E.statementAvailable(C, G, id)).length);
  const hl = E.DIFFICULTY[G.difficulty].highlight;
  for (const it of C.items) scene?.setItemState(it.id, { done: G.items.includes(it.id), highlight: hl && !G.items.includes(it.id) });
}

/* ---------------- sheets ---------------- */
let currentTab = 'scene';
function openSheet(title, body, { wide = false, tab = null } = {}) {
  const sh = $('#sheet'); sh.classList.remove('hidden'); sh.classList.toggle('wide', wide);
  $('#sheet-title').textContent = title; const b = $('#sheet-body'); b.replaceChildren(body); b.scrollTop = 0;
  if (tab) setTab(tab);
  $('#sheet-close').focus({ preventScroll: true });
}
function closeSheet() { $('#sheet').classList.add('hidden'); setTab('scene'); scene?.overview?.(); }
function setTab(tab) { currentTab = tab; document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false')); }

function factCard(id, extra) {
  const f = C.facts[id];
  return el('div', { class: `fact ${f.planted ? 'planted' : ''} ${G.facts.includes(f.invalidatedBy) ? 'struck' : ''}`, 'data-fact': id }, el('p', {}, tr(f.text)), extra || null);
}

/* Scene item */
function onPick(id) {
  if (busy || !G || G.status !== 'open') return;
  const it = C.items.find((x) => x.id === id); if (!it) return;
  audio.sfx('tap');
  scene.focusItem(id);
  const before = G.facts.length, evBefore = G.evidence.length;
  const r = E.examine(C, G, id);
  const body = el('div', { class: 'item-card' }, el('p', { class: 'desc' }, tr(it.desc)));
  if (G.evidence.length > evBefore) { const ev = C.evidence[it.evidence]; body.append(el('p', { class: 'gain' }, `＋ ${tr(ev.name)}`)); audio.sfx('bag'); }
  for (const f of G.facts.slice(before)) body.append(factCard(f));
  if (G.facts.length > before) audio.sfx('fact');
  if (it.noise && r.first) setTimeout(() => coach('noise'), 400);
  if (it.evidence) {
    const lab = C.labs.find((l) => l.input === it.evidence);
    if (lab && !G.labs.includes(lab.id)) body.append(el('button', { class: 'btn', type: 'button', onclick: () => openLab(lab.id) }, t('toLab')));
  }
  openSheet(tr(it.name), body);
  hud(); persist(); tutorialCheck();
}

/* Evidence + facts */
function bagPanel() {
  const body = el('div', { class: 'bag' });
  if (!G.evidence.length) body.append(el('p', { class: 'empty' }, t('bagEmpty')));
  for (const id of G.evidence) {
    const ev = C.evidence[id]; const lab = C.labs.find((l) => l.input === id);
    const done = lab && G.labs.includes(lab.id);
    body.append(el('div', { class: 'ev-row' }, el('div', {}, el('strong', {}, tr(ev.name)), el('small', {}, tr(ev.desc))),
      lab ? (done ? el('span', { class: 'tag ok' }, t('analysed')) : el('button', { class: 'btn small', type: 'button', 'data-lab': lab.id, onclick: () => openLab(lab.id) }, t('toLab'))) : el('span', { class: 'tag' }, '—')));
  }
  body.append(el('h3', {}, t('facts')));
  if (!G.facts.length) body.append(el('p', { class: 'empty' }, t('factsEmpty')));
  for (const f of G.facts) body.append(factCard(f));
  body.append(el('details', { class: 'notes' }, el('summary', {}, t('labNotes')), el('ul', {}, LAB_NOTES[lang].map((n) => el('li', {}, n)))));
  openSheet(t('tabBag'), body, { tab: 'bag' });
}

function openLab(labId) {
  const lab = C.labs.find((l) => l.id === labId);
  if (!lab || !E.labAvailable(C, G, lab)) return;
  const root = el('div', { class: 'lab', 'data-lab-id': labId });
  const wrap = el('div', {}, el('p', { class: 'lab-on' }, `${t('labTitle')} · ${tr(C.evidence[lab.input].name)}`), root);
  openSheet(t('labTitle'), wrap, { wide: true, tab: 'bag' });
  renderLab(root, lab, {
    lang, tr, sfx: (k) => audio.sfx(k), reducedMotion: reducedMotionPref(),
    submit: (answer, btn) => {
      const before = G.facts.length;
      const r = E.runLab(C, G, labId, answer, checkLab(lab));
      if (!r.ok) { audio.sfx('wrong'); btn?.classList.add('nope'); setTimeout(() => btn?.classList.remove('nope'), 600); toast(t('labWrong'), 'bad'); return; }
      audio.sfx('fact');
      const res = el('div', { class: 'lab-result' }, el('h3', {}, t('labDone')), G.facts.slice(before).map((f) => factCard(f)));
      if (G.facts.slice(before).some((f) => C.facts[f].planted)) { res.append(el('p', { class: 'gain planted' }, `✎ ${t('planted')} — ${t('notebook')}`)); audio.sfx('break'); }
      res.append(el('button', { class: 'btn', type: 'button', onclick: () => bagPanel() }, t('continue')));
      root.replaceChildren(res);
      hud(); persist(); tutorialCheck();
    }
  });
  return root;
}

/* Interviews */
function talkPanel() {
  const body = el('div', { class: 'people' }, el('p', { class: 'muted' }, t('talkPick')));
  const ids = [...C.suspects, ...Object.keys(C.people).filter((p) => !C.suspects.includes(p))];
  for (const id of ids) {
    const p = C.people[id];
    const fresh = Object.entries(C.statements).filter(([sid, s]) => s.who === id && !G.heard.includes(sid) && E.statementAvailable(C, G, sid)).length;
    if (!Object.values(C.statements).some((s) => s.who === id)) continue;
    body.append(el('button', { class: 'person-row', type: 'button', 'data-person': id, onclick: () => personPanel(id) },
      portrait(id, 'portrait small'), el('span', {}, el('strong', {}, p.name), el('small', {}, `${tr(p.role)} · ${C.suspects.includes(id) ? t('suspect') : t('witness')}`)),
      fresh ? el('span', { class: 'dot-new' }, String(fresh)) : null));
  }
  openSheet(t('tabTalk'), body, { tab: 'talk' });
}

function personPanel(id) {
  const p = C.people[id];
  scene.focusPerson(id); scene.gesture(id, 'idle');
  const body = el('div', { class: 'person' }, el('div', { class: 'person-head' }, portrait(id), el('div', {}, el('strong', {}, p.name), el('small', {}, tr(p.role)))));
  const mine = Object.entries(C.statements).filter(([, s]) => s.who === id).map(([sid]) => sid);
  for (const sid of mine.filter((x) => G.heard.includes(x))) {
    const s = C.statements[sid]; const broken = G.broken.includes(sid);
    const row = el('div', { class: `stmt ${broken ? 'broken' : ''}`, 'data-stmt': sid }, el('p', {}, `«${tr(s)}»`));
    if (broken) row.append(el('p', { class: 'reaction' }, `«${tr(s.broken)}»`), el('span', { class: 'tag bad' }, t('contested')));
    else if (G.facts.length) row.append(el('button', { class: 'btn small ghost', type: 'button', 'data-contest': sid, onclick: () => contestPicker(sid) }, t('contest')));
    body.append(row);
  }
  const fresh = mine.filter((x) => !G.heard.includes(x) && E.statementAvailable(C, G, x));
  if (fresh.length) body.append(el('button', { class: 'btn', type: 'button', 'data-hear': id, onclick: () => hearNext(id) }, `${t('hear')} (${fresh.length})`));
  else body.append(el('p', { class: 'muted' }, t('noStatements')));
  body.append(el('button', { class: 'btn ghost small', type: 'button', onclick: talkPanel }, `← ${t('back')}`));
  openSheet(p.name, body, { tab: 'talk' });
}

async function hearNext(id) {
  const sid = Object.keys(C.statements).find((x) => C.statements[x].who === id && !G.heard.includes(x) && E.statementAvailable(C, G, x));
  if (!sid) return;
  const before = G.facts.length;
  E.hear(C, G, sid);
  closeSheetQuiet();
  await say([{ who: id, ...C.statements[sid], gesture: C.statements[sid].lie ? 'evasive' : 'talk' }]);
  if (G.facts.length > before) { audio.sfx('fact'); G.facts.slice(before).forEach((f) => toast(tr(C.facts[f].text), 'good')); }
  hud(); persist(); personPanel(id); tutorialCheck();
}
function closeSheetQuiet() { $('#sheet').classList.add('hidden'); }

function contestPicker(sid) {
  const s = C.statements[sid];
  const body = el('div', { class: 'picker' }, el('p', { class: 'quote' }, `«${tr(s)}»`), el('p', { class: 'muted' }, t('contestPick')));
  for (const f of G.facts) body.append(el('button', { class: 'fact pick', type: 'button', 'data-fact': f, onclick: () => doContest(sid, f) }, tr(C.facts[f].text)));
  body.append(el('button', { class: 'btn ghost small', type: 'button', onclick: () => personPanel(s.who) }, `← ${t('back')}`));
  openSheet(t('contest'), body, { tab: 'talk' });
}

async function doContest(sid, fid) {
  const s = C.statements[sid];
  const r = E.contest(C, G, sid, fid);
  if (r.ok) {
    audio.sfx('break'); closeSheetQuiet();
    scene.gesture(s.who, 'caught');
    const before = G.facts.length;
    await say([{ who: s.who, ...s.broken, gesture: 'caught' }]);
    if (G.facts.length > before) G.facts.slice(before).forEach((f) => toast(tr(C.facts[f].text), 'good'));
    hud(); persist(); personPanel(s.who); tutorialCheck();
  } else if (r.reason === 'wrong') {
    audio.sfx('wrong'); scene.gesture(s.who, 'shrug');
    toast(`${t('contestWrong')} ${r.cost ? t('contestCost', { n: r.cost }) : ''}`, 'bad');
    hud(); persist();
    if (r.archived) return endCase();
    personPanel(s.who);
  }
}

/* Board */
function boardPanel() {
  const rows = [];
  const people = [...C.suspects, ...Object.keys(C.people).filter((p) => !C.suspects.includes(p))];
  const marks = [];
  for (const sid of G.heard) { const s = C.statements[sid]; if (s.claim) marks.push({ who: s.claim.who, c: s.claim, src: 'stmt', broken: G.broken.includes(sid), text: tr(s) }); }
  for (const fid of G.facts) { const f = C.facts[fid]; if (f.claim && !G.facts.includes(f.invalidatedBy)) marks.push({ who: f.claim.who, c: f.claim, src: 'fact', text: tr(f.text) }); }
  const events = G.facts.filter((f) => C.facts[f].board != null && !C.facts[f].claim).map((f) => ({ at: C.facts[f].board, text: tr(C.facts[f].text) }));
  const times = [...marks.filter((m) => m.c.from != null).flatMap((m) => [m.c.from, m.c.to]), ...events.map((e) => e.at)];
  const body = el('div', { class: 'board' }, el('p', { class: 'muted' }, t('boardHelp')));
  if (times.length) {
    const lo = Math.max(Math.min(...times), C.boardFrom ?? -Infinity), hi = Math.min(Math.max(...times), C.boardTo ?? Infinity);
    const span = Math.max(60, hi - lo), x = (v) => `${((Math.min(hi, Math.max(lo, v)) - lo) / span) * 100}%`;
    const hh = (m) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    const tl = el('div', { class: 'tl' });
    const axis = el('div', { class: 'tl-axis' });
    const step = span > 900 ? 180 : span > 400 ? 120 : 60;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) axis.append(el('span', { style: `left:${x(v)}` }, hh(v)));
    tl.append(el('div', { class: 'tl-row' }, el('span', { class: 'tl-who' }, ''), axis));
    if (events.length) {
      const lane = el('div', { class: 'tl-lane' });
      for (const e of events) lane.append(el('i', { class: 'tl-event', style: `left:${x(e.at)}`, title: `${hh(e.at)} — ${e.text}` }, el('b', {}, hh(e.at))));
      tl.append(el('div', { class: 'tl-row' }, el('span', { class: 'tl-who' }, '⏱'), lane));
    }
    for (const id of people) {
      const mine = marks.filter((m) => m.who === id && m.c.from != null);
      if (!mine.length) continue;
      const lane = el('div', { class: 'tl-lane' });
      for (const m of mine) {
        const where = tr(C.places[m.c.where]);
        if (m.c.kind === 'at') lane.append(el('i', { class: `tl-bar ${m.broken ? 'broken' : ''}`, style: `left:${x(m.c.from)};width:calc(${x(m.c.to)} - ${x(m.c.from)})`, title: m.text }, el('b', {}, where)));
        else lane.append(el('i', { class: 'tl-dot', style: `left:${x(m.c.from)};width:max(10px, calc(${x(m.c.to)} - ${x(m.c.from)}))`, title: m.text }, el('b', {}, where)));
      }
      tl.append(el('div', { class: 'tl-row' }, el('span', { class: 'tl-who' }, C.people[id].name.split(' ')[0]), lane));
    }
    body.append(tl);
    const never = marks.filter((m) => m.c.kind === 'never');
    for (const m of never) body.append(el('p', { class: 'muted' }, `${C.people[m.who].name}: «${m.text}»`));
  }
  body.append(el('h3', {}, t('facts')));
  if (!G.facts.length) body.append(el('p', { class: 'empty' }, t('factsEmpty')));
  for (const f of G.facts) body.append(factCard(f));
  openSheet(t('tabBoard'), body, { wide: true, tab: 'board' });
}

/* Accusation */
let theory = { culprit: null, presence: null, means: null, time: null };
function accusePanel() {
  const body = el('div', { class: 'accuse' });
  const who = el('div', { class: 'who-row', role: 'radiogroup', 'aria-label': t('who') });
  for (const id of C.suspects) {
    const b = el('button', { class: 'who', type: 'button', role: 'radio', 'aria-checked': String(theory.culprit === id), 'data-suspect': id, onclick: () => { theory.culprit = id; accusePanel(); } },
      portrait(id, 'portrait small'), el('span', {}, C.people[id].name));
    who.append(b);
  }
  body.append(el('h3', {}, t('who')), who);
  for (const p of E.PILLARS) {
    const f = theory[p];
    body.append(el('div', { class: 'pillar' }, el('h4', {}, t(p)), el('small', {}, t(`${p}Help`)),
      el('button', { class: `slot ${f ? 'filled' : ''}`, type: 'button', 'data-pillar': p, onclick: () => pillarPicker(p) }, f ? tr(C.facts[f].text) : t('pickFact'))));
  }
  const ready = theory.culprit && E.PILLARS.every((p) => theory[p]);
  body.append(el('button', { class: 'btn accuse-go', type: 'button', disabled: !ready, 'data-accuse': '1', onclick: confirmAccuse }, t('accuseGo')));
  if (!ready) body.append(el('p', { class: 'muted' }, t('accuseNeed')));
  openSheet(t('accuseTitle'), body, { tab: 'accuse' });
}
function pillarPicker(p) {
  const body = el('div', { class: 'picker' }, el('p', { class: 'muted' }, t(`${p}Help`)));
  for (const f of G.facts) body.append(el('button', { class: `fact pick ${theory[p] === f ? 'chosen' : ''}`, type: 'button', 'data-fact': f, onclick: () => { theory[p] = f; accusePanel(); } }, tr(C.facts[f].text)));
  if (!G.facts.length) body.append(el('p', { class: 'empty' }, t('factsEmpty')));
  body.append(el('button', { class: 'btn ghost small', type: 'button', onclick: accusePanel }, `← ${t('back')}`));
  openSheet(t(p), body, { tab: 'accuse' });
}
function confirmAccuse() {
  const cost = E.DIFFICULTY[G.difficulty].accuseCost;
  const body = el('div', { class: 'confirm' }, el('p', {}, t('accuseConfirm', { n: cost })),
    el('button', { class: 'btn', type: 'button', 'data-confirm': '1', onclick: doAccuse }, t('accuseGo')),
    el('button', { class: 'btn ghost', type: 'button', onclick: accusePanel }, t('back')));
  openSheet(t('accuseTitle'), body, { tab: 'accuse' });
}
async function doAccuse() {
  const r = E.accuse(C, G, theory);
  persist(); hud();
  if (r.correct) return endCase();
  audio.sfx('wrong');
  let msg = t('wrongNone');
  if (r.feedback === 'pillars') msg = r.culpritOk ? t('wrongPillars', { list: E.PILLARS.filter((p) => !r.pillars[p]).map((p) => t(p)).join(', ') }) : t('wrongWho');
  else if (r.feedback === 'count') msg = r.culpritOk ? t('wrongCount', { n: E.PILLARS.filter((p) => !r.pillars[p]).length }) : t('wrongCount', { n: 3 });
  if (r.archived) return endCase();
  closeSheetQuiet();
  await say([{ who: 'brivio', it: `Non regge, Ricci. ${STR.it.wrongNone === msg ? '' : msg}`, en: `It doesn't hold, Ricci. ${STR.en.wrongNone === msg ? '' : msg}` }]);
  accusePanel();
}

/* Hint */
function giveHint() {
  if (!G || G.status !== 'open') return;
  const h = E.hint(C, G);
  let txt;
  if (h.type === 'examine') txt = t('hintText.examine', { x: tr(C.items.find((i) => i.id === h.id).name) });
  else if (h.type === 'hear') txt = t('hintText.hear', { x: C.people[C.statements[h.id].who].name });
  else if (h.type === 'lab') txt = t('hintText.lab', { x: tr(C.evidence[C.labs.find((l) => l.id === h.id).input].name) });
  else if (h.type === 'contest') { const s = C.statements[h.id]; txt = t('hintText.contest', { x: C.people[s.who].name, y: tr(s) }); }
  else txt = t(`hintText.${h.type}`);
  if (G.difficulty !== 'easy') { G.hints++; persist(); }
  const body = el('div', { class: 'hint' }, portrait('colombo', 'portrait small'), el('p', {}, txt));
  if (G.difficulty !== 'easy') body.append(el('small', { class: 'muted' }, t('hintUsed')));
  if (h.type === 'examine') scene.focusItem(h.id);
  openSheet(t('hint'), body);
}

/* ---------------- case flow ---------------- */
async function loadScene() {
  const wantQ = D.settings.quality;
  const host = $('#stage'); host.innerHTML = '';
  scene?.dispose?.(); scene = null;
  let use3d = wantQ !== '2d' && webglOk();
  if (use3d) {
    try {
      $('#loading').classList.remove('hidden');
      scene3dMod = scene3dMod || await import('./scene3d.js');
      scene = await scene3dMod.createScene3D(host, { quality: wantQ, reducedMotion: reducedMotionPref() });
      await scene.load(C, [...Object.keys(C.people), 'brivio', 'colombo']);
    } catch (e) {
      console.warn('3D unavailable, using plan view', e);
      scene?.dispose?.(); scene = null; host.innerHTML = ''; use3d = false;
      toast(t('fallback2d'));
    } finally { $('#loading').classList.add('hidden'); }
  }
  if (!scene) { scene = createScene2D(host); await scene.load(C); }
  scene.setLabels((id) => tr(C.items.find((i) => i.id === id).name));
  scene.onPick(onPick);
  document.body.dataset.render = scene.kind;
}
function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

async function startCase(id, { resume = false } = {}) {
  if (busy) return; busy = true;
  try {
    C = caseById(id);
    const carry = exposedCases(D).filter((x) => caseById(x)?.n < C.n);
    if (resume && D.current?.caseId === id) G = D.current.state;
    else { G = E.createState(C, { difficulty: D.settings.difficulty, carry }); }
    theory = { culprit: null, presence: null, means: null, time: null };
    show('game'); applyLang();
    await loadScene();
    hud(); persist();
    audio.music(C.music);
    window.__depth?.meta?.record?.('case_open');
    if (!resume || !G.log.length) {
      await say(C.intro);
      if (carry.length && C.carryIntro) await say(C.carryIntro);
      scene?.overview?.();
      coach('orbit');
    }
    toast(t('sceneHelp'));
  } finally { busy = false; }
}

async function endCase() {
  closeSheetQuiet();
  const solved = G.status === 'solved';
  const prev = D.cases[C.id];
  D.cases[C.id] = { status: G.status, grade: E.grade(G), exposed: G.exposed || !!prev?.exposed, difficulty: G.difficulty };
  if (solved) { audio.sfx('solved'); window.__depth?.meta?.record?.('case_solved'); try { window.Miraggio?.emit?.('csi-milano', 'case_solved', { case: C.id }); } catch (e) { /* ignore */ } }
  else audio.sfx('archived');
  D.current = null; persist();
  const lines = [...(solved ? C.outro.solved : C.outro.archived), ...(G.exposed ? C.outro.planted || [] : [])];
  await say(lines);
  const body = el('div', { class: 'result' },
    el('p', { class: `stamp ${solved ? 'ok' : 'bad'}` }, solved ? t('solvedTitle') : t('archivedTitle')),
    solved ? el('p', { class: 'stars', 'aria-label': `${t('stars')} ${E.grade(G)}/3` }, '★'.repeat(E.grade(G)) + '☆'.repeat(3 - E.grade(G))) : null,
    G.exposed ? el('p', { class: 'gain planted' }, `✎ ${t('planted')}`) : null);
  const last = C.n === CASES.length;
  if (!solved) body.append(el('button', { class: 'btn', type: 'button', 'data-retry': '1', onclick: () => { closeSheetQuiet(); startCase(C.id); } }, t('retry')));
  body.append(el('button', { class: `btn ${solved ? '' : 'ghost'}`, type: 'button', 'data-files': '1', onclick: () => { closeSheetQuiet(); if (last && CASES.every((c) => caseStatus(c.id))) epilogue(); else { audio.music('title'); filesScreen(); } } }, last && solved ? t('continue') : t('toCases')));
  openSheet(tr(C.title), body);
}

async function epilogue() {
  show('ending');
  const ep = epilogueFor(D, CASES);
  audio.music('title');
  const box = $('#ending-body'); box.innerHTML = '';
  box.append(el('h2', {}, tr(ep.title)));
  for (const p of ep.paras) box.append(el('p', {}, tr(p)));
  box.append(el('p', { class: 'muted' }, `${t('notebook')}: ${exposedCases(D).length}/${CASES.filter((c) => c.planted).length} · ${t('archived')}: ${CASES.filter((c) => caseStatus(c.id) === 'archived').length}`));
  box.append(el('p', { class: 'the-end' }, t('theEnd')));
}

function notebookSheet() {
  const body = el('div', { class: 'notebook' });
  const ex = exposedCases(D);
  if (!ex.length) body.append(el('p', { class: 'empty' }, t('notebookEmpty')));
  for (const id of ex) { const c = caseById(id); if (c?.planted) body.append(el('div', { class: 'fact planted' }, el('strong', {}, tr(c.title)), el('p', {}, tr(c.facts[c.planted].text)))); }
  openSheet(t('notebook'), body);
}

/* ---------------- settings ---------------- */
function settingsSheet() {
  const s = D.settings;
  const seg = (key, opts, label, after) => el('div', { class: 'set-row' }, el('span', {}, label),
    el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, opts.map(([v, l]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(s[key] === v), 'data-set': `${key}:${v}`, onclick: () => { s[key] = v; persist(); applySettings(); after?.(); settingsSheet(); } }, l))));
  const range = (key, label) => { const r = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), 'aria-label': label }); r.addEventListener('input', () => { s[key] = +r.value; applySettings(); persist(); }); return el('label', { class: 'set-row' }, el('span', {}, label), r); };
  const body = el('div', { class: 'settings' },
    el('div', { class: 'set-row' }, el('span', {}, t('lang')), el('div', { class: 'seg' },
      ['it', 'en'].map((l) => el('button', { type: 'button', 'aria-checked': String(lang === l), role: 'radio', 'data-set': `lang:${l}`, onclick: () => { lang = l; D.settings.lang = l; persist(); applyLang(); refreshAfterLang(); settingsSheet(); } }, l.toUpperCase())))),
    seg('difficulty', [['easy', t('easy')], ['normal', t('normal')], ['hard', t('hard')]], t('difficulty')),
    el('p', { class: 'muted small' }, t(`diffHelp.${s.difficulty}`)),
    seg('quality', [['auto', t('qAuto')], ['low', t('qLow')], ['high', t('qHigh')], ['2d', t('q2d')]], t('quality'), () => { if (C && G && document.body.dataset.screen === 'game') loadScene().then(hud); }),
    seg('reducedMotion', [[null, t('qAuto')], [true, t('on')], [false, t('off')]], t('motion')),
    seg('bigText', [[false, t('off')], [true, t('on')]], t('textSize')),
    range('music', t('music')), range('sfx', t('sfx')),
    el('button', { class: 'btn ghost small danger', type: 'button', onclick: () => { if (confirm(t('resetConfirm'))) { store.erase(); D = store.load(); persist(); location.reload(); } } }, t('resetSave')));
  if (!store.persistent) body.append(el('p', { class: 'warn' }, t('storageWarn')));
  openSheet(t('settings'), body);
}
function refreshAfterLang() {
  if (document.body.dataset.screen === 'files') filesScreen();
  if (C && G && document.body.dataset.screen === 'game') { hud(); scene?.setLabels((id) => tr(C.items.find((i) => i.id === id).name)); }
}

/* ---------------- wiring ---------------- */
function wire() {
  $('#btn-play').addEventListener('click', () => { audio.ensure(); audio.music('title'); filesScreen(); });
  $('#btn-resume').addEventListener('click', () => { audio.ensure(); if (D.current) startCase(D.current.caseId, { resume: true }); });
  $('#btn-settings').addEventListener('click', settingsSheet);
  $('#btn-files-back').addEventListener('click', titleScreen);
  $('#btn-files-settings').addEventListener('click', settingsSheet);
  $('#btn-notebook').addEventListener('click', notebookSheet);
  $('#btn-epilogue').addEventListener('click', epilogue);
  $('#btn-ending-back').addEventListener('click', filesScreen);
  $('#btn-menu').addEventListener('click', () => {
    const body = el('div', { class: 'menu' },
      el('button', { class: 'btn', type: 'button', onclick: () => { persist(); closeSheetQuiet(); audio.music('title'); C = null; G = null; filesScreen(); } }, t('cases')),
      el('button', { class: 'btn ghost', type: 'button', onclick: notebookSheet }, t('notebook')),
      el('button', { class: 'btn ghost', type: 'button', onclick: settingsSheet }, t('settings')));
    openSheet(t('menu'), body);
  });
  $('#btn-hint').addEventListener('click', giveHint);
  $('#sheet-close').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').classList.contains('hidden') && $('#dialogue').classList.contains('hidden')) closeSheet(); });
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
    if (busy || !G) return; audio.sfx('tap');
    ({ scene: closeSheet, bag: bagPanel, talk: talkPanel, board: boardPanel, accuse: accusePanel })[b.dataset.tab]();
  }));
  window.addEventListener('resize', () => scene?.resize?.());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); window.__depth?.meta?.record?.('visit'); } });
}

function boot() {
  applyLang(); applySettings(); wire(); titleScreen();
  if (store.hadOldSave() && !D.oldNoticeShown) { D.oldNoticeShown = true; persist(); setTimeout(() => toast(t('oldSave')), 600); }
  if (!store.persistent) setTimeout(() => toast(t('storageWarn'), 'bad'), 900);
}

/* ---------------- automated run hooks (used by tools/playthrough.mjs) ---------------- */
window.__nr = {
  get state() { return G; }, get caseId() { return C?.id; }, get render() { return scene?.kind; }, D: () => D,
  startCase: (id) => startCase(id),
  /** Plays the open case through the real UI handlers, the way a player would, and accuses. */
  async autoplay() {
    const skip = async () => { for (let i = 0; i < 40 && !$('#dialogue').classList.contains('hidden'); i++) { $('#dialogue').click(); await new Promise((r) => setTimeout(r, 30)); } };
    for (let guard = 0; guard < 200; guard++) {
      await skip();
      const acts = E.nextActions(C, G); if (!acts.length) break;
      const a = acts[0];
      if (a.type === 'examine') onPick(a.id);
      else if (a.type === 'hear') { const p = hearNext(C.statements[a.id].who); await skip(); await p; }
      else if (a.type === 'lab') { const root = openLab(a.id); await autoLab(root, C.labs.find((l) => l.id === a.id)); }
      else if (a.type === 'contest') { const p = doContest(a.id, a.fact); await skip(); await p; }
      await skip();
    }
    theory = E.theoryFrom(C, G);
    const p = doAccuse(); await skip(); await p; await skip();
    return G.status;
  },
  solveLab
};

boot();
export { EPILOGUES };
