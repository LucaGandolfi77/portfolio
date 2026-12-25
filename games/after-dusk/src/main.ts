import './styles.css';
import { Audio } from './audio/audio';
import { CALLS } from './content/calls';
import { CONTACTS } from './content/texts';
import { NIGHTS } from './content/nights';
import { awake, fetchPlaces, ios, pwa, VERSION } from './pwa';
import { newRun, STEP, World } from './sim/world';
import type { Input } from './sim/types';
import { close, hasOldSaves, load, runFor, store, type Settings } from './store';
import { Controls } from './ui/controls';
import { h, setLang, tr } from './ui/dom';
import { Hud } from './ui/hud';
import { Menus, type Host } from './ui/menus';
import { S } from './ui/strings';
import { View } from './view/view';
import type { Quality } from './view/stage';

type State = 'boot' | 'menu' | 'play' | 'pause' | 'end';
class Game implements Host {
  save = load(localStorage, navigator.language); old = hasOldSaves(localStorage); state: State = 'boot'; version = VERSION; install: null | (() => void) = null; update: null | (() => void) = null; offline: Host['offline'] = 'no';
  world: World | null = null; view!: View; audio = new Audio(); hud: Hud; menus: Menus; controls: Controls; private acc = 0; private last = 0; private prev = { x: 0, z: 0 }; private left = 0; private loading: Promise<void> | null = null; private app = document.getElementById('app')!; private stageEl = h('div', { class: 'stage' }); private zone = h('div', { class: 'zone' }); private nub = h('div', { class: 'nub' }, h('i')); private load = h('div', { class: 'load', role: 'status' }); private fpsE = h('div', { class: 'fps' }); private scene: World; private menuT = 0; private breathHeld = false; tier: Quality = 'medium';
  /** set by the automatic player in tests; it uses the same doors as the thumbs do */
  driver: null | ((w: World, dt: number) => Input) = null; speed = 1;

