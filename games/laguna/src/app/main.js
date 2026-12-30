// Puts simulation, picture, sound and interface together.
import { Sim, WRECK, NODES, nodeReady } from '../sim/sim.js';
import * as W from '../sim/world.js';
import * as Save from '../sim/save.js';
import { View } from '../render/view.js';
import { UI } from './ui.js';
import { Film } from './film.js';
import { Audio } from './audio.js';
import { t, l, setLang } from './i18n.js';
import { MATERIALS, OBJECTS } from '../data/items.js';
import { entry } from '../data/species.js';
import { PEOPLE, SIX } from '../data/people.js';
import { QUESTS } from '../data/quests.js';
import { FEASTS, POINTS as SPOTS } from '../data/feasts.js';
import { EVENTS } from '../data/events.js';
import { WORKS } from '../data/works.js';
import { LOOKS } from '../data/far.js';
import * as Backup from '../sim/backup.js';
import { ARCS } from '../data/story.js';

const $ = (s) => document.querySelector(s), SET = 'laguna.settings.v1', store = (() => { try { localStorage.setItem('laguna.t', '1'); localStorage.removeItem('laguna.t'); return localStorage; } catch { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), fake: 1 }; } })();
const q = new URLSearchParams(location.search);

class Game {
  constructor() {
    const d = { lang: (navigator.language || 'it').startsWith('it') ? 'it' : 'en', text: 0, music: 60, sound: 70, motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0, left: 0, quality: 0, coach: {} };
    try { this.set = { ...d, ...JSON.parse(store.getItem(SET)) }; } catch { this.set = d; }
    this.apply(); const old = Save.read(store); this.had = !!old;
    this.sim = new Sim(old?.seed || +q.get('seed') || (Math.random() * 1e9) | 0, old); if (!old) { const g = Save.oldGift(store); if (g) { Save.applyGift(this.sim, g); this.gift = 1; } }
    this.audio = new Audio(() => this.set); this.canvas = $('#c'); this.stick = null; this.queue = []; this.playing = false; this.last = 0;
    this.view = new View(this.canvas, this.sim, { calm: () => this.set.motion, onStep: (k) => this.audio.play(k) });
    this.ui = new UI(this); this.movie = new Film(); this.texts(); this.view.sky.onThunder = (d) => this.audio.thunder(d, this.sim.s.player.in);
  }
  apply() { setLang(this.set.lang); const r = document.documentElement; r.dataset.text = this.set.text; r.dataset.left = this.set.left; r.dataset.calm = this.set.motion; }
  setting(k, v) { this.set[k] = v; this.keepSet(); this.apply(); this.audio.volumes(); if (k === 'lang') { this.ui.labels(); this.texts(); } if (k === 'quality') this.quality(); }
  keepSet() { try { store.setItem(SET, JSON.stringify(this.set)); } catch { /* settings are not essential */ } }
  quality() { const Q = this.set.quality; this.view.o.fixedTier = !!Q; this.view.setTier(Q === 1 ? 0 : Q === 2 ? 3 : 2); }
  texts() { $('#t-sub').textContent = t('sub'); $('#t-go').textContent = t(this.had ? 'cont' : 'start'); $('#t-load span').textContent = t('loading'); $('#t-lang').textContent = this.set.lang === 'it' ? 'English' : 'Italiano'; $('#t-lang').lang = this.set.lang === 'it' ? 'en' : 'it'; $('#t-back').textContent = t('home'); const c = $('#t-copy'); c.hidden = this.had; c.textContent = t('copy.have'); }

