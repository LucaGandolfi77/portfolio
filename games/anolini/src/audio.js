/* Quiet kitchen sounds, all synthesised. iOS lets sound start only inside a finished touch, so unlock() is called there. */
let ctx, out, noise, rubSrc, rubBand, rubGain, simmerGain, on = true, note = 0;
const now = () => ctx.currentTime;
function ready() {
  if (!on) return false;
  if (!ctx) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false;
    ctx = new C(); out = ctx.createGain(); out.gain.value = 0.55; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; out.connect(lp); lp.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.86 + (Math.random() * 2 - 1) * 0.3; d[i] = b; }
    for (let i = 0; i < 2000; i++) d[i] = d[i] * i / 2000 + d[d.length - 2000 + i] * (1 - i / 2000);
    rubSrc = ctx.createBufferSource(); rubSrc.buffer = noise; rubSrc.loop = true; rubSrc.loopEnd = 2 - 2000 / ctx.sampleRate; rubBand = ctx.createBiquadFilter(); rubBand.type = 'bandpass'; rubBand.Q.value = 0.8; rubGain = ctx.createGain(); rubGain.gain.value = 0; rubSrc.connect(rubBand).connect(rubGain).connect(out); rubSrc.start();
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.5; f.type = 'lowpass'; f.frequency.value = 340; simmerGain = ctx.createGain(); simmerGain.gain.value = 0; s.connect(f).connect(simmerGain).connect(out); s.start();
  }
  return ctx.state === 'running';
}
export function unlock() { ready(); if (ctx && on && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); }
export function setSound(v) { on = v; if (ctx) { if (v) unlock(); else ctx.suspend().catch(() => {}); } }
export function rest(hidden) { if (ctx) { if (hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); } }
/* the hand rubbing on something: flour, wood, grater */
export function rub(freq, level) { if (!ready()) return; rubBand.frequency.setTargetAtTime(freq, now(), 0.05); rubGain.gain.setTargetAtTime(Math.min(0.5, level), now(), 0.05); }
export function hush() { if (ctx) rubGain.gain.setTargetAtTime(0, now(), 0.09); }
export function simmer(level) { if (ready()) simmerGain.gain.setTargetAtTime(level * 0.5, now(), 0.6); else if (ctx) simmerGain.gain.value = 0; }
function tone(f0, f1, len, gain, type = 'sine', delay = 0) {
  if (!ready()) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = now() + delay; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
}
function puff(freq, len, gain, q = 1) {
  if (!ready()) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
export const soft = () => { puff(260, 0.2, 0.5); tone(120, 70, 0.16, 0.16); };
export const drop = () => { tone(240, 95, 0.13, 0.22); puff(500, 0.09, 0.2); };
export const tock = () => { tone(520, 190, 0.07, 0.2, 'triangle'); puff(900, 0.05, 0.3); };
export const splash = () => { puff(700, 0.35, 0.5, 0.6); tone(330, 120, 0.2, 0.15); };
export const bubble = () => tone(170 + Math.random() * 190, 420 + Math.random() * 260, 0.07 + Math.random() * 0.05, 0.035);
export const clink = () => { tone(2150, 2120, 0.22, 0.035); tone(3480, 3450, 0.12, 0.014); puff(620, 0.12, 0.14); };
export const page = () => puff(1900, 0.22, 0.35, 0.5);
/* warm plucked notes: the work of the hands slowly plays a small tune of its own */
const TUNE = [0, 4, 7, 9, 7, 4, 2, 4, 0, -3, 0, 2, 4, 7, 4, 2, 0, -5, -3, 0];
function pluck(semi, gain = 0.13, delay = 0) { const f = 392 * 2 ** (semi / 12); tone(f, f * 0.999, 1.3, gain, 'sine', delay); tone(f * 3.01, f * 3, 0.25, gain * 0.16, 'sine', delay); }
export const step = () => pluck(TUNE[note++ % TUNE.length]);
export const chime = () => [0, 4, 7, 12].forEach((s, i) => pluck(s, 0.11, i * 0.11));
export const audioState = () => (ctx ? ctx.state : 'none');
