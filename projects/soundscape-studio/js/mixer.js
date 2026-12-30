/* Soundscape Studio 3D — procedural Web Audio mixer (zero files, zero network)
 *
 * Chain: layer graphs -> bus -> lowshelf (bass) -> highshelf (treble) -> pan
 *        -> master gain -> analyser -> destination.
 * AudioContext is created lazily on the first user gesture; without Web Audio
 * the UI and visual garden keep working with synthetic levels.
 */
import { LAYER_IDS } from './config.js';
import { activeLayerIds, clamp, normalizeSettings } from './model.js';

const DEFAULT_SETTINGS = normalizeSettings({});

export class SoundscapeMixer {
  constructor() {
    this.ctx = null;
    this.available = typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
    this.built = false;
    this.playing = false;
    this.settings = DEFAULT_SETTINGS;
    this.layerGraphs = {};
    this.detailTimers = {};
    this.timeData = null;
    this.analyser = null;
    this.master = null;
    this.bass = null;
    this.treble = null;
    this.panner = null;
    this.bus = null;
    this.noise = null;
    this.ctxState = 'uninitialized';
  }

  async unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && this.ctx.resume) {
        try { await this.ctx.resume(); } catch (err) { /* ignore */ }
      }
      this.ctxState = this.ctx.state;
      return true;
    }
    if (!this.available) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.buildGraph();
      this.ctxState = this.ctx.state;
      this.apply(this.settings, this.playing);
      if (this.ctx.state === 'suspended' && this.ctx.resume) {
        try { await this.ctx.resume(); } catch (err) { /* ignore */ }
      }
      this.ctxState = this.ctx.state;
      return true;
    } catch (err) {
      this.available = false;
      this.ctx = null;
      this.ctxState = 'unavailable';
      return false;
    }
  }

  makeNoise(kind, seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = buf.getChannelData(ch);
      if (kind === 'white') {
        for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
      } else if (kind === 'brown') {
        let last = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.2;
        }
      } else {
        let b0 = 0; let b1 = 0; let b2 = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.963 * b1 + w * 0.2965164;
          b2 = 0.57 * b2 + w * 1.0526913;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
        }
      }
    }
    return buf;
  }

  buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.settings.master;
    this.bass = ctx.createBiquadFilter();
    this.bass.type = 'lowshelf';
    this.bass.frequency.value = 280;
    this.bass.gain.value = this.settings.bass;
    this.treble = ctx.createBiquadFilter();
    this.treble.type = 'highshelf';
    this.treble.frequency.value = 2800;
    this.treble.gain.value = this.settings.treble;
    this.panner = ctx.createStereoPanner();
    this.panner.pan.value = this.settings.pan;
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(this.bass);
    this.bass.connect(this.treble);
    this.treble.connect(this.panner);
    this.panner.connect(this.master);
    this.master.connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this.master.connect(this.analyser);
    this.timeData = new Uint8Array(this.analyser.fftSize);
    this.noise = {
      white: this.makeNoise('white', 4),
      pink: this.makeNoise('pink', 4),
      brown: this.makeNoise('brown', 4)
    };
    for (const id of LAYER_IDS) this.layerGraphs[id] = this.buildLayer(id);
    this.built = true;
  }

  buildLayer(id) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.bus);
    const nodes = [];
    const src = (kind, rate = 1) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise[kind];
      s.loop = true;
      if (rate !== 1) s.playbackRate.value = rate;
      s.start();
      nodes.push(s);
      return s;
    };
    const filt = (type, freq, q = 0.7, gain = 0) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      f.gain.value = gain;
      nodes.push(f);
      return f;
    };
    const gain = (value) => {
      const g = ctx.createGain();
      g.gain.value = value;
      nodes.push(g);
      return g;
    };
    const lfo = (rate, depth, target, base) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = rate;
      const d = ctx.createGain();
      d.gain.value = depth;
      target.value = base;
      osc.connect(d);
      d.connect(target);
      osc.start();
      nodes.push(osc, d);
      return osc;
    };

    if (id === 'rain') {
      const n = src('white');
      const hp = filt('highpass', 700, 0.6);
      const lp = filt('lowpass', 3400, 0.5);
      const g = gain(0.38);
      n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out);
      const rumble = src('brown');
      const lp2 = filt('lowpass', 480, 0.6);
      const g2 = gain(0.24);
      rumble.connect(lp2); lp2.connect(g2); g2.connect(out);
    } else if (id === 'forest') {
      const wind = src('pink');
      const bp = filt('bandpass', 820, 0.55);
      const g = gain(0.34);
      wind.connect(bp); bp.connect(g); g.connect(out);
      lfo(0.12, 0.11, g.gain, 0.34);
      const leaves = src('brown');
      const lp = filt('lowpass', 360, 0.6);
      const g2 = gain(0.16);
      leaves.connect(lp); lp.connect(g2); g2.connect(out);
    } else if (id === 'ocean') {
      const swell = src('brown', 0.86);
      const lp = filt('lowpass', 420, 0.5);
      const g = gain(0.5);
      swell.connect(lp); lp.connect(g); g.connect(out);
      lfo(0.085, 0.24, g.gain, 0.5);
      lfo(0.085, 120, lp.frequency, 420);
      const foam = src('white', 0.92);
      const bp = filt('bandpass', 1300, 0.5);
      const g2 = gain(0.07);
      foam.connect(bp); bp.connect(g2); g2.connect(out);
      lfo(0.085, 0.05, g2.gain, 0.07);
    } else if (id === 'fire') {
      const warm = src('brown');
      const lp = filt('lowpass', 190, 0.6);
      const g = gain(0.24);
      warm.connect(lp); lp.connect(g); g.connect(out);
      const hiss = src('white');
      const bp = filt('bandpass', 1500, 0.8);
      const g2 = gain(0.06);
      hiss.connect(bp); bp.connect(g2); g2.connect(out);
      lfo(7.5, 0.012, g2.gain, 0.06);
    } else if (id === 'night') {
      const wind = src('brown');
      const lp = filt('lowpass', 300, 0.6);
      const g = gain(0.09);
      wind.connect(lp); lp.connect(g); g.connect(out);
      lfo(0.07, 0.035, g.gain, 0.09);
    } else if (id === 'stream') {
      const water = src('white');
      const bp = filt('bandpass', 1400, 0.75);
      const g = gain(0.3);
      water.connect(bp); bp.connect(g); g.connect(out);
      lfo(0.9, 0.05, g.gain, 0.3);
      const sparkle = src('white', 1.08);
      const bp2 = filt('bandpass', 2900, 1.2);
      const g2 = gain(0.12);
      sparkle.connect(bp2); bp2.connect(g2); g2.connect(out);
    }
    return { out, nodes };
  }

  apply(settings, playing) {
    this.settings = normalizeSettings(settings || this.settings);
    this.playing = Boolean(playing);
    if (!this.ctx || !this.built) return;
    const now = this.ctx.currentTime;
    const smoothing = 0.08;
    const at = (param, value) => {
      try { param.setTargetAtTime(value, now, smoothing); } catch (err) { param.value = value; }
    };
    at(this.master.gain, this.settings.master);
    at(this.bass.gain, this.settings.bass);
    at(this.treble.gain, this.settings.treble);
    at(this.panner.pan, this.settings.pan);
    for (const id of LAYER_IDS) {
      const entry = this.settings.layers[id];
      const graph = this.layerGraphs[id];
      if (!graph) continue;
      const target = this.playing && entry.on ? entry.volume : 0;
      at(graph.out.gain, target);
    }
    this.syncDetails();
  }

  isAudible(id) {
    const entry = this.settings.layers[id];
    return Boolean(this.playing && entry && entry.on && entry.volume > 0.001);
  }

  syncDetails() {
    const details = {
      rain: { min: 110, max: 340, first: 180, fn: (dest) => this.droplet(dest) },
      forest: { min: 2200, max: 5200, first: 900, fn: (dest) => this.birdCall(dest) },
      fire: { min: 70, max: 280, first: 120, fn: (dest) => this.crackle(dest) },
      night: { min: 700, max: 2100, first: 350, fn: (dest) => this.cricket(dest) },
      stream: { min: 80, max: 240, first: 100, fn: (dest) => this.bubble(dest) }
    };
    for (const id of Object.keys(details)) {
      const should = this.built && this.isAudible(id);
      const hasTimer = Boolean(this.detailTimers[id]);
      if (should && !hasTimer) {
        const def = details[id];
        const loop = () => {
          if (!this.isAudible(id)) {
            delete this.detailTimers[id];
            return;
          }
          const graph = this.layerGraphs[id];
          try { if (graph) def.fn(graph.out); } catch (err) { /* ignore */ }
          const delay = def.min + Math.random() * (def.max - def.min);
          this.detailTimers[id] = setTimeout(loop, delay);
        };
        this.detailTimers[id] = setTimeout(loop, def.first);
      } else if (!should && hasTimer) {
        clearTimeout(this.detailTimers[id]);
        delete this.detailTimers[id];
      }
    }
  }

  pulseTone({ freq, endFreq, dur, vol, delay = 0, type = 'sine', dest = null }) {
    if (!this.ctx) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.02, dur * 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(dest || this.bus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (err) { /* ignore */ }
  }

  noiseBurst({ dur = 0.05, vol = 0.1, freq = 1800, q = 0.8, delay = 0, dest = null }) {
    if (!this.ctx || !this.noise) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noise.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(dest || this.bus);
      src.start(t0, Math.random() * 3.4, dur + 0.03);
      src.stop(t0 + dur + 0.04);
    } catch (err) { /* ignore */ }
  }

  droplet(dest) {
    this.pulseTone({
      dest,
      freq: 900 + Math.random() * 1100,
      endFreq: 420 + Math.random() * 300,
      dur: 0.07 + Math.random() * 0.04,
      vol: 0.018 + Math.random() * 0.016
    });
  }

  birdCall(dest) {
    const notes = 1 + Math.floor(Math.random() * 3);
    const base = 1900 + Math.random() * 1100;
    for (let i = 0; i < notes; i += 1) {
      this.pulseTone({
        dest,
        freq: base + Math.random() * 240,
        endFreq: base + 500 + Math.random() * 900,
        dur: 0.075 + Math.random() * 0.05,
        vol: 0.022 + Math.random() * 0.014,
        delay: i * (0.11 + Math.random() * 0.05)
      });
    }
  }

  crackle(dest) {
    this.noiseBurst({
      dest,
      dur: 0.018 + Math.random() * 0.035,
      vol: 0.045 + Math.random() * 0.07,
      freq: 1300 + Math.random() * 2200,
      q: 0.7 + Math.random() * 1.2
    });
    if (Math.random() < 0.16) {
      this.pulseTone({ dest, freq: 140 + Math.random() * 80, endFreq: 70, dur: 0.13, vol: 0.04 });
    }
  }

  cricket(dest) {
    const base = 3800 + Math.random() * 700;
    const pulses = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < pulses; i += 1) {
      this.pulseTone({
        dest,
        freq: base + Math.random() * 180,
        dur: 0.022,
        vol: 0.02 + Math.random() * 0.01,
        delay: i * 0.042
      });
    }
  }

  bubble(dest) {
    this.pulseTone({
      dest,
      freq: 480 + Math.random() * 640,
      endFreq: 760 + Math.random() * 900,
      dur: 0.035 + Math.random() * 0.04,
      vol: 0.016 + Math.random() * 0.016
    });
  }

  async chime() {
    try {
      if (!this.ctx) {
        const ok = await this.unlock();
        if (!ok) return false;
      }
      if (this.ctx && this.ctx.state === 'suspended' && this.ctx.resume) {
        try { await this.ctx.resume(); } catch (err) { /* ignore */ }
      }
      if (!this.ctx) return false;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + 0.04;
      [880, 1108.73, 1318.51].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        const start = t0 + i * 0.16;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
        osc.connect(g);
        g.connect(this.master || ctx.destination);
        osc.start(start);
        osc.stop(start + 1.2);
      });
      return true;
    } catch (err) {
      return false;
    }
  }

  getLevel() {
    if (!this.ctx || !this.analyser || this.ctx.state !== 'running' || !this.playing) return 0;
    try {
      this.analyser.getByteTimeDomainData(this.timeData);
      let sum = 0;
      for (let i = 0; i < this.timeData.length; i += 1) {
        const v = (this.timeData[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.timeData.length);
      return clamp(rms * 3.4, 0, 1);
    } catch (err) {
      return 0;
    }
  }

  activeIds() {
    return activeLayerIds(this.settings.layers).filter((id) => this.isAudible(id));
  }

  debugInfo() {
    if (this.ctx) this.ctxState = this.ctx.state;
    return {
      available: this.available,
      ctxState: this.ctxState,
      built: this.built,
      playing: this.playing,
      active: this.activeIds(),
      level: Math.round(this.getLevel() * 1000) / 1000
    };
  }

  dispose() {
    Object.values(this.detailTimers).forEach((t) => clearTimeout(t));
    this.detailTimers = {};
    for (const graph of Object.values(this.layerGraphs)) {
      for (const node of graph.nodes || []) {
        try { if (node.stop) node.stop(); } catch (err) { /* ignore */ }
        try { node.disconnect(); } catch (err) { /* ignore */ }
      }
      try { graph.out.disconnect(); } catch (err) { /* ignore */ }
    }
    this.layerGraphs = {};
    if (this.ctx && this.ctx.close) {
      try { this.ctx.close(); } catch (err) { /* ignore */ }
    }
    this.ctx = null;
    this.built = false;
  }
}

export const mixer = new SoundscapeMixer();
export { DEFAULT_SETTINGS };
