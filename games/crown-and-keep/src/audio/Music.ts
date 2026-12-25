/**
 * Original music written for the game and played by synthesized instruments: lute, recorder, drone and frame drum.
 * Calm play hears lute and recorder; as `tension` rises the drums come in, the lute drives and the drone deepens.
 */
const BEAT = 60 / 88;
/** Scale of D Dorian, in semitones from D. */
const SCALE = [0, 2, 3, 5, 7, 9, 10];
const D3 = 146.83;

/** Pitch of a scale step: 0 = D3, 7 = D4, −3 = A2. */
const pitch = (step: number) => {
  const octave = Math.floor(step / 7);
  return D3 * 2 ** (octave + SCALE[step - octave * 7]! / 12);
};

/** Roots (scale steps) of the eight bars of each harmony. */
const HARMONY = [
  [0, 6, 0, 4, 2, 6, 4, 0],
  [0, 3, 0, 6, 2, 3, 4, 0],
  [2, 6, 0, 4, 5, 6, 0, 0],
].map((bars) => bars.map((root) => (root > 3 ? root - 7 : root)));

type Note = [step: number, beats: number];
const _ = -99;
/** Melodies of eight bars of three beats, for harmonies 0, 1 and 2. */
const TUNES: Note[][][] = [
  [
    [[7, 2], [8, 1], [9, 1.5], [8, 0.5], [6, 1], [7, 2], [4, 1], [4, 2], [_, 1], [9, 2], [10, 1], [11, 1], [10, 1], [8, 1], [9, 1.5], [8, 0.5], [6, 1], [7, 3]],
    [[4, 1], [7, 1], [8, 1], [9, 2], [6, 1], [7, 1], [8, 1], [9, 1], [11, 2], [_, 1], [9, 1], [8, 1], [9, 1], [10, 2], [8, 1], [8, 1], [6, 1], [4, 1], [7, 3]],
  ],
  [
    [[7, 1.5], [9, 0.5], [11, 1], [10, 2], [8, 1], [9, 1], [8, 1], [7, 1], [6, 2], [_, 1], [9, 1.5], [10, 0.5], [9, 1], [10, 1], [12, 1], [10, 1], [11, 1], [8, 1], [6, 1], [7, 3]],
    [[11, 2], [9, 1], [10, 1.5], [9, 0.5], [7, 1], [7, 2], [4, 1], [6, 3], [9, 1], [11, 1], [9, 1], [10, 1], [9, 1], [7, 1], [8, 2], [6, 1], [7, 3]],
  ],
  [
    [[9, 3], [8, 2], [6, 1], [7, 1], [8, 1], [9, 1], [8, 3], [12, 1.5], [11, 0.5], [9, 1], [10, 1], [8, 1], [6, 1], [7, 2], [4, 1], [7, 3]],
    [[11, 1], [9, 1], [11, 1], [10, 2], [8, 1], [9, 1], [7, 1], [4, 1], [6, 2], [_, 1], [9, 1], [10, 1], [12, 1], [13, 2], [10, 1], [11, 1.5], [8, 0.5], [6, 1], [7, 3]],
  ],
];

export class Music {
  tension = 0;
  private next = 0;
  private bar = 0;
  private section = 0;
  private harmony = 0;
  private tune: Note[] | null = null;
  private readonly plucks = new Map<number, AudioBuffer>();
  private readonly drum: AudioBuffer;
  private seed = 20261;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {
    this.drum = this.skin();
  }

  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** Called every frame: writes the next bar a little before it is due. */
  update(): void {
    const now = this.ctx.currentTime;
    if (this.next < now - 1) this.next = now + 0.25;
    if (this.next > now + 0.6) return;
    this.writeBar(this.next);
    this.next += BEAT * 3;
    this.bar = (this.bar + 1) % 8;
    if (this.bar === 0) {
      this.section++;
      this.harmony = Math.floor(this.random() * HARMONY.length);
    }
  }

  private writeBar(at: number): void {
    const k = this.tension;
    if (this.bar === 0) {
      const tunes = TUNES[this.harmony]!;
      // Every third section rests from the melody, unless there is fighting.
      this.tune = this.section % 3 !== 2 || k > 0.5 ? tunes[Math.floor(this.random() * tunes.length)]! : null;
      if (this.tune) this.writeTune(at, k);
    }
    const root = HARMONY[this.harmony]![this.bar]!;
    const quiet = this.section % 4 === 3 && k < 0.3;
    // Broken chord on the lute: six quavers, busier in battle.
    const chord = [root, root + 4, root + 7, root + 9, root + 7, root + 4];
    chord.forEach((step, i) => {
      if (quiet && i % 3) return;
      const loud = (i === 0 ? 0.34 : 0.2) * (0.85 + this.random() * 0.3);
      this.pluck(step, at + (i * BEAT) / 2 + this.random() * 0.012, loud);
      if (k > 0.55 && i % 2 === 0) this.pluck(root - 7 + (i === 4 ? 4 : 0), at + (i * BEAT) / 2, 0.3 * k);
    });
    if (this.bar % 2 === 0) this.drone(pitch(root > 0 ? root - 7 : root), at, BEAT * 6, 0.035 + 0.05 * k);
    if (k > 0.25) {
      const beats: Array<[number, number, number]> = [[0, 1, 1], [1, 0.45, 1.5], [1.5, 0.35, 1.7], [2, 0.7, 1.25]];
      if (k > 0.6) beats.push([0.5, 0.4, 1.7], [2.5, 0.55, 1.5], [2.75, 0.35, 1.8]);
      for (const [beat, loud, rate] of beats) this.beat(at + beat * BEAT, loud * 0.5 * k, rate);
    }
  }

