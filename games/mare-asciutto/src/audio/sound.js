/** Everything heard is made here, from noise and sums of sines: no recordings. Sound comes after sight, 343 metres a second. */
import { hyp } from '../sim/math.js';
const SPEED = 343, F = (n) => 440 * 2 ** ((n - 69) / 12);
/* The song of the lighthouse: a tune of eight bars in D, minor with a bright sixth. [beat, note, length] */
const TUNE = [[0, 69, 1.5], [1.5, 67, .5], [2, 65, 1], [3, 62, 1], [4, 64, 1.5], [5.5, 65, .5], [6, 60, 2], [8, 62, 1.5], [9.5, 65, .5], [10, 69, 1], [11, 71, 1], [12, 72, 1.5], [13.5, 71, .5], [14, 69, 2], [16, 74, 1.5], [17.5, 72, .5], [18, 71, 1], [19, 67, 1], [20, 69, 1.5], [21.5, 65, .5], [22, 64, 2], [24, 62, 1], [25, 64, 1], [26, 65, 1], [27, 60, 1], [28, 62, 4]];
const CHORDS = [[50, 57, 62, 65], [48, 55, 60, 64], [50, 57, 62, 65], [45, 57, 60, 64], [55, 59, 62, 67], [53, 57, 60, 65], [48, 55, 60, 64], [50, 57, 62, 69]];
/* per chapter: beats a minute, shift, plucked pattern (which note of the chord, every half beat), drums, how much tune */
const SCORE = {
  title: { bpm: 66, up: 0, pat: '0.2.3.2.', drum: 0, tune: 1, wind: .5 }, faro: { bpm: 74, up: 0, pat: '0.23..2.', drum: 0, tune: .8, wind: .6 }, convoglio: { bpm: 92, up: 2, pat: '0.320.23', drum: .6, tune: .5, wind: .5 }, carovana: { bpm: 104, up: -2, pat: '02320232', drum: .9, tune: .6, wind: .5 },
  pilota: { bpm: 70, up: -4, pat: '0...3.2.', drum: .25, tune: .35, wind: .7 }, cieca: { bpm: 84, up: -5, pat: '0..0..2.', drum: .7, tune: 0, wind: 1.5 }, notte: { bpm: 60, up: 3, pat: '0..2...3', drum: 0, tune: .5, wind: .35 }, gazza: { bpm: 54, up: -3, pat: '0.......', drum: .3, tune: .25, wind: .6 }, lunga: { bpm: 112, up: 0, pat: '00230023', drum: 1, tune: .8, wind: .5 }, won: { bpm: 80, up: 0, pat: '0.232.32', drum: .3, tune: 1, wind: .4 }, lost: { bpm: 52, up: -5, pat: '0...2...', drum: 0, tune: .3, wind: .6 },
};
export class Sound {
  constructor(opt) { this.opt = opt; this.bufs = new Map(); this.step = 0; this.next = 0; this.score = SCORE.title; this.heat = 0; this.eng = new Map(); this.held = false; this.beatT = 0; }
  /** needs a touch, or phones stay silent */
  wake() {
    if (!this.c) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; const c = this.c = new A({ latencyHint: 'interactive' }); this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.attack.value = .004; this.out.release.value = .22; this.out.connect(c.destination); const G = (to, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.fx = G(this.out); this.mus = G(this.out); this.dip = G(this.mus); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 14000; this.lp.connect(this.dip); this.room = c.createConvolver(); this.room.buffer = this.echo(); this.wet = G(this.room, .5); this.room.connect(this.fx); this.mwet = G(this.room, .22); this.noise = this.make(3, () => Math.random() * 2 - 1); this.wind(); this.volume(this.opt.music, this.opt.sound); this.next = c.currentTime + .15; }
    if (this.c.state !== 'running' && !document.hidden) this.c.resume().catch(() => {});
  }
  sleep() { this.c?.suspend().catch(() => {}); }
  volume(m, s) { if (!this.c) return; const t = this.c.currentTime; this.mus.gain.setTargetAtTime((m ?? .7) ** 1.6 * 1.15, t, .05); this.fx.gain.setTargetAtTime((s ?? .8) ** 1.6, t, .05); }
  duck(on) { if (this.c) this.dip.gain.setTargetAtTime(on ? .35 : 1, this.c.currentTime, .25); }
  mood(n) { this.score = SCORE[n] || SCORE.convoglio; this.step = 0; this.heat = 0; this.quiet(); if (this.c) this.next = this.c.currentTime + .35; }
  quiet() { for (const e of this.eng.values()) { e.g.gain.setTargetAtTime(0, this.c.currentTime, .1); e.stop(this.c.currentTime + .6); } this.eng.clear(); }
  /* ---- makers */
  make(sec, fn, ch = 1) { const r = this.c.sampleRate, b = this.c.createBuffer(ch, Math.round(sec * r), r); for (let k = 0; k < ch; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = fn(i / r, i, k); } return b; }
  /** a wide flat place: a few far returns and a thin tail */
  echo() { const taps = [.19, .27, .41, .58]; return this.make(1.5, (t) => { let v = (Math.random() * 2 - 1) * Math.exp(-t * 5.5) * .22; for (const a of taps) if (t > a && t < a + .03) v += (Math.random() * 2 - 1) * .4 * Math.exp(-a * 3) * (1 - (t - a) / .03); return v; }, 2); }
  /** a plucked string */
  pluck(n) { const k = `p${n}`; if (this.bufs.has(k)) return this.bufs.get(k); const r = this.c.sampleRate, N = Math.round(r / F(n)), q = new Float32Array(N); let last = 0; for (let i = 0; i < N; i++) { last = last * .45 + (Math.random() * 2 - 1) * .55; q[i] = last; } let j = 0; const damp = .9965 - Math.max(0, n - 60) * .0002, b = this.make(2.6, (t) => { const i = (j + 1) % N, v = q[j]; q[j] = (q[j] * .5 + q[i] * .5) * damp; j = i; return v * Math.min(1, (2.6 - t) * 4); }); this.bufs.set(k, b); return b; }
  /** a mouth organ: reeds that beat a little against each other */
  reed(n, t, len, v) { const c = this.c, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700; f.Q.value = .6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .09); g.gain.setValueAtTime(v * .85, t + Math.max(.1, len - .12)); g.gain.linearRampToValueAtTime(0, t + len + .16); f.connect(g); g.connect(this.lp); g.connect(this.mwet); for (const [m, d, a] of [[1, -4, .5], [1, 5, .5], [2, 1, .16]]) { const o = c.createOscillator(), h = c.createGain(); o.type = 'sawtooth'; o.frequency.value = F(n) * m; o.detune.setValueAtTime(d - 22, t); o.detune.linearRampToValueAtTime(d, t + .12); h.gain.value = a; o.connect(h); h.connect(f); o.start(t); o.stop(t + len + .2); } }
  play(buf, t, v, to, rate = 1, pan = 0) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(t); return s; }
  /** noise through a filter that closes */
  hush(t, { v = .5, f0 = 2000, f1 = 300, q = .8, len = .3, type = 'bandpass', att = .003, to, pan = 0 }) { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(f); f.connect(g); let o = g; if (pan) { o = c.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(to || this.fx); if (!to) o.connect(this.wet); s.start(t, Math.random() * 2, len + .05); }
  tone(t, { v = .3, f0 = 200, f1 = f0, len = .3, type = 'sine', att = .002, to, pan = 0, wet = true }) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g); let e = g; if (pan) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } e.connect(to || this.fx); if (!to && wet) e.connect(this.wet); o.start(t); o.stop(t + len + .05); }
  wind() { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), s2 = c.createBufferSource(), f2 = c.createBiquadFilter(), g2 = c.createGain(); s.buffer = s2.buffer = this.noise; s.loop = s2.loop = true; s2.playbackRate.value = .71; f.type = 'bandpass'; f.Q.value = .7; f.frequency.value = 300; g.gain.value = 0; f2.type = 'bandpass'; f2.Q.value = 7; f2.frequency.value = 620; g2.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.fx); s2.connect(f2); f2.connect(g2); g2.connect(this.fx); s.start(); s2.start(); this.air = { f, g, f2, g2 }; }
  /* ---- things that happen */
  tap() { this.wake(); if (this.c) this.tone(this.c.currentTime, { v: .10, f0: 720, f1: 520, len: .06, type: 'triangle', wet: false }); }
  /** when, how loud and how dull something is from where the ear is; hearing through the lens brings it a little nearer */
  far(S, e) { const o = S.gun.eye, d = e.x == null ? 3 : hyp(e.x - o.x, e.z - o.z, 2), a = e.x == null ? 0 : Math.atan2(e.x - o.x, -(e.z - o.z)) - S.gun.yaw; return { t: this.c.currentTime + d / SPEED, k: Math.min(1, (S.gun.mode === 'scope' ? 85 : 60) / (d + 40)), cut: 12000 * Math.exp(-d / 420) + 500, pan: Math.max(-.8, Math.min(.8, Math.sin(a) * 1.2)), d }; }
  event(e, S) {
    if (!this.c || this.c.state !== 'running') return; const n = this.c.currentTime, { t, k, cut, pan } = this.far(S, e), H = (o) => this.hush(o.t ?? t, { pan, ...o }), N = (o) => this.tone(o.t ?? t, { pan, ...o });
    switch (e.k) {
      case 'shot': this.hush(n, { v: .62, f0: 5200, f1: 380, len: .24, q: .5, att: .001 }); this.hush(n + .02, { v: .30, f0: 7000, f1: 2400, len: .55, q: .7, att: .01 }); this.tone(n, { v: .55, f0: 165, f1: 42, len: .20 }); this.tone(n + .004, { v: .12, f0: 1900, f1: 900, len: .05, type: 'square' }); break;
      case 'impact': if (e.what === 'person') { H({ v: .9 * k, f0: Math.min(cut, 2600), f1: 500, len: .16 }); H({ t: t + .05, v: .5 * k, f0: cut, f1: 1800, len: .4, q: 1.5 }); } else if (e.hit === 'car' || /metal|car|body|tank/.test(e.what)) { N({ v: .55 * k, f0: 620, f1: 560, len: .5, type: 'triangle' }); N({ v: .3 * k, f0: 1530, f1: 1480, len: .28 }); H({ v: .7 * k, f0: cut, f1: 900, len: .10 }); } else H({ v: .8 * k, f0: Math.min(cut, 1300), f1: 240, len: .22 }); break;
      case 'boom': { const r = Math.min(1.5, (e.r || 8) / 9); this.hush(t, { v: 2 * Math.sqrt(k) * r, f0: Math.max(700, cut * .5), f1: 60, len: 1.7 + r, q: .3, type: 'lowpass', att: .006, pan }); this.tone(t, { v: 1.1 * Math.sqrt(k) * r, f0: 88, f1: 24, len: 1.1 + r * .5, pan }); for (let i = 0; i < 9; i++) H({ t: t + .25 + Math.random() * 1.6, v: .22 * k, f0: cut, f1: 700, len: .07 }); this.hit = 1; break; }
      case 'wheel': H({ v: 1.1 * k, f0: Math.min(cut, 1500), f1: 120, len: .26, q: .6 }); H({ t: t + .1, v: .5 * k, f0: cut, f1: 1700, len: .9, q: 2 }); break;
      case 'leak': H({ v: .6 * k, f0: 3600, f1: 1900, len: 1.6, q: 1.4, att: .1 }); break;
      case 'smash': if (e.what === 'vetro') for (let i = 0; i < 7; i++) N({ t: t + i * .018 + Math.random() * .03, v: .3 * k, f0: 2300 + Math.random() * 3600, len: .10 + Math.random() * .22 }); else H({ v: .8 * k, f0: Math.min(cut, 1900), f1: 260, len: .24 }); H({ v: .5 * k, f0: cut, f1: 1200, len: .08 }); break;
      case 'break': H({ v: .7 * k, f0: cut, f1: 700, len: .16 }); N({ v: .4 * k, f0: 480, f1: 210, len: .4, type: 'triangle' }); break;
      case 'hitring': case 'dent': for (const [m, a, l] of [[1, .6, 2.8], [2.01, .34, 1.8], [2.76, .24, 1.2], [5.4, .12, .5]]) N({ v: a * Math.sqrt(k), f0: (e.k === 'dent' ? 260 : 196) * m, len: l }); break;
      case 'plugged': case 'crust': for (let i = 0; i < 10; i++) H({ t: t + .05 + i * .035, v: .32 * k, f0: Math.min(cut, 3000 + Math.random() * 2500), f1: 1900, len: .035, q: 3 }); break;
      case 'freed': for (let i = 0; i < 5; i++) H({ t: t + i * .05, v: .3 * k, f0: 2400, f1: 1300, len: .05, q: 2 }); break;
      case 'whistle': N({ v: .4 * Math.sqrt(k), f0: 1500, f1: 2500, len: .30, att: .04 }); N({ t: t + .32, v: .35 * Math.sqrt(k), f0: 2500, f1: 1300, len: .5, att: .04 }); break;
      case 'siren': for (let i = 0; i < 3; i++) for (const m of [1, 1.26]) N({ t: t + i * 1.15, v: .34 * Math.sqrt(k), f0: 233 * m, f1: 226 * m, len: 1.0, type: 'sawtooth', att: .12 }); break;
      case 'muzzle': H({ v: .8 * k, f0: Math.min(cut, 2600), f1: 300, len: .2, q: .5 }); break;
      case 'nearmiss': this.hush(n, { v: .55, f0: 5200, f1: 700, len: .20, q: 3, att: .03 }); this.hush(n + .05, { v: .5, f0: 1500, f1: 260, len: .28 }); break;
      case 'struck': this.hush(n, { v: 1, f0: 1700, f1: 120, len: .35 }); this.tone(n, { v: .8, f0: 120, f1: 45, len: .3 }); this.hit = 1; break;
      case 'reload': for (const [a, f] of [[.10, 900], [.55, 1500], [.80, 1700], [1.05, 1600], [1.30, 1750], [1.78, 700], [1.92, 1100]]) this.hush(n + a, { v: .20, f0: f * 2, f1: f, len: .05, q: 2.5 }); break;
      case 'mode': this.hush(n, { v: .13, f0: e.mode === 'hip' ? 1100 : 700, f1: e.mode === 'hip' ? 500 : 1500, len: .12 }); if (e.mode === 'scope') this.tone(n + .10, { v: .05, f0: 1900, len: .03, wet: false }); break;
      case 'ammo': this.hush(n, { v: .2, f0: 2600, f1: 1500, len: .05, q: 3 }); this.tone(n + .05, { v: .10, f0: { sale: 780, punta: 520, fischio: 1150 }[e.ammo] || 700, len: .07, type: 'triangle', wet: false }); break;
      case 'empty': this.hush(n, { v: .25, f0: 1900, f1: 1200, len: .03, q: 3 }); break;
      case 'gasp': this.hush(n, { v: .30, f0: 700, f1: 1500, len: .42, q: 1.6, att: .2 }); break;
      case 'move': case 'arrived': for (let i = 0; i < (e.k === 'move' ? 6 : 2); i++) this.hush(n + i * .27, { v: .20, f0: 850, f1: 260, len: .15 }); break;
      case 'found': this.chime([57, 58, 64], .13, .10, 'sawtooth'); break;
      case 'lost': case 'calmed': this.chime([64, 62, 57], .13, .06); break;
      case 'goal': this.chime(e.optional ? [69, 74] : [62, 69, 74, 78], .11, .13); break;
      case 'goalfail': this.chime([62, 58], .16, .09); break;
      case 'fixed': for (let i = 0; i < 3; i++) N({ t: t + i * .16, v: .3 * k, f0: 1250, len: .12, type: 'triangle' }); break;
      case 'lightoff': N({ v: .35 * k, f0: 340, f1: 70, len: .5, type: 'triangle' }); break;
      case 'uncoupled': N({ v: .8 * Math.sqrt(k), f0: 150, f1: 90, len: .9, type: 'triangle' }); H({ v: .8 * k, f0: cut, f1: 300, len: .4 }); break;
      case 'alarm': if (!(this.shout > n)) { this.shout = n + .5; N({ v: .16 * Math.sqrt(k), f0: 420, f1: 300, len: .16, type: 'sawtooth', att: .02 }); } break;
      case 'over': this.quiet(); break;
      default:
    }
  }
  chime(L, gap, v, type = 'triangle') { const t = this.c.currentTime; L.forEach((n, i) => this.tone(t + i * gap, { v, f0: F(n + 5), len: .55, type, att: .008 })); }
  /* ---- every frame */
  frame(S, dt, state) {
    const c = this.c; if (!c || c.state !== 'running') return; const n = c.currentTime, on = state === 'play' && S, w = on ? hyp(S.wind.x, S.wind.z) : 2, st = on ? S.storm : 0, gust = .75 + .25 * Math.sin(n * .37) + .12 * Math.sin(n * 1.3), sc = this.score;
    this.air.g.gain.setTargetAtTime((.018 + w * .008 + st * .22) * gust * sc.wind, n, .3); this.air.f.frequency.setTargetAtTime(230 + w * 38 * gust + st * 340, n, .3); this.air.g2.gain.setTargetAtTime((.004 + w * .003 + st * .05) * gust, n, .4); this.air.f2.frequency.setTargetAtTime(480 + w * 50 * gust, n, .5);
    const hold = on && S.gun.steady > .5 && S.gun.mode === 'scope'; if (hold !== this.held) { this.held = hold; this.lp.frequency.setTargetAtTime(hold ? 520 : 14000, n, hold ? .12 : .3); } if (hold && n > this.beatT) { this.beatT = n + .52 + S.gun.air * .5; for (const [d, a] of [[0, .5], [.16, .3]]) this.tone(n + d, { v: a, f0: 64, f1: 40, len: .16, wet: false }); }
    if (on) { const hot = S.found ? 1 : S.alarmed ? .6 : .15; this.heat += (Math.max(hot, S.V?.stage ? .7 : 0) - this.heat) * Math.min(1, dt * .6); this.engines(S, n); } else if (this.eng.size) this.quiet(); this.hit = Math.max(0, (this.hit || 0) - dt * .5); if (this.next < n - .5) this.next = n + .05; while (this.next < n + .22) this.beat();
  }
  engines(S, n) {
    const e = S.gun.eye, near = S.cars.filter((c) => !c.gone && c.v > .3).map((c) => [hyp(c.x - e.x, c.z - e.z), c]).sort((a, b) => a[0] - b[0]).slice(0, 4), keep = new Set(near.map((q) => q[1])); for (const [c, q] of this.eng) if (!keep.has(c)) { q.g.gain.setTargetAtTime(0, n, .3); q.stop(n + 1.5); this.eng.delete(c); }
    for (const [d, c] of near) { let q = this.eng.get(c); if (!q) { const A = this.c, o = A.createOscillator(), o2 = A.createOscillator(), f = A.createBiquadFilter(), g = A.createGain(), p = A.createStereoPanner(), sail = c.model === 'vela'; o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(p); p.connect(this.fx); o.start(); o2.start(); q = { o, o2, f, g, p, b: (sail ? 30 : c.model === 'zanzara' ? 62 : c.model === 'testa' ? 27 : 40) * (1 + (c.id.charCodeAt(1) % 5) * .02), v: sail ? .3 : 1, stop: (t) => { o.stop(t); o2.stop(t); } }; this.eng.set(c, q); } const r = q.b * (1 + c.v * .055); q.o.frequency.setTargetAtTime(r, n, .2); q.o2.frequency.setTargetAtTime(r * .502, n, .2); q.f.frequency.setTargetAtTime(150 + 700 * Math.exp(-d / 260), n, .3); q.g.gain.setTargetAtTime(q.v * .24 * Math.min(1, 60 / (d + 30)) * (S.gun.mode === 'scope' ? 1.4 : 1), n, .25); q.p.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, Math.sin(Math.atan2(c.x - e.x, -(c.z - e.z)) - S.gun.yaw))), n, .2); }
  }
  /** one half beat of music */
  beat() {
    const s = this.score, i = this.step++, t = this.next, half = 30 / s.bpm, bar = Math.floor(i / 8), at = i % 8, ch = CHORDS[bar % 8], up = s.up, heat = this.heat, round = Math.floor(bar / 8); this.next += half;
    if (at === 0) { this.pad(ch[0] + up - 12, t, half * 8.2, .055 + heat * .03); this.pad(ch[1] + up - 12, t, half * 8.2, .03); } const p = s.pat[at]; if (p !== '.') { const n = ch[+p] + up + (+p && round % 2 ? 12 : 0); this.play(this.pluck(n), t + Math.random() * .012, (at ? .20 : .30) * (.85 + Math.random() * .3), this.lp, 1, at % 2 ? .3 : -.25); this.play(this.pluck(n), t, .07, this.mwet); }
    if (heat > .4 && at % 2 === 1) this.play(this.pluck(ch[0] + up - 12), t, .20 * heat, this.lp);
    const d = s.drum * (.35 + heat * .75); if (d > .15) { if (at === 0 || at === 5 || (heat > .5 && at === 3)) this.tone(t, { v: .42 * d, f0: 105, f1: 48, len: .28, to: this.lp }); if (at === 2 || at === 6) this.hush(t, { v: .15 * d, f0: 1600, f1: 700, len: .10, q: 1.2, to: this.lp }); if (heat > .5 && at % 2) this.hush(t, { v: .06 * d, f0: 6500, f1: 5000, len: .04, q: 1, to: this.lp }); }
    /* the tune comes and goes: it waits a round, then sings */ if (s.tune > .1 && (s.tune === 1 || round % 2 === 1)) { const b = (bar % 8) * 4 + at / 2; for (const [q, n, l] of TUNE) if (Math.abs(q - b) < .01) this.reed(n + up, t, l * half * 2 * .94, .050 * Math.min(1, s.tune + .3) * (heat > .8 ? .5 : 1)); }
  }
  pad(n, t, len, v) { const c = this.c, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420 + this.heat * 500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len * 1.15); f.connect(g); g.connect(this.lp); for (const d of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = F(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len * 1.2); } }
}
