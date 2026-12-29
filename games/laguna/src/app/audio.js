// All sound is made here: water, wind, bells, a slow music in a lagoon mode, one short motif per resident.
import { PLACES } from './places.js';
import { zoneAt } from '../sim/world.js';
const N = (m) => 440 * 2 ** ((m - 69) / 12);
const MODE = [0, 2, 3, 5, 7, 9, 10]; // dorian on D
const deg = (d, base = 50) => base + MODE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const VOICE = { // instrument, motif in scale degrees, register
  bruna: ['legno', [0, 0, 4], 50], ettore: ['mantice', [4, 5, 4, 7], 50], olmo: ['flauto', [7, 9, 8, 11, 9], 62], ide: ['corda', [4, 2, 1, 0], 50],
  vasco: ['vetro', [9, 7, 8], 62], mirta: ['corda', [0, 2, 4, 2], 50], nives: ['vetro', [4, 0, 1, -3], 62], dora: ['legno', [0, 2, 4, 7], 50], zeno: ['flauto', [0, 0, 4, 3], 50], tosca: ['mantice', [7, 6, 7, 4], 62],
  amedeo: ['legno', [2, 0, 2, 4], 50], fiamma: ['flauto', [4, 7, 11, 9], 62], lia: ['corda', [7, 11, 9, 14], 62], celeste: ['vetro', [2, 4, 8], 62], oreste: ['mantice', [0, -3, 0], 38], tu: ['aria', [0, 4], 50]
};
const CHORDS = [[0, 4, 9], [3, 7, 12], [-1, 3, 8], [1, 5, 10], [0, 4, 9], [-2, 2, 7]];

