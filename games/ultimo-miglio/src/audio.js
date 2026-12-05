/* Synthesised engine hum, effects and a short original town tune. No audio files. */
import * as A from '../../_kit/audio.js';

let ctx = null, engine = null, gain = null, soundOn = true, musicOn = true, beat = 0, clock = 0;
/* eight bars in D major, written for this game: [melody, bass] semitones from D4; null rests */
const TUNE = [[0, -24], [4, null], [7, -17], [null, null], [9, -19], [7, null], [4, -17], [2, null],
  [4, -20], [null, null], [2, -13], [0, null], [2, -17], [4, null], [2, -22], [null, null],
  [7, -24], [9, null], [12, -17], [11, null], [9, -19], [7, null], [9, -15], [4, null],
  [7, -19], [4, null], [2, -17], [null, null], [0, -24], [null, -17], [0, -24], [null, null]];
const hz = (n) => 293.66 * 2 ** (n / 12);

export function unlock() {
  if (!A.init(soundOn)) return;
  A.resume();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx && AC) {
    ctx = new AC();
    engine = ctx.createOscillator();
    gain = ctx.createGain();
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 520;
    engine.type = 'sawtooth';
    gain.gain.value = 0;
    engine.connect(low); low.connect(gain); gain.connect(ctx.destination);
    engine.start();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
}

export function setAudio(sound, music) { soundOn = sound; musicOn = music; A.setSound(sound); if (!sound) hum(null); }

export function hum(world) {
  if (!ctx || !gain) return;
  const on = soundOn && world && world.player.mode === 'drive' && world.car.kind !== 'bike';
  const v = on ? Math.abs(world.car.v) : 0;
  const plane = on && world.car.kind === 'plane';
  gain.gain.setTargetAtTime(on ? (plane ? 0.05 : 0.015 + v * 0.0012) : 0, ctx.currentTime, 0.08);
  engine.frequency.setTargetAtTime(plane ? 55 + v * 1.6 : 42 + v * 5, ctx.currentTime, 0.08);
}

export function music(dt) {
  if (!soundOn || !musicOn) return;
  clock += dt;
  if (clock < 0.27) return;
  clock = 0;
  const [m, b] = TUNE[beat++ % TUNE.length];
  if (m !== null) A.tone(hz(m), 0.22, 'triangle', 0.05);
  if (b !== null) A.tone(hz(b), 0.3, 'sine', 0.07);
}

export const play = (name) => {
  if (name === 'whistle') { A.tone(2100, 0.18, 'square', 0.07, 300); setTimeout(() => A.tone(2100, 0.3, 'square', 0.07, 200), 200); } else if (name === 'crash') A.noise(0.18, 0.22);
  else A.sfx[name]?.();
};
