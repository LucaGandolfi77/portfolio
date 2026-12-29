/* Visual Novels — tiny WebAudio ambience and interface sounds (no audio files). */

const AMBIENCE = {
  rain: { noise: 0.11, filter: 900, q: 0.7, drone: [55, 82.4], droneGain: 0.035, pulse: 0.15 },
  night: { noise: 0.07, filter: 420, drone: [49, 73.4], droneGain: 0.045, pulse: 0.1 },
  hospital: { noise: 0.035, filter: 300, drone: [60, 120], droneGain: 0.03, pulse: 0.02 },
  home: { noise: 0.035, filter: 520, drone: [65.4, 98], droneGain: 0.035, pulse: 0.05 },
  field: { noise: 0.075, filter: 700, drone: [55, 82.4, 110], droneGain: 0.03, pulse: 0.06 },
  lab: { noise: 0.04, filter: 1200, drone: [73.4, 110], droneGain: 0.035, pulse: 0.35 },
  core: { noise: 0.05, filter: 650, drone: [43.6, 65.4, 87.3], droneGain: 0.05, pulse: 0.55 },
  dawn: { noise: 0.055, filter: 800, drone: [65.4, 98, 130.8], droneGain: 0.035, pulse: 0.08 },
  garden: { noise: 0.06, filter: 900, drone: [73.4, 110, 146.8], droneGain: 0.025, pulse: 0.12 },
  salon: { noise: 0.03, filter: 500, drone: [49, 98, 123.5], droneGain: 0.04, pulse: 0.12 },
  dusk: { noise: 0.055, filter: 620, drone: [55, 82.4, 110], droneGain: 0.04, pulse: 0.1 },
  candle: { noise: 0.025, filter: 380, drone: [65.4, 98], droneGain: 0.04, pulse: 0.04 },
  house: { noise: 0.035, filter: 450, drone: [55, 87.3], droneGain: 0.04, pulse: 0.08 },
  court: { noise: 0.03, filter: 400, drone: [41.2, 61.7, 82.4], droneGain: 0.045, pulse: 0.06 },
  mirror: { noise: 0.03, filter: 700, drone: [46.2, 69.3, 92.5], droneGain: 0.045, pulse: 0.2 },
  child: { noise: 0.05, filter: 1000, drone: [78.4, 117.5, 156.8], droneGain: 0.028, pulse: 0.18 },
  city: { noise: 0.06, filter: 560, drone: [61.7, 92.5], droneGain: 0.035, pulse: 0.22 },
  chaos: { noise: 0.075, filter: 820, drone: [36.7, 55, 77.8], droneGain: 0.06, pulse: 0.7 }
};

