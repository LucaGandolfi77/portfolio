/** Every sound is made here, live: no recordings. The music listens to the hunt and loses the voices the machines lose. */
import { TUNES, FIGHT, VOICE, hz } from './score.js';
import { clamp, dist2, angDiff } from '../core/math.js';
import { noteAt } from '../sim/player.js';

const AHEAD = 0.25;
export class Audio {
  constructor(opt) { this.opt = opt; this.ctx = null; this.level = { explore: 0, fight: 0 }; this.bar = 0; this.next = 0; this.kind = 'canal'; this.voices = [1, 1, 1]; this.lastT = {}; this.yaw = 0; }
  /** Browsers want a tap before the first sound. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.asleep) this.ctx.resume?.().catch(() => {}); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, g = (v, to) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; this.master = g(0.85, comp); comp.connect(c.destination);
    this.music = g(this.opt.music, this.master); this.sfx = g(this.opt.sound, this.master); this.duck = g(1, this.music); this.bus = { explore: g(0, this.duck), fight: g(0, this.duck) };
    // a stone street, a hall: the echo is noise that fades
    const len = c.sampleRate * 2.2 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.65 - 0.5 * t); d[i] = lp * (1 - t) ** 3.2; } } this.verb = c.createConvolver(); this.verb.buffer = ir; this.wet = g(0.35, this.master); this.verb.connect(this.wet); this.send = { m: g(0.5, this.verb), s: g(0.35, this.verb) }; this.duck.connect(this.send.m); this.sfx.connect(this.send.s);
    const nl = c.sampleRate * 1.5 | 0; this.noiseB = c.createBuffer(1, nl, c.sampleRate); const nd = this.noiseB.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    this.lfNoise(); this.next = c.currentTime + 0.15; c.resume?.().catch(() => {});
  }
  /** The city breathing: wind, rain, a far pressure valve. */
  lfNoise() { const c = this.ctx, mk = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noiseB; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(); return { g, b }; }; this.wind = mk('lowpass', 320, 0.6); this.rain = mk('highpass', 2600, 0.3); this.spray = mk('bandpass', 1500, 0.7); const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g).connect(this.sfx); o.start(); this.reed = { o, g }; const h = c.createOscillator(), hg = c.createGain(); h.type = 'sawtooth'; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 260; hg.gain.value = 0; h.connect(hf).connect(hg).connect(this.sfx); h.start(); this.hum = { o: h, g: hg, f: hf }; }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(this.opt.music, t, 0.05); this.sfx.gain.setTargetAtTime(this.opt.sound, t, 0.05); }
  sleep(on) { this.asleep = on; if (!this.ctx) return; (on ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); }

  // ── little instruments ───────────────────────────────────────────────────
  out(pan = 0, to = this.sfx) { if (!pan || !this.ctx.createStereoPanner) return to; const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(to); return p; }
  tone(f, d, v, o = {}) { const c = this.ctx, t = o.t ?? c.currentTime, n = c.createOscillator(), g = c.createGain(); n.type = o.type || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let h = n; if (o.lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = o.lp; n.connect(b); h = b; } h.connect(g).connect(o.dst || this.out(o.pan)); n.start(t); n.stop(t + d + 0.03); if (o.det) n.detune.value = o.det; return n; }
  noise(f, d, v, o = {}) { const c = this.ctx, t = o.t ?? c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseB; s.loop = true; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q ?? 1; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(o.dst || this.out(o.pan)); s.start(t, Math.random()); s.stop(t + d + 0.03); }
  metal(f, d, v, o = {}) { for (const [r, k, l] of [[1, 1, 1], [2.76, 0.6, 0.7], [5.4, 0.35, 0.45], [8.9, 0.2, 0.25]]) this.tone(f * r, d * l, v * k, { ...o, a: 0.002 }); }
  bell(f, d, v, o = {}) { for (const [r, k, l] of [[0.5, 0.7, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [2, 0.5, 0.5], [2.74, 0.25, 0.3]]) this.tone(f * r, d * l, v * k, o); }

  play(ins, n, t, d, v, dst) {
    const f = hz(n), o = { t, dst }; if (ins === 'celesta') { this.tone(f, 1.5, v * 0.5, o); this.tone(f * 4, 0.35, v * 0.16, o); this.tone(f * 2, 0.8, v * 0.14, o); } else if (ins === 'accordion') { for (const det of [-9, 7]) this.held(f, t, d * 0.94, v * 0.13, dst, 'sawtooth', 1900, 0.05, det); } else if (ins === 'cello') { this.held(f, t, d * 0.98, v * 0.24, dst, 'sawtooth', 850, 0.14, 0, 1); this.held(f * 2, t, d * 0.9, v * 0.04, dst, 'triangle', 2200, 0.2, 3); } else if (ins === 'harmonium') { this.held(f, t, d, v * 0.11, dst, 'sawtooth', 620, 0.35, -5); this.held(f, t, d, v * 0.08, dst, 'square', 480, 0.4, 5); } else if (ins === 'strings') { for (const det of [-7, 6]) this.held(f, t, d, v * 0.07, dst, 'sawtooth', 1100, 0.3, det); } else if (ins === 'pluck') this.tone(f, 0.42, v * 0.32, { ...o, type: 'triangle', lp: 1500 }); else if (ins === 'drone') { this.held(f, t, d * 1.05, v * 0.16, dst, 'sawtooth', 240, 0.9, -4); }
  }
  held(f, t, d, v, dst, type, lp, a, det = 0, vib = 0) { const c = this.ctx, n = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); n.type = type; n.frequency.value = f; n.detune.value = det; if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(d, 0.6)); l.connect(lg).connect(n.frequency); l.start(t); l.stop(t + d + 0.2); } b.type = 'lowpass'; b.frequency.value = lp; a = Math.min(a, d * 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - 0.08)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.12); n.connect(b).connect(g).connect(dst); n.start(t); n.stop(t + d + 0.16); }

  // ── music ────────────────────────────────────────────────────────────────
  /** What the music should follow now. */
  mood(sim) {
    this.city = this.title ? null : sim.city; const p = sim.player, u = p.z > 236, area = u ? 'under' : p.z > 75 ? (p.x > 75 ? 'opera' : 'butte') : p.x > 75 ? 'mercati' : 'canal'; const boss = sim.boss?.on && !sim.boss.over, foe = boss ? sim.boss.m : sim.machines.filter((m) => m.state === 'fight' && !m.gone && !m.tuned).sort((a, b) => dist2(a, p) - dist2(b, p))[0];
    this.fight = foe && sim.combat > 0 ? (boss ? 'boss' : 'street') : null; this.area = this.title ? 'canal' : area; if (foe) { const v = [0, 0, 0]; for (const id in foe.parts) if (foe.parts[id].on) v[foe.parts[id].voice] = 1; this.voices = v; } this.quiet = p.state === 'down' || !!sim.dialog; this.down = p.state === 'down';
  }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime, want = this.fight ? 'fight' : 'explore'; if (this.next < now - 0.6) this.next = now + 0.05;
    const t = this.bus; t.fight.gain.setTargetAtTime(this.fight ? 0.85 : 0, now, this.fight ? 0.15 : 0.9); t.explore.gain.setTargetAtTime(this.fight ? 0 : 0.7, now, this.fight ? 0.2 : 1.6); this.duck.gain.setTargetAtTime(this.quiet ? 0.45 : 1, now, 0.4);
    if (this.mode !== want || want === 'explore' && this.kind !== this.area && this.bar % 4 === 0) { if (this.mode !== want) this.next = Math.max(now + 0.05, Math.min(this.next, now + 0.4)); this.mode = want; this.kind = this.area; this.bar = 0; this.melAt = 0; this.rest = 0; }
    while (this.next < now + AHEAD) this.next += want === 'fight' ? this.fightBar(this.next) : this.exploreBar(this.next);
  }
  exploreBar(t) {
    const T = TUNES[this.kind], b = 60 / T.bpm, i = this.bar % 16, ch = T.ch[i % T.ch.length], d = this.bus.explore, pass = this.city === 'silenzio' ? 2 : this.city === 'la' ? 0 : Math.floor(this.bar / 16) % 3; if (i === 0) this.melAt = 0;
    // the theme, then its shadow, then only the chords: a street is not a concert
    if (T.pad === 'pluck') { this.play('pluck', ch[0], t, b, 0.5, d); for (const k of [1, 2]) for (const n of ch.slice(1)) this.play('pluck', n, t + k * b, b, 0.3, d); } else if (pass < 2 || i % 2 === 0) for (const n of ch) this.play(T.pad, n, t, b * (pass < 2 ? 3 : 6), pass === 2 ? 0.7 : 0.85, d); if (T.pad === 'strings') this.tone(hz(ch[0] - 12), b * 2.4, 0.13, { t, dst: d, lp: 300, a: 0.04 });
    if (this.kind === 'opera') for (let k = 0; k < 6; k++) this.noise(5200, 0.05, k % 3 ? 0.012 : 0.026, { t: t + k * b / 2, dst: d, q: 3 }); if (this.kind === 'canal' && pass !== 2 && i % 4 === 3) this.play('celesta', ch[2] + 24, t + 2 * b, b, 0.16, d);
    let at = 0; if (pass < 2 || this.title) for (const m of this.mel(T, i)) { if (m.n !== null) this.play(pass === 1 && T.lead !== 'cello' ? 'cello' : T.lead, m.n - (pass === 1 && T.lead !== 'cello' ? 12 : 0), t + m.at * b, m.l * b, pass ? 0.42 : 0.55, d); at += m.l; }
    this.bar++; return 3 * b;
  }
  mel(T, bar) { if (!T.bars) { T.bars = Array.from({ length: 16 }, () => []); let a = 0; for (const m of T.mel) { const k = Math.floor(a / 3); if (k < 16) T.bars[k].push({ ...m, at: a - k * 3 }); a += m.l; } } return T.bars[bar]; }
  fightBar(t) {
    const F = FIGHT[this.fight || 'street'], e = 30 / F.bpm, ch = F.ch[this.bar % F.ch.length], d = this.bus.fight, [lo, mi, hi] = this.voices, alt = Math.floor(this.bar / 8) % 2;
    for (let k = 0; k < 6; k++) { const at = t + k * e; if (lo && F.low[k]) { this.held(hz(ch[0]), at, e * 0.8, 0.26, d, 'sawtooth', 420, 0.01); this.tone(hz(ch[0]), e * 1.2, 0.3, { t: at, dst: d, type: 'triangle' }); } if (mi && F.mid[k]) for (const n of ch.slice(1)) this.held(hz(n), at, e * 0.55, 0.075, d, 'sawtooth', 1500, 0.01, k % 2 ? 5 : -5); if (hi) { const n = ch[[0, 1, 2][F.high[(k + alt) % 6]]] + (F.high[k] ? 12 : 36); this.tone(hz(n), 0.28, 0.12, { t: at, dst: d }); this.tone(hz(n) * 3, 0.1, 0.03, { t: at, dst: d }); }
      if (k % 3 === 0) this.tone(k ? 92 : 74, 0.2, 0.34, { t: at, dst: d, to: 40 }); this.noise(k % 3 === 0 ? 1900 : 6400, 0.05, k === 3 ? 0.12 : 0.04, { t: at, dst: d, q: 1.4 }); }
    if (this.bar % 4 === 3) for (const k of [4, 5]) this.metal(620 + k * 70, 0.18, 0.035, { t: t + k * e, dst: d }); if (this.fight === 'boss' && this.bar % 8 === 0) this.bell(hz(38), 3.4, 0.16, { t, dst: d }); this.bar++; return 6 * e;
  }

  // ── what happens in the street ───────────────────────────────────────────
  where(e, sim) { if (e.x === undefined && e.m === undefined) return { v: 1, pan: 0 }; const m = e.x === undefined ? sim.machines.find((q) => q.uid === e.m) : e; if (!m) return { v: 1, pan: 0 }; const p = sim.player, d = Math.hypot(m.x - p.x, m.z - p.z, (m.y || 0) - p.y); return { v: 1 / (1 + (d / 9) ** 1.5), pan: d < 1.2 ? 0 : -Math.sin(angDiff(Math.atan2(m.x - p.x, m.z - p.z), this.yaw)) * 0.8 }; }
  once(k, gap) { const t = this.ctx.currentTime; if (t - (this.lastT[k] || -9) < gap) return false; this.lastT[k] = t; return true; }
  event(e, sim) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const { v, pan } = this.where(e, sim), P = { pan }, t = c.currentTime; if (v < 0.03) return;
    switch (e.t) {
      case 'step': if (e.m !== undefined) { if (this.once('ms' + e.m, 0.1)) this.metal(90, 0.12, 0.06 * v, P); } else if (this.once('st', 0.12)) { this.noise((sim.wet || 0) > 0.6 ? 1100 : 700, 0.07, e.soft ? 0.03 : 0.09, { q: 0.8 }); this.tone(105, 0.05, 0.06); } break;
      case 'shoot': if (e.tool === 'cannetta') { this.noise(1700, 0.13, 0.3, { to: 500 }); if (e.note >= 0) this.tone(VOICE[e.note], 0.5, 0.2, { type: 'triangle' }); } else if (e.tool === 'argano') { this.noise(900, 0.2, 0.3); this.metal(300, 0.2, 0.06); } else this.noise(600, 0.15, 0.15); break;
      case 'hit': if (e.tuned) { const f = VOICE[e.voice ?? 1]; this.tone(f, 0.7, 0.3 * v, P); this.tone(f * 1.5, 0.5, 0.14 * v, P); this.metal(f * 2, 0.25, 0.06 * v, P); } else this.metal(230 + Math.random() * 60, 0.14, 0.13 * v, P); break;
      case 'sour': this.tone(311, 0.16, 0.09 * v, { ...P, type: 'square', lp: 1200 }); this.tone(330, 0.16, 0.09 * v, { ...P, type: 'square', lp: 1200 }); break;
      case 'break': { const f = VOICE[e.voice ?? 1]; this.noise(2600, 0.5, 0.4 * v, { ...P, to: 400 }); this.metal(180, 0.7, 0.22 * v, P); this.tone(f, 0.9, 0.26 * v, { ...P, to: f * 0.45, type: 'triangle' }); break; }
      case 'open': case 'bossOpen': this.metal(150, 0.6, 0.2 * v, P); this.noise(900, 0.6, 0.25 * v, { ...P, to: 3000 }); break;
      case 'windup': if (e.m !== undefined) { this.tone(170, Math.min(0.8, e.t2 || 0.6), 0.15 * v, { ...P, to: 420, type: 'sawtooth', lp: 1300, a: 0.2 }); } break;
      case 'swing': this.noise(900, 0.16, 0.13 * v, { ...P, to: 2200 }); break; case 'crash': case 'boom': this.tone(75, 0.45, 0.4 * v, { ...P, to: 32 }); this.noise(500, 0.35, 0.3 * v, { ...P, to: 120 }); break;
      case 'explode': this.tone(95, 0.9, 0.55 * v, { ...P, to: 26 }); this.noise(1500, 1.1, 0.5 * v, { ...P, to: 130 }); this.metal(210, 0.8, 0.15 * v, P); break;
      case 'stall': this.noise(2400, 1.4, 0.24 * v, { ...P, to: 250 }); this.tone(330, 1.2, 0.16 * v, { ...P, to: 70, type: 'sawtooth', lp: 900 }); break;
      case 'vent': case 'cloud': if (this.once('vent', 0.15)) this.noise(3200, 0.7, 0.14 * v, { ...P, to: 1200 }); break; case 'stagger': this.metal(140, 0.35, 0.16 * v, P); break; case 'rise': this.tone(110, 0.8, 0.14 * v, { ...P, to: 260, type: 'sawtooth', lp: 800 }); break;
      case 'alert': this.tone(520, 0.13, 0.16 * v, { ...P, type: 'square', lp: 2400 }); this.tone(780, 0.24, 0.16 * v, { ...P, t: t + 0.11, type: 'square', lp: 2400 }); break; case 'curious': this.tone(390, 0.16, 0.09 * v, { ...P, to: 470 }); break; case 'lost': this.tone(390, 0.3, 0.07 * v, { ...P, to: 260 }); break;
      case 'whistle': this.held(1250, t, 0.8, 0.09 * v, this.out(pan), 'square', 3000, 0.04); this.held(1490, t, 0.8, 0.07 * v, this.out(pan), 'square', 3000, 0.04); break;
      case 'enemyShot': this.noise(1100, 0.18, 0.16 * v, P); break; case 'splash': this.noise(700, 0.4, 0.2 * v, { ...P, to: 2400 }); break; case 'zap': case 'shock': if (this.once('zap', 0.08)) this.noise(5200, 0.1, 0.16 * v, { ...P, q: 4 }); break; case 'ignite': this.noise(500, 0.6, 0.24 * v, { ...P, to: 1500 }); break; case 'frozen': this.metal(1500, 0.7, 0.09 * v, P); break;
      case 'hurt': this.tone(150, 0.22, 0.3, { to: 70 }); this.noise(800, 0.14, 0.22); break; case 'golden': this.tone(870, 0.5, 0.12); this.tone(1305, 0.7, 0.1, { t: t + 0.05 }); break; case 'dodge': this.noise(700, 0.22, 0.14, { to: 1700 }); break;
      case 'listen': { this.tone(435, 2.6, 0.2); this.tone(435 * 6.27, 0.5, 0.04); let i = 0; for (const m of sim.machines.filter((q) => dist2(q, sim.player) < e.r && !q.gone && !q.tuned).sort((a, b) => dist2(a, sim.player) - dist2(b, sim.player)).slice(0, 3)) { const w = this.where(m, sim); for (const vo of new Set(Object.values(m.parts).filter((q) => q.on).map((q) => q.voice))) this.tone(VOICE[vo], 0.9, 0.05 + 0.1 * w.v, { t: t + 0.4 + i++ * 0.17, pan: w.pan }); } break; }
      case 'folk': if (e.k === 'fright') { this.noise(1500, 0.16, 0.05 * v, { ...P, to: 2600, q: 5 }); this.tone(520, 0.2, 0.025 * v, { ...P, to: 760 }); } else for (let i = 0; i < 9 + e.n * 5; i++) this.noise(1100 + (i * 397) % 900, 0.035, (0.05 + (i % 3) * 0.02) * v, { ...P, t: t + 2.6 + i * 0.13 + ((i * 37) % 10) * 0.012, q: 1.6 }); break; // a few pairs of hands, not a theatre
      case 'unison': for (const [k, g] of [[1, 0.13], [2, 0.05], [0.5, 0.1]]) this.held(435 * k, t, 4.2, g, this.sfx, 'triangle', 1600, 0.5); break;
      case 'answers': e.list.forEach((m, i) => { const w = this.where(m, sim); m.def.chord.forEach((q, j) => this.tone(VOICE[q] * (1 + (m.slot - 0.5) * 0.06), 0.8, 0.05 + 0.12 * w.v, { t: t + 0.7 + i * 0.55 + j * 0.16, pan: w.pan })); }); break;
      case 'learn': case 'level': [0, 4, 7, 12].forEach((n, i) => this.tone(hz(74 + n), 0.8, 0.1, { t: t + i * 0.08 })); break; case 'quest': (e.k === 'done' ? [0, 5, 9, 12, 17] : [0, 5, 7]).forEach((n, i) => { this.tone(hz(69 + n), 1.1, 0.12, { t: t + i * 0.13 }); }); break; case 'contract': [0, 7, 12].forEach((n, i) => this.tone(hz(72 + n), 0.7, 0.1, { t: t + i * 0.1 })); break;
      case 'tuneVoice': this.tone(VOICE[e.v], 0.42, 0.16); break; case 'tuneHit': this.bell(VOICE[e.v], 1, 0.13); break; case 'tuneMiss': this.tone(207, 0.3, 0.12, { type: 'square', lp: 900 }); break; case 'tuned': [0, 5, 9, 12].forEach((n, i) => this.held(hz(62 + n), t + i * 0.09, 1.5, 0.08, this.sfx, 'triangle', 2400, 0.08)); break;
      case 'grab': case 'pickup': case 'got': case 'picked': if (this.once('get', 0.06)) this.tone(1160 + Math.random() * 300, 0.18, 0.08, { type: 'triangle' }); break; case 'coins': this.metal(1700, 0.16, 0.05); this.metal(2100, 0.2, 0.04, { t: t + 0.06 }); break; case 'chest': case 'upgrade': this.metal(330, 0.4, 0.12); this.tone(870, 0.6, 0.1, { t: t + 0.12 }); break; case 'craft': this.metal(820, 0.12, 0.08); this.metal(1100, 0.2, 0.07, { t: t + 0.09 }); break;
      case 'chip': this.metal(900, 0.06, 0.05 * v, P); break; case 'lamp': if (e.smash) this.metal(2300, 0.4, 0.1 * v, P); else this.tone(600, 0.2, 0.04 * v, { ...P, to: 900 }); break; case 'line': case 'lineA': this.metal(e.t === 'line' ? 420 : 520, 0.3, 0.09); break; case 'snap': this.metal(700, 0.3, 0.16 * v, P); break; case 'lure': case 'chime': [0, 4, 7, 12, 7, 4].forEach((n, i) => this.tone(hz(81 + n), 0.35, 0.06 * v, { ...P, t: t + i * 0.13 })); break;
      case 'empty': this.tone(130, 0.07, 0.12, { type: 'square', lp: 500 }); break; case 'heal': case 'healed': this.tone(330, 0.5, 0.09, { to: 495 }); break; case 'land': this.tone(85, 0.14, 0.2, { to: 45 }); break; case 'zip': this.noise(1900, 0.8, 0.12, { to: 3600 }); break; case 'hydrant': this.noise(900, 1.6, 0.25 * v, P); break; case 'dismantle': case 'work': [0, 0.2, 0.4].forEach((q) => this.metal(480, 0.1, 0.07, { t: t + q })); break; case 'dismantled': this.metal(200, 0.8, 0.2 * v, P); break;
      case 'bossStart': this.bell(hz(38), 4.5, 0.4); this.tone(55, 2, 0.3, { to: 38 }); break; case 'bossPhase': this.bell(hz(45), 3, 0.3); this.noise(700, 1.2, 0.35, { to: 3000 }); break; case 'bossDown': this.bell(hz(50), 5, 0.35); [0, 7, 12, 16].forEach((n, i) => this.held(hz(50 + n), t + 0.6 + i * 0.2, 3.5, 0.09, this.sfx, 'sawtooth', 900, 0.4)); break; case 'heartVoice': this.tone(VOICE[e.v], 1.1, 0.26, { type: 'triangle' }); break;
      case 'down': this.tone(217, 1.8, 0.2, { to: 70, type: 'triangle' }); break; case 'ear': [0, 7, 12, 19, 24].forEach((n, i) => this.held(hz(57 + n), t + i * 0.22, 2, 0.06, this.sfx, 'triangle', 2600, 0.2)); break; case 'mount': this.metal(1300, 0.3, 0.09); this.metal(1300, 0.4, 0.09, { t: t + 0.15 }); break; case 'warp': this.noise(400, 0.7, 0.2, { to: 160 }); break; case 'sayNext': case 'ui': this.tone(620, 0.05, 0.05, { type: 'triangle' }); break; case 'tick': this.tone(870, 0.08, 0.07); break; case 'camp': this.noise(800, 0.8, 0.08); this.tone(290, 0.9, 0.08); break;
      case 'finale': if (e.which === 'silenzio') this.held(A(-12), t, 5, 0.2, this.sfx, 'sawtooth', 500, 0.3); else if (e.which === 'la') this.held(A(0), t, 6, 0.2, this.sfx, 'sawtooth', 1200, 1.5); else [0, 5, 9, 14, 17, 21].forEach((n, i) => this.held(hz(57 + n), t + i * 0.45, 7 - i * 0.4, 0.07, this.sfx, 'triangle', 2400, 0.6)); break;
    }
  }
  ui() { if (this.ctx?.state === 'running') this.tone(700, 0.05, 0.06, { type: 'triangle' }); }

  frame(sim, yaw, dt, paused) {
    const c = this.ctx; if (!c || c.state !== 'running') return; this.yaw = yaw; if (sim) this.mood(sim); this.schedule(); const t = c.currentTime, S = (g, v, k = 0.12) => g.gain.setTargetAtTime(v, t, k); if (!sim) return; const p = sim.player, live = !paused;
    S(this.wind.g, live ? (p.z > 236 ? 0.05 : 0.03 + clamp(p.y / 30) * 0.09) : 0.015, 0.6); this.wind.b.frequency.setTargetAtTime(240 + 120 * Math.sin(t * 0.31) + clamp(p.y / 30) * 300, t, 0.5); S(this.rain.g, p.z > 236 ? 0 : sim.rain * 0.07, 0.6); S(this.spray.g, live && p.tool === 'mantice' && p.held > 0 && sim.ammo[p.essence] > 0 ? 0.22 : 0, 0.05); this.wet.gain.setTargetAtTime(p.z > 236 ? 0.8 : 0.35, t, 0.5);
    // the reed climbs with the thumb: this is how you aim by ear
    const n = live && p.aiming && p.tool === 'cannetta' && p.held > 0 ? noteAt(p.held) : -1; if (n >= 0) { this.reed.o.frequency.setTargetAtTime(VOICE[n], t, 0.012); S(this.reed.g, [0.15, 0.1, 0.05][n], 0.02); } else S(this.reed.g, 0, 0.03);
    // the closest machine hums its own pressure
    let m = null, bd = 20; if (live) for (const q of sim.machines) if (!q.gone && q.state !== 'stall') { const d = dist2(q, p) + Math.abs(q.y - p.y) * 2; if (d < bd) { bd = d; m = q; } } this.hum.o.frequency.setTargetAtTime(m ? (m.def.size > 1 ? 36 : 52) * (0.8 + m.gauge / 120) : 40, t, 0.2); this.hum.f.frequency.setTargetAtTime(m ? 160 + m.gauge * 5 : 100, t, 0.2); S(this.hum.g, m ? 0.10 * (1 - bd / 20) ** 1.5 : 0, 0.2); void dt;
  }
}
const A = (n) => 435 * 2 ** (n / 12);
