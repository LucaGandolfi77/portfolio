let ctx = null;
let muted = false;

export function initAudio(isMuted = false) {
  muted = isMuted;
  if (!ctx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function setMuted(m) {
  muted = m;
}

function tone(freq, endFreq, dur, type = 'sine', vol = 0.12) {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

export const sfx = {
  devour: () => tone(260, 580, 0.12, 'triangle', 0.13),
  deposit: () => {
    tone(520, 780, 0.09, 'sine', 0.10);
    setTimeout(() => tone(780, 1040, 0.10, 'sine', 0.10), 65);
  },
  upgrade: () => {
    tone(440, 660, 0.11, 'triangle', 0.14);
    setTimeout(() => tone(660, 880, 0.14, 'triangle', 0.14), 90);
  },
  levelUp: () => {
    [440, 554, 659, 880].forEach((f, i) => setTimeout(() => tone(f, f * 1.05, 0.16, 'triangle', 0.15), i * 80));
  },
  dash: () => tone(380, 140, 0.18, 'sawtooth', 0.10),
  hit: () => tone(150, 65, 0.12, 'sawtooth', 0.12),
  shoot: () => tone(720, 240, 0.08, 'square', 0.05)
};
