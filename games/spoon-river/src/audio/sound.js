/* Procedural Web Audio ambient soundscape & offline Web Speech recital for Spoon River */

export function createAudio(state) {
  let ctx = null;
  let master = null;
  let windGain = null;
  let unlocked = false;

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = state.sound ? 0.65 : 0.0;
    master.connect(ctx.destination);

    // Subtle whispering pine wind (filtered pink-ish noise with slow LFO)
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      ch[i] = (b0 + b1 + b2) * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.6;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    windGain = ctx.createGain();
    windGain.gain.value = 0.16;
    src.connect(filter).connect(windGain).connect(master);
    src.start();
    unlocked = true;
  }

  function unlock() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function syncMute() {
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(state.sound ? 0.65 : 0.0, ctx.currentTime, 0.12);
  }
  state.subscribe(syncMute);

  function note(freq, startOffset, dur, gainPeak = 0.12, type = 'triangle') {
    if (!ctx || !master || !state.sound) return;
    const t = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainPeak, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function playFootstep(surface = 'gravel') {
    if (!ctx || !master || !state.sound || ctx.state !== 'running') return;
    const dur = 0.065;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = surface === 'gravel' ? 1150 + Math.random() * 350 : 520 + Math.random() * 180;
    f.Q.value = surface === 'gravel' ? 1.4 : 0.9;
    const g = ctx.createGain();
    g.gain.value = surface === 'gravel' ? 0.13 : 0.08;
    src.connect(f).connect(g).connect(master);
    src.start();
  }

  function playOpenTomb(isNew) {
    unlock();
    // Warm folk/chamber D-minor / D-major suspended arpeggio
    const freqs = isNew ? [293.66, 349.23, 440.0, 587.33] : [293.66, 440.0];
    freqs.forEach((f, idx) => note(f, idx * 0.11, 1.4, isNew ? 0.10 : 0.07, 'sine'));
  }

  function playCandle() {
    unlock();
    // Gentle luminous fifth chord
    [329.63, 493.88, 659.25].forEach((f, idx) => note(f, idx * 0.09, 1.6, 0.09, 'triangle'));
  }

  function playThreadComplete() {
    unlock();
    // Poignant rising prairie cadence
    [293.66, 369.99, 440.0, 587.33, 739.99].forEach((f, idx) => note(f, idx * 0.12, 1.9, 0.10, 'sine'));
  }

  function speakPoem(monument, onEnd) {
    if (!('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${monument.name}. ${monument.poem}`);
    utter.lang = 'en-US';
    utter.rate = 0.88;
    utter.pitch = 0.94;
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  return {
    unlock,
    get unlocked() { return unlocked; },
    playFootstep,
    playOpenTomb,
    playCandle,
    playThreadComplete,
    speakPoem,
    stopSpeaking,
  };
}
