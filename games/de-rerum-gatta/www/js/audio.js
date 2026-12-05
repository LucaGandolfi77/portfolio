/* De Rerum Gatta — audio WebAudio: fusa, pioggia, carillon, carta, tè.
   Zero file audio: tutto è sintetizzato, così il giardino suona anche offline. */
'use strict';

const AudioSys = (() => {
  let ctx = null;
  let muted = false;
  let purrNodes = null;
  let rainNodes = null;
  let windNodes = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(seconds = 1) {
    const c = ensure();
    if (!c) return null;
    const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * seconds)), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Fusa: oscillatore basso (25-40 Hz) modulato + rumore filtrato.
  function purrStart() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    purrStop();
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 32;
    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 11;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 12;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.045, c.currentTime + 0.3);
    osc.connect(g);
    osc.start(); lfo.start();
    const nb = noiseBuffer(0.5);
    if (!nb) return;
    const noise = c.createBufferSource();
    noise.buffer = nb;
    noise.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 140; bp.Q.value = 1.5;
    const ng = c.createGain(); ng.gain.value = 0.03;
    noise.connect(bp); bp.connect(ng); ng.connect(g);
    noise.start();
    g.connect(c.destination);
    purrNodes = { g, osc, lfo, noise };
  }

  function purrStop() {
    if (!purrNodes) return;
    const { g, osc, lfo, noise } = purrNodes;
    try {
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
      setTimeout(() => { try { osc.stop(); lfo.stop(); noise.stop(); } catch (e) {} }, 250);
    } catch (e) {}
    purrNodes = null;
  }

  // Pioggia leggera: rumore filtrato in loop, con gocce occasionali.
  function rainStart() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    rainStop();
    const nb = noiseBuffer(2);
    if (!nb) return;
    const src = c.createBufferSource();
    src.buffer = nb;
    src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.022, c.currentTime + 0.8);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start();
    rainNodes = { src, g };
  }

  function rainStop() {
    if (!rainNodes) return;
    const { src, g } = rainNodes;
    try {
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
      setTimeout(() => { try { src.stop(); } catch (e) {} }, 500);
    } catch (e) {}
    rainNodes = null;
  }

  // Vento tra le foglie: rumore molto filtrato, quasi un respiro.
  function windStart() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    windStop();
    const nb = noiseBuffer(3);
    if (!nb) return;
    const src = c.createBufferSource();
    src.buffer = nb;
    src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.012, c.currentTime + 1.2);
    src.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start();
    windNodes = { src, g };
  }

  function windStop() {
    if (!windNodes) return;
    const { src, g } = windNodes;
    try {
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => { try { src.stop(); } catch (e) {} }, 700);
    } catch (e) {}
    windNodes = null;
  }

  function tone(freq, dur = 0.5, type = 'sine', vol = 0.12, delay = 0) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // Carillon di vittoria.
  function chime() {
    const base = 523.25; // C5
    [1, 1.25, 1.5, 2].forEach((r, i) => tone(base * r, 0.7, 'sine', 0.1, i * 0.14));
  }

  // Fioritura: arpeggio caldo, più ampio del carillon.
  function bloom() {
    const base = 261.63;
    [1, 1.25, 1.5, 2, 2.5].forEach((r, i) => tone(base * r, 0.9, 'triangle', 0.07, i * 0.1));
  }

  function meow(pitch = 1) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(520 * pitch, t);
    o.frequency.linearRampToValueAtTime(780 * pitch, t + 0.12);
    o.frequency.linearRampToValueAtTime(420 * pitch, t + 0.28);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + 0.35);
  }

  // Fruscio di carta: una lettera che si apre.
  function page() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const nb = noiseBuffer(0.22);
    if (!nb) return;
    const src = c.createBufferSource();
    src.buffer = nb;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.035, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + 0.25);
  }

  // Tè versato nella tazza: rumore caldo e breve.
  function tea() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const nb = noiseBuffer(0.7);
    if (!nb) return;
    const src = c.createBufferSource();
    src.buffer = nb;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.018, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    src.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + 0.7);
  }

  // Uccellino lontano: due note brevi.
  function bird() {
    const base = 1400 + Math.random() * 900;
    tone(base, 0.08, 'sine', 0.035);
    tone(base * 1.18, 0.09, 'sine', 0.03, 0.09);
  }

  // Grillo notturno: tre impulsi acuti.
  function cricket() {
    [0, 0.09, 0.18].forEach(d => tone(3900 + Math.random() * 300, 0.04, 'sine', 0.012, d));
  }

  function click() { tone(880, 0.06, 'square', 0.025); }
  function wrong() { tone(196, 0.25, 'triangle', 0.08); }

  function setMuted(m) {
    muted = m;
    if (m) { purrStop(); rainStop(); windStop(); }
  }
  function isMuted() { return muted; }
  function unlock() { if (!muted) ensure(); }

  return {
    purrStart, purrStop,
    rainStart, rainStop,
    windStart, windStop,
    tone, chime, bloom, meow, page, tea, bird, cricket,
    click, wrong, setMuted, isMuted, unlock,
  };
})();

/* ES modules cannot see classic-script lexical bindings directly; expose a
   tiny bridge for the optional 3D layer. */
if (typeof window !== 'undefined') window.AudioSys = AudioSys;
