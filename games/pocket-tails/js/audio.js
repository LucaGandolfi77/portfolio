/* Pocket Tails: synthesised sound (no audio files). Web Audio must be started by a user gesture on iOS, so unlock() is called from the first
   touch, and the context is resumed whenever the page comes back or iOS reports it "interrupted". */
let ctx = null, master = null, sfxGain = null, musGain = null, musBus = null, comp = null, noiseBuf = null;
const S = { sound: true, music: true, unlocked: false, level: 0.5, lull: false };

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
  // mix: everything goes through a gentle compressor so a bark on top of music and a combo of coins never clip
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master); musGain = ctx.createGain(); musGain.gain.value = 0.0; musGain.connect(master);
  try {                                                  // a small synthetic room for the music: decaying noise as the impulse response
    const len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.28; musBus = ctx.createGain(); musBus.connect(musGain); musBus.connect(conv); conv.connect(wet); wet.connect(musGain);
  } catch (e) { musBus = musGain; }
  const n = ctx.sampleRate * 1, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b;
  ctx.onstatechange = () => { if (ctx.state === 'interrupted' || ctx.state === 'suspended') S.unlocked = false; };
  return ctx;
}
export function unlock() {
  const c = ensure(); if (!c) return;
  const go = () => { S.unlocked = true; if (S.music) startMusic(); };
  if (c.state !== 'running') c.resume().then(go).catch(() => {}); else go();
  // iOS: a silent buffer inside the gesture makes sure output is really enabled
  try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } catch (e) { /* ignore */ }
}
export function resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function setEnabled(sound, music) { S.sound = sound; S.music = music; if (musGain && ctx) musGain.gain.setTargetAtTime(music ? S.level : 0, ctx.currentTime, 0.3); if (music) startMusic(); }
/** Animal voices duck the music for a moment so they stay clear. */
function duck(secs = 0.5) { if (!ctx || !S.music || S.lull) return; const t = ctx.currentTime; musGain.gain.cancelScheduledValues(t); musGain.gain.setTargetAtTime(S.level * 0.45, t, 0.03); musGain.gain.setTargetAtTime(S.level, t + secs, 0.25); }

function env(g, t, a, d, peak, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function osc(type, f0, f1, t, dur, peak, dest = sfxGain, a = 0.01) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, a, dur, peak); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + a + 0.05); return o;
}
function noise(t, dur, peak, freq, q = 1, type = 'bandpass', dest = sfxGain) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  env(g, t, 0.01, dur, peak); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.1);
}
function ready() { return S.sound && ctx && ctx.state === 'running'; }

/** Formant-ish voice: a saw through two bandpass filters whose centres sweep. pitch scales the voice (breed). */
function voice(t, dur, f0, f1, formants, peak, pitch) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * pitch, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f1 * pitch), t + dur);
  env(g, t, Math.min(0.03, dur * 0.2), dur, peak);
  for (const [a, b, q] of formants) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + dur); o.connect(f); f.connect(g); }
  g.connect(sfxGain); o.start(t); o.stop(t + dur + 0.1);
}

