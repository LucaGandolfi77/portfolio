import * as R from './core/rules.js';
import { PERSONAS, chooseMove } from './core/ai.js';
import { turningPoint } from './core/explain.js';
import { isLoss, isWin } from './core/engine.js';
import { PUZZLES } from './puzzles.js';
import * as S from './store.js';
import { t, who, setLang, lang, detectLang } from './i18n.js';
import * as A from './audio.js';
import { Flat } from './view/flat.js';

const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms)), ls = (() => { try { return localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
const ids = PERSONAS.map(p => p.id), ROOM = { ghiro: 'dawn', marmotta: 'dawn', stambecco: 'dusk', volpe: 'dusk', gracchio: 'night', gufo: 'night' };
const D = S.load(ls); setLang(D.lang || detectLang(ls, navigator.language));
const save = () => S.save(ls, D), today = () => S.dayNumber();
const flat = new Flat($('flat')); let view = flat;
const calm = () => D.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- worker -------------------------------------------------------------------------------------
let worker = null, qid = 0, local = null; const waiting = new Map();
try { worker = new Worker(new URL('./core/worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (w) data.error ? w.no(Error(data.error)) : w.ok(data.r); };
  worker.onerror = () => { worker = null; const all = [...waiting.values()]; waiting.clear(); all.forEach(w => w.again()); };
} catch { worker = null; }
async function ask(type, state, more = {}) {
  const q = { type, setup: setupOf(state), moves: state.moves, ...more };
  if (worker) return new Promise((ok, no) => { q.id = ++qid; waiting.set(q.id, { ok, no, again: () => ask(type, state, more).then(ok, no) }); worker.postMessage(q); });
  local ||= Promise.all([import('./core/engine.js'), import('./core/explain.js')]); const [E, X] = await local, ms = Math.min(more.ms || 200, 250); await sleep(20);
  if (type === 'move') return chooseMove(state, more.persona, { ms }); const a = E.analyse(state, { ms, depth: more.depth });
  return type === 'hint' ? { ...X.explain(state, a), analysis: a } : a;
}
const setupOf = s => s.base !== undefined ? { cells: g.cells, turn: g.turn } : { variant: s.variant, first: s.first };

// ---- the game being played ------------------------------------------------------------------------
// g: { mode: climb | two | daily | train, persona, state, helped, busy, cells, turn, n, no }
let g = null, run = 0, screen = 'home', back = [], rv = null, focusCol = 3, idleT = 0, bubbleT = 0;
const nameOf = k => g?.mode === 'two' || g?.mode === 'daily' ? t(k === 1 ? 'quartz' : 'enamel') : k === 1 ? t('quartz') : who(g.persona).n;
const mine = () => g && !g.state.over && !g.busy && (g.mode === 'two' || g.state.turn === 1);

function begin(o, moves = []) {
  run++; closeCards(); $('live').replaceChildren(); rv = null; g = { helped: false, busy: false, ...o };
  g.state = R.replay(o.cells ? { cells: o.cells, turn: 1 } : { variant: o.variant || 'classic', first: o.first || 1 }, moves) || R.newGame({ variant: o.variant });
  const room = o.persona ? ROOM[o.persona] : 'dusk'; view.setRoom(room); A.setRoom(room); view.setFigure(o.mode === 'climb' || o.mode === 'train' && o.persona ? o.persona : null);
  go('game'); view.show(g.state.cells); flat.show(g.state.cells); keep(); hush(); refresh(); armIdle();
  if (g.mode === 'daily') tell(t('dGoal', { n: g.n }), true, 0);
  else if (g.mode === 'train') tell(t('training'), true);
  else if (g.mode === 'climb') { say(pick(who(g.persona).hi)); view.gesture('nod'); if (!moves.length) live(t(g.state.turn === 1 ? 'firstYou' : 'firstThey', { who: who(g.persona).n })); }
  if (!mine() && !g.state.over) reply(run, 900);
}
function keep() { D.match = g && !g.state.over && (g.mode === 'climb' || g.mode === 'two') ? { mode: g.mode, persona: g.persona, variant: g.state.variant, first: g.state.first, moves: g.state.moves, helped: g.helped } : g && g.mode !== 'climb' && g.mode !== 'two' ? D.match : null; save(); }

async function put(col) {
  const id = run, s = g.state, next = R.play(s, col); if (!next) return false;
  g.busy = true; g.state = next; view.unmark(); view.hold(null); hushAdvice(); refresh();
  const k = s.turn, row = R.heightOf(s.cells, col); live(t('said', { who: nameOf(k), n: col + 1 }));
  const over = next.over; if (over) finish(id); else keep();
  await view.drop(k, col, row, p => A.knock(k, p, row)); if (id !== run) return true;
  if (next.melted) { await view.thaw(() => A.melt(), () => A.rumble()); if (id !== run) return true; live(t('melted')); if (!D.seen.thaw) { D.seen.thaw = 1; save(); tell(t('melted'), true); } }
  flat.show(next.cells); g.busy = false; refresh();
  if (over) { ending(id); return true; }
  if (g.mode === 'daily' && k === 1) judge(id); else if (g.mode !== 'two' && k === 1) reply(id, 450);
  return true;
}
async function reply(id, wait) {
  const p = g.persona, s = g.state; refresh(); view.gesture('think');
  const [r] = await Promise.all([ask('move', s, { persona: p, ms: 800 }), sleep(wait)]).catch(() => [null]);
  if (id !== run || g.state !== s) return;
  const legal = R.legalMoves(s), col = r && legal.includes(r.move) ? r.move : legal[0];
  view.gesture('move'); if (s.moves.length > 3 && Math.random() < .3) say(pick(who(p).t));
  await put(col); if (id === run && !g.state.over) view.gesture('look', focusCol);
}
/** Puzzle: is the win still there in time? If so, enamel defends as long as it can. */
async function judge(id) {
  const s = g.state, a = await ask('analyse', s, { depth: 2 * g.n, ms: 3000 }); if (id !== run || g.state !== s) return;
  const left = g.n - Math.ceil(s.moves.length / 2), best = a.moves[0];
  if (!isLoss(best.score) || Math.ceil((1000 - Math.abs(best.score) - R.pieceCount(s)) / 2) > left) { g.failed = true; tell(t('dBad', { n: g.n }), true, 0); view.gesture('sad'); refresh(); return; }
  await sleep(350); if (id !== run) return; await put(best.move); if (id === run && !g.state.over) tell(left === 1 ? t('dLeft1') : t('dLeft', { n: left }), true, 0);
}
// Results are written at the moment the winning piece is dropped: closing the page cannot undo them.
function finish() {
  const s = g.state; g.got = [];
  if (g.mode === 'climb') { const r = s.winner === 1 ? 'win' : s.winner ? 'loss' : 'draw'; D.stats[r]++; D.played[g.persona] = (D.played[g.persona] || 0) + 1; if (r === 'win') g.got = S.award(D, g.persona, { variant: s.variant, helped: g.helped }); S.tellMiraggio(ls, lang(), r); }
  else if (g.mode === 'two') { D.stats.two++; S.tellMiraggio(ls, lang()); }
  else if (g.mode === 'daily' && s.winner === 1) { if (g.day) S.solveDaily(D, g.day); else D.extra = Math.max(D.extra, g.no + 1); S.tellMiraggio(ls, lang()); }
  keep();
}
async function ending(id) {
  const s = g.state, won = s.winner === 1, m = g.mode; hush(); refresh();
  if (s.line) { view.gesture(m === 'climb' || m === 'train' ? won ? 'sad' : 'happy' : 'nod'); A.chord(won || m === 'two' ? 'win' : 'lose'); await view.win(s.line, R.LINES.filter(l => l.every(i => s.line.includes(i) && s.cells[i] === s.winner))); await sleep(calm() ? 200 : 700); } else { A.chord('draw'); await sleep(300); }
  if (id !== run) return;
  const title = !s.winner ? t('draw') : m === 'two' ? t('winWho', { who: nameOf(s.winner) }) : m === 'daily' ? t('dGood') : won ? t('win') : t('lose', { who: nameOf(2) });
  const top = m === 'climb' && won && ids.every(p => S.wonAt(D, p));
  $('eT').textContent = title; $('eP').textContent = m === 'daily' ? t('dGoodD', { n: g.n }) + (g.day ? ' ' + t('dStreak', { n: S.streakNow(D, today()) }) : '') : m === 'climb' && s.winner ? (top && g.got.length && g.persona === 'gufo' ? t('done') : pick(who(g.persona)[won ? 'l' : 'w'])) : m === 'train' ? t('training') : '';
  $('eF').replaceChildren(...(g.got || []).map(i => Object.assign(document.createElement('li'), { textContent: t('flakes')[i] }))); if (g.got?.length) A.chord('flake');
  const nxt = ids[ids.indexOf(g.persona) + 1], hasNext = m === 'climb' && won && nxt;
  g.next = m === 'daily' ? 'more' : hasNext ? 'next' : 'again'; $('eNext').textContent = t(m === 'daily' ? 'dMore' : hasNext ? 'next' : 'again'); $('eAgain').hidden = !hasNext; $('eRev').hidden = m === 'daily';
  document.body.classList.add('over'); $('end').classList.add('on'); if (lay.board.b > $('end').getBoundingClientRect().top - 4 && innerHeight > innerWidth) relayout(); $('eT').focus({ preventScroll: true }); live(title + '. ' + $('eP').textContent);
  if (m !== 'daily') study(id);
}
function undo() {
  if (!g) return; const n = g.state.moves.length; let k = 0;
  if (g.mode === 'two') k = 1; else if (g.failed) k = 1; else { const ms = g.state; k = ms.turn === 1 ? 2 : 1; }
  if (g.state.over || g.busy || n < k || (g.mode !== 'two' && !mine() && !g.failed)) { toast(t(n < k ? 'noUndo' : 'wait')); return; }
  if (g.mode === 'climb' && n - k < (g.state.first === 1 ? 0 : 1)) { toast(t('noUndo')); return; }
  run++; if (g.mode === 'climb') g.helped = true; g.failed = false; g.state = R.replay(setupOf(g.state), g.state.moves.slice(0, -k)); view.show(g.state.cells); flat.show(g.state.cells); A.slide(); hush(); keep(); refresh();
  if (g.mode === 'daily') tell(t('dGoal', { n: g.n }), true, 0);
}
async function hint() {
  if (!mine()) { toast(t('wait')); return; } const id = run, s = g.state; if (g.hinting) return; g.hinting = true; if (g.mode === 'climb') { g.helped = true; keep(); }
  tell(t('thinkingHint'), true, 0); let h; try { h = await ask('hint', s, { ms: 700 }); } finally { if (g) g.hinting = false; } if (id !== run || g.state !== s || !h) return;
  const l = h.cols?.map(c => c + 1).join(', '); view.mark(h.cells); focusCol = h.col; view.hold(s.turn, h.col);
  tell(t('h_' + h.key, { c: h.col + 1, o: nameOf(R.other(s.turn)), n: h.n, l: l && t(h.cols.length > 1 ? 'colsN' : 'cols1', { l }) }), true, 0);
}

// ---- after the game --------------------------------------------------------------------------------
async function study(id) {
  const moves = g.state.moves, states = [R.replay(setupOf(g.state), [])]; for (const m of moves) states.push(R.play(states.at(-1), m));
  rv = { states, moves, at: moves.length, key: null, done: false, mode: g.mode, persona: g.persona }; const mineRv = rv, steps = [];
  for (let i = moves.length - 1; i >= 0; i--) { if (id !== run || rv !== mineRv) return; let a; try { a = await ask('analyse', states[i], { ms: 170 }); } catch { a = { moves: [] }; } steps.unshift({ state: states[i], move: moves[i], analysis: a }); mineRv.pct = Math.round(100 * (moves.length - i) / moves.length);
    if (document.body.classList.contains('rev') && !mineRv.done) reviewText(); }
  const w = states.at(-1).winner; mineRv.key = turningPoint(steps, w ? R.other(w) : 0); mineRv.done = true; if (document.body.classList.contains('rev')) showKey();
}
function openReview() { if (!rv) return; closeCards(); document.body.classList.add('rev'); $('rev').classList.add('on'); view.hold(null); if (rv.done) showKey(); else { showStep(rv.moves.length); reviewText(); } relayout(); }
function showKey() { const k = rv.key; $('rKey').hidden = !k; if (k) showStep(k.index + 1, true); else { showStep(rv.at); $('rP').textContent = t('rvNone'); } }
function showStep(n, key) {
  rv.at = Math.max(0, Math.min(rv.moves.length, n)); const s = rv.states[rv.at], prev = rv.states[rv.at - 1]; view.show(s.cells); flat.show(s.cells);
  if (key && rv.key) { view.show(prev.cells); const cell = c => R.heightOf(prev.cells, c) * 7 + c; view.mark([cell(rv.key.better)]); view.hold(prev.turn, rv.key.better); } else if (s.line) view.win(s.line, R.LINES.filter(l => l.every(i => s.line.includes(i) && s.cells[i] === s.winner))); else if (s.last >= 0) view.mark([s.melted ? s.last - 7 : s.last].filter(i => i >= 0));
  reviewText(key);
}
function reviewText(key) {
  const n = rv.at, m = rv.moves[n - 1], s = rv.states[n - 1]; $('rPrev').disabled = n === 0; $('rNext').disabled = n === rv.moves.length; $('rKey').hidden = !rv.key || !rv.done; $('rHere').hidden = !rv.states[n] || rv.states[key ? n - 1 : n].over;
  if (!rv.done) $('rP').textContent = t('rvWait', { n: rv.pct || 0 });
  else if (key && rv.key) $('rP').textContent = t('rvTurn', { m: n, who: nameOf(s.turn), a: m + 1 }) + ' ' + t(rv.key.sure ? 'rvSure' : 'rvMaybe', { b: rv.key.better + 1 });
  else $('rP').textContent = n ? t('rvMove', { m: n, t: rv.moves.length, who: nameOf(s.turn), a: m + 1 }) + (n === rv.moves.length ? ' ' + t('rvEnd') : '') : t('rvStart');
  rv.shown = key ? n - 1 : n;
}
function playFromHere() { const moves = rv.moves.slice(0, rv.shown), s = rv.states[0]; begin({ mode: rv.mode === 'two' ? 'two' : 'train', persona: rv.persona, variant: s.variant, first: s.first }, moves); }

// ---- words -------------------------------------------------------------------------------------------
const pick = l => l[(Math.random() * l.length) | 0];
function bubble(text, advice, ms) { const b = $('bubble'); clearTimeout(bubbleT); b.textContent = text; b.classList.toggle('advice', advice); b.classList.add('on'); placeBubble(); if (ms) bubbleT = setTimeout(hush, ms); }
const say = text => bubble(text, false, 3600); function tell(text, l, ms = 5200) { bubble(text, true, ms); if (l) live(text); }
function hush() { clearTimeout(bubbleT); $('bubble').classList.remove('on'); } function hushAdvice() { if ($('bubble').classList.contains('advice')) hush(); }
// Each message is a new line and the last three stay: a timer could wipe one before a busy phone had read it out.
function live(x) { const e = $('live'); e.append(Object.assign(document.createElement('p'), { textContent: x })); while (e.children.length > 3) e.firstChild.remove(); }
let toastT; function toast(x) { const e = $('toast'); e.textContent = x; e.classList.add('on'); live(x); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1900); }

// ---- layout and input ----------------------------------------------------------------------------------
const cols = $('cols'), btns = Array.from({ length: 7 }, (_, c) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; cols.append(b); return b; }); let lay = null;
function relayout() {
  const p = getComputedStyle($('safe')), T = parseFloat(p.paddingTop), Rr = parseFloat(p.paddingRight), B = parseFloat(p.paddingBottom), Ll = parseFloat(p.paddingLeft), W = innerWidth, H = innerHeight;
  const wide = W > H, card = document.querySelector('.card.on');
  if (screen === 'game') view.setArea(wide ? { x: Ll + 6, y: T + (H > 560 ? 40 : 4), w: W - Ll - Rr - (H > 560 ? 40 : 104), h: H - T - B - (H > 560 ? 60 : 8) } : { x: 0, y: T + 50, w: W, h: H - T - B - 50 - (card ? card.offsetHeight + 20 : 78), board: !!card });
  else view.setArea(wide ? { x: Ll, y: 10, w: W * (H > 560 ? 1 : .62), h: H - 20 } : { x: 0, y: T + 92, w: W, h: screen === 'home' ? Math.max(230, $('home').querySelector('nav').getBoundingClientRect().top - T - 100) : H * .62 });
}
function placed(l) {
  lay = l; Object.assign(cols.style, { left: l.columns[0] + 'px', width: l.columns[7] - l.columns[0] + 'px', top: l.top + 'px', height: l.bottom - l.top + 'px' });
  btns.forEach((b, i) => { b.style.left = l.columns[i] - l.columns[0] + 'px'; b.style.width = l.columns[i + 1] - l.columns[i] + 'px'; }); placeBubble();
}
function placeBubble() {
  const b = $('bubble'), l = lay; if (!l) return; const adv = b.classList.contains('advice'), W = innerWidth, H = innerHeight; b.classList.toggle('down', !l.tall && !adv);
  if (l.tall) { const y = Math.min(l.feet.y + 12, H - $('bar').offsetHeight - 26 - b.offsetHeight); Object.assign(b.style, { left: '14px', right: 'auto', top: Math.max(l.board.b, y) + 'px', bottom: 'auto', maxWidth: W - 28 + 'px' }); b.style.setProperty('--tail', Math.max(16, l.feet.x - 24) + 'px'); }
  else { const w = Math.min(300, W - l.board.r - 24 - (H <= 560 ? 100 : 20)); const x = Math.max(l.board.r + 8, Math.min(l.head.x - w / 2, W - w - (H <= 560 ? 104 : 16))); b.style.maxWidth = Math.max(170, w) + 'px'; Object.assign(b.style, { left: x + 'px', right: 'auto', bottom: 'auto', top: Math.max(58, l.head.y - b.offsetHeight - 14) + 'px' }); b.style.setProperty('--tail', Math.max(14, Math.min(w - 40, l.head.x - x - 10)) + 'px'); }
}
function colAt(x) { for (let i = 0; i < 7; i++) if (x < lay.columns[i + 1]) return i; return 6; }
let drag = null, tapped = -1e9;
function hover(c) { if (!mine()) return; const full = !R.legalMoves(g.state).includes(c); if (c !== focusCol || !drag?.shown) { focusCol = c; if (drag) drag.shown = true; view.hold(full ? null : g.state.turn, c); } }
cols.addEventListener('pointerdown', e => { if (e.button) return; drag = { id: e.pointerId }; try { cols.setPointerCapture(e.pointerId); } catch { /* already gone */ } hover(colAt(e.clientX)); });
cols.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) { const c = colAt(e.clientX); if (c !== focusCol) { hover(c); if (mine()) A.slide(); } } else if (!drag && e.pointerType === 'mouse') hover(colAt(e.clientX)); });
cols.addEventListener('pointerup', e => { if (drag?.id !== e.pointerId) return; drag = null; tapped = performance.now(); const r = cols.getBoundingClientRect(); if (e.clientY < r.top - 70 || e.clientY > r.bottom + 60) { if (mine()) view.hold(null); return; } choose(colAt(e.clientX)); });
cols.addEventListener('pointercancel', () => { drag = null; if (g && mine()) view.hold(null); });
cols.addEventListener('pointerleave', e => { if (!drag && e.pointerType === 'mouse' && g && mine()) view.hold(null); });
btns.forEach((b, c) => { b.addEventListener('click', () => { if (performance.now() - tapped > 500) choose(c); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { focusCol = c; if (mine()) view.hold(R.legalMoves(g.state).includes(c) ? g.state.turn : null, c); } }); });
function choose(c) {
  if (!g || screen !== 'game' || rv && document.body.classList.contains('rev')) return; if (!mine() || g.failed) { if (g.failed) tell(t('dBad', { n: g.n }), true, 0); return; }
  if (!R.legalMoves(g.state).includes(c)) { toast(t('column', { n: c + 1 }) + ': ' + t('full')); view.hold(null); return; } focusCol = c; put(c);
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const dlg = document.querySelector('.dim.on');
  if (e.key === 'Escape') { e.preventDefault(); if (dlg) close(); else if (screen === 'game') leave(); else if (screen === 'climb') go('home'); return; }
  if (e.key === 'Tab' && dlg) { const f = [...dlg.querySelectorAll('button:not([disabled]):not([hidden])')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0)?.focus(); } return; }
  if (dlg || screen !== 'game') return;
  if (document.body.classList.contains('rev')) { if (e.key === 'ArrowLeft') showStep(rv.at - 1); else if (e.key === 'ArrowRight') showStep(rv.at + 1); return; }
  if (/^[1-7]$/.test(e.key)) choose(+e.key - 1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); btns[Math.max(0, Math.min(6, focusCol + (e.key === 'ArrowRight' ? 1 : -1)))].focus({ focusVisible: true }); }
  else if (e.key.toLowerCase() === 'u') undo(); else if (e.key.toLowerCase() === 'h') hint();
});

