/* Scale Puzzle — procedural WebAudio glass synth, ambient beds and SFX */
let ctx = null;
let master = null;
let enabled = true;
let volume = 0.7;
let ambientTimer = null;
let ambientMode = null;
let ambientStep = 0;
let unlocked = false;

const AMBIENT = {
  classic: { notes: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63], every: 620, type: 'sine', vol: 0.035 },
  memory: { notes: [220.0, 277.18, 329.63, 440.0, 329.63, 261.63], every: 760, type: 'triangle', vol: 0.028 },
  speed: { notes: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0], every: 460, type: 'triangle', vol: 0.032 },
  zen: { notes: [196.0, 246.94, 293.66, 369.99, 293.66, 246.94], every: 900, type: 'sine', vol: 0.03 },
  daily: { notes: [246.94, 311.13, 369.99, 493.88, 369.99, 311.13], every: 700, type: 'sine', vol: 0.032 }
};

export function init(sound = true, vol = 0.7) {
  enabled = !!sound;
  volume = Math.max(0, Math.min(1, Number(vol) || 0.7));
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = ctx || new AC();
    if (!master) {
      master = ctx.createGain();
      master.gain.value = enabled ? 0.34 * volume : 0;
      master.connect(ctx.destination);
    }
    if (enabled) resume();
    return true;
  } catch (e) { return false; }
}

export function resume() {
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!unlocked) {
      unlocked = true;
      if (ambientMode) startAmbient(ambientMode);
    }
  } catch (e) {}
}

export function setSound(v) {
  enabled = !!v;
  if (master && ctx) {
    try { master.gain.setTargetAtTime(enabled ? 0.34 * volume : 0, ctx.currentTime, 0.03); } catch (e) { master.gain.value = enabled ? 0.34 * volume : 0; }
  }
  if (enabled) resume();
}

export function isSoundOn() { return enabled; }

export function setVolume(v) {
  volume = Math.max(0, Math.min(1, Number(v) || 0));
  if (master && ctx && enabled) {
    try { master.gain.setTargetAtTime(0.34 * volume, ctx.currentTime, 0.03); } catch (e) { master.gain.value = 0.34 * volume; }
  }
}

function tone(freq, dur, type = 'sine', vol = 0.14, slide = 0, delay = 0) {
  if (!enabled || !ctx || !master) return;
  try {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(Math.max(0.0001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  } catch (e) {}
}

export const sfx = {
  hit: (combo = 1) => tone(520 + Math.min(combo, 12) * 55, 0.12, 'triangle', 0.13, 120),
  perfect: (combo = 1) => {
    tone(880 + Math.min(combo, 8) * 30, 0.1, 'sine', 0.15, 200);
    tone(1320, 0.14, 'sine', 0.1, 200, 0.07);
  },
  miss: () => tone(180, 0.22, 'sawtooth', 0.11, -90),
  hint: () => { tone(660, 0.16, 'square', 0.06, 100); tone(990, 0.14, 'sine', 0.07, 80, 0.08); },
  undo: () => tone(330, 0.1, 'triangle', 0.08, -80),
  win: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, 'triangle', 0.13, 0, i * 0.1)),
  star: (index = 0) => tone(659.25 + index * 110, 0.18, 'sine', 0.12, 40),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.1, 0, i * 0.15)),
  click: () => tone(440, 0.05, 'square', 0.05),
  go: () => tone(587.33, 0.12, 'sine', 0.1, 60),
  pattern: () => { tone(783.99, 0.1, 'triangle', 0.12, 80); tone(1174.66, 0.14, 'sine', 0.08, 60, 0.07); },
  daily: () => [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, 0.2, 'sine', 0.11, 30, i * 0.09))
};

export function startAmbient(mode = 'classic') {
  ambientMode = AMBIENT[mode] ? mode : 'classic';
  if (!enabled || !ctx || !unlocked) return;
  if (ambientTimer) clearInterval(ambientTimer);
  const song = AMBIENT[ambientMode];
  ambientStep = 0;
  ambientTimer = setInterval(() => {
    if (!enabled || !ctx || document.hidden) return;
    const note = song.notes[ambientStep % song.notes.length];
    tone(note, 1.1, song.type, song.vol, 0, 0);
    if (ambientStep % 3 === 0) tone(note / 2, 1.4, 'sine', song.vol * 0.5, 0, 0);
    ambientStep++;
  }, song.every);
}

export function stopAmbient() {
  if (ambientTimer) { clearInterval(ambientTimer); ambientTimer = null; }
}

export function currentAmbient() { return ambientMode; }
