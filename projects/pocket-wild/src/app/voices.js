// One voice per creature, made from the object it was drawn from. x = volume, p = mood (above 1 happy, below 1 cross).
const M = (m) => 440 * Math.pow(2, (m - 69) / 12);
const bleat = (a, t, x, f, d = 0.4) => { for (let i = 0; i < 6; i++) a.tone(f * (i % 2 ? 1.05 : 1) * (1 - i * 0.02), t + i * d / 6, d / 5, { type: 'sawtooth', v: 0.05 * x, lp: 1500, a: 0.012 }); };
const snip = (a, t, x, f = 5200) => { a.hiss(t, 0.05, { f, v: 0.16 * x, q: 3 }); a.tone(f * 0.55, t + 0.045, 0.07, { v: 0.05 * x, type: 'square', lp: 6000 }); };
const knock = (a, t, x, f) => { a.tone(f, t, 0.09, { to: f * 0.6, v: 0.22 * x, type: 'triangle' }); a.tone(f * 2.7, t, 0.035, { v: 0.07 * x }); };
const chime = (a, t, x, f, d = 0.7) => { a.tone(f, t, d, { v: 0.08 * x, rev: true }); a.tone(f * 2.76, t, d * 0.5, { v: 0.03 * x, rev: true }); };
const reed = (a, t, x, notes, d, lp = 1300) => notes.forEach((n) => a.tone(n, t, d, { type: 'sawtooth', v: 0.04 * x, a: d * 0.25, lp, rev: true }));
const growl = (a, t, x, f, d) => { a.tone(f, t, d, { to: f * 0.72, type: 'sawtooth', v: 0.15 * x, lp: 520, a: 0.05 }); a.tone(f * 1.51, t, d, { to: f, type: 'triangle', v: 0.09 * x, a: 0.05 }); };

