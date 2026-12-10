/**
 * Procedural Web Audio SFX with rate limiting, so a 40-unit battle does not
 * clip the output. No audio files, works offline.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private last = new Map<string, number>();

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  isMuted(): boolean { return this.muted; }

  private allow(name: string, ms: number): boolean {
    const now = performance.now();
    const last = this.last.get(name) ?? 0;
    if (now - last < ms) return false;
    this.last.set(name, now);
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, gain: number, f0: number, f1: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, Math.max(1, Math.floor(this.ctx.sampleRate * dur)), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(f0, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(now);
  }

  chop(): void { if (this.allow('chop', 110)) this.noise(0.09, 0.22, 900, 320); }
  mine(): void { if (this.allow('mine', 120)) { this.noise(0.06, 0.16, 2600, 1400); this.tone(1200, 0.05, 'square', 0.03, -400); } }
  hammer(): void { if (this.allow('hammer', 130)) { this.noise(0.05, 0.18, 1600, 700); this.tone(420, 0.07, 'triangle', 0.05, -160); } }
  bow(): void { if (this.allow('bow', 90)) { this.noise(0.08, 0.12, 1800, 600); this.tone(680, 0.06, 'sine', 0.03, -300); } }
  clash(): void { if (this.allow('clash', 70)) { this.tone(1400, 0.06, 'square', 0.04, -600); this.noise(0.05, 0.12, 3200, 1200); } }
  coin(): void { if (this.allow('coin', 90)) this.tone(880, 0.09, 'triangle', 0.05, 320); }
  ack(): void { if (this.allow('ack', 160)) this.tone(520, 0.08, 'sine', 0.045, 180); }
  death(): void { if (this.allow('death', 180)) { this.tone(180, 0.25, 'sawtooth', 0.05, -120); this.noise(0.2, 0.1, 600, 120); } }
  horn(): void {
    if (!this.allow('horn', 600)) return;
    [196, 262, 330].forEach((f, i) => setTimeout(() => this.tone(f, 0.55, 'sawtooth', 0.05, 6), i * 90));
  }
  underAttack(): void {
    if (!this.allow('attack', 1500)) return;
    [330, 262, 330].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'square', 0.05, -20), i * 180));
  }
  victory(): void {
    if (!this.allow('victory', 2000)) return;
    [262, 330, 392, 523].forEach((f, i) => setTimeout(() => this.tone(f, 0.6, 'triangle', 0.06, 10), i * 160));
  }
}
