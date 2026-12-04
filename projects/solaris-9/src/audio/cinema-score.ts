/**
 * 100% Procedural WebAudio Soundtrack & Interactive Soundscape for SOLARIS-9.
 * Synthesizes Lydian glass-flora chimes, celesta bells, and warm detuned cinema strings.
 */
export class CinemaScoreEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private lastTrailerBeat = -1;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.26;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.26, this.ctx.currentTime, 0.08);
    }
    if (muted) this.stopPad();
  }

  isMuted(): boolean {
    return this.muted;
  }

  playFloraChime(freqHz = 523.25): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freqHz * 2.0, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 1.5);
    overtone.stop(now + 1.5);
  }

  playUiTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174, now + 0.05);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  startPad(mood: 'calm' | 'tense' | 'bloom' = 'calm'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || this.padOscs.length > 0) return;

    const freqs = mood === 'tense' ? [110, 164.81, 207.65] : mood === 'bloom' ? [130.81, 196.0, 293.66] : [130.81, 196.0, 246.94];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mood === 'tense' ? 520 : 950;

    this.padGain = ctx.createGain();
    this.padGain.gain.setValueAtTime(0.001, ctx.currentTime);
    this.padGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 1.2);

    filter.connect(this.padGain);
    this.padGain.connect(this.master);

    this.padOscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1) * 6, ctx.currentTime);
      osc.connect(filter);
      osc.start();
      return osc;
    });
  }

  stopPad(): void {
    if (this.padGain && this.ctx) {
      try {
        this.padGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      } catch {
        // Ignore
      }
    }
    const oscs = this.padOscs;
    this.padOscs = [];
    setTimeout(() => {
      for (const o of oscs) {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // Ignore
        }
      }
    }, 220);
  }

  /**
   * Drives synchronized celesta arpeggio notes locked to the 60s teaser timeline.
   */
  syncTrailerScore(timeSec: number, playing: boolean): void {
    if (!playing || this.muted) {
      this.stopPad();
      this.lastTrailerBeat = -1;
      return;
    }

    const mood = timeSec >= 32 && timeSec < 44 ? 'tense' : timeSec >= 44 ? 'bloom' : 'calm';
    if (this.padOscs.length === 0) this.startPad(mood);

    const beat = Math.floor(timeSec * 1.5); // 90 BPM celesta pulse
    if (beat !== this.lastTrailerBeat) {
      this.lastTrailerBeat = beat;
      const lydianScale = [523.25, 587.33, 659.25, 739.99, 783.99, 880.0, 987.77, 1046.5];
      const tenseScale = [329.63, 349.23, 440.0, 466.16];
      const pool = mood === 'tense' ? tenseScale : lydianScale;
      const note = pool[beat % pool.length];
      this.playFloraChime(note);
    }
  }
}

export const cinemaScore = new CinemaScoreEngine();