function refresh() {
  if (!g) return; const s = g.state, two = g.mode === 'two', st = $('status');
  $('sWho').textContent = two ? t('two') : g.mode === 'daily' ? g.day ? t('daily') : t('dNo', { n: g.no + 1 }) : who(g.persona).n; st.dataset.k = s.over ? '' : s.turn;
  $('sTurn').textContent = s.over ? t(s.variant) : two ? t('turnOf', { who: nameOf(s.turn) }) : s.turn === 1 ? t('yourTurn') : g.mode === 'daily' ? t('enamel') : t('thinks');
  btns.forEach((b, c) => { const h = R.heightOf(s.cells, c), top = h && nameKind(s.cells[(h - 1) * 7 + c]); b.setAttribute('aria-label', t('column', { n: c + 1 }) + ', ' + (h === 6 ? t('full') + ', ' : '') + (h ? t(h === 1 ? 'piece1' : 'pieces', { n: h, who: top }) : t('emptyCol'))); b.setAttribute('aria-disabled', !mine() || h === 6); });
  $('bUndo').disabled = s.over; $('bHint').disabled = s.over || g.failed; $('flatCap').textContent = $('sWho').textContent + '. ' + $('sTurn').textContent;
}
const nameKind = k => t(k === 1 ? 'quartz' : 'enamel');
function armIdle() { clearTimeout(idleT); idleT = setTimeout(() => { if (screen === 'game' && !document.hidden && g && !g.state.over && !document.querySelector('.dim.on')) view.gesture('idle'); armIdle(); }, 5000 + Math.random() * 4500); }

