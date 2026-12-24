/* Miraggio Hotel — audio originale sintetizzato con WebAudio: una musica per stanza (più morbida di notte),
   effetti e "voci" degli ospiti. Nessun file audio da scaricare. Parte al primo tocco (regola di iOS). */
const THEMES = {
  atrio: { bpm: 92, root: 57, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], wave: 'triangle', seed: 3 },
  sala_giochi: { bpm: 118, root: 60, scale: [0, 3, 5, 7, 10], prog: [0, 3, 4, 3], wave: 'square', seed: 7 },
  piscina: { bpm: 96, root: 62, scale: [0, 2, 4, 7, 9], prog: [0, 4, 5, 3], wave: 'sine', seed: 11 },
  discoteca: { bpm: 122, root: 55, scale: [0, 3, 5, 7, 10], prog: [0, 0, 3, 4], wave: 'sawtooth', seed: 13 },
  giardino: { bpm: 84, root: 64, scale: [0, 2, 4, 5, 7, 9], prog: [0, 3, 0, 4], wave: 'triangle', seed: 17 },
  bar: { bpm: 100, root: 58, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 6, 4], wave: 'triangle', seed: 19 },
  terrazza: { bpm: 76, root: 61, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], wave: 'sine', seed: 23 },
  cucina: { bpm: 108, root: 59, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], wave: 'triangle', seed: 29 },
  camera: { bpm: 72, root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 3, 5, 4], wave: 'sine', seed: 31 },
  registro: { bpm: 66, root: 56, scale: [0, 2, 3, 7, 8], prog: [0, 5, 3, 4], wave: 'sine', seed: 37 },
  piazzale: { bpm: 88, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 1, 4], wave: 'triangle', seed: 41 },
  spiaggia: { bpm: 80, root: 57, scale: [0, 2, 4, 7, 9], prog: [0, 3, 0, 4], wave: 'sine', seed: 43 },
  faro: { bpm: 68, root: 62, scale: [0, 2, 5, 7, 9], prog: [0, 3, 4, 3], wave: 'sine', seed: 47 }
};
const VOICE = { eh: 180, player: 260 };

export class Audio {
  constructor(settings) { this.settings = settings; this.ctx = null; this.timer = null; this.theme = null; this.step = 0; this.nextT = 0; this.night = false; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
    this.lp = this.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 5000; this.lp.connect(this.musicBus);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.apply(this.settings);
    if (this.room) this.music(this.room, this.phase);
  }
  apply(st) {
    this.settings = st;
    if (!this.ctx) return;
    this.musicBus.gain.value = st.music ? 0.32 : 0;
    this.sfxBus.gain.value = st.sound ? 0.6 : 0;
  }
  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  suspend() { if (this.ctx) this.ctx.suspend(); }
  resume() { if (this.ctx) this.ctx.resume(); }
  duck(on) { if (this.ctx) this.musicBus.gain.setTargetAtTime(this.settings.music ? (on ? 0.08 : 0.32) : 0, this.ctx.currentTime, 0.2); }

