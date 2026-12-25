/* All sound is synthesised here. The score is the patient: every breath turns
   the harmony, every heartbeat plucks a note, and "Hold" freezes the chord. */
const now = () => A.ctx.currentTime + A.lag; // lag: only when a piece is written ahead, off line
const live = () => A.ctx && (A.lag > 0 || A.ctx.state === 'running');
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
export const A = { ctx: null, vol: { sfx: .8, music: .6 }, on: true, cont: {}, lag: 0 };

/* One chord per breath. Over every two rounds of chords a tune of its own, [heartbeat, note] pairs:
   it starts after the breath has turned, and leaves room for the patient. */
export const MOODS = {
  sea: { ch: [[50, 57, 62, 65, 69], [46, 53, 62, 65, 70], [43, 55, 58, 62, 69], [45, 52, 60, 64, 67]], ar: [0, 2, 4, 3, 1, 4],
    mel: [[[1, 69], [2, 74], [4, 77]], [[1, 77], [3, 74]], [[1, 74], [2, 70], [4, 69]], [[2, 72]], [[1, 69], [2, 74], [3, 77], [4, 81]], [[1, 79], [3, 77]], [[1, 74], [3, 70]], []] },
  night: { ch: [[45, 52, 57, 60, 64], [41, 53, 57, 60, 67], [38, 53, 57, 62, 65], [40, 52, 56, 59, 62]], ar: [2, 4, 1, 3],
    mel: [[[1, 76], [3, 72]], [[2, 72]], [[1, 74], [3, 77], [4, 74]], [[1, 71], [4, 68]], [], [[1, 81], [3, 79]], [[1, 77], [3, 74]], [[2, 71]]] },
  small: { ch: [[55, 62, 67, 71, 74], [52, 59, 67, 71, 76], [48, 60, 64, 67, 74], [50, 57, 66, 69, 72]], ar: [0, 3, 2, 4, 3, 1],
    mel: [[[0, 74], [1, 79], [3, 83]], [[1, 79], [2, 76]], [[1, 76], [2, 79], [3, 84]], [[1, 81], [3, 78]], [[1, 83], [2, 79], [3, 74]], [[1, 76], [2, 79]], [[1, 79], [2, 76]], [[1, 74]]] },
  storm: { ch: [[38, 50, 53, 57, 60], [36, 48, 55, 58, 63], [34, 46, 53, 58, 62], [33, 45, 52, 56, 61]], ar: [4, 1, 3, 0, 2],
    mel: [[[1, 69], [2, 74], [4, 72]], [[1, 75], [3, 72]], [[1, 74], [2, 70], [4, 77]], [[1, 76], [3, 73]], [[1, 77], [3, 74]], [[1, 79], [3, 75]], [[2, 74]], [[2, 73], [4, 76]]] },
  last: { ch: [[43, 55, 59, 62, 66], [40, 52, 59, 64, 67], [36, 52, 55, 60, 64], [38, 50, 57, 62, 66]], ar: [0, 2, 3, 4, 3, 2],
    mel: [[[1, 78], [2, 74], [4, 71]], [[1, 76], [3, 79]], [[1, 76], [2, 72], [4, 79]], [[1, 81], [3, 78]], [[1, 83], [2, 79], [4, 74]], [[1, 76], [3, 71]], [[1, 79], [3, 76]], [[2, 74]]] },
};

export function unlock() {
  if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  wire(new C({ latencyHint: 'interactive' }));
}
/** The desk: effects and score into one gentle compressor. */
export function wire(c) {
  A.ctx = c;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; const lim = c.createDynamicsCompressor(), end = c.createGain(); lim.threshold.value = -8; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .12; end.gain.value = .72; comp.connect(lim); lim.connect(end); end.connect(c.destination); // nothing may clip, even with every slider up
  A.out = c.createGain(); A.out.gain.value = 2.4; A.out.connect(comp);
  A.sfx = c.createGain(); A.mus = c.createGain(); A.sfx.connect(A.out); A.mus.connect(A.out); setVolumes();
  // a small room, generated
  const n = c.sampleRate * 1.8, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  A.rev = c.createConvolver(); A.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; A.rev.connect(rg); rg.connect(A.mus);
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; A.noise = nb;
  // continuous textures, silent until driven
  const cont = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(A.sfx); s.start(); return { b, g }; };
  A.cont = { cut: cont('bandpass', 3400, 1.1), suck: cont('bandpass', 620, .8), fizz: cont('highpass', 5200, .4), sea: cont('lowpass', 210, .3), scrape: cont('bandpass', 1500, 5) };
  A.cont.sea.g.gain.value = 0;
}
export function setVolumes() { if (!A.ctx) return; A.sfx.gain.value = A.on ? A.vol.sfx * .9 : 0; A.mus.gain.value = A.on ? A.vol.music * .55 : 0; }
export const suspend = () => A.ctx?.state === 'running' && A.ctx.suspend().catch(() => {});
export const resume = () => A.ctx && A.ctx.state !== 'running' && A.ctx.resume().catch(() => {});

