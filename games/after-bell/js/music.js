/* Web Audio: sound effects and (later) the music engine. No audio files. */
let ctx = null, master = null, sfxBus = null, on = true;
export function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master); return true;
  } catch (e) { return false; }
}
export function setOn(v) { on = !!v; if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.03); }
export const isOn = () => on;
export const getCtx = () => ctx; export const getMaster = () => master;
function tone(f, d = 0.1, type = 'square', vol = 0.12, slide = 0, delay = 0) {
  if (!ctx || !on) return;
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); o.connect(g); g.connect(sfxBus); o.start(t0); o.stop(t0 + d + 0.03);
}
function noise(d = 0.15, vol = 0.12, hp = 800, delay = 0) {
  if (!ctx || !on) return;
  const n = Math.ceil(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(ctx.currentTime + delay);
}
const FX = {
  talk: () => tone(420 + Math.random() * 80, 0.04, 'triangle', 0.05),
  pick: () => { tone(660, 0.07, 'square', 0.09); tone(990, 0.09, 'square', 0.08, 0, 0.06); },
  tap: () => tone(520, 0.05, 'square', 0.07),
  good: () => { tone(523, 0.09, 'triangle', 0.12); tone(659, 0.09, 'triangle', 0.12, 0, 0.08); tone(784, 0.16, 'triangle', 0.12, 0, 0.16); },
  bad: () => tone(200, 0.25, 'sawtooth', 0.1, -90),
  levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.1, 0, i * 0.08)),
  bell: () => { [880, 1320, 1760].forEach((f) => tone(f, 1.2, 'sine', 0.07)); tone(440, 1.6, 'sine', 0.08); },
  cash: () => { tone(1568, 0.06, 'square', 0.06); tone(2093, 0.14, 'square', 0.06, 0, 0.07); },
  wipe: () => noise(0.4, 0.07, 1200),
  hit: () => { noise(0.12, 0.2, 300); tone(150, 0.12, 'square', 0.14, -80); },
  crit: () => { noise(0.2, 0.25, 200); tone(90, 0.3, 'sawtooth', 0.16, -40); tone(900, 0.1, 'square', 0.1, 600); },
  weak: () => { tone(1200, 0.1, 'square', 0.12, 700); tone(300, 0.2, 'sawtooth', 0.1, -100, 0.05); },
  miss: () => { noise(0.18, 0.06, 2500); },
  heal: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.18, 'sine', 0.1, 0, i * 0.07)),
  magic: () => { tone(300, 0.4, 'sawtooth', 0.07, 900); noise(0.4, 0.05, 3000); },
  alert: () => { tone(1100, 0.08, 'square', 0.12); tone(1400, 0.12, 'square', 0.12, 0, 0.09); },
  step: () => noise(0.04, 0.03, 1500),
  chest: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.1, 'triangle', 0.1, 0, i * 0.06)); },
  door: () => { noise(0.2, 0.1, 150); tone(120, 0.2, 'square', 0.08, -40); },
  whistle: () => tone(2400, 0.5, 'sine', 0.08, 300),
  encore: () => { tone(784, 0.08, 'square', 0.12); tone(1047, 0.14, 'square', 0.12, 0, 0.08); },
  allout: () => { noise(0.5, 0.25, 200); [196, 247, 294, 392].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.12, 0, i * 0.05)); },
};
export function sfx(name) { try { FX[name]?.(); } catch (e) { /* audio must never break the game */ } }
