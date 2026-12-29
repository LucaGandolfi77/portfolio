/* Pinball Classic 3D — procedural WebAudio SFX and beat-synced table themes */

const THEMES = {
  orbital: { notes: [220, 277.18, 329.63, 440, 493.88, 659.25], wave: 'triangle', root: 110 },
  clockwork: { notes: [196, 233.08, 293.66, 349.23, 392, 466.16], wave: 'sine', root: 98 },
  abyssal: { notes: [174.61, 220, 261.63, 329.63, 392, 523.25], wave: 'sine', root: 87.31 },
  vinyl: { notes: [261.63, 311.13, 349.23, 392, 466.16, 523.25], wave: 'triangle', root: 130.81 }
};

export class PinballAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.tableId = 'orbital';
    this.theme = THEMES.orbital;
    this.lastBeat = -1;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      } catch (err) {
        this.ctx = null;
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  unlock() {
    this.ensure();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    if (!this.muted) this.ensure();
  }

  setTable(tableId) {
    this.tableId = THEMES[tableId] ? tableId : 'orbital';
    this.theme = THEMES[this.tableId];
    this.lastBeat = -1;
  }

  tone({ type = 'sine', freq = 440, endFreq = null, duration = 0.12, gain = 0.1, delay = 0 }) {
    if (this.muted) return;
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.03, freq = 1400, gain = 0.08, delay = 0 }) {
    if (this.muted) return;
    const ac = this.ensure();
    if (!ac) return;
    const count = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, count, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / count);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ac.createGain();
    const now = ac.currentTime + delay;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'launch':
        this.noise({ duration: 0.07, freq: 900, gain: 0.12 });
        this.tone({ type: 'triangle', freq: 140, endFreq: 520, duration: 0.22, gain: 0.13 });
        break;
      case 'flipper':
        this.noise({ duration: 0.022, freq: 1800, gain: 0.09 });
        this.tone({ type: 'triangle', freq: 190, endFreq: 68, duration: 0.055, gain: 0.11 });
        break;
      case 'bumper':
        this.tone({ type: 'sine', freq: 520, endFreq: 620, duration: 0.13, gain: 0.13 });
        this.tone({ type: 'triangle', freq: 260, endFreq: 140, duration: 0.1, gain: 0.09 });
        break;
      case 'sling':
        this.tone({ type: 'sine', freq: 880, endFreq: 1180, duration: 0.09, gain: 0.1 });
        break;
      case 'target':
        this.tone({ type: 'square', freq: 640, endFreq: 900, duration: 0.07, gain: 0.07 });
        break;
      case 'spinner':
        this.tone({ type: 'triangle', freq: 980, endFreq: 1240, duration: 0.06, gain: 0.06 });
        break;
      case 'sensor':
        this.tone({ type: 'sine', freq: 720, duration: 0.06, gain: 0.07 });
        break;
      case 'saucer':
        this.tone({ type: 'sine', freq: 480, endFreq: 720, duration: 0.16, gain: 0.1 });
        break;
      case 'kickback':
      case 'cannon':
        this.noise({ duration: 0.09, freq: 700, gain: 0.14 });
        this.tone({ type: 'sawtooth', freq: 180, endFreq: 520, duration: 0.2, gain: 0.11 });
        break;
      case 'cannonReady':
        this.tone({ type: 'triangle', freq: 392, endFreq: 784, duration: 0.18, gain: 0.11 });
        break;
      case 'jackpot':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.16, gain: 0.1, delay: i * 0.075 }));
        break;
      case 'skill':
      case 'mission':
        [659.25, 987.77, 1318.5].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.15, gain: 0.1, delay: i * 0.07 }));
        break;
      case 'multiball':
        [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone({ type: 'sawtooth', freq: f, duration: 0.18, gain: 0.07, delay: i * 0.06 }));
        break;
      case 'ballSave':
        this.tone({ type: 'sine', freq: 440, endFreq: 880, duration: 0.22, gain: 0.11 });
        break;
      case 'bell':
        this.tone({ type: 'sine', freq: 880, endFreq: 440, duration: 0.6, gain: 0.12 });
        this.tone({ type: 'sine', freq: 1320, endFreq: 660, duration: 0.45, gain: 0.05, delay: 0.02 });
        break;
      case 'tide':
      case 'warp':
        this.tone({ type: 'sine', freq: 260, endFreq: 720, duration: 0.28, gain: 0.08 });
        break;
      case 'beat':
        this.tone({ type: 'triangle', freq: 1046.5, duration: 0.07, gain: 0.07 });
        break;
      case 'scratch':
      case 'timeDilation':
      case 'move':
        this.tone({ type: 'sawtooth', freq: 220, endFreq: 880, duration: 0.3, gain: 0.08 });
        break;
      case 'tilt':
        this.noise({ duration: 0.16, freq: 300, gain: 0.12 });
        this.tone({ type: 'sawtooth', freq: 160, endFreq: 70, duration: 0.3, gain: 0.1 });
        break;
      case 'drain':
        this.tone({ type: 'sawtooth', freq: 360, endFreq: 85, duration: 0.38, gain: 0.08 });
        break;
      case 'gameover':
        [392, 329.63, 261.63, 196].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.28, gain: 0.1, delay: i * 0.16 }));
        break;
      case 'start':
        this.tone({ type: 'triangle', freq: 440, endFreq: 880, duration: 0.2, gain: 0.1 });
        break;
      default:
        this.tone({ type: 'sine', freq: 520, duration: 0.08, gain: 0.06 });
    }
  }

  beat(beatIndex, bpm) {
    if (this.muted || beatIndex === this.lastBeat) return;
    this.lastBeat = beatIndex;
    const ac = this.ensure();
    if (!ac) return;
    const notes = this.theme.notes;
    const step = ((beatIndex % 8) + 8) % 8;
    this.tone({ type: 'sine', freq: 74, endFreq: 48, duration: 0.12, gain: 0.1 });
    if (beatIndex % 2 === 1) this.noise({ duration: 0.035, freq: 1800, gain: 0.04 });
    const note = notes[step % notes.length] * (step >= 4 ? 0.5 : 1);
    this.tone({ type: this.theme.wave, freq: note, duration: 0.16, gain: 0.045 });
    if (step % 4 === 0) this.tone({ type: 'sine', freq: this.theme.root, duration: 0.3, gain: 0.06 });
  }

  close() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (err) { /* ignore */ }
      this.ctx = null;
      this.master = null;
    }
  }
}

export const audio = new PinballAudio();
