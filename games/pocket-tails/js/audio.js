/* Pocket Tails: synthesised sound (no audio files). Web Audio must be started by a user gesture on iOS, so unlock() is called from the first
   touch, and the context is resumed whenever the page comes back or iOS reports it "interrupted". */
let ctx = null, master = null, sfxGain = null, musGain = null, noiseBuf = null;
const S = { sound: true, music: true, unlocked: false };

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.connect(master); musGain = ctx.createGain(); musGain.gain.value = 0.0; musGain.connect(master);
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
export function setEnabled(sound, music) { S.sound = sound; S.music = music; if (musGain && ctx) musGain.gain.setTargetAtTime(music ? 0.5 : 0, ctx.currentTime, 0.3); if (music) startMusic(); }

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
  bark(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 2; i++) { const s = t + i * 0.16; voice(s, 0.13, 330, 190, [[700, 500, 5], [1500, 1100, 6]], 0.5, pitch); noise(s, 0.06, 0.15, 1800, 1); } },
  yip(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; voice(t, 0.1, 620, 480, [[900, 800, 6], [2200, 1800, 8]], 0.4, pitch); },
  meow(pitch = 1) { if (!ready()) return; const t = ctx.currentTime; voice(t, 0.55, 520, 760, [[800, 1300, 7], [2200, 2800, 9]], 0.35, pitch); voice(t + 0.3, 0.3, 760, 430, [[1300, 700, 7], [2800, 1800, 9]], 0.25, pitch); },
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
};

/* ---- music: a slow pentatonic lullaby with soft pads, generated live and quiet ---- */
let musicOn = false, musicTimer = 0, step = 0, mood = 'day';
export function setMusicMood(m) { mood = m; }
function startMusic() {
  if (musicOn || !ctx) return; musicOn = true; musGain.gain.setTargetAtTime(S.music ? 0.5 : 0, ctx.currentTime, 0.5);
  const scales = { day: [0, 2, 4, 7, 9, 12, 14, 16], night: [0, 3, 5, 7, 10, 12, 15], play: [0, 2, 4, 7, 9, 12, 16, 19] };
  const base = 261.63;
  const tick = () => {
    if (!ctx) return; musicTimer = setTimeout(tick, mood === 'play' ? 330 : 520);
    if (!S.music || ctx.state !== 'running') return;
    const sc = scales[mood] || scales.day, t = ctx.currentTime + 0.02;
    const n = sc[Math.floor(Math.random() * sc.length)], f = base * Math.pow(2, n / 12) * (Math.random() < 0.2 ? 0.5 : 1);
    if (Math.random() < 0.72) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; env(g, t, 0.02, 0.9, mood === 'night' ? 0.05 : 0.07); o.connect(g); g.connect(musGain); o.start(t); o.stop(t + 1.1); }
    if (step++ % 8 === 0) { const root = [0, 5, 7, 4][(step >> 3) % 4]; for (const iv of [0, 4, 7]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = base * 0.5 * Math.pow(2, (root + iv) / 12); env(g, t, 0.6, 3.2, 0.03); o.connect(g); g.connect(musGain); o.start(t); o.stop(t + 4.2); } }
  };
  tick();
}
export function stopMusic() { musicOn = false; clearTimeout(musicTimer); }
export const audioState = () => ({ ctx: ctx ? ctx.state : 'none', unlocked: S.unlocked });
document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
window.addEventListener('pageshow', resume);
