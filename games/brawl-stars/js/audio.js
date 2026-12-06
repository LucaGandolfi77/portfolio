/* Tiny WebAudio synth. No assets, no network. */
let ctx = null;
let enabled = true;
try { enabled = localStorage.getItem('brawl-arena-sound') !== 'off'; } catch (e) { /* ignore */ }

function ac() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur = 0.08, type = 'square', gain = 0.04, slide = 0) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur + 0.01);
}

export const sound = {
  unlock() { ac(); },
  shoot() { tone(220, 0.06, 'square', 0.028, -60); },
  super() { tone(120, 0.35, 'sawtooth', 0.05, 240); },
  hit() { tone(90, 0.08, 'triangle', 0.04, -30); },
  pickup() { tone(660, 0.12, 'sine', 0.05, 220); },
  gem() { tone(880, 0.1, 'sine', 0.04, 120); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.05), i * 110)); },
  lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.04), i * 150)); },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem('brawl-arena-sound', enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
    return enabled;
  },
  get enabled() { return enabled; }
};
