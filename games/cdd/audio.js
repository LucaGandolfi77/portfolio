/* Cena della Ditta 2026 — tiny WebAudio jukebox and SFX */

let ctx = null;
let master = null;
let enabled = true;
let musicTimer = null;
let musicMode = null;
let step = 0;

function ensure() {
  if (!enabled) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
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
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  } catch (e) { /* noop */ }
}

function noise(dur = 0.08, gain = 0.03) {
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
    filter.frequency.value = 6000;
    amp.gain.value = gain;
    src.buffer = buffer;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    src.start();
  } catch (e) { /* noop */ }
}

export const Audio = {
  unlock() { ensure(); },
  setEnabled(value) {
    enabled = !!value;
    if (!enabled) {
      this.stopMusic();
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    } else {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
  },
  isEnabled() { return enabled; },
  suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
  resume() { if (enabled && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
  sfx(name) {
    if (!enabled) return;
    switch (name) {
      case 'click': tone(520, 0.05, 'square', 0.025); break;
      case 'coin': tone(880, 0.08, 'sine', 0.05, 1320); tone(1320, 0.10, 'sine', 0.035, 1760, 0.06); break;
      case 'ticket': noise(0.05, 0.03); tone(740, 0.08, 'triangle', 0.04, 980); break;
      case 'power': [0, 1, 2].forEach((i) => tone(520 + i * 160, 0.12, 'sine', 0.04, null, i * 0.06)); break;
      case 'throw': tone(240, 0.10, 'triangle', 0.04, 620); break;
      case 'hit': noise(0.06, 0.05); tone(160, 0.16, 'square', 0.05, 70); break;
      case 'fail': [0, 1, 2].forEach((i) => tone(360 - i * 80, 0.22, 'sawtooth', 0.05, 90, i * 0.10)); break;
      case 'table': tone(90, 0.36, 'sawtooth', 0.09, 35); noise(0.16, 0.05); break;
      case 'win': [0, 1, 2, 3].forEach((i) => tone(523 + [0, 4, 7, 12][i] * 0 + [0, 130, 260, 390][i], 0.16, 'triangle', 0.05, null, i * 0.10)); break;
      case 'stop': tone(300, 0.06, 'square', 0.03); break;
      case 'combo': tone(660, 0.07, 'triangle', 0.04, 990); break;
      case 'pop': tone(480, 0.06, 'sine', 0.03, 720); break;
      case 'whoosh': noise(0.12, 0.025); break;
      default: break;
    }
  },
  startMusic(mode = 'hub') {
    if (!enabled) return;
    if (musicMode === mode && musicTimer) return;
    this.stopMusic();
    musicMode = mode;
    step = 0;
    const tempo = mode === 'dj' ? 150 : mode === 'runner' ? 260 : 340;
    musicTimer = setInterval(() => {
      if (!enabled) return;
      step++;
      if (mode === 'dj') {
        const s = step % 16;
        if (s % 4 === 0) tone(55, 0.16, 'sine', 0.12, 42);
        if (s % 2 === 0) noise(0.02, 0.018);
        const bass = [55, 55, 65, 55, 73, 65, 55, 82];
        if (s % 2 === 0) tone(bass[(step / 2) % bass.length | 0], 0.18, 'triangle', 0.04);
        if (s % 4 === 2) tone(220 + (step % 3) * 40, 0.08, 'sine', 0.018);
      } else {
        const jingle = [523, 659, 784, 659, 523, 587, 659, 587];
        const bass = [131, 131, 165, 165, 147, 147, 131, 131];
        const s = step % 8;
        tone(jingle[s], 0.16, 'triangle', mode === 'runner' ? 0.028 : 0.022);
        if (s % 2 === 0) tone(bass[s], 0.22, 'sine', 0.032);
      }
    }, tempo);
  },
  stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    musicMode = null;
  },
  getMode() { return musicMode; }
};
