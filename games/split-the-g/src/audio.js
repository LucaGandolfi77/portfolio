/* ===== SPLIT THE G · WebAudio Pub & Drinking Sound Engine ===== */
let ac = null;
let soundEnabled = true;

export function setSoundEnabled(flag) {
  soundEnabled = !!flag;
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function haptic(pattern = 18) {
  try {
    if (navigator && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch (e) {}
}

function ctx() {
  if (!soundEnabled) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) ac = new AC();
    if (ac.state === "suspended") ac.resume();
    return ac;
  } catch {
    return null;
  }
}

/* Rhythmic gulp sound while drinking stout */
export function sfxGulp(fillLevel = 0.8) {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    const baseFreq = 115 + (1 - fillLevel) * 55;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(baseFreq * 0.72, now);
    o.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.09);
    o.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.21);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    o.connect(g);
    g.connect(c.destination);
    o.start(now);
    o.stop(now + 0.24);
    haptic(14);
  } catch (e) {}
}

/* Heavy glass pint set down on wooden pub bar */
export function sfxGlassThud() {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(145, now);
    o.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    o.connect(g);
    g.connect(c.destination);
    o.start(now);
    o.stop(now + 0.16);

    // Subtle glass clink overtone
    const o2 = c.createOscillator();
    const g2 = c.createGain();
    o2.type = "sine";
    o2.frequency.setValueAtTime(1680, now);
    g2.gain.setValueAtTime(0.045, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o2.connect(g2);
    g2.connect(c.destination);
    o2.start(now);
    o2.stop(now + 0.13);

    haptic(25);
  } catch (e) {}
}

/* Fresh pint nitrogen pour fizz */
export function sfxPourFizz() {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    const dur = 0.45;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.sin((i / bufSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.35;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1800;
    const g = c.createGain();
    g.gain.setValueAtTime(0.09, now);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(now);
  } catch (e) {}
}

/* Irish harp arpeggio & pub cheer on a successful Split! */
export function sfxSplitWin(legendary = false) {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    const notes = legendary
      ? [293.66, 369.99, 440.00, 587.33, 739.99, 880.00]
      : [293.66, 369.99, 440.00, 587.33];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.58);
    });
    haptic(legendary ? [35, 30, 60] : [25, 20, 35]);
  } catch (e) {}
}

/* Gentle pub groan on miss */
export function sfxSplitMiss() {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    [220, 196, 174.6].forEach((f, i) => {
      const t = now + i * 0.12;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.22);
    });
    haptic(30);
  } catch (e) {}
}
