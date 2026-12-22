/* The sound of the place: wind, rain, river, crickets, dawn birds, an owl and the church bell,
 * each heard from where it is. Everything is synthesised; nothing is recorded or downloaded.
 */
const RIVER_Z = -72;
const CHURCH = { x: -22, z: -154 };

const clamp01 = v => Math.max(0, Math.min(1, v));

/** Loudness of each layer for a given ambience; pure, so it can be tested without audio. */
export function mixFor({ z, phase, rain = 0, snow = 0, wind = 1, cover = 0 }) {
  const hush = 1 - clamp01(Math.max(snow, cover)) * 0.65; // snow swallows sound
  const river = clamp01(1 - (z - RIVER_Z) / 62) ** 2;
  const dark = phase === 'night' ? 1 : phase === 'dusk' ? 0.7 : 0;
  return {
    wind: 0.1 + wind * 0.09,
    rain: rain * 0.34,
    river: 0.02 + river * 0.34 * hush,
    crickets: dark * (1 - clamp01(rain * 1.4)) * (1 - clamp01(cover * 2)) * (1 - clamp01((wind - 1.4) * 0.6)),
    birds: (phase === 'dawn' ? 1 : phase === 'day' ? 0.35 : 0) * (1 - rain * 0.8) * hush,
    owl: phase === 'night' ? 1 - rain : 0,
  };
}

/** Left/right position (-1..1) of a point heard by someone looking along the camera heading. */
export function panFor(px, pz, yaw, sx, sz) {
  const dx = sx - px, dz = sz - pz;
  const d = Math.hypot(dx, dz) || 1;
  // the camera sits at +yaw behind the player: its right-hand side is (cos yaw, -sin yaw)
  return Math.max(-1, Math.min(1, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d));
}

export function createSoundscape(ctx, master, noise) {
  const panner = value => {
    if (!ctx.createStereoPanner) return ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = value;
    return p;
  };
  const loop = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    const p = panner(0);
    src.connect(f).connect(g).connect(p).connect(master);
    src.start(0, Math.random() * 2);
    return { gain: g.gain, pan: p.pan, freq: f.frequency };
  };
  const wind = loop('bandpass', 340, 1.4);
  const rain = loop('highpass', 2600, 0.4);
  const river = loop('lowpass', 620, 0.6);
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.11;
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(wind.freq);
  lfo.start();

  /** One enveloped partial. */
  function tone(freq, at, dur, peak, pan, { type = 'sine', glide = 0, attack = 0.01 } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const p = panner(pan);
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(p).connect(master);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  const crickets = [-0.8, 0.55, -0.2].map((pan, i) => ({ pan, freq: 4100 + i * 370, next: 0, rest: 0.55 + i * 0.23 }));
  let nextBird = 0;
  let nextOwl = 12;
  let mix = null;
  let heard = { x: 0, z: 0, yaw: 0 };

  return {
    update(amb) {
      mix = mixFor(amb);
      heard = amb;
      const now = ctx.currentTime;
      wind.gain.setTargetAtTime(mix.wind, now, 0.8);
      rain.gain.setTargetAtTime(mix.rain, now, 0.8);
      river.gain.setTargetAtTime(mix.river, now, 0.6);
      river.pan?.setTargetAtTime(panFor(amb.x, amb.z, amb.yaw, amb.x * 0.5, RIVER_Z) * 0.8, now, 0.25);
      for (const c of crickets) {
        if (mix.crickets < 0.05 || now < c.next) continue;
        for (let k = 0; k < 3; k++) tone(c.freq, now + k * 0.045, 0.035, 0.011 * mix.crickets, c.pan, { attack: 0.006 });
        c.next = now + c.rest + Math.random() * 0.5;
      }
      if (mix.birds > 0.1 && now > nextBird) {
        const base = 2300 + Math.random() * 1500;
        const pan = Math.random() * 1.6 - 0.8;
        const n = 2 + Math.floor(Math.random() * 4);
        for (let k = 0; k < n; k++) tone(base * (1 + (k % 2) * 0.13), now + k * 0.13, 0.11, 0.02 * mix.birds, pan, { glide: 0.8 + Math.random() * 0.5 });
        nextBird = now + 1.5 + Math.random() * 5 / mix.birds;
      }
      if (now > nextOwl) {
        nextOwl = now + 24 + Math.random() * 40;
        if (mix.owl > 0.3) {
          const pan = Math.random() * 1.6 - 0.8;
          for (const [t, d] of [[0, 0.28], [0.5, 0.2], [0.78, 0.65]]) tone(390, now + t, d, 0.035 * mix.owl, pan, { glide: 0.9, attack: 0.05 });
        }
      }
    },
    /** The town church across the river, slow and far away. */
    bell(strokes) {
      const pan = panFor(heard.x, heard.z, heard.yaw, CHURCH.x, CHURCH.z) * 0.7;
      const near = 0.5 + 0.5 * clamp01(1 - (heard.z - CHURCH.z - 100) / 110);
      for (let i = 0; i < strokes; i++) {
        const at = ctx.currentTime + 0.05 + i * 2.1;
        for (const [ratio, level, dur] of [[0.5, 0.5, 4.2], [1, 1, 3.4], [1.19, 0.5, 2.4], [1.5, 0.3, 1.9], [2, 0.4, 1.5], [2.7, 0.16, 0.8]]) {
          tone(247 * ratio, at, dur, 0.05 * level * near, pan, { attack: 0.008 });
        }
      }
    },
    /** A breath of voice from a stone: noise shaped into syllables by two moving vowels. */
    whisper(sx, sz, syllables = 6) {
      const pan = panFor(heard.x, heard.z, heard.yaw, sx, sz);
      let at = ctx.currentTime + 0.05;
      for (let i = 0; i < syllables; i++) {
        const dur = 0.14 + Math.random() * 0.16;
        for (const [lo, hi, q, level] of [[420, 850, 7, 0.16], [1300, 2500, 9, 0.1]]) {
          const src = ctx.createBufferSource();
          src.buffer = noise;
          const f = ctx.createBiquadFilter();
          f.type = 'bandpass';
          f.Q.value = q;
          f.frequency.setValueAtTime(lo + Math.random() * (hi - lo), at);
          f.frequency.linearRampToValueAtTime(lo + Math.random() * (hi - lo), at + dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(level, at + dur * 0.35);
          g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
          src.connect(f).connect(g).connect(panner(pan * 0.9)).connect(master);
          src.start(at, Math.random() * 2, dur + 0.05);
        }
        at += dur + 0.03 + Math.random() * 0.09;
      }
    },
  };
}
