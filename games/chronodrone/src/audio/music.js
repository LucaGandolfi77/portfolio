/* A quiet generative loop for each world: a scale, a tempo and a drone note. No files. */
const MOODS = {
  hangar: { root: 110, scale: [0, 3, 5, 7, 10], step: 0.42, wave: 'triangle' },
  giza: { root: 130.8, scale: [0, 1, 4, 5, 7, 8], step: 0.36, wave: 'triangle' },
  colosseum: { root: 146.8, scale: [0, 2, 4, 7, 9], step: 0.28, wave: 'square' },
  fjord: { root: 98, scale: [0, 2, 3, 7, 8], step: 0.6, wave: 'sawtooth' },
  kyoto: { root: 164.8, scale: [0, 1, 5, 7, 8], step: 0.5, wave: 'sine' },
  workshop: { root: 146.8, scale: [0, 2, 3, 5, 7, 9], step: 0.34, wave: 'triangle' },
  steam: { root: 87.3, scale: [0, 3, 5, 6, 7], step: 0.26, wave: 'square' },
  jade: { root: 110, scale: [0, 2, 5, 7, 10], step: 0.4, wave: 'triangle' },
  neon: { root: 73.4, scale: [0, 3, 7, 10, 12], step: 0.22, wave: 'sawtooth' },
  shard: { root: 174.6, scale: [0, 2, 4, 6, 9], step: 0.55, wave: 'sine' },
  abyss: { root: 65.4, scale: [0, 5, 7, 12], step: 0.8, wave: 'sine' },
  selene: { root: 196, scale: [0, 7, 9, 14], step: 0.9, wave: 'sine' },
  paper: { root: 220, scale: [0, 2, 4, 7, 9], step: 0.3, wave: 'triangle' },
  dino: { root: 82.4, scale: [0, 1, 3, 7, 8], step: 0.46, wave: 'sawtooth' }
};

export function createMusic() {
  let context = null, out = null, timer = 0;

  function note(frequency, at, length, wave, level) {
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = wave;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length);
  }

  function stop() {
    clearInterval(timer);
    out?.disconnect();
    out = null;
  }

  function play(world) {
    stop();
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return;
    context ??= new Audio();
    context.resume().catch(() => {});
    out = context.createGain();
    out.gain.value = 0.5;
    const soft = context.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1400;
    out.connect(soft).connect(context.destination);
    const mood = MOODS[world] ?? MOODS.hangar;
    let beat = 0, next = context.currentTime + 0.1;
    const pitch = (degree, octave) => mood.root * 2 ** (octave + mood.scale[degree % mood.scale.length] / 12);
    timer = setInterval(() => {
      while (next < context.currentTime + 0.4) {
        if (beat % 16 === 0) note(mood.root / 2, next, mood.step * 16, 'sine', 0.09);
        // a repeating but not obvious walk up and down the scale
        if (beat % 7 !== 6) note(pitch((beat * 3 + (beat >> 3)) % 11, 1), next, mood.step * 1.8, mood.wave, 0.025);
        beat++;
        next += mood.step;
      }
    }, 120);
  }

  return { play, stop };
}