  tone(freq, t, dur, { type = 'sine', gain = 0.2, bus = this.sfxBus, attack = 0.005, slide = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(t, dur, gain = 0.2, freq = 1200) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(this.sfxBus);
    s.start(t);
  }
  sfx(name) {
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime + 0.01;
    const T = (f, d, o) => this.tone(f, t + (o && o.at || 0), d, o);
    switch (name) {
      case 'tap': T(660, 0.06, { type: 'triangle', gain: 0.12 }); break;
      case 'coin': T(988, 0.08, { type: 'square', gain: 0.08 }); T(1319, 0.18, { type: 'square', gain: 0.08, at: 0.07 }); break;
      case 'heart': case 'love': [523, 659, 784].forEach((f, i) => T(f, 0.2, { type: 'triangle', gain: 0.12, at: i * 0.07 })); break;
      case 'key': case 'win': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.3, { type: 'triangle', gain: 0.14, at: i * 0.09 })); break;
      case 'badge': case 'change': [784, 988, 1175].forEach((f, i) => T(f, 0.25, { type: 'sine', gain: 0.14, at: i * 0.08 })); break;
      case 'sparkle': [1568, 2093, 2637].forEach((f, i) => T(f, 0.12, { type: 'sine', gain: 0.08, at: i * 0.05 })); break;
      case 'door': this.noise(t, 0.18, 0.12, 500); T(220, 0.15, { type: 'sine', gain: 0.1, slide: 0.7 }); break;
      case 'splash': this.noise(t, 0.4, 0.25, 900); break;
      case 'nope': T(220, 0.15, { type: 'square', gain: 0.06, slide: 0.8 }); break;
      case 'sit': case 'place': T(330, 0.08, { type: 'triangle', gain: 0.12 }); break;
      case 'emote': T(587, 0.1, { type: 'triangle', gain: 0.1 }); T(880, 0.12, { type: 'triangle', gain: 0.1, at: 0.08 }); break;
      case 'flip': T(500, 0.05, { type: 'triangle', gain: 0.1, slide: 1.5 }); break;
      case 'pair': T(784, 0.12, { type: 'sine', gain: 0.12 }); T(1175, 0.16, { type: 'sine', gain: 0.12, at: 0.08 }); break;
      case 'shoo': this.noise(t, 0.12, 0.15, 2200); T(900, 0.1, { type: 'square', gain: 0.05, slide: 1.6 }); break;
      case 'hit': T(660, 0.08, { type: 'square', gain: 0.07 }); break;
      case 'perfect': T(880, 0.1, { type: 'square', gain: 0.08 }); T(1320, 0.1, { type: 'square', gain: 0.06, at: 0.05 }); break;
      case 'rest': [392, 330, 262].forEach((f, i) => T(f, 0.4, { type: 'sine', gain: 0.1, at: i * 0.18 })); break;
      default: break;
    }
  }
  /* borbottio: sillabe brevi all'altezza della voce dell'ospite */
  voice(kind) {
    if (!this.ctx || !this.settings.sound || !kind) return;
    const base = VOICE[kind] || 140 + (hash(kind) % 9) * 22;
    const t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < 4; i++) this.tone(base * (1 + ((hash(kind + i) % 5) - 2) * 0.06), t + i * 0.075, 0.06, { type: 'triangle', gain: 0.05 });
  }

  music(room, phase) {
    this.room = room; this.phase = phase;
    if (!this.ctx) return;
    this.theme = THEMES[room] || THEMES.atrio;
    this.night = phase === 'notte' || phase === 'sera';
    this.lp.frequency.setTargetAtTime(this.night ? 1400 : 5000, this.ctx.currentTime, 0.8);
    this.melody = makeMelody(this.theme);
    if (!this.timer) {
      this.nextT = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 50);
    }
  }
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.theme) return;
    const th = this.theme;
    const sp = 60 / (th.bpm * (this.night ? 0.9 : 1)) / 2;   // ottavi
    while (this.nextT < this.ctx.currentTime + 0.2) {
      const st = this.step % 32;
      const bar = Math.floor(this.step / 8) % th.prog.length;
      const deg = th.prog[bar];
      const chordRoot = th.root + th.scale[deg % th.scale.length] + (deg >= th.scale.length ? 12 : 0);
      const o = { bus: this.lp };
      if (st % 8 === 0) {
        this.tone(mtof(chordRoot - 24), this.nextT, sp * 3.5, { type: 'triangle', gain: 0.16, ...o });
        for (const k of [0, 4, 7]) this.tone(mtof(chordRoot + k - 12), this.nextT, sp * 7.5, { type: 'sine', gain: 0.035, attack: 0.08, ...o });
      }
      if (st % 8 === 4) this.tone(mtof(chordRoot - 17), this.nextT, sp * 2, { type: 'triangle', gain: 0.1, ...o });
      const n = this.melody[st];
      if (n != null) this.tone(mtof(th.root + n), this.nextT, sp * 1.6, { type: th.wave, gain: th.wave === 'square' || th.wave === 'sawtooth' ? 0.025 : 0.06, ...o });
      if (!this.night && (th.bpm > 100) && st % 2 === 0) this.noiseHat(this.nextT);
      this.nextT += sp;
      this.step++;
    }
  }
  noiseHat(t) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * 0.03);
    if (!this.hatBuf) { this.hatBuf = c.createBuffer(1, len, c.sampleRate); const d = this.hatBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); }
    const s = c.createBufferSource(); s.buffer = this.hatBuf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(this.lp); s.start(t);
  }
  /* battito per il Ritmo: clic regolari a partire da start */
  beat(start, beat, count) {
    if (!this.ctx) return;
    this.duck(true);
    this.beatNodes = [];
    for (let i = 0; i < count; i++) this.tone(i % 4 ? 880 : 1320, start + 2 + i * beat - 2 * beat * 0 + 0, 0.05, { type: 'square', gain: 0.05 });
  }
  stopBeat() { this.duck(false); }
}

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function hash(s) { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; }
function makeMelody(th) {
  let x = th.seed;
  const rnd = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const out = [];
  let i = 2;
  for (let s = 0; s < 32; s++) {
    if (rnd() < 0.38) { out.push(null); continue; }
    i = Math.max(0, Math.min(th.scale.length * 2 - 1, i + Math.round((rnd() - 0.5) * 3)));
    out.push(th.scale[i % th.scale.length] + (i >= th.scale.length ? 12 : 0));
  }
  return out;
}
