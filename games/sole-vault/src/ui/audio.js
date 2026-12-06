/* Every sound is synthesised with Web Audio: foil tear, cardboard lid, tissue rustle, holo shimmer and friends. */

let ctx = null;
let master = null;
let noiseBuf = null;
export const sound = { on: true };

function ac() {
  if (!sound.on) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() { ac(); }

function noise(c, t, dur, { type = 'bandpass', freq = 3000, q = 1, gain = 0.4, attack = 0.005, rate = 1 } = {}) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = rate;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 1.2, dur + 0.05);
  return { f, g };
}

function tone(c, t, freq, dur, { type = 'sine', gain = 0.2, attack = 0.004, to = null } = {}) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  /** A burst of foil crackle; call repeatedly while the finger moves. */
  foilTear(intensity = 1) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const n = 2 + Math.floor(Math.random() * 3 * intensity);
    for (let i = 0; i < n; i++) {
      noise(c, t + i * 0.012 + Math.random() * 0.01, 0.03 + Math.random() * 0.04, { freq: 2500 + Math.random() * 5000, q: 2.5, gain: 0.25 * intensity });
    }
  },
  foilRip() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    noise(c, t, 0.35, { type: 'highpass', freq: 1800, gain: 0.5, attack: 0.01 });
    for (let i = 0; i < 10; i++) noise(c, t + i * 0.025, 0.04, { freq: 3000 + Math.random() * 4000, q: 4, gain: 0.3 });
  },
  cardboardLid() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    noise(c, t, 0.18, { type: 'lowpass', freq: 900, gain: 0.5, attack: 0.02 });
    tone(c, t + 0.02, 95, 0.22, { gain: 0.45, to: 60 });
    noise(c, t + 0.05, 0.4, { type: 'bandpass', freq: 600, q: 0.8, gain: 0.15, attack: 0.08 });
  },
  tissueRustle(dur = 0.7) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    for (let i = 0; i < 9; i++) noise(c, t + (i / 9) * dur, 0.09 + Math.random() * 0.08, { freq: 3500 + Math.random() * 2500, q: 0.9, gain: 0.12 + Math.random() * 0.1, attack: 0.02 });
  },
  holoShimmer(level = 1) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const base = [1318.5, 1567.98, 1975.53, 2637.02, 3135.96];
    base.slice(0, 2 + level).forEach((f, i) => {
      tone(c, t + i * 0.06, f, 0.9, { gain: 0.06, attack: 0.01 });
      tone(c, t + i * 0.06, f * 1.005, 0.9, { gain: 0.04, attack: 0.01 });
    });
    noise(c, t, 0.8, { type: 'highpass', freq: 7000, gain: 0.05, attack: 0.2 });
  },
  flip() {
    const c = ac(); if (!c) return;
    noise(c, c.currentTime, 0.09, { freq: 1800, q: 0.7, gain: 0.25, attack: 0.01 });
  },
  tap() {
    const c = ac(); if (!c) return;
    tone(c, c.currentTime, 520, 0.06, { type: 'triangle', gain: 0.12 });
  },
  pop() {
    const c = ac(); if (!c) return;
    tone(c, c.currentTime, 340, 0.12, { type: 'sine', gain: 0.25, to: 820 });
  },
  click() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    noise(c, t, 0.02, { type: 'highpass', freq: 4000, gain: 0.4 });
    tone(c, t, 2200, 0.03, { type: 'square', gain: 0.04 });
  },
  latch() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    tone(c, t, 180, 0.08, { type: 'square', gain: 0.12, to: 90 });
    noise(c, t, 0.05, { type: 'highpass', freq: 3000, gain: 0.3 });
  },
  vault() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    tone(c, t, 55, 1.4, { type: 'sawtooth', gain: 0.18, to: 40 });
    noise(c, t + 0.2, 1.2, { type: 'lowpass', freq: 400, gain: 0.3, attack: 0.3 });
  },
  siren() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    for (let i = 0; i < 4; i++) tone(c, t + i * 0.45, 660, 0.42, { type: 'sawtooth', gain: 0.07, to: 990 });
  },
  flashbulb() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    noise(c, t, 0.08, { type: 'highpass', freq: 5000, gain: 0.35 });
    tone(c, t + 0.02, 3800, 0.25, { gain: 0.04, to: 6000 });
  },
  stamp() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    tone(c, t, 120, 0.2, { gain: 0.5, to: 50 });
    noise(c, t, 0.12, { type: 'lowpass', freq: 1200, gain: 0.5 });
  },
  sniff() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    for (let i = 0; i < 2; i++) noise(c, t + i * 0.22, 0.18, { freq: 1200, q: 0.6, gain: 0.25, attack: 0.08 });
  },
  win() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, t + i * 0.09, f, 0.35, { type: 'triangle', gain: 0.12 }));
  },
  lose() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    [392, 349.23, 293.66].forEach((f, i) => tone(c, t + i * 0.14, f, 0.35, { type: 'triangle', gain: 0.1 }));
  },
  whoosh() {
    const c = ac(); if (!c) return;
    const { f } = noise(c, c.currentTime, 0.4, { freq: 400, q: 1.2, gain: 0.25, attack: 0.15 });
    f.frequency.exponentialRampToValueAtTime(3000, c.currentTime + 0.35);
  },
};
