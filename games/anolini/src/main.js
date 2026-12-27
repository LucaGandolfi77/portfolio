import { Stage, geo, loadModels, quality } from './engine.js';
import { Bench, Knead, Roll, buzz } from './steps.js';
import { Close, Cook, Fill, STOVE, SUPPER, Serve, Supper, makeBox } from './supper.js';
import { CLOTH, PLATE, POT } from './kitchen.js';
import { TEXT } from './text.js';
import * as L from './logic.js';
import * as snd from './audio.js';
const $ = (q) => document.querySelector(q), root = document.documentElement;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const read = () => { try { return JSON.parse(localStorage.getItem(L.SAVE_KEY)); } catch { return null; } };
const game = { s: L.normalise(read()), supper: null, get still() { return quiet.matches || this.s.calm; } };
const lang = () => game.s.lang || (navigator.language?.toLowerCase().startsWith('it') ? 'it' : 'en'), t = () => TEXT[lang()];
const ICON = {
  book: 'M5 4.5q4-1 7 1 3-2 7-1v14q-4-1-7 1-3-2-7-1zM12 5.5v14M8 9h1.5M8 12h1.5M14.500 9H16M14.500 12H16', sound: 'M4 10v4h3l4 3.500v-11L7 10zM14.500 9.500q2 2.500 0 5M17 7.500q3.500 4.500 0 9', mute: 'M4 10v4h3l4 3.500v-11L7 10zM15 10l5 5M20 10l-5 5',
  options: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5M15 5v4M9 10v4M13 15v4', close: 'M6 6l12 12M18 6L6 18'
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
let stage, bench, cur, raf = 0, last = 0, pointer = null, ghost = null, wake = 1, saved = 0, slow = 0, frames = 0, token = 0, rest = null, hand = null, handT = 0;
const save = () => { try { localStorage.setItem(L.SAVE_KEY, JSON.stringify(game.s)); } catch { /* private mode */ } saved = performance.now(); };
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };

/* ---------------------------------------------------------------- the page */
game.say = () => {
  const s = game.s, T = t(), R = L.RECIPES[s.recipe], k = cur.text; let [a, b] = k === 'pour' ? T.pour[R.liquid] : T[k]; if (k === 'supper') b = `${T.cooked[s.cooked]} ${T.drawn}`;
  set($('#stepName'), `${T.steps[s.step]} · ${T.recipes[s.recipe].name}`); set($('#title'), a); set($('#hint'), b); choices();
  const act = $('#action'), end = s.served; act.classList.toggle('main', end); set($('#action span'), end ? T.again : ghost ? T.helping : T.help);
};
function choices() {
  const s = game.s, k = L.STEPS[s.step], T = t(), box = $('#choices'), rows = k === 'cook' ? [['pot', L.POTS]] : k === 'serve' ? [['cloth', L.CLOTHS], ['plate', L.PLATES]] : [], key = [k, s.pot, s.cloth, s.plate, lang()].join(); if (box.dataset.key === key) return; box.dataset.key = key;
  const swatch = { pot: (i) => POT[i].pal[0], plate: (i) => `radial-gradient(circle,${PLATE[i][0]} 58%,${PLATE[i][1]} 62%)`, cloth: (i) => { const [p, q] = CLOTH[i].pal; return i === 'quadri' ? `conic-gradient(${q} 25%,${p} 0 50%,${q} 0 75%,${p} 0) 0 0/12px 12px` : i === 'righe' ? `repeating-linear-gradient(90deg,${p} 0 7px,${q} 7px 10px)` : `radial-gradient(circle,${q} 25%,transparent 28%) 0 0/9px 9px,${p}`; } };
  const focus = document.activeElement?.dataset?.pick; box.innerHTML = rows.map(([n, list]) => `<div class="pick" role="group" aria-label="${T[n]}"><span>${T[n]}</span>${list.map((i) => `<button class="choice" data-pick="${n}:${i}" aria-label="${T[n]} ${T[`${n}Name`][i]}" aria-pressed="${s[n] === i}"><i style="background:${swatch[n](i)}"></i></button>`).join('')}</div>`).join('');
  box.querySelectorAll('button').forEach((b) => press(b, () => { const [n, v] = b.dataset.pick.split(':'); s[n] = v; if (s.served && s.book[s.recipe]) Object.assign(s.book[s.recipe].last, { cloth: s.cloth, plate: s.plate }); game.supper.dress(); snd.soft(); save(); choices(); wake = 1; })); if (focus) box.querySelector(`[data-pick="${focus}"]`)?.focus();
}
function speak() {
  root.lang = lang(); root.classList.toggle('big', game.s.big); root.classList.toggle('calm', game.s.calm); const T = t();
  for (const [q, k, ic] of [['#recipe', 'book', 'book'], ['#sound', 'sound', game.s.sound ? 'sound' : 'mute'], ['#options', 'settings', 'options']]) { $(q).innerHTML = icon(ic); $(q).setAttribute('aria-label', T[k]); } $('#sound').setAttribute('aria-pressed', String(game.s.sound)); $('#scene').setAttribute('aria-label', T.table);
}

