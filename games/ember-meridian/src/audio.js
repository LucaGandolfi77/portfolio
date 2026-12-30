/**
 * Ember Meridian — Rich Multi-Layer Procedural WebAudio Synth
 */

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.musicNodes = null;
    this.combatIntensity = 0;
    this.pulseIndex = 0;
    this.pulseAccum = 0;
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

  _syncMusicGain() {
    if (!this.musicNodes || !this.ctx) return;
    const target = (!this.muted && this.musicEnabled) ? 0.065 : 0.0001;
    this.musicNodes.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  setMuted(m) {
    this.muted = !!m;
    this._syncMusicGain();
  }

  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    if (this.musicEnabled && !this.muted) this.startMusic();
    this._syncMusicGain();
  }

  startMusic() {
    if (this.musicNodes || this.muted || !this.musicEnabled) return;
    const ac = this.ensure();
    if (!ac) return;

    const master = ac.createGain();
    master.gain.setValueAtTime(0.0001, ac.currentTime);
    master.connect(ac.destination);

    const padFilter = ac.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(320, ac.currentTime);
    padFilter.Q.setValueAtTime(1.8, ac.currentTime);
    padFilter.connect(master);

    // Three detuned space drone oscillators (A1, E2, A2+shimmer)
    const freqs = [
      { f: 55.0, type: 'sine', g: 0.45 },
      { f: 82.41, type: 'triangle', g: 0.26 },
      { f: 110.4, type: 'sine', g: 0.22 },
    ];
    const oscs = freqs.map((cfg) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = cfg.type;
      o.frequency.setValueAtTime(cfg.f, ac.currentTime);
      g.gain.setValueAtTime(cfg.g, ac.currentTime);
      o.connect(g);
      g.connect(padFilter);
      o.start();
      return o;
    });

    // Subtle slow LFO on filter cutoff for cosmic breathing
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, ac.currentTime);
    lfoGain.gain.setValueAtTime(95, ac.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    this.musicNodes = { master, padFilter, oscs, lfo };
    this._syncMusicGain();
  }

  updateMusicIntensity(inCombat, dt = 0.016) {
    if (this.muted || !this.musicEnabled) return;
    if (!this.musicNodes && this.ctx && this.ctx.state === 'running') {
      this.startMusic();
    }
    if (!this.musicNodes || !this.ctx) return;

    const target = inCombat ? 1 : 0;
    this.combatIntensity += (target - this.combatIntensity) * Math.min(1, dt * 1.8);
    const cutoff = 280 + this.combatIntensity * 640;
    this.musicNodes.padFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.2);

    // Rhythmic combat bass pulse when intensity > 0.2
    if (this.combatIntensity > 0.2) {
      this.pulseAccum += dt;
      const stepDur = 0.26;
      if (this.pulseAccum >= stepDur) {
        this.pulseAccum -= stepDur;
        const notes = [55.0, 55.0, 65.41, 73.42, 55.0, 82.41, 73.42, 65.41];
        const freq = notes[this.pulseIndex % notes.length];
        this.pulseIndex++;
        const vol = 0.032 * this.combatIntensity;
        this.tone(freq * 2, freq, 0.17, 'sawtooth', vol, 0, 520 + this.combatIntensity * 500);
      }
    } else {
      this.pulseAccum = 0;
    }
  }

  tone(freq0, freq1, dur = 0.09, type = 'sawtooth', vol = 0.08, delay = 0, filterFreq = 2600) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq1), now + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  playLaser(ammoId = 'lcb10', beamScale = 1.0) {
    const heavy = beamScale >= 2.1;
    if (ammoId === 'rsb75') {
      // Iconic Flare triple heavy burst!
      for (let i = 0; i < 3; i++) {
        this.tone(1350 - i * 80, 240, 0.075, 'sawtooth', 0.09, i * 0.032, 3600);
        this.tone(220, 72, 0.085, 'triangle', 0.08, i * 0.032, 900);
      }
      return;
    }
    if (ammoId === 'ucb100') {
      // Bright x4 white plasma
      this.tone(1480, 340, 0.095, 'sawtooth', 0.075, 0, 4200);
      this.tone(740, 180, 0.10, 'triangle', 0.06, 0.01, 2000);
    } else if (ammoId === 'sab50') {
      // Electric shield drain hum
      this.tone(520, 980, 0.06, 'sine', 0.06, 0, 2200);
      this.tone(980, 360, 0.07, 'triangle', 0.055, 0.04, 1800);
    } else if (ammoId === 'mcb50') {
      this.tone(960, 220, 0.09, 'sawtooth', 0.065, 0, 2800);
      this.tone(240, 90, 0.09, 'sine', 0.05, 0, 900);
    } else if (ammoId === 'mcb25') {
      this.tone(1160, 310, 0.08, 'sawtooth', 0.06, 0, 3200);
      this.tone(1160, 310, 0.06, 'triangle', 0.04, 0.025, 2400);
    } else {
      // Crisp Cinder pew
      this.tone(980, 270, 0.075, 'sawtooth', 0.055, 0, 2600);
    }
    if (heavy) {
      // Deep sub-punch when lasers are maxed out
      this.tone(180, 58, 0.11, 'sine', 0.075, 0, 600);
    }
  }

  noise(dur = 0.28, vol = 0.15) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);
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
      if (ev.type === 'laser') this.playLaser(ev.ammoId, ev.beamScale || 1.0);
      else if (ev.type === 'rocket') {
        const bursts = Math.min(5, ev.salvo || 1);
        for (let i = 0; i < bursts; i++) {
          this.tone(420 - i * 35, 110, 0.18, 'triangle', 0.08, i * 0.045, 1600);
        }
        this.noise(0.22, 0.09);
      } else if (ev.type === 'explosion') {
        // The bigger the hull, the longer and deeper the blast
        const k = Math.max(0.7, Math.min(2.2, (ev.size || 30) / 30));
        this.noise(0.3 * k, Math.min(0.24, 0.14 + k * 0.03));
        this.tone(150 / k, 34, 0.26 * k, 'sine', 0.13, 0, 500);
        this.tone(2400, 500, 0.05, 'square', 0.025, 0.02, 3000);
      } else if (ev.type === 'nuke' || ev.type === 'smartbomb') {
        this.noise(0.55, 0.24);
        this.tone(120, 30, 0.48, 'sine', 0.18, 0, 500);
      } else if (ev.type === 'instantShield') {
        this.tone(340, 920, 0.24, 'triangle', 0.12, 0, 2800);
      } else if (ev.type === 'empPulse') {
        this.tone(1250, 130, 0.36, 'sawtooth', 0.14, 0, 3400);
      } else if (ev.type === 'pickup') {
        this.tone(540, 1020, 0.10, 'sine', 0.07, 0, 3000);
      } else if (ev.type === 'warp') {
        this.tone(180, 1300, 0.35, 'sine', 0.10, 0, 3000);
      } else if (ev.type === 'levelUp') {
        this.tone(440, 660, 0.12, 'triangle', 0.10, 0, 2800);
        this.tone(660, 880, 0.18, 'triangle', 0.10, 0.11, 2800);
      } else if (ev.type === 'shieldBreak') {
        this.tone(1500, 240, 0.22, 'triangle', 0.09, 0, 4200);
      } else if (ev.type === 'targetLock') {
        this.tone(880, 1180, 0.06, 'sine', 0.05, 0, 3600);
      } else if (ev.type === 'lowHp') {
        this.tone(520, 520, 0.11, 'square', 0.05, 0, 1800);
        this.tone(410, 410, 0.14, 'square', 0.05, 0.15, 1800);
      } else if (ev.type === 'streak') {
        const base = 523.25 + Math.min(4, (ev.count || 2) - 2) * 55;
        this.tone(base, base * 1.25, 0.10, 'triangle', 0.11, 0, 3200);
        this.tone(base * 1.25, base * 1.5, 0.12, 'triangle', 0.11, 0.08, 3400);
        this.tone(base * 1.5, base * 2.0, 0.18, 'sine', 0.12, 0.17, 3800);
      } else if (ev.type === 'jackpotSpin') {
        this.tone(620, 930, 0.09, 'sine', 0.08, 0, 3200);
        this.tone(930, 1240, 0.11, 'triangle', 0.09, 0.07, 3600);
        if (ev.gatesBuilt > 0) {
          this.tone(523, 1046, 0.22, 'triangle', 0.12, 0.15, 4000);
        }
      }
    }
  }
}

export const audio = new SoundFX();
