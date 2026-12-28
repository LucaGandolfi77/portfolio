/**
 * What each place sounds like. A bed is one filtered layer of noise that is always there: [filter, Hz, Q, volume, swell Hz].
 * `every` is how many seconds pass, about, between two calls of `play`. A = Audio, t = when, s = state of the game.
 * Notes follow the same mode as the music (D dorian), so that nothing clashes with it.
 */
const R = Math.random, r = (a, b) => a + (b - a) * R(), D = [146.8, 164.8, 174.6, 196, 220, 246.9, 261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3, 659.3, 698.5, 784, 880];
const night = (s) => s.phase === 3, dusk = (s) => s.phase >= 2;
export const PLACES = {
  paese: { bed: ['bandpass', 620, 1.2, 0.05, 0.11], every: 7, play(A, t, s) { // shutters, a broom, somebody humming
    const k = R(); if (k < 0.35) { A.knock(150, t, 0.16); A.knock(128, t + 0.16, 0.12); } else if (k < 0.65 && !night(s)) for (let i = 0; i < 4; i++) A.hiss(t + i * 0.42, 0.3, 0.13, 2600, 1500, 1.2); else [4, 6, 5, 3].forEach((n, i) => A.note(D[n] * (night(s) ? 1 : 2), t + i * 0.42, 0.5, 0.04, 'aria')); } },
  chiusa: { bed: ['lowpass', 340, 0.8, 0.15, 0.23], every: 5.5, play(A, t) { // the great wheel complains
    A.slide(118, 146, t, 0.8, 0.05, 'sawtooth', 700); A.slide(150, 112, t + 0.95, 1.0, 0.045, 'sawtooth', 620); if (R() < 0.6) A.knock(82, t + 2.1, 0.3); } },
  saline: { every: 4.6, play(A, t, s) { // the rake over the salt, then a dry clink
    if (!night(s)) for (let i = 0; i < 3; i++) A.hiss(t + i * 0.85, 0.62, 0.22, 5200, 2300, 1.6); A.note(D[14 + (R() * 4 | 0)] * 2, t + 2.7, 0.7, 0.06, 'vetro'); } },
  canneto: { bed: ['highpass', 2900, 0.4, 0.3, 0.31], every: 4.2, play(A, t, s) { // reeds, and a warbler that never finishes a sentence
    A.hiss(t, 1.7, 0.16, 2100, 4300, 0.6); if (!night(s)) for (let i = 0; i < 9; i++) A.slide(r(2300, 3300), r(2100, 3500), t + 0.5 + i * 0.105, 0.075, 0.022, 'sine'); } },
  barena: { every: 6.5, play(A, t, s) { // the curlew: one long question, repeated
    const n = night(s) ? 1 : 3; for (let i = 0; i < n; i++) A.slide(980 + i * 40, 1720 + i * 90, t + i * 0.62, 0.5, 0.036, 'sine', 0, 9); A.hiss(t + 2.2, 0.5, 0.09, 420, 900, 1); } },
  forno: { bed: ['lowpass', 210, 0.9, 0.17, 0.9], every: 2.6, play(A, t) { // fire, and glass that cools
    for (let i = 0; i < 7; i++) A.hiss(t + r(0, 2.2), r(0.015, 0.05), r(0.12, 0.34), r(1800, 4800), 1400, 2); if (R() < 0.45) { const n = 11 + (R() * 6 | 0); A.note(D[n] * 2, t + 1, 1.8, 0.04, 'vetro'); A.note(D[Math.min(18, n + 2)] * 2, t + 1.14, 1.6, 0.026, 'vetro'); } } },
  nives: { bed: ['bandpass', 760, 2.6, 0.12, 0.09], every: 8, play(A, t) { // glass bottles in the wind, very slowly
    [7, 11, 9, 14].slice(0, 2 + (R() * 3 | 0)).forEach((n, i) => A.note(D[n] * 2, t + i * 0.9, 3, 0.032, 'vetro')); } },
  faro: { bed: ['lowpass', 520, 0.6, 0.12, 0.13], every: 9, play(A, t, s) { // the horn when you cannot see, the halyard when you can
    if (dusk(s) || s.weather === 'nebbia') { A.note(73.4, t, 2.6, 0.12, 'mantice'); A.note(110, t + 0.02, 2.5, 0.06, 'mantice'); A.note(65.4, t + 2.7, 1.5, 0.1, 'mantice'); } else for (let i = 0; i < 6; i++) A.note(1174 * (i % 2 ? 1 : 1.01), t + i * 0.36 + r(0, 0.05), 0.3, 0.028, 'vetro'); } },
  lido: { bed: ['bandpass', 480, 0.5, 0.12, 0.1], every: 5.4, play(A, t, s) { // a wave comes in and drags the shells back
    A.hiss(t, 2.4, 0.5, 260, 1500, 0.5); A.hiss(t + 2.1, 2.2, 0.2, 5200, 2600, 0.8); if (!night(s) && R() < 0.6) for (let i = 0; i < 3; i++) A.slide(1320 - i * 60, 830, t + 0.4 + i * 0.4, 0.33, 0.026, 'triangle', 0, 14); } },
  convento: { bed: ['bandpass', 236, 14, 0.5, 0.7], every: 5, play(A, t, s) { // bees by day, a chime of tiles always
    if (!dusk(s)) for (let i = 0; i < 2; i++) { const f = r(205, 250), a = t + r(0, 1.6); A.slide(f, f * r(1.12, 1.3), a, 0.8, 0.017, 'sawtooth', 1500, 23); } [14, 16, 18, 15].slice(0, 2 + (R() * 3 | 0)).forEach((n, i) => A.note(D[n], t + 1.2 + i * 0.28, 1.6, 0.036, 'vetro')); } },
  aironi: { bed: ['highpass', 1900, 0.5, 0.1, 0.17], every: 6, play(A, t) { // two old herons arguing in the tamarisks
    const n = 2 + (R() * 2 | 0); for (let i = 0; i < n; i++) { const a = t + i * 0.52; A.slide(330, 205, a, 0.3, 0.075, 'sawtooth', 950, 34); A.hiss(a, 0.26, 0.16, 760, 420, 3); } if (R() < 0.5) for (let i = 0; i < 4; i++) A.hiss(t + 2.4 + i * 0.2, 0.15, 0.12, 700, 380, 1); } },
  squero: { every: 5.2, play(A, t, s) { // Dora's hammer: always the same five blows, then the plane
    if (night(s)) { A.slide(140, 118, t, 1.1, 0.03, 'sawtooth', 500); A.knock(96, t + 1.4, 0.1); return; } [0, 0.34, 0.68, 0.85, 1.02].forEach((d, i) => { A.knock(i === 4 ? 262 : 330, t + d, 0.2); A.hiss(t + d, 0.04, 0.24, 2400, 900, 2); }); if (R() < 0.7) for (let i = 0; i < 3; i++) A.hiss(t + 2 + i * 0.62, 0.45, 0.14, 1500, 3600, 1.4); } },
  valle: { bed: ['bandpass', 300, 1, 0.1, 0.2], every: 4.8, play(A, t, s) { // ropes that stretch; from vespers, the frogs
    A.slide(196, 262, t, 0.7, 0.032, 'sawtooth', 760); A.slide(262, 208, t + 0.8, 0.5, 0.026, 'sawtooth', 700); if (dusk(s)) for (const [f, d] of [[610, 1.5], [540, 1.9]]) for (let i = 0; i < 7; i++) A.slide(f, f * 1.12, t + d + i * 0.13, 0.07, 0.05, 'square', 1300); else A.hiss(t + 1.8, 0.5, 0.22, 520, 1500, 1); } },
  borgo: { every: 4.4, play(A, t) { // drops in the empty rooms, and the bell that is not there
    for (let i = 0; i < 3; i++) A.slide(r(620, 900), r(1300, 1900), t + r(0, 2.6), 0.07, 0.085, 'sine', 0, 0, 1); if (R() < 0.35) { A.note(98, t + 1, 4, 0.06, 'flat'); A.note(237, t + 1, 2.6, 0.024, 'flat'); } } },
  fondale: { every: 6.2, play(A, t) { // open water: a slap under the keel, a bell buoy far away
    A.hiss(t, 0.35, 0.18, 330, 760, 1.4); A.hiss(t + 0.5, 0.3, 0.12, 300, 640, 1.4); if (R() < 0.4) { A.note(587.3, t + 1.3, 2.2, 0.045, 'vetro'); A.note(587.3, t + 2.2, 2.2, 0.028, 'vetro'); } } }
};