/* ---------------------------------------------------------------- the steps */
const KIND = { knead: Knead, roll: Roll, fill: Fill, close: Close, cook: Cook, serve: Serve };
const region = () => (game.s.step < 4 ? 0 : game.s.step === 4 ? STOVE : SUPPER);
function open(first) {
  const s = game.s, my = token, far = Math.round(stage.goal.x / 14) * 14 !== region(), go = () => {
    if (my !== token) return; ghost = null; pointer = null;
    if (s.step > 1 && !game.supper) { set($('#hint'), t().wait); return void later.then(() => open(first)); }
    if (first || far) { bench.pose(s); game.supper?.pose(s); }
    const g = region(); bench.g.visible = true; if (game.supper) { game.supper.stove.visible = g === STOVE; game.supper.table.visible = g === SUPPER; bench.props(g === 0); for (const o of [game.supper.fbowl, game.supper.heap, game.supper.spoon]) o.visible = s.step < 3; if (s.step !== 3) game.supper.stamp.visible = game.supper.wheel.visible = false; if (s.step !== 2 && s.step !== 3) { game.supper.rings.forEach((r) => { r.visible = false; }); game.supper.pieces.forEach((r) => { r.visible = false; }); } if (g === 0) game.supper.dollops.forEach((d, i) => { d.visible = s.filled[i] && !s.folded && s.step > 1; }); }
    if (g !== STOVE) snd.simmer(0); cur = game.current = new KIND[L.STEPS[s.step]](bench, game); cur.enter(); if (first || far) stage.look({ ...stage.goal }, true); bench.shells.forEach((q) => { q.visible = s.step === 0; }); hand = null; $('#finger').hidden = true; game.say(); progress(); wake = 1.5;
  };
  if (far && !first && !game.still) { document.body.classList.remove('ready'); setTimeout(() => { go(); document.body.classList.add('ready'); }, 380); } else go();
}
game.done = (ms = 900) => { const my = token; ghost = null; pointer = null; $('#finger').hidden = true; snd.chime(); buzz(20); save(); progress(); setTimeout(() => { if (my === token && L.advance(game.s)) { save(); open(); } }, game.still ? 300 : ms); };
game.served = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); ghost = null; $('#finger').hidden = true; L.serve(game.s, `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`); snd.chime(); buzz(20); save(); cur.window(); game.say(); progress(); };
function begin(recipe) { token++; ghost = null; pointer = null; const k = game.s; game.s = L.fresh({ ...k, recipe: recipe || k.recipe, open: true }); game.supper?.dress(); save(); open(true); }
let shown = -1; const progress = () => { const p = L.progress(game.s); if (p === shown) return; shown = p; $('#pencil').style.setProperty('--p', p); $('#pencil').setAttribute('aria-valuenow', Math.round(p * 100)); };