// ---- screens --------------------------------------------------------------------------------------------
function closeCards() { const was = document.querySelector('.card.on'); $('end').classList.remove('on'); $('rev').classList.remove('on'); document.body.classList.remove('over', 'rev'); if (was && screen === 'game') relayout(); }
function go(name) {
  document.querySelectorAll('.screen.on').forEach(e => e.classList.remove('on')); back = []; screen = name; document.body.dataset.screen = name;
  if (name === 'home' || name === 'climb') { run++; g = null; closeCards(); hush(); clearTimeout(idleT); $(name).classList.add('on'); if (name === 'home') home(); else huts(); demo(); }
  relayout();
}
let opener = null;
function open(name) { const cur = document.querySelector('.dim.on'); if (cur) { cur.classList.remove('on'); back.push(cur.id); } else opener = document.activeElement; $(name).classList.add('on'); ({ how: howTo, records, settings: options }[name] || (() => {}))(); $(name).querySelector('button.main, button')?.focus({ preventScroll: true }); }
function close() { document.querySelector('.dim.on')?.classList.remove('on'); const p = back.pop(); if (p) { $(p).classList.add('on'); if (p === 'menu') $('mT').parentElement.querySelector('button').focus(); } else opener?.focus?.({ preventScroll: true }); }
function leave() { const wasDaily = g?.mode === 'daily' || g?.mode === 'two'; go(wasDaily || !g ? 'home' : 'climb'); }
const reached = () => { let i = 0; while (i < ids.length - 1 && S.wonAt(D, ids[i])) i++; return i; };
const DEMO = R.fromCells('1211221' + '0121210' + '0012100' + '0001000' + '0'.repeat(14), 2);
function demo() { const id = ids[reached()]; view.show(DEMO.cells); flat.show(new Array(42).fill(0)); view.setFigure(id); view.setRoom(ROOM[id]); A.setRoom(ROOM[id]); setTimeout(() => { if (!g) view.gesture('nod'); }, 500); }
function home() {
  const b = $('newGameBtn'), m = D.match, id = ids[reached()], day = today(); b.querySelector('b').textContent = t(m ? 'resume' : 'play');
  b.querySelector('small').textContent = m ? (m.mode === 'two' ? t('two') : who(m.persona).n) + ' · ' + t(m.variant) : `${who(id).n}, ${who(id).a} · ${who(id).h} m`;
  $('hDailyS').textContent = D.daily.done[day] ? t('dDone') : t('dShort', { n: PUZZLES[day % PUZZLES.length][0] });
}
function huts() {
  const now = reached(); let n = 0; $('huts').replaceChildren(...ids.map((id, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), w = who(id), s = D.stars[id] || [0, 0, 0], open = i <= now; n += s.reduce((a, v) => a + v, 0); li.className = i === now ? 'now' : ''; b.setAttribute('aria-disabled', !open); b.dataset.hut = id;
    b.innerHTML = `<img alt="" src="./icons/${id}.webp" width="54" height="54"><b>${w.n} <span style="font-weight:500;color:var(--dim);font-size:15px">${w.h} m</span></b><i aria-label="${s.reduce((a, v) => a + v, 0)}/3">${s.map(v => v ? '<em>❄</em>' : '❄').join('')}</i><small>${open ? w.d : t('locked')}</small>`;
    b.onclick = () => { A.tick(); if (open) hut(id); else toast(t('locked')); }; li.append(b); return li; }).reverse()); $('cN').textContent = `❄ ${n}/18`; $('huts').querySelector('.now')?.scrollIntoView({ block: 'center' });
}
let pickId = 'ghiro', variant = 'classic';
function hut(id) { pickId = id; const w = who(id), s = D.stars[id] || [0, 0, 0]; variant = s[0] && !s[1] ? 'thaw' : 'classic'; view.setFigure(id); view.setRoom(ROOM[id]); $('uT').textContent = `${w.n}, ${w.a}`; $('uD').textContent = w.d; $('uF').replaceChildren(...t('flakes').map((x, i) => Object.assign(document.createElement('li'), { textContent: x, className: s[i] ? 'got' : '' }))); rule(variant); open('hut'); }
function rule(v) { variant = v; const w = who(pickId); document.querySelectorAll('#hut [data-v]').forEach(b => { b.setAttribute('aria-checked', b.dataset.v === v); }); $('uR').textContent = t(v + 'D') + (w ? ' ' + t(firstFor(pickId) === 1 ? 'firstYou' : 'firstThey', { who: w.n }) + '.' : ''); $('uGo').textContent = t('start'); }
const firstFor = id => (D.played[id] || 0) % 2 + 1;
const climb = (id, v) => begin({ mode: 'climb', persona: id, variant: v, first: firstFor(id) });
function two(v) { begin({ mode: 'two', variant: v, first: D.stats.two % 2 + 1 }); }
function daily() { const day = today(), no = day % PUZZLES.length; if (D.daily.done[day]) return more(); begin({ mode: 'daily', day, no, n: PUZZLES[no][0], cells: PUZZLES[no][1], turn: 1 }); }
function more() { const no = D.extra % PUZZLES.length; begin({ mode: 'daily', day: 0, no, n: PUZZLES[no][0], cells: PUZZLES[no][1], turn: 1 }); }
function howTo() { $('howL').innerHTML = t('howT').map(x => `<li>${x}</li>`).join(''); }
function records() {
  const f = ids.reduce((a, id) => a + (D.stars[id] || []).reduce((x, v) => x + v, 0), 0), rows = [['stWon', D.stats.win], ['stLost', D.stats.loss], ['stDraw', D.stats.draw], ['stTwo', D.stats.two], ['stFlakes', f + '/18'], ['stDaily', Object.keys(D.daily.done).length + D.extra], ['stBest', D.daily.best]];
  $('recs').innerHTML = rows.map(([k, v]) => `<dt>${t(k)}</dt><dd>${v}</dd>`).join(''); const o = D.old; $('recOld').textContent = o && o.win + o.loss + o.draw ? t('old', { w: o.win, l: o.loss, d: o.draw }) : '';
}
function options() {
  const O = [['lang', [['it', 'Italiano'], ['en', 'English']], lang()], ['sound', 'yn'], ['music', 'yn'], ['calm', 'yn'], ['quality', [['auto', t('auto')], ['high', t('high')], ['low', t('low')]]]], box = $('opts');
  box.replaceChildren(...O.map(([k, vals, cur]) => { const yn = vals === 'yn', l = yn ? [[true, t('on')], [false, t('off')]] : vals, c = cur ?? D.settings[k], d = document.createElement('div'); d.className = 'opt'; d.innerHTML = `<span id="o_${k}">${t(k)}</span><div class="seg" role="radiogroup" aria-labelledby="o_${k}"></div>`;
    d.lastChild.append(...l.map(([v, x]) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', v === c); b.textContent = x; b.dataset.o = k + ':' + v; b.onclick = () => { setOpt(k, v); options(); box.querySelector(`[data-o="${k}:${v}"]`).focus(); }; return b; })); return d; }));
  const r = document.createElement('button'); r.textContent = t('reset'); let armed = false; r.onclick = () => { if (!armed) { armed = true; r.textContent = t('resetQ'); return; } const keepS = D.settings, l = D.lang; Object.assign(D, S.blank(), { settings: keepS, lang: l }); save(); toast(t('resetDone')); options(); if (screen === 'home') home(); }; box.append(r);
}
function setOpt(k, v) { if (k === 'lang') { D.lang = setLang(v); try { ls.setItem('forza4_lang', v); } catch { /* blocked */ } words(); if (screen === 'home') home(); if (screen === 'climb') huts(); refresh(); } else { D.settings[k] = v; if (k === 'sound' || k === 'music') { A.unlock(); A.configure(D.settings); } if (k === 'calm') view.reduced = calm(); if (k === 'quality' && !view.flat) { view.auto = v === 'auto'; view.setLevel(v === 'low' ? 0 : 2); } } save(); A.tick(); }
function words() { document.documentElement.lang = lang(); document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); }); document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', t(e.dataset.a))); cols.setAttribute('aria-label', t('title')); }

const on = (id, f) => $(id).addEventListener('click', () => { A.tick(); f(); });
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { A.tick(); const n = b.dataset.go; n === 'close' ? close() : n === 'home' ? go('home') : open(n); }));
document.querySelectorAll('#hut [data-v]').forEach(b => b.addEventListener('click', () => { A.tick(); rule(b.dataset.v); }));
on('newGameBtn', () => { const m = D.match; if (m && R.replay({ variant: m.variant, first: m.first }, m.moves)) begin({ ...m }, m.moves); else { D.match = null; climb(ids[reached()], 'classic'); } });
on('hClimb', () => go('climb')); on('hDaily', daily); on('hTwo', pickTwo);
function pickTwo() { pickId = null; $('uT').textContent = t('two'); $('uD').textContent = t('twoD'); $('uF').replaceChildren(); rule('classic'); open('hut'); }
on('uGo', () => { const v = variant, id = pickId; if (id) climb(id, v); else two(v); }); on('uX', close);
on('bBack', leave); on('bMenu', () => { $('mP').textContent = g?.mode === 'climb' || g?.mode === 'two' ? t('leaveQ') : ''; open('menu'); }); on('mOut', leave);
const same = () => { const o = { mode: g.mode, persona: g.persona, variant: g.state.variant, first: g.state.first, day: g.day, no: g.no, n: g.n, cells: g.cells, turn: g.turn }; return o; };
on('mRe', () => { const o = same(); begin(o); });
on('bUndo', undo); on('bHint', hint);
async function clearThen(f) { const id = run; closeCards(); view.unmark(); await view.empty?.(p => A.knock(1, p * .5, 0)); if (id === run) f(); }
const rematch = () => { const p = g.persona, v = g.state.variant, m = g.mode; if (m === 'two') two(v); else climb(p, v); };
on('eNext', () => { const n = g.next; clearThen(() => n === 'more' ? more() : n === 'next' ? go('climb') : rematch()); }); on('eAgain', () => clearThen(rematch)); on('eRev', openReview);
on('rPrev', () => showStep(rv.at - 1)); on('rNext', () => showStep(rv.at + 1)); on('rKey', showKey); on('rHere', playFromHere);
addEventListener('pointerup', () => A.unlock(), { capture: true }); addEventListener('keydown', () => A.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => { A.pause(document.hidden); if (!document.hidden) view.wake(); });
let rz; const onSize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(relayout); }; addEventListener('resize', onSize); addEventListener('orientationchange', () => setTimeout(onSize, 250));

// ---- start ------------------------------------------------------------------------------------------------
function useFlat(note) { view = flat; flat.handlers.layout = placed; document.body.classList.add('flat'); if (note) toast(t('flat')); if (g) { flat.show(g.state.cells); g.busy = false; } relayout(); }
async function start() {
  words(); $('load').firstChild.textContent = t('loading'); A.configure(D.settings); home(); $('home').classList.add('on');
  const forced = new URLSearchParams(location.search).get('view') === 'flat';
  try {
    if (forced) throw 0; const { Table } = await import('./view/scene.js'); const v = new Table($('gl'), { reduced: calm(), quality: D.settings.quality === 'low' ? 'low' : D.settings.quality }); await v.load('./assets/');
    v.handlers = { layout: placed, lost: () => useFlat(true) }; view = v;
  } catch (e) { if (!forced) console.warn('3D view not available', e); useFlat(!forced); }
  demo(); relayout(); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 600); document.body.dataset.ready = '1';
}
// For the browser tests: read-only looks at the current game.
globalThis.__quota = { get state() { return g?.state; }, get mine() { return !!mine(); }, get busy() { return !!g?.busy; }, get review() { return rv; }, get view() { return view; }, isWin, day: today };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
start();
