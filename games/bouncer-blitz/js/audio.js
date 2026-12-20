// Zero-dependency procedural Web Audio API sound engine for retro-modern arcade feedback.
import { STORAGE_KEYS } from './config.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = localStorage.getItem(STORAGE_KEYS.MUTED) === '1';
    this.lastShotAt = 0;
    this.lastHitAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this._createNoiseBuffer(0.6);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    try {
      localStorage.setItem(STORAGE_KEYS.MUTED, this.muted ? '1' : '0');
    } catch (_) {}
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playPickup();
    }
    return this.muted;
  }

  _canPlay() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  _createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playAKShot(overdrive = false, piercing = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShotAt < 0.032) return;
    this.lastShotAt = now;

    // 1. Punchy low-mid barrel thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = piercing ? 'sawtooth' : 'triangle';
    const baseFreq = (overdrive ? 195 : 165) + (Math.random() - 0.5) * 24;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    oscGain.gain.setValueAtTime(0.24, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oscGain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);

    // 2. Crisp gunfire crack (bandpass-filtered noise)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(piercing ? 2400 : 1550 + Math.random() * 350, now);
    filter.Q.value = 0.9;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    noise.connect(filter).connect(nGain).connect(this.ctx.destination);
    noise.start(now, Math.random() * 0.2, 0.08);

    // 3. Subtle metallic bolt snap
    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(piercing ? 3100 : 2100, now);
    click.frequency.exponentialRampToValueAtTime(900, now + 0.025);
    cGain.gain.setValueAtTime(0.055, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    click.connect(cGain).connect(this.ctx.destination);
    click.start(now);
    click.stop(now + 0.03);
  }

  /** Per-gun voice: rifle and smg reuse the AK crack, the rest get their own synth. */
  playGunShot(kind = 'rifle', overdrive = false, piercing = false) {
    if (kind === 'rifle') return this.playAKShot(overdrive, piercing);
    if (!this._canPlay()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const minGap = kind === 'flame' ? 0.09 : (kind === 'smg' ? 0.045 : 0.03);
    if (now - this.lastShotAt < minGap) return;
    this.lastShotAt = now;
    const noiseBurst = (freq, q, vol, dur, type = 'bandpass') => {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, now);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(f).connect(g).connect(ctx.destination);
      n.start(now, Math.random() * 0.3, dur + 0.02);
    };
    const thump = (f0, f1, vol, dur, type = 'triangle') => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, now);
      o.frequency.exponentialRampToValueAtTime(f1, now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + dur + 0.02);
    };
    if (kind === 'smg') {
      thump(240 + Math.random() * 30, 70, 0.14, 0.05);
      noiseBurst(2600, 1.1, 0.16, 0.05);
    } else if (kind === 'shotgun') {
      thump(120, 32, 0.34, 0.2);
      noiseBurst(900, 0.6, 0.4, 0.22, 'lowpass');
      noiseBurst(2400, 0.8, 0.18, 0.08);
    } else if (kind === 'cannon') {
      thump(95, 28, 0.38, 0.28, 'sawtooth');
      noiseBurst(1300, 0.7, 0.32, 0.16);
    } else if (kind === 'launcher') {
      thump(180, 60, 0.26, 0.14, 'sine');
      noiseBurst(500, 0.8, 0.2, 0.12, 'lowpass');
    } else if (kind === 'flame') {
      noiseBurst(700 + Math.random() * 300, 0.5, 0.12, 0.12, 'lowpass');
    }
  }

  playReloadStart() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    // Metallic mag release click-clack
    this._metalClick(now, 1450, 720, 0.045, 0.14);
    this._metalClick(now + 0.085, 980, 440, 0.055, 0.12);
  }

  playReloadFinish() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    // Mag lock + iconic AK bolt rack clack-CLACK!
    this._metalClick(now, 1180, 1720, 0.045, 0.15);
    this._metalClick(now + 0.11, 1850, 920, 0.06, 0.18);
  }

  _metalClick(t, f0, f1, dur, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  playHit(heavy = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitAt < 0.03) return;
    this.lastHitAt = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 115 : 150 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.075);
    g.gain.setValueAtTime(heavy ? 0.22 : 0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playKO(isBoss = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isBoss ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isBoss ? 220 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 34 : 58, now + (isBoss ? 0.42 : 0.16));
    g.gain.setValueAtTime(isBoss ? 0.28 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBoss ? 0.44 : 0.17));
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isBoss ? 0.45 : 0.18));
  }

  playLungeWhoosh() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.28);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    noise.connect(filter).connect(g).connect(this.ctx.destination);
    noise.start(now, 0.05, 0.32);
  }

  playShockwave() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    g.gain.setValueAtTime(0.30, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playDash() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    noise.connect(filter).connect(g).connect(this.ctx.destination);
    noise.start(now, 0.1, 0.20);
  }

  playPickup() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playPlayerDamage() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playBatSwing(hit = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    // Wooden whoosh
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    filter.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter).connect(g).connect(this.ctx.destination);
    noise.start(now, 0.02, 0.15);

    if (hit) {
      // Crisp wooden baseball-bat CRACK!
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
      og.gain.setValueAtTime(0.28, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  playKatanaSlash(hit = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    // Sharp metallic blade shing!
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hit ? 2800 : 2100, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.13);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 950;
    g.gain.setValueAtTime(hit ? 0.17 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(hp).connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.frequency.exponentialRampToValueAtTime(900, now + 0.12);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.16, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(bp).connect(ng).connect(this.ctx.destination);
    noise.start(now, 0.06, 0.14);
  }

  playWeaponUpgrade() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.30);
    });
  }

  playWoodBreak() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(190, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    noise.connect(bp).connect(g).connect(this.ctx.destination);
    noise.start(now, 0.04, 0.22);

    this._metalClick(now, 420, 140, 0.06, 0.22);
    this._metalClick(now + 0.055, 340, 110, 0.07, 0.18);
  }

  playGlassBreak() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(hp).connect(g).connect(this.ctx.destination);
    noise.start(now, 0.1, 0.28);

    // Sparkling glass tinkles
    [3200, 4100, 2650, 4800].forEach((freq, i) => {
      this._metalClick(now + i * 0.032, freq, freq * 0.82, 0.04, 0.09);
    });
  }

  playBarrelExplosion() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    // Deep sub-bass boom
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.46);
    og.gain.setValueAtTime(0.34, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.50);

    // Roaring explosion noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.45);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    noise.connect(lp).connect(ng).connect(this.ctx.destination);
    noise.start(now, 0.02, 0.48);
  }

  playWaveStart(isBossWave = false) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const notes = isBossWave ? [220, 207.65, 196, 146.83] : [440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isBossWave ? 'sawtooth' : 'triangle';
      const t = now + i * (isBossWave ? 0.11 : 0.075);
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(isBossWave ? 0.14 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}
