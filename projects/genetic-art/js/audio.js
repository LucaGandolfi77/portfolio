/* Genetic Art — pure WebAudio generative sound (no audio files) */

export function createAudio() {
  let ctx = null;
  let master = null;
  let enabled = true;
  let lastNote = 0;
  const PENTA = [0, 2, 4, 7, 9];

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = enabled ? 0.5 : 0;
        master.connect(ctx.destination);
      } catch (e) {
        return false;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }

  function quantize(n) {
    const oct = Math.floor(n / 12);
    const r = ((n % 12) + 12) % 12;
    let best = 0, bd = 99;
    for (const p of PENTA) {
      const d = Math.abs(r - p);
      if (d < bd) { bd = d; best = p; }
    }
    return oct * 12 + best;
  }

  function pluck(freq, t, type, dur, gain, detune) {
    if (!ensure() || !enabled) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      if (detune) o.detune.value = detune;
      const now = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, now + (t || 0));
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain || 0.18), now + (t || 0) + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (t || 0) + (dur || 0.9));
      o.connect(g);
      g.connect(master);
      o.start(now + (t || 0));
      o.stop(now + (t || 0) + (dur || 0.9) + 0.1);
    } catch (e) { /* audio is optional */ }
  }

  function hueRoot(h) { return quantize(40 + ((h % 360 + 360) % 360) / 360 * 26); }

  return {
    setEnabled(v) {
      enabled = !!v;
      if (master) master.gain.value = enabled ? 0.5 : 0;
    },
    unlock() { if (enabled) ensure(); },
    birth(ind) {
      if (!ensure() || !enabled) return;
      const root = hueRoot(ind.domHue || 160);
      const count = 3 + Math.floor(Math.random() * 2);
      [0, 4, 7, 12].slice(0, count).forEach((iv, i) => pluck(root + iv, i * 0.09, 'triangle', 0.7, 0.1));
      setTimeout(() => pluck(root + 12, 0.01, 'sine', 0.9, 0.06), 40);
    },
    select(ind) {
      if (!ensure() || !enabled) return;
      const root = hueRoot(ind.domHue || 160);
      pluck(root, 0, 'sine', 0.5, 0.08);
      pluck(root + 7, 0.06, 'sine', 0.6, 0.06);
    },
    like() {
      if (!ensure() || !enabled) return;
      pluck(523, 0, 'triangle', 0.3, 0.1);
      pluck(659, 0.07, 'triangle', 0.35, 0.08);
    },
    nope() {
      if (!ensure() || !enabled) return;
      pluck(196, 0, 'sawtooth', 0.4, 0.06);
      pluck(185, 0.09, 'sawtooth', 0.5, 0.05);
    },
    evolve() {
      if (!ensure() || !enabled) return;
      pluck(330, 0, 'sine', 0.2, 0.07);
      pluck(440, 0.12, 'sine', 0.25, 0.07);
      pluck(550, 0.24, 'sine', 0.3, 0.08);
    },
    ambientTick(hue) {
      if (!ensure() || !enabled) return;
      const now = performance.now();
      if (now - lastNote < 900) return;
      lastNote = now;
      const root = hueRoot(hue);
      pluck(root + [0, 7, 12, 16][Math.floor(Math.random() * 4)], 0, 'sine', 2.4, 0.03);
    }
  };
}
