/* Original music, composed as it plays: each hour has a mode, a pulse, a drone and its own players
   (harp, reed flute, lyre, choir, bells, frame drums). Calm, danger and boss layers fade with what
   happens. No recordings, no samples: strings are plucked in a buffer, the rest is synthesised. */
const M = { hijaz: [0, 1, 4, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], penta: [0, 3, 5, 7, 10], whole: [0, 2, 4, 6, 8, 10], kurd: [0, 1, 3, 5, 7, 8, 11], major: [0, 2, 4, 5, 7, 9, 11] };
/* root in Hz; bpm; drums pattern in sixteenths: D dum, t tek, k ka, . rest */
export const SCORES = {
  title: { root: 73.4, mode: 'hijaz', bpm: 56, lead: 'ney', pluck: 'harp', density: 0.42, pad: 0.5, drum: '', space: 0.6 },
  shore: { root: 73.4, mode: 'hijaz', bpm: 66, lead: 'ney', pluck: 'harp', density: 0.4, pad: 0.45, drum: 'D...t...D.t.t...', space: 0.5 },
  isfet: { root: 65.4, mode: 'phryg', bpm: 84, lead: 'ney', pluck: 'lyre', density: 0.35, pad: 0.55, drum: 'D..tD.t.D..tk.t.', space: 0.55 },
  wernes: { root: 82.4, mode: 'penta', bpm: 62, lead: 'bell', pluck: 'harp', density: 0.55, pad: 0.4, drum: 'D.....t.D...t...', space: 0.7 },
  sobek: { root: 61.7, mode: 'kurd', bpm: 72, lead: 'ney', pluck: 'lyre', density: 0.3, pad: 0.6, drum: 'D...D.t.D...k.t.', space: 0.75 },
  rosetau: { root: 55, mode: 'phryg', bpm: 54, lead: 'choir', pluck: 'lyre', density: 0.2, pad: 0.7, drum: 'D.......D.....t.', space: 0.8 },
  workshop: { root: 69.3, mode: 'dorian', bpm: 96, lead: 'lyre', pluck: 'lyre', density: 0.5, pad: 0.35, drum: 'D.t.D.t.D.tkD.t.', space: 0.35, anvil: true },
  pyramid: { root: 58.3, mode: 'whole', bpm: 50, lead: 'bell', pluck: 'harp', density: 0.28, pad: 0.6, drum: '', space: 0.9 },
  thoth: { root: 87.3, mode: 'lydian', bpm: 70, lead: 'bell', pluck: 'harp', density: 0.6, pad: 0.5, drum: 'D...t.t.D...t...', space: 0.8 },
  truths: { root: 77.8, mode: 'major', bpm: 58, lead: 'choir', pluck: 'harp', density: 0.45, pad: 0.7, drum: '', space: 0.85 },
  fire: { root: 61.7, mode: 'hijaz', bpm: 104, lead: 'ney', pluck: 'lyre', density: 0.35, pad: 0.6, drum: 'D.tkD.t.DDtkD.tk', space: 0.4 },
  apep: { root: 49, mode: 'kurd', bpm: 92, lead: 'choir', pluck: 'lyre', density: 0.25, pad: 0.8, drum: 'D..kD..kD.t.D.tk', space: 0.7 },
  scales: { root: 73.4, mode: 'lydian', bpm: 60, lead: 'choir', pluck: 'harp', density: 0.55, pad: 0.7, drum: '', space: 0.8 },
};
const COMBAT = 'D.tkD.t.D.tkDtt.', BOSS = 'DDtkD.tkDDtkDttk';

