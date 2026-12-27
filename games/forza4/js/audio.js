// All sound is synthesised here: stone, enamel, wood, ice, and a small plucked-string band.
let ac = null, out = null, sfxBus = null, musicBus = null, noise = null, timer = 0, opts = { sound: true, music: true }, room = 'dusk', step = 0, nextAt = 0; const strings = new Map();
export const audioState = () => ac?.state || 'none';
export function unlock() {
  if (!ac) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ac = new C();
    out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
    sfxBus = ac.createGain(); musicBus = ac.createGain(); sfxBus.gain.value = .9; musicBus.gain.value = 0; sfxBus.connect(out); musicBus.connect(out);
    const n = ac.sampleRate * .4 | 0; noise = ac.createBuffer(1, n, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
  music();
}
export function configure(o) { opts = { ...opts, ...o }; music(); }
export function setRoom(r) { room = r; }
export function pause(hidden) { if (!ac) return; if (hidden) { clearInterval(timer); timer = 0; ac.suspend().catch(() => {}); } else unlock(); }

const ring = (f, t0, d, g, type = 'sine') => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(g, t0); a.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(a).connect(sfxBus); o.start(t0); o.stop(t0 + d + .02); };
const hiss = (f, q, t0, d, g, type = 'bandpass') => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t0); a.gain.exponentialRampToValueAtTime(.0001, t0 + d); s.connect(b).connect(a).connect(sfxBus); s.start(t0, Math.random() * .2); s.stop(t0 + d + .02); };
const ready = () => ac && opts.sound && ac.state === 'running';

/** A piece hits wood or another piece. kind 1 = stone, 2 = enamel; k = strength. */
export function knock(kind, k, row = 0) {
  if (!ready() || k < .03) return; const t = ac.currentTime, p = 1 + row * .045 + (Math.random() - .5) * .03;
  hiss(260 * p, 1.2, t, .09, .9 * k); ring(150 * p, t, .11, .42 * k);
  if (kind === 1) { hiss(2300 * p, 5, t, .045, .8 * k); ring(1480 * p, t, .06, .12 * k); ring(2310 * p, t, .04, .08 * k); }
  else { hiss(3400 * p, 4, t, .03, .5 * k); ring(1046 * p, t, .34, .11 * k); ring(2793 * p, t, .22, .055 * k); ring(5230 * p, t, .1, .025 * k); }
}
export function tick() { if (!ready()) return; const t = ac.currentTime; hiss(1200, 3, t, .025, .16); }
export function slide() { if (!ready()) return; hiss(3000, 2, ac.currentTime, .02, .06); }
export function melt() { if (!ready()) return; const t = ac.currentTime; for (let i = 0; i < 9; i++) { const q = t + i * .055 + Math.random() * .03; hiss(4200 + Math.random() * 2600, 9, q, .03, .22); ring(700 + Math.random() * 900, q + .06, .09, .06); } hiss(500, .7, t + .05, .38, .1); }
export function rumble() { if (!ready()) return; const t = ac.currentTime; hiss(190, 1, t, .2, 1); ring(92, t, .22, .5); hiss(1900, 4, t + .01, .05, .4); }
export function chord(kind) {
  if (!ready()) return; const t = ac.currentTime, S = { win: [0, 4, 7, 12, 16, 19, 24], lose: [7, 3, 0, -5], draw: [0, 7, 5], flake: [12, 19, 24], solve: [0, 7, 12, 16, 24] }[kind] || [0];
  S.forEach((n, i) => pluck(55 + n, t + i * (kind === 'lose' ? .2 : .085), kind === 'lose' ? .3 : .36, sfxBus));
}
/** Plucked string (Karplus-Strong), computed once per note. */
function pluck(midi, at, gain, bus) {
  let b = strings.get(midi);
  if (!b) { const sr = ac.sampleRate, f = 440 * 2 ** ((midi - 69) / 12), N = Math.max(2, Math.round(sr / f)), len = sr * 1.7 | 0, ringb = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { p = p * .45 + (Math.random() * 2 - 1) * .55; ringb[i] = p; }
    b = ac.createBuffer(1, len, sr); const d = b.getChannelData(0); let peak = 0; for (let i = 0; i < len; i++) { const j = i % N, v = ringb[j]; ringb[j] = (v + ringb[(j + 1) % N]) * .4985; d[i] = v * Math.min(1, (len - i) / 4000); peak = Math.max(peak, Math.abs(v)); } for (let i = 0; i < len; i++) d[i] /= peak || 1; strings.set(midi, b); }
  const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = b; a.gain.value = gain; s.connect(a).connect(bus); s.start(at);
}
// A slow waltz. Each room has its own chords; the tune is improvised on chord notes, with rests.
const SONG = {
  dawn: { bpm: 84, roots: [43, 50, 48, 43, 40, 48, 50, 43], third: [4, 4, 4, 4, 3, 4, 4, 4] },
  dusk: { bpm: 76, roots: [45, 41, 48, 43, 45, 41, 40, 45], third: [3, 4, 4, 4, 3, 4, 4, 3] },
  night: { bpm: 66, roots: [40, 48, 45, 47, 40, 43, 47, 40], third: [3, 4, 3, 3, 3, 4, 3, 3] },
};
let tune = 0;
function music() {
  if (!ac) return; const on = opts.music && ac.state !== 'closed' && !document.hidden;
  musicBus.gain.setTargetAtTime(on ? .34 : 0, ac.currentTime, .4);
  if (on && !timer) { nextAt = ac.currentTime + .3; timer = setInterval(() => { if (ac.state !== 'running') return; if (nextAt < ac.currentTime) nextAt = ac.currentTime + .1; while (nextAt < ac.currentTime + .6) { beat(nextAt); nextAt += 60 / SONG[room].bpm; } }, 220); }
  else if (!on && timer) { clearInterval(timer); timer = 0; }
}
function beat(t) {
  const S = SONG[room], bar = Math.floor(step / 3), b = step % 3, i = bar % 8, root = S.roots[i], ch = [0, S.third[i], 7]; step++;
  if (b === 0) pluck(root, t, .5, musicBus); else { pluck(root + 12 + ch[1], t, .17, musicBus); pluck(root + 12 + 7, t + .012, .17, musicBus); }
  const sing = Math.floor(bar / 4) % 3 !== 2; if (!sing) return;
  if (b === 0 || Math.random() < .45) { tune = Math.max(0, Math.min(5, tune + [-1, 0, 1, 1, -2, 2][Math.random() * 6 | 0])); const n = root % 12 + 72 + ch[tune % 3] + (tune > 2 ? 12 : 0) - 12; pluck(n, t + (Math.random() * .012), .3, musicBus); if (Math.random() < .22) pluck(n + 2, t + 30 / S.bpm, .16, musicBus); }
}
