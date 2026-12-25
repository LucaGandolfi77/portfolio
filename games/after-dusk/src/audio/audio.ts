/** All the sound of the night, made here: no samples, no downloads. Reads the world and its events. */
import type { Ev, World } from '../sim/world';
import type { T2, Voice } from '../sim/types';
import { Music } from './music';
import { speak } from './voices';

export interface Mix { master: number; music: number; voice: number; soft: boolean }
type Out = AudioNode;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Audio {
  ctx: AudioContext | null = null; mix: Mix = { master: .9, music: .7, voice: 1, soft: false }; lang: 0 | 1 = 0;
  private main!: GainNode; private duck!: GainNode; private sfx!: GainNode; private bed!: GainNode; private vox!: GainNode; private wet!: GainNode; private conv!: ConvolverNode; private muf!: BiquadFilterNode; private noiseB!: AudioBuffer; private brownB!: AudioBuffer; private crackB!: AudioBuffer; music!: Music;
  private beds: { stop(): void }[] = []; private bedId = ''; private verb = ''; private irs = new Map<string, AudioBuffer>(); private line: { g: GainNode; stop(): void } | null = null; private ringT = 0; private heart = 0; private breathT = 0; private breathIn = false; private shadeT = new Map<number, number>(); private held = new Map<number, { g: GainNode; p: PannerNode; stop(): void }>(); private usingS: { stop(): void } | null = null; private tick = 0; private hush = 0; private dead = 0; private ears = { x: 0, z: 0 };

  /** must be called from a tap */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch { /* older Safari */ }
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .2; lim.connect(c.destination);
    this.main = this.gain(this.mix.master, lim); this.muf = c.createBiquadFilter(); this.muf.type = 'lowpass'; this.muf.frequency.value = 18000; this.muf.connect(this.main); this.duck = this.gain(1, this.muf); this.sfx = this.gain(1, this.muf); this.bed = this.gain(.8, this.duck); this.vox = this.gain(this.mix.voice, this.main); this.conv = c.createConvolver(); this.wet = this.gain(.5, this.muf); this.conv.connect(this.wet);
    this.noiseB = this.noise(3, 0); this.brownB = this.noise(5, 1); this.crackB = this.noise(4, 2); this.music = new Music(c, this.main, this.conv, () => this.mix.music); void c.resume();
    const wake = () => { if (this.ctx && !document.hidden && this.ctx.state !== 'running') void this.ctx.resume(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else wake(); }); addEventListener('pointerdown', wake, { passive: true }); c.addEventListener('statechange', () => setTimeout(wake, 300));
  }
  setMix(m: Partial<Mix>): void { Object.assign(this.mix, m); if (!this.ctx) return; const t = this.ctx.currentTime; this.main.gain.setTargetAtTime(this.mix.master, t, .05); this.vox.gain.setTargetAtTime(this.mix.voice, t, .05); }
  private gain(v: number, to: Out): GainNode { const g = this.ctx!.createGain(); g.gain.value = v; g.connect(to); return g; }
  private noise(sec: number, kind: number): AudioBuffer { const c = this.ctx!, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 0) d[i] = w; else if (kind === 1) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = Math.random() < .0009 ? w * (Math.random() < .2 ? 1 : .35) : d[Math.max(0, i - 1)] * -.55; } if (kind === 1) for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } return b; }
  private ir(kind: string): AudioBuffer {
    let b = this.irs.get(kind); if (b) return b; const c = this.ctx!, [len, dec, lp] = ({ room: [.45, 5, .5], hall: [.9, 4.2, .42], tile: [.8, 3.6, .75], out: [1.6, 5.5, .16], woods: [1.3, 5, .2], big: [2.4, 3.2, .3], none: [.2, 7, .5] } as Record<string, number[]>)[kind] ?? [.5, 5, .5]; const n = Math.floor(c.sampleRate * len); b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * lp; d[i] = y * Math.pow(1 - i / n, dec) * (i < 90 ? i / 90 : 1); } if (kind === 'out') for (const e of [.11, .19, .31]) { const o = Math.floor(e * c.sampleRate); for (let i = 0; i < 300; i++) d[o + i] += (Math.random() - .5) * .5 * (1 - i / 300); } } this.irs.set(kind, b); return b;
  }

  // ---- bricks
  /** somewhere in the place, or in her head when x is missing */
  at(x?: number, z?: number, y = 1.2, ref = 1.6): { dry: Out; end: (t: number) => void } {
    const c = this.ctx!, g = this.gain(1, this.sfx), s = this.gain(.35, this.conv); if (x === undefined || z === undefined) { return { dry: this.split(g, s), end: (t) => setTimeout(() => { g.disconnect(); s.disconnect(); }, (t + 1) * 1000) }; }
    const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.15; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; p.connect(g); const far = Math.hypot(x - this.ears.x, z - this.ears.z); s.gain.value = .25 + Math.min(.7, far * .05); p.connect(s); return { dry: p, end: (t) => setTimeout(() => { p.disconnect(); g.disconnect(); s.disconnect(); }, (t + 1) * 1000) };
  }
  private split(a: Out, b: Out): Out { const g = this.ctx!.createGain(); g.connect(a); g.connect(b); return g; }
  hiss(to: Out, o: { d: number; g: number; f: number; f2?: number; q?: number; type?: BiquadFilterType; at?: number; a?: number; buf?: 'white' | 'brown' | 'crack' }): void {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = o.buf === 'brown' ? this.brownB : o.buf === 'crack' ? this.crackB : this.noiseB; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a ?? .003)); g.gain.exponentialRampToValueAtTime(.0004, t + o.d); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 2); s.stop(t + o.d + .02);
  }
  tone(to: Out, o: { f: number; f2?: number; d: number; g: number; type?: OscillatorType; at?: number; a?: number; hold?: boolean }): void {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), s = c.createOscillator(), g = c.createGain(); s.type = o.type ?? 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a ?? .004)); if (o.hold) { g.gain.setValueAtTime(o.g, t + o.d - .02); g.gain.linearRampToValueAtTime(0, t + o.d); } else g.gain.exponentialRampToValueAtTime(.0004, t + o.d); s.connect(g).connect(to); s.start(t); s.stop(t + o.d + .02);
  }
  creak(to: Out, d = .7, g = .12, f = 240): void { const c = this.ctx!, t = c.currentTime, s = c.createOscillator(), b = c.createBiquadFilter(), v = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(rnd(24, 34), t); s.frequency.linearRampToValueAtTime(rnd(46, 80), t + d * .6); s.frequency.linearRampToValueAtTime(rnd(28, 40), t + d); b.type = 'bandpass'; b.frequency.value = f * rnd(2.4, 4); b.Q.value = 7; l.frequency.value = rnd(5, 11); lg.gain.value = 9; l.connect(lg).connect(s.frequency); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + d * .25); v.gain.linearRampToValueAtTime(g * .5, t + d * .7); v.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(v).connect(to); s.start(t); l.start(t); s.stop(t + d); l.stop(t + d); }

  footstep(kind: string, v: number, x?: number, z?: number): void {
    if (!this.ctx) return; const o = this.at(x, z, .1), d = o.dry, k = v * rnd(.8, 1.15); o.end(.5);
    if (kind === 'wood') { this.tone(d, { f: rnd(92, 120), f2: 52, d: .11, g: .42 * k }); this.hiss(d, { f: rnd(700, 1000), d: .045, g: .16 * k, q: .8 }); if (Math.random() < .09) this.creak(d, rnd(.3, .6), .05 * k, 260); }
    else if (kind === 'carpet') { this.tone(d, { f: 80, f2: 48, d: .1, g: .28 * k }); this.hiss(d, { f: 480, d: .09, g: .09 * k, a: .012 }); }
    else if (kind === 'tile') { this.tone(d, { f: rnd(150, 180), f2: 90, d: .06, g: .22 * k }); this.hiss(d, { f: rnd(1900, 2500), d: .03, g: .2 * k, q: .9 }); }
    else if (kind === 'metal') { this.tone(d, { f: rnd(300, 340), d: .3, g: .07 * k, type: 'triangle' }); this.tone(d, { f: rnd(700, 760), d: .22, g: .05 * k }); this.hiss(d, { f: 1500, d: .05, g: .18 * k }); }
    else if (kind === 'leaves' || kind === 'grass') { for (let i = 0; i < (kind === 'leaves' ? 5 : 3); i++) this.hiss(d, { f: rnd(2200, 5200), d: rnd(.03, .09), g: rnd(.05, .13) * k * (kind === 'grass' ? .5 : 1), at: i * rnd(.012, .03), q: 1.2, a: .008 }); this.tone(d, { f: 70, f2: 44, d: .1, g: .24 * k }); }
    else if (kind === 'gravel') { for (let i = 0; i < 6; i++) this.hiss(d, { f: rnd(1400, 4200), d: rnd(.02, .05), g: rnd(.08, .17) * k, at: i * rnd(.008, .022), q: 2 }); }
    else { this.tone(d, { f: rnd(105, 130), f2: 60, d: .07, g: .3 * k }); this.hiss(d, { f: rnd(1100, 1700), d: .05, g: .17 * k, q: .7 }); this.hiss(d, { f: 3400, d: .05, g: .03 * k, at: .05 }); }
  }
  /** every named noise */
  play(id: string, x?: number, z?: number, v = 1): void {
    if (!this.ctx) return; const o = this.at(x, z), d = o.dry, H = (p: Parameters<Audio['hiss']>[1]) => this.hiss(d, { ...p, g: p.g * v }), T = (p: Parameters<Audio['tone']>[1]) => this.tone(d, { ...p, g: p.g * v }); let len = 1.5;
    switch (id) {
      case 'switch': H({ f: 2600, d: .02, g: .4 }); T({ f: 420, d: .03, g: .16, type: 'square' }); break;
      case 'lampon': H({ f: 3000, d: .02, g: .25 }); T({ f: 100, d: .5, g: .05, type: 'sawtooth' }); H({ f: 6000, d: .3, g: .03, at: .05 }); break;
      case 'pop': H({ f: 1800, d: .06, g: .8, q: .5 }); T({ f: 210, f2: 60, d: .12, g: .5 }); H({ f: 5200, d: .5, g: .06, at: .03 }); T({ f: 100, f2: 50, d: 1.1, g: .06, type: 'sawtooth' }); break;
      case 'curtain': for (let i = 0; i < 9; i++) H({ f: rnd(3200, 5200), d: .03, g: .1, at: i * .035, q: 5 }); H({ f: 900, f2: 1700, d: .42, g: .16, a: .1, q: .6 }); break;
      case 'cloth': H({ f: 1200, f2: 600, d: .35, g: .18, a: .06, q: .6 }); H({ f: 2400, d: .2, g: .07, at: .15, a: .04 }); break;
      case 'door': H({ f: 1500, d: .03, g: .3 }); T({ f: 260, d: .05, g: .15, type: 'triangle' }); this.creak(d, rnd(.5, .9), .11 * v, 230); break;
      case 'doorshut': this.creak(d, .35, .06 * v, 210); T({ f: 95, f2: 50, d: .2, g: .6, at: .32 }); H({ f: 900, d: .06, g: .3, at: .32 }); H({ f: 2400, d: .02, g: .2, at: .38 }); break;
      case 'dooropens': this.creak(d, 1.6, .16 * v, 190); len = 2.5; break;
      case 'locked': for (let i = 0; i < 3; i++) { H({ f: 1700, d: .03, g: .3, at: i * .09 }); T({ f: 190, d: .05, g: .16, at: i * .09, type: 'triangle' }); } break;
      case 'creak': this.creak(d, rnd(.8, 1.4), .17 * v, rnd(170, 300)); len = 2; break;
      case 'steps': for (let i = 0; i < 4; i++) { T({ f: rnd(70, 86), f2: 42, d: .16, g: .5, at: i * .78 }); H({ f: 420, d: .07, g: .1, at: i * .78 }); } len = 4; break;
      case 'knock': for (let i = 0; i < 3; i++) { T({ f: 170, f2: 90, d: .1, g: .6, at: i * .42 }); H({ f: 1100, d: .03, g: .3, at: i * .42 }); } len = 2; break;
      case 'pick': H({ f: 2200, d: .05, g: .16 }); T({ f: 340, d: .05, g: .08, type: 'triangle' }); break;
      case 'tag': H({ f: 3600, d: .12, g: .12, a: .02 }); T({ f: 1244.5, d: 1.6, g: .06 }); T({ f: 1864.7, d: 1.2, g: .025, at: .09 }); len = 3; break;
      case 'dial': [697, 770, 852, 770, 697, 941].forEach((f, i) => { T({ f, d: .08, g: .04, at: i * .13, hold: true }); T({ f: [1336, 1209, 1477, 1477, 1209, 1336][i], d: .08, g: .04, at: i * .13, hold: true }); }); T({ f: 425, d: .9, g: .05, at: 1.0, hold: true }); len = 3; break;
      case 'engaged': for (let i = 0; i < 4; i++) T({ f: 425, d: .22, g: .07, at: i * .45, hold: true }); len = 3; break;
      case 'nosignal': for (let i = 0; i < 3; i++) T({ f: [950, 1400, 1800][i], d: .28, g: .05, at: i * .3, hold: true }); break;
      case 'cut': H({ f: 2200, d: .3, g: .2, buf: 'crack', q: .5 }); for (let i = 0; i < 3; i++) T({ f: 425, d: .22, g: .06, at: .35 + i * .45, hold: true }); len = 3; break;
      case 'powerdown': T({ f: 118, f2: 24, d: 2.6, g: .42, type: 'sawtooth' }); T({ f: 60, f2: 20, d: 3, g: .5 }); H({ f: 700, f2: 90, d: 1.4, g: .3 }); len = 4; break;
      case 'powerup': H({ f: 1500, d: .05, g: .6 }); T({ f: 90, d: .1, g: .5 }); T({ f: 28, f2: 100, d: 1.1, g: .16, type: 'sawtooth' }); T({ f: 100, d: 1.6, g: .06, at: .9, type: 'sawtooth' }); len = 3; break;
      case 'lever': T({ f: 130, f2: 60, d: .2, g: .7 }); H({ f: 1300, d: .08, g: .6 }); T({ f: 520, d: .4, g: .08, type: 'triangle' }); break;
      case 'meow': { const c = this.ctx, t = c.currentTime, s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(520, t); s.frequency.linearRampToValueAtTime(760, t + .18); s.frequency.linearRampToValueAtTime(480, t + .6); b.type = 'bandpass'; b.Q.value = 3; b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(2100, t + .22); b.frequency.linearRampToValueAtTime(800, t + .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.14 * v, t + .08); g.gain.linearRampToValueAtTime(0, t + .62); s.connect(b).connect(g).connect(d); s.start(t); s.stop(t + .65); break; }
      case 'purr': for (let i = 0; i < 26; i++) H({ f: 160, d: .05, g: .25, at: i * .045, buf: 'brown', q: .7 }); len = 2; break;
      case 'alarm': for (let i = 0; i < 26; i++) { T({ f: 2130, d: .09, g: .13, at: i * .062, type: 'triangle' }); T({ f: 3180, d: .07, g: .07, at: i * .062 }); } len = 3; break;
      case 'wind_up': for (let i = 0; i < 9; i++) H({ f: rnd(2600, 3400), d: .025, g: .2, at: i * .07, q: 3 }); break;
      case 'chime': [523.3, 415.3, 466.2, 311.1].forEach((f, i) => { T({ f, d: 2.4, g: .13, at: i * .62 }); T({ f: f * 2.76, d: 1, g: .03, at: i * .62 }); }); len = 6; break;
      case 'bong': T({ f: 196, d: 3.4, g: .34 }); T({ f: 311, d: 2.6, g: .14 }); T({ f: 541, d: 1.2, g: .07 }); H({ f: 1500, d: .03, g: .2 }); len = 5; break;
      case 'match': H({ f: 4200, f2: 1800, d: .5, g: .3, a: .02, q: .6 }); H({ f: 900, d: 1.1, g: .06, at: .3, a: .2 }); len = 2; break;
      case 'branch': for (let i = 0; i < 3; i++) H({ f: rnd(1300, 2600), d: .04, g: .5, at: i * rnd(.02, .05), q: 1.5 }); T({ f: 180, f2: 80, d: .08, g: .3 }); break;
      case 'plug': H({ f: 2000, d: .03, g: .4 }); T({ f: 700, d: .05, g: .1, type: 'triangle' }); H({ f: 1500, d: .35, g: .1, buf: 'crack', at: .04 }); break;
      case 'relay': for (let i = 0; i < 7; i++) H({ f: rnd(1700, 2900), d: .014, g: rnd(.1, .35), at: i * rnd(.04, .11), q: 3 }); break;
      case 'paper': H({ f: 3000, d: .16, g: .13, a: .03 }); H({ f: 4400, d: .1, g: .1, at: .14, a: .02 }); break;
      case 'click': H({ f: 1900, d: .015, g: .22, q: 2 }); break;
      case 'handset': H({ f: 900, d: .05, g: .4 }); T({ f: 230, d: .07, g: .2, type: 'triangle' }); H({ f: 1700, d: .03, g: .2, at: .07 }); break;
      case 'ding': T({ f: 1180, d: .9, g: .06 }); T({ f: 2960, d: .5, g: .02 }); break;
      case 'breathout': H({ f: 700, f2: 380, d: 1.7, g: .2, a: .4, q: .8 }); len = 2.5; break;
      case 'thud': T({ f: 62, f2: 32, d: .5, g: .8 }); H({ f: 300, d: .15, g: .3 }); break;
      case 'glass': for (let i = 0; i < 7; i++) T({ f: rnd(2400, 6200), d: rnd(.1, .5), g: .05, at: i * rnd(.01, .06) }); H({ f: 5000, d: .15, g: .3 }); break;
      default: H({ f: 1500, d: .04, g: .12 });
    }
    o.end(len);
  }
  sting(v: number): void {
    if (!this.ctx) return; const k = v * (this.mix.soft ? .28 : 1), o = this.at(), d = o.dry; this.hush = 1.4; this.tone(d, { f: 48, f2: 27, d: 2.8, g: .8 * k, a: this.mix.soft ? .3 : .02 }); for (const f of [233, 247, 370, 392.5, 554]) this.tone(d, { f: f * rnd(.995, 1.005), f2: f * .94, d: 2.6, g: .055 * k, type: 'sawtooth', a: this.mix.soft ? .7 : .05 }); this.hiss(d, { f: 2400, f2: 500, d: 1.4, g: .12 * k, a: this.mix.soft ? .4 : .01, q: .7 }); o.end(4);
  }

  // ---- the telephone
  private openLine(land: boolean, clean: boolean): void {
    this.closeLine(); if (clean) return; const c = this.ctx!, g = this.gain(0, this.vox), s = c.createBufferSource(), f = c.createBiquadFilter(), k = c.createBufferSource(), kg = this.gain(land ? .5 : .16, g); s.buffer = this.noiseB; s.loop = true; f.type = 'bandpass'; f.frequency.value = land ? 1300 : 1900; f.Q.value = .5; s.connect(f).connect(g); k.buffer = this.crackB; k.loop = true; k.connect(kg); s.start(); k.start(); g.gain.linearRampToValueAtTime(land ? .035 : .022, c.currentTime + .4); this.line = { g, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { s.stop(); k.stop(); g.disconnect(); }, 400); } };
  }
  private closeLine(): void { this.line?.stop(); this.line = null; }
  say(who: Voice, text: T2, land: boolean): void { if (!this.ctx) return; this.music.duck(1.2); speak(this.ctx, this.vox, who, text[this.lang], land); }

  on(e: Ev, w: World): void {
    if (!this.ctx) return;
    switch (e.t) {
      case 'step': this.footstep(e.id!, e.v ?? .5); break;
      case 'sfx': this.play(e.id!, e.x, e.z, e.v ?? 1); break;
      case 'say': if (e.who !== 'emma') this.say(e.who!, e.text!, !!w.call?.land); break;
      case 'call': this.play(w.call?.land ? 'handset' : 'pick'); this.openLine(!!w.call?.land, e.who === 'false'); this.music.warm = e.who === 'sophie' || e.who === 'mum' || e.who === 'child' ? 1 : e.who === 'operator' ? .5 : 0; break;
      case 'hang': this.closeLine(); this.play(e.v ? 'pick' : 'click'); this.music.warm = 0; break;
      case 'sting': this.sting(e.v ?? .6); break;
      case 'shade': if (e.id !== 'extension') this.hush = 2.4; break;
      case 'cry': this.play(e.id === 'spill' ? 'cut' : 'relay', e.x, e.z, 1.3); break;
      case 'cue': { const n = w.place.def.env.outdoor ? (w.place.id === 'woods' ? ['branch', 'branch', 'steps', 'creak'] : ['steps', 'click', 'creak', 'branch']) : w.place.id === 'exchange' ? ['relay', 'steps', 'click', 'ding'] : ['creak', 'steps', 'creak', 'click', 'cloth']; this.play(n[Math.floor(Math.random() * n.length)], e.x, e.z, .5 + .5 * (e.v ?? 0)); break; }
      case 'lost': this.dead = 3.2; this.sting(.9); this.muf.frequency.setTargetAtTime(240, this.ctx.currentTime, .15); this.deadTone(); break;
      case 'retry': this.muf.frequency.setTargetAtTime(18000, this.ctx.currentTime, .6); break;
      case 'using': this.usingS?.stop(); this.usingS = this.loopHiss(700, .06); break;
      case 'unuse': this.usingS?.stop(); this.usingS = null; break;
      case 'tag': this.play('tag'); break;
      case 'calm': this.play('breathout', undefined, undefined, .7); break;
      case 'faint': this.play('thud'); break;
      case 'release': this.music.release(); break;
      case 'dawn': case 'ending': this.closeLine(); this.stopBeds(); this.music.dawn(); break;
      case 'zone': this.muf.frequency.setTargetAtTime(18000, this.ctx.currentTime, .3); break;
    }
  }
  private deadTone(): void { const o = this.at(); this.tone(o.dry, { f: 425, d: 3, g: .07, at: .5, hold: true }); o.end(4); }
  private loopHiss(f: number, g: number): { stop(): void } { const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), v = this.gain(g, this.sfx); s.buffer = this.noiseB; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4; s.connect(b).connect(v); s.start(); return { stop: () => { v.gain.setTargetAtTime(0, c.currentTime, .04); setTimeout(() => { s.stop(); v.disconnect(); }, 250); } }; }

  // ---- places
  stopBeds(): void { this.beds.forEach((b) => b.stop()); this.beds = []; this.bedId = ''; this.held.forEach((h) => h.stop()); this.held.clear(); this.usingS?.stop(); this.usingS = null; }
  private startBeds(w: World): void {
    const id = `${w.place.id}:${w.run.night}`; if (id === this.bedId) return; this.stopBeds(); this.bedId = id; const c = this.ctx!;
    const wind = (g: number, f: number, sp: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = this.gain(0, this.bed), l = c.createOscillator(), lg = c.createGain(), l2 = c.createOscillator(), g2 = c.createGain(); s.buffer = this.brownB; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.1; l.frequency.value = sp; lg.gain.value = f * .45; l.connect(lg).connect(b.frequency); l2.frequency.value = sp * .37; g2.gain.value = g * .5; l2.connect(g2).connect(v.gain); s.connect(b).connect(v); v.gain.setTargetAtTime(g, c.currentTime, 1.2); s.start(); l.start(); l2.start(); this.beds.push({ stop: () => { v.gain.cancelScheduledValues(0); v.gain.setTargetAtTime(0, c.currentTime, .3); setTimeout(() => { s.stop(); l.stop(); l2.stop(); v.disconnect(); }, 1500); } }); };
    const hum = (f: number, g: number, x: number, z: number, type: OscillatorType = 'sawtooth') => { const s = c.createOscillator(), b = c.createBiquadFilter(), v = this.gain(g, this.bed), p = c.createPanner(); s.type = type; s.frequency.value = f; b.type = 'lowpass'; b.frequency.value = f * 5; p.panningModel = 'equalpower'; p.refDistance = 1.2; p.rolloffFactor = 1.6; p.positionX.value = x; p.positionY.value = 1; p.positionZ.value = z; s.connect(b).connect(p).connect(v); s.start(); this.beds.push({ stop: () => { s.stop(); v.disconnect(); } }); };
    const rain = (g: number, lp: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = this.gain(0, this.bed); s.buffer = this.noiseB; s.loop = true; b.type = 'lowpass'; b.frequency.value = lp; s.connect(b).connect(v); v.gain.setTargetAtTime(g, c.currentTime, .8); s.start(); this.beds.push({ stop: () => { v.gain.setTargetAtTime(0, c.currentTime, .3); setTimeout(() => { s.stop(); v.disconnect(); }, 1200); } }); };
    const z = w.place.id; if (z === 'house') { wind(.16, 210, .07); hum(50, .05, -5.6, 5.95); if (w.rain) rain(.035 * w.rain, 1100); } else if (z === 'street') { wind(.42, 330, .09); wind(.12, 900, .17); if (w.rain) rain(.12 * w.rain, 7000); hum(100, .035, 80.2, -5.4); } else if (z === 'orsi') { wind(.08, 200, .06); if (w.rain) rain(.03 * w.rain, 900); } else if (z === 'woods') { wind(.6, 420, .08); wind(.25, 1500, .13); if (w.rain) rain(.09 * w.rain, 4200); } else { wind(.1, 150, .05); hum(50, .07, 0, 0); hum(100, .03, 0, 0); }
    const v = w.place.def.env.outdoor ? (z === 'woods' ? 'woods' : 'out') : z === 'exchange' ? 'big' : 'hall'; if (v !== this.verb) { this.verb = v; this.conv.buffer = this.ir(v); }
  }

  update(w: World, dt: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime, e = w.emma, L = c.listener; this.ears = { x: e.x, z: e.z }; if (!w.over) this.startBeds(w); const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    if (L.positionX) { L.positionX.setTargetAtTime(e.x, t, .02); L.positionY.setTargetAtTime(e.eye, t, .02); L.positionZ.setTargetAtTime(e.z, t, .02); L.forwardX.setTargetAtTime(fx, t, .02); L.forwardZ.setTargetAtTime(fz, t, .02); L.upY.value = 1; } else { L.setPosition(e.x, e.eye, e.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    if (this.dead > 0) { this.dead -= dt; return; } const pan = e.panic / 100, near = w.shades.reduce((m, s) => Math.max(m, 1 - s.near / 12), 0);
    // the place holds its breath just before something happens
    this.hush = Math.max(0, this.hush - dt); const ext = w.shades.some((s) => s.kind === 'extension'); this.duck.gain.setTargetAtTime(this.hush > 0 || ext ? .12 : 1 - .45 * Math.max(0, near), t, .35); if (this.line && w.call && !w.call.land) this.line.g.gain.setTargetAtTime(.02 + (1 - w.phone.signal) * .09, t, .1);
    this.music.update(w.over ? 0 : Math.min(1, w.director.tension * 1.25), pan, near, dt);
    // ringing
    const r = w.phone.ring; if (r) { this.ringT -= dt; if (this.ringT <= 0) { if (r.land) { const s = w.spot('landline'), o = this.at(s[0], s[2], 1, 3); for (let b = 0; b < 2; b++) for (let i = 0; i < 9; i++) { this.tone(o.dry, { f: i % 2 ? 1330 : 1120, d: .16, g: .17, at: b * .62 + i * .046 }); this.tone(o.dry, { f: i % 2 ? 3480 : 2950, d: .08, g: .05, at: b * .62 + i * .046 }); } o.end(3); this.ringT = 3; } else { const o = this.at(); [659.3, 987.8, 784, 987.8, 659.3, 1174.7].forEach((f, i) => { this.tone(o.dry, { f, d: .34, g: .055, at: i * .17, type: 'triangle' }); this.tone(o.dry, { f: 150, d: .13, g: .10, at: i * .17, type: 'square', hold: true }); }); o.end(2); this.ringT = 2.4; } } } else this.ringT = 0;
    // heart and breath
    if (pan > .38) { this.heart -= dt; if (this.heart <= 0) { this.heart = 60 / (62 + pan * 72); const o = this.at(), g = (pan - .3) * .75; this.tone(o.dry, { f: 58, f2: 36, d: .16, g }); this.tone(o.dry, { f: 50, f2: 32, d: .18, g: g * .7, at: .19 + (1 - pan) * .08 }); o.end(1); } }
    this.breathT -= dt; if (this.breathT <= 0) { this.breathIn = !this.breathIn; const slow = e.breathing, T = slow ? (this.breathIn ? 2.9 : 3.6) : (1.9 - pan * 1.45) * (this.breathIn ? .85 : 1.1); this.breathT = T; const g = slow ? .11 : e.hidden ? .03 + pan * .05 : Math.max(0, pan - .12) * .19 + (e.run ? .06 : 0); if (g > .005) { const o = this.at(); this.hiss(o.dry, { f: this.breathIn ? 1500 : 850, f2: this.breathIn ? 2300 : 480, d: T * .9, g, a: T * .4, q: 1.3 }); this.hiss(o.dry, { f: this.breathIn ? 3300 : 2300, d: T * .8, g: g * .4, a: T * .35, q: 2 }); o.end(T); } }
    // what each of the unanswered sounds like
    for (const s of w.shades) {
      if (s.kind === 'extension') continue; let n = (this.shadeT.get(s.id) ?? .4) - dt;
      if (s.kind === 'waiting') { let h = this.held.get(s.id); if (!h) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1.5; p.rolloffFactor = 1.1; const g = this.gain(0, this.sfx), a = c.createOscillator(), b = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(); a.frequency.value = 425; b.frequency.value = 427.3; a.type = b.type = 'triangle'; l.frequency.value = .9; lg.gain.value = .35; f.type = 'bandpass'; f.frequency.value = 640; f.Q.value = 1.6; const m = c.createGain(); m.gain.value = .5; l.connect(lg).connect(m.gain); a.connect(f); b.connect(f); f.connect(m).connect(p).connect(g); a.start(); b.start(); l.start(); h = { g, p, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, .3); setTimeout(() => { a.stop(); b.stop(); l.stop(); g.disconnect(); }, 1500); } }; this.held.set(s.id, h); } h.p.positionX.setTargetAtTime(s.x, t, .05); h.p.positionY.value = 1.8; h.p.positionZ.setTargetAtTime(s.z, t, .05); h.g.gain.setTargetAtTime(.05 + Math.min(1, s.seen) * .26, t, .25); }
      else if (n <= 0) { if (s.kind === 'receiver') { const k = 3 + Math.floor(Math.random() * 7), o = this.at(s.x, s.z, 1.5, 1.8); for (let i = 0; i < k; i++) { this.hiss(o.dry, { f: 2100, d: .016, g: .5, at: i * .1, q: 3 }); this.tone(o.dry, { f: 310, d: .02, g: .16, at: i * .1, type: 'square' }); } this.hiss(o.dry, { f: 900, f2: 1500, d: .35, g: .08, at: k * .1 + .06, a: .1 }); o.end(2); n = s.mode === 'hunt' ? .55 : rnd(1.5, 2.8); } else { const o = this.at(s.x, s.z, .1, 1.6); this.hiss(o.dry, { f: rnd(1200, 2600), d: rnd(.2, .5), g: .4, buf: 'crack', q: .6 }); this.hiss(o.dry, { f: rnd(400, 900), d: .35, g: .16, a: .08, q: 1.4 }); o.end(1); n = rnd(.3, .8); } }
      this.shadeT.set(s.id, n);
    }
    for (const [k, h] of this.held) if (!w.shades.some((s) => s.id === k)) { h.stop(); this.held.delete(k); }
    // clocks
    this.tick -= dt; if (this.tick <= 0) { this.tick = 1; if (w.place.id === 'house' && !this.hush) { const o = this.at(-2.6, 11.6, 1.8, 1); this.hiss(o.dry, { f: 2900, d: .012, g: .10, q: 4 }); o.end(.3); } else if (w.place.id === 'orsi' && !w.flags.has('clocks_stopped')) for (let i = 0; i < 4; i++) { const o = this.at(rnd(-4, 4) + e.x, rnd(-4, 4) + e.z, 1.7, 1); this.hiss(o.dry, { f: rnd(1700, 4200), d: .012, g: rnd(.08, .2), at: rnd(0, .9), q: 4 }); o.end(1.2); } }
  }
  quiet(on: boolean): void { if (this.ctx) this.muf.frequency.setTargetAtTime(on ? 500 : 18000, this.ctx.currentTime, .15); }
}