export const sfx = {
  bark(pitch = 1) { if (!ready()) return; duck(0.5); const t = ctx.currentTime; for (let i = 0; i < 2; i++) { const s = t + i * 0.16; voice(s, 0.13, 330, 190, [[700, 500, 5], [1500, 1100, 6]], 0.5, pitch); noise(s, 0.06, 0.15, 1800, 1); } },
  yip(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; voice(t, 0.1, 620, 480, [[900, 800, 6], [2200, 1800, 8]], 0.4, pitch); },
  meow(pitch = 1) { if (!ready()) return; duck(0.8); const t = ctx.currentTime; voice(t, 0.55, 520, 760, [[800, 1300, 7], [2200, 2800, 9]], 0.35, pitch); voice(t + 0.3, 0.3, 760, 430, [[1300, 700, 7], [2800, 1800, 9]], 0.25, pitch); },
  mew(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; voice(t, 0.25, 800, 1000, [[1200, 1600, 8], [3000, 3400, 9]], 0.25, pitch); },
  purr() { if (!ready()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; lfo.frequency.value = 24; lg.gain.value = 0.12; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + 1.5);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; lfo.connect(lg); lg.connect(g.gain); o.connect(f); f.connect(g); g.connect(sfxGain); o.start(t); lfo.start(t); o.stop(t + 1.6); lfo.stop(t + 1.6); },
  pant() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.22, 0.14, 0.12, 2400, 0.8, 'bandpass'); },
  whine(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; voice(t, 0.5, 700, 420, [[900, 700, 7], [2000, 1500, 8]], 0.25, pitch); },
  crunch() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.09, 0.05, 0.3, 2800 + i * 300, 1.2); },
  slurp() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 3; i++) osc('sine', 300 + i * 80, 600 + i * 120, t + i * 0.12, 0.09, 0.2); },
  splash() { if (!ready()) return; const t = ctx.currentTime; noise(t, 0.35, 0.25, 1500, 0.5, 'highpass'); },
  bubble() { if (!ready()) return; const t = ctx.currentTime, f = 500 + Math.random() * 500; osc('sine', f, f * 2, t, 0.09, 0.18); },
  brush() { if (!ready()) return; noise(ctx.currentTime, 0.12, 0.1, 4500, 1.5, 'bandpass'); },
  click() { if (!ready()) return; const t = ctx.currentTime; osc('square', 1800, 1300, t, 0.025, 0.22); noise(t, 0.015, 0.2, 5000, 2); },
  tap() { if (!ready()) return; osc('sine', 660, 760, ctx.currentTime, 0.06, 0.12); },
  coin() { if (!ready()) return; const t = ctx.currentTime; osc('triangle', 988, 988, t, 0.08, 0.2); osc('triangle', 1319, 1319, t + 0.07, 0.18, 0.2); },
  good() { if (!ready()) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + i * 0.08, 0.2, 0.2)); },
  oops() { if (!ready()) return; const t = ctx.currentTime; osc('triangle', 330, 220, t, 0.25, 0.2); },
  whoosh() { if (!ready()) return; noise(ctx.currentTime, 0.25, 0.15, 900, 0.7, 'bandpass'); },
  squeak() { if (!ready()) return; const t = ctx.currentTime; osc('sine', 1400, 2100, t, 0.08, 0.2); osc('sine', 1900, 1500, t + 0.09, 0.08, 0.15); },
  pop() { if (!ready()) return; const t = ctx.currentTime; osc('sine', 900, 200, t, 0.08, 0.25); },
  zzz() { if (!ready()) return; const t = ctx.currentTime; osc('sine', 220, 180, t, 0.7, 0.07); },
  rain: null,
  /* ---- new in 0.2 ---- */
  sniff() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.13, 0.08, 0.12, 2000 + i * 500, 2, 'bandpass'); },
  /** treasure hunt: a ping that gets higher and faster-feeling the warmer you are (warmth 0..1) */
  ping(warmth = 0) { if (!ready()) return; const t = ctx.currentTime, f = 440 * Math.pow(2, warmth * 1.5); osc('sine', f, f, t, 0.12, 0.2); if (warmth > 0.6) osc('sine', f * 1.5, f * 1.5, t + 0.1, 0.12, 0.16); },
  dig() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.1, 0.09, 0.2, 500 + (i % 2) * 300, 0.9, 'lowpass'); },
  /** concert: one sung note per lane, in the pet's own voice (dog or cat). */
  note(lane, species = 'dog', pitch = 1, grade = 'good') {
    if (!ready()) return; duck(0.35); const t = ctx.currentTime, f = [262, 330, 392][lane] || 330, peak = grade === 'perfect' ? 0.42 : 0.3;
    if (species === 'cat') voice(t, 0.34, f * 1.5, f * 1.45, [[800, 1100, 7], [2400, 2700, 9]], peak, pitch);
    else voice(t, 0.3, f * 0.75, f * 0.7, [[700, 650, 5], [1500, 1300, 6]], peak, pitch);
    if (grade === 'perfect') osc('triangle', f * 2, f * 2, t, 0.25, 0.06);
  },
  kick() { if (!ready()) return; const t = ctx.currentTime; osc('sine', 150, 45, t, 0.18, 0.35); },
  hat() { if (!ready()) return; noise(ctx.currentTime, 0.04, 0.07, 7000, 1.5, 'highpass'); },
  bass(i = 0) { if (!ready()) return; const t = ctx.currentTime, f = [98, 98, 110, 87][i % 4]; osc('triangle', f, f, t, 0.32, 0.18); },
  shutter() { if (!ready()) return; const t = ctx.currentTime; noise(t, 0.03, 0.25, 3000, 1.5, 'highpass'); noise(t + 0.06, 0.04, 0.2, 2200, 1.5, 'highpass'); },
  crack() { if (!ready()) return; const t = ctx.currentTime; noise(t, 0.04, 0.3, 3500, 1, 'bandpass'); osc('square', 900, 400, t, 0.05, 0.15); },
  hatch() { if (!ready()) return; const t = ctx.currentTime; [392, 523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + 0.1 + i * 0.09, 0.3, 0.2)); },
  cook() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) noise(t + i * 0.07, 0.06, 0.1, 3000 + i * 400, 1, 'bandpass'); osc('triangle', 784, 784, t + 0.5, 0.25, 0.18); },
  sticker() { if (!ready()) return; const t = ctx.currentTime; [659, 880, 1319].forEach((f, i) => osc('triangle', f, f, t + i * 0.07, 0.25, 0.2)); noise(t, 0.1, 0.06, 6000, 1, 'highpass'); },
};

