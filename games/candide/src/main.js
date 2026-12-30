/* Starts, saves, listens, and hands every frame to whoever is on stage. */
import { Stage, U, T } from './render/engine.js'; import { UI, $, el } from './ui.js'; import { Garden } from './app/garden.js'; import { Sound } from './audio.js'; import * as L from './logic.js'; import { bring } from './net.js';
const Q0 = new URLSearchParams(location.search), OPT = 'candide.opzioni';
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: the game still plays */ } } };
class App {
  constructor() {
    this.opt = { lang: (navigator.language || 'it').startsWith('it') ? 0 : 1, music: 1, sound: 1, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, big: false }; try { Object.assign(this.opt, JSON.parse(store.get(OPT)) || {}); } catch { /* keep the defaults */ }
    this.fast = Q0.has('prova'); this.ui = new UI(this); this.audio = new Sound(this.opt); this.lensTo = [0, 0]; const raw = store.get(L.KEY); this.state = raw && L.load(raw); this.had = !!this.state; if (raw && !this.state) store.set(L.KEY + '.illeggibile', raw); this.state ||= L.fresh(Q0.has('seme') ? +Q0.get('seme') : (Math.random() * 2 ** 32) >>> 0); this.apply();
  }
  get calm() { return this.opt.calm; }
  get portrait() { return innerWidth < innerHeight && innerWidth < 900; }
  apply() { this.ui.lang = this.opt.lang; this.ui.label(); document.body.classList.toggle('big', !!this.opt.big); document.body.classList.toggle('calm', !!this.opt.calm); U.uWind.value = this.opt.calm ? 0 : 1; this.audio.level(); store.set(OPT, JSON.stringify(this.opt)); }
  save() { store.set(L.KEY, L.dump(this.state)); }
  wait(ms) { return new Promise((ok) => setTimeout(ok, this.fast ? Math.min(ms, 4) : ms)); }
  lens(l) { this.lensTo = [l === 'pangloss' ? 1 : 0, l === 'martin' ? 1 : 0]; }
  async start() {
    const P = (k) => $('#load i').style.setProperty('--p', k + '%'); $('#load p').textContent = this.ui.t('loading'); boot.up(); P(15); try { this.stage = new Stage($('#stage')); } catch { $('#load p').textContent = this.ui.t('nogl'); return; }
    this.garden = new Garden(this); try { await this.garden.build((k) => P(15 + 80 * k)); } catch (e) { console.error(e); boot.stop(); return; }
    this.stage.scene.background = null; this.listen(); this.size(); this.garden.enter(); this.title(); this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); await this.wait(80); $('#load').classList.add('off'); P(100); boot.done(); globalThis.ready = true; this.worker();
  }
  title() { this.mode = 'title'; $('#title').hidden = false; $('#bar').hidden = $('#top').hidden = true; this.ui.goal(null); this.stage.free = { x: 0, y: 0, w: innerWidth, h: innerHeight }; this.stage.frame({ at: [0, 1.0, -.6], from: [0, .36, 1], wide: this.portrait ? 6.4 : 12, tall: 7.4, fov: 26, cut: true }); $('#menu').replaceChildren(el('button', { type: 'button', cls: 'main', 'data-k': 'play', on: () => this.play() }, this.ui.t(this.had ? 'go' : 'play')), this.had && el('button', { type: 'button', cls: 'soft', 'data-k': 'again', on: () => this.again() }, this.ui.t('again'))); if (!this.had) $('#menu').lastChild?.nodeType === 3 && $('#menu').lastChild.remove(); }
  again() { this.ui.sheet('again', el('p', {}, this.ui.t('sure')), el('p', { style: 'margin-top:18px;display:flex;gap:10px;flex-wrap:wrap' }, el('button', { type: 'button', cls: 'main', on: () => this.ui.close() }, this.ui.t('no')), el('button', { type: 'button', cls: 'soft', 'data-k': 'yes', on: () => { this.ui.close(); this.state = L.fresh((Math.random() * 2 ** 32) >>> 0); this.save(); this.had = false; this.garden.reset?.(); this.garden.sync(); for (const k in this.garden.people) this.garden.stand(k); this.play(); } }, this.ui.t('yes')))); }
  async play() { this.audio.wake(); this.audio.play('tap'); this.audio.mood('orto'); $('#title').hidden = true; this.mode = 'garden'; const fresh = !this.had; this.had = true; this.size(); this.garden.enter(); this.stage.shot.cut = false; this.save(); if (fresh) await this.garden.alone(async () => { const { INTRO } = await bring(new URL('./data/readings.js', import.meta.url).href); await this.garden.talk(() => this.garden.lines(INTRO)); }); else if (L.finaleStep(this.state) === 'turco') this.garden.visitor(); }
  settings() {
    const ui = this.ui, row = (k, v, f) => el('button', { type: 'button', cls: 'set', 'data-set': k, on: () => { f(); this.apply(); this.settings(); if (this.mode === 'garden') this.garden.sync(); if (this.mode === 'title') this.title(); $('#where').textContent = this.d ? $('#where').textContent : this.garden.when(); } }, ui.t(k), el('b', {}, v)), o = this.opt, yn = (x) => ui.t(x ? 'on' : 'off');
    ui.sheet('settings', row('lang', ['Italiano', 'English'][o.lang], () => { o.lang = 1 - o.lang; }), row('music', yn(o.music), () => { o.music = o.music ? 0 : 1; }), row('sound', yn(o.sound), () => { o.sound = o.sound ? 0 : 1; }), row('calm', yn(o.calm), () => { o.calm = !o.calm; }), row('big', yn(o.big), () => { o.big = !o.big; }), el('p', { cls: 'dim', style: 'margin-top:16px' }, this.offline ? ui.t('offline') : ''), el('p', { style: 'margin-top:8px' }, el('a', { href: '../../index.html', style: 'color:#8a4a3c' }, ui.t('portfolio'))));
  }
  /* ---------- in and out of the box ---------- */
  enterBox(d, id) { $('#spots').replaceChildren(); $('#toast').classList.remove('on'); this.garden.exit(); this.d = d; this.mode = 'box'; this.box(true); $('#top').hidden = false; $('#leave').hidden = false; $('#where').textContent = ''; this.stage.scene.background = new T.Color('#241816'); this.audio.mood(id); }
  leaveBox() { this.d = null; this.mode = 'garden'; $('#leave').hidden = true; this.box(false); this.stage.scene.background = null; this.garden.enter(); this.garden.hourNow?.(); this.audio.mood('orto'); }
  box(on) { document.body.classList.toggle('box', on); this.docked = on; this.size(); }
  /** A long quotation needs a taller board: the stage moves up with it, and does not bob for a line more or less. */
  lift(px) { const was = this.tall || 0; if (px === was || px < was && px > was - 60) return; this.tall = px; if (this.docked) this.size(); }
  size() {
    if (!this.stage) return; const w = innerWidth, h = innerHeight, land = matchMedia('(orientation: landscape) and (max-height: 620px), (min-width: 900px)').matches, probe = getComputedStyle($('#top')), top = parseFloat(probe.paddingTop) || 0, R = document.documentElement.style, k = this.opt.big ? 1.12 : 1, foot = parseFloat(getComputedStyle($('#dock')).paddingBottom) - 14 || 0, dh = Math.round(Math.min(178 * k, h * .34) + foot), dw = Math.round(Math.min(430, Math.max(290, w * .38)));
    R.setProperty('--dock', dh + 'px'); R.setProperty('--dockw', dw + 'px'); const sb = this.docked ? 0 : 70; this.stage.size(w, h, this.docked ? (land ? { x: 0, y: 0, w: w - dw, h } : { x: 0, y: top, w, h: h - Math.max(dh, this.portrait && this.tall || 0) - top }) : { x: 0, y: this.mode === 'title' ? 0 : top + 40, w, h: h - (this.mode === 'title' ? 0 : top + 40 + sb) });
    if (this.mode === 'garden') this.garden.frame(); if (this.mode === 'box' && this.d?.cam) this.d.reframe();
  }
  listen() {
    const c = $('#stage'), P = (e) => [e.clientX, e.clientY]; addEventListener('resize', () => this.size()); let id = null;
    c.addEventListener('pointerdown', (e) => { this.audio.wake(); if (id !== null) return; id = e.pointerId; try { c.setPointerCapture(id); } catch { /* synthetic pointer */ } if (this.mode === 'box') { if (!this.d.down(...P(e))) this.ui.tap(); } else if (this.mode === 'garden') { if (this.garden.placing) { const i = this.garden.bedAt(...P(e)); if (i >= 0) this.garden.placing(i); } else if (this.garden.busy) this.ui.tap(); else this.garden.down(...P(e)); } });
    c.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (this.mode === 'box') this.d?.drag(...P(e)); else if (this.mode === 'garden') this.garden.move(...P(e)); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; if (this.mode === 'box') this.d?.up(...P(e)); else if (this.mode === 'garden') this.garden.up(...P(e)); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    $('#gear').onclick = () => this.settings(); $('#leave').onclick = () => this.d?.leave(); $('#lang').onclick = () => { this.opt.lang = 1 - this.opt.lang; this.apply(); this.title(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.audio.sleep(); } else { this.audio.wake(); this.last = performance.now(); } }); addEventListener('contextmenu', (e) => e.target.id === 'stage' && e.preventDefault());
    $('#stage').addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.save(); }); $('#stage').addEventListener('webglcontextrestored', () => location.reload());
  }
  loop(t) { requestAnimationFrame((x) => this.loop(x)); if (document.hidden) return; const ms = t - this.last; this.last = t; this.frame(Math.min(.05, ms / 1000)); if (ms < 100) this.stage.pace(ms); }
  frame(dt) { const L_ = U.uLens.value, k = 1 - Math.exp(-dt * 7); L_.x += (this.lensTo[0] - L_.x) * k; L_.y += (this.lensTo[1] - L_.y) * k; if (this.mode === 'box') this.d?.update(dt); else this.garden.update(dt); this.stage.render(dt); }
  worker() { if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol) || Q0.has('nosw')) return; navigator.serviceWorker.register('sw.js').then((r) => { const ask = () => { if (r.waiting && navigator.serviceWorker.controller) { this.ui.toast('update', 9000); $('#toast').style.pointerEvents = 'auto'; $('#toast').onclick = () => r.waiting.postMessage({ type: 'SKIP_WAITING' }); } }; ask(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', ask)); }).catch(() => {}); const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); }); navigator.serviceWorker.ready.then(() => { this.offline = true; }); }
}
const app = globalThis.can = new App(); app.start();