  async boot() {
    let n = 0; const step = () => { n++; $('#t-load i').style.setProperty('--p', Math.min(1, n / 2)); };
    $('#t-lang').onclick = () => this.setting('lang', this.set.lang === 'it' ? 'en' : 'it');
    try { await this.view.start(step); } catch (e) { console.error(e); $('#t-load span').textContent = t('failed'); $('#t-load').classList.add('bad'); const b = $('#t-go'); b.hidden = false; b.textContent = t('retry'); b.onclick = () => location.reload(); return; }
    $('#t-copy').onclick = () => this.pickCopy((r) => { if (r.error || !this.swap(r.save)) $('#t-copy').textContent = t(`copy.${r.error || 'full'}`); });
    this.quality(); $('#title').classList.add('ready'); $('#t-load').hidden = true; const go = $('#t-go'); go.hidden = false; go.onclick = () => this.begin();
    if (this.opening()) this.movie.load(); // after the village, never before it
    this.input(); requestAnimationFrame((x) => { this.last = x; this.loop(x); });
    // the phone took the graphics away: keep the game safe, and start again if they do not come back
    let lost = 0; this.canvas.addEventListener('webglcontextlost', () => { this.save(); clearTimeout(lost); lost = setTimeout(() => { if (!document.hidden) location.reload(); else document.addEventListener('visibilitychange', () => location.reload(), { once: true }); }, 4000); }); this.canvas.addEventListener('webglcontextrestored', () => clearTimeout(lost));
    this.view.cine = { t: 0, dur: 1e9, get sh() { return innerWidth > innerHeight ? -0.2 : -0.07; }, keys: [[4, 5, 1.5, 24, 0.33, 0.35], [4, 5, 1.5, 24, 0.33, 0.36]] }; this.view.jump = true;
    this.view.rest().then(() => { this.full = true; }).catch(() => setTimeout(() => this.view.rest().catch(() => {}), 8000)); this.worker(); document.documentElement.dataset.ready = '1';
  }
  /** The film opens new games only, and not for those who asked for less motion or to save data. */
  opening() { return !this.had && !this.set.motion && !navigator.connection?.saveData; }
  async begin() { if (this.opening()) await this.film(); this.play(); }
  /** While it runs the game stands still: no picture, no music. */
  async film(again = false) { this.audio.unlock(); if (again) this.save(); this.audio.hush(true); this.filming = true; const seen = await this.movie.play({ sound: this.set.music + this.set.sound > 0, patience: again ? 20000 : 12000, shown: () => { $('#title').hidden = true; } }); this.filming = false; this.audio.hush(false); if (again && !seen) this.ui.toast(t('film.no')); }
  play() {
    if (this.playing) return;
    this.audio.unlock(); $('#title').classList.add('gone'); setTimeout(() => { $('#title').hidden = true; }, 700); this.view.cine = null; this.playing = true; this.ui.hud(true); this.sim.drain();
    if (this.gift) setTimeout(() => this.ui.toast(t('gift')), 1500); if (store.fake) this.ui.toast(t('saveFail')); this.save(); if (!this.set.coach.walk) this.coach('walk');
  }
  save() { if (!this.playing) return; const ok = Save.write(store, this.sim.save()); if (!ok && !this.warned) { this.warned = 1; this.ui.toast(t('saveFail')); } this.saved = performance.now(); }
  reset() { this.playing = false; store.removeItem(Save.KEY); store.removeItem(Save.SPARE); this.set.coach = {}; this.keepSet(); location.reload(); }
  /* ---------- a copy of the game ---------- */
  /** The share sheet on phones (Files, messages, mail); a plain download elsewhere. */
  async saveCopy() {
    const name = `mezzacqua-${t('day', { n: this.sim.s.day }).toLowerCase().replace(/\s+/g, '-')}.json`, file = new File([Backup.pack(this.sim.save())], name, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); this.ui.toast(t('copy.saved')); return; } catch (e) { if (e.name === 'AbortError') return; } }
    this.download(file); this.ui.toast(t('copy.saved'));
  }
  /** Lets the player choose a file and reads it. The current game is not touched here. */
  pickCopy(done) {
    this.file?.remove(); const i = this.file = document.createElement('input'); i.type = 'file'; i.id = 'copyfile'; i.accept = '.json,application/json,text/plain'; i.hidden = true; document.body.append(i);
    i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; let r; try { r = f.size > Backup.MAX ? { error: 'bad' } : Backup.open(await f.text()); } catch { r = { error: 'bad' }; } done(r); };
    i.click();
  }
  aside() { return Backup.aside(store); }
  /** From here on the page belongs to the other game: nothing may write the old one over it. */
  swap(save) { this.save(); const was = this.playing; this.playing = false; if (!Backup.swap(store, save)) { this.playing = was; return false; } location.reload(); return true; }
  coach(k) { if (this.set.coach[k] || this.coachK) return; this.coachK = k; this.coachT = 0; this.ui.coach(k); }
  learnt(k) { if (this.coachK === k) { this.coachK = null; this.ui.coach(null); } if (!this.set.coach[k]) { this.set.coach[k] = 1; this.keepSet(); } }

  /* ---------- frame ---------- */
  loop(now) {
    requestAnimationFrame((x) => this.loop(x)); const ms = now - this.last; this.last = now; if (this.filming) return; const dt = Math.min(0.05, ms / 1000), sim = this.sim, still = this.ui.busy || !!this.edit || !!this.view.photo || !!this.guests || !!this.view.cine || !this.playing;
    sim.input = still ? { x: 0, z: 0 } : this.dir(); if (still && this.ui.talk) { sim.path = null; const f = sim.folk[this.ui.talk]; if (f) { f.talking = 0.6; f.dir = Math.atan2(sim.s.player.x - f.x, sim.s.player.z - f.z); } }
    for (let i = 0; i < (this.fast || 1); i++) sim.tick(dt, !still); /* fast: only the browser test sets it */ if (!this.playing) sim.drain(); else this.events();
    const f = this.playing && !still ? sim.focus(this.keep) : null; this.view.focus = f; if (this.playing) { this.ui.frame(f); this.hints(f, dt); $('#hud').classList.toggle('quiet', !!this.ui.talk); }
    if (sim.act?.type === 'draw' && (this.pen = (this.pen || 0) - dt) < 0) { this.pen = 0.19; this.audio.play('pencil'); }
    if (this.edit) this.ghost(); this.view.render(dt); this.audio.update(sim, this.near()); if (this.playing && !still) this.view.adapt(ms); else this.view.frames.length = 0;
    if (this.playing && now - (this.saved || 0) > 20000) this.save();
  }
  near() { const p = this.sim.s.player; if (p.in) return 0; if ((this.nT = (this.nT || 0) - 1) < 0) { this.nT = 20; let n = 0; for (let i = 0; i < 8; i++) { const a = i * 0.785; if (this.sim.waterY > W.ground(p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5)) n++; } this.nV = n / 8; } return this.nV; }
  hints(f, dt) {
    const need = { act: 'talk', gather: 'gather', draw: 'draw' }[this.coachK]; if (need && f?.type !== need && this.sim.act?.type !== need) { this.coachK = null; this.ui.coach(null); return; }
    if (this.coachK) { this.coachT += dt; if (this.coachK === 'walk' && this.sim.s.player.speed > 1 && this.coachT > 1.2) this.learnt('walk'); else if (this.coachT > 9 && this.coachK !== 'walk') this.learnt(this.coachK); return; }
    if (f?.type === 'talk') this.coach('act'); else if (f?.type === 'gather') this.coach('gather'); else if (f?.type === 'draw') this.coach('draw'); else if (this.sim.boat) this.coach('boat');
  }
  target() {
    const s = this.sim.s, st = this.sim.step, f = (id) => this.sim.folkPlace(id); if (this.sim.feastFirst()) return this.sim.feastTarget(); if (this.sim.eventFirst()) return this.sim.eventTarget(); const q = this.sim.current() || (st === 'dopo' && !this.sim.s.works.on && !this.sim.visitNow() && this.sim.offered()[0]);
    if (q) return this.sim.questTarget(q); if (this.sim.visitNow()) return W.PLACES.casa; if (st === 'dopo') return this.sim.workTarget() || this.sim.tideTarget();
    return { arrivo: f('ettore'), perno: f('ide'), ruota: W.PLACES.ruota, relitto: WRECK, lettera: f('ide'), ide2: f('ide'), isola: W.PLACES.nives, patto: [-2.6, -6], festa: W.PLACES.piazza, bottiglie: this.leadTo() }[st] || null;
  }
  /** Nearest resident the story is waiting for. */
  leadTo() { const S = this.sim, p = S.s.player, L = SIX.filter((w) => ['new', 'ready'].includes(this.sim.lead(w)) && !this.sim.folk[w].hidden).map((w) => this.sim.folk[w]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (L[0]) return [L[0].x, L[0].z]; const w = SIX.find((k) => s0(k)); function s0(k) { const a = ARCS[k]; return a?.spot && S.s.arcs[k] === 1 && !S.s.flags[`spot_${a.spot}`] && (!a.bring || S.has(a.bring)); } return w ? [SPOTS[ARCS[w].spot].x, SPOTS[ARCS[w].spot].z] : null; }
  events() {
    const U = this.ui, A = this.audio, sim = this.sim, name = (w) => PEOPLE[w].name;
    const batch = sim.drain(), night = batch.some((e) => e.type === 'slept'), last = batch.filter((e) => e.type === 'bell').pop();
    for (const e of batch) {
      if (night && ((e.type === 'bell' && e !== last) || e.type === 'wish' || e.type === 'water')) continue;
      if (e.type === 'bell') { A.play('bell', e.phase); U.toast(t('bell', { x: t(`phases.${e.phase}`) })); this.save(); }
      else if (e.type === 'water') { this.view.wheelSpin += (e.to - e.from) * 3.4; A.play('gate'); }
      else if (e.type === 'got') { A.play('got', e.n); this.learnt('gather'); this.view.puff(e.x, W.ground(e.x, e.z) + 0.4, e.z, '#fff3cf', 7, 1.2, 0.22); this.view.icon(`g:${e.mat}`).then((i) => U.toast(t('got', { n: e.n, x: l(MATERIALS[e.mat]) }), i)); }
      else if (e.type === 'drew') { A.play('drew'); this.learnt('draw'); this.view.icon(e.sp, e.strokes).then((i) => U.toast(t(e.fresh ? 'drew' : e.better ? 'better' : 'again', { x: l(entry(e.sp)) }), i)); this.save(); }
      else if (e.type === 'drawing') U.toast(t('hold')); else if (e.type === 'fled') { A.play('flap'); U.toast(t('fled', { x: l(entry(e.sp)) })); } else if (e.type === 'cancel') U.toast(t('cancel')); else if (e.type === 'flee') A.play('flap');
      else if (e.type === 'wish') { this.queue.push(() => { A.play('knot'); U.toast(t('wish', { x: name(e.who) })); }); } else if (e.type === 'closer') this.queue.push(() => U.toast(t('closer', { x: name(e.who) })));
      else if (e.type === 'bottle') this.queue.push(() => { A.play('knot'); U.toast(t('bottleN', { n: e.n })); }); else if (e.type === 'learnt') { A.play('knot'); U.toast(t('learnt', { x: l(OBJECTS[e.k]) })); }
      else if (e.type === 'placed') { A.play('place'); this.save(); } else if (e.type === 'picked') A.play('place'); else if (e.type === 'undone') { A.play('tick'); U.toast(t('undone')); }
      else if (e.type === 'sit') U.toast(t('seated')); else if (e.type === 'door') { A.play('door'); this.save(); }
      else if (e.type === 'spot') { A.play(SPOTS[e.id].verb === 'light' ? 'drew' : 'place'); this.view.puff(e.x, Math.max(W.ground(e.x, e.z), sim.waterY) + 0.6, e.z, '#ffe2a0', 9, 1.2, 0.24); this.look(e.id); }
      else if (e.type === 'quest') this.quest(e); else if (e.type === 'choose') U.decide(e.who, e.quest); else if (e.type === 'hint') U.hint(e.who, e.quest, e.st).then(() => this.after());
      else if (e.type === 'dock') { if (e.fresh) U.toast(t('dockNew', { x: t(`docks.${e.id}`) })); else U.ferry(e.id); }
      else if (e.type === 'feast') { const x = l(FEASTS[e.id]); U.hudKey = ''; if (e.state === 'tick') this.queue.push(() => U.toast(`${x}: ${t('tick', { n: e.n, m: 3 })}`)); else if (e.state === 'end') { this.save(); if (e.first) this.queue.push(() => { A.play('knot'); U.toast(t('feast.gift', { x: l(OBJECTS[FEASTS[e.id].gift]) })); }); } else if (sim.feastToday() === e.id && (e.state === 'today' || sim.feastNow())) this.queue.push(() => { A.play(e.state === 'open' ? 'feast' : 'tick'); U.toast(t(`feast.${e.state}`, { x })); }); }
      else if (e.type === 'feastSay') U.speak(e.who, l(e)).then(() => this.after()); else if (e.type === 'note') { A.play('knot'); U.note(e.i, e.last).then(() => this.after()); }
      else if (e.type === 'tide') { U.hudKey = ''; if (e.state === 'new') { if (sim.s.tide === e.id) this.queue.push(() => U.toast(t('tide.fresh', { x: l(SPOTS[e.id]) }))); } else { A.play('knot'); U.toast(e.state === 'chest' ? t(e.from === 'market' ? 'event.market' : 'tide.chest', { x: Object.entries(e.got).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${n}`).join(', ') }) : t(`tide.${e.state}`)); this.save(); } }
      else if (e.type === 'event') this.happen(e, night);
      else if (e.type === 'bond') { const x = name(e.who); this.queue.push(() => { A.play('knot'); U.toast(e.keep ? t('bonds.keep', { x, y: l(OBJECTS[e.keep]) }) : t('bonds.got', { x, y: U.mats(e.got) })); }); this.save(); }
      else if (e.type === 'gift') { A.play('got', 1); U.hudKey = ''; this.save(); }
      else if (e.type === 'visit') { U.hudKey = ''; if (e.state === 'here') this.queue.push(() => { if (sim.visitNow() === e.who) { A.play('door'); U.toast(t('bonds.visit', { x: name(e.who) })); } }); else this.receive(e); }
      else if (e.type === 'work') this.work(e);
      else if (e.type === 'fifth') { if (e.at) this.view.ringBell(); if (!night) { A.play(e.at ? 'fifth' : 'faint'); U.toast(t(e.at ? `fifth.${e.at}` : 'fifthFaint')); } }
      else if (e.type === 'wheel') U.wheel(); else if (e.type === 'board') U.board(); else if (e.type === 'bed') U.sleepAsk(); else if (e.type === 'slept') { this.save(); U.summary(e.log, e.day); }
      else if (e.type === 'scene') { if (U.talk || this.scenes) (this.scenes ||= []).push(e); else this.scene(e); } else if (e.type === 'say') U.said(e.who, e.todo).then(() => this.after()); else if (e.type === 'line') { this.learnt('act'); U.line(e.who, e.i).then(() => this.after()); } else if (e.type === 'errand') { if (e.done) A.play('knot'); U.errand(e.who, e.e, e.done).then(() => this.after()); }
    }
    if (!U.busy && !this.view.photo && !this.view.cine && !this.guests && this.queue.length && performance.now() - (this.qT || 0) > 900) { this.qT = performance.now(); this.queue.shift()(); }
  }
  after() { this.save(); }
  /** Something happens by itself: announced, shown the first time as a short scene, then only named. After a night's sleep only what is still true is said. */
  happen(e, night) {
    const E = EVENTS[e.id], U = this.ui, sim = this.sim, A = this.audio, say = (p) => p[this.set.lang === 'en' ? 1 : 0], nar = (p) => U.run([{ w: 'tu', s: say(p) }], null, () => this.after()), still = () => sim.eventNow() === e.id; U.hudKey = '';
    const show = (f) => { if (this.set.motion || sim.s.player.in || this.edit || this.view.cine) return false; U.hud(false); f(() => U.hud(true)); return true; };
    if (e.state === 'warn') { if (E.warn) this.queue.push(() => { if (sim.s.ev?.id === e.id && !sim.s.ev.on) U.toast(say(E.warn)); }); }
    else if (e.state === 'on') this.queue.push(() => { if (!still()) return; A.play(`ev_${e.id}`); if (e.first && !this.edit) { show((back) => { this.view.cine = { t: 0, dur: 8.5, keys: E.cine, done: back }; }); nar(E.open); } this.queue.push(() => { if (still()) U.toast(l(E.do)); }); });
    else if (e.state === 'tick') { this.queue.push(() => U.toast(`${l(E)}: ${t('tick', { n: e.n, m: E.list.length })}`)); if (e.id === 'stelle' || e.id === 'gru') show((back) => this.view.lookUp(back)); }
    else if (e.state === 'done') { A.play('knot'); const f = () => nar(E.done); if (e.id === 'stelle' || e.id === 'gru') { if (!show((back) => this.view.lookUp(() => { back(); f(); }))) f(); } else this.queue.push(f); }
    else if (!night) this.queue.push(() => { U.toast(say(E.end)); if (sim.rainbow && sim.s.evs[e.id]?.n === 1) show((back) => this.view.lookUp(back, true)); });
    this.save();
  }
  /** The visit: in through the door together, a few words in the room, and you are left at home. */
  receive(e) {
    this.guests = true; this.save(); this.fade(() => {
      const sim = this.sim, p = sim.s.player; if (!p.in) sim.door(); p.x = -0.55; p.z = 0.9; if (!sim.free(p.x, p.z)) { p.x = 0; p.z = 1.9; }
      const spots = [[0.75, 0.75], [1.1, 0.3], [0.6, 1.5], [1.5, 1.2], [0.2, 0.2], [2, 0.4], [-1.6, 0.6], [1.2, 2.2]], [x, z] = spots.find(([a, b]) => Math.hypot(a - p.x, b - p.z) > 0.9 && sim.free(a, b)) || [0.75, 0.75];
      p.dir = Math.atan2(x - p.x, z - p.z); this.view.welcome(e.who, x, z, Math.atan2(p.x - x, p.z - z) * 0.6);
      const talk = e.again ? this.ui.line(e.who, e.i) : this.ui.scene(`v_${e.who}`, e.who); talk.then(() => { this.fade(() => { this.view.farewell(); this.guests = false; this.after(); }); });
    });
  }
  work(e) {
    const U = this.ui, A = this.audio, x = l(WORKS[e.id]); U.hudKey = '';
    if (e.state === 'start') { A.play('tick'); U.toast(t('works.start', { x })); }
    else if (e.state === 'put') U.toast(t('works.put', { y: U.mats(e.put) }));
    else if (e.state === 'full') this.queue.push(() => { A.play('knot'); U.toast(t('works.full', { x })); });
    else if (e.state === 'done') this.queue.push(() => { // seen where it stands, even from the bed
      A.play('feast'); U.toast(t('works.ready', { x })); if (this.set.motion || this.edit || this.view.cine) return; const [bx, bz, h] = WORKS[e.id].build, y = Math.max(W.ground(bx, bz), this.sim.waterY) + h * 0.45, d = 6 + h * 1.5, a = { molo: 0.7, burcio: 0.5, nave: 0.9, torre: 0.5, facciate: -0.6 }[e.id] || 0.35;
      U.hud(false); this.fade(() => { const V = this.view; if (V.village?.[e.id]) V.village[e.id].pop = 0; V.cine = { t: 0, dur: 6, out: 1, sh: 0.02, keys: [[bx, bz, y, d * 1.25, 0.42, a - 0.25], [bx, bz, y, d, 0.3, a + 0.2]], done: () => { V.jump = true; U.hud(true); } }; });
    });
    this.save();
  }
  /** A few places are worth a glance of their own while their words are read: the camera goes there and comes back. */
  look(k) { const c = LOOKS[k]; if (c && !this.set.motion && !this.view.cine && !this.edit && !this.sim.s.player.in) this.view.cine = { t: 0, dur: c.dur, keys: c.keys, sh: 0.1, done: () => {} }; }
  async scene(e) {
    this.learnt('act'); if (e.reveal && !this.set.motion) { this.ui.hud(false); this.view.reveal(() => { this.ui.hud(true); }); }
    if (e.end) { this.view.feast = 1; this.audio.play('fine'); if (!this.set.motion) this.view.lanterns(); }
    await this.ui.scene(e.id, e.who); this.view.feast = 0; if (e.id === 'ruotaPrima') this.coach('water'); if (e.id === 'lettera') this.coach('build'); this.after();
    const n = this.scenes?.shift(); if (n) this.scene(n); else this.scenes = null; // scenes that arrived together follow one another
  }
  quest(e) {
    if (e.id[0] === '@') return; const U = this.ui, x = l(QUESTS[e.id]), sub = !!QUESTS[e.id].sub; U.hudKey = '';
    if (e.state === 'sub') { this.queue.push(() => { if (this.sim.questOn(e.id)) U.toast(t('subNew', { x })); }); return; }
    if (e.state === 'step' && e.id === 'tempesta' && this.sim.s.q.tempesta.st === 2) this.queue.push(() => this.look('deriva'));
    if (e.state === 'start') this.queue.push(() => { this.audio.play('tick'); U.toast(t('questNew', { x })); });
    else if (e.state === 'end') this.queue.push(() => { this.audio.play('knot'); U.toast(t(sub ? 'subDone' : 'questDone', { x })); });
    else if (e.state === 'tick') { const n = this.sim.questOn(e.id) && this.sim.progress(e.id); if (n) this.queue.push(() => U.toast(`${x}: ${t('tick', { n: n[0], m: n[1] })}`)); }
    this.save();
  }
  sail(id) { this.audio.play('remo'); this.fade(() => { if (!this.sim.sail(id)) this.ui.toast(t('far')); this.save(); }); }
  speaking(who, cam) { if (who && this.view.cine?.feast) this.view.cine = null; if (cam !== undefined) { const f = cam && this.sim.folk[cam]; this.view.talkTo = f && !f.hidden && Math.hypot(f.x - this.sim.s.player.x, f.z - this.sim.s.player.z) < 9 ? cam : cam === null ? null : this.view.talkTo; } this.view.speaking = who; }
  act() { if (this.ui.busy || this.edit || this.view.photo || this.guests) return; if (this.sim.act) return; const f = this.sim.focus(); if (f) { this.keep = null; this.sim.use(f); } }
  turn(n) { if (!this.sim.turn(n)) return; this.learnt('water'); this.view.pose = null; if (this.sim.step !== 'relitto' || !this.view.cine) { if (!this.set.motion) this.view.wide = 5; } this.save(); }
  fade(f) { const e = $('#fade'); e.classList.add('on'); setTimeout(() => { f(); this.view.jump = true; setTimeout(() => e.classList.remove('on'), 120); }, this.set.motion ? 60 : 480); }
  wait() { this.fade(() => this.sim.wait()); }
  sleep() { this.fade(() => { this.sim.sleep(); }); }

  /* ---------- photo ---------- */
  /** Only the picture changes: neither the hour of the game nor its clock moves while you choose. */
  photo() { if (this.ui.busy || this.edit || this.view.cine || this.view.photo || this.guests || this.sim.act || !this.playing) return; this.sim.path = null; this.keys.clear(); this.stick = null; this.view.photoStart(); this.ui.hud(false); $('#toasts').hidden = true; if (this.coachK) this.ui.coach(null); this.bar(); }
  bar() { const p = this.sim.s.player; this.ui.photoBar(this.view.photo, { pose: !this.sim.boat && !p.sit, touch: matchMedia('(pointer: coarse)').matches }); }
  photoAct(a, h) {
    const f = this.view.photo; if (!f || this.shooting) return; if (a === 'h') { f.hour = h === '' ? null : +h; this.bar(); } else if (a === 'pose') { const L = [null, 'idle', 'react', 'talk', 'look']; f.pose = L[(L.indexOf(f.pose) + 1) % L.length]; this.bar(); }
    else if (a === 'shoot') this.shoot(); else if (a === 'end') { this.view.photoEnd(); this.ui.photoBar(null); this.ui.hud(true); $('#toasts').hidden = false; if (this.coachK) this.ui.coach(this.coachK); this.ui.hudKey = ''; $('#pic').focus({ preventScroll: true }); }
  }
  async shoot() {
    this.shooting = true; let b = null; try { b = await this.view.photoShoot(); } catch { /* said below */ } this.shooting = false; if (!b || !this.view.photo) { $('#toasts').hidden = false; this.ui.toast(t('photo.bad')); return; }
    this.audio.play('place'); if (!this.set.motion) { const e = $('#fade'); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 220); }
    const s = this.sim.s, file = new File([b], `mezzacqua-${t('day', { n: s.day }).toLowerCase().replace(/\s+/g, '-')}-${Date.now().toString(36).slice(-4)}.jpg`, { type: 'image/jpeg' }), url = URL.createObjectURL(b); this.ui.photoView(url, () => this.keepPhoto(file)); this.ui.onClose = () => URL.revokeObjectURL(url);
  }
  /** The file is ready before the tap: phones open the share sheet only straight from a finger. */
  async keepPhoto(file) {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); this.ui.close(); return; } catch (e) { if (e.name === 'AbortError') return; } }
    this.download(file); this.ui.close(); $('#toasts').hidden = false; this.ui.toast(t('photo.saved'));
  }
  download(file) { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); }

  /* ---------- building ---------- */
  build(k) { const p = this.sim.s.player, d = 1.8; let x = p.in ? 0 : p.x + Math.sin(p.dir) * d, z = p.in ? 0.2 : p.z + Math.cos(p.dir) * d; if (this.sim.canPlace(k, x, z, p.in)) { find: for (let r = 0.8; r < 7; r += 0.6) for (let a = 0; a < 12; a++) { const u = (p.in ? 0 : p.x) + Math.sin(a * 0.52) * r, v = (p.in ? 0 : p.z) + Math.cos(a * 0.52) * r; if (!this.sim.canPlace(k, u, v, p.in)) { x = u; z = v; break find; } } } this.edit = { k, x, z, r: 0 }; this.ui.hud(false); this.coach('build'); }
  arrange() { const p = this.sim.s.player; this.edit = { k: null, x: p.x, z: p.z, r: 0 }; this.ui.hud(false); }
  ghost() { const e = this.edit; this.view.edit = e; if (!e.k) { this.view.hideGhost(); this.view.hideId = 0; this.ui.editBar(e); return; } const key = `${e.k}${e.x.toFixed(2)}${e.z.toFixed(2)}${this.sim.undoStack.length}`; if (key !== this.gK) { this.gK = key; e.why = this.sim.canPlace(e.k, e.x, e.z, this.sim.s.player.in, e.id || 0); } this.view.hideId = e.id || 0; this.view.showGhost(e.k, e.x, e.z, e.r, !e.why); this.ui.editBar(e); }
  editAct(a) {
    const e = this.edit, sim = this.sim; if (!e) return;
    if (a === 'end') { if (e.id) { this.arrange(); return; } this.endEdit(); } else if (a === 'rot') e.r = (e.r + Math.PI / 4) % (Math.PI * 2); else if (a === 'undo') { sim.undo(); if (e.id) this.arrange(); this.gK = ''; }
    else if (a === 'store') { sim.pick(e.id); this.arrange(); } else if (a === 'ok') { this.learnt('build'); if (e.id) { if (sim.movePlaced(e.id, e.x, e.z, e.r)) this.arrange(); } else if (sim.place(e.k, e.x, e.z, e.r)) { if (sim.affordable(e.k)) { this.gK = ''; e.x += 1.2; } else this.endEdit(); } }
  }
  endEdit() { this.edit = null; this.view.edit = null; this.view.hideId = 0; this.gK = ''; this.view.hideGhost(); this.ui.editBar(null); this.ui.hud(true); this.save(); }

  /* ---------- input ---------- */
  dir() {
    const K = this.keys, k = (...n) => (n.some((c) => K.has(c)) ? 1 : 0); let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), z = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
    if (this.stick?.on) { x = this.stick.x; z = this.stick.y; } if (!x && !z) return { x: 0, z: 0 }; const a = this.view.cy || 0, c = Math.cos(a), s = Math.sin(a); return { x: x * c + z * s, z: z * c - x * s };
  }
  input() {
    const c = this.canvas, el = $('#stick'), R = 52; this.keys = new Set(); const pts = new Map(); let pinch = 0;
    c.addEventListener('pointerdown', (e) => {
      this.audio.unlock(); try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.view.cine && this.playing) { if (this.view.cine.done && this.view.cine.t > 1.5) { const d = this.view.cine.done; this.view.cine = null; d(); } return; }
      if (this.view.photo) { pinch = 0; return; }
      if (pts.size === 2) { this.stick = null; el.hidden = true; const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) * this.view.zoom; return; }
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, t: performance.now(), on: false }; if (this.edit) { this.stick.ex = this.edit.x; this.stick.ez = this.edit.z; this.stick.g = this.view.pick(e.clientX, e.clientY); }
    });
    c.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; if (this.view.photo) { // one finger turns, two come closer and move
        const o = pts.get(e.pointerId), V = this.view, two = pts.size === 2 && [...pts].find(([k]) => k !== e.pointerId)[1], dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.ui.busy) return; $('#photo').classList.add('used');
        if (two) { const a = Math.hypot(o[0] - two[0], o[1] - two[1]), b = Math.hypot(e.clientX - two[0], e.clientY - two[1]); if (a > 8 && b > 8) V.photo.dist *= a / b; V.photoPan(dx / 2, dy / 2); } else if (pts.size === 1) { if (e.shiftKey) V.photoPan(dx, dy); else V.photoDrag(dx, dy); } return; }
      pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; this.view.zoom = Math.max(0.7, Math.min(1.5, pinch / Math.hypot(a[0] - b[0], a[1] - b[1]))); return; }
      const s = this.stick; if (!s || s.id !== e.pointerId) return; let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const d = Math.hypot(dx, dy); if (!s.on && d < 9) return; s.on = true;
      if (this.edit) { s.x = s.y = 0; const g = this.view.pick(e.clientX, e.clientY); if (g && s.g && this.edit.k) { this.edit.x = Math.round((s.ex + g.x - s.g.x) * 10) / 10; this.edit.z = Math.round((s.ez + g.z - s.g.z) * 10) / 10; } return; }
      if (this.ui.busy) return; if (d > R * 1.35) { s.x0 += dx * (1 - R * 1.35 / d); s.y0 += dy * (1 - R * 1.35 / d); dx = e.clientX - s.x0; dy = e.clientY - s.y0; } const m = Math.min(1, d / R), h = Math.hypot(dx, dy) || 1; s.x = dx / h * m; s.y = dy / h * m; el.hidden = false; el.style.transform = `translate(${s.x0}px,${s.y0}px)`; el.firstElementChild.style.transform = `translate(${s.x * R}px,${s.y * R}px)`;
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; const s = this.stick; if (!s || s.id !== e.pointerId) return; this.stick = null; el.hidden = true; if (!s.on && e.type === 'pointerup' && performance.now() - s.t < 500) this.tap(e.clientX, e.clientY); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', (e) => e.preventDefault()); c.addEventListener('wheel', (e) => { if (this.view.photo) { this.view.photo.dist *= 1 + e.deltaY * 0.001; this.view.photoKeep(); return; } this.view.zoom = Math.max(0.7, Math.min(1.5, this.view.zoom + e.deltaY * 0.001)); }, { passive: true });
    addEventListener('keydown', (e) => {
      if (!this.playing || e.metaKey || e.ctrlKey || e.altKey) return; const U = this.ui; if (e.code === 'Escape') { if (this.view.photo && !U.panel) this.photoAct('end'); else if (this.edit) this.editAct('end'); else if (U.panel && !U.sticky) U.close(); return; }
      if (e.code === 'Tab' && U.panel) { const f = [...U.sheet.querySelectorAll('button:not([disabled]),a,input')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus(); } return; }
      if (U.busy) return; if (this.view.photo) { const V = this.view, m = { ArrowLeft: [14, 0], ArrowRight: [-14, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.code]; if (m) { if (e.shiftKey) V.photoPan(...m); else V.photoDrag(...m); e.preventDefault(); } else if (e.key === '+' || e.key === '-') { V.photo.dist *= e.key === '+' ? 0.92 : 1.08; V.photoKeep(); } else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.photoAct('shoot'); return; }
      if (this.edit) { if (e.code === 'KeyR') this.editAct('rot'); if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.editAct('ok'); const m = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.3], ArrowDown: [0, 0.3] }[e.code]; if (m && this.edit.k) { this.edit.x += m[0]; this.edit.z += m[1]; e.preventDefault(); } return; }
      this.audio.unlock(); this.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); if ((e.code === 'Space' || e.code === 'KeyE') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); this.act(); } const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (n !== undefined && this.sim.canCall() && this.sim.step !== 'ruota') this.turn(n); if (e.code === 'KeyF') { this.photo(); return; } if (e.code === 'KeyB') U.bag(); if (e.code === 'KeyQ') U.book(); if (e.code === 'KeyM') U.book('mappa');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.stick = null; el.hidden = true; });
    addEventListener('resize', () => this.view.resize()); addEventListener('pagehide', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.audio.ctx?.suspend?.(); } else { this.audio.ctx?.resume?.(); this.last = performance.now(); } });
    for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  tap(px, py) {
    if (!this.playing || this.ui.busy || this.view.photo || this.guests) return; const g = this.view.pick(px, py), sim = this.sim; if (!g) return;
    if (this.edit) { if (!this.edit.k) { const p = sim.s.player, o = sim.s.placed.filter((u) => !!u.in === !!p.in).map((u) => [Math.hypot(u.x - g.x, u.z - g.z), u]).sort((a, b) => a[0] - b[0])[0]; if (o && o[0] < 1.6) this.edit = { k: o[1].k, id: o[1].id, x: o[1].x, z: o[1].z, r: o[1].r }; this.gK = ''; } else { this.edit.x = Math.round(g.x * 10) / 10; this.edit.z = Math.round(g.z * 10) / 10; } return; }
    const hit = this.pickThing(px, py); if (hit) { this.keep = hit; if (sim.walkTo(hit.x, hit.z, hit)) return; }
    this.keep = null; if (!sim.walkTo(g.x, g.z)) this.ui.toast(t('far')); else this.view.puff(g.x, (sim.s.player.in ? 0 : Math.max(W.ground(g.x, g.z), sim.waterY)) + 0.1, g.z, '#fff', 3, 0.4, 0.14);
  }
  /** Residents, sluice, doors and things to gather can be tapped directly. */
  pickThing(px, py) {
    const sim = this.sim, L = [], add = (type, id, x, y, z, r = 38, extra = {}) => { const s = this.view.toScreen(x, y, z); if (s) { const d = Math.hypot(s[0] - px, s[1] - py); if (d < r) L.push([d, { type, id, x, z, ...extra }]); } };
    if (sim.s.player.in) { add('door', 'fuori', 0, 0.8, 2.6); add('bed', 'letto', -2.3, 0.5, -1.9, 60); return L.sort((a, b) => a[0] - b[0])[0]?.[1]; }
    for (const f of Object.values(sim.folk)) if (!f.hidden) add('talk', f.id, f.x, this.view.folkAt(f.id).y + 1.1, f.z, 44);
    add('wheel', 'ruota', W.PLACES.ruota[0], 2.4, W.PLACES.ruota[1] - 0.9, 60); add('board', 'lavagna', -2.6, 2, -6, 44); add('door', 'casa', W.PLACES.casa[0], 2.2, W.PLACES.casa[1] - 1, 44);
    for (const k of Object.keys(sim.spotsOpen())) if (sim.spotReady(k)) add('spot', k, SPOTS[k].x, Math.max(W.ground(SPOTS[k].x, SPOTS[k].z), sim.waterY) + 0.8, SPOTS[k].z, 46);
    if (sim.s.flags.posta) for (const d of W.DOCKS) if (sim.s.docks.includes(d.id)) add('dock', d.id, d.x, W.DECK_Y + 1.4, d.z, 34);
    for (const [id, m] of Object.entries(this.view.nodeMesh)) if (m.visible) add('gather', id, m.position.x, m.position.y + 0.3, m.position.z, 28);
    return L.sort((a, b) => a[0] - b[0])[0]?.[1];
  }

  /* ---------- offline ---------- */
  worker() {
    if (!('serviceWorker' in navigator) || q.has('nosw')) return; const nw = navigator.serviceWorker;
    nw.addEventListener('message', (e) => { if (e.data === 'laguna:offline') { this.offline = true; document.documentElement.dataset.offline = '1'; } });
    nw.register('./sw.js').then((r) => { const ask = () => (r.active || nw.controller)?.postMessage('laguna:fill'); if (r.active) ask(); else nw.ready.then(() => { setTimeout(() => nw.ready.then((x) => x.active.postMessage('laguna:fill')), 400); }); }).catch(() => {});
  }
}
/** Phones sometimes refuse the graphics for a moment, just after a reload: try again by itself twice, then with a button. */
try {
  const game = new Game(); globalThis.__laguna = Object.assign(game, { nodes: NODES, ready: nodeReady, spots: SPOTS, docks: W.DOCKS, key: Save.KEY }); game.boot().then(() => { try { sessionStorage.removeItem('laguna.again'); } catch { /* private */ } });
} catch (e) {
  let n = 9; try { n = +sessionStorage.getItem('laguna.again') || 0; sessionStorage.setItem('laguna.again', n + 1); } catch { /* private: straight to the button */ }
  if (n < 2) setTimeout(() => location.reload(), 700 * (n + 1));
  else { console.error(e); $('#t-load span').textContent = t('noGraphics'); $('#t-load').classList.add('bad'); const b = $('#t-go'); b.hidden = false; b.textContent = t('retry'); b.onclick = () => { try { sessionStorage.removeItem('laguna.again'); } catch { /* private */ } location.reload(); }; }
}