/* ---------------------------------------------------------------- screen and time */
function layout() {
  const w = innerWidth, h = innerHeight, p = $('#paper').getBoundingClientRect(), side = p.left > w * 0.3, top = $('header').getBoundingClientRect().bottom;
  const free = side ? { x: 6, y: 6, w: p.left - 12, h: h - 12 } : { x: 4, y: top, w: w - 8, h: Math.max(110, p.top - top - 4) }, dpr = Math.min(devicePixelRatio || 1, 2, game.cap || 2), key = [w, h, dpr, ...Object.values(free)].join(); if (key === rest) return; rest = key; stage.resize(w, h, free, dpr); wake = 1;
}
function frame(now) {
  raf = requestAnimationFrame(frame); const gap = now - last, long = Math.min(0.4, gap / 1000 || 0.016), n = Math.ceil(long / 0.05), dt = long / n; last = now; if ($('dialog[open]')) { if (wake > 0) { wake -= dt; stage.render(); } return; }
  let live = false; /* on a slow device time still flows at its own pace */
  for (let i = 0; i < n; i++) { if (ghost) ghostTick(dt); live = cur.update(dt) || live; }
  if (hand && !hand.hold && (handT -= long) < 0) { cur.up(hand.p); hand = null; $('#finger').hidden = true; }
  live = stage.ease(long, game.still) || live || pointer !== null || Boolean(ghost);
  progress(); if (live) wake = 0.3; if (now - saved > 1500 && live) save();
  /* a slow device gets fewer pixels, never a slower gesture */
  if (wake > 0) { wake -= dt; stage.render(); if (gap > 24 && gap < 3000) slow++; if (++frames >= 45) { const c = Math.min(game.cap || 2, devicePixelRatio || 1); if (slow > 25 && c > 0.55) { game.cap = Math.max(0.5, c - 0.35); layout(); } frames = slow = 0; } }
}
const spot = (px, py) => ({ ...stage.point(px, py, cur.height()), px, py });
/* the helping hand makes the same gesture, through the same code */
function help() { if (ghost || !cur || L.complete(game.s) && !game.s.served) return; if (hand) { cur.up(hand.p); hand = null; } const strokes = cur.demo(); if (!strokes.length) return; ghost = { strokes, i: 0, t: 0, on: false }; game.say(); }
function ghostTick(dt) {
  const g = ghost, s = g.strokes[g.i], el = $('#finger'); if (!s) { ghost = null; el.hidden = true; game.say(); return; }
  g.t += dt * 1000 / s.ms; const k = Math.min(1, g.t) * (s.pts.length - 1), i = Math.min(s.pts.length - 2, k | 0), f = k - i, a = s.pts[i], b = s.pts[i + 1], u = a[0] + (b[0] - a[0]) * f, v = a[1] + (b[1] - a[1]) * f;
  let p; if (s.screen) p = { x: 0, z: 0, px: u, py: v }; else { const q = stage.screen(u, cur.height(), v); p = { x: u, z: v, px: q.x, py: q.y }; } g.p = p; show(p);
  if (!g.on) { g.on = true; cur.down(p); } else cur.move(p);
  if (ghost && g.t >= 1) { cur.up(p); g.i++; g.t = 0; g.on = false; } if (!ghost) el.hidden = true;
}
function show(p) { const el = $('#finger'); el.hidden = false; el.style.transform = `translate(${p.px}px,${p.py}px)`; }
function stop() { if (ghost) { if (ghost.on) cur.up(ghost.p); ghost = null; $('#finger').hidden = true; game.say(); } if (hand) { cur.up(hand.p); hand = null; $('#finger').hidden = true; } }
/* arrows move the hand, space presses: every step can be played without touching the screen */
function key(e) {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], sp = e.key === ' '; if (!d && !sp || $('dialog[open]')) return; e.preventDefault(); if (ghost) stop(); snd.unlock();
  const at = (x, z) => { if (game.s.served) return { x: 0, z: 0, px: x, py: z }; const q = stage.screen(x, cur.height(), z); return { x, z, px: q.x, py: q.y }; };
  const from = hand?.p || (game.s.served ? at(stage.w / 2, stage.free.y + stage.free.h * 0.35) : (() => { const q = cur.start?.() || (cur.snap ? null : { x: 0.3, z: 0.3 }) || { x: 0, z: 0 }; const c = cur.snap?.(0, q) || q; return at(c.x, c.z); })());
  const near = cur.snap?.(0, from);
  if (near) { /* left and right choose the place, space presses there, up and down slide */
    if (sp && e.repeat) return; const slid = hand?.slid && near.x === from.x; let p = slid ? from : at(near.x, near.z); if (d?.[0]) { const q = cur.snap(d[0], p); p = at(q.x, q.z); }
    if (!hand) hand = {}; if (sp || d[0]) { if (hand.slid) cur.up(p); hand.slid = false; } hand.p = p; handT = 4;
    if (sp && !hand.hold) { cur.down(p); hand.hold = true; } if (d?.[1]) { if (!slid) cur.down(p); hand.slid = true; hand.p = at(p.x, p.z + d[1] * 0.25); cur.move(hand.p); } show(hand.p); return;
  }
  if (!hand) { hand = { p: from }; cur.down(from); } if (d) for (let i = 0; i < 4 && hand; i++) { const u = game.s.served ? 7 : 0.05, a = hand.p, q = game.s.served ? at(a.px + d[0] * u, a.py + d[1] * u) : at(a.x + d[0] * u, a.z + d[1] * u); hand.p = q; cur.move(q); } if (hand) show(hand.p); handT = cur.rest || 1.1;
}
function keyup(e) { if (e.key === ' ' && hand?.hold) { hand.hold = false; cur.up(hand.p); handT = 2; } }

