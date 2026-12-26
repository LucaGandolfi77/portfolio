import { Game, W, H, TICKS, dayKey } from './core/game.js';
import { PUZZLES, TUTORIAL } from './puzzles.js';
import { Painter } from './render/gl.js';
import { FlatPainter } from './render/flat.js';
import { View, PALETTES } from './render/view.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { t, setLang, lang } from './i18n.js';
import * as store from './store.js';

const $ = (s) => document.querySelector(s), root = document.documentElement, query = new URLSearchParams(location.search);
const BG_OF = { endless: 1, daily: 0, calm: 2 }, BG_CH = [0, 1, 2, 3, 4];
const media = { motion: matchMedia('(prefers-reduced-motion: reduce)'), glass: matchMedia('(prefers-reduced-transparency: reduce)') };

class App {
  constructor() {
    this.settings = store.loadSettings(); this.rec = store.loadRecords(); this.sound = new Sound(); this.game = null; this.screen = null; this.paused = false; this.acc = 0; this.chapter = 0; this.fails = {}; this.images = {}; this.bgNow = -1; this.stats = { frames: [], input: [], pending: [] };
    const canvas = $('#gl');
    try { if (query.has('flat')) throw new Error('flat'); this.painter = new Painter(canvas); } catch (e) { console.warn('Lucevetro: 2D fallback', e.message); const c = canvas.cloneNode(); canvas.replaceWith(c); this.painter = new FlatPainter(c); root.classList.add('nogl'); }
    this.view = new View(this.painter); this.view.onFuse = (n) => this.sound.fuse(n);
    this.input = new Input(this, $('#stage')); this.wire(); this.apply(); this.scale = Math.min(devicePixelRatio || 1, 2.5);
  }
  get active() { return !!this.game && this.screen === 'game' && !this.paused && !this.game.done && !this.demo; }

  // ---- loading
  async image(name) {
    if (this.images[name]) return this.images[name];
    const im = new Image(); im.decoding = 'async'; im.src = new URL(`../assets/${name}.webp`, import.meta.url).href; await im.decode();
    // backgrounds are opaque: a bitmap uploads without decoding on the main thread again
    return (this.images[name] = name.startsWith('bg') && window.createImageBitmap ? await createImageBitmap(im).catch(() => im) : im);
  }
  async start() {
    if (!this.painter.flat) { const [maps, light, frame] = await Promise.all(['maps', 'light', 'frame'].map((n) => this.image(n))); this.painter.upload({ maps, light, frame }); }
    await this.background(0); this.resize(); this.go('home'); this.last = performance.now(); requestAnimationFrame((n) => this.loop(n)); document.body.dataset.ready = '1';
    if (!this.painter.flat) setTimeout(() => [1, 2, 3, 4].reduce((q, n) => q.then(() => this.image(`bg${n}`)), Promise.resolve()).catch(() => {}), 600);
    if (!this.rec.tutorial && !this.rec.games && !query.has('notut')) this.tutorial(0);
  }
  async background(n) {
    if (this.painter.flat || this.bgNow === n) return; const first = this.bgNow < 0; this.bgNow = n;
    const im = await this.image(`bg${n}`); if (this.bgNow !== n) return;
    if (first) { this.painter.setBg(0, im); return; }
    if (this.fading) { this.painter.setBg(0, this.fading); this.painter.state.fade = 0; }
    this.painter.setBg(1, im); this.fading = im; this.fade = 0; this.wake(1500);
  }