export const VOICES = {
  truciolo: (a, t, x, p) => { bleat(a, t, x, 520 * p, 0.34); a.hiss(t + 0.3, 0.14, { f: 3600, v: 0.05 * x, q: 1 }); }, // a lamb and a pencil sharpener
  galliseme: (a, t, x, p) => { for (let i = 0; i < 3; i++) a.tone(640 * p, t + i * 0.1, 0.07, { to: 430 * p, type: 'square', v: 0.045 * x, lp: 1900 }); a.tone(700 * p, t + 0.32, 0.2, { to: 980 * p, type: 'square', v: 0.04 * x, lp: 2000 }); },
  forbicervo: (a, t, x, p) => { a.tone(230 * p, t, 0.42, { to: 330 * p, type: 'sawtooth', v: 0.08 * x, lp: 1000, a: 0.06 }); snip(a, t + 0.3, x); snip(a, t + 0.42, x, 5900); },
  innaffante: (a, t, x, p) => { a.tone(300 * p, t, 0.16, { to: 520 * p, type: 'sawtooth', v: 0.07 * x, lp: 1500 }); a.tone(520 * p, t + 0.15, 0.3, { to: 440 * p, type: 'sawtooth', v: 0.06 * x, lp: 1700 }); a.hiss(t + 0.35, 0.35, { f: 3000, to: 1800, v: 0.06 * x, a: 0.04 }); },
  fornasso: (a, t, x, p) => { growl(a, t, x, 150 * p, 0.35); a.tone(900, t + 0.34, 0.3, { v: 0.025 * x, type: 'square', lp: 2400 }); for (let i = 0; i < 3; i++) a.hiss(t + 0.1 + i * 0.09, 0.03, { f: 2600, v: 0.08 * x, q: 4 }); },
  comodalpa: (a, t, x, p) => { a.hiss(t, 0.22, { f: 420 * p, to: 800 * p, v: 0.14 * x, q: 2, a: 0.08 }); knock(a, t + 0.24, x, 190 * p); a.tone(760 * p, t + 0.33, 0.1, { to: 900 * p, v: 0.05 * x }); },
  martellepre: (a, t, x, p) => { knock(a, t, x, 520 * p); knock(a, t + 0.11, x, 660 * p); a.tone(1250 * p, t + 0.2, 0.09, { to: 1600 * p, v: 0.045 * x }); },
  trapuntorso: (a, t, x, p) => { growl(a, t, x, 105 * p, 0.65); a.hiss(t + 0.1, 0.5, { f: 500, v: 0.05 * x, q: 0.6, a: 0.2 }); },
  carpabarca: (a, t, x, p) => { for (let i = 0; i < 4; i++) a.tone(300 * p + i * 70, t + i * 0.09, 0.09, { to: 620 * p + i * 90, v: 0.07 * x }); },
  cicombrello: (a, t, x, p) => { for (let i = 0; i < 5; i++) knock(a, t + i * 0.055, x * 0.55, 900 * p); a.hiss(t + 0.3, 0.14, { f: 900, to: 2600, v: 0.12 * x, a: 0.05 }); },
  granchiave: (a, t, x, p) => { a.tone(1900 * p, t, 0.03, { type: 'square', v: 0.05 * x }); a.tone(1500 * p, t + 0.08, 0.03, { type: 'square', v: 0.05 * x }); knock(a, t + 0.19, x, 300 * p); a.tone(2300 * p, t + 0.2, 0.18, { v: 0.03 * x, rev: true }); },
  fisarmobruco: (a, t, x, p) => { reed(a, t, x, [M(60) * p, M(64) * p, M(67) * p], 0.38); reed(a, t + 0.36, x, [M(62) * p, M(65) * p, M(69) * p], 0.42); },
  dondolo: (a, t, x, p) => { for (let i = 0; i < 7; i++) a.tone((820 - i * 45) * p * (i % 2 ? 1.06 : 1), t + i * 0.055, 0.06, { type: 'sawtooth', v: 0.05 * x, lp: 2000 }); a.tone(180 * p, t + 0.42, 0.22, { to: 230 * p, type: 'sawtooth', v: 0.05 * x, lp: 700 }); },
  cestaruga: (a, t, x, p) => { for (let i = 0; i < 4; i++) a.hiss(t + i * 0.07, 0.05, { f: 1300 * p + i * 160, v: 0.09 * x, q: 5 }); a.tone(210 * p, t + 0.3, 0.34, { to: 170 * p, type: 'triangle', v: 0.12 * x, a: 0.06 }); },
  ricciospillo: (a, t, x, p) => { for (let i = 0; i < 5; i++) a.tone((2400 + 260 * ((i * 3) % 5)) * p, t + i * 0.04, 0.16, { v: 0.03 * x, rev: true }); a.hiss(t + 0.05, 0.2, { f: 1200, v: 0.06 * x, q: 3 }); },
  tostarana: (a, t, x, p) => { a.tone(150 * p, t, 0.2, { to: 210 * p, type: 'square', v: 0.07 * x, lp: 800 }); a.tone(210 * p, t + 0.2, 0.12, { to: 140 * p, type: 'square', v: 0.07 * x, lp: 900 }); chime(a, t + 0.36, x, 2100, 0.5); },
  librellula: (a, t, x, p) => { for (let i = 0; i < 9; i++) a.hiss(t + i * 0.034, 0.028, { f: 2400 * p + (i % 3) * 700, v: 0.09 * x, q: 1.6 }); a.tone(1100 * p, t + 0.3, 0.14, { to: 1400 * p, v: 0.03 * x }); },
  lampadipo: (a, t, x, p) => { [84, 88, 91, 96].forEach((n, i) => chime(a, t + i * 0.07, x * 0.8, M(n) * p)); },
  aquirazza: (a, t, x, p) => { a.hiss(t, 0.55, { f: 700 * p, to: 1700 * p, v: 0.1 * x, q: 3, a: 0.2 }); a.tone(880 * p, t + 0.12, 0.5, { to: 1180 * p, v: 0.045 * x, a: 0.15, rev: true }); },
  organodrago: (a, t, x, p) => { reed(a, t, x * 1.5, [M(36) * p, M(43) * p, M(48) * p, M(52) * p, M(60) * p], 1.0, 1500); a.hiss(t, 0.7, { f: 260, v: 0.07 * x, q: 0.6, a: 0.2 }); },
  silenzio: (a, t, x) => { a.hiss(t, 1.1, { f: 900, to: 260, v: 0.12 * x, q: 0.5, a: 0.5 }); a.tone(M(76), t + 0.2, 1.1, { v: 0.018 * x, a: 0.4, rev: true }); },
  macchia: (a, t, x, p) => { a.tone(130 * p, t, 0.16, { to: 90 * p, v: 0.16 * x }); a.tone(210 * p, t + 0.13, 0.1, { to: 330 * p, v: 0.09 * x }); },
  strappo: (a, t, x, p) => a.hiss(t, 0.24, { f: 1900 * p, to: 4200 * p, v: 0.11 * x, q: 1.4, a: 0.03 }),
  gommone: (a, t, x, p) => { growl(a, t, x, 82 * p, 0.6); for (let i = 0; i < 3; i++) a.tone(620 * p, t + 0.2 + i * 0.09, 0.06, { to: 500 * p, v: 0.05 * x, type: 'triangle' }); }
};