  constructor() {
    const acts = { use: () => this.world && this.state === 'play' && this.world.use(), release: () => this.world?.release(), torch: () => this.live((w) => { w.torch(); this.audio.play('click'); if (w.call && !w.call.land) this.hud.hint('call', S.hCall); }), phone: () => this.live(() => { this.hud.phone(!this.hud.phoneOpen); }), hang: () => this.live((w) => w.hang()), answer: () => this.live((w) => w.answer()), decline: () => this.live((w) => w.decline()), choose: (i: number) => this.live((w) => w.choose(i)), pause: () => (this.state === 'play' ? this.pause() : this.state === 'pause' && this.resume()), any: () => this.audio.unlock(), dial: (who: string) => this.live((w) => { this.hud.phone(false); w.dial(who); }), closePhone: () => this.hud.phone(false), crouch: () => { this.controls.crouch = !this.controls.crouch; }, breath: (on: boolean | 'toggle') => { if (this.save.settings.holdToggle) { if (on) this.controls.breathe = !this.controls.breathe; } else this.controls.breathe = !!on; } };
    this.hud = new Hud(acts as never); this.hud.voiceOf = (c) => (CALLS[c]?.name ? null : (CALLS[c]?.voice as never) ?? null); this.menus = new Menus(this); this.app.replaceChildren(this.stageEl, this.zone, this.hud.root, this.nub, this.menus.root, this.load, this.fpsE); this.controls = new Controls(this.zone, this.nub, acts as never); this.scene = this.backdrop();
  }
  private live(f: (w: World) => void): void { if (this.world && this.state === 'play' && !this.world.over) f(this.world); }
  unlock(): void { this.audio.unlock(); }
  persist(): void { store(localStorage, this.save); }
  apply(k?: keyof Settings): void {
    const s = this.save.settings; if (!k || k === 'lang') { setLang(s.lang); this.audio.lang = s.lang === 'it' ? 0 : 1; if (k) { const r = this.hud.root; r.querySelectorAll('.pad .b').forEach((b, i) => { const t = [S.use, S.breathe, S.torch, S.crouch, S.phone][i]; b.setAttribute('aria-label', tr(t)); b.lastElementChild!.textContent = tr(t); }); delete this.hud.bTorch.dataset.m; delete this.hud.bUse.dataset.l; } } const c = this.controls; c.sens = s.sens; c.invert = s.invert; c.left = s.left; c.toggle = s.holdToggle; this.hud.captions = s.captions; this.hud.hints = s.hints; this.audio.setMix({ master: s.master, music: s.music, voice: s.voice, soft: s.softSounds }); this.app.classList.toggle('left', s.left); this.app.style.setProperty('--size', String(s.size)); this.app.dataset.subs = s.subs; this.fpsE.hidden = !s.fps; if (this.view) Object.assign(this.view.stage.looks, { gamma: s.gamma, grain: s.grain, warp: s.warp, shake: s.shake, flash: s.flash ? 1 : 0 });
  }
  private pick(): Quality { const q = this.save.settings.quality; if (q !== 'auto') return q; const mob = matchMedia('(pointer: coarse)').matches, mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8, cores = navigator.hardwareConcurrency || 4; return mem <= 3 || cores <= 3 ? 'low' : mob ? 'medium' : 'high'; }
  async boot(): Promise<void> {
    this.apply(); this.load.textContent = `${tr(S.loading)}…`; this.load.classList.add('on'); pwa({ install: (g) => { this.install = g; this.refresh(); }, update: (g) => { this.update = g; this.refresh(); } }); if (ios()) this.install = () => this.menus.message(S.ios, S.back, () => this.menus.title());
    try { this.tier = this.pick(); this.view = new View(this.stageEl, this.tier); } catch { this.menus.message(S.nogl, S.again, () => location.reload()); this.load.classList.remove('on'); return; }
    const cv = this.view.stage.renderer.domElement; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.state === 'play') this.pause(); this.keep(); }); cv.addEventListener('webglcontextrestored', () => location.reload());
    this.view.names = (w) => { const r = w.phone.ring, c = w.call; if ((!r || r.land) && (!c || c.land)) return { name: '', sub: '' }; return { name: this.hud.name(w), sub: r ? tr(S.calls) : '' }; };
    for (;;) try { await this.view.init(); await this.view.goto('house'); break; } catch { this.load.classList.remove('on'); await new Promise<void>((r) => this.menus.message(S.fail, S.again, r)); this.load.classList.add('on'); }
    this.apply(); this.load.classList.remove('on'); this.state = 'menu'; if (this.save.ready) this.menus.title(); else this.menus.first(() => this.menus.title()); this.last = performance.now(); requestAnimationFrame(this.frame);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); }); addEventListener('pagehide', () => this.keep()); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.state === 'play' && !this.controls.touch && !this.driver) this.pause(); });
    void fetchPlaces((s) => { this.offline = s; this.refresh(); });
  }
  private refresh(): void { if (this.state === 'menu' && this.menus.root.classList.contains('title') && !this.menus.root.hidden) this.menus.title(); }
  /** the hallway behind the title: a lamp, the phone, and the far end of the corridor */
  private backdrop(): World { const w = new World(newRun('story'), 5); w.step(); for (const [k, l] of w.place.lamps) { l.on = k === 'hall'; l.level = l.on ? 1 : 0; } w.phone.ring = null; w.call = null; Object.assign(w.emma, { x: .15, z: 10.6, yaw: 0, eye: 1.5, lit: .6, panic: 6 }); return w; }

  play(n: number | null): void {
    const run = n === null && this.save.run ? this.save.run : runFor(this.save, n ?? 1); run.mode = this.save.settings.mode; this.begin(new World(run, 11 + run.night * 7 + (Date.now() % 997)));
  }
  begin(w: World): void {
    this.world = w; this.hud.reset(); this.view.still = false; this.menus.hide(); this.state = 'play'; this.controls.clear(); this.controls.crouch = false; this.controls.face(w.emma.yaw); this.controls.enabled = true; this.app.classList.add('playing'); this.prev = { x: w.emma.x, z: w.emma.z }; this.acc = 0; this.audio.unlock(); this.audio.music?.night(); this.audio.quiet(false); void awake(true); this.card(w); this.keep(); const L = this.save.settings.left; if (w.run.night === 1) { this.hud.hint('move', this.controls.touch ? (L ? S.hMoveL : S.hMove) : S.hMoveK); this.hud.hint('run', S.hRun); }
  }
  private card(w: World): void { const c = h('div', { class: 'card' }, h('small', {}, `${tr(S.night)} ${w.run.night}`), h('b', {}, tr(w.beatNo ? w.beat.card ?? NIGHTS[w.run.night - 1].title : NIGHTS[w.run.night - 1].title))); this.app.append(c); setTimeout(() => c.remove(), 4200); }
  keep(): void { const w = this.world; if (w && !w.over && (this.state === 'play' || this.state === 'pause')) { w.syncRun(); this.save.run = structuredClone(w.run); this.persist(); } }
  pause(): void { if (this.state !== 'play') return; this.state = 'pause'; this.controls.enabled = false; this.controls.clear(); this.world?.release(); this.keep(); this.audio.quiet(true); this.audio.stopBeds(); if (document.pointerLockElement) document.exitPointerLock(); this.hud.phone(false); this.menus.pause(); void awake(false); }
  resume(): void { if (!this.world) return; this.menus.hide(); this.state = 'play'; this.controls.enabled = true; this.audio.quiet(false); this.last = performance.now(); this.acc = 0; void awake(true); }
  restart(): void { if (!this.world) return; this.keep(); const r = this.save.run; if (r) this.begin(new World(r, Date.now() % 997)); }
  quit(): void { this.keep(); this.world = null; this.state = 'menu'; this.controls.enabled = false; this.app.classList.remove('playing'); this.audio.stopBeds(); this.audio.quiet(false); this.scene = this.backdrop(); this.audio.music?.night(); this.menus.title(); void awake(false); }

  private events(w: World): void {
    for (const e of w.drain()) {
      this.audio.on(e, w); this.hud.on(e, w); const buzz = (p: number | number[]) => { if (this.save.settings.haptics && 'vibrate' in navigator) navigator.vibrate(p); };
      switch (e.t) {
        case 'zone': this.controls.face(w.emma.yaw); this.prev = { x: w.emma.x, z: w.emma.z }; this.need(w); break; case 'beat': this.keep(); if (w.beat.card) this.card(w); break; case 'retry': this.controls.face(w.emma.yaw, 0); this.controls.crouch = false; this.prev = { x: w.emma.x, z: w.emma.z }; break;
        case 'sting': this.view.hit((e.v ?? .5) * 1.6); this.view.stage.strike((e.v ?? .5) * .5); buzz(60); break; case 'lost': this.view.hit(2); buzz([90, 60, 160]); break; case 'ring': if (!e.v) buzz([180, 90, 180]); break; case 'sfx': if (e.id === 'switch' || e.id === 'locked' || e.id === 'curtain') this.view.look = .35; break; case 'hold': if (e.id === 'torch') this.hud.hint('torch', S.hTorch); break; case 'tag': this.keep(); break;
        case 'dawn': this.finish(w); break; case 'ending': this.finish(w, e.id); break;
      }
    }
    if (w.emma.panic > 45) this.hud.hint('breath', S.hBreath);
  }
  private finish(w: World, end?: string): void {
    this.state = 'end'; this.controls.enabled = false; this.controls.clear(); if (document.pointerLockElement) document.exitPointerLock(); this.hud.reset(); close(this.save, w.run); this.persist(); const n = w.run.night; const all = Object.values(NIGHTS[n - 1].tags).flatMap((o) => Object.keys(o ?? {})), got = all.filter((t) => w.tags.has(t)).length;
    setTimeout(() => { this.app.classList.remove('playing'); this.world = null; if (end) this.menus.ending(end); else this.menus.dawn(n, [got, all.length], NIGHTS[n] ? () => this.play(n + 1) : null); }, 2600);
  }
  /** the next place: shown when it is here, never a frozen picture */
  private need(w: World): void { const id = w.place.id; if (this.view.shown === id) return; const p = (this.loading = this.view.goto(id).then(() => { if (this.loading === p) this.loading = null; this.load.classList.remove('on'); }, () => { this.load.classList.remove('on'); this.loading = null; this.pause(); this.menus.message(S.fail, S.again, () => { this.resume(); this.need(w); }); })); setTimeout(() => { if (this.loading === p) this.load.classList.add('on'); }, 600); }

  private frame = (now: number): void => {
    requestAnimationFrame(this.frame); const dt = Math.min(.1, Math.max(0, (now - this.last) / 1000)); this.last = now; if (document.hidden) return; const w = this.world;
    if (this.state === 'play' && w) {
      if (!this.loading) { this.acc += dt * this.speed; let n = 0; const cap = this.speed > 1 ? 40 : 6; while (this.acc >= STEP && n++ < cap) { const i = this.driver ? this.driver(w, STEP) : this.controls.read(n === 1 ? Math.min(dt, .05) : 0); this.prev = { x: w.emma.x, z: w.emma.z }; w.step(i); this.acc -= STEP; this.events(w); if (this.state !== 'play') break; } if (n >= cap) this.acc = 0; }
      if (this.controls.breathe && w.emma.faint > 0) this.controls.breathe = false; this.view.frame(w, this.prev, Math.min(1, this.acc / STEP), dt); this.hud.update(w, dt, 0); this.audio.update(w, dt);
    } else if (this.state === 'menu') { const s = this.scene; this.menuT += dt; s.emma.yaw = Math.sin(this.menuT * .11) * .05; s.emma.pitch = -.03 + Math.sin(this.menuT * .17) * .012; const l = s.place.lamp('hall'); l.level = .82 + .18 * Math.sin(this.menuT * 1.3) * Math.sin(this.menuT * .7); if (this.menuT % 31 > 29) l.level *= .35; this.view.still = true; this.view.frame(s, s.emma, 1, dt); }
    else if (w) { this.view.stage.hud.fade = this.state === 'end' ? Math.min(1, this.left += dt * .5) : 0; if (this.state === 'end') { this.view.stage.hud.fadeC.setRGB(.86, .80, .72).multiplyScalar(w.over === 'night' ? 1 : .4); this.view.stage.render(dt); } } if (this.state !== 'end') { this.left = 0; this.view.stage.hud.fadeC.setRGB(0, 0, 0); }
    if (!this.fpsE.hidden) this.fpsE.textContent = `${this.view.stage.rate.toFixed(0)} fps, ${this.view.stage.info.calls} draws, ${Math.round(this.view.stage.info.tris / 1000)}k`; void this.breathHeld;
  };
}
const game = new Game(); (window as unknown as { dusk: Game }).dusk = game; void game.boot(); void CONTACTS;