  // ---- screens
  go(name, back) {
    const prev = this.screen; if (name === 'settings') this.from = prev; this.screen = name;
    document.querySelectorAll('.screen').forEach((s) => { const on = s.id === `s-${name}` || (s.id === 's-game' && this.game && ['pause', 'end'].includes(name)); s.classList.toggle('on', on); s.classList.toggle('under', on && s.id !== `s-${name}`); s.inert = s.id !== `s-${name}`; });
    if (name === 'home') { this.game = null; this.demo = null; this.home(); this.background(0); }
    if (name === 'journey') this.journey();
    if (name === 'records') this.records();
    if (name === 'settings') this.form();
    this.view.slots = []; this.wake(800); this.lenses = null;
    if (!back && this.byKey) { const f = $(`#s-${name} .main:not([hidden])`) || (name === 'game' ? $('#stage') : $(`#s-${name} button`)); f?.focus({ preventScroll: true }); }
  }
  home() {
    const day = dayKey(new Date()), set = (m, s) => { $(`[data-mode=${m}] i`).textContent = s; }; const n = (v) => v.toLocaleString(lang());
    const e = store.loadGame('endless'), d = store.loadGame('daily'), c = store.loadGame('calm');
    set('endless', e ? '…' : this.rec.endless[0] ? n(this.rec.endless[0].score) : ''); set('daily', d?.day === day ? '…' : this.rec.daily[day] ? n(this.rec.daily[day].best) : ''); set('calm', c ? '…' : ''); set('journey', `${Object.keys(this.rec.puzzles).length}/${PUZZLES.length}`);
  }
  wake(ms) { this.awake = Math.max(this.awake || 0, performance.now() + ms); }

