/**
 * Syncro Roller Cup — Procedural Web Audio API Arena Synth
 * iOS Safari safe (unlocks cleanly on first pointer/touch event).
 * Generates rhythmic synchronized skating arena groove + tactile cues for Push, Balance,
 * alerts, Sync Pulse, round finish, and World Cup victory fanfare.
 */

export class ArenaAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.beatStep = 0;
    this.bpm = 120;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.muted) this.stopMusic();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _tone(freq, dur, type = 'triangle', gainPeak = 0.14, slideTo = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  playTap() {
    this.unlock();
    this._tone(540, 0.06, 'sine', 0.07, 680);
  }

  playAlert(need) {
    if (this.muted || !this.ctx) return;
    if (need === 'push') {
      // Energetic double rising amber ping
      this._tone(520, 0.09, 'triangle', 0.08, 660, 0);
      this._tone(660, 0.09, 'triangle', 0.08, 784, 0.08);
    } else {
      // Crystalline swaying balance bell
      this._tone(880, 0.11, 'sine', 0.07, 740, 0);
      this._tone(740, 0.11, 'sine', 0.07, 880, 0.09);
    }
  }

  playCoachSuccess(action, combo = 1) {
    this.unlock();
    const pitchBoost = 1 + Math.min(combo, 10) * 0.04;
    if (action === 'push') {
      this._tone(440 * pitchBoost, 0.12, 'sawtooth', 0.08, 660 * pitchBoost, 0);
      this._tone(660 * pitchBoost, 0.16, 'triangle', 0.12, 880 * pitchBoost, 0.07);
    } else {
      this._tone(587 * pitchBoost, 0.14, 'sine', 0.11, 587 * pitchBoost, 0);
      this._tone(880 * pitchBoost, 0.22, 'triangle', 0.11, 1175 * pitchBoost, 0.06);
    }
  }

  playCoachWrong() {
    this.unlock();
    this._tone(210, 0.16, 'sawtooth', 0.10, 125, 0);
    this._tone(160, 0.20, 'square', 0.07, 105, 0.09);
  }

  playSyncPulse() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.28, 'triangle', 0.11, n * 1.01, idx * 0.055);
    });
  }

  playRoundFinish() {
    this.unlock();
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((n, idx) => {
      this._tone(n, 0.42, 'triangle', 0.10, null, idx * 0.07);
    });
  }

  playWorldCupFanfare() {
    this.unlock();
    const melody = [
      [523.25, 0.00, 0.16],
      [659.25, 0.15, 0.16],
      [783.99, 0.30, 0.18],
      [1046.5, 0.48, 0.45],
      [783.99, 0.78, 0.16],
      [1046.5, 0.94, 0.65],
    ];
    for (const [f, d, len] of melody) {
      this._tone(f, len, 'triangle', 0.13, null, d);
      this._tone(f * 0.5, len, 'sine', 0.08, null, d);
    }
  }

  startMusic(bpm = 122) {
    this.stopMusic();
    if (this.muted) return;
    this.unlock();
    this.bpm = bpm;
    this.beatStep = 0;
    const stepMs = Math.round((60 / Math.max(90, Math.min(165, bpm)) / 2) * 1000); // eighth notes
    const bassLine = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const arpLine  = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];

    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.beatStep % 8;
      // Soft arena kick on beats 0, 2, 4, 6
      if (step % 2 === 0) {
        this._tone(110, 0.11, 'sine', 0.09, 44, 0);
        this._tone(bassLine[step], 0.15, 'triangle', 0.045, null, 0);
      }
      // Sparkling off-beat hi-sparkle synth
      if (step % 2 === 1) {
        this._tone(arpLine[step], 0.09, 'sine', 0.032, null, 0);
      }
      this.beatStep += 1;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