function tone(f, d, { type = 'sine', v = .2, a = .004, to, bus = A.sfx, rev = 0, at = 0, q } = {}) {
  const c = A.ctx; if (!live()) return; const t = now() + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); let last = o; if (q) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = q; o.connect(b); last = b; } last.connect(g); g.connect(bus); if (rev) g.connect(A.rev); o.start(t); o.stop(t + d + .03);
}
function hiss(d, { f = 2000, q = 1, v = .2, type = 'bandpass', to, a = .005, at = 0 } = {}) {
  const c = A.ctx; if (!live()) return; const t = now() + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = A.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(A.sfx); s.start(t, Math.random()); s.stop(t + d + .05);
}
const set = (k, v, f) => { const q = A.cont[k]; if (!q) return; q.g.gain.setTargetAtTime(v, now(), .03); if (f) q.b.frequency.setTargetAtTime(f, now(), .04); };

export const play = {
  ui: () => tone(620, .07, { v: .07, type: 'triangle' }), back: () => tone(420, .08, { v: .06, type: 'triangle' }),
  tool: () => { tone(2300, .05, { v: .05, type: 'triangle' }); hiss(.04, { f: 5000, v: .05 }); },
  ratchet: (e) => { tone(900 + e.v * 500, .035, { type: 'square', v: .05, q: 3000 }); hiss(.03, { f: 3800, v: .10 }); }, click: (e) => { tone(1500 + e.v * 160, .04, { type: 'square', v: .07, q: 4200 }); hiss(.03, { f: 4600, v: .12 }); },
  grip: () => tone(1700, .05, { type: 'triangle', v: .06 }), miss: () => tone(170, .09, { v: .10, type: 'triangle' }), slip: () => tone(300, .12, { v: .09, to: 170, type: 'triangle' }),
  pierce: () => hiss(.05, { f: 2400, q: 3, v: .16 }), stitch: (e) => { hiss(.18, { f: 1500, to: 3600, q: 2, v: .11 }); tone(mtof(76 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, e.n - 1)]), .5, { v: e.steady ? .10 : .05, type: 'triangle', rev: 1 }); },
  loop: () => hiss(.16, { f: 1200, to: 2600, q: 2, v: .12 }), tied: () => { hiss(.09, { f: 900, q: 2, v: .2 }); tone(mtof(79), .5, { v: .08, type: 'triangle', rev: 1 }); }, clamped: () => { tone(2100, .06, { type: 'square', v: .07, q: 5000 }); tone(mtof(72), .5, { v: .08, type: 'triangle', rev: 1 }); },
  dish: () => { for (const [f, d] of [[2637, .5], [3951, .35], [5274, .22]]) tone(f * (1 + Math.random() * .02), d, { v: .06, rev: 1 }); hiss(.03, { f: 6000, v: .12 }); }, parked: () => tone(330, .16, { v: .1, type: 'triangle', to: 260 }), free: () => { tone(420, .10, { v: .12, to: 840 }); },
  sealed: () => { tone(mtof(74), .3, { v: .09, type: 'triangle', rev: 1 }); hiss(.2, { f: 6000, v: .05 }); }, pop: () => tone(240, .09, { v: .22, to: 620 }), gauze: () => hiss(.12, { f: 900, v: .12, q: .6 }), gauzeOff: () => hiss(.14, { f: 1300, v: .10, q: .6 }), soaked: () => tone(210, .2, { v: .10, type: 'triangle' }),
  hurt: (e) => { tone(130, .24, { v: .30, to: 62 }); hiss(.09, { f: 700, v: .18 }); if (e.kind === 'snap') tone(1900, .08, { type: 'square', v: .09, q: 4000 }); if (e.kind === 'nerve') tone(1200, .3, { v: .09, to: 700, type: 'sawtooth', q: 2400 }); },
  done: (e) => { const b = e.q > .9 ? [69, 74, 78] : [67, 72]; b.forEach((m, i) => tone(mtof(m), .7, { v: .07, type: 'triangle', rev: 1, at: i * .07 })); },
  hold: () => { tone(mtof(62), 1.2, { v: .10, rev: 1, a: .05 }); tone(mtof(69), 1.4, { v: .07, rev: 1, a: .05 }); }, noHold: () => tone(150, .12, { v: .12, type: 'triangle' }), release: () => hiss(.6, { f: 500, to: 1100, v: .10, q: .5, a: .15 }), gasp: () => { hiss(.7, { f: 700, to: 2600, v: .30, q: .7, a: .10 }); tone(196, .5, { v: .12, type: 'sawtooth', q: 700 }); },
  alarm: () => { for (let i = 0; i < 3; i++) { tone(988, .12, { v: .10, at: i * .2, type: 'triangle' }); tone(740, .12, { v: .08, at: i * .2 + .1, type: 'triangle' }); } }, crisis: () => { tone(988, 1.6, { v: .12, type: 'triangle' }); tone(58, 1.4, { v: .4 }); }, press: (e) => { tone(e.good ? 74 : 52, .16, { v: .42, to: 40 }); if (e.good) tone(mtof(69 + (e.n || 0)), .2, { v: .07, type: 'triangle' }); }, rescued: () => [62, 66, 69, 74, 78].forEach((m, i) => tone(mtof(m), 1.3, { v: .08, type: 'triangle', rev: 1, at: i * .09 })),
  flat: () => tone(880, 2.2, { v: .08 }), beatBack: () => play.rescued(), found: () => [74, 79, 83].forEach((m, i) => tone(mtof(m), .6, { v: .09, type: 'triangle', rev: 1, at: i * .08 })), blackout: () => { tone(110, 1.5, { v: .3, to: 28, type: 'sawtooth', q: 500 }); hiss(.12, { f: 200, v: .4, type: 'lowpass' }); }, lights: () => { tone(60, .8, { v: .2, to: 120, type: 'sawtooth', q: 600 }); tone(mtof(74), .6, { v: .06, rev: 1 }); }, choice: () => [57, 64, 69].forEach((m, i) => tone(mtof(m), 1.1, { v: .07, type: 'triangle', rev: 1, at: i * .05 })), meow: () => { tone(620, .42, { v: .10, to: 430, type: 'sawtooth', q: 1500, a: .08 }); }, bubble: () => tone(500 + Math.random() * 500, .06, { v: .07, to: 1200 }), wave: () => hiss(2.6, { f: 180, to: 420, v: .5, type: 'lowpass', a: 1 }),
};
play.over = (e) => { if (e.ok) play.rescued(); };

