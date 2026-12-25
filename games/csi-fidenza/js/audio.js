/* Voci di Nebbia — musica e suoni originali, sintetizzati nel browser.
   Nessun file audio. Tre brani: "paese" (valzer lento da fisarmonica),
   "laboratorio" (pad e arpeggio), "bacheca" (bordone teso). */

let ctx = null, master = null, musicBus = null, sfxBus = null;
let musicVol = 0.6, sfxVol = 0.8, muted = false;
let current = null, timer = null, nextTime = 0, step = 0;

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    applyVolumes();
  } catch (e) { ctx = null; }
}

export function setVolumes(m, s, mute) {
  musicVol = m; sfxVol = s; muted = !!mute;
  applyVolumes();
}

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.05);
  musicBus.gain.setTargetAtTime(musicVol * 0.5, t, 0.2);
  sfxBus.gain.setTargetAtTime(sfxVol, t, 0.05);
}

/* ---------- strumenti ---------- */
function accordion(freq, t, dur, vol = 0.08, bus = musicBus) {
  const out = ctx.createGain();
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = Math.min(3000, freq * 3); f.Q.value = 0.7;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(vol, t + 0.06);
  out.gain.setValueAtTime(vol * 0.85, t + dur * 0.7);
  out.gain.linearRampToValueAtTime(0, t + dur);
  const lfo = ctx.createOscillator(); const lg = ctx.createGain();
  lfo.frequency.value = 5.2; lg.gain.value = freq * 0.004; lfo.connect(lg);
  for (const [type, det, g] of [['sawtooth', -6, 0.5], ['square', 5, 0.35]]) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det;
    lg.connect(o.frequency);
    const og = ctx.createGain(); og.gain.value = g;
    o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
  lfo.start(t); lfo.stop(t + dur + 0.05);
  f.connect(out); out.connect(bus);
}

function pluck(freq, t, dur, vol = 0.1, type = 'triangle', bus = musicBus) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}

function pad(freqs, t, dur, vol = 0.05, bus = musicBus) {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + dur * 0.4); out.gain.linearRampToValueAtTime(0, t + dur);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  for (const fr of freqs) for (const d of [-8, 8]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = d;
    o.connect(f); o.start(t); o.stop(t + dur + 0.1);
  }
  f.connect(out); out.connect(bus);
}

function noiseBuf(sec) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

/* ---------- brani ---------- */
// Valzer in la minore, 3/4. Accordi originali: (radice MIDI, terza/quinta)
const WALTZ = [
  [45, [57, 60, 64]], [50, [57, 62, 65]], [52, [56, 59, 62]], [45, [57, 60, 64]],
  [41, [57, 60, 65]], [48, [55, 60, 64]], [52, [56, 59, 64]], [45, [57, 60, 64]],
];
const MELODY = [ // una nota per battito, 0 = pausa
  76, 0, 74, 72, 0, 74, 71, 72, 74, 72, 0, 0,
  77, 0, 76, 74, 72, 71, 72, 0, 69, 0, 0, 0,
];

const SONGS = {
  town: {
    beat: 60 / 80,
    play(i, t, beat) {
      const bar = Math.floor(i / 3) % WALTZ.length;
      const [root, ch] = WALTZ[bar];
      const b = i % 3;
      if (b === 0) pluck(NOTE(root - 12), t, beat * 1.2, 0.12, 'triangle');
      else ch.forEach((n) => accordion(NOTE(n), t, beat * 0.7, 0.025));
      const m = MELODY[i % MELODY.length];
      if (m && (Math.floor(i / MELODY.length) % 2 === 1)) accordion(NOTE(m), t, beat * 0.95, 0.045);
    },
  },
  lab: {
    beat: 60 / 96 / 2,
    play(i, t, beat) {
      const seq = [60, 64, 67, 71, 74, 71, 67, 64];
      const chords = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];
      if (i % 32 === 0) pad(chords[(i / 32) % 4].map(NOTE), t, beat * 32, 0.022);
      if (i % 2 === 0) pluck(NOTE(seq[(i / 2) % 8] + ((i % 64) > 31 ? -3 : 0)), t, beat * 3, 0.04, 'sine');
    },
  },
  board: {
    beat: 60 / 70,
    play(i, t, beat) {
      if (i % 8 === 0) pad([NOTE(38), NOTE(45), NOTE(50)], t, beat * 8, 0.03);
      if (i % 2 === 0) { pluck(NOTE(33), t, 0.25, 0.14, 'sine'); pluck(NOTE(33), t + 0.22, 0.2, 0.08, 'sine'); }
    },
  },
};

export function music(name) {
  if (!ctx) return;
  if (current === name) return;
  current = name;
  if (timer) { clearInterval(timer); timer = null; }
  if (!name || !SONGS[name]) return;
  step = 0; nextTime = ctx.currentTime + 0.1;
  const song = SONGS[name];
  timer = setInterval(() => {
    while (nextTime < ctx.currentTime + 0.25) {
      song.play(step, nextTime, song.beat);
      nextTime += song.beat; step++;
    }
  }, 60);
}

/* ---------- effetti ---------- */
export const sfx = {
  tap() { if (!ctx) return; pluck(880, ctx.currentTime, 0.05, 0.04, 'square', sfxBus); },
  paper() {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.18);
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start();
  },
  fact() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79].forEach((n, i) => pluck(NOTE(n), t + i * 0.07, 0.5, 0.08, 'triangle', sfxBus)); },
  sample() { if (!ctx) return; const t = ctx.currentTime; pluck(NOTE(67), t, 0.25, 0.07, 'sine', sfxBus); pluck(NOTE(74), t + 0.08, 0.3, 0.06, 'sine', sfxBus); },
  whisper() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.9);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(1200, t); f.frequency.linearRampToValueAtTime(3200, t + 0.35); f.frequency.linearRampToValueAtTime(1800, t + 0.8);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 0.85);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
  },
  refute() { if (!ctx) return; const t = ctx.currentTime; pluck(NOTE(64), t, 0.3, 0.1, 'square', sfxBus); pluck(NOTE(57), t + 0.12, 0.45, 0.1, 'square', sfxBus); },
  confirm() { if (!ctx) return; const t = ctx.currentTime; pluck(NOTE(67), t, 0.3, 0.08, 'triangle', sfxBus); pluck(NOTE(72), t + 0.1, 0.5, 0.09, 'triangle', sfxBus); },
  trustUp() { if (!ctx) return; pluck(NOTE(79), ctx.currentTime, 0.35, 0.05, 'sine', sfxBus); },
  trustDown() { if (!ctx) return; pluck(NOTE(55), ctx.currentTime, 0.4, 0.07, 'sine', sfxBus); },
  bell() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [[196, 0.12], [196 * 2.01, 0.06], [196 * 2.76, 0.04], [196 * 5.4, 0.02]].forEach(([f, v]) => pluck(f, t, 4.5, v, 'sine', sfxBus));
  },
  tick() { if (!ctx) return; pluck(2400, ctx.currentTime, 0.03, 0.03, 'square', sfxBus); },
  error() { if (!ctx) return; const t = ctx.currentTime; pluck(NOTE(50), t, 0.3, 0.1, 'sawtooth', sfxBus); },
  verdict(good) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const seq = good ? [57, 60, 64, 69] : [57, 56, 53, 45];
    seq.forEach((n, i) => accordion(NOTE(n), t + i * 0.22, 0.6, 0.06, sfxBus));
  },
};
