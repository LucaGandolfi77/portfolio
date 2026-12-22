/* Vetralia — suoni e musica sintetizzati. Valzer e melodia sono originali. */

let ctx = null, master = null, music = null, timer = 0, next = 0, beat = 0;
const on = { sound: true, music: true };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/* La melodia del carillon: una nota per ogni ingranaggio montato. */
export const MELODY = [74, 81, 79, 78, 71, 76, 73, 74];

export function unlock() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    master = ctx.createGain(); master.gain.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.32; music.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setAudio(o) { Object.assign(on, o); if (!on.music) stopMusic(); }

function tone(f, t, dur, { type = 'sine', vol = 0.2, to = 0, out = master, attack = 0.004 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(t, dur, { vol = 0.2, freq = 1200, type = 'bandpass', q = 1 } = {}) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5, dur + 0.02);
}
/* carillon: fondamentale più un parziale alto che svanisce presto */
function chime(n, t, vol = 0.16, out = master) { tone(hz(n), t, 0.9, { vol, out }); tone(hz(n) * 3.01, t, 0.25, { vol: vol * 0.35, out }); }

const last = {};
/** `near` 0..1 attenua i suoni lontani dal giocatore. */
export function play(name, near = 1, arg = 0) {
  if (!ctx || !on.sound || near <= 0.05) return;
  const t = ctx.currentTime;
  if (t - (last[name] || 0) < 0.035) return;
  last[name] = t;
  const v = near;
  switch (name) {
    case 'fan': noise(t, 0.12, { vol: 0.28 * v, freq: 900 }); tone(210, t, 0.12, { type: 'square', vol: 0.08 * v, to: 90 }); break;
    case 'twin': tone(980, t, 0.09, { type: 'triangle', vol: 0.15 * v, to: 420 }); break;
    case 'lob': tone(180, t, 0.25, { vol: 0.2 * v, to: 520 }); break;
    case 'steam': noise(t, 0.28, { vol: 0.16 * v, freq: 3600, type: 'highpass', q: 0.5 }); break;
    case 'bounce': tone(1500, t, 0.16, { type: 'triangle', vol: 0.15 * v, to: 300 }); noise(t, 0.05, { vol: 0.2 * v, freq: 3000 }); break;
    case 'bubble': tone(300, t, 0.13, { vol: 0.22 * v, to: 720 }); break;
    case 'pop': tone(900, t, 0.06, { vol: 0.16 * v, to: 1700 }); break;
    case 'ricochet': tone(2100, t, 0.22, { vol: 0.12 * v, to: 1300 }); tone(3150, t, 0.12, { vol: 0.05 * v }); break;
    case 'heal': chime(83, t, 0.07 * v); break;
    case 'tide': noise(t, 0.9, { vol: 0.22 * v, freq: 500, type: 'lowpass' }); break;
    case 'glass': noise(t, 0.3, { vol: 0.3 * v, freq: 4200, q: 0.7 }); tone(2300, t, 0.2, { vol: 0.05 * v, to: 1500 }); break;
    case 'hit': noise(t, 0.07, { vol: 0.2 * v, freq: 2200 }); break;
    case 'hurt': tone(150, t, 0.16, { type: 'sawtooth', vol: 0.14, to: 70 }); break;
    case 'clang': tone(1250, t, 0.25, { type: 'triangle', vol: 0.12 * v }); tone(1870, t, 0.2, { vol: 0.07 * v }); break;
    case 'ko': [0, 0.07, 0.14, 0.23].forEach((d, i) => { noise(t + d, 0.09, { vol: 0.2 * v, freq: 1600 - i * 300 }); tone(500 - i * 95, t + d, 0.12, { type: 'triangle', vol: 0.12 * v }); }); break;
    case 'crank': noise(t, 0.03, { vol: 0.16, freq: 1500 + arg * 2200, q: 4 }); break;
    case 'empty': tone(120, t, 0.08, { type: 'square', vol: 0.08 }); tone(95, t + 0.09, 0.1, { type: 'square', vol: 0.08 }); break;
    case 'pick': chime(86, t, 0.12 * v); chime(90, t + 0.06, 0.1 * v); break;
    case 'steal': tone(620, t, 0.3, { type: 'triangle', vol: 0.18, to: 240 }); break;
    case 'full': [62, 69, 74, 78].forEach((n, i) => chime(n, t + i * 0.045, 0.14 * v)); break;
    case 'ready': chime(81, t, 0.12); chime(88, t + 0.1, 0.12); break;
    case 'eject': noise(t, 0.4, { vol: 0.16 * v, freq: 300, type: 'lowpass' }); break;
    case 'click': tone(660, t, 0.06, { type: 'triangle', vol: 0.1 }); break;
  }
}

/** Suona la melodia fino alla nota raggiunta: il punteggio si sente. */
export function playMelody(notes, own, whole = false) {
  if (!ctx || !on.sound) return;
  const t = ctx.currentTime + 0.02, gap = whole ? 0.24 : 0.12, off = own ? 0 : -12;
  MELODY.slice(0, notes).forEach((n, i) => { chime(n + off, t + i * gap, own ? 0.15 : 0.1); if (whole) chime(n + off - 12, t + i * gap, 0.1); });
}

const CHORDS = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64], [50, 57, 62, 66], [52, 55, 59, 64], [45, 55, 61, 64], [50, 57, 62, 66]];
const TUNE = [78, 0, 81, 83, 81, 78, 79, 0, 74, 76, 0, 0, 78, 74, 69, 71, 0, 79, 76, 73, 69, 74, 0, 0];
export function startMusic(bpm = 156) {
  if (!ctx || !on.music || timer) return;
  next = ctx.currentTime + 0.1; beat = 0;
  timer = setInterval(() => {
    while (next < ctx.currentTime + 0.35) {
      const bar = Math.floor(beat / 3) % CHORDS.length, b = beat % 3, c = CHORDS[bar], d = 60 / bpm;
      if (b === 0) tone(hz(c[0] - 12), next, d * 1.6, { type: 'triangle', vol: 0.5, out: music });
      else for (const n of c.slice(1)) tone(hz(n), next, d * 0.55, { type: 'triangle', vol: 0.11, out: music });
      // la melodia tace un giro sì e uno no
      const n = TUNE[beat % TUNE.length];
      if (n && Math.floor(beat / TUNE.length) % 2 === 0) chime(n, next, 0.24, music);
      next += d; beat++;
    }
  }, 90);
}
export function stopMusic() { clearInterval(timer); timer = 0; }
export function suspend() { stopMusic(); if (ctx && ctx.state === 'running') ctx.suspend(); }
export const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* facoltativo */ } };