export class Score {
  constructor() { this.i = 0; this.b = 0; this.k = 0; this.mood = 'sea'; }
  set(mood) { if (mood !== this.mood) { this.i = 0; this.ch = null; } this.mood = mood; }
  chord(period, tense, soft = 1) {
    const c = A.ctx; if (!live() || !A.on) return; const m = MOODS[this.mood] || MOODS.sea, ch = m.ch[this.i % m.ch.length]; this.mel = m.mel[this.i++ % m.mel.length]; this.k = 0; this.ch = ch; const t = now(), d = period * 1.35;
    ch.forEach((n, k) => {
      const g = c.createGain(), f = c.createBiquadFilter(), h = mtof(n), pan = c.createStereoPanner?.(), top = 760 + tense * 700; f.type = 'lowpass';
      f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(top, t + d * .35); f.frequency.linearRampToValueAtTime(280, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime((k ? .036 : .058) * soft, t + d * .32); g.gain.linearRampToValueAtTime(.0001, t + d);
      // the root also sounds an octave up: a phone speaker has no low notes to give
      for (const [type, q, det] of k ? [['triangle', 1, 0], ['sawtooth', 1.003, k * 2]] : [['sine', 1, 0], ['triangle', 2, 3]]) { const o = c.createOscillator(); o.type = type; o.frequency.value = h * q; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + .1); }
      f.connect(g); let out = g; if (pan) { pan.pan.value = [0, -.4, .35, -.2, .45][k]; g.connect(pan); out = pan; } out.connect(A.mus); out.connect(A.rev);
    });
  }
  /** One heartbeat: the arpeggio, and the tune when there is quiet enough to hear it. */
  pluck(tense) {
    if (!this.ch || !live() || !A.on) return; const m = MOODS[this.mood] || MOODS.sea, k = this.b++, at = this.k++;
    if (tense < .55) for (const [b, n] of this.mel || []) if (b === at) { tone(mtof(n), 2.1, { v: .085, type: 'triangle', q: 1800, bus: A.mus, rev: 1, a: .03 }); tone(mtof(n + 12), .9, { v: .014, bus: A.mus, rev: 1, a: .01 }); }
    if (tense >= .45) tone(mtof(this.ch[0] + 12), .22, { v: .07, type: 'triangle', bus: A.mus }); // trouble: the tune stops, a pulse remains
    if (k % 2 && tense < .45) return; tone(mtof(this.ch[m.ar[k % m.ar.length]] + 12), .9, { v: .040 + tense * .03, type: 'triangle', bus: A.mus, rev: 1 });
  }
}
/** Called once per frame with the live operation. */
export function drive(op, mod = 1) {
  if (!A.ctx || A.ctx.state !== 'running') return; const w = op && op.mode === 'work' && op.tip.down;
  const g = op?.goal, cut = w && op.tool === 'scalpel' ? Math.min(1, op.tip.v * 1.6) : 0;
  set('cut', cut * .22, 2300 + cut * 2600); set('suck', w && op.suctionOn ? (op.sucking ? .30 : .12) : 0, op?.sucking ? 520 + Math.random() * 500 : 900); set('fizz', w && op.hot ? .10 + (op.bleeders.some((b) => b.heating) ? .10 : 0) : 0); set('scrape', w && g?.o && Math.abs(g.side || 0) > .06 ? .1 : 0); set('sea', (op ? .10 : .22) * mod * (1 + .5 * Math.sin(now() * .5)));
}
/** The monitor. With the power out it is Nives, counting louder as the tip nears a leak. */
export function beep(op) {
  if (!op || op.heartOff) return; const lo = Math.max(0, 97 - op.breath.o2);
  if (op.flicker || (op.dark && op.goal?.type === 'seal')) { const k = op.tip.down ? nearness(op) : 0; tone(330 + 330 * k, .10, { v: .05 + .15 * k, type: 'triangle' }); tone(262 + 262 * k, .12, { v: .03 + .11 * k, type: 'triangle', at: .15 }); } else tone(880 * 2 ** (-lo * .05), .07, { v: .05 });
  if (op.st < 55) tone(56, .16, { v: .28 });
}
export const nearness = (op) => Math.max(0, Math.min(1, 1 - (op.leakAt() - .05) / .45));
export function breathe(kind, period, v = 1) { if (kind === 'in') hiss(period * .34, { f: 420, to: 980, v: .055 * v, q: .7, a: period * .2 }); else hiss(period * .38, { f: 880, to: 330, v: .05 * v, q: .7, a: period * .08 }); }