  mode(m) {
    if (m === 'journey') return this.go('journey');
    const day = dayKey(new Date()), saved = store.loadGame(m), g = saved && !(m === 'daily' && saved.day !== day) ? Game.load(saved) : null;
    if (!g) { if (m === 'daily' && this.rec.daily[day]) return this.ask(m, null); return this.play(m); }
    this.ask(m, g);
  }
  ask(m, g) {
    $('#st').textContent = t(m); const d = this.rec.daily[dayKey(new Date())];
    $('#sinfo').textContent = g ? `${t('score')} ${g.score.toLocaleString(lang())}` : `${t('best')} ${d.best.toLocaleString(lang())}`; $('#scont').hidden = !g; $('#snew').textContent = t(g ? 'newGame' : 'again'); $('#snew').classList.toggle('main', !g);
    $('#scont').onclick = () => this.begin(g); $('#snew').onclick = () => this.play(m); this.go('start');
  }
  play(m) { const seed = (crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0; this.begin(new Game({ mode: m, seed, day: m === 'daily' ? dayKey(new Date()) : null })); }
  puzzle(p) { this.begin(new Game({ mode: 'puzzle', puzzle: p })); }
  tutorial(k) { this.begin(new Game({ mode: 'puzzle', puzzle: TUTORIAL[k] })); this.say(t(`tut.${k}`) + (k === 0 && matchMedia('(pointer: fine)').matches ? ` ${t('tutKeys')}` : ''), 0); }
  begin(g) {
    this.game = g; this.paused = false; this.demo = null; this.acc = 0; this.shown = -1; this.input.release(); this.view.reset(); this.hint = null; $('#hint').hidden = true; $('#pops').textContent = '';
    $('#bundo').hidden = !g.rules.undo; this.background(g.puzzle ? BG_CH[g.puzzle.ch] ?? 0 : BG_OF[g.mode]); this.go('game'); this.hud(true); this.persist();
    if (g.mode === 'daily') this.say(t(`twist.${g.twist}`), 3200); if (g.puzzle && !g.puzzle.tut) this.say(this.goal(g.puzzle), 3200);
  }
  goal(p) { const { type, n } = p.goal; return n === 1 ? t(`g_${type}1`) : t(`g_${type}`, { n }); }
  persist() { const g = this.game; if (g && g.mode !== 'puzzle' && !g.done && g.phase === 'fall') this.toSave = g; }
  flush() { if (this.toSave) { store.saveGame(this.toSave.mode, this.toSave.save()); this.toSave = null; } }

  togglePause(force) {
    if (this.screen === 'game' && this.demo) { this.puzzle(this.game.puzzle); return true; } // leaving a shown solution starts the puzzle afresh
    if (this.screen === 'game' && this.game && !this.game.done) { this.paused = true; this.input.release(); const g = this.game; $('#pinfo').textContent = g.puzzle ? this.goal(g.puzzle) : t(g.mode); $('#psol').hidden = !g.puzzle?.sol || !!g.puzzle.tut; $('#prestart').hidden = false; $('#pmenu').textContent = t(g.puzzle?.tut ? 'skip' : g.puzzle ? 'journey' : 'menu'); this.go('pause'); this.flush(); return true; }
    if (this.screen === 'pause' && !force) { this.resume(); return true; }
    if (this.screen === 'settings') { this.leaveSettings(); return true; }
    if (['records', 'start', 'journey'].includes(this.screen)) { this.go('home'); return true; }
    return false;
  }
  resume() { this.paused = false; this.go('game'); this.hud(true); this.last = performance.now(); }
  leaveSettings() { this.go(this.from === 'pause' ? 'pause' : 'home'); }
  again() { const g = this.game; if (g.puzzle) this.puzzle(g.puzzle); else this.play(g.mode); if (g.puzzle?.tut) this.say(t(`tut.${TUTORIAL.indexOf(g.puzzle)}`), 0); }
  leave() { const g = this.game; if (g?.puzzle?.tut) { this.rec.tutorial = true; store.saveRecords(this.rec); this.go('home'); } else if (g?.puzzle) { this.game = null; this.go('journey'); } else { this.flush(); this.go('home'); } }

  // ---- actions from the player
  act(name, e, arg) {
    const g = this.game; let ok;
    if (name === 'move') ok = g.move(arg); else if (name === 'rotate') ok = g.rotate(arg); else if (name === 'drop') ok = g.drop(); else if (name === 'melt') ok = g.melt(); else if (name === 'cool') ok = g.cool(); else if (name === 'undo') { ok = g.undo(); if (ok) this.hud(true); }
    if (ok && e) this.stats.pending.push(e.timeStamp); this.events(); return ok;
  }
  buzz(ms) { if (this.settings.haptics) navigator.vibrate?.(ms); }
  events() {
    const g = this.game, s = this.sound, v = this.view, q = g.events; if (!q.length) return; g.events = [];
    for (const e of q) {
      v.on(e, g);
      switch (e.type) {
        case 'move': s.move(g.piece?.x ?? 3); this.buzz(4); break;
        case 'rotate': s.rotate(e.dir); this.buzz(5); break;
        case 'bump': s.bump(); break;
        case 'land': s.land(g.board.c[e.cells[0]], e.rows, e.cells[0] % W); this.buzz(12); this.saved = false; break;
        case 'hot': this.hotHint(true); break;
        case 'pour': s.pour(); this.hotHint(false); break;
        case 'cool': s.cool(); this.hotHint(false); break;
        case 'light': s.light(e.chain, Math.max(...e.panes.flatMap((p) => p.dist)), e.panes[0].colour); break;
        case 'shatter': s.shatter(e.cells.length, e.chain); this.buzz([18, 30, 18]); this.pop(e); break;
        case 'level': s.level(); this.say(e.level === 7 ? t('color4') : t('lv', { n: e.level }), 1600); break;
        case 'drain': s.drain(); this.say(t('drained'), 1800); break;
        case 'spawn': this.persist(); this.hud(); break;
        case 'won': case 'lost': case 'over': this.endAt = performance.now() + (e.type === 'won' ? 650 : 900); e.type === 'won' ? s.win() : s.over(); break;
        default:
      }
    }
    this.hud();
  }
  hotHint(on) { const g = this.game; if (!on) { if (this.hint === 'hot') { $('#hint').hidden = true; this.hint = null; this.lenses = null; if (g.puzzle?.tut) this.say(t(`tut.${TUTORIAL.indexOf(g.puzzle)}`), 0); } return; } if (g.rules.gravity && this.rec.games > 6) return; this.say(t(g.rules.gravity ? 'hot' : 'hotPuzzle'), 0); this.hint = 'hot'; }
  say(text, ms) { const h = $('#hint'); h.textContent = text; h.hidden = false; this.hint = 'say'; this.hintEnd = ms ? performance.now() + ms : 0; this.placeHint(); this.lenses = null; this.wake(300); $('#live').textContent = text; }
  placeHint() { const b = this.boardRect; if (!b) return; const h = $('#hint'), land = innerWidth > innerHeight; h.style.top = `${b.y + b.cell * (this.game?.puzzle ? 0.4 : 2.6)}px`; h.style.left = `${b.x + b.cell * 3.5}px`; h.style.maxWidth = `${land ? Math.max(260, b.cell * 9) : Math.min(innerWidth - 24, 400)}px`; }
  pop(e) {
    const b = this.boardRect, x = e.cells.reduce((a, i) => a + i % W, 0) / e.cells.length, y = e.cells.reduce((a, i) => a + ((i / W) | 0), 0) / e.cells.length, el = document.createElement('b');
    el.textContent = `+${e.points.toLocaleString(lang())}`; if (e.chain > 1) { el.append(document.createElement('br'), t('chainN', { n: e.chain })); } el.style.left = `${b.x + (Math.min(5, Math.max(1, x)) + 0.5) * b.cell}px`; el.style.top = `${b.y + (y + 0.5) * b.cell}px`; el.addEventListener('animationend', () => el.remove()); $('#pops').append(el); while ($('#pops').childElementCount > 4) $('#pops').firstChild.remove();
  }
  hud(force) {
    const g = this.game; if (!g) return; const key = `${g.score}|${g.level}|${g.placed}|${g.panes}|${g.canUndo}`; if (!force && key === this.shown) return; this.shown = key;
    const n = (v) => v.toLocaleString(lang());
    if (g.puzzle) { $('#hudlabel').textContent = g.puzzle.tut ? t('how') : `${t(`ch.${g.puzzle.ch}`)} ${g.puzzle.n}`; $('#hudscore').textContent = g.queue.length + (g.piece ? 1 : 0); $('#hudsub').textContent = t('pieces'); }
    else { $('#hudlabel').textContent = t('score'); $('#hudscore').textContent = n(g.score); $('#hudsub').textContent = g.mode === 'daily' ? `${t('left')} ${g.rules.pieces - g.placed}` : g.mode === 'calm' ? `${t('panes')} ${n(g.panes)}` : t('lv', { n: g.level }); }
    $('#bundo').disabled = !g.canUndo; $('#bundo').style.opacity = g.canUndo ? 1 : 0.45;
  }

  finish() {
    const g = this.game; this.endAt = 0; this.toSave = null; if (this.demo) { this.demo = null; this.puzzle(this.game.puzzle); return; }
    const n = (v) => v.toLocaleString(lang()), p = g.puzzle;
    if (p?.tut) { if (g.phase === 'won') { const k = TUTORIAL.indexOf(p) + 1; if (k < TUTORIAL.length) return this.tutorial(k); this.rec.tutorial = true; store.saveRecords(this.rec); this.go('home'); $('#live').textContent = t('tutDone'); return; } return this.again(); }
    const r = store.record(this.rec, g, Date.now()); store.saveRecords(this.rec); if (g.mode !== 'puzzle') store.dropGame(g.mode);
    const won = g.phase === 'won', last = p && PUZZLES[PUZZLES.indexOf(p) + 1]; if (p && !won) this.fails[p.id] = (this.fails[p.id] || 0) + 1;
    $('#et').textContent = p ? t(won ? (g.undone ? 'won' : 'wonClean') : 'lost') : t(g.phase === 'over' && g.mode === 'daily' && g.placed >= g.rules.pieces ? 'dayDone' : 'gameOver');
    $('#einfo').textContent = p ? this.goal(p) : r.rank === 1 || r.best ? t('newBest') : r.rank > 1 ? t('rank', { n: r.rank }) : '';
    const st = p ? [] : [['score', n(g.score)], ['panes', n(g.panes)], ['biggest', g.bestPane], ['chain', `×${g.best}`], ...(g.mode === 'endless' ? [['level', g.level]] : [])];
    $('#estats').replaceChildren(...st.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t(k); b.textContent = v; return [a, b]; }));
    const main = $('#eagain'); main.textContent = t(p ? (won ? (last ? 'nextP' : 'journey') : 'retry') : 'again'); main.onclick = () => { if (p && won) last ? this.puzzle(last) : this.leave(); else this.again(); };
    $('#eundo').hidden = !(p && !won && g.canUndo); $('#eshare').hidden = g.mode !== 'daily'; $('#esol').hidden = !(p && !won && this.fails[p.id] >= 2); $('#emenu').textContent = t(p ? 'journey' : 'menu'); this.go('end');
  }
  // shows the stored solution, one move at a time; it does not count as solved
  solution() { const p = this.game.puzzle; this.puzzle(p); this.demo = { k: 0, wait: 0.9 }; this.say(t('demo'), 0); }
    stepDemo(dt) {
    const d = this.demo, g = this.game, m = g.puzzle.sol[d.k]; d.wait -= dt; if (d.wait > 0 || !m || g.done) return; d.wait = 0.24;
    if (g.phase === 'hot') { this.act(m[2] ? 'melt' : 'cool'); d.k++; d.wait = 0.7; return; }
    if (!g.canPlay) return;
    if (g.piece.r !== m[0]) { this.act('rotate', null, 1); return; } if (g.piece.x !== m[1]) { this.act('move', null, Math.sign(m[1] - g.piece.x)); return; }
    this.act('drop'); if (g.phase !== 'hot') d.k++; d.wait = 0.7;
  }
  async share() { const g = this.game, text = `Lucevetro · ${t('daily')} ${g.day}\n${t('score')} ${g.score} · ${t('panes')} ${g.panes} · ×${g.best}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('#einfo').textContent = t('shared'); } } catch { /* closed by the player */ } }

  // ---- lists
  journey() {
    const done = this.rec.puzzles; $('#jcount').textContent = `${Object.keys(done).length}/${PUZZLES.length}`; this.background(this.chapter);
    $('#jtabs').replaceChildren(...[0, 1, 2, 3, 4].map((c) => { const b = document.createElement('button'); b.role = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', c === this.chapter); b.textContent = t(`ch.${c}`); b.onclick = () => { this.chapter = c; this.sound.tap(); this.go('journey', true); }; return b; }));
    $('#jnote').textContent = t(`chD.${this.chapter}`);
    $('#jgrid').replaceChildren(...PUZZLES.filter((p) => p.ch === this.chapter).map((p) => { const b = document.createElement('button'), o = done[p.id]; b.className = 'lens'; b.innerHTML = '<canvas width="105" height="135"></canvas><div><b></b><small></small></div><span class="done"></span>'; b.querySelector('b').textContent = p.n; b.querySelector('small').textContent = this.goal(p); b.querySelector('.done').textContent = o ? (o.clean ? '★' : '✓') : ''; b.setAttribute('aria-label', `${t(`ch.${p.ch}`)} ${p.n}. ${this.goal(p)}${o ? `, ${t(o.clean ? 'clean' : 'solved')}` : ''}`); this.mini(b.querySelector('canvas'), p); b.onclick = () => this.puzzle(p); return b; })); this.lenses = null;
  }
  mini(c, p) {
    const x = c.getContext('2d'), z = 15, pal = PALETTES[this.settings.palette], rows = 9; x.fillStyle = 'rgba(4,10,16,.6)'; x.beginPath(); x.roundRect?.(0, 0, 105, 135, 8); x.fill();
    p.board.slice(-rows).forEach((r, k, a) => [...r].forEach((ch, i) => { if (ch === '.') return; const col = pal[+ch - 1]; x.fillStyle = `rgb(${col.map((v) => (v * 255) | 0)})`; x.fillRect(i * z + 1, (rows - a.length + k) * z + 1, z - 2, z - 2); }));
  }
  records() {
    const r = this.rec, n = (v) => v.toLocaleString(lang()), box = $('#rlist'), day = dayKey(new Date()); box.replaceChildren();
    const sec = (title, rows) => { const h = document.createElement('h3'); h.textContent = title; const d = document.createElement('dl'); rows.forEach(([a, b]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); }); box.append(h, d); };
    const date = (v) => new Date(v).toLocaleDateString(lang(), { day: 'numeric', month: 'short', year: 'numeric' });
    sec(t('endless'), r.endless.length ? r.endless.map((e, i) => [`${i + 1}. ${date(e.date)} · ${t('lv', { n: e.level })}`, n(e.score)]) : [[t('none'), '']]);
    const days = Object.keys(r.daily).sort().reverse().slice(0, 7); sec(t('daily'), days.length ? days.map((k) => [date(`${k}T12:00`) + (k === day ? ' •' : ''), n(r.daily[k].best)]) : [[t('none'), '']]);
    sec(t('calm'), [[t('panes'), n(r.calm.panes)], [t('biggest'), n(r.calm.bestPane)], [t('chain'), `×${r.calm.chain}`]]); const c = Object.values(r.puzzles); sec(t('journey'), [[t('solved'), `${c.length}/${PUZZLES.length}`], [t('clean'), `${c.filter((q) => q.clean).length}/${PUZZLES.length}`]]);
  }
  form() {
    const f = $('#form'), s = this.settings, top = f.scrollTop; f.replaceChildren(); const head = (k) => { const h = document.createElement('h3'); h.textContent = t(k); f.append(h); };
    const row = (k, el, ev = 'change') => { const l = document.createElement('label'); l.className = 'row'; const n = document.createElement('span'); n.textContent = t(`s_${k}`); el.name = k; l.append(n, el); f.append(l); el.addEventListener(ev, async () => { const key = NAMES[k] || k; s[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; if (k === 'tilt' && el.checked && !(await this.askTilt())) { el.checked = s.tilt = false; n.textContent = t('noTilt'); } store.saveSettings(s); this.apply(); if (k === 'lang') this.form(); if (k === 'sfx') this.sound.land(1, 3, 3); }); };
    const range = (k, a, b, st) => { const i = document.createElement('input'); Object.assign(i, { type: 'range', min: a, max: b, step: st, value: s[k] }); row(k, i, 'change'); }, check = (k) => { const i = document.createElement('input'); i.type = 'checkbox'; i.checked = s[k]; row(k, i); }, pick = (k, opts) => { const e = document.createElement('select'); for (const [v, l] of opts) e.append(new Option(l, v)); e.value = s[NAMES[k] || k]; row(k, e); };
    const NAMES = { trans: 'glass' };
    head('s_play'); pick('lang', [['auto', t('s_auto')], ['it', 'Italiano'], ['en', 'English']]); range('sens', 0.6, 1.8, 0.1); check('buttons'); check('left'); if (navigator.vibrate) check('haptics'); range('das', 80, 400, 10); range('arr', 0, 150, 5);
    head('s_sound'); range('sfx', 0, 1, 0.05); range('music', 0, 1, 0.05);
    head('s_look'); pick('marks', [['normal', t('s_normal')], ['strong', t('s_strong')]]); pick('palette', [['glass', t('s_glass')], ['clear', t('s_clear')]]); pick('motion', [['auto', t('s_auto')], ['full', t('s_full')], ['less', t('s_less')]]); pick('trans', [['auto', t('s_auto')], ['full', t('s_full')], ['less', t('s_less')]]); if (window.DeviceOrientationEvent && 'ontouchstart' in window) check('tilt'); f.scrollTop = top;
  }
  apply() {
    const s = this.settings; setLang(s.lang); this.sound.volumes(s.sfx, s.music); const calm = s.motion === 'less' || (s.motion === 'auto' && media.motion.matches), solid = s.glass === 'less' || (s.glass === 'auto' && media.glass.matches);
    root.classList.toggle('less', calm); root.classList.toggle('btns', s.buttons); root.classList.toggle('lefty', s.left); this.view.calm = calm; const st = this.painter.state; st.calm = calm ? 1 : 0; st.solid = solid ? 1 : 0; st.marks = s.marks === 'strong' ? 1.35 : 0.85;
    const p = PALETTES[s.palette] || PALETTES.glass; this.view.pal = p; st.pal = new Float32Array([0, 0, 0, ...p.flat()]); document.title = `Lucevetro — ${t('sub')}`; if (this.game) this.hud(true); if (this.painter.w) this.resize();
  }
  async askTilt() { try { if (DeviceOrientationEvent.requestPermission) return (await DeviceOrientationEvent.requestPermission()) === 'granted'; return true; } catch { return false; } }

  // ---- layout
  resize() {
    const w = innerWidth, h = innerHeight; this.painter.resize(Math.round(w * this.scale), Math.round(h * this.scale)); const b = $('#boardslot').getBoundingClientRect(), cell = Math.max(10, Math.floor(Math.min(b.width / 8, b.height / 14) * 2) / 2);
    this.boardRect = { x: b.x + (b.width - cell * 7) / 2, y: b.y + (b.height - cell * 13) / 2, cell }; this.view.layout(this.boardRect, this.scale); this.view.slots = []; this.lenses = null; this.placeHint(); this.wake(600);
  }
  panels(now) {
    const moving = now < this.awake;
    if (!this.lenses || moving) {
      this.lenses = [...document.querySelectorAll('.screen.on:not(.under) .lens')].filter((n) => !n.hidden && n.offsetParent !== null || n.id === 'hint' && !n.hidden).map((n) => { const scr = n.closest('.screen'), r = n.getBoundingClientRect(); return { n, x: r.x, y: r.y, w: r.width, h: r.height, r: parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0, a: +getComputedStyle(scr).opacity * (n.id === 'bundo' && n.disabled ? 0.5 : 1), tone: n.matches('button') ? 0.25 : 0 }; });
      if (this.screen === 'game') this.view.slots = [...document.querySelectorAll('.slots i')].map((n, i) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, a: [1, 0.85, 0.7][i] }; });
    }
    const s = this.scale; for (const l of this.lenses) { l.p = (l.p || 0) + ((l.n === this.pressed ? 1 : 0) - (l.p || 0)) * 0.3; const top = l.h > 200 && l.n.classList.contains('panel') ? 0 : l.tone; this.painter.glass(l.x * s, l.y * s, l.w * s, l.h * s, Math.min(l.r, l.h / 2, l.w / 2) * s, top, l.p, l.a); }
  }

  // ---- the loop: whole ticks for the rules, one drawing per frame
  loop(now) {
    requestAnimationFrame((n) => this.loop(n)); const raw = now - this.last; this.last = now; const dt = Math.min(0.1, raw / 1000);
    if (document.hidden) return; const inGame = this.game && ['game', 'pause', 'end'].includes(this.screen);
    this.odd = !this.odd; if (!inGame && this.odd && now > this.awake && !this.pressed) return; // menus: every other frame
    if (this.paused && now > this.awake && this.odd) return;
    this.input.poll(now);
    const g = this.game, run = g && this.screen === 'game' && !this.paused;
    if (run) {
      if (this.demo) this.stepDemo(dt);
      this.acc = Math.min(this.acc + dt * TICKS, 8); while (this.acc >= 1) { this.acc--; if (!g.done) g.step(); } this.events();
      if (this.endAt && now > this.endAt) this.finish(); if (this.hintEnd && now > this.hintEnd) { this.hintEnd = 0; if (this.hint === 'say') { $('#hint').hidden = true; this.hint = null; this.lenses = null; } }
    }
    this.draw(now, dt, run); const st = this.stats;
    if (run) { st.frames.push(raw); if (st.frames.length > 1200) st.frames.shift(); this.tune(raw); }
    if (st.pending.length) { const p = performance.now(); for (const q of st.pending) if (st.input.length < 2000) st.input.push(p - q); st.pending.length = 0; }
  }
  draw(now, dt, run) {
    const p = this.painter, s = p.state, v = this.view, g = this.game; p.begin();
    if (this.fading) { this.fade = Math.min(1, this.fade + dt * (v.calm ? 9 : 2.2)); s.fade = this.fade; if (this.fade === 1) { p.setBg(0, this.fading); s.fade = 0; this.fading = null; } }
    const L = this.aim || [0, 0]; s.light = [s.light[0] + (L[0] - s.light[0]) * 0.12, s.light[1] + (L[1] - s.light[1]) * 0.12]; s.dim = g && this.screen !== 'home' ? 0.8 : 0.92;
    const show = g && ['game', 'pause', 'end'].includes(this.screen) || (g && this.screen === 'settings'); s.board = [v.ox, v.oy, v.cell, show ? 1 : 0]; s.time = v.time;
    if (show) v.frame(g, dt, !run && this.screen !== 'end'); else v.time += dt;
    s.wall = v.wall; s.glow = v.glow; const under = p.n; this.panels(now); if (show && this.screen === 'game') v.next(g.queue.slice(0, 3)); p.end(under);
    if (now > (this.nextSave || 0) && this.toSave) { this.nextSave = now + 700; this.flush(); }
  }
  // lower the drawing resolution only if frames are late and it helps
  tune(raw) {
    const q = this.q ||= { n: 0, sum: 0, prev: 0, stop: false }; if (q.stop || raw > 200) return; q.sum += raw; if (++q.n < 90) return; const avg = q.sum / q.n; q.n = q.sum = 0;
    if (q.prev) { if (avg > q.prev * 0.88) { this.scale = q.was; q.stop = true; this.resize(); } q.prev = 0; if (q.stop) return; }
    if (avg > 21 && this.scale > 1.3) { q.prev = avg; q.was = this.scale; this.scale = Math.max(1.25, this.scale * 0.75); this.resize(); }
  }

  wire() {
    addEventListener('keydown', () => { this.byKey = true; }, true); addEventListener('pointerdown', () => { this.byKey = false; }, true);
    const unlock = () => { this.sound.unlock(); this.sound.startMusic(); }; for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, unlock, { passive: true });
    document.addEventListener('click', (e) => { const go = e.target.closest('[data-go]'), m = e.target.closest('[data-mode]'), b = e.target.closest('button'); if (b && !b.closest('#buttons')) this.sound.tap(); if (go) { go.dataset.go === 'how' ? this.tutorial(0) : this.go(go.dataset.go); } else if (m) this.mode(m.dataset.mode); });
    $('#bpause').onclick = () => this.togglePause(); $('#bundo').onclick = () => { if (this.active) this.act('undo'); $('#stage').focus(); }; $('#presume').onclick = () => this.resume(); $('#prestart').onclick = () => this.again(); $('#psol').onclick = $('#esol').onclick = () => this.solution(); $('#pmenu').onclick = $('#emenu').onclick = () => this.leave(); $('#sback').onclick = () => this.leaveSettings(); $('#eshare').onclick = () => this.share(); $('#form').onsubmit = (e) => e.preventDefault();
    $('#eundo').onclick = () => { this.game.undo(); this.events(); this.endAt = 0; this.resume(); };
    // optional buttons act on press and repeat while held
    for (const b of document.querySelectorAll('#buttons button')) { const k = b.dataset.act; let id = null; const off = () => { id = null; this.input.keys.delete(k); }; b.addEventListener('pointerdown', (e) => { if (!this.active) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); id = e.pointerId; this.input.press(k, e); if (k === 'left' || k === 'right') this.input.keys.set(k, { held: 0, n: 0 }); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, (e) => { if (e.pointerId === id) off(); }); b.addEventListener('keydown', (e) => { if (e.code === 'Enter' && this.active) this.input.press(k, e); }); }
    addEventListener('pointerdown', (e) => { this.pressed = e.target.closest?.('.lens'); this.wake(500); this.light(e); }, { passive: true }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { this.pressed = null; this.wake(500); }, { passive: true }); addEventListener('pointermove', (e) => this.light(e), { passive: true });
    addEventListener('deviceorientation', (e) => { if (this.settings.tilt && e.gamma !== null) this.aim = [Math.max(-1, Math.min(1, e.gamma / 35)), Math.max(-1, Math.min(1, ((e.beta || 0) - 40) / 35))]; });
    addEventListener('resize', () => this.resize()); visualViewport?.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.togglePause(true); this.flush(); } this.sound.hush(document.hidden); }); addEventListener('pagehide', () => this.flush());
    for (const m of Object.values(media)) m.addEventListener?.('change', () => this.apply()); document.addEventListener('gesturestart', (e) => e.preventDefault());
  }
  light(e) { if (!this.settings.tilt) this.aim = [(e.clientX / innerWidth - 0.5) * 1.6, (e.clientY / innerHeight - 0.5) * 1.6]; }
}

const app = new App();
if (query.has('debug')) window.vitralume = { app, Game, PUZZLES, TUTORIAL };
app.start().catch((e) => { console.error(e); document.body.dataset.error = e.message; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