/* A button that answers when the finger lifts, even if the browser swallows the click after a fast swipe. */
function press(el, fn) {
  let id = null, done = -1e4;
  el.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0) id = e.pointerId; });
  el.addEventListener('pointercancel', () => { id = null; });
  el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; const r = el.getBoundingClientRect(); if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return; done = performance.now(); snd.unlock(); fn(e); });
  el.addEventListener('click', (e) => { if (performance.now() - done < 700 && e.detail !== 0) return; snd.unlock(); fn(e); });
}

/* ---------------------------------------------------------------- the exercise book */
/* A dialog opened by pointerup would receive the click of the same tap: it opens a moment later. */
const later0 = (f) => setTimeout(f, 60);
function book() {
  const s = game.s, T = t(), date = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long' }) : '');
  $('#book .pages').innerHTML = Object.keys(L.RECIPES).map((id) => { const r = T.recipes[id], b = s.book[id], here = s.open && !s.served && s.recipe === id;
    return `<article class="leaf" data-id="${id}"><img src="art/${id}.webp" width="480" height="360" alt="" decoding="async"><p class="place">${r.place}</p><h2>${r.name}</h2><p>${r.intro}</p><button class="go" data-go="${id}">${here ? T.resume : s.open && !s.served ? T.switchTo : T.cook}</button><p class="memo">${b ? `${T.times(b.times)}. ${T.memory(date(b.last.day), T.clothName[b.last.cloth], T.plateName[b.last.plate])} ${T.cooked[b.last.cooked]}` : T.never}</p><h3>${T.needs}</h3><p>${r.list}</p><h3>${T.home}</h3><p>${r.home}</p></article>`; }).join('');
  $('#book').setAttribute('aria-label', T.book); $('#book .close')?.remove(); if (s.open) { const c = closer(); $('#book').append(c); }
  let tabs = $('#book nav'); if (!tabs) { tabs = document.createElement('nav'); $('#book').append(tabs); } tabs.innerHTML = Object.keys(L.RECIPES).map((id, i) => `<button data-tab="${i}" aria-label="${T.recipes[id].name}"><i></i></button>`).join('');
  const box = $('#book .pages'), mark = () => { const i = Math.round(box.scrollLeft / box.clientWidth); tabs.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', String(k === i))); }; box.onscroll = mark; tabs.querySelectorAll('button').forEach((b) => press(b, () => { box.scrollTo({ left: b.dataset.tab * box.clientWidth, behavior: game.still ? 'auto' : 'smooth' }); snd.page(); }));
  box.querySelectorAll('.go').forEach((b) => press(b, () => { const id = b.dataset.go, other = s.open && !s.served && s.recipe !== id && (s.step > 0 || s.work > 0); if (other && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = T.sure; return; } later0(() => $('#book').close()); if (!(s.open && !s.served && s.recipe === id)) begin(id); else { s.open = true; save(); } snd.page(); }));
  if (!$('#book').open) $('#book').showModal(); box.scrollLeft = Object.keys(L.RECIPES).indexOf(s.recipe) * box.clientWidth; mark();
}
function closer() { const c = document.createElement('button'); c.className = 'close round'; c.innerHTML = icon('close'); c.setAttribute('aria-label', t().close); press(c, () => later0(() => c.closest('dialog').close())); return c; }
function settings() {
  const s = game.s, T = t(), d = $('#settings'); d.setAttribute('aria-label', T.settings); let sure = false;
  d.innerHTML = `<h2>${T.settings}</h2><div class="row" role="group" aria-label="${T.lang}"><span>${T.lang}</span><button class="seg" lang="it" data-lang="it" aria-pressed="${lang() === 'it'}">Italiano</button><button class="seg" lang="en" data-lang="en" aria-pressed="${lang() === 'en'}">English</button></div>${['sound', 'big', 'calm'].map((k) => `<button class="row toggle" role="switch" data-k="${k}" aria-checked="${Boolean(s[k])}"><span>${T[k]}</span><i></i></button>`).join('')}<button class="row restart">${T.restart}</button><p class="about">${T.about}</p>`;
  d.append(closer()); const redo = () => { speak(); game.say(); save(); settings(); };
  d.querySelectorAll('[data-lang]').forEach((b) => press(b, () => { s.lang = b.dataset.lang; redo(); })); d.querySelectorAll('[data-k]').forEach((b) => press(b, () => { const k = b.dataset.k; s[k] = !s[k]; if (k === 'sound') snd.setSound(s.sound); redo(); d.querySelector(`[data-k=${k}]`).focus(); }));
  press(d.querySelector('.restart'), (e) => { if (!sure) { sure = true; d.querySelector('.restart').textContent = T.sure; return; } later0(() => d.close()); begin(); }); if (!d.open) d.showModal();
}

/* ---------------------------------------------------------------- start */
let later;
async function start() {
  speak(); snd.setSound(game.s.sound); const canvas = $('#scene');
  try { stage = new Stage(canvas); } catch { canvas.remove(); $('#paper').hidden = true; const p = document.createElement('p'); p.id = 'fail'; p.textContent = t().fail; document.body.append(p); return; }
  /* a browser without a graphics chip starts with fewer pixels */
  try { const gl = stage.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); if (x && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(x.UNMASKED_RENDERER_WEBGL))) { game.cap = 0.5; quality.lite = true; } } catch { /* hidden by the browser */ }
  await loadModels('models/table.bin'); geo.box = makeBox(); bench = new Bench(stage, game); globalThis.__casa = { game, stage, bench, get cur() { return cur; }, get busy() { return Boolean(ghost); }, help, L };
  later = loadModels('models/supper.bin').then(() => { game.supper = new Supper(bench, game); game.supper.pose(game.s); const g = region(); game.supper.stove.visible = g === STOVE; game.supper.table.visible = g === SUPPER; for (const o of [game.supper.stamp, game.supper.wheel]) if (game.s.step < 3) o.visible = false; wake = 1; });
  if (game.s.step > 1) await later; bench.pose(game.s); layout(); open(true); addEventListener('resize', layout); new ResizeObserver(layout).observe($('#paper'));
  canvas.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button !== 0 || pointer !== null) return; stop(); pointer = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } cur.down(spot(e.clientX, e.clientY)); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== pointer) return; const list = e.getCoalescedEvents?.() || []; for (const q of list.length ? list : [e]) if (pointer !== null) cur.move(spot(q.clientX, q.clientY)); });
  const end = (e) => { if (e.type === 'pointerup') snd.unlock(); if (e.pointerId !== pointer) return; pointer = null; cur.up(spot(e.clientX, e.clientY)); save(); };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, end); canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('keydown', key); canvas.addEventListener('keyup', keyup); canvas.addEventListener('blur', () => { if (hand) stop(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); save(); }); canvas.addEventListener('webglcontextrestored', () => { wake = 1; });
  press($('#action'), () => { if (game.s.served) { begin(); return; } help(); }); press($('#recipe'), () => { snd.page(); later0(book); }); press($('#options'), () => later0(settings)); press($('#sound'), () => { game.s.sound = !game.s.sound; snd.setSound(game.s.sound); speak(); save(); });
  for (const k of ['touchend', 'click']) document.addEventListener(k, snd.unlock, { capture: true, passive: true }); addEventListener('pagehide', save); addEventListener('blur', () => { if (pointer !== null) { pointer = null; cur.up({ x: 0, z: 0, px: 0, py: 0 }); } });
  document.addEventListener('visibilitychange', () => { snd.rest(document.hidden); cancelAnimationFrame(raf); if (document.hidden) save(); else { last = performance.now(); raf = requestAnimationFrame(frame); wake = 1; } });
  document.body.classList.add('ready'); last = performance.now(); raf = requestAnimationFrame(frame); if (!game.s.open) book();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
start();