  private writeTune(start: number, k: number): void {
    let at = start;
    for (const [step, beats] of this.tune!) {
      const length = beats * BEAT;
      if (step !== _) this.recorder(pitch(step + (k > 0.6 ? 0 : 7)), at, length, 0.075 + 0.02 * k);
      at += length;
    }
  }

  private play(buffer: AudioBuffer, at: number, volume: number, rate = 1): void {
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(this.out);
    source.start(Math.max(at, this.ctx.currentTime));
    source.onended = () => gain.disconnect();
  }

  private pluck(step: number, at: number, volume: number): void {
    let buffer = this.plucks.get(step);
    if (!buffer) this.plucks.set(step, (buffer = this.string(pitch(step))));
    this.play(buffer, at, volume);
  }

  private beat(at: number, volume: number, rate: number): void {
    this.play(this.drum, at, volume, rate);
  }

  /** A plucked string: a burst of noise that goes round a delay line and loses its edge. */
  private string(frequency: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const period = rate / frequency;
    const size = Math.floor(period);
    const length = Math.floor(rate * 1.8);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const line = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      soft += ((this.random() * 2 - 1) - soft) * 0.55;
      line[i] = soft;
    }
    // Plucked at a seventh of its length.
    const notch = Math.floor(size / 7);
    const shaped = line.map((v, i) => v - line[(i + size - notch) % size]!);
    // Whole-sample loops would be out of tune: read the line at the right fraction instead.
    let previous = 0;
    const step = size / period;
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const at = Math.floor(phase);
      const next = (at + 1) % size;
      const f = phase - at;
      const value = shaped[at]! * (1 - f) + shaped[next]! * f;
      data[i] = value * Math.min(1, i / 40) * Math.min(1, (length - i) / 2000);
      phase += step;
      if (phase >= size) phase -= size;
      if (Math.floor(phase) !== at) {
        shaped[at] = (shaped[at]! * 0.52 + previous * 0.48) * 0.996;
        previous = shaped[at]!;
      }
    }
    return buffer;
  }

  private skin(): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * 0.5), rate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const s = i / rate;
      phase += (2 * Math.PI * (62 + 60 * Math.exp(-s * 38))) / rate;
      data[i] = Math.sin(phase) * Math.exp(-s * 9) + (this.random() * 2 - 1) * 0.25 * Math.exp(-s * 70);
    }
    return buffer;
  }

  private recorder(frequency: number, at: number, length: number, volume: number): void {
    const { ctx } = this;
    const gain = ctx.createGain();
    const end = at + length * 0.94;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.05);
    gain.gain.setValueAtTime(volume * 0.85, Math.max(at + 0.06, end - 0.1));
    gain.gain.linearRampToValueAtTime(0, end);
    const vibrato = ctx.createOscillator();
    const depth = ctx.createGain();
    vibrato.frequency.value = 4.8;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(frequency * 0.006, at + Math.min(0.5, length));
    vibrato.connect(depth);
    for (const [ratio, share] of [[1, 1], [2, 0.16], [3, 0.09]] as const) {
      const tone = ctx.createOscillator();
      const level = ctx.createGain();
      tone.frequency.value = frequency * ratio;
      level.gain.value = share;
      depth.connect(tone.frequency);
      tone.connect(level).connect(gain);
      tone.start(at);
      tone.stop(end + 0.02);
    }
    vibrato.start(at);
    vibrato.stop(end + 0.02);
    vibrato.onended = () => gain.disconnect();
    gain.connect(this.out);
  }

  private drone(frequency: number, at: number, length: number, volume: number): void {
    const { ctx } = this;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = 420 + 500 * this.tension;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + length * 0.3);
    gain.gain.linearRampToValueAtTime(0, at + length * 1.1);
    let last: OscillatorNode | null = null;
    for (const [ratio, detune] of [[1, -4], [1, 5], [1.5, 0]] as const) {
      const tone = ctx.createOscillator();
      tone.type = 'sawtooth';
      tone.frequency.value = frequency * ratio;
      tone.detune.value = detune;
      tone.connect(filter);
      tone.start(at);
      tone.stop(at + length * 1.1);
      last = tone;
    }
    last!.onended = () => gain.disconnect();
    filter.connect(gain).connect(this.out);
  }
}
