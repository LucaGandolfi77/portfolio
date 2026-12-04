/* Tiny WebAudio synth: a meow, a footfall tick, a land thump, a soft purr. Nothing is downloaded. */
let ctx = null, master = null, volume = 0.8;
function ensure() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function unlock() { ensure(); }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; }

export function meow(pitch = 1) {
  const c = ensure(); if (!c) return; const t = c.currentTime, dur = 0.62;
  const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter();
  o.type = o2.type = 'sawtooth';
  // "mee-ow": pitch rises then falls, the formant filter opens then closes
  const base = 520 * pitch;
  o.frequency.setValueAtTime(base * 0.8, t); o.frequency.linearRampToValueAtTime(base * 1.35, t + dur * 0.35); o.frequency.exponentialRampToValueAtTime(base * 0.6, t + dur);
  o2.frequency.setValueAtTime(base * 0.8 * 1.005, t); o2.frequency.linearRampToValueAtTime(base * 1.35 * 1.005, t + dur * 0.35); o2.frequency.exponentialRampToValueAtTime(base * 0.6 * 1.005, t + dur);
  f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2200, t + dur * 0.35); f.frequency.linearRampToValueAtTime(700, t + dur);
  f2.type = 'lowpass'; f2.frequency.value = 5000;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.06); g.gain.setValueAtTime(0.5, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(f); o2.connect(f); f.connect(f2); f2.connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}
function burst(freq, dur, vol, type = 'sine', slide = 0) {
  const c = ensure(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const jump = () => burst(300, 0.12, 0.12, 'triangle', 220);
export const land = () => burst(110, 0.14, 0.2, 'sine', -50);
export const step = () => burst(1400 + Math.random() * 300, 0.025, 0.03, 'square');
export const ui = () => burst(660, 0.07, 0.1, 'triangle', 200);
/** A short burst of "glyph" blips for a Tinker talking. */
export function blip(seed = 1) {
  const c = ensure(); if (!c) return; let h = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280;
  for (let i = 0; i < 5; i++) { h = (h * 9301 + 49297) % 233280; const f = 300 + (h / 233280) * 500; setTimeout(() => burst(f, 0.06, 0.07, 'square'), i * 70); }
}
