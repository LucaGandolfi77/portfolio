/** Puts the pieces together: title, story, fights, workshop, endings. */
import * as T from '../vendor/three.js';
import { Engine, QUALITY } from './render/engine.js';
import { loadAtlas } from './render/shading.js';
import { Library } from './render/models.js';
import { View } from './render/view.js';
import { Sim, DT } from './sim/sim.js';
import { PLACES } from './data/places.js';
import { WEAPONS, SPELLS, BODY, DIFF } from './data/arms.js';
import { makeT } from './data/text.js';
import { STORY, WHO, MINUTES, ENDINGS, AFTERMATH } from './data/story.js';
import { load, save, newRun, price, buy, equip, unlocked, maxUp } from './app/run.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { ICON } from './ui/icons.js';
import { Tutor } from './app/tutor.js';
import { Sound } from './audio/sound.js';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), TEST = q.has('prova');
class Game {
  constructor() {
    this.save = load(); const o = this.opt = this.save.opt; o.lang ||= /^it\b/i.test(navigator.language) ? 'it' : 'en'; this.t = makeT(() => o.lang); this.L = (l) => l[o.lang === 'en' ? 1 : 0]; this.state = 'title'; this.acc = 0; this.last = 0;
    this.engine = new Engine($('#stage'), { quality: this.pickQ(), fixed: q.get('q') || TEST }); this.lib = new Library('./'); this.view = new View(this.engine, this.lib, o); this.sound = new Sound(o); this.hud = new Hud(this.t); this.input = new Input($('#game'), o); this.input.onpause = () => this.pause(); this.input.onkind = () => this.tutor?.show(); $('#dodge').innerHTML = ICON.dodge;
    addEventListener('resize', () => this.engine.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'fight') this.pause(); this.sound.pause(true); } else this.sound.pause(this.state === 'paused'); }); const wake = () => this.sound.unlock(); addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); $('#close').onclick = () => this.shut(); addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('#sheet').hidden && !this.nosh) { e.stopPropagation(); this.shut(); } else if (!$('#talk').hidden && (e.code === 'Space' || e.code === 'Enter') && !e.repeat && document.activeElement?.closest?.('#choices') == null) { e.preventDefault(); this.tapTalk?.(); } }, true);
    this.words(); this.boot();
  }
  pickQ() { const o = this.opt.quality; if (q.get('q') in QUALITY) return q.get('q'); if (o !== 'auto') return o; const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 4; return c <= 2 || m <= 2 ? 'bassa' : matchMedia('(pointer: coarse)').matches ? 'media' : 'alta'; }
  words() { document.documentElement.lang = this.opt.lang; $('#sub').textContent = this.t('sub'); $('#note').textContent = this.t('note'); $('#home').textContent = this.t('home'); $('#skip').textContent = this.t('skip'); $('#close').setAttribute('aria-label', this.t('close')); $('#pause').setAttribute('aria-label', this.t('pause')); $('#wound').textContent = this.t('down'); document.body.classList.toggle('lefty', this.opt.lefty); }
  keep() { save(this.save); }
  async boot() {
    if (!this.engine.r.getContext().getParameter) return; await this.loading(async () => { await loadAtlas('./'); await this.scene(this.save.run ? this.save.run.place : 0, this.save.run?.zone || 0); }); this.title(); let prev = performance.now(); const loop = (now) => { requestAnimationFrame(loop); if (this.manual) return; const ms = now - prev; prev = now; if (ms < 250 && this.engine.adapt(ms) && this.opt.quality === 'auto') { const n = { alta: 'media', media: 'bassa' }[this.engine.qn]; if (n) { this.engine.setQuality(n); this.engine.ms = 16; } } this.frame(Math.min(.1, ms / 1000)); }; requestAnimationFrame(loop); globalThis.ready = true; this.worker();
  }
  async loading(fn) { const el = $('#load'); $('#loadtext').textContent = this.L(MINUTES[Math.floor(Math.random() * MINUTES.length)]); el.classList.remove('off'); for (;;) { try { await fn(); break; } catch (e) { console.error(e); await new Promise((ok) => { $('#loadtext').innerHTML = ''; const b = document.createElement('button'); b.className = 'btn main'; b.textContent = this.t('again'); b.onclick = ok; $('#loadtext').append(this.t('loadfail'), document.createElement('br'), document.createElement('br'), b); }); $('#loadtext').textContent = this.t('load'); } } el.classList.add('off'); }
  /** build a simulation of a place and show it */
  async scene(pi, zi) { const place = PLACES[pi]; if (this.view.place !== place) await this.view.load(place); this.fresh(zi); }
  fresh(zi) { const run = this.save.run || newRun(); const S = this.S = this.view.sim = new Sim({ place: PLACES[this.save.run?.place || 0].id, zone: zi, run: { ...run, depth: run.place }, seed: (Date.now() ^ zi * 7919) >>> 0, assist: this.opt.assist }); if (q.has('seme')) S.rng.s = +q.get('seme'); if (run.cap) { S.p.cap = Math.min(S.p.max, run.cap); S.p.hp = S.p.cap; } S.hold = true; this.due = null; this.view.reset(); for (const e of S.drain()) this.view.on(e, S); }

  // ------------------------------------------------------------------ frame
  frame(dt) {
    const S = this.S, v = this.view; if (this.state === 'fight') { if (this.due && (this.due.t -= dt) <= 0) { const f = this.due.fn; this.due = null; f(); if (this.state !== 'fight') return; } if (v.stop <= 0) { this.acc = Math.min(this.acc + dt, .1); if (Math.abs(dt - DT) < .0025) this.acc = Math.max(this.acc, DT); while (this.acc >= DT - 1e-6 && this.state === 'fight') { this.acc -= DT; this.tick(); } } this.save.run.t += dt; } else if (this.state === 'paused') return;
    else if (this.state === 'title') S.t += dt; v.frame(this.S, dt); if (this.state === 'fight') this.hud.update(this.S, dt, this.save.run.gold); this.sound.frame(dt, this.S, this.state);
  }
  tick(input) { const S = this.S; S.step(input || this.input.read((x, y) => this.ground(x, y))); this.tutor?.step(DT); for (const e of S.drain()) this.event(e); }
  ground(x, y) { const c = this.engine.cam, p = this.S.p, v = P0.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(c).sub(c.position); const k = (1.1 - c.position.y) / v.y; const X = c.position.x + v.x * k - p.x, Z = c.position.z + v.z * k - p.z; return Math.hypot(X, Z) > .3 ? Math.atan2(X, Z) : p.aim; }
  event(e) {
    const S = this.S, r = this.save.run, h = this.hud; this.view.on(e, S); this.sound.on(e, S); this.tutor?.on(e); if (e.type === 'cast' && e.prodigy) h.toast(this.t('prodigy'), 900, 'ame'); if (e.type === 'vision') h.toast(this.t('vision'), 800, 'ame'); if (e.type === 'jam') { h.toast(this.t('jam'), 1100, 'bad'); this.buzz(40); } if (e.type === 'ouch' && e.by !== 'caldaia') this.buzz(18); if (e.type === 'open') h.toast(this.t('open'), 1300);
    if (e.type === 'debt') { h.toast(this.t('debt'), 2200, 'ame'); } if (e.type === 'refuse') { r.refusals++; r.refusalsLeft = S.refusals; r.cap = S.p.cap; h.toast(this.t('refused'), 1400, 'big ame'); this.keep(); } if (e.type === 'dead') this.dead(); if (e.type === 'clear' && !e.last) { h.toast(this.t('cleared'), 1300); this.bank(); r.zone = Math.min(S.zi + 1, S.place.zones.length - 1); this.keep(); } if (e.type === 'zone') this.entered(); if (e.type === 'bossdown') { this.bank(); r.stage = 'after'; this.keep(); h.toast(this.t('won'), 2600, 'big'); this.later(TEST ? .3 : 3.4, () => this.after()); }
  }
  /** something that must happen after a moment of play, not after a moment of clock */
  later(s, fn) { this.due = { t: s, fn }; }
  bank() { this.save.run.gold += this.S.gold; this.S.gold = 0; }
  buzz(n) { if (!this.opt.calm) navigator.vibrate?.(n); }
  entered() { const S = this.S; if (S.zone.boss) { S.hold = true; this.talk(STORY[`${S.place.id}.boss`], () => { S.hold = false; this.fight(); }); } }

  // ------------------------------------------------------------------ story
  mode(s) { this.state = s; this.input.on = s === 'fight'; if (s !== 'fight') this.input.reset(); $('#hud').hidden = s !== 'fight'; $('#title').hidden = s !== 'title'; }
  fight() { this.mode('fight'); this.acc = 0; }
  begin(diff) { this.save.run = newRun(diff); this.keep(); this.loading(() => this.scene(0, 0)).then(() => this.talk(STORY.intro, () => this.play())); }
  play() { const r = this.save.run; r.stage = 'fight'; this.keep(); this.hud.start(this.S); this.hud.tip(''); this.tutor = null; this.S.hold = false; this.sound.scene(this.S.place.id); this.hud.toast(this.t(`place.${this.S.place.id}`), 2600, 'big'); this.fight(); if (!r.learned && r.place === 0 && this.S.zi === 0 && this.opt.hints) { this.tutor = new Tutor(this.S, this.hud, this.t, () => this.input.kind); this.tutor.onend = () => { r.learned = true; this.keep(); }; } if (this.S.zone.boss) this.entered(); }
  resume() { const r = this.save.run; if (r.stage === 'end') return this.finale(); if (r.stage === 'after') return this.loading(() => this.scene(r.place, r.zone)).then(() => this.after()); if (r.stage === 'hub') return this.hub(); this.loading(() => this.scene(r.place, r.zone)).then(() => (['intro', 'start'].includes(r.stage) && r.zone === 0 ? this.talk(STORY[r.stage === 'intro' ? 'intro' : `${PLACES[r.place].id}.start`], () => this.play()) : this.play())); }
  after() { const r = this.save.run; this.talk(STORY[`${PLACES[r.place].id}.end`], () => { if (r.place >= PLACES.length - 1) { r.stage = 'end'; this.keep(); return this.finale(); } if (r.place === 2 && r.choice.fuochisti === 'tieni') r.gold += 150; r.stage = 'hub'; r.zone = 0; r.refusalsLeft = null; r.cap = null; this.keep(); this.hub(); }); }
  finale() { const r = this.save.run, id = ENDINGS[r.choice.fine] ? r.choice.fine : 'si'; this.sound.scene('finale', id); this.talk(STORY[`fine.${id}`], () => this.ending(id)); }
  /** the last page: the ending, what became of the others, the tally, and a reminder that none of it happened */
  ending(id) {
    const r = this.save.run, e = ENDINGS[id], s = this.save, m = Math.floor(r.t / 60), p = (l) => `<p>${this.L(l)}</p>`; if (!s.ends.includes(id)) s.ends.push(id); s.best[r.diff] = Math.min(s.best[r.diff] || 1e9, Math.round(r.t)); this.keep(); this.mode('sheet');
    this.sheet(this.L(e.title), `<div class="ending">${e.text.map(p).join('')}${AFTERMATH.filter((l) => l[2](r)).map(p).join('')}<p class="stat">${this.t('stat', { t: `${m}:${String(Math.floor(r.t % 60)).padStart(2, '0')}`, d: r.deaths, n: r.refusals })}<br>${this.t('ends', { n: s.ends.length })}</p><p class="small">${this.t('note')}</p></div>`, [[this.t('totitle'), () => { s.run = null; this.keep(); this.loading(() => this.scene(0, 0)).then(() => this.title()); }, 'main']], true);
  }
  talk(lines, then) {
    const r = this.save.run; this.mode('talk'); const list = (lines || []).filter((l) => !l[3] || l[3](r)); const box = $('#talk'); box.hidden = false; let i = -1, typing = null; const end = () => { clearInterval(typing); box.hidden = true; this.tapTalk = null; then(); };
    const show = () => { i++; $('#choices').innerHTML = ''; const l = list[i]; if (!l) return end(); $('#skip').hidden = !!l.choice; if (l.choice) { for (const [v, it, en, more, cond] of l.of) { if (cond && !cond(r)) continue; const b = document.createElement('button'); b.className = 'btn'; b.dataset.v = v; b.textContent = this.L([it, en]); b.onclick = () => { r.choice[l.choice] = v; this.keep(); this.sound.ui('ok'); list.splice(i + 1, 0, ...more); show(); }; $('#choices').append(b); } return; } const [who, it, en] = l, s = this.L([it, en]); $('#who').textContent = this.L(WHO[who]); this.face(who); this.sound.ui('voice', who); let n = 0; clearInterval(typing); $('#line').innerHTML = '<span></span><span style="opacity:0"></span>'; const [a, b] = $('#line').children; b.textContent = s; typing = setInterval(() => { n = Math.min(s.length, n + 2); a.textContent = s.slice(0, n); b.textContent = s.slice(n); if (n >= s.length) { clearInterval(typing); typing = null; } }, 28); this.finish = () => { clearInterval(typing); typing = null; a.textContent = s; b.textContent = ''; }; };
    this.tapTalk = () => { if (list[i]?.choice) return; if (typing) this.finish(); else show(); }; box.onclick = (e) => { if (e.target.closest('button')) return; this.tapTalk?.(); }; $('#skip').onclick = () => { const k = list.findIndex((l, j) => j > i && l.choice); if (k < 0) end(); else { this.finish?.(); i = k - 1; show(); } }; show();
  }
  face(who) { const c = $('#face'), g = c.getContext('2d'); g.clearRect(0, 0, 256, 320); this.faces ||= {}; const im = (this.faces[who] ||= Object.assign(new Image(), { src: `assets/faces/${who}.webp` })); const d = () => { if ($('#who').textContent === this.L(WHO[who])) { g.clearRect(0, 0, 256, 320); g.drawImage(im, 0, 0, 256, 320); } }; if (im.complete && im.naturalWidth) d(); else im.onload = d; }
  dead() { const r = this.save.run; this.bank(); r.deaths++; r.refusalsLeft = null; r.cap = null; this.keep(); this.later(.7, () => { this.mode('sheet'); this.sheet(this.t('dead', { n: 41 + r.deaths }), `<p>${this.L(MINUTES[(r.deaths - 1) % MINUTES.length])}</p>`, [[this.t('deadbtn'), () => this.retry(), 'main'], [this.t('quit'), () => this.title()]], true); }); }
  retry() { this.hide(); this.fresh(this.S.zi); this.play(); }

  // ------------------------------------------------------------------ sheets
  title() { this.hide(); this.mode('title'); const m = $('#menu'), b = (k, fn, cls = '') => { const e = document.createElement('button'); e.textContent = this.t(k); e.className = cls; e.dataset.k = k; e.onclick = () => { this.sound.ui('ok'); fn(); }; m.append(e); }; m.innerHTML = ''; if (this.newer) b('update', () => this.newer.postMessage('update')); if (this.save.run) b('go', () => this.resume(), 'main'); b('fresh', () => (this.save.run ? this.sheet(this.t('fresh'), `<p>${this.t('sure')}</p>`, [[this.t('yes'), () => this.pickDiff()], [this.t('no'), () => this.shut()]]) : this.pickDiff()), this.save.run ? '' : 'main'); b('options', () => this.options()); b('how', () => this.how()); b('lang', () => { this.opt.lang = this.opt.lang === 'it' ? 'en' : 'it'; this.keep(); this.words(); this.title(); }); this.sound.scene('titolo'); }
  sheet(title, html, btns = [], locked = false) { this.nosh = locked; $('#sheettitle').textContent = title; $('#body').innerHTML = html; $('#close').hidden = locked; if (btns.length) { const d = document.createElement('div'); d.className = 'row'; for (const [s, fn, c = ''] of btns) { const b = document.createElement('button'); b.className = `btn ${c}`; b.textContent = s; b.onclick = () => { this.sound.ui('ok'); fn(); }; d.append(b); } $('#body').append(d); } $('#sheet').hidden = false; $('#body').scrollTop = 0; }
  hide() { $('#sheet').hidden = true; this.onshut = null; }
  shut() { const f = this.onshut; this.hide(); if (f) f(); else if (this.state === 'paused') this.unpause(); }
  pickDiff() { this.sheet(this.t('diff'), '', Object.keys(DIFF).map((d) => [this.t(`diff.${d}`), () => { this.hide(); this.begin(d); }, d === 'normale' ? 'main' : ''])); const row = $('#body .row'); row.style.display = 'grid'; [...row.children].forEach((b, i) => { b.dataset.d = Object.keys(DIFF)[i]; const s = document.createElement('small'); s.style.cssText = 'display:block;font-weight:400;font-size:15px;opacity:.85'; s.textContent = this.t(`diffd.${Object.keys(DIFF)[i]}`); b.append(s); }); }
  how() { this.sheet(this.t('how'), ['how1', 'how2', 'how3', 'how4', 'howk'].map((k) => `<p>${this.t(k)}</p>`).join('')); }
  pause() { if (this.state !== 'fight' || this.due) return; this.mode('paused'); this.sound.pause(true); this.menuPause(); }
  menuPause() { this.sheet(this.t('pause'), '', [[this.t('resume'), () => this.shut(), 'main'], [this.t('options'), () => { this.options(); this.onshut = () => { this.menuPause(); }; }], [this.t('how'), () => { this.how(); this.onshut = () => this.menuPause(); }], [this.t('retry'), () => { this.sound.pause(false); this.retry(); }], [this.t('quit'), () => { this.sound.pause(false); this.title(); }]]); }
  unpause() { this.sound.pause(false); this.fight(); }
  options() {
    const o = this.opt, r = (k) => `<label class="opt">${this.t(k)}<input type="range" min="0" max="1" step=".05" data-o="${k}" value="${o[k]}"></label>`, c = (k) => `<label class="opt">${this.t(k)}<input type="checkbox" data-o="${k}" ${o[k] ? 'checked' : ''}></label>`; this.sheet(this.t('options'), `<div class="row" id="qs"><span>${this.t('quality')}</span>${['auto', 'bassa', 'media', 'alta'].map((k) => `<button type="button" class="btn ${o.quality === k ? 'on' : ''}" data-q="${k}">${this.t(`q.${k}`)}</button>`).join('')}</div>${r('music')}${r('sound')}${r('assist')}${r('shake')}${c('calm')}${c('lefty')}${c('hints')}`);
    $('#body').oninput = (e) => { const k = e.target.dataset.o; if (!k) return; o[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; this.keep(); this.words(); this.sound.levels?.(); }; $('#qs').onclick = (e) => { const k = e.target.dataset.q; if (!k) return; o.quality = k; this.keep(); this.engine.setQuality(this.pickQ()); $('#qs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.q === k)); };
  }
  hub(tab = 'arms') {
    const r = this.save.run; this.mode('hub'); const list = { arms: Object.keys(WEAPONS), spells: Object.keys(SPELLS), body: Object.keys(BODY) }[tab], pre = { arms: 'arm', spells: 'spell', body: 'body' }[tab];
    const card = (id) => { const lv = r.up[id] || 0, c = price(r, id), eq = r.arms.includes(id) || r.spells.includes(id), free = tab === 'body' || unlocked(r, id); if (!free) return ''; return `<div class="card ${tab === 'spells' ? 'sp' : ''}"><i>${ICON[id] || ICON.cog}</i><div><strong>${this.t(`${pre}.${id}`)}</strong> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(maxUp(id) - lv)}</span><p>${this.t(`${pre}d.${id}`)}</p></div><div class="act">${tab === 'body' ? '' : `<button type="button" class="btn ${eq ? 'on' : ''}" data-e="${id}" ${eq ? 'disabled' : ''}>${this.t(eq ? 'taken' : 'take')}</button>`}<button type="button" class="btn" data-b="${id}" ${c == null || r.gold < c ? 'disabled' : ''}>${c == null ? this.t('full') : `${this.t('improve')} · ${c}`}</button></div></div>`; };
    this.sheet(`${this.t('hub')} · ${r.gold}`, `<p>${this.t('hubtext')}</p><div class="row" id="tabs">${['arms', 'spells', 'body'].map((k) => `<button type="button" class="btn ${k === tab ? 'on' : ''}" data-t="${k}">${this.t(k)}</button>`).join('')}</div>${list.map(card).join('')}<br>`, [[this.t('next', { p: this.t(`place.${PLACES[r.place + 1]?.id}`) }), () => this.leave(), 'main'], [this.t('quit'), () => this.title()]], true);
    $('#body').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const { t: tb, e: eq, b: up } = b.dataset; if (tb) return this.hub(tb); if (eq) equip(r, eq); else if (up) buy(r, up); else return; this.sound.ui('buy'); this.keep(); const y = $('#body').scrollTop; this.hub(tab); $('#body').scrollTop = y; };
  }
  leave() { if (this.state !== 'hub') return; const r = this.save.run; $('#body').onclick = null; this.hide(); this.mode('load'); r.place++; r.zone = 0; r.stage = 'start'; this.keep(); this.loading(() => this.scene(r.place, 0)).then(() => this.talk(STORY[`${PLACES[r.place].id}.start`], () => this.play())); }
  /** a new version is only offered from the title, never in the middle of a fight */
  worker() { if (!('serviceWorker' in navigator) || (TEST && !q.has('sw'))) return; const sw = navigator.serviceWorker, had = !!sw.controller; let gone = false; sw.addEventListener('controllerchange', () => { if (had && !gone) { gone = true; location.reload(); } }); sw.register('sw.js').then((r) => { const see = () => { if (r.waiting && had) { this.newer = r.waiting; if (this.state === 'title') this.title(); } }; see(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', see)); }).catch(() => {}); }
}
const P0 = new T.Vector3();
try { const g = new Game(); if (TEST) globalThis.ras = g; } catch (e) { console.error(e); $('#loadtext').textContent = makeT(() => (/^it/i.test(navigator.language) ? 'it' : 'en'))('nogl'); }
