/* Audio Neural Analysis — Web Audio engine: mic, file playback and synthetic genre demo loops */

import { GENRE_ORDER } from './config.js';

export function audioError(code, cause) {
  const error = new Error(code);
  error.code = code;
  error.cause = cause;
  return error;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function demoRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_SYNTH = {
  rock: { props: [0.28, 0.26, 0.24, 0.14, 0.08], counts: [16, 20, 22, 18, 12], bias: 0.45, ampVar: 0.25, depth: 0.25, quantize: false, seed: 1103 },
  classical: { props: [0.10, 0.17, 0.21, 0.23, 0.29], counts: [28, 30, 34, 30, 20], bias: 0.6, ampVar: 0.25, depth: 0.05, quantize: true, seed: 2207 },
  jazz: { props: [0.08, 0.20, 0.28, 0.27, 0.13], counts: [18, 20, 24, 20, 14], bias: 0.52, ampVar: 0.3, depth: 0.25, quantize: false, seed: 3301 },
  electronic: { props: [0.52, 0.26, 0.14, 0.06, 0.02], counts: [26, 26, 26, 22, 16], bias: 0.4, ampVar: 0.25, depth: 0.04, quantize: true, seed: 4409 }
};

/** Deterministic 2-second shaped synthetic loop per genre, routed through the same analyser. */
export function makeDemoData(genre, sampleRate, duration = 2.0) {
  const len = Math.floor(sampleRate * duration);
  const data = new Float32Array(len);
  const spec = DEMO_SYNTH[genre] || DEMO_SYNTH.rock;
  const nyq = sampleRate / 2;
  const bands = [[0, 0.04], [0.04, 0.15], [0.15, 0.45], [0.45, 0.8], [0.8, 1.0]];
  const rand = demoRng(spec.seed);
  const binSize = sampleRate / 512;
  const TAU = Math.PI * 2;

  const partials = [];
  for (let k = 0; k < 5; k += 1) {
    const [lo, hi] = bands[k];
    const count = spec.counts[k];
    for (let i = 0; i < count; i += 1) {
      const u = spec.bias + (1 - spec.bias) * (0.5 * rand() + 0.5 * rand());
      let freq = (lo + (hi - lo) * Math.min(1, u)) * nyq;
      if (spec.quantize) {
        const minBin = Math.max(1, Math.ceil(lo * 256));
        const maxBin = Math.min(254, Math.floor(hi * 256));
        const bin = Math.max(minBin, Math.min(maxBin, Math.round(freq / binSize)));
        freq = bin * binSize;
      }
      freq = Math.max(20, Math.min(0.992 * nyq, freq));
      const spread = spec.ampVar;
      const amp = Math.sqrt(Math.max(1e-6, spec.props[k]) / count) * (1 - spread / 2 + spread * rand());
      partials.push({
        freq,
        amp,
        phase: rand() * TAU,
        lfo: 1.2 + rand() * 4.4,
        lfoPhase: rand() * TAU
      });
    }
  }

  for (const p of partials) {
    const step = TAU * p.freq / sampleRate;
    const cosStep = Math.cos(step);
    const sinStep = Math.sin(step);
    let s = Math.sin(p.phase);
    let c = Math.cos(p.phase);
    const lstep = TAU * p.lfo / sampleRate;
    const lcos = Math.cos(lstep);
    const lsin = Math.sin(lstep);
    let ls = Math.sin(p.lfoPhase);
    let lc = Math.cos(p.lfoPhase);
    const depth = spec.depth;
    for (let i = 0; i < len; i += 1) {
      const mod = depth > 0 ? (1 - depth + depth * (0.5 + 0.5 * ls)) : 1;
      data[i] += p.amp * mod * s;
      const ns = s * cosStep + c * sinStep;
      c = c * cosStep - s * sinStep;
      s = ns;
      if (depth > 0) {
        const nl = ls * lcos + lc * lsin;
        lc = lc * lcos - ls * lsin;
        ls = nl;
      }
    }
  }

  let peak = 0;
  for (let i = 0; i < len; i += 1) {
    const v = data[i];
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  const norm = 0.55 / (peak || 1);
  const fadeLen = Math.max(1, Math.floor(sampleRate * 0.01));
  for (let i = 0; i < len; i += 1) {
    const fade = Math.min(1, i / fadeLen) * Math.min(1, (len - i) / fadeLen);
    data[i] = clamp(data[i] * norm * fade, -0.92, 0.92);
  }
  return data;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.masterGain = null;
    this.micStream = null;
    this.micSource = null;
    this.sourceNode = null;
    this.mode = 'idle';
    this.demoGenre = null;
    this.running = false;
    this.startedAt = 0;
    this.onEnd = null;
    this.DB = null;
    this.TD = null;
    this.binCount = 0;
    this.demoCache = new Map();
  }

  ensureContext() {
    if (this.ctx) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    this.ctx = new Ctx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = window.innerWidth < 760 ? 256 : 512;
    this.analyser.smoothingTimeConstant = 0.6;
    this.binCount = this.analyser.frequencyBinCount;
    this.DB = new Float32Array(this.binCount);
    this.TD = new Float32Array(this.analyser.fftSize);
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.5;
    this.masterGain.connect(this.ctx.destination);
    return true;
  }

  async resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch (e) { /* ignore */ }
    }
  }

  disconnectAll() {
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (e) { /* ignore */ }
      this.micSource = null;
    }
    if (this.sourceNode) {
      const src = this.sourceNode;
      this.sourceNode = null;
      try { src.onended = null; } catch (e) { /* ignore */ }
      try { src.stop(); } catch (e) { /* ignore */ }
      try { src.disconnect(); } catch (e) { /* ignore */ }
    }
  }

  stop() {
    this.disconnectAll();
    this.running = false;
    this.mode = 'idle';
    this.demoGenre = null;
  }

  async startMic() {
    if (!this.ensureContext()) throw audioError('unsupported');
    await this.resume();
    this.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw audioError('unsupported');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false
      });
    } catch (error) {
      const name = error && error.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') throw audioError('denied', error);
      if (name === 'NotFoundError' || name === 'OverconstrainedError') throw audioError('nodevice', error);
      throw audioError('mic', error);
    }
    this.stop();
    this.micStream = stream;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.analyser);
    this.mode = 'mic';
    this.running = true;
    this.startedAt = performance.now();
  }

  async startFile(file) {
    if (!this.ensureContext()) throw audioError('unsupported');
    await this.resume();
    this.stop();
    let buffer;
    try {
      buffer = await file.arrayBuffer();
    } catch (error) {
      throw audioError('file', error);
    }
    let decoded;
    try {
      decoded = await this.ctx.decodeAudioData(buffer.slice(0));
    } catch (error) {
      throw audioError('decode', error);
    }
    this.stop();
    const source = this.ctx.createBufferSource();
    source.buffer = decoded;
    source.loop = false;
    source.connect(this.analyser);
    source.connect(this.masterGain);
    source.onended = () => {
      if (this.sourceNode !== source) return;
      this.stop();
      if (typeof this.onEnd === 'function') this.onEnd();
    };
    this.sourceNode = source;
    this.mode = 'file';
    this.demoGenre = null;
    this.running = true;
    this.startedAt = performance.now();
    source.start(0);
  }

  demoBuffer(genre) {
    if (this.demoCache.has(genre)) return this.demoCache.get(genre);
    const sampleRate = this.ctx.sampleRate;
    const data = makeDemoData(genre, sampleRate);
    const buffer = this.ctx.createBuffer(1, data.length, sampleRate);
    buffer.copyToChannel(data, 0);
    this.demoCache.set(genre, buffer);
    return buffer;
  }

  async startDemo(genre) {
    if (!GENRE_ORDER.includes(genre)) genre = 'rock';
    if (!this.ensureContext()) throw audioError('unsupported');
    await this.resume();
    this.stop();
    const source = this.ctx.createBufferSource();
    source.buffer = this.demoBuffer(genre);
    source.loop = true;
    source.connect(this.analyser);
    source.connect(this.masterGain);
    this.sourceNode = source;
    this.mode = 'demo';
    this.demoGenre = genre;
    this.running = true;
    this.startedAt = performance.now();
    source.start(0);
  }

  /** Fill DB and TD with the latest analyser frame; returns null if idle. */
  sample() {
    if (!this.running || !this.analyser || !this.DB || !this.TD) return null;
    this.analyser.getFloatTimeDomainData(this.TD);
    this.analyser.getFloatFrequencyData(this.DB);
    return { db: this.DB, td: this.TD };
  }
}
