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
document.addEventListener?.('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
/** Freeze / unfreeze every sound and the music clock (the rhythm game pauses this way). */
export const pauseAll = () => ctx?.suspend().catch(() => {});
export const resumeAll = () => { if (!document.hidden) ctx?.resume().catch(() => {}); };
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
/* Vibration on phones that have it (not iPhone): short pulses on hits, longer on criticals and team attacks. */
let vib = true;
export const setVibrate = (v) => { vib = !!v; };
export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;
export function buzz(p) { if (vib && canVibrate()) try { navigator.vibrate(p); } catch (e) { /* ignore */ } }
const BUZZ = { hit: 12, crit: [25, 30, 25], allout: [40, 30, 70], bad: 30 };
export function sfx(name) { try { FX[name]?.(); if (BUZZ[name]) buzz(BUZZ[name]); } catch (e) { /* audio must never break the game */ } }

/* ---------- music engine: a tiny step sequencer, everything synthesised ---------- */
let musBus = null, cur = null, timer = null, nextT = 0, step = 0, want = null;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function voice(m, t0, d, type, vol, lp = 2400, bus = musBus) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = type; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.value = lp;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(f); f.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + d + 0.05);
}
function drum(kind, t0, vol = 0.2) {
  if (kind === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(45, t0 + 0.12); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16); o.connect(g); g.connect(musBus); o.start(t0); o.stop(t0 + 0.2); return; }
  const d = kind === 's' ? 0.14 : 0.05, n = Math.ceil(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = kind === 's' ? 1500 : 6500; g.gain.value = kind === 's' ? vol * 0.9 : vol * 0.35; s.connect(f); f.connect(g); g.connect(musBus); s.start(t0);
}
/* a pattern is a function (stepIndex, time, secondsPerStep) that schedules the notes of that 16th */
const chordsMenu = [[50, 53, 57, 60, 64], [43, 53, 59, 62, 64], [48, 52, 55, 59, 62], [45, 52, 55, 61, 63]];
const bassMenu = [38, 43, 36, 33], bassWalk = [[38, 41, 43, 44], [43, 45, 47, 46], [36, 38, 40, 43], [33, 35, 37, 39]];
const TRACKS = {
  menu: { bpm: 104, swing: 0.16, fn(i, t0, sp) {
    const bar = Math.floor(i / 16) % 4, s = i % 16;
    if ([0, 3, 6, 10, 13].includes(s)) chordsMenu[bar].forEach((m, k) => voice(m + 12, t0 + k * 0.006, sp * (s === 0 ? 3.2 : 1.6), 'triangle', 0.035, 1800));
    if (s % 4 === 0) voice(bassWalk[bar][s / 4], t0, sp * 3, 'sawtooth', 0.09, 520); else if ([6, 10, 14].includes(s)) voice(bassMenu[bar] + (s === 14 ? 12 : 0), t0, sp * 1.2, 'sawtooth', 0.07, 520);
    if (s === 0 || s === 10) drum('k', t0, 0.2); if (s === 4 || s === 12) drum('s', t0, 0.16); if (s % 2 === 0) drum('h', t0, s % 4 === 0 ? 0.2 : 0.12);
    const lead = [[0, 76], [3, 74], [6, 72], [10, 69], [12, 74]][bar] && null; void lead;
    if (bar % 2 === 1 && [2, 5, 8, 11].includes(s)) voice([76, 79, 74, 72, 69][[2, 5, 8, 11].indexOf(s)] + (bar === 3 ? -2 : 0), t0, sp * 1.4, 'square', 0.03, 2600);
  } },
  hub: { bpm: 92, swing: 0.1, fn(i, t0, sp) {
    const bar = Math.floor(i / 16) % 4, s = i % 16;
    if ([0, 6, 10].includes(s)) chordsMenu[bar].forEach((m, k) => voice(m, t0 + k * 0.01, sp * 4, 'sine', 0.04, 1200));
    if (s % 8 === 0) voice(bassMenu[bar], t0, sp * 6, 'triangle', 0.12, 400);
    if (s % 4 === 2) drum('h', t0, 0.1); if (s === 8) drum('s', t0, 0.07);
  } },
  battle: { bpm: 156, swing: 0.04, fn(i, t0, sp) {
    const bar = Math.floor(i / 16) % 4, s = i % 16, root = [45, 41, 43, 40][bar];
    if (s % 2 === 0) voice(root - 12 + (s % 8 === 6 ? 7 : 0), t0, sp * 1.6, 'sawtooth', 0.1, 700);
    const arp = [0, 7, 12, 7, 15, 12, 7, 3]; voice(root + 12 + arp[s % 8] + (bar === 3 ? 1 : 0), t0, sp * 0.9, 'square', 0.035, 3000);
    if (s % 4 === 0) drum('k', t0, 0.24); if (s === 4 || s === 12) drum('s', t0, 0.22); drum('h', t0, s % 2 ? 0.1 : 0.16);
    if (s === 0 && bar % 2 === 0) [0, 3, 7].forEach((m) => voice(root + 24 + m, t0, sp * 5, 'sawtooth', 0.025, 2200));
  } },
  dungeon: { bpm: 70, swing: 0, fn(i, t0, sp) {
    const s = i % 32, bar = Math.floor(i / 32) % 4, root = [38, 36, 41, 40][bar];
    if (s === 0) { voice(root, t0, sp * 28, 'sine', 0.1, 400); voice(root + 7, t0, sp * 28, 'sine', 0.05, 400); }
    if ([5, 13, 22].includes(s)) voice(root + 24 + [0, 3, 7, 10][(i * 7 + s) % 4], t0, sp * 6, 'triangle', 0.03, 2000);
    if (s === 16) { voice(root + 36, t0, sp * 10, 'sine', 0.03, 4000); voice(root + 36.02, t0, sp * 10, 'sine', 0.03, 4000); }
    if (s % 8 === 4) drum('h', t0, 0.05);
  } },
  school: { bpm: 60, swing: 0, fn(i, t0) {     // end-of-day bell chimes
    if (i % 32 === 0) [72, 76, 79, 76].forEach((m, k) => voice(m + 12, t0 + k * 0.5, 2.2, 'sine', 0.05, 5000));
  } },
};
/* Band tracks for the rhythm game: same riff, three tempos. Note times of a chart are measured from the start of step 0. */
function bandTrack(bpm, hard) {
  const roots = [45, 41, 48, 43], arp = [0, 3, 7, 12, 7, 3, 0, 7];
  return { bpm, swing: 0, fn(i, t0, sp) {
    const bar = Math.floor(i / 16) % 4, s = i % 16, root = roots[bar];
    if (s % 2 === 0 || (hard && s % 4 === 3)) voice(root - 12 + (s % 8 === 6 ? 7 : 0), t0, sp * 1.7, 'sawtooth', 0.1, 650);
    if (i >= 16 && s % 2 === 0) voice(root + 12 + arp[(s / 2) % 8], t0, sp * 1.6, 'square', 0.03, 2800);
    if (s === 0) [0, 3, 7].forEach((m) => voice(root + 24 + m, t0, sp * 7, 'triangle', 0.03, 2200));
    if (s % 8 === 0 || (hard && s === 10)) drum('k', t0, 0.24); if (s === 4 || s === 12) drum('s', t0, 0.2); if (s % 2 === 0) drum('h', t0, s % 4 === 0 ? 0.16 : 0.1);
  } };
}
TRACKS.band_warmup = bandTrack(100, false); TRACKS.band_street = bandTrack(116, false); TRACKS.band_battle = bandTrack(132, true);
let startT = 0;
/** Where the current track began on the audio clock, and how long one 16th lasts (for the rhythm game). */
export const musicInfo = () => (cur ? { t0: startT, sp: 60 / TRACKS[cur].bpm / 4, now: () => ctx.currentTime, latency: (ctx.outputLatency || ctx.baseLatency || 0) } : null);
const PAD = [440, 523.25, 659.25, 783.99];   // lane notes: A C E G
export function pad(lane, rating = 'perfect') { if (rating === 'perfect') buzz(8); if (rating === 'miss') { FX.miss(); return; } tone(PAD[lane] || 440, 0.18, 'triangle', rating === 'perfect' ? 0.16 : 0.1); if (rating === 'perfect') tone((PAD[lane] || 440) * 2, 0.08, 'sine', 0.05); }
function pump() {
  if (!ctx || !cur) return; const T = TRACKS[cur], sp = 60 / T.bpm / 4;
  while (nextT < ctx.currentTime + 0.25) { const sw = step % 2 ? T.swing * sp : 0; if (on) T.fn(step, nextT + sw, sp); nextT += sp; step++; }
}
export function music(name) {
  if (name === want) return; want = name; if (!init() || !ctx) return;
  if (!musBus) { musBus = ctx.createGain(); musBus.gain.value = 0.55; musBus.connect(master); }
  const old = musBus; if (cur && old) { old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15); }
  const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(master); bus.gain.setTargetAtTime(0.55, ctx.currentTime + 0.2, 0.2); musBus = bus;
  clearInterval(timer); cur = name && TRACKS[name] ? name : null; step = 0; nextT = ctx.currentTime + 0.25; startT = nextT;
  if (cur) timer = setInterval(pump, 60);
}
export const stopMusic = () => music(null);
