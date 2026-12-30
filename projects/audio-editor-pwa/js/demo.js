/* Audio Editor PWA — deterministic demo mix (pure synthesis, no assets/network) */

export const DEMO_SAMPLE_RATE = 22050;
export const DEMO_DURATION = 8;

function addTone(buf, startSec, durSec, sampleRate, fn) {
  const start = Math.max(0, Math.floor(startSec * sampleRate));
  const end = Math.min(buf.length, Math.ceil((startSec + durSec) * sampleRate));
  for (let i = start; i < end; i++) {
    const t = i / sampleRate - startSec;
    buf[i] += fn(t, durSec, i - start);
  }
}

function makeDrums(sr, duration) {
  const out = new Float32Array(Math.round(sr * duration));
  const beat = 0.5;
  for (let b = 0; b < duration / beat; b++) {
    const t0 = b * beat;
    if (b % 2 === 0) {
      // Kick with a fast pitch drop.
      let phase = 0;
      addTone(out, t0, 0.3, sr, t => {
        const f = 45 + 95 * Math.exp(-t * 32);
        phase += (Math.PI * 2 * f) / sr;
        return Math.sin(phase) * Math.exp(-t * 12) * 0.78;
      });
    } else {
      // Snare: filtered noise plus body tone.
      let seed = 0x9e3779b9 ^ (b * 2654435761);
      let prev = 0;
      addTone(out, t0, 0.22, sr, t => {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const n = ((seed >>> 0) / 4294967295) * 2 - 1;
        const hp = n - prev * 0.72;
        prev = n;
        return (hp * 0.3 + Math.sin(Math.PI * 2 * 176 * t) * 0.18) * Math.exp(-t * 22);
      });
    }
    // Hats on eighths.
    for (let h = 0; h < 2; h++) {
      let seed = 0x85ebca6b ^ ((b * 2 + h) * 2246822519);
      let prev = 0;
      const delay = h * beat * 0.5;
      addTone(out, t0 + delay, 0.09, sr, t => {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const n = ((seed >>> 0) / 4294967295) * 2 - 1;
        const hp = n - prev;
        prev = n;
        return hp * (h === 0 ? 0.085 : 0.055) * Math.exp(-t * 65);
      });
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.15) * 0.85;
  return [out];
}

function makeBass(sr, duration) {
  const out = new Float32Array(Math.round(sr * duration));
  const notes = [65.41, 65.41, 73.42, 65.41, 49.0, 49.0, 55.0, 49.0,
    43.65, 43.65, 55.0, 43.65, 49.0, 55.0, 58.27, 65.41];
  const step = duration / notes.length;
  notes.forEach((freq, n) => {
    let phase = 0;
    addTone(out, n * step, step * 0.95, sr, (t, dur) => {
      phase += (Math.PI * 2 * freq) / sr;
      const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
      const env = Math.min(1, t / 0.015) * Math.exp(-t * 2.2) * Math.min(1, Math.max(0, (dur - t) / 0.06));
      return (Math.sin(phase) * 0.7 + tri * 0.22) * env * 0.34;
    });
  });
  return [out];
}

function makePad(sr, duration) {
  const left = new Float32Array(Math.round(sr * duration));
  const right = new Float32Array(Math.round(sr * duration));
  const chords = [
    [130.81, 196.0, 246.94, 329.63, 392.0],
    [110.0, 164.81, 220.0, 261.63, 329.63],
    [87.31, 130.81, 174.61, 220.0, 261.63],
    [98.0, 146.83, 196.0, 246.94, 293.66]
  ];
  const span = duration / chords.length;
  chords.forEach((chord, c) => {
    chord.forEach((freq, n) => {
      for (let side = 0; side < 2; side++) {
        const buf = side === 0 ? left : right;
        const detune = side === 0 ? -0.0025 : 0.0028;
        const gain = (0.07 / Math.sqrt(chord.length)) * (n === 0 ? 1.2 : 0.85);
        const start = c * span;
        addTone(buf, start, span, sr, t => {
          const f = freq * (1 + detune + 0.0012 * Math.sin(t * 0.7 + n));
          const ph = Math.PI * 2 * f * t;
          const attack = Math.min(1, t / 0.65);
          const release = Math.min(1, Math.max(0, (span - t) / 0.75));
          const env = Math.pow(attack * release, 1.25);
          const shimmer = 0.82 + 0.18 * Math.sin(t * 2.1 + n * 1.3 + c);
          return (Math.sin(ph) + 0.24 * Math.sin(ph * 2.01) + 0.08 * Math.sin(ph * 3.02)) * gain * env * shimmer;
        });
      }
    });
  });
  return [left, right];
}

export function createDemoMix({ sampleRate = DEMO_SAMPLE_RATE, duration = DEMO_DURATION } = {}) {
  return [
    {
      id: 'demo_drums', name: 'Pulse Kit', color: '#43d9ff', volume: 0.9, pan: 0,
      low: 1.5, mid: -0.5, high: 1.2, hp: 28, lp: 16000, reverb: 0.12,
      fadeIn: 0.01, fadeOut: 0.12, channels: makeDrums(sampleRate, duration)
    },
    {
      id: 'demo_bass', name: 'Sub Current', color: '#4fffc0', volume: 0.9, pan: 0,
      low: 3, mid: -1, high: -2, hp: 24, lp: 4200, reverb: 0.06,
      fadeIn: 0.02, fadeOut: 0.15, channels: makeBass(sampleRate, duration)
    },
    {
      id: 'demo_pad', name: 'Glass Tide', color: '#ffc45a', volume: 0.95, pan: 0,
      low: -1, mid: 0.5, high: 1.5, hp: 90, lp: 14000, reverb: 0.42,
      fadeIn: 0.35, fadeOut: 0.7, channels: makePad(sampleRate, duration)
    }
  ];
}
