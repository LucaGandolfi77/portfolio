/**
 * DarkOrbit Reborn — Procedural WebAudio Synth
 */

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
  }

  tone(freq0, freq1, dur = 0.09, type = 'sawtooth', vol = 0.08) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  noise(dur = 0.25, vol = 0.14) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'laser') this.tone(760, 260, 0.07, 'sawtooth', 0.05);
      else if (ev.type === 'rocket') this.tone(320, 110, 0.18, 'triangle', 0.09);
      else if (ev.type === 'explosion') this.noise(0.32, 0.16);
      else if (ev.type === 'nuke' || ev.type === 'smartbomb') { this.noise(0.55, 0.24); this.tone(110, 32, 0.45, 'sine', 0.18); }
      else if (ev.type === 'instantShield') { this.tone(360, 880, 0.22, 'triangle', 0.12); }
      else if (ev.type === 'empPulse') { this.tone(1100, 140, 0.35, 'sawtooth', 0.15); }
      else if (ev.type === 'pickup') this.tone(520, 980, 0.11, 'sine', 0.07);
      else if (ev.type === 'warp') this.tone(180, 1200, 0.35, 'sine', 0.1);
      else if (ev.type === 'levelUp') {
        this.tone(440, 660, 0.12, 'triangle', 0.1);
        setTimeout(() => this.tone(660, 880, 0.18, 'triangle', 0.1), 110);
      }
    }
  }
}

export const audio = new SoundFX();