/** A sung vowel for the patient who stays awake. */
export class Voice {
  start() { const c = A.ctx; if (!c || this.o) return; const o = this.o = c.createOscillator(), g = this.g = c.createGain(), v = c.createOscillator(), vg = this.vg = c.createGain(), mix = c.createGain(); o.type = 'sawtooth'; v.frequency.value = 5.4; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency); g.gain.value = 0; for (const [f, q, a] of [[700, 7, 1], [1180, 9, .5], [2700, 11, .22]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const bg = c.createGain(); bg.gain.value = a; o.connect(b); b.connect(bg); bg.connect(mix); } mix.connect(g); g.connect(A.sfx); g.connect(A.rev); o.start(); v.start(); this.v = v; }
  note(midi, loud, wobble) { if (!this.o) return; const t = now(); this.o.frequency.setTargetAtTime(mtof(midi) * (1 + wobble * (Math.random() - .5) * .10), t, .05); this.g.gain.setTargetAtTime(loud * .5, t, loud ? .09 : .16); this.vg.gain.setTargetAtTime(4 + wobble * 26, t, .05); }
  stop() { if (!this.o) return; const o = this.o, v = this.v; this.g.gain.setTargetAtTime(0, now(), .1); setTimeout(() => { try { o.stop(); v.stop(); } catch { /* already stopped */ } }, 600); this.o = null; }
}
