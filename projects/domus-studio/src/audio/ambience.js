/**
 * Domus Studio — 100% Procedural Web Audio Cozy Soundscape (zero external files).
 * Generates soft fireplace crackle, rain on glass, subtle aquarium bubbles,
 * gentle bird chirps, and cute one-shot SFX when petting animals or clicking doors.
 */

export function createCozyAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = false;
  let volume = 0.42;

  const layers = {
    rain: null,
    fire: null
  };
  let loopTimer = null;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? volume : 0;
    masterGain.connect(ctx.destination);
    return ctx;
  }

  function createNoiseBuffer(audioCtx, seconds = 3) {
    const len = audioCtx.sampleRate * seconds;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2;
    }
    return buf;
  }

  function startRain(audioCtx) {
    if (layers.rain) return;
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, 3);
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.7;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start();
    layers.rain = { src, gain };
  }

  function startFire(audioCtx) {
    if (layers.fire) return;
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, 2.5);
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start();
    layers.fire = { src, gain };
  }

  function spawnCrackle(audioCtx) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600 + Math.random() * 2400, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    g.gain.setValueAtTime(0.055 * (0.5 + Math.random() * 0.8), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  function spawnBubble(audioCtx) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    const base = 340 + Math.random() * 340;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function spawnChirp(audioCtx) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    const f = 1950 + Math.random() * 900;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.28, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  let currentState = { hasFire: false, hasRain: false, hasFish: false, hasBirds: false };

  function updateMix(state) {
    currentState = { ...currentState, ...state };
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    if (layers.rain) {
      layers.rain.gain.gain.cancelScheduledValues(now);
      layers.rain.gain.gain.linearRampToValueAtTime(currentState.hasRain ? 0.24 : 0.0001, now + 0.45);
    }
    if (layers.fire) {
      layers.fire.gain.gain.cancelScheduledValues(now);
      layers.fire.gain.gain.linearRampToValueAtTime(currentState.hasFire ? 0.36 : 0.0001, now + 0.45);
    }
  }

  function tickAmbience() {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    if (currentState.hasFire && Math.random() < 0.42) spawnCrackle(ctx);
    if (currentState.hasFish && Math.random() < 0.22) spawnBubble(ctx);
    if (currentState.hasBirds && Math.random() < 0.14) spawnChirp(ctx);
  }

  return {
    isEnabled() {
      return enabled;
    },
    setEnabled(val, state = null) {
      enabled = Boolean(val);
      if (state) currentState = { ...currentState, ...state };
      const audioCtx = ensureContext();
      if (!audioCtx) return false;
      if (enabled) {
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        startRain(audioCtx);
        startFire(audioCtx);
        masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.18);
        updateMix(currentState);
        if (!loopTimer) loopTimer = setInterval(tickAmbience, 620);
      } else {
        masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.18);
      }
      return enabled;
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v) || 0.4));
      if (ctx && enabled) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.1);
      }
    },
    updateMix,
    playPetSound(species = 'dog') {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const tempGain = audioCtx.createGain();
      tempGain.gain.value = enabled ? 0.55 : 0.35;
      tempGain.connect(audioCtx.destination);

      if (species === 'dog') {
        // Two gentle playful happy barks
        [0, 0.17].forEach((offset) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(360, now + offset);
          osc.frequency.exponentialRampToValueAtTime(210, now + offset + 0.09);
          g.gain.setValueAtTime(0.0001, now + offset);
          g.gain.linearRampToValueAtTime(0.18, now + offset + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11);
          osc.connect(g);
          g.connect(tempGain);
          osc.start(now + offset);
          osc.stop(now + offset + 0.12);
        });
      } else if (species === 'cat') {
        // Cozy gentle meow / trill
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.28);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.31);
        osc.connect(g);
        g.connect(tempGain);
        osc.start(now);
        osc.stop(now + 0.32);
      } else if (species === 'bird') {
        [0, 0.15].forEach((offset) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2100, now + offset);
          osc.frequency.exponentialRampToValueAtTime(2750, now + offset + 0.07);
          osc.frequency.exponentialRampToValueAtTime(1980, now + offset + 0.12);
          g.gain.setValueAtTime(0.0001, now + offset);
          g.gain.linearRampToValueAtTime(0.11, now + offset + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.13);
          osc.connect(g);
          g.connect(tempGain);
          osc.start(now + offset);
          osc.stop(now + offset + 0.14);
        });
      } else {
        // Cute soft squeak for bunny / hamster / guinea pig / turtle
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(1240, now + 0.08);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.1, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(g);
        g.connect(tempGain);
        osc.start(now);
        osc.stop(now + 0.12);
      }
    },
    playDoorClick() {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    },
    destroy() {
      if (loopTimer) clearInterval(loopTimer);
      loopTimer = null;
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    }
  };
}
