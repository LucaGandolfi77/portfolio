/**
 * What the stations play. Tunes written for this ride, played by small synthetic instruments: no recordings, nobody else's music.
 * Each is a whole number of bars and its tails wrap round, so it loops without a seam.
 * Melodies: "B4:2" is a note and its length in eighths, R is a rest, | only helps the eye.
 */
const TAU = Math.PI * 2, STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (s) => STEP[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s.at(-1) + 1);
export const line = (s) => { let t = 0; return s.split(/[\s|]+/).filter(Boolean).map((w) => { const [n, l] = w.split(':'), o = { t, l: +l, n: n === 'R' ? null : midi(n) }; t += +l; return o; }).concat({ t, l: 0, n: null }); };
const hz = (n) => 440 * 2 ** ((n - 69) / 12), SIZE = 2048, rnd = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
const wave = (...h) => { const w = new Float32Array(SIZE); h.forEach((g, k) => { for (let i = 0; g && i < SIZE; i++) w[i] += g * Math.sin(TAU * (k + 1) * i / SIZE); }); return w; };
class Band {
  constructor(rate, secs) { this.r = rate; this.b = new Float32Array(Math.round(secs * rate)); }
  /** w: one period; a: attack, d: decay time (0 = held), r: release, vib: depth of the vibrato */
  note(w, at, len, n, g, { a = 0.01, d = 0, r = 0.06, vib = 0, cents = 0 } = {}) {
    const R = this.r, b = this.b, L = b.length, f = hz(n + cents / 100) * SIZE / R, N = Math.floor((len + r) * R), hold = len * R, A = a * R, Q = r * R, k = d ? Math.exp(-1 / (d * R)) : 1; let p = 0, e = g, i0 = Math.round(at * R) % L;
    for (let i = 0; i < N; i++) { const v = vib ? 1 + vib * Math.sin(i / R * 34) * Math.min(1, i / R * 3) : 1; p += f * v; if (p >= SIZE) p -= SIZE; b[i0] += w[p | 0] * e * (i < A ? i / A : 1) * (i > hold ? 1 - (i - hold) / Q : 1); e *= k; if (++i0 === L) i0 = 0; }
  }
  hit(s, at, g) { const b = this.b, L = b.length; let j = Math.round(at * this.r) % L; for (let i = 0; i < s.length; i++) { b[j] += s[i] * g; if (++j === L) j = 0; } }
  echo(t, g, times = 3) { const d = Math.round(t * this.r), o = this.b.slice(), L = o.length; for (let k = 1; k <= times; k++) { const q = g ** k; for (let i = 0; i < L; i++) this.b[i] += o[(i - d * k + L * k) % L] * q; } }
  done(p = 0.72) { let m = 1e-6; const b = this.b; for (let i = 0; i < b.length; i++) { b[i] = Math.tanh(b[i]); m = Math.max(m, Math.abs(b[i])); } for (let i = 0; i < b.length; i++) b[i] *= p / m; return b; }
}
const drum = (R, t, f) => Float32Array.from({ length: Math.floor(t * R) }, (_, i) => f(i / R)), kit = (R) => { const r = rnd(97); let p = 0, q = 0; return {
  kick: drum(R, 0.3, (t) => { p += TAU * (48 + 110 * Math.exp(-t * 38)) / R; return Math.sin(p) * Math.exp(-t * 13); }), snare: drum(R, 0.2, (t) => (r() * 2 - 1) * 0.7 * Math.exp(-t * 24) + Math.sin(TAU * 190 * t) * 0.5 * Math.exp(-t * 30)),
  hat: drum(R, 0.09, (t) => { const n = r() * 2 - 1, v = n - q; q = n; return v * 0.6 * Math.exp(-t * 60); }), ride: drum(R, 0.35, (t) => { const n = r() * 2 - 1, v = n - q; q = n; return v * 0.35 * Math.exp(-t * 15) + (Math.sin(TAU * 5230 * t) + Math.sin(TAU * 7410 * t)) * 0.07 * Math.exp(-t * 12); }) }; };
