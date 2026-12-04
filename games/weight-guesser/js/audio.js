/*
 * PESO MASSIMO — audio generativo.
 *
 * Nessun file da scaricare: un carillon stonato, il tick della bilancia e la
 * campanella del banco. Web Audio parte solo dopo un gesto dell'utente, come
 * impongono i browser; se l'API manca, il gioco resta muto e felice.
 */

const NOTES = {
  D3: 146.83, F3: 174.61, A3: 220.0, C4: 261.63, D4: 293.66,
  E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, A5: 880.0,
};

const MELODY = [
  ['D5', 0], ['A4', 0.28], ['F4', 0.56], ['A4', 0.84],
  ['Bb4', 1.12], ['A4', 1.4], ['G4', 1.68], ['F4', 1.96],
  ['E4', 2.24], ['G4', 2.52], ['C5', 2.8], ['Bb4', 3.08],
  ['A4', 3.36], ['F4', 3.64], ['D4', 3.92], ['D4', 4.2],
];

const BASS = [
  ['D3', 0], ['A3', 1.12], ['Bb4', 2.24], ['A3', 3.36],
];

export function createAudio({ enabled = true } = {}) {
  let context = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let timer = null;
  let nextLoop = 0;
  let on = Boolean(enabled);
  let started = false;

  function ensure() {
    if (context) return context;
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return null;
    try {
      context = new Ctor();
      master = context.createGain();
      master.gain.value = on ? 0.9 : 0;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      sfxGain = context.createGain();
      sfxGain.gain.value = 0.45;
      sfxGain.connect(master);
    } catch {
      context = null;
    }
    return context;
  }

  function resume() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function setEnabled(value) {
    on = Boolean(value);
    if (master && context) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.9 : 0, context.currentTime + 0.15);
    }
    if (on) {
      resume();
      startAmbient();
    } else {
      stopAmbient();
    }
  }

  function tone({ freq, at = 0, dur = 0.12, type = 'triangle', gain = 0.1, slide = null, channel = 'sfx' }) {
    if (!on || !ensure()) return;
    resume();
    const t0 = context.currentTime + at;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(channel === 'music' ? musicGain : sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise({ at = 0, dur = 0.08, gain = 0.08, filter = 900 } = {}) {
    if (!on || !ensure()) return;
    resume();
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const biquad = context.createBiquadFilter();
    biquad.type = 'lowpass';
    biquad.frequency.value = filter;
    const env = context.createGain();
    env.gain.value = gain;
    source.connect(biquad);
    biquad.connect(env);
    env.connect(sfxGain);
    source.start(context.currentTime + at);
  }

  function tick() {
    tone({ freq: 1200 + Math.random() * 180, dur: 0.025, type: 'square', gain: 0.025 });
  }

  function flip() {
    noise({ dur: 0.05, gain: 0.05, filter: 1800 });
    tone({ freq: 420, dur: 0.05, type: 'sine', gain: 0.045, slide: 220 });
  }

  function confirm() {
    tone({ freq: NOTES.F4, dur: 0.14, type: 'triangle', gain: 0.08 });
    tone({ freq: NOTES.A4, at: 0.07, dur: 0.16, type: 'triangle', gain: 0.07 });
  }

  function perfect() {
    [NOTES.D5, NOTES.F5, NOTES.A5, NOTES.D5 * 2].forEach((freq, i) => {
      tone({ freq, at: i * 0.085, dur: 0.34, type: 'triangle', gain: 0.09 });
    });
    noise({ at: 0.1, dur: 0.35, gain: 0.05, filter: 5000 });
  }

  function fail() {
    tone({ freq: NOTES.E4, dur: 0.18, type: 'sawtooth', gain: 0.04, slide: NOTES.D4 });
    tone({ freq: NOTES.C4, at: 0.12, dur: 0.3, type: 'triangle', gain: 0.04, slide: NOTES.F3 });
  }

  function coin() {
    tone({ freq: NOTES.C5, dur: 0.08, type: 'square', gain: 0.035 });
    tone({ freq: NOTES.E5, at: 0.06, dur: 0.1, type: 'square', gain: 0.03 });
  }

  function stamp() {
    noise({ dur: 0.09, gain: 0.16, filter: 480 });
    tone({ freq: 110, dur: 0.1, type: 'sine', gain: 0.1, slide: 60 });
  }

  function startAmbient() {
    if (!on || !ensure() || timer) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
    nextLoop = context.currentTime + 0.3;
    timer = setInterval(() => {
      if (!on || !context) return;
      if (context.state !== 'running') return;
      while (nextLoop < context.currentTime + 1.2) {
        const base = nextLoop;
        for (const [name, offset] of MELODY) {
          tone({ freq: NOTES[name], at: base - context.currentTime + offset + 0.3, dur: 0.2, type: 'triangle', gain: 0.03, channel: 'music' });
        }
        for (const [name, offset] of BASS) {
          tone({ freq: NOTES[name], at: base - context.currentTime + offset + 0.3, dur: 0.42, type: 'sine', gain: 0.035, channel: 'music' });
        }
        nextLoop += 4.48;
      }
    }, 500);
    started = true;
  }

  function stopAmbient() {
    if (timer) clearInterval(timer);
    timer = null;
    started = false;
  }

  function unlock() {
    ensure();
    resume();
    if (on) startAmbient();
  }

  function destroy() {
    stopAmbient();
    if (context) context.close().catch(() => {});
    context = null;
  }

  return {
    unlock,
    setEnabled,
    isEnabled: () => on,
    isStarted: () => started,
    tick,
    flip,
    confirm,
    perfect,
    fail,
    coin,
    stamp,
    startAmbient,
    stopAmbient,
    destroy,
  };
}

export function haptic(pattern = 12) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch {
    /* niente vibrazione: pace */
  }
}
