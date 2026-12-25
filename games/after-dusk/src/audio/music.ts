/** The score: four layers that lean on the director's tension, and one tune. Written for this game. */
const ADA = [[329.6, 0], [392, 1.1], [370, 2.2], [246.9, 3.6], [293.7, 5.2], [329.6, 6.3], [277.2, 7.8]];
export class Music {
  warm = 0; private pad: GainNode; private bow: GainNode; private low: GainNode; private out: GainNode; private f: BiquadFilterNode; private bows: OscillatorNode[] = []; private phrase = 9; private pulse = 0; private away = 0; private down = 0; private wet: GainNode; private day = false; private root = 0; private rootT = 0; private pads: OscillatorNode[] = [];
  constructor(private c: AudioContext, to: AudioNode, verb: AudioNode, private level: () => number) {
    const g = (v: number, t: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(t); return n; }; this.out = g(0, to); this.wet = g(.5, verb); this.out.connect(this.wet); this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 320; this.f.connect(this.out); this.pad = g(.05, this.f); this.low = g(0, this.out); this.bow = g(0, this.out);
    for (const [f, d] of [[82.4, -4], [82.4, 5], [123.5, 3], [98, -6]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(this.pad); o.start(); this.pads.push(o); }
    for (const f of [41.2, 43.7]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(this.low); o.start(); }
    const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1500; hp.Q.value = .8; hp.connect(this.bow); for (const f of [659.3, 698.5, 987.8, 1046.5]) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), a = g(.25, hp), t = c.createOscillator(), tg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.frequency.value = .1 + Math.random() * .2; lg.gain.value = f * .012; l.connect(lg).connect(o.frequency); t.frequency.value = 7 + Math.random() * 4; tg.gain.value = .2; t.connect(tg).connect(a.gain); o.connect(a); o.start(); l.start(); t.start(); this.bows.push(o); }
  }
  /** a felt piano, very soft */
  note(f: number, at: number, v: number): void { const c = this.c, t = c.currentTime + at; for (const [m, a, d] of [[1, 1, 3.4], [2.003, .32, 1.8], [3.01, .10, .9]] as const) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .012); g.gain.exponentialRampToValueAtTime(.0002, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); } }
  duck(t: number): void { this.down = Math.max(this.down, t); }
  release(): void { this.phrase = 1.2; this.away = 0; }
  tune(v: number, slow = 1, shift = 1): void { for (const [f, at] of ADA) this.note(f * shift, at * slow + Math.random() * .04, v * (.8 + Math.random() * .3)); }
  dawn(): void { this.day = true; const t = this.c.currentTime; for (const g of [this.bow, this.low]) g.gain.setTargetAtTime(0, t, .6); this.f.frequency.setTargetAtTime(700, t, 3); this.pad.gain.setTargetAtTime(.05, t, 2); [164.8, 164.8, 246.9, 207.7].forEach((f, i) => this.pads[i].frequency.setTargetAtTime(f, t, 2)); this.tune(.10, 1.05, 1); }
  night(): void { if (!this.day) return; this.day = false; const t = this.c.currentTime; [82.4, 82.4, 123.5, 98].forEach((f, i) => this.pads[i].frequency.setTargetAtTime(f, t, 1)); }
  update(tension: number, panic: number, near: number, dt: number): void {
    const t = this.c.currentTime; this.down = Math.max(0, this.down - dt); this.out.gain.setTargetAtTime(this.level() * (this.down > 0 ? .55 : 1), t, .3); if (this.day) return;
    this.pad.gain.setTargetAtTime(.035 + tension * .05 + this.warm * .02, t, 1.4); this.f.frequency.setTargetAtTime(220 + tension * 500 + this.warm * 320, t, 1.2); this.low.gain.setTargetAtTime(Math.max(0, tension - .25) * .5, t, .8); this.bow.gain.setTargetAtTime(Math.max(0, near - .35) * .055 + Math.max(0, panic - .6) * .03, t, .5); this.bows.forEach((o, i) => o.detune.setTargetAtTime(near * 90 * (i % 2 ? 1 : -1), t, .8));
    this.rootT -= dt; if (this.rootT <= 0) { this.rootT = 23; this.root = (this.root + 1) % 4; const r = [1, .944, 1, .841][this.root]; [82.4, 82.4, 123.5, 98].forEach((f, i) => this.pads[i].frequency.setTargetAtTime(f * r, t, 3)); }
    this.pulse -= dt; if (tension > .55 && this.pulse <= 0) { this.pulse = 1.15 - tension * .45; const o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(38, t + .3); g.gain.setValueAtTime(.28 * tension, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g).connect(this.out); o.start(t); o.stop(t + .5); }
    // the tune only comes when nothing else is happening, or when a kind voice is on the line
    this.phrase -= dt; if (tension > .45) this.away += dt; if (this.phrase <= 0 && tension < .3) { this.phrase = this.warm ? 21 : 44 + Math.random() * 20; if (this.warm) this.tune(.045, 1.15, 1); else for (const [f, at] of ADA.slice(0, 2 + Math.floor(Math.random() * 3))) this.note(f / 2, at * 1.7, .05); }
  }
}
