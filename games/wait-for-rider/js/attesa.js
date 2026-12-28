// Puts the night, the picture, the sound and the thumb together.
import { createNight, CODE } from './sim/night.js';
import { APP, CLUES, ENDINGS, TALLY, NEED } from './data/story.js';
import { load, save, record } from './store.js';
import { setLang, lang, tr, t, SPOT, HEAR } from './i18n.js';
import * as snd from './audio.js';
import { createStage } from './view/stage.js';
import { drawMap } from './ui/map.js';

const $ = id => document.getElementById(id), B = document.body, ls = (() => { try { localStorage.getItem('x'); return localStorage; } catch { return { getItem: () => null, setItem() { } }; } })();
const store = load(ls), O = store.opts, keep = () => save(ls, store), sys = matchMedia('(prefers-reduced-motion: reduce)');
let night = null, stage = null, queue = [], busy = false, last = 0, screen = 'load', says = [], sayT = 0, capT = 0, tips = {}, sheetAt = 0, sure = 0, watch = 0, code = '', idleT = 0, opener = null, fin = 0, seenAct = 1, forced = null;
const calm = () => O.calm || sys.matches, el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const btn = (txt, fn, cls) => { const b = el('button', cls, txt); b.onclick = fn; return b; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function paras(node, txt) { node.replaceChildren(...txt.split('\n\n').map(p => el('p', '', p))); }
const go = s => { screen = s; B.dataset.screen = s; };
const show = (id, v) => { const e = $(id); if (e.classList.contains('on') === v) return; e.classList.toggle('on', v); e.inert = !v; };
const playing = () => screen === 'play';

// ---- words
function words() {
  setLang(O.lang); B.classList.toggle('large', O.text > 1); B.classList.toggle('calm', calm()); $('tTag').textContent = t('tag'); for (const [id, k] of [['bL', 'left'], ['bR', 'right'], ['bPhone', 'phone'], ['bPause', 'menu']]) $(id).setAttribute('aria-label', t(k)); $('list').setAttribute('aria-label', t('things'));
  $('pB').textContent = t('back'); $('phZ').textContent = t('askZeno'); $('phX').textContent = t('putAway'); $('pdT').textContent = t('code'); $('pdN').textContent = t('noCode'); titleNav(); if (night) { hud(true); if (night.menu) sheet(); }
}
function titleNav() {
  const n = Object.keys(store.endings).length, c = store.clues.length; const a = btn(store.runs || n ? t('again') : t('order'), start, 'main'); a.id = 'newGameBtn'; const row = el('div', 'row');
  const tag = (k, f, x) => { const b = btn(t(k), f); if (x) b.append(el('small', '', x)); return b; }; row.append(tag('fridge', () => page('fridge'), `${c}/12`), tag('receipts', () => page('receipts'), `${n}/12`)); const r2 = el('div', 'row'), p = el('a', '', t('portfolio')); p.href = '../../index.html'; r2.append(tag('settings', () => page('settings')), p); $('tNav').replaceChildren(a, row, r2);
}

// ---- pages: fridge, receipts, options, pause
function page(kind) {
  if (!$('page').classList.contains('on')) opener = document.activeElement; const p = $('page'), h = el('h2', '', t({ fridge: 'fridge', receipts: 'receipts', settings: 'settings', pause: 'pause' }[kind])); h.id = 'pgT'; h.tabIndex = -1; p.dataset.kind = kind; const body = el('div', 'body');
  if (kind === 'fridge') { const known = night ? [...night.known] : store.clues; body.append(el('p', 'sub', t('fridgeSub')), el('p', 'sub', t(known.length >= NEED ? 'enough' : 'more'))); const g = el('ul', 'notes'); for (const id in CLUES) { const k = known.includes(id), li = el('li', k ? '' : 'no', k ? tr(CLUES[id]) : t('unknown')); g.append(li); } body.append(g); }
  if (kind === 'receipts') { body.append(el('p', 'sub', t('recSub'))); const g = el('ul', 'recs'); for (const e of ENDINGS) { const s = store.endings[e.id], li = el('li', s ? '' : 'no'); li.append(el('b', '', s ? tr(e.t) : t('notYet')), el('span', '', s ? '★'.repeat(e.stars) + '☆'.repeat(5 - e.stars) : ''), el('p', '', s ? tr(e.v) : tr(e.hint))); g.append(li); } body.append(g); }
  if (kind === 'settings' || kind === 'pause') {
    if (kind === 'pause') { const n = el('div', 'row'); n.append(btn(t('resume'), closePage, 'main'), btn(t('fridge'), () => page('fridge'))); body.append(n); }
    const opt = (label, key, vals) => { const f = el('div', 'opt'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', label); f.append(el('span', '', label)); const w = el('div', 'seg'); for (const [v, x] of vals) { const b = btn(x, () => { O[key] = v; keep(); apply(); page(kind); $('page').querySelector(`[data-k="${key}-${v}"]`)?.focus(); }); b.dataset.k = `${key}-${v}`; b.setAttribute('aria-pressed', O[key] === v); w.append(b); } f.append(w); body.append(f); }, yn = [[true, t('on')], [false, t('offf')]];
    opt(t('lang'), 'lang', [['it', 'Italiano'], ['en', 'English']]); opt(t('sound'), 'sound', yn); opt(t('captions'), 'captions', yn); if (kind === 'settings') { opt(t('time'), 'slow', [[1, t('t1')], [2, t('t2')], [99, t('t99')]]); opt(t('soft'), 'soft', yn); } opt(t('calm'), 'calm', yn); opt(t('text'), 'text', [[1, t('tn')], [2, t('tl')]]); opt(t('quality'), 'quality', [['auto', t('qauto')], ['low', t('qlow')]]);
    if (kind === 'pause') body.append(btn(t('quit'), () => { closePage(); toTitle(); }, 'quiet'));
  }
  p.replaceChildren(h, body, kind === 'pause' ? '' : btn(t('close'), () => { if (night && playing() && kind === 'fridge') page('pause'); else closePage(); }, 'main')); show('page', true); h.focus({ preventScroll: true }); p.scrollTop = 0;
}
function closePage() { show('page', false); opener?.isConnected && opener.focus({ preventScroll: true }); }
function apply() { snd.setSound(O.sound); if (stage) { stage.calm = calm(); stage.setQuality(O.quality); } words(); }

// ---- the wait
async function start() {
  snd.unlock(); snd.play('paper'); show('page', false); show('paper', false); B.classList.remove('dot'); go('wait'); $('fade').classList.add('on'); await wait(calm() ? 30 : 380);
  const q = new URLSearchParams(location.search); night = createNight({ seed: forced ?? (+q.get('seed') || (Math.random() * 1e9 | 0)), clues: store.clues, runs: store.runs, slow: O.slow, soft: O.soft });
  stage.idle = false; stage.night = night; stage.inside = false; stage.shift = 0; await stage.enter('home'); queue = []; says = []; sayT = capT = fin = 0; seenAct = 1; watch = 0; tips = { run: store.runs > 0 }; busy = false; $('say').textContent = $('cap').textContent = ''; lists(); hud(true); go('play'); snd.setMood({ loc: 'home', power: 1, fear: 0, act: 1 }); $('fade').classList.remove('on'); stage.S.ty = -1.1; window.__wfr = api;
}
async function toTitle() { night = null; stage.night = null; stage.inside = false; stage.shift = 0; for (const s of ['sheet', 'peep', 'phone', 'pad', 'paper']) show(s, false); B.classList.remove('dot', 'peeping'); $('vig').style.opacity = ''; await stage.enter('home'); stage.idle = true; snd.setMood({ loc: 'home', power: 1, fear: 0, act: 1 }); titleNav(); go('title'); $('newGameBtn').focus({ preventScroll: true }); }

const WHERE = { bag: 'door', delivery: 'door', leave: 'door', smell: 'wardrobe', slam: 'home3a', door3b: 'door3b', backpack: 'backpack', bins: 'bins', lights_out: 'breaker', vest: 'actor', vest2: 'actor', dalia: 'actor', helmets: 'actor', gennaro: 'actor', ines: 'actor', palmieri: 'actor' };
/** Handles one thing the night reported. */
async function handle(e) {
  switch (e.type) {
    case 'menu': if (!night.menu) { stage.inside = false; break; } if (night.menu.id === 'inside') stage.inside = true; if (night.menu.id === 'headlight') stage.sweep(); { const w = WHERE[night.menu.id]; if (w && !night.menu.result) stage.lookAt(w); } sheet(); break;
    case 'say': if (e.k === 'amb' && (says.length || sayT > 0)) break; if (e.k !== 'amb') says = says.filter(s => s.k !== 'amb'); says.push(e); if (e.k !== 'amb' && sayT > .9) sayT = .9; break;
    case 'snd': { const s = e.from ? stage.side(e.from) : { pan: 0 }; snd.play(e.id, s.pan, s.back); if (HEAR[e.id] && (e.from || ['slam', 'ding', 'knock3', 'poweroff', 'bell', 'phone'].includes(e.id)) && !night.cue) caption(HEAR[e.id], e.from); break; }
    case 'clue': snd.play('clue'); toast(t('newClue')); break;
    case 'chat': $('bPhone').classList.add('new'); if (!night.dead) snd.play('phone'); break;
    case 'npc': await stage.npc(e.id); break;
    case 'peep': if (night.peep) { stage.shift = 0; await stage.look(night.peep.kind); B.classList.add('peeping'); $('eye').toggleAttribute('hidden', night.peep.kind !== 'eye'); $('pX').textContent = tr(night.peep.x); show('peep', true); $('pX').focus({ preventScroll: true }); } else { show('peep', false); B.classList.remove('peeping'); $('eye').setAttribute('hidden', ''); await stage.look(null); } break;
    case 'keypad': if (e.wrong) { code = ''; pad(); $('pdP').textContent = t('wrong'); snd.play('static'); } else { code = ''; $('pdP').textContent = t('codeP'); pad(); show('pad', true); stage.shift = .3; $('pdT').focus({ preventScroll: true }); } break;
    case 'go': { says = []; sayT = 0; $('say').textContent = ''; show('sheet', false); stage.shift = 0; $('fade').classList.add('on'); snd.play('walk'); snd.setMood({ loc: e.to }); await wait(calm() ? 60 : 300); await stage.enter(e.to, e.from); if (e.to === 'home') stage.S.yaw = stage.S.ty = 0; if (e.to === 'landing') { stage.S.yaw = stage.S.ty = e.from === 'home' ? .56 : .1; } if (e.to.startsWith('floor')) stage.lookAt(e.to === 'floor2' ? 'door2a' : 'door4a'); lists(); $('fade').classList.remove('on'); break; }
    case 'light': snd.setMood({ power: night.power }); break;
    case 'act': snd.setMood({ act: e.act }); break;
    case 'cue': if (night.cue) { const c = night.cue; $('cue').hidden = false; $('cue').querySelector('span').textContent = tr(c.cap); if (!tips.cue && !tips.run) { tips.cue = 1; toast(t('tip3'), 6); } } else $('cue').hidden = true; break;
    case 'fridge': stage.openFridge(); break;
    case 'cat': case 'drift': case 'keys': case 'plug': case 'pot': lists(); break;
    case 'end': await finale(e.id); break;
  }
}
async function pump() { if (busy) return; busy = true; try { while (queue.length && night) await handle(queue.shift()); } finally { busy = false; } }

function sheet() {
  const m = night.menu; if (!m) return; $('shW').textContent = m.who || ''; $('shW').hidden = !m.who; $('sheet').classList.toggle('app', m.who === APP || m.who === 'Zeno'); paras($('shX'), tr(m.x)); $('shC').replaceChildren(...m.c.map((c, i) => { const b = btn(tr(c.l), () => choose(i)); b.dataset.i = i; if (m.result) b.className = 'main'; return b; })); sheetAt = performance.now(); show('sheet', true); $('sheet').scrollTop = 0; $('shX').focus({ preventScroll: true }); says = []; sayT = 0; $('say').textContent = '';
  requestAnimationFrame(() => { if (night?.menu) stage.shift = Math.min(.36, $('sheet').offsetHeight / innerHeight * .5); }); if (stage.actor) stage.talk(stage.actor, Math.min(5, tr(m.x).length * .03));
}
function choose(i) { if (!night?.menu || busy || performance.now() - sheetAt < 260) return; snd.play('tap'); const had = night.menu; night.choose(i); if (!night.menu) { show('sheet', false); stage.shift = 0; stage.inside = false; } else if (night.menu !== had) show('sheet', false); flush(); }
function flush() { if (night) { queue.push(...night.drain()); pump(); } }
function touch(id) { if (!playing() || !night || busy || night.over || night.menu || night.peep || night.keypad) return; idleT = 0; if (night.phone) { night.togglePhone(false); } stage.focus(id); snd.play('tap'); night.touch(id); flush(); }
function phone(v) { if (!playing() || busy || !night || night.menu) return; snd.play('tap'); night.togglePhone(v); sure = 0; flush(); $('bPhone').classList.remove('new'); if (night.phone) { watch = 0; phoneUi(); show('phone', true); $('phE').focus({ preventScroll: true }); } else show('phone', false); }

function caption(txt, from) { if (!O.captions) return; let x = tr(txt); if (from) { const s = stage.side(from), a = Math.abs(s.angle); x += ', ' + t(a < .45 ? 'f' : a > 2.3 ? 'b' : s.angle > 0 ? 'r' : 'l'); } $('cap').classList.remove('note'); $('cap').textContent = x; capT = 3.4; }
let toastT = 0; function toast(x, s = 3) { $('cap').textContent = x; $('cap').classList.add('note'); capT = s; clearTimeout(toastT); toastT = setTimeout(() => $('cap').classList.remove('note'), s * 1000); }
function lists() {
  if (!night) return; const f = document.activeElement?.dataset?.s; $('list').replaceChildren(...stage.spots().map(s => { const b = btn(tr(SPOT[s.id]), () => touch(s.id)); b.dataset.s = s.id; return b; })); if (f) $('list').querySelector(`[data-s="${f}"]`)?.focus();
  $('marks').replaceChildren(); marks.clear();
}
const marks = new Map(); let near = null, hudT = 0;
function hud(force) {
  const n = night; if (!n) return; if (!force && (hudT -= 1) > 0) return; hudT = 8; $('clock').textContent = n.clock(); $('where').textContent = t(n.loc); for (const [id, k] of [['mH', 'hunger'], ['mF', 'fear'], ['mD', 'dignity']]) { const e = $(id), v = Math.round(n[k]); e.querySelector('b').style.transform = `scaleX(${v / 100})`; e.classList.toggle('hot', k === 'dignity' ? v < 30 : v > 70); e.lastChild.textContent = `${t(k)} ${v}%`; e.title = `${t(k)} ${v}%`; }
  $('batt').textContent = n.dead ? t('off') : n.plugged ? '⚡︎' : Math.ceil(n.battery) + '%'; $('bPhone').classList.toggle('low', !n.dead && n.battery < 20); $('vig').style.opacity = Math.min(1, .28 + Math.max(0, n.fear - 25) / 85).toFixed(2);
}
function targets(vis) {
  const quiet = !playing() || night.menu || night.peep || night.keypad || night.phone || stage.inside, keepIds = new Set(); let best = null, bd = 1e9;
  if (!quiet) for (const v of vis) {
    let m = marks.get(v.id); if (!m) { m = el('i'); $('marks').append(m); marks.set(v.id, m); } keepIds.add(v.id); m.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px)`; m.hidden = false; const cue = night.cue?.spot === v.id || v.id === (stage.loc === 'home' ? 'door' : 'home3a') && night.ringing; m.classList.toggle('cue', !!cue);
    const d = Math.hypot(v.x - innerWidth / 2, (v.y - innerHeight * .5) * .8); if (d < bd) { bd = d; best = v.id; } }
  for (const [id, m] of marks) { if (!keepIds.has(id)) m.hidden = true; m.classList.toggle('near', id === best); }
  if (bd > innerHeight * .3) best = null; if (best !== near || $('bAct').dataset.l !== lang()) { near = best; $('bAct').dataset.l = lang(); $('bAct').textContent = best ? tr(SPOT[best]) : t('look'); $('bAct').disabled = !best; $('bAct').dataset.s = best || ''; }
}
function phoneUi() {
  const n = night; $('phT').textContent = n.clock(); $('phB').textContent = Math.ceil(n.battery) + '%'; const m = n.map, red = m === 'red'; $('phA').textContent = t('arriving'); $('phE').textContent = `${red ? 1 : 2} ${t('min')}`; $('phS').textContent = watch > 7 ? t('frozen') : t({ approach: 'onway', circle: 'circle', red: 'red', inside: 'inside' }[m]); $('phC').textContent = t(sure ? 'sure' : 'cancel');
  const l = $('phM'); if (l.dataset.n !== n.chat.length + lang()) { l.dataset.n = n.chat.length + lang(); l.replaceChildren(...(n.chat.length ? n.chat.slice(-4).map(c => { const i = el('li'); i.append(el('b', '', c.who), el('span', '', tr(c.x))); return i; }) : [el('li', 'none', t('noMsg'))])); }
}
function pad() { $('pdO').textContent = code.padEnd(4, '·').split('').join(' '); if (!$('pdK').children.length || $('pdK').dataset.l !== lang()) { $('pdK').dataset.l = lang(); $('pdK').replaceChildren(...['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => { if (!k) return el('span'); const b = btn(k, () => digit(k)); if (k === '⌫') b.setAttribute('aria-label', t('del')); return b; })); } }
function digit(k) { if (!night?.keypad || busy) return; snd.play('key'); if (k === '⌫') code = code.slice(0, -1); else if (code.length < 4) code += k; pad(); if (code.length === 4) { const c = code; setTimeout(() => { if (!night?.keypad || code !== c) return; if (night.code(c)) { show('pad', false); snd.play('good'); } else if (night.over) show('pad', false); flush(); }, 260); } }

// ---- how it ends
async function finale(id) {
  go('end'); for (const s of ['sheet', 'phone', 'pad', 'peep']) show(s, false); $('cue').hidden = true; $('cap').textContent = $('say').textContent = ''; const first = record(store, night); keep(); stage.shift = .2; stage.inside = false;
  if (['finally', 'cold', 'zero_dignity', 'plain_pasta', 'no_signal', 'cancel_order'].includes(id)) { snd.play('bolt'); await stage.npc('rider'); const c = stage.actor; if (c) { await stage.carry(); } if (night.loc === 'home') stage.lookFrom('actor', [-.95, 1.55, .7]); else stage.lookAt('actor'); setPose('give'); }
  else if (id === 'basil') { stage.focus('basil'); snd.play('eat'); } else if (id === 'locked_out') stage.lookFrom([2.05, 4.1, 3.15], [-.6, .95, .95]); else if (id === 'you_are_the_rider') { stage.lookFrom('backpack', [.35, 1.35, 2.9]); snd.play('phone'); } else if (id === 'i_see_you') { B.classList.add('dot'); $('see').textContent = lang() === 'en' ? 'I see you.' : 'Ti vedo.'; snd.play('sting'); } else if (id === 'neighbor_secret' || id === 'closed') { stage.lookAt('actor'); setPose('talk'); }
  fin = 1; await wait(calm() ? 900 : 2600); if (night && fin) paper(id, first);
}
const setPose = p => { const c = stage.cast?.(); if (c) c.pose = p; };
function paper(id, first) {
  const e = ENDINGS.find(x => x.id === id), n = night, p = $('paper'), mins = Math.floor(n.t / 10) || 1, line = (a, b, c) => { const d = el('div', 'ln' + (c ? ' ' + c : '')); d.append(el('span', '', a), el('span', '', b)); return d; }, roll = el('div', 'roll'); const h = el('h2', '', tr(e.t)); h.id = 'rcT'; h.tabIndex = -1; const tl = Object.entries(n.tally).filter(([k]) => TALLY[k]);
  roll.append(el('p', 'brand', 'Quasilì'), el('p', 'c', t('receipt')), line(t('orderNo'), '4471'), line('23:47', n.clock()), el('hr'), line(t('promised'), t('two')), line(t('waited'), `${mins} ${t('minutes')}`), ...tl.map(([k, v]) => line(`${v} × ${tr(TALLY[k])}`, '')), line(t('maxFear'), Math.round(n.peak) + '%'), line(t('dignLeft'), Math.round(n.dignity) + '%'), el('hr'), el('p', 'c', t('ended') + (first ? ' · ' + t('first') : '')), h, el('p', 'stars', '★'.repeat(e.stars) + '☆'.repeat(5 - e.stars))); roll.querySelector('.stars').setAttribute('aria-label', e.stars + '/5');
  tr(e.x).split('\n\n').forEach(x => roll.append(el('p', 'tx', x))); roll.append(el('p', 'rev', tr(e.v)), el('hr')); if (n.found.length) roll.append(line(t('newClues'), '+' + n.found.length)); roll.append(line(t('receipts'), `${Object.keys(store.endings).length}/12`)); const miss = ENDINGS.filter(x => !store.endings[x.id]); if (miss.length) roll.append(el('p', 'rev', `${t('hint')} ${tr(miss[n.seed % miss.length].hint)}`)); roll.append(el('p', 'c', t('thanks')));
  const sh = btn(t('share'), async () => { const x = `${t('title')} · ${'★'.repeat(e.stars)}${'☆'.repeat(5 - e.stars)}\n${t('promised')}: ${t('two')}. ${t('waited')}: ${mins} ${t('minutes')}.\n${tl.slice(0, 3).map(([k, v]) => `${v} × ${tr(TALLY[k])}`).join('\n')}\n${location.origin + location.pathname}`; try { if (navigator.share) await navigator.share({ text: x }); else { await navigator.clipboard.writeText(x); sh.textContent = t('copied'); } } catch { } });
  const row = el('div', 'row'); row.append(btn(t('again'), start, 'main'), sh, btn(t('homeBtn'), toTitle)); p.replaceChildren(roll, row); show('paper', true); p.scrollTop = 0; snd.play('print'); h.focus({ preventScroll: true }); if (navigator.vibrate) navigator.vibrate(20);
}

// ---- every frame
function loop(now) {
  requestAnimationFrame(loop); const raw = now - last; last = now; const dt = Math.min(.1, raw / 1000); if (!stage) return; const paused = document.hidden || $('page').classList.contains('on'); if (paused && playing()) return;
  const g = stage.frame(dt); if (raw < 200) stage.pace(raw); if (!night) return;
  if (playing()) {
    if (!busy && !queue.length) { night.step(dt, g || new Set()); flush(); } if (!night) return;
    if (night.phone) { watch += dt; phoneUi(); drawMap($('map'), night, watch, calm()); if (!$('phone').classList.contains('on')) show('phone', true); } else show('phone', false); hud();
    if (night.cue) { const s = stage.side(night.cue.spot), c = $('cue'); c.style.setProperty('--a', (night.cue.spot === 'phone' ? Math.PI / 2 : s.angle - Math.PI / 2) + 'rad'); c.lastElementChild.style.transform = `scaleX(${O.slow > 9 ? 1 : Math.max(0, night.cue.left / night.cue.win)})`; } else if (!$('cue').hidden) $('cue').hidden = true;
    snd.setMood({ fear: night.fear }); idleT += dt; if (!tips.run) { if (!tips.a && night.t > .6 && !night.menu) { tips.a = 1; toast(t('tip1'), 6); } else if (!tips.b && night.t > 34 && !night.menu && !night.cue && capT <= 0) { tips.b = 1; toast(t('tip2'), 6); } }
  }
  if (!busy || playing()) targets(stage.visible());
  if (capT > 0 && (capT -= dt) <= 0) $('cap').textContent = ''; if (sayT > 0 && (sayT -= dt) <= 0) $('say').textContent = ''; if (sayT <= 0 && says.length && night && !night.menu && !night.peep) { const s = says.shift(), x = tr(s.x); $('say').textContent = x; $('say').className = s.k || ''; sayT = Math.max(2.8, x.length * .058); }
}

// ---- hands
const P = { id: null, x: 0, y: 0, d: 0, t: 0 }, gl = $('gl');
gl.addEventListener('pointerdown', e => { snd.unlock(); if (P.id !== null) return; P.id = e.pointerId; P.x = e.clientX; P.y = e.clientY; P.d = 0; P.t = performance.now(); try { gl.setPointerCapture(e.pointerId); } catch { } });
gl.addEventListener('pointermove', e => { if (e.pointerId !== P.id || !playing()) return; const x = e.clientX - P.x, y = e.clientY - P.y; P.d += Math.hypot(x, y); P.x = e.clientX; P.y = e.clientY; if (P.d > 8 && !night.menu) stage.drag(x, y); });
const up = e => { if (e.pointerId !== P.id) return; P.id = null; if (e.type === 'pointerup' && P.d <= 8 && performance.now() - P.t < 600 && playing() && !night.phone) { let b = null, bd = 1; for (const v of stage.visible()) { const d = Math.hypot(v.x - P.x, v.y - P.y) / v.r; if (d < bd) { bd = d; b = v.id; } } if (b) touch(b); } };
gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);
$('bL').onclick = () => { snd.play('tap'); stage.next(1, near); }; $('bR').onclick = () => { snd.play('tap'); stage.next(-1, near); }; $('bAct').onclick = () => near && touch(near); $('bPhone').onclick = () => phone(!night?.phone); $('phX').onclick = () => phone(false); $('bPause').onclick = () => playing() && page('pause');
$('phZ').onclick = () => { if (night.askZeno()) { show('phone', false); flush(); } }; $('phC').onclick = () => { if (!sure) { sure = 1; phoneUi(); return; } if (night.cancel()) { show('phone', false); flush(); } }; $('pB').onclick = () => { if (busy || !night?.peep) return; night.closePeep(); flush(); }; $('pdN').onclick = () => { if (busy || !night?.keypad) return; night.code(null); show('pad', false); flush(); };
$('cue').onclick = () => { if (!night?.cue) return; const s = night.cue.spot; if (s === 'phone') phone(true); else { stage.free(); stage.lookAt(s); } };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; snd.unlock(); if (e.key === 'Escape') { if ($('page').classList.contains('on')) closePage(); else if (night?.phone) phone(false); else if (night?.peep) $('pB').click(); else if (playing()) page('pause'); return; }
  if ($('page').classList.contains('on') || !playing() || !night) return; if (night.keypad) { if (/^\d$/.test(e.key)) digit(e.key); else if (e.key === 'Backspace') digit('⌫'); return; }
  if (night.menu) { const i = +e.key - 1; if (i >= 0 && i < night.menu.c.length) choose(i); return; } if (night.peep) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') stage.next(1, near); else if (e.key === 'ArrowRight' || e.key === 'd') stage.next(-1, near); else if (e.key === 'ArrowUp') stage.drag(0, 90); else if (e.key === 'ArrowDown') stage.drag(0, -90); else if (e.key === 'p' || e.key === 't') phone(); else if ((e.key === 'Enter' || e.key === ' ' || e.key === 'e') && (document.activeElement === B || document.activeElement?.id === 'shX')) { if (near) touch(near); } else return; e.preventDefault();
});
document.addEventListener('visibilitychange', () => { snd.pause(document.hidden); last = performance.now(); }); addEventListener('resize', () => stage?.resize()); addEventListener('pagehide', () => { if (store) keep(); });
gl.addEventListener('webglcontextlost', e => { e.preventDefault(); }); gl.addEventListener('webglcontextrestored', () => location.reload());

const api = { get night() { return night; }, get stage() { return stage; }, get screen() { return screen; }, get busy() { return busy; }, touch, CODE, store, step(s) { for (let i = 0; i < s * 20 && night && !night.menu && !night.peep && !night.over && !night.keypad; i++) night.step(.05, stage.gaze()); flush(); }, seed(v) { forced = v; } };
async function boot() {
  O.lang ||= (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en'; for (const s of ['sheet', 'peep', 'phone', 'pad', 'paper', 'page']) $(s).inert = true; words(); const L = $('load'); L.querySelector('p').textContent = t('loading'); L.querySelector('button').hidden = true;
  try { stage ||= await createStage(gl, { quality: O.quality, calm: calm() }); } catch { L.querySelector('p').textContent = t('noGl'); L.classList.add('err'); return; }
  try { await stage.enter('home'); } catch { L.querySelector('p').textContent = t('loadErr'); L.classList.add('err'); const b = L.querySelector('button'); b.textContent = t('retry'); b.hidden = false; b.onclick = () => { L.classList.remove('err'); boot(); }; return; }
  stage.idle = true; snd.setSound(O.sound); go('title'); window.__wfr = api; last = performance.now(); requestAnimationFrame(loop); setTimeout(() => { stage.ready().catch(() => {}); stage.preload('street').catch(() => {}); }, 600);
}
sys.addEventListener?.('change', () => { stage && (stage.calm = calm()); words(); });
boot(); if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('./sw.js').catch(() => {});