export class Audio {
  constructor(o) { this.o = o; this.ctx = null; }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {}); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not offered here */ }
    this.wire(new C()); this.ctx.resume?.().catch(() => {});
  }
  /** Builds the mixer on a context: the real one, or an offline one when the sounds are measured. */
  wire(c) {
    this.ctx = c;
    this.master = c.createDynamicsCompressor(); this.master.threshold.value = -16; this.master.ratio.value = 5; this.master.connect(c.destination);
    this.mus = c.createGain(); this.sfx = c.createGain(); this.mus.connect(this.master); this.sfx.connect(this.master);
    // small room: two feedback delays
    this.wet = c.createGain(); this.wet.gain.value = 0.32; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300; this.wet.connect(lp);
    for (const [dt, fb] of [[0.19, 0.42], [0.31, 0.36]]) { const d = c.createDelay(1), g = c.createGain(); d.delayTime.value = dt; g.gain.value = fb; lp.connect(d); d.connect(g); g.connect(d); d.connect(this.mus); }
    const b = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * 0.96 + (Math.random() * 2 - 1) * 0.12; d[i] = q; }
    this.beds = {}; for (const [k, type, f, Q] of [['acqua', 'bandpass', 420, 0.7], ['vento', 'bandpass', 900, 0.5], ['pioggia', 'highpass', 2600, 0.3]]) { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = k === 'pioggia' ? 1.6 : 0.8; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(); this.beds[k] = { g, fl }; }
    // the place where you are: its own small bus, with one bed that fades before it changes character
    this.loc = c.createGain(); this.loc.connect(this.sfx); { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = 1.1; const fl = c.createBiquadFilter(), g = c.createGain(), w = c.createOscillator(), a = c.createGain(); g.gain.value = 0; w.frequency.value = 0.1; a.gain.value = 0; w.connect(a); a.connect(g.gain); s.connect(fl); fl.connect(g); g.connect(this.loc); s.start(); w.start(); this.locBed = { g, fl, w, a }; }
    this.volumes(); this.next = c.currentTime + 1.5; this.bar = 0; this.beat = 0;
  }
  /** Silence for the film; the music picks up again where it was. */
  hush(on) { this.quiet = on; if (!this.ctx) return; this.master.disconnect(); if (!on) { this.master.connect(this.ctx.destination); this.next = this.ctx.currentTime + 0.4; } }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime(this.o().music / 100 * 0.5, t, 0.1); this.sfx.gain.setTargetAtTime(this.o().sound / 100 * 0.8, t, 0.1); }
  tone(f, t, dur, vol, type = 'corda', out = this.mus, send = 1) {
    const c = this.ctx, g = c.createGain(); g.connect(out); if (send) { const w = c.createGain(); w.gain.value = send; g.connect(w); w.connect(this.wet); }
    const osc = (ty, r, v, det = 0) => { const o = c.createOscillator(), a = c.createGain(); o.type = ty; o.frequency.value = f * r; o.detune.value = det; a.gain.value = v; o.connect(a); a.connect(g); o.start(t); o.stop(t + dur + 0.1); return [o, a]; };
    const env = (at, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(at + 0.05, dec)); };
    if (type === 'corda') { env(0.006, dur); osc('triangle', 1, 0.8); const [, a] = osc('sine', 2, 0.35); a.gain.setTargetAtTime(0, t, 0.12); const [, b] = osc('sine', 3.01, 0.18); b.gain.setTargetAtTime(0, t, 0.05); }
    else if (type === 'vetro') { env(0.004, dur); osc('sine', 1, 0.8); const [, a] = osc('sine', 2.76, 0.3); a.gain.setTargetAtTime(0, t, 0.25); const [, b] = osc('sine', 5.4, 0.12); b.gain.setTargetAtTime(0, t, 0.08); }
    else if (type === 'legno') { env(0.003, Math.min(dur, 0.35)); osc('sine', 1, 1); const [, a] = osc('sine', 3.9, 0.4); a.gain.setTargetAtTime(0, t, 0.02); }
    else if (type === 'flat') { env(0.005, dur); osc('sine', 1, 1); }
    else { // sustained: mantice, flauto, aria
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (type === 'aria' ? dur * 0.4 : 0.05)); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      if (type === 'mantice') { osc('sawtooth', 1, 0.16, -5); osc('square', 1, 0.1, 5); osc('sine', 2, 0.3); } else if (type === 'flauto') { osc('sine', 1, 0.8); osc('triangle', 2, 0.08); } else { osc('sine', 1, 0.7, -4); osc('triangle', 1, 0.22, 6); osc('sine', 1.5, 0.12); }
    }
    setTimeout(() => g.disconnect(), (t - c.currentTime + dur + 1.5) * 1000);
  }
  hit(t, dur, vol, f0, f1, Q = 1, type = 'bandpass', out = this.sfx) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 1.4; fl.type = type; fl.Q.value = Q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 2, dur + 0.1); }
  /* what places.js plays with */
  note(f, t, dur, vol, type) { this.tone(f, t, dur, vol, type, this.loc, 0.7); }
  knock(f, t, vol) { this.tone(f, t, 0.2, vol, 'legno', this.loc, 0.4); }
  /** The noise is dark: high bands need more of it to be heard as loud as low ones. */
  hiss(t, dur, vol, f0, f1, Q = 1) { this.hit(t, dur, vol * Math.max(1.3, Math.min(6, (f0 + f1) / 900)), f0, f1, Q, 'bandpass', this.loc); }
  /** A gliding voice: birds, ropes, drops. low: softens it below that frequency; vib: trembling, in Hz. */
  slide(f0, f1, t, dur, vol, wave = 'sine', low = 0, vib = 0, send = 0.4) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); vol *= 1.5; g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    if (vib) { const v = c.createOscillator(), a = c.createGain(); v.frequency.value = vib; a.gain.value = f0 * 0.045; v.connect(a); a.connect(o.frequency); v.start(t); v.stop(t + dur); }
    if (low) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = low; o.connect(l); l.connect(g); } else o.connect(g);
    g.connect(this.loc); const w = c.createGain(); w.gain.value = send; g.connect(w); w.connect(this.wet); o.start(t); o.stop(t + dur + 0.05); o.onended = () => { g.disconnect(); w.disconnect(); };
  }
  /** The bed and the calls of the place you are in. Walking away lets them fade, one place at a time. */
  place(s, t) {
    const z = s.player.in ? '' : zoneAt(s.player.x, s.player.z), B = this.locBed, P = PLACES[z];
    if (z !== this.zone) { this.zone = z; this.zoneT = t; this.call = t + 1.6; B.g.gain.setTargetAtTime(0, t, 0.35); B.a.gain.setTargetAtTime(0, t, 0.35); this.bedOn = false; }
    if (!P || t - this.zoneT < 1.3) return;
    if (P.bed && !this.bedOn) { this.bedOn = true; const [ty, f, Q, v, sw] = P.bed; B.fl.type = ty; B.fl.frequency.value = f; B.fl.Q.value = Q; B.w.frequency.value = sw; B.g.gain.setTargetAtTime(v, t, 1.2); B.a.gain.setTargetAtTime(v * 0.45, t, 1.2); }
    if (t >= this.call) { this.call = t + P.every * (0.8 + Math.random() * 0.7); P.play(this, t + 0.05, s); }
  }
  /** Called every frame. */
  update(sim, near) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const s = sim.s, t = c.currentTime, inn = s.player.in ? 0.25 : 1;
    if (t - (this.bedT || 0) > 0.4) { this.bedT = t; const flow = sim.waterY !== [-1.4, 0, 0.9][s.level] ? 1 : 0; this.beds.acqua.g.gain.setTargetAtTime((0.1 + near * 0.35 + flow * 0.7) * inn, t, 0.6); this.beds.acqua.fl.frequency.setTargetAtTime(420 + flow * 260 + Math.sin(t * 0.7) * 90, t, 0.5); this.beds.vento.g.gain.setTargetAtTime((s.weather === 'vento' ? 0.5 : s.weather === 'temporale' ? 0.62 : s.weather === 'neve' ? 0.03 : 0.09) * inn * (0.7 + 0.3 * Math.sin(t * 0.4)), t, 1); this.beds.pioggia.g.gain.setTargetAtTime(s.weather === 'temporale' ? 0.75 * inn : s.weather === 'pioggia' ? 0.5 * inn : 0, t, 1);
      if (!s.player.in && Math.random() < 0.05) this.wild(s, t); }
    this.place(s, t);
    while (this.next < t + 0.3) this.music(s, this.next);
  }
  wild(s, t) { // far-off calls
    if (s.phase === 3) { if (s.season < 3) for (let i = 0; i < 3; i++) this.tone(2100 + Math.random() * 60, t + i * 0.09, 0.06, 0.02, 'flauto', this.sfx, 0); return; }
    const b = 1300 + Math.random() * 900; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(b * (1 + 0.12 * (i % 2)), t + i * 0.16, 0.11, 0.022, 'flauto', this.sfx, 0.4);
  }
  music(s, t) {
    const spb = s.phase === 3 ? 0.62 : s.phase === 1 ? 0.46 : 0.53, R = Math.random, ch = CHORDS[this.bar % CHORDS.length], b = this.beat;
    if (b === 0) { this.rest = R() < 0.18; for (const d of ch.slice(0, 2)) this.tone(N(deg(d, 38 + (s.phase === 3 ? 0 : 12))), t, spb * 6.4, 0.075, 'aria', this.mus, 0.5); }
    if (!this.rest) {
      if ([0, 2, 3, 5].includes(b) && R() < 0.86) this.tone(N(deg(ch[b % 3], 50)), t, 1.7, 0.12, 'corda', this.mus, 0.5);
      if (R() < (s.phase === 1 ? 0.42 : 0.3) && b !== 1) { this.mel = Math.max(4, Math.min(13, (this.mel ?? 7) + [-2, -1, -1, 1, 1, 2, 3][R() * 7 | 0])); this.tone(N(deg(this.mel, 50)), t, 2, 0.085, s.phase === 3 ? 'vetro' : s.season === 2 ? 'mantice' : 'corda', this.mus, 0.9); }
    }
    this.next = t + spb; this.beat = (b + 1) % 6; if (!this.beat) this.bar++;
  }
  /** Thunder comes after the light: a crack far away, then a long roll. */
  thunder(delay, inside) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay, far = Math.min(1, delay / 2.7), v = (inside ? 0.35 : 1) * (1 - far * 0.45); if (far < 0.45) this.hit(t, 0.5, v * 0.9, 1400, 260, 0.6);
    for (let i = 0; i < 5; i++) this.hit(t + 0.12 + i * 0.42 + Math.random() * 0.2, 1.5 + Math.random(), v * (1.9 - i * 0.3), 150 - i * 12, 62, 0.7, 'lowpass'); this.tone(46, t + 0.1, 2.8, 0.22 * v, 'flat', this.sfx, 0.2);
  }
  motif(who) { if (!this.ctx) return; const v = VOICE[who] || VOICE.tu, t = this.ctx.currentTime + 0.02; v[1].forEach((d, i) => this.tone(N(deg(d, v[2])), t + i * 0.135, v[0] === 'mantice' || v[0] === 'flauto' ? 0.2 : 0.8, v[0] === 'legno' ? 0.4 : 0.17, v[0], this.sfx, 0.4)); }
  play(k, n = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + 0.005, S = this.sfx, T = (f, d, dur, v, ty, w = 0.3) => this.tone(f, t + d, dur, v, ty, S, w);
    if (k === 'bell') { for (let i = 0; i <= n; i++) for (const [r, v, dd] of [[1, 0.22, 3.4], [2.01, 0.14, 2.2], [2.42, 0.1, 1.6], [3.02, 0.07, 1], [0.5, 0.12, 3.8]]) this.tone(294 * r, t + i * 0.85, dd, v, 'flat', S, 0.6); }
    else if (k === 'fifth' || k === 'faint') { const v = k === 'fifth' ? 0.24 : 0.07; for (const [r, a, dd] of [[1, 1, 5], [2.01, 0.55, 3.2], [2.42, 0.4, 2.2], [0.5, 0.7, 6]]) this.tone(196 * r, t, dd, v * a, 'flat', S, 0.9); }
    else if (k === 'got') { T(N(deg(7 + n % 3)), 0, 0.4, 0.2, 'legno'); T(N(deg(11)), 0.08, 0.5, 0.14, 'corda'); }
    else if (k === 'knot') [7, 9, 11, 14].forEach((d, i) => T(N(deg(d)), i * 0.09, 1.1, 0.15, 'corda', 0.8));
    else if (k === 'drew') [4, 7, 8, 11].forEach((d, i) => T(N(deg(d, 62)), i * 0.12, 1.3, 0.1, 'vetro', 0.8));
    else if (k === 'pencil') this.hit(t, 0.16, 0.13, 3000 + Math.random() * 1500, 4600, 2);
    else if (k === 'place') { T(130, 0, 0.3, 0.5, 'legno'); this.hit(t, 0.14, 0.3, 700, 200); }
    else if (k === 'tick') T(620, 0, 0.12, 0.13, 'legno', 0);
    else if (k === 'click') { T(180 + n * 14, 0, 0.12, 0.3, 'legno', 0); this.hit(t, 0.05, 0.25, 1900, 900, 2); }
    else if (k === 'gate') { this.hit(t, 2.6, 0.9, 260, 900, 0.6); T(73, 0, 1.4, 0.3, 'mantice'); }
    else if (k === 'no') { T(N(deg(1)), 0, 0.2, 0.14, 'legno'); T(N(deg(0)), 0.1, 0.3, 0.14, 'legno'); }
    else if (k === 'flap') for (let i = 0; i < 5; i++) this.hit(t + i * 0.09, 0.08, 0.35, 900, 400);
    else if (k === 'acqua') this.hit(t, 0.16, 0.3, 500, 1500, 1.2); else if (k === 'terra') this.hit(t, 0.07, 0.12, 500, 240); else if (k === 'legno') T(150 + Math.random() * 40, 0, 0.09, 0.13, 'legno', 0);
    else if (k === 'remo') this.hit(t, 0.5, 0.3, 380, 1100, 0.8); else if (k === 'door') { T(110, 0, 0.2, 0.4, 'legno'); T(92, 0.14, 0.3, 0.4, 'legno'); }
    else if (k === 'feast') [0, 4, 7, 11, 9, 7, 11, 14].forEach((d, i) => { T(N(deg(d)), i * 0.17, 0.9, 0.13, i % 2 ? 'mantice' : 'corda', 0.7); if (!(i % 2)) T(98, i * 0.17, 0.2, 0.2, 'legno'); });
    else if (k === 'ev_temporale') this.thunder(0.3);
    else if (k === 'ev_stelle') [18, 16, 14, 11, 9, 7].forEach((d, i) => T(N(deg(d)), i * 0.13, 2.2, 0.08, 'vetro', 0.9));
    else if (k === 'ev_nebbione') { T(73.4, 0, 2.4, 0.2, 'mantice', 0.7); T(65.4, 2.5, 1.8, 0.18, 'mantice', 0.7); }
    else if (k === 'ev_regata') [0, 0, 4, 7, 7, 11].forEach((d, i) => T(N(deg(d)), i * 0.15, 0.5, 0.15, 'mantice', 0.4));
    else if (k === 'ev_mercato') [7, 9, 7, 4, 7, 11].forEach((d, i) => T(N(deg(d)), i * 0.16, 0.7, 0.13, i % 2 ? 'legno' : 'corda', 0.5));
    else if (k === 'ev_acceso') [0, 7, 11, 16].forEach((d, i) => T(N(deg(d)), i * 0.5, 3, 0.09, 'aria', 0.9));
    else if (k === 'ev_gru') for (let i = 0; i < 9; i++) for (const m of [1, 1.26]) T((560 + Math.random() * 90) * m, i * 0.33 + Math.random() * 0.1, 0.24, 0.045, 'mantice', 0.8);
    else if (k === 'ev_nevicata') [14, 11, 13, 9].forEach((d, i) => T(N(deg(d)), i * 0.6, 3, 0.08, 'vetro', 0.9));
    else if (k === 'fine') [0, 4, 7, 9, 11, 14, 16].forEach((d, i) => T(N(deg(d)), i * 0.2, 2.6, 0.16, i % 2 ? 'vetro' : 'corda', 0.9));
  }
}
