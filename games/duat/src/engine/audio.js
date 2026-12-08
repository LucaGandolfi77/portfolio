/* Every sound is synthesised with Web Audio: khopesh clash, the parry chime, desert wind,
   the sistrum, Behemoth's purr and chuckle, and a warm drone. No audio files. */

export function createAudio() {
  let ctx = null, master = null, noise = null, wind = null, drone = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startWind();
    startDrone();
    return true;
  }

  const now = () => ctx.currentTime;
  function env(g, t, a, peak, dec, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + dec);
  }
  function osc(type, freq, t, dur, peak, dest = master, a = 0.004) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    env(g, t, a, peak, dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + a + dur + 0.05);
    return o;
  }
  function burst(t, dur, peak, type = 'highpass', freq = 2000, q = 0.7, dest = master) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.003, peak, dur);
    s.connect(f).connect(g).connect(dest);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { s, f, g };
  }

  function startWind() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6;
    lfo.frequency.value = 0.09; lg.gain.value = 260;
    lfo.connect(lg).connect(f.frequency);
    g.gain.value = 0.05;
    s.connect(f).connect(g).connect(master);
    s.start(); lfo.start();
    wind = { g, f };
  }
  function startDrone() {
    const g = ctx.createGain();
    g.gain.value = 0.0;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    for (const [fr, v] of [[110, 0.5], [164.8, 0.35], [220, 0.25], [329.6, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = fr; o.detune.value = (Math.random() - 0.5) * 8;
      og.gain.value = v;
      o.connect(og).connect(f);
      o.start();
    }
    f.connect(g).connect(master);
    drone = g;
  }

  const api = {
    unlock: ensure,
    get ready() { return !!ctx; },
    setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.7; },
    get muted() { return muted; },
    setWind(level, storm = 0) {
      if (!ctx) return;
      wind.g.gain.setTargetAtTime(0.04 + level * 0.08 + storm * 0.14, now(), 0.6);
      wind.f.Q.setTargetAtTime(0.6 + storm * 1.2, now(), 0.6);
    },
    setDrone(level) { if (ctx) drone.gain.setTargetAtTime(level * 0.05, now(), 1.2); },

    /* bronze on bronze: inharmonic partials and a bright noise click */
    clash(strength = 1) {
      if (!ensure()) return;
      const t = now();
      for (const [f, v] of [[523, 0.12], [1187, 0.08], [1771, 0.06], [2690, 0.04]]) osc('triangle', f * (0.97 + Math.random() * 0.06), t, 0.35 * strength, v * strength);
      burst(t, 0.06, 0.25 * strength, 'highpass', 3500);
    },
    swing(heavy = false) {
      if (!ensure()) return;
      const t = now();
      const b = burst(t, heavy ? 0.32 : 0.18, heavy ? 0.22 : 0.14, 'bandpass', heavy ? 600 : 1100, 1.4);
      b.f.frequency.exponentialRampToValueAtTime(heavy ? 1600 : 2800, t + (heavy ? 0.3 : 0.16));
    },
    hit() {
      if (!ensure()) return;
      const t = now();
      burst(t, 0.12, 0.35, 'lowpass', 900);
      osc('sine', 120, t, 0.15, 0.25).frequency.exponentialRampToValueAtTime(50, t + 0.15);
    },
    hurt() {
      if (!ensure()) return;
      const t = now();
      burst(t, 0.2, 0.3, 'lowpass', 500);
      osc('sawtooth', 180, t, 0.2, 0.08).frequency.exponentialRampToValueAtTime(70, t + 0.2);
    },
    /* the Golden Parry: a bright bell with a long shimmer */
    parry() {
      if (!ensure()) return;
      const t = now();
      for (const [f, v, d] of [[1318.5, 0.2, 1.6], [1975.5, 0.12, 1.2], [2637, 0.08, 0.9], [3951, 0.05, 0.6]]) osc('sine', f, t, d, v);
      burst(t, 0.05, 0.2, 'highpass', 6000);
      api.sistrum(0.6);
    },
    block() { if (!ensure()) return; api.clash(0.6); },
    dodge() { if (!ensure()) return; const t = now(); burst(t, 0.2, 0.12, 'bandpass', 900, 0.8); },
    /* a sistrum: metal discs rattling on a frame */
    sistrum(v = 1) {
      if (!ensure()) return;
      const t = now();
      for (let i = 0; i < 6; i++) {
        const tt = t + i * 0.055 + Math.random() * 0.01;
        burst(tt, 0.05, 0.08 * v, 'bandpass', 5200 + Math.random() * 1500, 6);
        osc('square', 2900 + Math.random() * 600, tt, 0.04, 0.012 * v);
      }
    },
    /* Behemoth: a purr is low noise pulsing at about 25 Hz */
    purr(dur = 1.6) {
      if (!ensure()) return;
      const t = now();
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain();
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noise; s.loop = true;
      f.type = 'lowpass'; f.frequency.value = 260;
      lfo.frequency.value = 24; lg.gain.value = 0.5; am.gain.value = 0.5;
      lfo.connect(lg).connect(am.gain);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      g.gain.setValueAtTime(0.5, t + dur - 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(am).connect(g).connect(master);
      s.start(t); lfo.start(t); s.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    },
    chuckle() {
      if (!ensure()) return;
      const t = now();
      for (let i = 0; i < 4; i++) {
        const tt = t + i * 0.13;
        const o = osc('sawtooth', 330 - i * 25, tt, 0.09, 0.06, master, 0.01);
        o.frequency.exponentialRampToValueAtTime(220 - i * 20, tt + 0.09);
        burst(tt, 0.06, 0.04, 'bandpass', 1400, 3);
      }
    },
    flask() {
      if (!ensure()) return;
      const t = now();
      for (let i = 0; i < 3; i++) osc('sine', 300 + i * 90, t + i * 0.12, 0.12, 0.1).frequency.exponentialRampToValueAtTime(600 + i * 120, t + i * 0.12 + 0.1);
    },
    brazier() {
      if (!ensure()) return;
      const t = now();
      const b = burst(t, 1.2, 0.3, 'lowpass', 300);
      b.f.frequency.exponentialRampToValueAtTime(3000, t + 0.8);
      for (const f of [220, 330, 440, 660]) osc('sine', f, t + 0.2, 2.2, 0.05, master, 0.3);
      api.sistrum(0.8);
    },
    roar() {
      if (!ensure()) return;
      const t = now();
      const o = osc('sawtooth', 90, t, 1.2, 0.18, master, 0.1);
      o.frequency.exponentialRampToValueAtTime(45, t + 1.2);
      burst(t, 1.0, 0.25, 'lowpass', 400);
    },
    telegraph(boss = false) {
      if (!ensure()) return;
      const t = now();
      osc('sine', boss ? 440 : 660, t, 0.25, 0.05).frequency.exponentialRampToValueAtTime(boss ? 880 : 990, t + 0.25);
    },
    spell(chaos) {
      if (!ensure()) return;
      const t = now();
      if (chaos) { const o = osc('sawtooth', 200, t, 0.5, 0.1); o.frequency.exponentialRampToValueAtTime(70, t + 0.5); burst(t, 0.4, 0.2, 'lowpass', 800); }
      else { for (const f of [660, 990, 1320]) osc('sine', f, t, 0.8, 0.08, master, 0.05); api.sistrum(0.5); }
    },
    heartbeat() {
      if (!ensure()) return;
      const t = now();
      osc('sine', 60, t, 0.18, 0.4).frequency.exponentialRampToValueAtTime(35, t + 0.18);
      osc('sine', 55, t + 0.22, 0.2, 0.3).frequency.exponentialRampToValueAtTime(32, t + 0.42);
    },
    death() {
      if (!ensure()) return;
      const t = now();
      for (const [f, d] of [[440, 0], [349, 0.3], [294, 0.6]]) osc('sine', f, t + d, 1.2, 0.12, master, 0.05);
    },
    pickup() { if (!ensure()) return; const t = now(); osc('sine', 880, t, 0.2, 0.1); osc('sine', 1320, t + 0.08, 0.3, 0.08); },
    ui() { if (!ensure()) return; osc('sine', 1100, now(), 0.06, 0.04); },
    fanfare() {
      if (!ensure()) return;
      const t = now();
      [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, t + i * 0.16, 0.9, 0.09, master, 0.02));
      api.sistrum(1);
    },
  };
  return api;
}
