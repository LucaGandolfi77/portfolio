/* Tiny WebAudio synth: ball hits, the sand, a whistle, UI blips. Nothing is downloaded. The sea bed, crowd swells, block thump and serve whoosh are synthesised too. */
/** main.js sets this to show a caption for the sounds that matter (whistle, crowd, block, jump serve). */
let cue = () => {};
export const onCue = (fn) => { cue = fn || (() => {}); };
let ctx = null, master = null, volume = 0.8;
function ensure() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
export function unlock() { ensure(); }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; }
function burst(freq, dur, vol, type = 'sine', slide = 0) {
  const c = ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, vol, freq = 1200, q = 0.8) {
  const c = ensure(); if (!c) return; const t = c.currentTime, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
/** A hand on the ball: power 0..1 makes it deeper and louder (a spike vs a soft set). */
export const hit = (power = 0.5) => { burst(240 - power * 90, 0.09, 0.18 + power * 0.2, 'triangle', -80); hiss(0.05, 0.12 + power * 0.15, 2400, 1.2); };
export const sand = () => hiss(0.28, 0.22, 700, 0.6);
export const whistle = () => { cue('whistle'); burst(2400, 0.35, 0.08, 'sine', 120); burst(2480, 0.35, 0.05, 'sine', 120); };
export const ui = () => burst(660, 0.07, 0.1, 'triangle', 200);
export const good = (k = 1) => { burst(520 * k, 0.08, 0.08, 'triangle'); setTimeout(() => burst(780 * k, 0.1, 0.08, 'triangle'), 70); };

/** A looping bed of sea and wind (filtered noise with a slow swell). Follows the master volume. */
let bed = null;
export function ambience(on) {
  const c = ensure(); if (!c) return;
  if (!on) { if (bed) { try { bed.src.stop(); bed.lfo.stop(); } catch { /* already stopped */ } bed = null; } return; }
  if (bed) return;
  const n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let a = 0;
  for (let i = 0; i < n; i++) { a = a * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = a * 6; }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  src.buffer = buf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 650; g.gain.value = 0.07; lfo.frequency.value = 0.11; lg.gain.value = 0.035;
  lfo.connect(lg); lg.connect(g.gain); src.connect(f); f.connect(g); g.connect(master); src.start(); lfo.start(); bed = { src, lfo };
}
/** The crowd: k 0..1 makes the swell longer and louder (a point, an ace, a stuff block). */
export function crowd(k = 0.5) { if (k > 0.5) cue('crowd'); hiss(0.9 + k * 1.1, 0.07 + k * 0.1, 900 + k * 500, 0.5); if (k > 0.7) setTimeout(() => hiss(0.7, 0.07, 1500, 0.8), 260); }
export const block = () => { cue('block'); burst(110, 0.16, 0.3, 'sine', -50); hiss(0.07, 0.18, 1800, 1); };
/** A fire spike: a rising roar and a deep thud. */
export const fire = () => { cue('fire'); hiss(0.45, 0.26, 520, 0.5); burst(70, 0.35, 0.35, 'sine', -30); burst(300, 0.25, 0.1, 'sawtooth', 500); };
/** A short original flourish for a win. */
export const fanfare = () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => { burst(f, i === 5 ? 0.6 : 0.16, 0.12, 'triangle'); burst(f / 2, i === 5 ? 0.6 : 0.16, 0.06, 'square'); }, i * 120));
export const whoosh = () => { cue('whoosh'); hiss(0.22, 0.12, 1100, 0.7); };
