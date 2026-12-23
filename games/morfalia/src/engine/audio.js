/* ===== MORFALIA · Procedural Web Audio: effects and a score for every region =====
 * The Valley is silent because its bells are: at Harmony 1 a region plays a few lonely
 * notes over its wind; every level gives it back a voice (bass, second hand, bell).
 * Notes are scheduled ahead on the audio clock, so the frame rate cannot shake the beat.
 */

const n = (semi) => 440 * 2 ** ((semi - 69) / 12);   // MIDI note -> Hz

/** root and scale; beat in seconds; which voice leads; chords as scale steps; the noise underneath. */
export const SCORES = {
  landa:   { root: 60, scale: [0, 2, 4, 7, 9], beat: 0.44, lead: 'kalimba', chords: [0, 3, 1, 4], air: { type: 'bandpass', freq: 420, q: 0.7, gain: 0.02, breath: 0.07 } },
  costa:   { root: 57, scale: [0, 3, 5, 7, 10], beat: 0.52, lead: 'glass', chords: [0, 2, 3, 1], air: { type: 'lowpass', freq: 620, q: 0.3, gain: 0.05, breath: 0.12 } },
  creste:  { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], beat: 0.36, lead: 'pluck', chords: [0, 5, 3, 4], air: { type: 'bandpass', freq: 260, q: 1.4, gain: 0.035, breath: 0.2 } },
  foresta: { root: 52, scale: [0, 2, 3, 7, 8], beat: 0.6, lead: 'reed', chords: [0, 1, 0, 3], air: { type: 'bandpass', freq: 900, q: 0.5, gain: 0.012, breath: 0.05 } },
  isole:   { root: 65, scale: [0, 2, 4, 6, 7, 9, 11], beat: 0.5, lead: 'bell', chords: [0, 4, 1, 5], air: { type: 'highpass', freq: 1800, q: 0.2, gain: 0.006, breath: 0.09 } }
};