/* ---- the lullaby: a slow music-box tune, much quieter, with a fade out at the end ---- */
const LULLABY = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 4, 7];   // semitones above C4, pentatonic-ish and gentle
let lullTimer = 0, lullStep = 0;
export function lullaby(on) {
  if (!ctx) return; clearTimeout(lullTimer); S.lull = !!on;
  if (!on) { musGain.gain.setTargetAtTime(S.music ? S.level : 0, ctx.currentTime, 1.5); return; }
  musGain.gain.setTargetAtTime(S.sound ? 0.7 : 0, ctx.currentTime, 0.8); lullStep = 0;
  const tick = () => {
    if (!S.lull || !ctx) return; lullTimer = setTimeout(tick, 900);
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.02, n = LULLABY[lullStep++ % LULLABY.length], f = 261.63 * Math.pow(2, n / 12);
    for (const [mul, pk] of [[1, 0.1], [2, 0.03], [3, 0.012]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * mul; env(g, t, 0.01, 1.8, pk); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 2); }
    if (lullStep % 8 === 1) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 130.81; env(g, t, 0.8, 4, 0.05); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 5); }
  };
  tick();
}
/** Leaves a quiet moment: fades everything the lullaby made. */
export function fadeOut(secs = 4) { if (ctx) musGain.gain.setTargetAtTime(0.0001, ctx.currentTime, secs / 3); }
/** The peak level of the master bus since the last call (for tests of the mix). */
export function meter() { if (!ctx) return null; if (!meterNode) { meterNode = ctx.createAnalyser(); meterNode.fftSize = 1024; comp.connect(meterNode); } const d = new Float32Array(meterNode.fftSize); meterNode.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); return m; }
let meterNode = null;

/* ---- music: a slow pentatonic lullaby with soft pads, generated live and quiet ---- */
let musicOn = false, musicTimer = 0, step = 0, mood = 'day';
export function setMusicMood(m) { mood = m; }
function startMusic() {
  if (musicOn || !ctx) return; musicOn = true; musGain.gain.setTargetAtTime(S.music ? S.level : 0, ctx.currentTime, 0.5);
  const scales = { day: [0, 2, 4, 7, 9, 12, 14, 16], night: [0, 3, 5, 7, 10, 12, 15], play: [0, 2, 4, 7, 9, 12, 16, 19] };
  const base = 261.63;
  const tick = () => {
    if (!ctx) return; musicTimer = setTimeout(tick, mood === 'play' ? 330 : 520);
    if (!S.music || S.lull || ctx.state !== 'running') return;
    const sc = scales[mood] || scales.day, t = ctx.currentTime + 0.02;
    const n = sc[Math.floor(Math.random() * sc.length)], f = base * Math.pow(2, n / 12) * (Math.random() < 0.2 ? 0.5 : 1);
    if (Math.random() < 0.72) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; env(g, t, 0.02, 0.9, mood === 'night' ? 0.05 : 0.07); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 1.1); }
    if (step++ % 8 === 0) { const root = [0, 5, 7, 4][(step >> 3) % 4]; for (const iv of [0, 4, 7]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = base * 0.5 * Math.pow(2, (root + iv) / 12); env(g, t, 0.6, 3.2, 0.03); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 4.2); } }
  };
  tick();
}
export function stopMusic() { musicOn = false; clearTimeout(musicTimer); }
export const audioState = () => ({ ctx: ctx ? ctx.state : 'none', unlocked: S.unlocked });
document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
window.addEventListener('pageshow', resume);
