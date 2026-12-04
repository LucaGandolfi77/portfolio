/* Tiny WebAudio synth: a meow, a footfall tick, a land thump, a soft purr. Nothing is downloaded. */
let ctx = null, master = null, volume = 0.8;
function ensure() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function unlock() { ensure(); }
/** Optional sound captions: main.js registers a callback that receives a short key (meow, skitter, ...). */
let capFn = null; const cap = (k) => { if (capFn) capFn(k); };
export const onCaption = (f) => { capFn = f; };
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; }

export function meow(pitch = 1) {
  const c = ensure(); if (!c) return; cap('meow'); const t = c.currentTime, dur = 0.62;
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
export const land = () => { cap('thud'); burst(110, 0.14, 0.2, 'sine', -50); };
export const step = () => burst(1400 + Math.random() * 300, 0.025, 0.03, 'square');
export const ui = () => burst(660, 0.07, 0.1, 'triangle', 200);
/** A short burst of "glyph" blips for a Tinker talking. */
export function blip(seed = 1) {
  const c = ensure(); if (!c) return; cap('glyphs'); let h = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280;
  for (let i = 0; i < 5; i++) { h = (h * 9301 + 49297) % 233280; const f = 300 + (h / 233280) * 500; setTimeout(() => burst(f, 0.06, 0.07, 'square'), i * 70); }
}

/** A burst of tiny scuttling ticks: the closer the swarm, the louder (near is the distance of the nearest mite in metres). */
export function skitter(near = 10) {
  const v = Math.max(0, Math.min(1, (9 - near) / 8)) * 0.07; if (v <= 0.004) return; cap('skitter');
  for (let i = 0; i < 3; i++) setTimeout(() => burst(2400 + Math.random() * 1800, 0.018, v, 'square'), i * 45 + Math.random() * 30);
}
/** Dot's UV burst: a rising zap. */
export const zap = () => { cap('zap'); burst(180, 0.35, 0.14, 'sawtooth', 1400); setTimeout(() => burst(1800, 0.2, 0.06, 'triangle', -900), 90); };
/** An ambient bed per mood: a low drone with a slow wobble (quiet, synthesised, replaced when the mood changes). */
let bed = null;
export function setBed(mood) {
  const c = ensure(); if (!c || (bed && bed.mood === mood)) return;
  if (bed) { const old = bed; old.g.gain.cancelScheduledValues(c.currentTime); old.g.gain.linearRampToValueAtTime(0, c.currentTime + 0.8); setTimeout(() => { old.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); old.g.disconnect(); }, 900); bed = null; }
  const P = { alley: [55, 'sine', 0.05, 0.12], market: [110, 'triangle', 0.035, 0.2], undercroft: [41, 'sawtooth', 0.045, 0.07], rooftop: [82, 'sine', 0.03, 0.1], tower: [62, 'triangle', 0.04, 0.09], sky: [196, 'sine', 0.035, 0.12] }[mood]; if (!P) return;
  const g = c.createGain(), f = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
  f.type = 'lowpass'; f.frequency.value = mood === 'undercroft' ? 180 : 420; o.type = o2.type = P[1]; o.frequency.value = P[0]; o2.frequency.value = P[0] * 1.5; o2.detune.value = 7;
  lfo.frequency.value = P[3]; lg.gain.value = P[2] * 0.4; lfo.connect(lg); lg.connect(g.gain);
  g.gain.value = 0; g.gain.linearRampToValueAtTime(P[2], c.currentTime + 1.2); o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
  o.start(); o2.start(); lfo.start(); bed = { mood, g, nodes: [o, o2, lfo] };
}

/** The fans of the tower: one low whirr, louder and higher the closer and faster the nearest spinning fan (k 0..1, speed in rad/s). */
let whirrNode = null;
export function whirr(k = 0, speed = 0) {
  const c = ensure(); if (!c) return;
  if (k > 0.25 && speed > 0) cap('whirr');
  if (!whirrNode) { if (k <= 0) return; const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(master); o.start(); whirrNode = { o, g }; }
  whirrNode.g.gain.setTargetAtTime(0.06 * Math.max(0, Math.min(1, k)), c.currentTime, 0.12); whirrNode.o.frequency.setTargetAtTime(48 + speed * 4, c.currentTime, 0.2);
}
/** The finale's swell: a rising major arpeggio. */
export function swell() { cap('swell'); [262, 330, 392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => burst(f, 2.2, 0.07, 'sine'), i * 380)); }
