/* Sound: synthesised with the shared WebAudio kit (no audio files) plus a line judge that speaks the calls.
   The voices are described as plain data first (pure, testable), then played. */
import * as kit from '../../_kit/audio.js';

const T = (f, d, type = 'sine', v = 0.15, slide = 0) => ({ k: 'tone', f, d, type, v, slide });
const N = (d, v = 0.12) => ({ k: 'noise', d, v });

/** The racket "pock": topspin is round, slice is thin and brushed, smash is loud, a perfect timing is brighter. */
export function hitVoice(ev = {}, grade = 'good') {
  const bright = grade === 'perfect' ? 1.25 : grade === 'ok' ? 0.85 : 1;
  const big = ev.kind === 'smash' || ev.powerShot;
  if (ev.spin === 'slice') return [N(0.07, 0.1), T(520 * bright, 0.06, 'triangle', 0.12, -160)];
  const v = [T((big ? 190 : 260) * bright, big ? 0.14 : 0.09, 'triangle', big ? 0.26 : 0.18, -90), N(big ? 0.1 : 0.05, big ? 0.2 : 0.1)];
  if (grade === 'perfect') v.push(T(1320, 0.08, 'sine', 0.06, 400));
  return v;
}
/** The bounce depends on the surface: dry on hard, dull on clay and sand, muffled on snow, slow and low on the moon. */
export function bounceVoice(surface = 'hard', gravity = 9.81) {
  const slow = gravity < 6 ? 1.6 : 1;
  switch (surface) {
    case 'clay': return [N(0.06 * slow, 0.09), T(130, 0.06 * slow, 'sine', 0.1)];
    case 'sand': return [N(0.09 * slow, 0.07)];
    case 'snow': return [N(0.12 * slow, 0.04), T(90, 0.08 * slow, 'sine', 0.05)];
    case 'grass': return [N(0.05, 0.06), T(160, 0.05, 'sine', 0.08)];
    default: return [T(210 / slow, 0.05 * slow, 'square', 0.07, -60), N(0.03, 0.08)];
  }
}
export const netVoice = () => [T(110, 0.14, 'sawtooth', 0.12, -40), N(0.1, 0.1)];
export const wallVoice = () => [T(150, 0.07, 'square', 0.09, -50), N(0.04, 0.09)];
/** Applause grows with the length of the rally. */
export const crowdVoice = (rally = 0) => { const n = rally >= 12 ? 3 : rally >= 6 ? 2 : 1; return Array.from({ length: n }, () => N(0.5 + n * 0.25, 0.05 + n * 0.02)); };
export const oohVoice = () => [T(420, 0.3, 'sine', 0.07, -160)];
export const pointVoice = (won) => (won ? [T(660, 0.1, 'triangle', 0.1, 180), T(880, 0.14, 'triangle', 0.08, 120)] : [T(240, 0.2, 'sawtooth', 0.09, -90)]);
export const matchVoice = (won) => (won ? [523, 659, 784, 1047].map((f, i) => T(f, 0.22, 'triangle', 0.12 + i * 0.01)) : [392, 330, 262].map((f) => T(f, 0.3, 'sawtooth', 0.11)));

/** Plays a voice list (the second argument delays each voice by `gap` ms). */
export function play(voices, audio = kit, gap = 0) {
  voices.forEach((x, i) => { const go = () => (x.k === 'tone' ? audio.tone(x.f, x.d, x.type, x.v, x.slide) : audio.noise(x.d, x.v)); if (gap && i) setTimeout(go, gap * i); else go(); });
}

/** The speaking line judge. Returns the spoken text, or null when speech is off or unavailable. */
export function speak(text, lang, { synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null, Utter = typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : null, volume = 1 } = {}) {
  if (!synth || !Utter || !text || volume <= 0) return null;
  try { const u = new Utter(text); u.lang = lang === 'it' ? 'it-IT' : 'en-US'; u.rate = 1.05; u.volume = volume; synth.cancel(); synth.speak(u); return text; } catch (e) { return null; }
}
/** Which announcements the judge actually says (short calls only: not the "swing when the ring closes" instructions). */
export const isCall = (text) => typeof text === 'string' && text.length < 40 && !/ring|anello|swing|colpisci/i.test(text);

/** The sound system the game talks to. `opts.audio` / `opts.speech` are injectable for tests. */
export function createSound(opts = {}) {
  const audio = opts.audio || kit, speech = opts.speech || speak;
  const st = { on: opts.on !== false, judge: opts.judge !== false };
  let ready = false;
  const go = (voices, gap) => { if (st.on && ready) play(voices, audio, gap); };
  return {
    st,
    /** Called from a user gesture: browsers only allow audio after one. */
    unlock() { if (!ready) { ready = audio.init ? audio.init(st.on) !== false : true; } if (audio.resume) audio.resume(); },
    setOn(v) { st.on = !!v; if (audio.setSound) audio.setSound(st.on); },
    setJudge(v) { st.judge = !!v; },
    hit: (ev, grade) => go(hitVoice(ev, grade)), bounce: (surface, g) => go(bounceVoice(surface, g)),
    net: () => go(netVoice()), wall: () => go(wallVoice()), crowd: (rally) => go(crowdVoice(rally), 120), ooh: () => go(oohVoice()),
    point: (won) => go(pointVoice(won), 110), match: (won) => go(matchVoice(won), 130),
    call(text, lang) { return st.on && st.judge && isCall(text) ? speech(text, lang) : null; }
  };
}