/** Orsola's call, in scale steps: every region hides it in its own scale. */
const MOTIF = [0, 2, 4, 1];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('morfalia_muted') === '1'; } catch { /* no storage */ }
    this.musicTimer = null;
    this.stepIdx = 0;
    this.nextNote = 0;
    this.currentHarmony = 1;
    this.region = 'landa';
    this.night = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildGraph();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicTimer) this.startMusic();
  }

  /** effects and music -> limiter -> speakers; the music also goes through a soft echo. */
  buildGraph() {
    const c = this.ctx;
    const limiter = c.createDynamicsCompressor();
    limiter.connect(c.destination);
    this.fx = c.createGain();
    this.fx.connect(limiter);
    this.music = c.createGain();
    this.music.gain.value = 0.9;
    this.music.connect(limiter);
    const echo = c.createDelay(1.5);
    echo.delayTime.value = 0.37;
    const back = c.createGain();
    back.gain.value = 0.34;
    const soft = c.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1700;
    this.music.connect(echo);
    echo.connect(soft);
    soft.connect(back);
    back.connect(echo);
    soft.connect(limiter);

    // two seconds of noise, looped: the air of the region
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0, last = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last; }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.airFilter = c.createBiquadFilter();
    this.airGain = c.createGain();
    this.airGain.gain.value = 0;
    this.breath = c.createOscillator();          // swells like wind or waves
    this.breathDepth = c.createGain();
    this.breathDepth.gain.value = 0;            // or the first second is a gust
    this.breath.connect(this.breathDepth);
    this.breathDepth.connect(this.airGain.gain);
    src.connect(this.airFilter);
    this.airFilter.connect(this.airGain);
    this.airGain.connect(limiter);
    src.start();
    this.breath.start();
    this.tuneAir();
  }

  tuneAir() {
    if (!this.airFilter) return;
    const { air } = SCORES[this.region];
    const t = this.ctx.currentTime;
    this.airFilter.type = air.type;
    this.airFilter.frequency.setTargetAtTime(air.freq, t, 0.8);
    this.airFilter.Q.setTargetAtTime(air.q, t, 0.8);
    this.airGain.gain.setTargetAtTime(air.gain, t, 1.2);
    this.breathDepth.gain.setTargetAtTime(air.gain * 0.6, t, 1.2);
    this.breath.frequency.setTargetAtTime(air.breath, t, 0.8);
  }

  setRegion(id) {
    if (!SCORES[id] || id === this.region) return;
    this.region = id;
    this.stepIdx = 0;
    this.tuneAir();
  }

  setNight(on) { this.night = on; }

  /** The app goes to the background: silence, and no work for the phone. */
  setHidden(hidden) {
    if (!this.ctx) return;
    if (hidden) this.ctx.suspend().catch(() => {});
    else if (!this.muted) this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('morfalia_muted', this.muted ? '1' : '0'); } catch { /* no storage */ }
    if (this.muted) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
      if (this.ctx) this.ctx.suspend().catch(() => {});
    } else this.unlock();
    return this.muted;
  }

  setHarmonyLevel(lv) {
    this.currentHarmony = Math.max(1, Math.min(5, lv));
  }

  tone(freq, dur = 0.14, type = 'sine', vol = 0.08, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.note(this.fx, freq, this.ctx.currentTime + delay, dur, type, vol, slideTo);
  }

  note(out, freq, at, dur, type, vol, slideTo = null, attack = 0.015) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(vol, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  /** One note of the score with the voice of an instrument. */
  voice(kind, f, at, v) {
    const m = this.music;
    if (kind === 'bell') {
      // the partials of a small bell
      for (const [k, a, d] of [[0.5, 0.35, 2.6], [1, 1, 2.2], [1.19, 0.4, 1.5], [2, 0.45, 1.1], [2.74, 0.2, 0.6]]) this.note(m, f * k, at, d, 'sine', v * a, null, 0.004);
    } else if (kind === 'glass') {
      this.note(m, f, at, 1.5, 'sine', v, null, 0.06);
      this.note(m, f * 2.01, at, 0.9, 'sine', v * 0.25, null, 0.05);
    } else if (kind === 'pluck') {
      this.note(m, f, at, 0.55, 'triangle', v, null, 0.004);
      this.note(m, f * 2, at, 0.2, 'sawtooth', v * 0.12, null, 0.003);
    } else if (kind === 'reed') {
      this.note(m, f, at, 1.3, 'triangle', v * 0.8, null, 0.16);
      this.note(m, f * 1.004, at, 1.3, 'sine', v * 0.6, null, 0.2);
    } else {
      this.note(m, f, at, 0.8, 'sine', v, null, 0.006);
      this.note(m, f * 3, at, 0.16, 'sine', v * 0.22, null, 0.003);
    }
  }

  startMusic() {
    clearInterval(this.musicTimer);
    this.nextNote = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (this.nextNote < now) this.nextNote = now + 0.08;
      while (this.nextNote < now + 0.5) {
        this.playStepOfScore(this.nextNote);
        this.nextNote += SCORES[this.region].beat * (this.night ? 1.25 : 1);
        this.stepIdx++;
      }
    }, 120);
  }

  /** Eight steps a bar, four bars of chords, then again, never quite the same. */
  playStepOfScore(at) {
    const sc = SCORES[this.region];
    const lv = this.currentHarmony;
    const i = this.stepIdx;
    const beat = i % 8;
    const bar = Math.floor(i / 8);
    const chord = sc.chords[bar % sc.chords.length];
    const pitch = (step, oct = 0) => {
      const L = sc.scale.length;
      return n(sc.root + sc.scale[((step % L) + L) % L] + 12 * (Math.floor(step / L) + oct));
    };
    const quiet = this.night ? 0.7 : 1;
    // the call opens every other round, alone at first
    if (bar % 8 < 1) {
      if (beat % 2 === 0) this.voice('bell', pitch(MOTIF[beat / 2]), at, 0.022 * quiet);
      return;
    }
    // the leading hand: more notes as the region wakes up
    const chance = (beat % 2 === 0 ? 0.42 : 0.12) + lv * 0.09 - (this.night ? 0.15 : 0);
    if (Math.random() < chance) this.voice(sc.lead, pitch(chord + [0, 2, 4, 1, 3, 2, 4, 0][beat] + (Math.random() < 0.18 ? 2 : 0)), at, (beat === 0 ? 0.04 : 0.028) * quiet);
    if (lv >= 2 && (beat === 0 || (lv >= 3 && beat === 5))) this.note(this.music, pitch(chord, -2) * (sc.root > 58 ? 1 : 2), at, sc.beat * 4.5, 'triangle', 0.035 * quiet, null, 0.03);
    if (lv >= 3 && beat === 0) for (const k of [0, 2, 4]) this.note(this.music, pitch(chord + k, -1), at, sc.beat * 8, 'sine', 0.011 * quiet, null, sc.beat * 2);
    if (lv >= 4 && beat % 4 === 2) this.voice(sc.lead, pitch(chord + 4 + (beat > 4 ? 1 : 0), 1), at, 0.012 * quiet);
    if (lv >= 5 && beat === 0 && bar % 2 === 0) this.voice('bell', pitch(chord, 1), at, 0.013 * quiet);
  }

  playStep() {
    this.tone(140 + Math.random() * 40, 0.045, 'triangle', 0.022);
  }

  playGather() {
    this.tone(440, 0.08, 'sine', 0.07, 0, 580);
    this.tone(660, 0.1, 'triangle', 0.06, 0.05);
  }

  playPower(powerId) {
    switch (powerId) {
      case 'sprout':
        this.tone(330, 0.11, 'sine', 0.07, 0, 490);
        this.tone(523, 0.14, 'triangle', 0.06, 0.06, 659);
        break;
      case 'splash':
        this.tone(520, 0.09, 'sine', 0.06, 0, 320);
        this.tone(680, 0.11, 'sine', 0.05, 0.06, 460);
        break;
      case 'flame':
        this.tone(180, 0.14, 'sawtooth', 0.045, 0, 290);
        this.tone(260, 0.12, 'triangle', 0.04, 0.05, 160);
        break;
      case 'cut':
        this.tone(420, 0.07, 'square', 0.035, 0, 170);
        break;
      case 'smash':
        this.tone(130, 0.16, 'sawtooth', 0.06, 0, 65);
        break;
      case 'spark':
        this.tone(760, 0.06, 'square', 0.035, 0, 1120);
        this.tone(980, 0.09, 'sine', 0.05, 0.05, 620);
        break;
      case 'breeze':
        this.tone(390, 0.22, 'sine', 0.05, 0, 580);
        this.tone(520, 0.2, 'triangle', 0.035, 0.08, 690);
        break;
      case 'echo':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, 0.3, 'sine', 0.055, i * 0.06);
        });
        break;
      default:
        this.playGather();
    }
  }

  playPlace() {
    this.tone(280, 0.08, 'triangle', 0.07, 0, 360);
    this.tone(420, 0.08, 'sine', 0.05, 0.04);
  }

  playCraft() {
    this.tone(392, 0.09, 'triangle', 0.07, 0);
    this.tone(523.25, 0.11, 'triangle', 0.07, 0.08);
    this.tone(659.25, 0.18, 'sine', 0.08, 0.16);
  }

  playHabitat() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => this.tone(f, 0.35, 'sine', 0.075, i * 0.08));
  }

  /** The big bell of a repaired tower: low, long, heard twice. */
  playBell() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    for (const [d, v] of [[0, 0.14], [1.5, 0.1]]) for (const [k, a, len] of [[0.5, 0.6, 5], [1, 1, 4], [1.19, 0.5, 3], [1.5, 0.25, 2.4], [2, 0.5, 2], [2.74, 0.22, 1.2]]) this.note(this.music, 196 * k, t + d, len, 'sine', v * a, null, 0.006);
  }

  playQuest() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.07, i * 0.09));
  }

  playDialog() {
    this.tone(460 + Math.random() * 80, 0.045, 'sine', 0.035);
  }

  playPet() {
    this.tone(587.33, 0.12, 'sine', 0.06, 0, 783.99);
    this.tone(880, 0.16, 'sine', 0.05, 0.09);
  }
}

export const sound = new SoundEngine();
