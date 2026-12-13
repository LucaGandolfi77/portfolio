/* Synthesised sound (Web Audio, no files): wind that follows the speed, wing beats, a pentatonic chime per ring that climbs with the combo,
 * a thermal swoosh, warnings and a thud. Built to survive iOS: the context is created/resumed on a user gesture and again after
 * interruptions (calls, Siri, tab switches), and a silent <audio> element lets it play even with the ringer switch on silent. */

export const PENTA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];     // major pentatonic ratios over two octaves
/** Frequency of the ring chime for a combo count (1-based): climbs the scale, then stays on the top. */
export const chimeFreq = (combo, base = 523.25) => base * PENTA[Math.min(Math.max(combo, 1), PENTA.length) - 1];
/** Wind gain/frequency from speed and dive: pure so it can be tested. */
export function windParams(speed, dive, exhausted) {
  const s = Math.min(1, Math.max(0, (speed - 8) / 40));
  return { gain: 0.03 + s * 0.16 + (dive ? 0.06 : 0) - (exhausted ? 0.02 : 0), freq: 380 + s * 1500 + (dive ? 500 : 0) };
}

const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

export class Sfx {
  constructor() {
    this.ctx = null; this.master = null; this.enabled = true; this.ready = false; this.wind = null; this.keep = null;
    this._lastFlap = 0; this._nextWarn = 0;
  }

  /** Call from a user gesture (touchend/click/keydown). Safe to call repeatedly. */
  unlock() {
    if (!this.enabled && !this.ctx) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.8 : 0;
        const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.noise = this.makeNoise(); this.buildWind();
        this.ctx.onstatechange = () => { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this._pendingResume = true; };
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      if (!this.keep) { try { this.keep = new Audio(SILENT_WAV); this.keep.loop = true; this.keep.volume = 0.01; this.keep.setAttribute('playsinline', ''); } catch (e) { /* no media element */ } }
      if (this.keep && this.keep.paused) this.keep.play().catch(() => {});
      this.ready = true;
    } catch (e) { /* audio is optional */ }
  }

  /** After the page comes back (iOS can leave the context 'interrupted'). */
  wake() { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {}); if (this.keep && this.keep.paused && this.enabled) this.keep.play().catch(() => {}); }
  sleep() { if (this.keep) this.keep.pause(); if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
    if (on) this.wake();
  }

  makeNoise() {
    const n = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.15; }   // pinkish
    return buf;
  }

  buildWind() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 600;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.wind = { f, g };
  }

  /** Per frame while flying. */
  update(speed, dive, exhausted, playing) {
    if (!this.wind || !this.ctx) return;
    const p = windParams(speed, dive, exhausted), t = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(playing ? p.gain : 0.012, t, 0.12);
    this.wind.f.frequency.setTargetAtTime(p.freq, t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.2, when = 0, glideTo = null) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  burst(dur, f0, f1, gain, type = 'lowpass', q = 0.8) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  ring(combo) {
    const f = chimeFreq(combo);
    this.tone(f, 0.45, 'triangle', 0.22); this.tone(f * 2, 0.35, 'sine', 0.08, 0.02); this.tone(f * 1.5, 0.4, 'sine', 0.1, 0.07);
  }
  flap() { this.burst(0.16, 700, 260, 0.05); }
  dive() { this.burst(0.5, 500, 1800, 0.1, 'bandpass', 1.1); }
  thermal() { this.tone(330, 0.5, 'sine', 0.09, 0, 700); this.tone(495, 0.5, 'sine', 0.05, 0.05, 1050); }
  warn(urgent) { this.tone(urgent ? 880 : 520, 0.09, 'square', 0.05); }
  crash() { this.burst(0.9, 900, 70, 0.55); this.tone(110, 0.5, 'sine', 0.4, 0, 38); }
  click() { this.tone(660, 0.06, 'triangle', 0.1); }
  tick(n) { this.tone(n === 0 ? 880 : 440, 0.16, 'triangle', 0.16); }
  levelUp() { [0, 1, 2].forEach((i) => this.tone(chimeFreq(1) * PENTA[2 + i], 0.3, 'triangle', 0.16, i * 0.1)); }
  trophy() { [0, 2, 3, 5].forEach((k, i) => this.tone(chimeFreq(1) * PENTA[k], 0.4, 'triangle', 0.16, i * 0.12)); }
  miss() { this.tone(300, 0.25, 'sine', 0.07, 0, 200); }
}