function makeNoiseBuffer(ctx, seconds = 2) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2 + white * 0.15;
  }
  return buffer;
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let ambienceGain = null;
  let ambienceNodes = [];
  let activeAmbience = null;
  let volume = 0.65;
  let muted = false;
  let noiseBuffer = null;
  let enabled = true;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0.9;
    ambienceGain.connect(master);
    noiseBuffer = makeNoiseBuffer(ctx);
    return ctx;
  }

  function unlock() {
    if (!enabled) return;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    if (pendingAmbience) {
      const name = pendingAmbience;
      pendingAmbience = null;
      if (c) buildAmbience(name);
    }
  }

  function stopAmbience(fade = 0.4) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const oldGain = ambienceGain;
    const oldNodes = ambienceNodes;
    ambienceNodes = [];
    activeAmbience = null;
    if (oldGain) {
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0, now + fade);
      setTimeout(() => {
        oldNodes.forEach((node) => { try { node.stop && node.stop(); } catch (e) { /* ignore */ } });
        try { oldGain.disconnect(); } catch (e) { /* ignore */ }
      }, (fade + 0.15) * 1000);
    }
    ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0.0001;
    ambienceGain.connect(master);
  }

  function buildAmbience(name) {
    const c = ensure();
    if (!c) return;
    if (activeAmbience === name) return;
    stopAmbience(0.35);
    activeAmbience = name;
    const spec = AMBIENCE[name] || AMBIENCE.night;
    const now = c.currentTime;
    const out = ambienceGain;
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(1, now + 1.2);
    const nodes = [];

    const noise = c.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.filter;
    filter.Q.value = spec.q || 0.5;
    const ng = c.createGain();
    ng.gain.value = spec.noise;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.08 + (spec.pulse || 0.1) * 0.35;
    const lfoGain = c.createGain();
    lfoGain.gain.value = spec.noise * 0.35;
    lfo.connect(lfoGain).connect(ng.gain);
    noise.connect(filter).connect(ng).connect(out);
    noise.start();
    lfo.start();
    nodes.push(noise, lfo);

    (spec.drone || []).forEach((freq, index) => {
      const osc = c.createOscillator();
      osc.type = index === 0 ? 'sine' : (index === 1 ? 'triangle' : 'sine');
      osc.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.value = spec.droneGain * (index === 0 ? 1 : 0.62);
      const trem = c.createOscillator();
      trem.frequency.value = 0.05 + index * 0.031 + (spec.pulse || 0.1) * 0.25;
      const tremGain = c.createGain();
      tremGain.gain.value = spec.droneGain * 0.35;
      trem.connect(tremGain).connect(gain.gain);
      osc.connect(gain).connect(out);
      osc.start();
      trem.start();
      nodes.push(osc, trem);
    });
    ambienceNodes = nodes;
    if (c.state === 'suspended') c.resume().catch(() => {});
  }

  function blip(freq, duration = 0.25, type = 'sine', gainValue = 0.06, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || !enabled) return;
    const now = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  function noiseBurst(duration = 0.3, freq = 900, gainValue = 0.12) {
    const c = ensure();
    if (!c || !enabled) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.35), c.currentTime + duration);
    filter.Q.value = 1.2;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainValue, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    src.connect(filter).connect(gain).connect(master);
    src.start();
    src.stop(c.currentTime + duration + 0.05);
  }

  function playSfx(name) {
    if (!ctx || !enabled) return;
    if (name === 'bell') {
      blip(880, 0.5, 'sine', 0.06);
      blip(1318.5, 0.6, 'sine', 0.035, 0.08);
    } else if (name === 'phone') {
      blip(740, 0.12, 'square', 0.03);
      blip(740, 0.12, 'square', 0.03, 0.2);
    } else if (name === 'brake') {
      noiseBurst(0.35, 1200, 0.1);
    } else if (name === 'glass') {
      noiseBurst(0.45, 3200, 0.13);
      blip(1760, 0.5, 'triangle', 0.045, 0.02, 880);
    } else if (name === 'door') {
      blip(180, 0.22, 'triangle', 0.07, 0, 90);
    } else if (name === 'ui') {
      blip(620, 0.06, 'sine', 0.025);
    } else if (name === 'memory') {
      blip(523.25, 0.4, 'sine', 0.04);
      blip(784, 0.55, 'sine', 0.03, 0.12);
    } else if (name === 'page') {
      noiseBurst(0.12, 1600, 0.05);
    }
  }

  return {
    unlock,
    setAmbience(name) {
      if (!name) return;
      if (!ctx) {
        // Build only after a user gesture: remember desired ambience.
        pendingAmbience = name;
        return;
      }
      buildAmbience(name);
    },
    flush() {
      if (ctx && pendingAmbience) {
        const name = pendingAmbience;
        pendingAmbience = null;
        buildAmbience(name);
      }
    },
    sfx: playSfx,
    silence() {
      pendingAmbience = null;
      activeAmbience = null;
      stopAmbience(0.25);
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, Number(value) || 0));
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    },
    setMuted(value) {
      muted = Boolean(value);
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    },
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) stopAmbience(0.2);
      else if (pendingAmbience) {
        const name = pendingAmbience;
        pendingAmbience = null;
        if (ctx) buildAmbience(name);
      }
    },
    dispose() {
      stopAmbience(0.1);
      if (ctx) { try { ctx.close(); } catch (e) { /* ignore */ } }
      ctx = null;
    }
  };
  var pendingAmbience = null;
}