const REED = wave(1, 0.62, 0.5, 0.34, 0.26, 0.15, 0.12, 0.06), CLAR = wave(1, 0.04, 0.5, 0.05, 0.28, 0.04, 0.10), BASS = wave(1, 0.5, 0.2, 0.08), SAW = wave(...Array.from({ length: 12 }, (_, k) => 0.8 / (k + 1) * (1 - k / 14))), SOFT = wave(1, 0.22, 0.05), EP = wave(1, 0.35, 0.02, 0.12), VIBE = wave(1, 0, 0, 0.28), PLUCK = wave(1, 0.6, 0.45, 0.3, 0.2, 0.1);
/* bass note and chord, as midi numbers */
export const CHORDS = { G: [43, 59, 62, 67], D7: [38, 60, 62, 66], C: [48, 60, 64, 67], A7: [45, 61, 64, 67], G7: [43, 59, 62, 65], F: [41, 60, 65, 69], Am: [45, 60, 64, 69], Dm: [38, 62, 65, 69], E: [40, 59, 64, 68], Dm9: [38, 53, 57, 60, 64], G13: [43, 53, 57, 59, 64], C9: [36, 52, 55, 59, 62], Am9: [45, 55, 60, 64, 67], F9: [41, 52, 57, 60, 64], E7: [40, 50, 56, 59, 64], F7: [41, 57, 60, 63], Bb7: [46, 56, 62, 65], D7b: [38, 54, 60, 66], Gm7: [43, 58, 62, 65], C7: [36, 58, 60, 64] };
export const SONGS = {
  /* a mazurka for a dance floor under the pergola */
  balera: { bar: 6, eighth: 0.196, form: 'AABACCBA', parts: {
    A: { ch: 'G G D7 D7 D7 D7 G G', tune: 'B4:2 D5:1 B4:1 G4:2 | D5:3 E5:1 D5:2 | C5:2 A4:1 C5:1 F#5:2 | A5:4 F#5:2 | E5:2 D5:1 C5:1 A4:2 | F#4:2 A4:2 C5:2 | B4:2 A4:1 B4:1 D5:2 | G4:4 R:2' },
    B: { ch: 'C C G G A7 A7 D7 D7', tune: 'E5:2 G5:2 E5:2 | C5:3 D5:1 E5:2 | D5:2 B4:2 G4:2 | B4:4 D5:2 | C#5:2 E5:2 G5:2 | F#5:1 G5:1 E5:2 C#5:2 | D5:2 A5:2 F#5:2 | D5:4 R:2' },
    C: { ch: 'C G7 G7 C C F G7 C', tune: 'G5:3 E5:1 C5:2 | D5:2 F5:2 D5:2 | B4:3 D5:1 G5:2 | E5:4 C5:2 | E5:1 F5:1 G5:2 C6:2 | A5:3 G5:1 F5:2 | D5:2 G5:1 F5:1 D5:2 | C5:4 R:2' } } },
  /* street lamps going by, windows down */
  ring: { bar: 8, eighth: 60 / 116 / 2, form: 'IPQIRP', parts: {
    I: { ch: 'Am F C G', tune: 'R:32' },
    P: { ch: 'Am F C G Am F C G', tune: 'E5:3 D5:1 C5:2 A4:2 | C5:3 A4:1 F4:4 | G4:2 C5:2 E5:3 D5:1 | D5:6 B4:2 | E5:3 D5:1 C5:2 E5:2 | F5:3 E5:1 C5:4 | E5:2 G5:2 E5:3 C5:1 | D5:4 B4:2 G4:2' },
    Q: { ch: 'Dm Am F E Dm Am F E', tune: 'F5:4 E5:2 D5:2 | C5:4 A4:4 | A4:2 C5:2 F5:4 | E5:4 G#4:2 B4:2 | F5:2 A5:2 F5:2 D5:2 | E5:4 C5:4 | F5:2 E5:2 C5:2 A4:2 | B4:8' },
    R: { ch: 'F G Am Am F G C E', tune: 'A4:2 C5:2 F5:2 A5:2 | G5:3 F5:1 D5:4 | E5:6 C5:2 | A4:8 | A4:2 C5:2 F5:2 A5:2 | B5:3 A5:1 G5:4 | G5:4 E5:4 | G#5:4 E5:4' } } },
  /* one in the morning, the windscreen a little misted */
  fog: { bar: 8, eighth: 60 / 72 / 2, form: 'ABABC', parts: {
    A: { ch: 'Dm9 G13 C9 Am9', tune: 'R:4 A4:1 C5:1 E5:2 | D5:3 B4:1 G4:4 | R:2 E5:2 D5:1 B4:1 G4:2 | C5:6 R:2' },
    B: { ch: 'F9 E7 Am9 Am9', tune: 'R:2 C5:2 A4:1 C5:1 E5:2 | G#4:2 B4:2 D5:4 | C5:3 B4:1 A4:4 | R:8' },
    C: { ch: 'Dm9 G13 F9 E7', tune: 'A5:3 E5:1 C5:4 | R:2 D5:2 B4:4 | A4:2 C5:2 G5:4 | E5:4 D5:2 B4:2' } } },
  /* a blues in F in good spirits */
  fizz: { bar: 8, eighth: 60 / 164 / 2, swing: 0.3, form: 'HSTH', parts: {
    H: { ch: 'F7 Bb7 F7 F7 Bb7 Bb7 F7 D7b Gm7 C7 F7 C7', tune: 'C5:1 D5:1 F5:2 R:1 A4:1 C5:2 | D5:1 F5:1 D5:2 R:4 | C5:1 D5:1 F5:2 R:1 A5:1 G5:1 F5:1 | Eb5:3 C5:1 A4:2 R:2 | D5:1 F5:1 Ab5:2 R:1 F5:1 D5:2 | Bb4:1 D5:1 F5:2 R:4 | C5:1 D5:1 F5:2 R:1 A4:1 C5:2 | F#4:2 A4:1 C5:1 D5:4 | Bb4:2 D5:1 F5:1 A5:2 G5:2 | E5:1 G5:1 E5:1 C5:1 Bb4:2 G4:2 | A4:1 C5:1 F5:4 R:2 | G4:2 Bb4:2 C5:2 R:2' },
    S: { ch: 'F7 Bb7 F7 F7 Bb7 Bb7 F7 D7b Gm7 C7 F7 C7', tune: 'F5:3 Eb5:1 C5:2 A4:2 | Bb4:2 D5:1 F5:1 Ab5:4 | A5:1 G5:1 F5:1 Eb5:1 C5:4 | R:2 A4:1 C5:1 Eb5:1 F5:1 A5:2 | Ab5:3 F5:1 D5:2 Bb4:2 | R:2 F5:1 Ab5:1 Bb5:4 | A5:2 F5:1 C5:1 Eb5:2 C5:2 | D5:1 F#5:1 A5:1 C6:1 A5:4 | Bb5:2 G5:1 F5:1 D5:4 | E5:1 G5:1 Bb5:2 G5:1 E5:1 C5:2 | F5:2 C5:2 A4:2 C5:2 | Bb4:1 C5:1 E5:2 G5:4' },
    T: { ch: 'F7 Bb7 F7 F7 Bb7 Bb7 F7 D7b Gm7 C7 F7 C7', tune: 'R:2 C5:2 F5:2 A5:2 | F5:2 D5:2 Bb4:4 | R:2 C5:2 F5:2 A5:2 | C6:3 A5:1 F5:4 | R:2 D5:2 F5:2 Ab5:2 | Bb5:3 Ab5:1 F5:4 | A5:1 C6:1 A5:1 F5:1 Eb5:1 C5:1 A4:2 | C5:2 D5:2 F#5:4 | G5:1 Bb5:1 G5:1 D5:1 F5:2 D5:2 | C5:1 E5:1 G5:1 Bb5:1 G5:4 | F5:4 A5:2 F5:2 | E5:2 C5:2 R:4' } } },
};
export const length = (s) => [...s.form].reduce((n, k) => n + s.parts[k].ch.split(' ').length, 0) * s.bar * s.eighth;
/* B: the band; at(x): when, d(x): how long, both from eighths; n: melody; c: chords; p: part; D: drums; rep: heard before */
const PLAY = {
  balera(B, at, d, n, c, p, D, rep) {
    for (const { t, l, n: m } of n) if (m) { for (const q of [-9, 8]) B.note(REED, at(t), d(l) * 0.94, m, 0.17, { a: 0.018, r: 0.05, cents: q }); if (rep && p !== 'C') B.note(CLAR, at(t), d(l) * 0.9, m - 12, 0.12, { a: 0.02, vib: 0.004 }); }
    c.forEach((h, k) => { const a = k * 6; B.note(BASS, at(a), d(1.7), k % 2 && c[k - 1] === h ? h[0] + (h[0] > 43 ? -5 : 7) : h[0], 0.42, { d: 0.5 }); B.hit(D.kick, at(a), 0.22); for (const o of [2, 4]) { for (const m of h.slice(1)) B.note(REED, at(a + o), d(0.9), m, 0.055, { r: 0.04 }); B.hit(D.hat, at(a + o), 0.22); } if (p === 'C') h.slice(1).forEach((m, i) => B.note(CLAR, at(a + i * 2), d(1.8), m, 0.13, { a: 0.02, vib: 0.004 })); });
  },
  ring(B, at, d, n, c, p, D) {
    for (const { t, l, n: m } of n) if (m) for (const q of [-6, 7]) B.note(SAW, at(t), d(l) * 0.92, m, 0.15, { a: 0.02, r: 0.12, vib: 0.004, cents: q });
    c.forEach((h, k) => { const a = k * 8, arp = [h[1], h[2], h[3], h[2] + 12], full = p !== 'I' || k > 1; for (let i = 0; i < 16; i++) B.note(PLUCK, at(a + i / 2), d(0.4), arp[i % 4] + (i % 8 > 3 ? 12 : 0), 0.075, { a: 0.003, d: 0.09 }); for (const m of h.slice(1)) B.note(SOFT, at(a), d(7.8), m, 0.07, { a: 0.25, r: 0.3 });
      for (let i = 0; i < 8; i++) { if (full) B.note(BASS, at(a + i), d(0.8), h[0] + (i % 2 ? 12 : 0), 0.34, { a: 0.004, d: 0.22 }); if (i % 2) B.hit(D.hat, at(a + i), 0.4); else if (full) B.hit(D.kick, at(a + i), 0.8); if (i % 4 === 2 && p !== 'I') B.hit(D.snare, at(a + i), 0.42); } });
  },
  fog(B, at, d, n, c, p, D) {
    for (const { t, l, n: m } of n) if (m) B.note(EP, at(t), d(l), m, 0.26, { a: 0.006, d: 1.1, r: 0.25, vib: 0.002 });
    c.forEach((h, k) => { const a = k * 8; h.slice(1).forEach((m, i) => { B.note(EP, at(a) + i * 0.02, d(4.5), m, 0.115, { a: 0.008, d: 1.5, r: 0.3 }); B.note(EP, at(a + 5), d(2.6), m, 0.07, { a: 0.008, d: 1, r: 0.3 }); }); B.note(BASS, at(a), d(3.4), h[0], 0.36, { a: 0.02, d: 1.4 }); B.note(BASS, at(a + 5), d(2.2), h[0] + (h[0] < 40 ? 12 : 0), 0.24, { a: 0.02, d: 1 });
      for (const o of [0, 4.66]) B.hit(D.kick, at(a + o), 0.42); for (const o of [2, 6]) B.hit(D.snare, at(a + o), 0.16); for (let i = 0; i < 8; i++) B.hit(D.hat, at(a + i + (i % 2 ? 0.28 : 0)), i % 2 ? 0.10 : 0.17); });
  },
  fizz(B, at, d, n, c, p, D) {
    for (const { t, l, n: m } of n) if (m) { const len = at(t + l) - at(t); if (p === 'H') B.note(CLAR, at(t), len * 0.9, m, 0.27, { a: 0.02, r: 0.05, vib: 0.005 }); else B.note(VIBE, at(t), len, m, 0.28, { a: 0.003, d: 0.55, r: 0.2 }); }
    c.forEach((h, k) => { const a = k * 8, next = c[(k + 1) % c.length][0], third = h[0] + (h === CHORDS.Gm7 ? 3 : 4), walk = [h[0], third, h[0] + (h[0] > 43 ? -5 : 7), next + (next > h[0] ? -1 : 1)]; walk.forEach((m, i) => B.note(BASS, at(a + i * 2), d(1.7), m, 0.42, { a: 0.008, d: 0.45 }));
      for (let i = 0; i < 4; i++) { B.hit(D.ride, at(a + i * 2), 0.38); if (i % 2) { B.hit(D.ride, at(a + i * 2 + 1), 0.24); B.hit(D.hat, at(a + i * 2), 0.3); } for (const m of h.slice(1)) B.note(PLUCK, at(a + i * 2), d(0.5), m, i % 2 ? 0.07 : 0.045, { a: 0.004, d: 0.1 }); } });
  },
};
export function tune(id, rate) {
  const S = SONGS[id], B = new Band(rate, length(S)), D = kit(rate), seen = new Set(), d = (x) => x * S.eighth; let from = 0;
  for (const p of S.form) { const P = S.parts[p], c = P.ch.split(' ').map((n) => CHORDS[n]), o = from; PLAY[id](B, (x) => (o + x + (S.swing && x % 2 === 1 ? S.swing : 0)) * S.eighth, d, line(P.tune), c, p, D, seen.has(p)); seen.add(p); from += c.length * S.bar; }
  if (id === 'ring') B.echo(d(1.5), 0.28, 2); if (id === 'fog') { B.echo(0.31, 0.3, 3); const r = rnd(5); for (let i = 0; i < 260; i++) B.b[Math.floor(r() * B.b.length)] += (r() - 0.5) * 0.4; } return B.done();
}
