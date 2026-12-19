/* Cena della Ditta 2026 — WebAudio jukebox, beat clock and SFX.
 * Two buses (music, sfx) under one master so the player can mix them. */

import { Settings, HAPTIC_FOR_SFX } from './settings.js';

let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let routing = 'sfx';
let enabled = true;
let paused = false;
let musicTimer = null;
let musicMode = null;
let step = 0;
let lastBeatTime = 0;
let beatIntervalMs = 500;

function ensure() {
  if (!enabled || paused) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus.connect(master);
      sfxBus.connect(master);
      applyVolumes();
    } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function applyVolumes() {
  if (!ctx || !musicBus || !sfxBus) return;
  const t = ctx.currentTime;
  // Perceptual curve: slider 0..1 -> gain 0..1 (squared).
  const m = Settings.data.music;
  const f = Settings.data.sfx;
  musicBus.gain.setTargetAtTime(m * m, t, 0.03);
  sfxBus.gain.setTargetAtTime(f * f, t, 0.03);
}

Settings.onChange(applyVolumes);

function out() {
  return (routing === 'music' ? musicBus : sfxBus) || master;
}

function tone(freq, dur, type = 'sine', gain = 0.06, slide = null, delay = 0) {
  const c = ensure();
  if (!c || !master) return;
  try {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slide), t + dur);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(out());
    osc.start(t);
    osc.stop(t + dur + 0.03);
  } catch (e) { /* noop */ }
}

function noise(dur = 0.08, gain = 0.03, cutoff = 6000) {
  const c = ensure();
  if (!c || !master) return;
  try {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    const amp = c.createGain();
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    amp.gain.value = gain;
    src.buffer = buffer;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(out());
    src.start();
  } catch (e) { /* noop */ }
}

