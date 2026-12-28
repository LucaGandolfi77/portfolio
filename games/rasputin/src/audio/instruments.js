/** Instruments that stood in a Russian room around 1910, computed from numbers: plucked strings as a real delay loop, reeds, bow, voices and brass as breathing waves, bells and hammers as partials.
 *  render(name, midi, rate) gives one note as samples; no audio context needed, so a test can listen too. */
const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
const hump = (f, c, w) => Math.exp(-(((f - c) / w) ** 2));
/* pluck: t60 seconds, bright 0..1, pos = where the string is struck, pair = cents between doubled strings, body = [hz, width, gain], trem = strokes a second */
const PLUCK = {
  balalaika: { t60: 1.15, bright: .80, pos: .13, pair: 5, len: 1.0, damp: .34, body: [[430, 90, .5], [980, 220, .7], [2300, 700, .4]] },
  balalaikas: { t60: .8, bright: .72, pos: .15, pair: 5, len: 3.2, damp: .34, trem: 12.5, body: [[430, 90, .5], [980, 220, .7], [2300, 700, .4]] },
  domra: { t60: 1.7, bright: .92, pos: .10, pair: 0, len: 1.4, damp: .22, body: [[520, 110, .5], [1350, 300, .7], [3100, 800, .4]] },
  domras: { t60: 1.0, bright: .85, pos: .11, pair: 0, len: 3.2, damp: .24, trem: 13.5, body: [[520, 110, .5], [1350, 300, .7], [3100, 800, .4]] },
  gitara: { t60: 2.6, bright: .55, pos: .19, pair: 0, len: 2.2, damp: .38, body: [[105, 30, .8], [210, 50, .6], [640, 200, .3]] },
  gusli: { t60: 4.2, bright: .74, pos: .22, pair: 3, len: 3.0, damp: .14, body: [[310, 80, .4], [760, 200, .4]] },
  basso: { t60: 1.5, bright: .42, pos: .16, pair: 0, len: 1.3, damp: .46, body: [[82, 26, 1.1], [165, 50, .8], [420, 150, .3]] },
};
/* wave: amp(h, f) = strength of harmonic h at frequency f; voices = [cents, gain]; vib = [hz, cents, delay] */
const WAVE = {
  bajan: { amp: (h, f) => h ** -.85 * (.55 + 1.1 * hump(f, 1500, 700) + .7 * hump(f, 3000, 900)) * (h % 2 ? 1 : .8), top: 7500, voices: [[-5, 1], [6, .85]], sway: [5.2, .05], air: .012 },
  skripka: { amp: (h, f) => h ** -1 * (.35 + hump(f, 290, 70) + .9 * hump(f, 480, 110) + .8 * hump(f, 950, 350) + 1.0 * hump(f, 2700, 800)), top: 9000, voices: [[0, 1]], vib: [5.7, 17, .16], air: .035 },
  klarnet: { amp: (h) => (h % 2 ? h ** -1.15 : .10 * h ** -.6), top: 6000, voices: [[0, 1]], vib: [5, 4, .3], air: .02 },
  truba: { amp: (h, f) => h ** -.75 * (.4 + hump(f, 1200, 800)), dark: (h) => h ** -2, top: 6500, voices: [[0, 1], [4, .5]], vib: [5.2, 6, .35], air: .008 },
  tuba: { amp: (h) => h ** -1.35, dark: (h) => h ** -2.4, top: 1600, voices: [[0, 1]], air: .01 },
  hor: { amp: (h, f) => h ** -.9 * (.05 + 1.2 * hump(f, 520, 150) + .8 * hump(f, 930, 190) + .35 * hump(f, 2600, 350)), top: 4200, voices: [[-13, .8], [-5, 1], [2, 1], [8, .9], [15, .7]], vib: [5.1, 15, .1], air: .02 },
};
/* struck: partials [ratio, gain, t60] */
const STRUCK = {
  pianino: { len: 2.6, hammer: .10, parts: (f) => Array.from({ length: Math.min(16, Math.floor(9000 / f)) }, (_, i) => { const h = i + 1; return [h * Math.sqrt(1 + .0005 * h * h), h ** -1.25 * Math.abs(Math.sin(Math.PI * h * .12)) * 2.4, 3.4 / (1 + h * .32) * (220 / f) ** .4]; }), pair: 2.2 },
  celesta: { len: 1.8, hammer: .02, parts: () => [[1, 1, 1.9], [4.0, .22, .55], [2.0, .10, .9], [9.2, .06, .12]], pair: 0 },
  kolokol: { len: 4.5, hammer: .05, parts: () => [[.5, .55, 7], [1, .9, 5], [1.19, .6, 3.8], [1.5, .3, 3], [2, .85, 2.6], [2.52, .28, 1.6], [3.01, .30, 1.3], [4.1, .22, .8], [5.4, .14, .45], [6.8, .08, .25]], pair: 3.5 },
};
export const NAMES = [...Object.keys(PLUCK), ...Object.keys(WAVE), ...Object.keys(STRUCK)];
function body(x, sr, list) { if (!list?.length) return x; const y = x.slice(); for (const [f, w, g] of list) { const r = Math.exp(-Math.PI * w / sr), a = 2 * r * Math.cos(TAU * f / sr), b = -r * r, k = (1 - r) * g * 2.2; let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const v = x[i] * k + a * p + b * q; q = p; p = v; y[i] += v; } } return y; }
function pluck(o, f, sr, seed) {
  const n = Math.floor(o.len * sr), out = new Float32Array(n), strings = o.pair ? [2 ** (-o.pair / 2400), 2 ** (o.pair / 2400)] : [1];
  strings.forEach((det, z) => {
    const rnd = rng(seed + z * 977), P = sr / (f * det), s = o.damp, N = Math.floor(P - s - .2), fr = P - s - N, ap = (1 - fr) / (1 + fr), g = 10 ** (-3 / (f * o.t60)), line = new Float32Array(N), burst = Math.max(8, Math.floor(P)), comb = Math.max(1, Math.floor(P * o.pos)); let at = 0, last = 0, x1 = 0, y1 = 0;
    const ex = new Float32Array(n), hit = (t, v) => { const raw = new Float32Array(burst); let lp = 0; for (let i = 0; i < burst; i++) { lp += (rnd() - lp) * o.bright; raw[i] = lp; } for (let i = 0; i < burst + comb && t + i < n; i++) ex[t + i] += v * ((i < burst ? raw[i] : 0) - (i >= comb ? raw[i - comb] : 0) * .9); };
    if (!o.trem) hit(0, 1); else for (let t = 0, i = 0; t < n; i++, t += Math.floor(sr / o.trem * (1 + rnd() * .05))) hit(t, (i % 2 ? .62 : .80) * (1 + rnd() * .10) * Math.min(1, .7 + i * .06));
    for (let i = 0; i < n; i++) { const d = line[at], lo = g * ((1 - s) * d + s * last); last = d; const y = ap * lo + x1 - ap * y1; x1 = lo; y1 = y; const v = y + ex[i]; line[at] = v; at = (at + 1) % N; out[i] += v; }
  }); return body(out, sr, o.body);
}
const TABLE = 2048; const table = (amp, f, top) => { const t = new Float32Array(TABLE + 1); for (let h = 1; h * f < top && h < 60; h++) { const a = amp(h, h * f), ph = h * h * .7; for (let i = 0; i <= TABLE; i++) t[i] += a * Math.sin(TAU * h * i / TABLE + ph); } let m = 0; for (const v of t) m = Math.max(m, Math.abs(v)); return t.map((v) => v / m); };
function wave(o, f, sr, seed) {
  const n = Math.floor(3.4 * sr), out = new Float32Array(n), A = table(o.amp, f, o.top), D = o.dark ? table(o.dark, f, o.top) : null, rnd = rng(seed), [vr, vc, vd] = o.vib || [0, 0, 0]; let lp = 0;
  o.voices.forEach(([cents, gain], z) => { let ph = Math.abs(rnd()) * TABLE; const inc = f * 2 ** (cents / 1200) * TABLE / sr, rate = vr * (1 + z * .037), off = z * 1.7; for (let i = 0; i < n; i++) { const t = i / sr, v = vc ? 1 + vc * 5.8e-4 * Math.min(1, Math.max(0, (t - vd) / .35)) * Math.sin(TAU * rate * t + off) : 1; ph += inc * v; while (ph >= TABLE) ph -= TABLE; const k = ph | 0, q = ph - k; let y = A[k] + (A[k + 1] - A[k]) * q; if (D) { const m = Math.min(1, t / .07) * (.78 + .22 * Math.exp(-t * 2.5)); y = y * m + (D[k] + (D[k + 1] - D[k]) * q) * (1 - m); } out[i] += y * gain; } });
  for (let i = 0; i < n; i++) { const t = i / sr; lp += (rnd() - lp) * .35; out[i] = out[i] * (o.sway ? 1 + o.sway[1] * Math.sin(TAU * o.sway[0] * t) : 1) + lp * o.air * (1 + 3 * Math.exp(-t * 28)); } return out;
}
function struck(o, f, sr, seed) {
  const n = Math.floor(o.len * sr), out = new Float32Array(n), rnd = rng(seed); for (const [r, g, t60] of o.parts(f)) for (const c of o.pair ? [-o.pair / 2, o.pair / 2] : [0]) { const w = TAU * f * r * 2 ** (c / 1200) / sr; if (w > 2.8) continue; const k = 2 * Math.cos(w), e = 10 ** (-3 / (t60 * sr)); let a = 0, b = Math.sin(-w), env = g; for (let i = 0; i < n; i++) { out[i] += a * env; const c2 = k * a - b; b = a; a = c2; env *= e; } }
  let lp = 0; for (let i = 0; i < sr * .03; i++) { lp += (rnd() - lp) * .3; out[i] += lp * o.hammer * 6 * Math.exp(-i / sr * 160); } return out;
}
export function render(name, midi, sr = 32000) {
  const f = hz(midi), seed = 1000 + midi * 31 + name.length * 7, x = PLUCK[name] ? pluck(PLUCK[name], f, sr, seed) : WAVE[name] ? wave(WAVE[name], f, sr, seed) : struck(STRUCK[name], f, sr, seed);
  let m = 0, dc = 0; for (const v of x) dc += v; dc /= x.length; for (let i = 0; i < x.length; i++) { x[i] -= dc; m = Math.max(m, Math.abs(x[i])); } const e = Math.floor(sr * .02), a = Math.floor(sr * .0008); for (let i = 0; i < x.length; i++) x[i] = x[i] / m * Math.min(1, i / a, (x.length - i) / e); return x;
}
/** wood, skin and jingles: one short sound each, no pitch */
export const HITS = ['lozhki', 'treshotka', 'buben', 'malyj', 'bolshoj'];
export function strike(name, sr = 32000) {
  const len = { lozhki: .10, treshotka: .22, buben: .30, malyj: .22, bolshoj: .7 }[name], n = Math.floor(len * sr), x = new Float32Array(n), rnd = rng(4242 + name.length); const ping = (t0, f, t60, g) => { const s = Math.floor(t0 * sr); for (let i = s; i < n; i++) { const t = (i - s) / sr; x[i] += g * Math.sin(TAU * f * t) * 10 ** (-3 * t / t60); } }, noise = (t0, t60, g, lo, hi) => { let a = 0, b = 0; for (let i = Math.floor(t0 * sr); i < n; i++) { const v = rnd(); a += (v - a) * hi; b += (a - b) * lo; x[i] += g * (a - b) * 10 ** (-3 * (i / sr - t0) / t60); } };
  if (name === 'lozhki') { ping(0, 1180, .05, .8); ping(0, 2350, .035, .6); ping(.002, 3720, .02, .3); noise(0, .012, .5, .3, .9); }
  if (name === 'treshotka') for (let k = 0; k < 7; k++) { const t = k * .022; ping(t, 1500 + (k % 3) * 210, .028, .5 + .05 * k); noise(t, .010, .4, .4, .9); }
  if (name === 'buben') { for (const [f, g] of [[5200, .22], [6900, .2], [8300, .16], [9700, .1]]) for (const t of [0, .017, .039]) ping(t, f, .16, g); noise(0, .14, .5, .6, .95); ping(0, 240, .08, .5); }
  if (name === 'malyj') { noise(0, .17, .9, .25, .8); ping(0, 196, .10, .6); ping(0, 331, .06, .3); }
  if (name === 'bolshoj') { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (48 + 62 * Math.exp(-t * 32)) / sr; x[i] += Math.sin(p) * 10 ** (-3 * t / .62); } noise(0, .025, .4, .05, .3); }
  let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) x[i] = x[i] / m * Math.min(1, (n - i) / (sr * .01)); return x;
}
