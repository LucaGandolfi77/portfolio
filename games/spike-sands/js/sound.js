/* Tiny WebAudio synth: ball hits, the sand, a whistle, UI blips. Nothing is downloaded. Crowd and sea beds come in M3. */
let ctx = null, master = null, volume = 0.8;
function ensure() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
export const whistle = () => { burst(2400, 0.35, 0.08, 'sine', 120); burst(2480, 0.35, 0.05, 'sine', 120); };
export const ui = () => burst(660, 0.07, 0.1, 'triangle', 200);
export const good = (k = 1) => { burst(520 * k, 0.08, 0.08, 'triangle'); setTimeout(() => burst(780 * k, 0.1, 0.08, 'triangle'), 70); };