export const Audio = {
  unlock() {
    paused = false;
    ensure();
  },
  setEnabled(value) {
    enabled = !!value;
    if (!enabled) {
      this.stopMusic();
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (!paused) {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
  },
  isEnabled() { return enabled; },
  suspend() {
    paused = true;
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  },
  resume() {
    paused = false;
    if (enabled && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  getBeatPhase() {
    if (!lastBeatTime) return 0;
    const elapsed = (performance.now() - lastBeatTime) % beatIntervalMs;
    return elapsed / beatIntervalMs;
  },
  sfx(name) {
    if (HAPTIC_FOR_SFX[name] && !paused) Settings.vibrate(HAPTIC_FOR_SFX[name]);
    if (!enabled || paused) return;
    switch (name) {
      case 'click':
        tone(540, 0.045, 'triangle', 0.03, 620);
        break;
      case 'coin':
        tone(880, 0.075, 'sine', 0.055, 1175);
        tone(1318.5, 0.11, 'sine', 0.045, 1760, 0.055);
        break;
      case 'ticket':
        noise(0.045, 0.025, 5000);
        tone(740, 0.08, 'triangle', 0.045, 1108);
        tone(1108, 0.09, 'sine', 0.035, 1480, 0.06);
        break;
      case 'power':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.12, 'triangle', 0.045, null, i * 0.05));
        break;
      case 'throw':
        noise(0.06, 0.02, 2400);
        tone(260, 0.11, 'triangle', 0.045, 640);
        break;
      case 'hit':
        noise(0.06, 0.05, 1800);
        tone(180, 0.14, 'square', 0.05, 72);
        break;
      case 'shield':
        tone(980, 0.09, 'sine', 0.05, 520);
        noise(0.09, 0.035, 4500);
        break;
      case 'fail':
        [392, 349.23, 293.66].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.045, f * 0.72, i * 0.09));
        break;
      case 'table':
        tone(110, 0.38, 'sawtooth', 0.09, 34);
        tone(75, 0.34, 'square', 0.05, 28, 0.03);
        noise(0.2, 0.06, 1200);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.055, null, i * 0.085));
        break;
      case 'jackpot':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          tone(f, 0.22, 'triangle', 0.055, null, i * 0.07);
          tone(f * 0.5, 0.22, 'sine', 0.03, null, i * 0.07);
        });
        break;
      case 'stop':
        tone(340, 0.06, 'triangle', 0.045, 460);
        noise(0.03, 0.02, 4000);
        break;
      case 'tick':
        tone(680, 0.028, 'sine', 0.022);
        break;
      case 'perfect':
        tone(880, 0.08, 'triangle', 0.05, 1046.5);
        tone(1318.5, 0.11, 'sine', 0.04, null, 0.03);
        break;
      case 'good':
        tone(659.25, 0.07, 'triangle', 0.045, 783.99);
        break;
      case 'miss':
        tone(165, 0.11, 'sawtooth', 0.035, 110);
        break;
      case 'combo':
        tone(659.25, 0.07, 'triangle', 0.045, 987.77);
        break;
      case 'pop':
        tone(480, 0.065, 'sine', 0.035, 740);
        break;
      case 'camera':
        noise(0.035, 0.05, 3200);
        tone(1200, 0.04, 'sine', 0.025, 780, 0.02);
        break;
      case 'pour':
        noise(0.05, 0.012, 3800);
        break;
      case 'clink':
        tone(2093, 0.16, 'sine', 0.04, 2140);
        tone(2637, 0.22, 'sine', 0.03, null, 0.02);
        break;
      case 'flip':
        noise(0.03, 0.02, 3000);
        tone(420, 0.05, 'triangle', 0.03, 620);
        break;
      case 'catch':
        tone(392, 0.06, 'triangle', 0.045, 587.33);
        break;
      case 'whoosh':
        noise(0.11, 0.028, 2200);
        tone(220, 0.09, 'sine', 0.02, 420);
        break;
      default:
        break;
    }
  },
  startMusic(mode = 'hub') {
    musicMode = mode;
    if (!enabled) return;
    if (musicTimer && beatIntervalMs === (mode === 'dj' ? 500 : mode === 'runner' ? 440 : 620)) {
      return;
    }
    this.stopMusic();
    musicMode = mode;
    step = 0;
    const stepMs = mode === 'dj' ? 125 : mode === 'runner' ? 220 : 310;
    beatIntervalMs = mode === 'dj' ? 500 : stepMs * 2;
    lastBeatTime = performance.now();

    musicTimer = setInterval(() => {
      if (!enabled || paused) return;
      routing = 'music';
      try { this._tick(mode); } finally { routing = 'sfx'; }
      step++;
    }, stepMs);
  },
  _tick(mode) {
    {
      if (mode === 'dj') {
        const s = step % 16;
        if (s % 4 === 0) {
          lastBeatTime = performance.now();
          tone(110, 0.14, 'sine', 0.11, 42);
        }
        if (s % 8 === 4) {
          noise(0.07, 0.032, 2200);
          tone(210, 0.06, 'triangle', 0.035, 130);
        }
        if (s % 2 === 1) {
          noise(0.022, 0.014, 7200);
        }
        const bass = [55, 55, 65.41, 55, 73.42, 65.41, 82.41, 73.42];
        if (s % 2 === 0) tone(bass[(step >> 1) % bass.length], 0.16, 'triangle', 0.042);
        const lead = [440, 0, 523.25, 0, 587.33, 523.25, 440, 392, 329.63, 0, 392, 0, 440, 0, 523.25, 587.33];
        if (lead[s]) tone(lead[s], 0.1, 'sine', 0.022);
      } else if (mode === 'runner') {
        const s = step % 16;
        if (s % 2 === 0) lastBeatTime = performance.now();
        const melody = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392];
        const bass = [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196, 196];
        tone(melody[s], 0.14, 'triangle', 0.026);
        if (s % 2 === 0) tone(bass[(s >> 1) % bass.length], 0.19, 'sine', 0.032);
        if (s % 4 === 2) noise(0.025, 0.012, 6500);
      } else {
        const s = step % 16;
        if (s % 2 === 0) lastBeatTime = performance.now();
        const chimes = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25];
        const bass = [130.81, 164.81, 146.83, 196, 130.81, 174.61, 196, 130.81];
        tone(chimes[s], 0.22, 'sine', 0.022);
        if (s % 2 === 0) tone(bass[(s >> 1) % bass.length], 0.28, 'triangle', 0.026);
        if (s % 4 === 0) noise(0.03, 0.008, 8000);
      }
    }
  },
  stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  },
  getMode() { return musicMode; }
};