export function createMusic(ctx, out) {
  const master = ctx.createGain(); master.gain.value = 0; master.connect(out);
  const bus = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver();
  { const n = ctx.sampleRate * 2.6 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const e = Math.pow(1 - i / n, 2.6); lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * i / n); d[i] = lp * e; } } conv.buffer = b; }
  bus.connect(master); bus.connect(wet); wet.connect(conv); conv.connect(master);
  const layer = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(bus); return g; };
  const L = { pad: layer(0.5), pluck: layer(0.8), lead: layer(0.7), drum: layer(0), fight: layer(0), boss: layer(0) };

  /* plucked strings, computed once per pitch */
  const strings = new Map();
  function string(f, bright) {
    const key = `${Math.round(f)}|${bright}`; if (strings.has(key)) return strings.get(key);
    const sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / f)), len = sr * 1.9 | 0, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N);
    let lp = 0; for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; r[i] = lp * 1.6; }
    const damp = 0.4985 - f / 90000; for (let i = 0; i < len; i++) { const j = i % N, k = (j + 1) % N; d[i] = r[j]; r[j] = (r[j] + r[k]) * damp; }
    if (strings.size > 90) strings.clear();
    strings.set(key, b); return b;
  }
  function pluck(f, t, v, kind, to) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = string(f, kind === 'harp' ? 0.35 : 0.8); g.gain.setValueAtTime(v * (kind === 'harp' ? 0.9 : 0.6), t); s.connect(g).connect(to); s.start(t); }
  const noise = (() => { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const env = (g, t, a, v, h, r) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + h); g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + r); };
  function ney(f, t, d, v, to) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.12); o2.frequency.value = f * 2.002; const g2 = ctx.createGain(); g2.gain.value = 0.16; vib.frequency.value = 5.1; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.011, t + d * 0.6); vib.connect(vg); vg.connect(o.frequency); n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3; ng.gain.value = 0.35; env(g, t, 0.09, v, d * 0.75, 0.35); o.connect(g); o2.connect(g2).connect(g); n.connect(nf).connect(ng).connect(g); g.connect(to); for (const q of [o, o2, n, vib]) { q.start(t); q.stop(t + d + 0.6); } }
  function choir(f, t, d, v, to) { const g = ctx.createGain(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), m = ctx.createGain(); a.type = b.type = 'bandpass'; a.frequency.value = 620; b.frequency.value = 1080; a.Q.value = 5; b.Q.value = 7; env(g, t, 0.5, v * 1.5, d * 0.6, 0.9); for (const k of [-7, 0, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = k; o.connect(m); o.start(t); o.stop(t + d + 1.6); } m.gain.value = 0.3; m.connect(a).connect(g); m.connect(b).connect(g); g.connect(to); }
  function bell(f, t, v, to) { for (const [r, a, l] of [[1, 1, 2.2], [2.76, 0.4, 1.1], [5.4, 0.16, 0.5]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(v * a * 0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(g).connect(to); o.start(t); o.stop(t + l + 0.05); } }
  function drum(k, t, v, to) {
    if (k === 'D') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(54, t + 0.16); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38); o.connect(g).connect(to); o.start(t); o.stop(t + 0.4); }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; f.type = 'bandpass'; f.frequency.value = k === 'D' ? 420 : k === 't' ? 2300 : 3400; f.Q.value = 1.2; g.gain.setValueAtTime(v * (k === 'D' ? 0.35 : k === 't' ? 0.5 : 0.3), t); g.gain.exponentialRampToValueAtTime(0.001, t + (k === 'D' ? 0.09 : 0.06)); n.connect(f).connect(g).connect(to); n.start(t, Math.random() * 0.8); n.stop(t + 0.12);
  }
  /* drone: two detuned pairs that breathe */
  let drones = [];
  function drone(S) {
    for (const d of drones) { d.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.5); d.o.forEach(o => o.stop(ctx.currentTime + 2.8)); }
    drones = [1, 1.4983, 2].map((r, i) => { const g = ctx.createGain(), f = ctx.createBiquadFilter(), o = [-4, 5].map(c => { const q = ctx.createOscillator(); q.type = i === 2 ? 'triangle' : 'sawtooth'; q.frequency.value = S.root * r; q.detune.value = c; q.connect(f); q.start(); return q; }); f.type = 'lowpass'; f.frequency.value = 230 + i * 130; f.Q.value = 1; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05 + i * 0.03; lg.gain.value = 90; lfo.connect(lg).connect(f.frequency); lfo.start(); o.push(lfo); g.gain.value = 0; g.gain.linearRampToValueAtTime([0.10, 0.045, 0.03][i], ctx.currentTime + 3); f.connect(g).connect(L.pad); return { g, o }; });
  }

  let S = null, id = '', step = 0, next = 0, phrase = [], deg = 7, mood = 0, alive = false;
  const hz = d => { const m = M[S.mode], o = Math.floor(d / m.length); return S.root * Math.pow(2, o + m[((d % m.length) + m.length) % m.length] / 12); };
  const ri = n => Math.floor(Math.random() * n);
  /* a short tune is invented, repeated, varied, then replaced */
  function invent() { const n = 4 + ri(4), base = S.mode === 'penta' || S.mode === 'whole' ? 10 : 14; let d = base + ri(4); phrase = []; let at = 0; for (let i = 0; i < n; i++) { const len = [2, 2, 3, 4, 4, 6][ri(6)]; phrase.push({ at, d, len }); at += len; d += [-2, -1, -1, 1, 1, 2, -3][ri(7)]; if (d > base + 7) d -= 3; if (d < base - 4) d += 3; } phrase[n - 1].d = base; phrase.used = 0; }
  function tick(s, t, six) {
    const bar = s % 16, bars = Math.floor(s / 16), long = bars % 8;
    /* harp or lyre figure */
    if (bar % 2 === 0 && Math.random() < S.density * (bar % 8 === 0 ? 1.6 : 0.8)) { deg += [-2, -1, 1, 2, 3, -3][ri(6)]; const lo = S.mode === 'penta' ? 5 : 7; if (deg < lo) deg += 4; if (deg > lo * 3) deg -= 5; pluck(hz(deg), t + Math.random() * 0.012, 0.34 + Math.random() * 0.2, S.pluck, L.pluck); if (bar % 8 === 0 && Math.random() < 0.5) pluck(hz(deg - (S.mode === 'penta' ? 3 : 4)), t + 0.03, 0.25, S.pluck, L.pluck); }
    if (bar === 0) pluck(S.root * 2, t, 0.42, S.pluck, L.pluck);
    /* tune: two bars on, two bars of rest */
    if (bar === 0 && long % 4 === 0 && (!phrase.length || phrase.used > 2 + ri(2))) invent();
    if (long % 4 < 2 && phrase.length) { const pos = (long % 4) * 16 + bar; for (const n of phrase) if (n.at * 1 === pos / 1) { const d = n.d + (phrase.used > 1 && Math.random() < 0.3 ? 1 : 0), f = hz(d), l = n.len * six; if (S.lead === 'ney') ney(f, t, l * 1.05, 0.16, L.lead); else if (S.lead === 'choir') choir(f / 2, t, l * 1.8, 0.2, L.lead); else if (S.lead === 'bell') bell(f, t, 0.13, L.lead); else pluck(f, t, 0.5, 'lyre', L.lead); } if (pos === 30) phrase.used++; }
    const D = S.drum[bar]; if (D && D !== '.') drum(D, t, 0.42, L.drum);
    if (S.anvil && (bar === 4 || bar === 12 || (bar === 14 && long % 2))) bell(1180 + (bar === 14 ? 200 : 0), t, 0.05, L.drum);
    if (mood > 0) { const c = COMBAT[bar]; if (c !== '.') drum(c, t, 0.6, L.fight); if (bar % 4 === 0) pluck(hz([0, 0, 1, 0, 4, 3, 1, 0][Math.floor(s / 4) % 8]) * 2, t, 0.5, 'lyre', L.fight); }
    if (mood > 1) { const c = BOSS[bar]; if (c !== '.') drum(c, t, 0.7, L.boss); if (bar % 2 === 0) pluck(hz([0, 0, 1, 0, 3, 1, 4, 3][(s / 2) % 8 | 0]), t, 0.7, 'lyre', L.boss); if (bar === 0) choir(hz([7, 8, 7, 5][bars % 4]), t, 16 * six * 0.8, 0.26, L.boss); }
  }
  const to = (g, v, s = 1.2) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, s / 3); };
  return {
    get id() { return id; }, get mood() { return mood; },
    play(name) { if (id === name) return; id = name; S = SCORES[name] || SCORES.shore; step = 0; next = ctx.currentTime + 0.15; phrase = []; deg = 9; drone(S); wet.gain.setTargetAtTime(S.space * 0.8, ctx.currentTime, 1); to(L.pad, S.pad * 1.1, 2); alive = true; this.setMood(mood, true); },
    setMood(m, force) { if (m === mood && !force) return; mood = m; to(L.drum, m ? 0.15 : 0.5); to(L.fight, m >= 1 ? 0.55 : 0, m ? 0.6 : 3); to(L.boss, m >= 2 ? 0.5 : 0, m > 1 ? 0.6 : 3); to(L.lead, m ? 0.4 : 0.75); to(L.pluck, m ? 0.4 : 0.8); },
    volume(v) { master.gain.setTargetAtTime(v * 0.75, ctx.currentTime, 0.15); },
    duck(s = 1.6) { const g = bus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.25, t, 0.05); g.setTargetAtTime(1, t + s, 0.6); },
    stop() { alive = false; },
    update() { if (!alive || ctx.state !== 'running') return; const six = 60 / (S.bpm * (mood > 1 ? 1.12 : 1)) / 4; if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05; while (next < ctx.currentTime + 0.22) { tick(step++, next, six); next += six; } },
  };
}
