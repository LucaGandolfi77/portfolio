/* All audio is synthesised: no files. A small shanty engine (original tunes) plus the
   effects, driven by the simulation's events. Nothing starts before a user gesture. */
let ctx = null, sfxBus = null, musicBus = null, noiseBuf = null;
let wantSfx = true, wantMusic = true, timer = 0, beat = 0, nextTime = 0, tune = null;

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus.connect(ctx.destination);
    musicBus.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setVolumes(wantSfx, wantMusic);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setVolumes(sfx, music) {
  wantSfx = sfx; wantMusic = music;
  if (!ctx) return;
  sfxBus.gain.value = sfx ? 0.5 : 0;
  musicBus.gain.value = music ? 0.22 : 0;
}

export function suspend() { ctx?.suspend().catch(() => {}); }

function tone(bus, at, freq, dur, type, vol, slide = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function hiss(bus, at, dur, vol, cutoff, type = 'lowpass') {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = type;
  f.frequency.value = cutoff;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(at, Math.random() * 0.5, dur);
}

/* ---------- effects ---------- */
const SFX = {
  hit: t => hiss(sfxBus, t, 0.05, 0.18, 2400, 'bandpass'),
  pop: t => tone(sfxBus, t, 320, 0.08, 'square', 0.08, -200),
  gem: t => tone(sfxBus, t, 880 + Math.random() * 240, 0.07, 'sine', 0.12, 300),
  shoot: t => tone(sfxBus, t, 520, 0.06, 'triangle', 0.07, -260),
  bolt: t => { hiss(sfxBus, t, 0.12, 0.2, 5000, 'highpass'); tone(sfxBus, t, 1400, 0.09, 'sawtooth', 0.05, -1100); },
  blast: t => { hiss(sfxBus, t, 0.35, 0.45, 900); tone(sfxBus, t, 120, 0.3, 'sine', 0.3, -80); },
  slam: t => { hiss(sfxBus, t, 0.6, 0.5, 600); tone(sfxBus, t, 90, 0.6, 'sine', 0.45, -55); },
  ult: t => [330, 440, 660, 880].forEach((f, i) => tone(sfxBus, t + i * 0.05, f, 0.25, 'sawtooth', 0.09)),
  hurt: t => { tone(sfxBus, t, 190, 0.18, 'sawtooth', 0.22, -110); hiss(sfxBus, t, 0.1, 0.2, 1200); },
  cast: t => { tone(sfxBus, t, 300, 0.22, 'sawtooth', 0.1, 620); hiss(sfxBus, t, 0.18, 0.16, 3000, 'bandpass'); },
  heal: t => [523, 784].forEach((f, i) => tone(sfxBus, t + i * 0.07, f, 0.18, 'sine', 0.14)),
  levelup: t => [523, 659, 784, 1047].forEach((f, i) => tone(sfxBus, t + i * 0.07, f, 0.22, 'triangle', 0.16)),
  evolve: t => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(sfxBus, t + i * 0.08, f, 0.35, 'triangle', 0.15)),
  warn: t => [0, 0.28, 0.56].forEach(d => tone(sfxBus, t + d, 147, 0.22, 'sawtooth', 0.22)),
  win: t => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(sfxBus, t + i * 0.13, f, 0.25, 'square', 0.1)),
  lose: t => [392, 330, 262, 196].forEach((f, i) => tone(sfxBus, t + i * 0.2, f, 0.35, 'triangle', 0.18)),
};
/* shortest gap in seconds between two of the same, so a crowd does not become noise */
const GAP = { hit: 0.06, pop: 0.05, gem: 0.04, shoot: 0.09, bolt: 0.1, blast: 0.09, hurt: 0.25 };
const lastPlayed = {};

export function play(name) {
  if (!ctx || !wantSfx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -9) < (GAP[name] || 0)) return;
  lastPlayed[name] = now;
  SFX[name]?.(now);
}

/* ---------- music ---------- */
/* melodies are steps of a scale (null = rest), 16 eighth notes per line */
const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const _ = null;
const TUNES = {
  harbor: { root: 220, scale: MAJOR, bpm: 96, bass: [0, 3, 4, 0], lead: [0, _, 2, 4, _, 4, 5, 4, 2, _, 1, 2, _, 0, _, _] },
  shoals: { root: 220, scale: MAJOR, bpm: 124, bass: [0, 4, 3, 4], lead: [4, 4, _, 5, 7, _, 5, 4, 2, _, 4, 2, 0, _, 1, 2] },
  fogbone: { root: 196, scale: MINOR, bpm: 104, bass: [0, 5, 3, 4], lead: [0, _, _, 2, 3, _, 2, _, 4, _, _, 3, 1, _, _, _] },
  ember: { root: 174.6, scale: PHRYGIAN, bpm: 138, bass: [0, 1, 0, 6], lead: [0, 0, 1, _, 3, 1, 0, _, 4, 4, 5, 4, 3, _, 1, _] },
  frostmast: { root: 246.9, scale: DORIAN, bpm: 108, bass: [0, 3, 6, 4], lead: [7, _, 4, _, 5, _, 2, _, 6, _, 4, 2, 3, _, _, _] },
  fortress: { root: 164.8, scale: MINOR, bpm: 132, bass: [0, 0, 5, 4], lead: [0, _, 0, 2, 4, _, 4, 2, 5, _, 4, 2, 4, 2, 1, _] },
};
const note = (t, degree, octave = 1) => t.root * octave * 2 ** ((t.scale[degree % 7] + 12 * Math.floor(degree / 7)) / 12);

function schedule() {
  if (!ctx || !tune || ctx.state !== 'running') return;
  const t = TUNES[tune.id], step = 30 / (t.bpm * (tune.boss ? 1.18 : 1));
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.25) {
    const i = beat % 16, bar = Math.floor(beat / 16), chord = t.bass[bar % 4];
    if (wantMusic) {
      if (i % 4 === 0) tone(musicBus, nextTime, note(t, chord + (i % 8 ? 4 : 0), 0.5), step * 3, 'triangle', 0.55);
      if (i % 4 === 2) for (const d of [0, 2, 4]) tone(musicBus, nextTime, note(t, chord + d), step * 1.2, 'triangle', 0.12);
      const d = t.lead[(i + (bar % 4 === 3 ? 8 : 0)) % 16];
      if (d !== null && (tune.id === 'harbor' || bar % 8 >= 2)) tone(musicBus, nextTime, note(t, d + (bar % 4 === 1 ? 1 : 0), 2), step * 1.6, 'square', 0.1);
      if (tune.id !== 'harbor') {
        if (i % 4 === 0) tone(musicBus, nextTime, 110, 0.12, 'sine', 0.7, -70);
        if (i % 4 === 2 || (tune.boss && i % 2)) hiss(musicBus, nextTime, 0.05, 0.22, 6000, 'highpass');
      }
    }
    beat++;
    nextTime += step;
  }
}

export function music(id, boss = false) {
  if (!TUNES[id]) return;
  if (tune?.id === id && tune.boss === boss) return;
  if (tune?.id !== id) beat = 0;
  tune = { id, boss };
  if (!timer) timer = setInterval(schedule, 80);
}
export const TUNE_IDS = Object.keys(TUNES);
