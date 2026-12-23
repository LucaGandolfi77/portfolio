/* Fuori Campo — screens and play. State lives in the engine, 3D in world.js, tests in lab.js. */
import * as E from './engine.js';
import { CASES } from './cases/index.js';
import { LABS, h } from './lab.js';
import { T, HOW, SHOTS, COACH } from './strings.js';
import { NOTES } from './notes.js';
import { createStore } from './save.js';
import { makeDaily, playDaily, dayKey, streak, ROUNDS, MAX } from './daily.js';
import { createAudio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), layer = $('#layer'), stage = $('#stage');
const store = createStore(), save = store.load(), audio = createAudio(), cfg = save.settings;
if (!cfg.lang) cfg.lang = (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';
const L = () => cfg.lang, t = (k) => T[k]?.[L() === 'it' ? 0 : 1] ?? k, tr = (x) => E.tr(x, L()), art = (p) => new URL(`../art/${p}`, import.meta.url).href;
const still = () => cfg.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
const sfx = (n) => audio.sfx(n), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let world = null, K = null, S = null, screen = '', talkWho = null, talkLine = null, hintLevel = 0, hintKey = '', coachOn = null;
const persist = () => { if (K && S) save.states[K.id] = S; store.save(save); };
const bodyClass = () => { document.body.classList.toggle('big', !!cfg.big); document.body.classList.toggle('still', still()); document.documentElement.lang = L(); document.title = `${t('title')} — ${L() === 'it' ? 'Indagini sui set, Roma 1964' : 'Investigations on set, Rome 1964'}`; };

/* ---- small parts ---- */
const I = { menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>', q: '<path d="M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.9v.6M12 17.6v.2"/><circle cx="12" cy="12" r="9.2"/>', l: '<path d="M15 5l-7 7 7 7"/>', r: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', set: '<path d="M4 10h16v10H4zM4 10l1.5-5 14.8 2.4M8.5 5.6L7 10M13 6.3L11.5 10M17.4 7L16 10"/>', bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>', lab: '<path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3M8.5 3h7M7.5 15h9"/>', talk: '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12.4h5"/>', pen: '<path d="M5 3h10l4 4v14H5zM15 3v4h4M8 11h8M8 14.5h8M8 18h5"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>' };
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn = (cls, label, onclick, o = {}) => h('button', { type: 'button', class: cls, onclick, ...o }, label);
const ibtn = (cls, ic, label, onclick) => h('button', { type: 'button', class: `ib ${cls}`, 'aria-label': label, title: label, html: icon(ic), onclick });
const face = (id, cls = '') => h('img', { class: `face ${cls}`, src: art(`portraits/${id}.webp`), alt: '', loading: 'lazy' });
const nameOf = (id) => id === 'narr' ? '' : id === 'quaranta' ? (L() === 'it' ? 'Isp. Quaranta' : 'Insp. Quaranta') : id === 'primo' ? 'Primo' : id === 'malvisi' ? (L() === 'it' ? 'Dott. Malvisi' : 'Dr Malvisi') : id === 'serra' ? 'Serra' : id === 'fiore' ? (L() === 'it' ? 'Dott. Fiore' : 'Dr Fiore') : K?.people[id]?.name || CASES.find((c) => c.people[id])?.people[id].name || id;
function toast(msg, cls = '') { const e = h('div', { class: `toast ${cls}` }, msg); $('#toasts').append(e); setTimeout(() => e.classList.add('bye'), 3200); setTimeout(() => e.remove(), 3700); }

/* ---- sheets: one stack, focus kept inside, Escape and backdrop close ---- */
const stack = [];
function sheet({ title, cls = '', body = [], onClose, foot, solid = false }) {
  const from = document.activeElement, box = h('div', { class: 'sheet-body' }, body), el = h('section', { class: `sheet ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', { class: 'sheet-head' }, h('h2', { tabindex: '-1' }, title), ibtn('close', 'x', t('close'), () => close())), box, foot ? h('footer', { class: 'sheet-foot' }, foot) : null);
  const wrap = h('div', { class: `veil ${solid ? 'solid' : ''}`, onclick: (e) => { if (e.target === wrap) close(); } }, el); layer.append(wrap);
  const me = { el, box, close, set: (...kids) => { const y = box.scrollTop; box.replaceChildren(...kids.flat().filter(Boolean)); box.scrollTop = y; } }; stack.push(me); requestAnimationFrame(() => wrap.classList.add('in')); $('h2', el).focus({ preventScroll: true }); app.inert = true;
  let gone = false; function close(silent) { if (gone) return; gone = true; stack.splice(stack.indexOf(me), 1); wrap.classList.remove('in'); setTimeout(() => wrap.remove(), still() ? 0 : 220); if (!stack.length) app.inert = false; if (!silent) onClose?.(); if (from?.isConnected) from.focus?.({ preventScroll: true }); }
  return me;
}
const closeAll = () => { while (stack.length) stack[stack.length - 1].close(true); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (stack.length) stack[stack.length - 1].close(); else if (talkWho) endTalk(); else if ($('.card')) $('.card [data-close]')?.click(); } if (screen === 'play' && !stack.length && !talkWho && !$('.card') && !$('.lines')) { if (e.key === 'ArrowRight') world?.nextShot(1); if (e.key === 'ArrowLeft') world?.nextShot(-1); } });
const ask = (title, text, yes, no) => new Promise((res) => { let v = false; const s = sheet({ title, cls: 'small', body: [h('p', {}, text)], foot: [btn('btn ghost', no, () => s.close()), btn('btn main', yes, () => { v = true; s.close(); })], onClose: () => res(v) }); });

/* ---- title, films, settings, notebook ---- */
function show(name, ...kids) { screen = name; closeAll(); document.body.dataset.screen = name; app.replaceChildren(...kids.filter(Boolean)); app.scrollTop = 0; stage.hidden = !['play', 'outro', 'daily'].includes(name); if (stage.hidden) world?.stopLoop(); }
function title() {
  leave(); audio.music('title'); const cur = CASES.find((c) => save.states[c.id]?.status === 'open' && save.states[c.id].intro);
  show('title', h('div', { class: 'title-art', style: `background-image:url(${art('key.webp')})` }), h('div', { class: 'title-box' }, h('p', { class: 'kicker' }, 'Teatri Lanuvia · Roma · 1964'), h('h1', {}, h('span', {}, t('title').split(' ')[0]), ' ', h('span', {}, t('title').split(' ').slice(1).join(' '))), h('p', { class: 'sub' }, t('sub')),
    h('div', { class: 'title-btns' }, btn('btn main clap', cur ? t('resume') : t('play'), () => { unlock(); sfx('clap'); cur ? play(cur) : Object.keys(save.cases).length ? films() : briefing(CASES[0]); }), h('div', { class: 'row' }, btn('btn ghost', t('cases'), () => { unlock(); films(); }), btn('btn ghost', t('settings'), () => { unlock(); settings(); }))), h('p', { class: 'fine' }, t('fiction'))));
}
const open = (i) => i === 0 || !!save.cases[CASES[i - 1].id];
function films() {
  leave(); audio.music('title');
  const cards = CASES.map((c, i) => { const r = save.cases[c.id], ok = open(i), live = save.states[c.id]?.status === 'open' && save.states[c.id].intro; return h('button', { type: 'button', class: `film ${ok ? '' : 'locked'} ${r ? 'r-' + r.result : ''}`, disabled: !ok, 'data-case': c.id, onclick: () => briefing(c) }, h('span', { class: 'poster', style: `background-image:url(${art(`posters/${c.id}.webp`)})` }), h('span', { class: 'film-t' }, h('small', {}, `${t('caseN')} ${c.n}`), h('b', {}, tr(c.title)), h('i', {}, ok ? tr(c.film) : t('locked'))), r ? h('span', { class: 'mark' }, t({ true: 'resTrue', staged: 'resStaged', lost: 'resLost' }[r.result])) : live ? h('span', { class: 'mark live' }, t('goon')) : null); });
  show('films', h('header', { class: 'bar' }, ibtn('', 'l', t('back'), title), h('h1', {}, t('cases')), ibtn('', 'gear', t('settings'), settings)), h('div', { class: 'film-list' }, cards), extras(), h('div', { class: 'film-foot' }, btn('btn ghost', t('notebook'), notebook)));
}
/* the daily exercise: one a day counts, practice is free */
function extras() {
  const ok = !!save.cases[CASES[0].id], today = dayKey(), d = save.daily[today], n = streak(save.daily, today);
  return h('section', { class: 'daily' + (ok ? '' : ' locked') }, h('div', {}, h('b', {}, t('daily')), h('p', {}, t(ok ? 'dailyD' : 'dailyLock')), n > 1 ? h('small', {}, `${t('dStreak')}: ${n}`) : null), ok ? d == null ? btn('btn main', t('play'), () => daily(today), { 'data-daily': '1' }) : h('div', { class: 'daily-r' }, h('span', {}, `${t('dailyDone')}: ${d}/${ROUNDS * MAX}`), btn('btn small', t('dTrain'), () => daily(null), { 'data-daily': 'free' })) : null);
}
function daily(day) {
  leave(); unlock(); const g = ++gen, closed = CASES.filter((c) => save.cases[c.id]), people = [...new Set(['quaranta', 'primo', 'fiore', ...closed.flatMap((c) => Object.keys(c.people))])]; audio.music('lumi');
  show('daily', h('div', { class: 'loading', role: 'status' }, h('i', { class: 'spool' }), h('p', {}, t('loading'))));
  playDaily({ h, btn, ibtn, t, sfx, show, layer, still, getWorld: makeWorld, alive: () => g === gen, puzzle: makeDaily(day || `free-${Date.now()}`, closed.map((c) => c.set), people), onQuit: (why) => { films(); if (why === 'no3d') toast(t('dNo3d')); },
    onDone: (n) => { if (day) { save.daily[day] = n; for (const k of Object.keys(save.daily).sort().slice(0, -60)) delete save.daily[k]; store.save(save); } sfx('ok'); show('result', h('div', { class: 'result r-true' }, h('p', { class: 'kicker' }, t('daily')), h('h1', { class: 'bigstamp' }, `${n}/${ROUNDS * MAX}`), h('h3', {}, t('dRes')), h('p', { class: 'lead' }, t(n >= 17 ? 'dR3' : n >= 9 ? 'dR2' : 'dR1')), day && streak(save.daily, day) > 1 ? h('p', {}, `${t('dStreak')}: ${streak(save.daily, day)}`) : null, h('div', { class: 'res-btns' }, btn('btn main', t('dTrain'), () => daily(null)), btn('btn ghost', t('toFilms'), films, { 'data-films': '1' })))); world?.clear?.(); }
  }).catch((e) => { console.warn(e); if (g === gen) { films(); toast(t('loadErr')); } });
}
function briefing(c) {
  const live = save.states[c.id]?.status === 'open' && save.states[c.id].intro; let d = cfg.difficulty;
  const pills = h('div', { class: 'pills', role: 'radiogroup', 'aria-label': t('diff') }), note = h('p', { class: 'fine' }); const draw = () => { pills.replaceChildren(...['easy', 'normal', 'hard'].map((k) => btn('pill' + (d === k ? ' on' : ''), t(k), () => { d = cfg.difficulty = k; draw(); }, { role: 'radio', 'aria-checked': String(d === k) }))); note.textContent = t(d + 'D'); }; draw();
  const s = sheet({ title: tr(c.title), cls: 'brief', body: [h('div', { class: 'brief-art', style: `background-image:url(${art(`posters/${c.id}.webp`)})` }), h('p', { class: 'kicker' }, tr(c.film)), h('p', { class: 'place' }, tr(c.place)), h('p', { class: 'lead' }, tr(c.brief)), live ? null : h('h3', {}, t('diff')), live ? null : pills, live ? null : note], foot: [live || save.cases[c.id] ? btn('btn ghost', t('again'), async () => { if (live && !await ask(t('again'), t('wipeQ').replace(/.*/, L() === 'it' ? 'Le indagini in corso su questo caso ripartono da zero.' : 'Your work on this case starts over from zero.'), t('yes'), t('no'))) return; delete save.states[c.id]; s.close(true); play(c, d); }) : null, btn('btn main clap', live ? t('goon') : t('start'), () => { unlock(); sfx('clap'); if (!live) delete save.states[c.id]; s.close(true); play(c, d); })] });
}
const unlock = () => { audio.unlock(); audio.volumes({ music: cfg.music, sfx: cfg.sfx }); };
function settings() {
  const seg = (label, opts, get, set) => h('div', { class: 'set-row' }, h('span', {}, label), h('div', { class: 'pills', role: 'radiogroup', 'aria-label': label }, opts.map(([v, l]) => btn('pill' + (get() === v ? ' on' : ''), l, () => { set(v); store.save(save); bodyClass(); redraw(); }, { role: 'radio', 'aria-checked': String(get() === v) })))), rng = (label, k) => h('label', { class: 'set-row' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 1, step: .05, value: cfg[k], class: 'scrub', oninput: (e) => { cfg[k] = +e.target.value; audio.volumes({ [k]: cfg[k] }); store.save(save); }, onchange: () => sfx('tick') }));
  const back = screen, s = sheet({ title: t('settings'), body: [], onClose: () => { if (back === 'title') title(); if (back === 'films') films(); if (back === 'play') { hud(); labels(); } } });
  const redraw = () => { $('h2', s.el).textContent = t('settings'); s.set(seg(t('lang'), [['it', 'Italiano'], ['en', 'English']], () => cfg.lang, (v) => { cfg.lang = v; }), rng(t('music'), 'music'), rng(t('sfx'), 'sfx'), seg(t('big'), [[false, t('off')], [true, t('on')]], () => !!cfg.big, (v) => { cfg.big = v; }), seg(t('reduce'), [[false, t('off')], [true, t('on')]], still, (v) => { cfg.reduced = v; world?.setStill(v); }), seg(t('quality'), [['auto', t('qauto')], ['low', t('qlow')], ['high', t('qhigh')]], () => cfg.quality, (v) => { cfg.quality = v; }), store.persistent ? null : h('p', { class: 'warn' }, t('noSave')), screen === 'play' ? btn('btn wide', t('exit'), () => { s.close(true); films(); }) : null, screen === 'play' ? h('p', { class: 'fine' }, t('exitD')) : btn('btn ghost wide danger', t('wipe'), async () => { if (await ask(t('wipe'), t('wipeQ'), t('yes'), t('no'))) { store.erase(); location.reload(); } }), h('p', { class: 'fine' }, t('fiction'))); };
  redraw();
}
function notebook() { const n = Object.keys(save.cases).length; sheet({ title: t('notebook'), cls: 'tall note', body: NOTES.map((p) => p.after <= n ? h('article', { class: 'jot' }, h('h3', {}, tr(p.title)), h('p', {}, tr(p))) : h('article', { class: 'jot shut' }, h('h3', {}, '· · ·'))) }); }

/* ---- loading a case ---- */
let gen = 0;
async function makeWorld() {
  if (world && world.q === cfg.quality) return world; world?.dispose(); stage.replaceChildren(); const m3 = await import('./world.js').catch(() => null);
  if (m3?.webglOk() && !new URLSearchParams(location.search).has('2d')) try { world = m3.createWorld(stage, { quality: cfg.quality, reduced: still() }); } catch { world = null; }
  if (!world) { world = (await import('./flat.js')).createFlat(stage); toast(t('no3d')); } world.q = cfg.quality; return world;
}
async function flat() { world?.dispose(); stage.replaceChildren(); world = (await import('./flat.js')).createFlat(stage); world.q = cfg.quality; toast(t('no3d')); }
async function play(c, difficulty = cfg.difficulty) {
  const g = ++gen; K = c; S = save.states[c.id]; if (!S || S.status !== 'open') { S = E.createState(c, { difficulty, past: save.cases }); save.states[c.id] = S; } persist();
  show('play', h('div', { class: 'loading', role: 'status' }, h('i', { class: 'spool' }), h('p', {}, t('loading')))); audio.music(c.music);
  const opts = { finds: c.finds, people: c.people, spots: c.spots, dress: c.dress, cast: [...Object.keys(c.people), ...(c.extras || [])].filter((p) => !c.absent?.includes(p)), light: 'scena' };
  try { await makeWorld(); try { await world.load(c.set, opts); } catch (e) { if (world.kind !== '3d' || !navigator.onLine) throw e; console.warn('3D set failed', e); await flat(); await world.load(c.set, opts); } } catch (e) { if (g !== gen) return; console.warn(e); show('play', h('div', { class: 'loading' }, h('p', {}, t('loadErr')), btn('btn main', t('retry'), () => play(c)), btn('btn ghost', t('back'), films))); return; }
  if (g !== gen) return; world.onPick(openFind); world.onLost?.(async () => { if (g !== gen || !K) return; const at = world.shot, m = world.mode; endCard(); document.querySelectorAll('.veil').forEach((v) => v.remove()); talkWho = talkLine = null; $('.talk')?.remove(); app.classList.remove('hush'); await flat(); await world.load(c.set, opts); if (g !== gen) return; world.onPick(openFind); world.onShot(() => labels()); world.goShot(at); world.setMode(m); refresh(); });   // 3D is gone for good: the photographs take over, nothing is lost
  world.onShot(() => { labels(); }); world.setStill(still()); hud(); marks();
  if (!S.intro) { app.classList.add('hush'); await lines(c.intro, { skip: true }); if (g !== gen) return; app.classList.remove('hush'); S.intro = true; persist(); world.back(); }
  coach();
}
function leave() { gen++; endCard(); talkWho = talkLine = null; if (K && S) persist(); world?.clear?.(); K = S = null; coachOn = null; }

/* ---- the frame around the set ---- */
const news = () => ({ lab: K.labs.filter((l) => !S.labs.includes(l.id) && E.canLab(K, S, l)).length, talk: Object.keys(K.talk).filter((i) => !S.heard.includes(i) && E.canHear(K, S, i)).length, finds: K.finds.filter((f) => f.nature && S.finds.includes(f.id) && !S.stamps[f.id]).length });
function hud() {
  if (!K) return; const n = news(), tab = (id, ic, k, fn, c) => h('button', { type: 'button', class: 'tab', 'data-tab': id, onclick: fn, html: icon(ic) + `<span>${t(k)}</span>` + (c ? `<b class="dot">${c}</b>` : '') });
  const shots = SHOTS[K.set] || [], foot = h('footer', { class: 'tabs' }, tab('finds', 'bag', 'tFinds', findsSheet, n.finds), tab('lab', 'lab', 'tLab', labSheet, n.lab), tab('talk', 'talk', 'tTalk', talkSheet, n.talk), tab('script', 'pen', 'tScript', scriptSheet, 0));
  app.replaceChildren(h('header', { class: 'hud' }, ibtn('', 'menu', t('menu'), settings), h('div', { class: 'hud-t' }, h('b', {}, tr(K.title)), h('span', { class: 'takes', role: 'img', 'aria-label': `${t('takes')}: ${S.takes}` }, ...Array.from({ length: S.takesMax }, (_, i) => h('i', { class: i < S.takes ? 'on' : '' })))), ibtn('help', 'q', t('hint'), hintSheet)),
    h('div', { class: 'coach', role: 'status', hidden: true }), h('nav', { class: 'shots', 'aria-label': t('shot') }, ibtn('', 'l', t('prevShot'), () => { sfx('tick'); world.nextShot(-1); }), h('div', { class: 'shot-t' }, h('span', { class: 'shot-n' }), h('span', { class: 'pips' }, ...shots.map((_, i) => h('i', { 'data-i': i })))), ibtn('', 'r', t('nextShot'), () => { sfx('tick'); world.nextShot(1); }), h('button', { type: 'button', class: 'ib lamp', html: icon('bulb'), onclick: toggleLight })), foot);
  labels(); if (coachOn) coach();
}
function labels() { const e = $('.shot-n'); if (!e || !world) return; e.textContent = SHOTS[K.set]?.[world.shot]?.[L() === 'it' ? 0 : 1] || `${t('shot')} ${world.shot + 1}`; document.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i === world.shot)); const w = world.mode === 'servizio', b = $('.lamp'); b.classList.toggle('on', w); b.setAttribute('aria-pressed', String(w)); b.setAttribute('aria-label', t(w ? 'toScene' : 'toWork')); }
function toggleLight() { const m = world.mode === 'scena' ? 'servizio' : 'scena'; world.setMode(m); sfx('lamp'); if (m === 'servizio' && !S.seen.includes('servizio')) { S.seen.push('servizio'); persist(); } labels(); toast(t(m === 'scena' ? 'lightScene' : 'lightWork'), 'soft'); coach(); }
function marks() { const hl = E.DIFFICULTY[S.difficulty].highlight; for (const f of K.finds) world.mark(f.id, { on: E.canFind(K, S, f), done: S.finds.includes(f.id) && (!f.detail || S.details.includes(f.id)), label: tr(f.name), hl }); }
function refresh() { persist(); hud(); marks(); }
function coach() {
  const el = $('.coach'); if (!el || !K?.tutorial || S.difficulty === 'hard' || talkWho || $('.card')) { if (el) el.hidden = true; return; } const x = { labs: news().lab }, c = COACH.find((q) => !save.coach[q.id] && q.when(S, x));
  if (coachOn && !c || coachOn && c?.id !== coachOn) { save.coach[coachOn] = 1; coachOn = null; } if (!c) { el.hidden = true; return; } coachOn = c.id; el.hidden = false; el.replaceChildren(face('primo'), h('p', {}, h('b', {}, t('primoSays')), ' ', tr(c)), ibtn('close', 'x', t('close'), () => { save.coach[c.id] = 1; coachOn = null; el.hidden = true; persist(); }));
}

/* ---- lines of dialogue: tap anywhere to go on ---- */
function lines(list, { skip = false, dark = false } = {}) {
  return new Promise((done) => {
    let i = -1, cur = null; world?.quiet?.(true); const who = h('p', { class: 'l-who' }), txt = h('p', { class: 'l-txt' }), pic = h('div', { class: 'l-pic' }), el = h('div', { class: `lines ${dark ? 'dark' : ''}`, role: 'dialog', 'aria-label': t('tTalk'), onclick: (e) => { if (!e.target.closest('.l-skip')) next(); } }, h('div', { class: 'l-box', 'aria-live': 'polite' }, pic, h('div', { class: 'l-in' }, who, txt), btn('l-next', '▸', null, { 'aria-label': t('cont') })), skip ? btn('l-skip', t('skip'), end) : null); layer.append(el); $('.l-next', el).focus({ preventScroll: true });
    function end() { el.remove(); world?.quiet?.(false); if (cur) world?.act?.(cur, {}); done(); }
    async function next() {
      if (++i >= list.length) return end(); const l = list[i], s = tr(l); if (cur) world?.act?.(cur, { mood: 'neutral', base: 'idle', clip: 'idle' }); cur = l.who === 'narr' || l.who === 'serra' ? null : l.who; el.classList.toggle('narr', l.who === 'narr'); who.textContent = nameOf(l.who); txt.textContent = s; txt.classList.remove('go'); void txt.offsetWidth; txt.classList.add('go'); sfx(l.sfx || 'tap');
      if (l.light) world?.setMode(l.light); pic.replaceChildren(...(cur && !world?.has?.(cur) && world?.kind !== '3d' ? [face(cur)] : []));
      if (l.shot != null && !cur) world?.goShot(l.shot - 1); if (cur && world) { await world.talk(cur); world.act(cur, { clip: l.clip || 'talk1', mood: l.mood, say: Math.min(6000, s.length * 48) }); } else if (!cur && l.who === 'narr' && l.shot == null && world && i) world.back?.();
    }
    next();
  });
}

/* ---- exhibits ---- */
let card = null; const endCard = () => { if (card) { card.remove(); card = null; world?.closeProp?.(); } };
async function openFind(id, { from } = {}) {
  if (!K || talkWho || $('.lines')) return; const f = K.finds.find((x) => x.id === id), r = E.examine(K, S, id); if (!r.ok) return; endCard(); sfx(r.first ? 'photo' : 'paper'); if (r.first) document.body.classList.add('flash'), setTimeout(() => document.body.classList.remove('flash'), 260);
  app.classList.add('hush'); world.quiet?.(true); if (!from) world.focus(id); const three = f.kind === 'prop'; const got = new Set(r.facts); persist();
  const body = h('div', { class: 'card-in' }), el = card = h('section', { class: `card k-${f.kind}`, role: 'dialog', 'aria-label': tr(f.name) }, body); layer.append(el);
  const finish = () => { endCard(); world.quiet?.(false); app.classList.remove('hush'); if (!from) world.back(); refresh(); coach(); from?.(); };
  const seenDetail = () => S.details.includes(id);
  function gotDetail() { if (seenDetail() || card !== el) return; const d = E.detail(K, S, id); if (!d.ok) return; d.facts.forEach((x) => got.add(x)); sfx('find'); persist(); draw(true); }
  function draw(fresh) {
    body.replaceChildren(...[h('h2', { tabindex: '-1' }, tr(f.name)), f.thread ? h('span', { class: 'tag' }, t('thread')) : null, h('p', { class: 'desc' }, tr(f.desc)),
      f.doc ? h('div', { class: 'doc' }, h('h4', {}, tr(f.doc.head)), ...f.doc.lines.map((l) => h('p', { class: l.mark ? 'mk' : '' }, tr(l)))) : null,
      f.detail ? seenDetail() ? h('p', { class: 'found' + (fresh ? ' go' : '') }, tr(f.detail.text)) : h('div', { class: 'turn' }, h('p', {}, `↻ ${tr(f.detail.hint)}. `, h('small', {}, t('turnIt'))), btn('btn small', t('flip'), () => { world.revealProp?.(); setTimeout(gotDetail, still() ? 0 : 500); }, { 'data-flip': '1' })) : null,
      got.size ? h('p', { class: 'gain1' }, `✎ ${t('noted')}: ${got.size} ${t(got.size > 1 ? 'noteN' : 'note1')}`) : null,
      f.nature ? h('div', { class: 'stamps' }, h('span', {}, t(f.kind === 'doc' ? 'stampAskEv' : 'stampAsk')), h('div', { class: 'row' }, ...[['real', 'real'], ['staged', 'fake']].map(([v, k]) => btn(`stampb ${v}` + (S.stamps[id] === v ? ' on' : ''), t(k), () => { E.stamp(K, S, id, S.stamps[id] === v ? null : v); sfx('stamp'); persist(); draw(); }, { 'aria-pressed': String(S.stamps[id] === v), 'data-stamp': v })))) : null,
      btn('btn main wide', f.kind === 'prop' ? t('putDown') : t('close'), finish, { 'data-close': '1' })].filter(Boolean)); if (!fresh && document.activeElement === document.body) $('h2', body).focus({ preventScroll: true });
  }
  draw(); if (three) { if (!from) await wait(still() ? 0 : 620); if (card !== el) return; const ok = await world.prop(f.prop, (w) => { if (w === 'detail') gotDetail(); }).catch(() => false); if (card !== el) return world.closeProp?.(); el.classList.toggle('flatprop', !ok); }
}
const srcOf = (id) => K.finds.some((f) => [...(f.gives || []), ...(f.detail?.gives || [])].includes(id)) ? 'fromSet' : K.labs.some((l) => l.gives.includes(id)) ? 'fromLab' : 'fromTalk';
function factList(onPick, sel) { const out = []; for (const g of ['fromLab', 'fromSet', 'fromTalk']) { const ids = S.facts.filter((f) => srcOf(f) === g); if (ids.length) out.push(h('h3', { class: 'grp' }, t(g)), h('ul', { class: 'facts' }, ...ids.map((f) => h('li', {}, onPick ? btn('fact' + (sel === f ? ' on' : ''), tr(K.facts[f]), () => onPick(f), { 'data-fact': f }) : h('p', { class: 'fact' }, tr(K.facts[f])))))); } return out; }
function findsSheet(tab = 0) {
  tab = +tab || 0; const s = sheet({ title: t('finds'), cls: 'tall', onClose: () => { refresh(); coach(); } });
  const draw = () => s.set(h('div', { class: 'pills', role: 'tablist' }, btn('pill' + (tab ? '' : ' on'), `${t('finds')} · ${S.finds.length}`, () => { tab = 0; draw(); }, { role: 'tab', 'aria-selected': String(!tab) }), btn('pill' + (tab ? ' on' : ''), `${t('notes')} · ${S.facts.length}`, () => { tab = 1; draw(); }, { role: 'tab', 'aria-selected': String(!!tab), 'data-notes': '1' })),
    ...(tab ? factList() : S.finds.length ? [h('ul', { class: 'exh' }, ...S.finds.map((i) => { const f = K.finds.find((x) => x.id === i), v = S.stamps[i]; return h('li', {}, btn('ex', [h('span', { class: 'ex-n' }, h('b', {}, tr(f.name)), h('small', {}, f.detail && !S.details.includes(i) ? `↻ ${tr(f.detail.hint)}` : tr(f.desc).split(/[.:]/)[0])), v ? h('span', { class: `st ${v}` }, t(v === 'real' ? 'real' : 'fake')) : f.nature ? h('span', { class: 'st none' }, t('notStamped')) : null], () => { s.close(true); openFind(i, { from: () => findsSheet(0) }); }, { 'data-ex': i })); }))] : [h('p', { class: 'empty' }, t('noFinds'))])); draw();
}

/* ---- bench ---- */
function labSheet() {
  const s = sheet({ title: t('tLab'), cls: 'tall', onClose: () => { refresh(); coach(); } }); const avail = K.labs.filter((l) => S.labs.includes(l.id) || E.canLab(K, S, l)), lock = K.labs.filter((l) => !avail.includes(l));
  s.set(h('p', { class: 'lead' }, t('labIntro')), avail.length ? null : h('p', { class: 'empty' }, t('labNone')), h('ul', { class: 'exh' }, ...avail.map((l) => h('li', {}, btn('ex', [h('span', { class: 'ex-n' }, h('b', {}, tr(l.name)), h('small', {}, [].concat(l.find).map((x) => tr(K.finds.find((f) => f.id === x).name)).join(' · '))), h('span', { class: `st ${S.labs.includes(l.id) ? 'real' : 'none'}` }, t(S.labs.includes(l.id) ? 'labDone' : 'labTodo'))], () => { s.close(true); openLab(l); }, { 'data-lab': l.id }))), ...lock.map(() => h('li', {}, h('div', { class: 'ex shut' }, h('span', { class: 'ex-n' }, h('b', {}, '· · ·'), h('small', {}, t('labLocked')))))))); 
}
let labApi = null;
function openLab(l) {
  const s = sheet({ title: tr(l.name), cls: 'tall labs', solid: true, onClose: () => { labApi = null; refresh(); labSheet(); } }); const box = h('div', { class: `lab lab-${l.type}` }), msg = h('p', { class: 'lab-msg', role: 'alert' }); let over = false;
  const end = (first) => { const r = first ? E.lab(K, S, l.id) : { facts: [] }; persist(); if (first) sfx('ok'); const facts = first && r.facts.length ? r.facts : l.gives; msg.remove(); const res = h('div', { class: 'lab-res' + (first ? ' go' : '') }, h('ul', { class: 'gain' }, ...facts.map((f) => h('li', {}, tr(K.facts[f])))), h('details', { class: 'how' }, h('summary', {}, t('howReal')), h('p', {}, HOW[l.type][L() === 'it' ? 0 : 1])), btn('btn main wide', t('cont'), () => s.close(), { 'data-labok': '1' })); s.box.append(res); res.scrollIntoView?.({ block: 'end', behavior: still() ? 'auto' : 'smooth' }); };
  s.set(box, msg); const again = S.labs.includes(l.id); labApi = LABS[l.type].mount(box, l.params, { t, tr, lang: L(), sfx, still: still(), done: () => { if (over) return; over = true; box.classList.add('done'); if (!again) end(true); }, fail: (m) => { if (over) return; sfx('no'); msg.textContent = m; msg.classList.remove('go'); void msg.offsetWidth; msg.classList.add('go'); } }); if (again) end(false);
}

/* ---- people ---- */
function talkSheet() {
  const s = sheet({ title: t('tTalk'), cls: 'tall', onClose: () => { refresh(); coach(); } }); s.set(h('p', { class: 'lead' }, t('talkIntro')), h('ul', { class: 'exh' }, ...Object.entries(K.people).filter(([, p]) => !p.off).map(([id, p]) => { const fresh = Object.keys(K.talk).filter((i) => K.talk[i].who === id && !S.heard.includes(i) && E.canHear(K, S, i)).length, br = E.onBreak(K, S, id); return h('li', {}, btn('ex who' + (br ? ' away' : ''), [face(id), h('span', { class: 'ex-n' }, h('b', {}, p.name), h('small', {}, tr(p.role)), h('em', { class: fresh ? 'hot-t' : '' }, t(br ? 'onBreak' : fresh ? 'newLine' : 'nothingNew')))], () => { s.close(true); startTalk(id); }, { 'data-who': id })); })));
}
function startTalk(id) { talkWho = id; talkLine = null; app.classList.add('hush'); world.talk(id); sfx('step'); world.act(id, { mood: 'neutral', clip: 'listen', base: 'listen' }); drawTalk(); }
function endTalk() { const id = talkWho; talkWho = talkLine = null; $('.talk')?.remove(); if (id) world.act(id, { mood: 'neutral', clip: 'idle', base: 'idle' }); app.classList.remove('hush'); world.back(); refresh(); coach(); }
function drawTalk({ text, broke, facts = [] } = {}) {
  const old = $('.talk'), had = old?.contains(document.activeElement) ? document.activeElement.dataset.topic || 'end' : null; old?.remove(); const id = talkWho, p = K.people[id], all = Object.entries(K.talk).filter(([i, l]) => l.who === id && (S.heard.includes(i) || E.canHear(K, S, i))), br = E.onBreak(K, S, id), l = talkLine && K.talk[talkLine];
  const el = h('section', { class: 'talk' + (old ? ' stay' : ''), role: 'dialog', 'aria-label': p.name }, h('header', {}, world.kind !== '3d' ? face(id, 'bigf') : null, h('div', {}, h('b', {}, p.name), h('small', {}, tr(p.role))), ibtn('close', 'x', t('endTalk'), endTalk)),
    h('div', { class: 'say', 'aria-live': 'polite' }, text ? h('p', { class: 'q' + (broke ? ' broke' : '') }, text) : h('p', { class: 'q dim' }, t('ask')), facts.length ? h('ul', { class: 'gain' }, ...facts.map((f) => h('li', {}, tr(K.facts[f])))) : null),
    h('div', { class: 'topics' }, ...all.map(([i, x]) => btn(`topic ${S.heard.includes(i) ? 'old' : 'new'} ${S.broken.includes(i) ? 'cut' : ''} ${i === talkLine ? 'cur' : ''}`, tr(x.q), () => say(i), { 'data-topic': i }))),
    h('div', { class: 'row end' }, btn('btn ghost', t('endTalk'), endTalk, { 'data-endtalk': '1' }), btn('btn stopb', br ? t('onBreak').split(':')[0] : t('stop'), () => l ? stopSheet() : toast(t('cantStop')), { disabled: br || !l || S.broken.includes(talkLine), 'data-stop': '1' }))); layer.append(el);
  if (had) (el.querySelector(`[data-topic="${had}"]`) || el.querySelector('[data-endtalk]'))?.focus({ preventScroll: true });   // the panel is redrawn at every answer: the keyboard stays where it was
}
function say(i) { const r = E.hear(K, S, i), l = r.line; if (!r.ok) return; talkLine = i; persist(); const b = S.broken.includes(i), s = tr(b ? l.broken : l); sfx(r.facts.length ? 'find' : 'tap'); world.act(talkWho, { clip: b ? 'confess' : l.clip || 'talk1', mood: l.mood || 'neutral', say: Math.min(7000, s.length * 48) }); drawTalk({ text: s, broke: b, facts: r.facts }); }
const HUFF = { it: ['No, guardi, questo non c\'entra niente.', 'E allora? Che cosa cambierebbe?', 'Mi scusi, ma così non andiamo lontano.'], en: ['No, look, that has nothing to do with it.', 'And so? What difference would that make?', 'Forgive me, but this is getting us nowhere.'] };
function stopSheet() {
  const s = sheet({ title: t('stopAsk'), cls: 'tall', body: [h('blockquote', { class: 'quote' }, tr(K.talk[talkLine])), h('p', { class: 'fine' }, t('stopHow')), ...factList((f) => { s.close(true); const i = talkLine, r = E.stop(K, S, i, f); persist();
    if (r.ok) { sfx('stop'); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 260); world.act(talkWho, { clip: 'shock', mood: 'shock', base: 'listen' }); const w = talkWho; setTimeout(() => talkWho === w && world.act(w, { mood: r.line.mood === 'proud' ? 'worried' : 'sad', clip: 'confess', say: 2400 }), still() ? 0 : 900); drawTalk({ text: tr(r.line.broken), broke: true, facts: r.facts }); toast(t('broke'), 'good'); }
    else { sfx('no'); world.act(talkWho, { clip: 'deny', mood: 'angry', say: 1600 }); drawTalk({ text: r.onBreak ? (L() === 'it' ? 'Basta. Mi prendo una pausa. Torni quando ha qualcosa di serio.' : 'Enough. I\'m taking a break. Come back when you have something serious.') : HUFF[L()][S.wrongStops % 3] }); } })] });
}

/* ---- the true script ---- */
function pageText(p, onSlot) { return tr(p.text).split(/(\{\w+\})/).map((x) => { const m = /^\{(\w+)\}$/.exec(x); if (!m) return x; const v = S.script[p.id]?.[m[1]], w = v ? tr(K.words[v]) : t('pick'); const go = () => onSlot(m[1]); return onSlot ? h('span', { class: 'slot' + (v ? ' full' : ''), role: 'button', tabindex: 0, onclick: go, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }, 'data-slot': `${p.id}.${m[1]}` }, w) : h('b', {}, w); }); }
function scriptSheet() {
  const s = sheet({ title: t('tScript'), cls: 'tall script', onClose: () => { refresh(); coach(); } });
  const draw = () => {
    const pages = K.script.pages.map((p, i) => { const pr = S.script[p.id]?.proof; return h('article', { class: 'pg', 'data-page': p.id }, h('h3', {}, `${t('page')} ${i + 1}`), h('p', { class: 'pgt' }, ...pageText(p, (b) => pickWord(p, b))), btn('proof' + (pr ? ' full' : ''), pr ? [h('small', {}, t('proof')), tr(K.facts[pr])] : `＋ ${t('addProof')}`, () => pickProof(p), { 'data-proof': p.id })); });
    const key = K.finds.filter((f) => f.nature && f.key !== false), un = key.filter((f) => !S.stamps[f.id]).length, mp = K.script.pages.filter((p) => !S.script[p.id]?.proof || !Object.keys(p.blanks).every((b) => S.script[p.id][b])).length;
    s.set(h('p', { class: 'lead' }, t('scriptIntro')), ...pages, h('div', { class: 'status' }, mp ? h('p', {}, `${t('missPages')}: ${mp}`) : null, un ? h('p', {}, `${t('missStamps')}: ${un}`) : null), btn('btn main wide clap', t('submit'), hand, { disabled: !E.scriptReady(K, S), 'data-submit': '1' }));
  };
  function pickWord(p, b) { const k = p.blanks[b].kind, ws = S.words.filter((w) => K.words[w].kind === k); const q = sheet({ title: t('pick'), cls: 'small', body: [h('p', { class: 'pgt mini' }, ...pageText(p)), h('div', { class: 'words' }, ...ws.map((w) => btn('word' + (S.script[p.id]?.[b] === w ? ' on' : ''), tr(K.words[w]), () => { E.fill(K, S, p.id, b, w); sfx('chalk'); persist(); q.close(true); draw(); }, { 'data-word': w })))] }); }
  function pickProof(p) { const q = sheet({ title: t('addProof'), cls: 'tall', body: [h('p', { class: 'pgt mini' }, ...pageText(p)), ...factList((f) => { E.fill(K, S, p.id, 'proof', f); sfx('paper'); persist(); q.close(true); draw(); }, S.script[p.id]?.proof)] }); }
  async function hand() {
    const loose = []; if (S.difficulty !== 'hard') { if (S.heard.some((i) => !S.broken.includes(i) && (K.talk[i].contradictedBy || []).some((f) => S.facts.includes(f)))) loose.push(t('looseStop')); if (news().lab) loose.push(t('looseLab')); if (K.finds.some((f) => S.finds.includes(f.id) && f.detail && !S.details.includes(f.id))) loose.push(t('looseDetail')); if (K.finds.some((f) => !S.finds.includes(f.id) && E.canFind(K, S, f))) loose.push(t('looseFind')); }
    if (!await ask(t('sure'), t('sureText') + (loose.length ? ` ${t('sureLoose')}${loose.join(', ')}.` : ''), t('sign'), t('reread'))) return; const r = E.submit(K, S); if (!r.ok) return; persist();
    if (r.result) { s.close(true); return ending(r.result); }
    sfx('burn'); const b = [h('p', { class: 'lead' }, t('burn1'))]; if (r.feedback === 'pages') { const bad = K.script.pages.map((p, i) => r.pages[p.id].ok ? null : i + 1).filter(Boolean); if (bad.length) b.push(h('p', {}, t('burnPages') + bad.join(', '))); if (r.wrongStamps) b.push(h('p', {}, t('burnStamps') + r.wrongStamps)); } else if (r.feedback === 'count') b.push(h('p', {}, t('burnCount') + (r.wrongPages + r.wrongStamps))); else b.push(h('p', {}, t('burnNone'))); b.push(h('p', { class: 'fine' }, `${t('takes')}: ${S.takes}`)); const q = sheet({ title: t('burned'), cls: 'small burnt', body: [face('malvisi', 'bigf'), ...b], foot: [btn('btn main', t('reread'), () => q.close(), { 'data-burnok': '1' })] }); hud(); draw();
  }
  draw();
}

/* ---- hints: where to look, then what, then the answer ---- */
function hintSheet() {
  const a = E.hint(K, S), key = JSON.stringify([a.type, a.id, a.fact]); if (key !== hintKey) { hintKey = key; hintLevel = 0; } if (!hintLevel) { S.hints += E.DIFFICULTY[S.difficulty].hintCost; persist(); }
  const f = K.finds.find((x) => x.id === a.id), l = K.labs.find((x) => x.id === a.id), k = K.talk[a.id], p = K.script.pages.find((x) => x.id === a.id), n = p && K.script.pages.indexOf(p) + 1, sh = f && [].concat(f.shot)[0] - 1, name = (i) => SHOTS[K.set][i][L() === 'it' ? 0 : 1];
  const tips = { examine: () => [`${t('hShot')}: «${name(sh)}»${f.light === 'servizio' ? `, ${t('hLight')}` : ''}.`, `${tr(f.name)}.`], detail: () => [t('hDetail'), `${tr(f.name)}.`, `${tr(f.detail.hint)}.`], lab: () => [t('hLab'), `«${tr(l.name)}».`, HOW[l.type][L() === 'it' ? 0 : 1].split('. ')[0] + '.'], hear: () => [t('hHear'), `${K.people[k.who].name}.`, `${t('hTopic')}: «${tr(k.q)}».`], stop: () => [t('hStop'), `${K.people[k.who].name} · «${tr(k.q)}».`, `${t('hUse')}: ${tr(K.facts[a.fact])}`], page: () => { const sol = E.solution(K, S)[p.id]; return [`${t('hPage')} ${n}.`, tr(p.hint), `${t('hAnswer')}: ${Object.keys(p.blanks).map((b) => tr(K.words[sol[b]])).join(' · ')}. ${sol.proof ? `(${t('hWith')}: ${tr(K.facts[sol.proof])})` : ''}`]; }, stamp: () => [t('hStamp'), `${tr(f.name)}.`, `${t('hAnswer')}: ${t(f.nature === 'real' ? 'real' : 'fake')}.`], submit: () => [t('hSubmit')] }[a.type]();
  const s = sheet({ title: t('hint'), cls: 'small hint', body: [] }); const draw = () => s.set(h('div', { class: 'hintb' }, face('primo', 'bigf'), h('div', {}, ...tips.slice(0, hintLevel + 1).map((x) => h('p', {}, x)))), h('div', { class: 'row end' }, hintLevel < tips.length - 1 ? btn('btn ghost', t('hintAgain'), () => { hintLevel++; draw(); }, { 'data-more': '1' }) : null, btn('btn main', t('hintOk'), () => { s.close(); if (a.type === 'examine' && hintLevel) { world.goShot(sh); if (f.light) { world.setMode(f.light); labels(); } } }))); draw();
}

/* ---- how it ends ---- */
async function ending(res) {
  const g = gen, c = K, s = S; app.replaceChildren(); document.body.dataset.screen = 'outro'; screen = 'outro'; const before = save.cases[c.id]; const gr = E.grade(s); if (!before || before.result !== 'true' || res === 'true' && gr > (before.grade || 0)) save.cases[c.id] = { result: res, grade: gr, difficulty: s.difficulty }; persist(); if (res === 'true') { try { window.__depth?.meta?.record('case_solved'); } catch { /* optional */ } }
  if (res === 'true' && world.replay) { audio.music('replay'); const cap = h('div', { class: 'reelcap', role: 'status', onclick: () => world.skipBeat() }, h('small', {}, t('replayT')), h('p', {})), bars = h('div', { class: 'letter' }); layer.append(bars, cap); stage.classList.add('bw'); await world.replay(c.replay, (i, b) => { const p = c.script.pages.find((x) => x.id === b.page); $('p', cap).replaceChildren(...(b.it ? [tr(b)] : pageText(p))); if (b.sfx) setTimeout(() => sfx(b.sfx), (b.at ?? 700)); }); stage.classList.remove('bw'); cap.remove(); bars.remove(); if (g !== gen) return; }
  audio.music(res === 'true' ? c.music : null); world.setMode(res === 'staged' ? 'scena' : 'servizio'); await lines(c.outro[res], { skip: true }); if (g !== gen) return;
  if (c.choice && res === 'true') { save.choice = await choose(c.choice); persist(); } const i = CASES.indexOf(c); if (c.finale) { const f = c.finale(save, res); if (f) await lines(f, { skip: true }); if (g !== gen) return; }
  const stars = { 3: 'g3', 2: 'g2', 1: 'g1' }[gr]; sfx(res === 'true' ? 'ok' : 'burn'); world.stopLoop(); show('result', h('div', { class: `result r-${res}` }, h('div', { class: 'res-art', style: `background-image:url(${art(`posters/${c.id}.webp`)})` }), h('p', { class: 'kicker' }, tr(c.title)), h('h1', { class: 'bigstamp' }, t({ true: 'resTrue', staged: 'resStaged', lost: 'resLost' }[res])), h('p', { class: 'lead' }, t({ true: 'resTrueD', staged: 'resStagedD', lost: 'resLostD' }[res])), res === 'true' ? h('p', { class: 'grade' }, '★'.repeat(gr) + '☆'.repeat(3 - gr), ' ', t(stars)) : null, h('h3', {}, t('afterT')), h('p', {}, tr(c.after[res])),
    h('div', { class: 'res-btns' }, res === 'true' && CASES[i + 1] ? btn('btn main clap', t('nextCase'), () => { leave(); films(); briefing(CASES[i + 1]); }) : null, res !== 'true' ? btn('btn main clap', t('again'), () => { delete save.states[c.id]; leave(); play(c, s.difficulty); }, { 'data-again': '1' }) : null, btn('btn ghost', t('toFilms'), films, { 'data-films': '1' }))));
}
const choose = (q) => new Promise((res) => { const el = h('div', { class: 'choice', role: 'dialog', 'aria-label': tr(q) }, h('p', {}, tr(q)), ...q.options.map((o) => btn('btn wide', tr(o), () => { el.remove(); res(o.id); }, { 'data-choice': o.id }))); layer.append(el); });

/* ---- life outside the game ---- */
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); audio.pause(); world?.stopLoop(); } else { audio.resume(); if (!stage.hidden) world?.resume(); } });
addEventListener('pagehide', persist);
bodyClass(); title();
window.__fc = { E, CASES, save, store, audio, get world() { return world; }, get K() { return K; }, get S() { return S; }, get lab() { return labApi; }, play, films, title, openFind, refresh, t, tr };
