/* Crochet Studio 3D — quiet procedural WebAudio feedback */

export class CrochetAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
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
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    if (!this.muted) this.ensure();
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
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'step':
        this.tone({ type: 'triangle', freq: 620, endFreq: 760, duration: 0.08, gain: 0.06 });
        break;
      case 'start':
        [392, 523.25, 659.25].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.14, gain: 0.08, delay: i * 0.07 }));
        break;
      case 'pause':
        this.tone({ type: 'sine', freq: 440, endFreq: 300, duration: 0.18, gain: 0.08 });
        break;
      case 'resume':
        this.tone({ type: 'sine', freq: 330, endFreq: 440, duration: 0.14, gain: 0.08 });
        break;
      case 'perfect':
        this.tone({ type: 'triangle', freq: 740, duration: 0.07, gain: 0.09 });
        this.tone({ type: 'triangle', freq: 1108.7, duration: 0.11, gain: 0.08, delay: 0.055 });
        break;
      case 'good':
        this.tone({ type: 'sine', freq: 523.25, endFreq: 620, duration: 0.09, gain: 0.08 });
        break;
      case 'miss':
        this.tone({ type: 'square', freq: 170, endFreq: 110, duration: 0.12, gain: 0.055 });
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.16, gain: 0.08, delay: i * 0.075 }));
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.2, gain: 0.085, delay: i * 0.09 }));
        break;
      case 'gameover':
        [392, 329.63, 261.63].forEach((f, i) => this.tone({ type: 'triangle', freq: f, duration: 0.24, gain: 0.08, delay: i * 0.14 }));
        break;
      case 'click':
        this.tone({ type: 'sine', freq: 660, duration: 0.045, gain: 0.045 });
        break;
      case 'reset':
        this.tone({ type: 'triangle', freq: 440, endFreq: 220, duration: 0.2, gain: 0.08 });
        break;
      default:
        this.tone({ type: 'sine', freq: 540, duration: 0.07, gain: 0.05 });
    }
  }

  close() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (err) { /* ignore */ }
      this.ctx = null;
      this.master = null;
    }
  }
}

export const audio = new CrochetAudio();
