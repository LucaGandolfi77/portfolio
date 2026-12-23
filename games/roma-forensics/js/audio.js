/* Original score and effects, synthesised in the browser: harpsichord, vibraphone, double bass, brushes, a whistle.
   Progressions and tunes are written here, not taken from any existing piece. Starts only after a tap. */
const hz = (m) => 440 * 2 ** ((m - 69) / 12), N = null;
/* bars: [bass root, chord intervals]; tune: beats of [midi|null, length in eighths] */
const THEMES = {
  title: { bpm: 92, bars: [[45, [0, 3, 7, 10]], [41, [0, 4, 7, 11]], [38, [0, 3, 7, 10]], [40, [0, 4, 7, 10]]], tune: [[76, 3], [72, 1], [74, 2], [71, 2], [72, 3], [69, 1], [67, 4], [65, 3], [69, 1], [72, 2], [76, 2], [74, 3], [71, 1], [68, 4]], lead: 'whistle', harp: 'arp' },
  cuma: { bpm: 100, bars: [[38, [0, 3, 7, 10]], [43, [0, 4, 7, 10]], [36, [0, 4, 7, 11]], [41, [0, 4, 7, 9]], [34, [0, 4, 7, 11]], [40, [0, 3, 6, 10]], [45, [0, 4, 7, 10]], [38, [0, 3, 7, 9]]], tune: [[N, 2], [69, 1], [70, 1], [69, 2], [65, 2], [N, 2], [67, 1], [69, 1], [71, 3], [N, 1], [N, 2], [72, 1], [71, 1], [67, 2], [64, 2], [69, 4], [N, 4]], lead: 'vibe', harp: 'offbeat' },
  sarta: { bpm: 84, bars: [[43, [0, 3, 7, 10]], [39, [0, 4, 7, 11]], [36, [0, 3, 7, 10]], [38, [0, 4, 7, 10]], [43, [0, 3, 7, 11]], [41, [0, 4, 7, 9]], [39, [0, 4, 7, 11]], [38, [0, 4, 7, 10]]], tune: [[74, 3], [73, 1], [74, 2], [70, 2], [75, 3], [74, 1], [70, 4], [72, 2], [75, 2], [79, 3], [78, 1], [74, 8]], lead: 'vibe', harp: 'waltzish' },
  west: { bpm: 76, bars: [[40, [0, 3, 7]], [40, [0, 3, 7, 10]], [36, [0, 4, 7]], [38, [0, 4, 7]], [40, [0, 3, 7]], [45, [0, 3, 7]], [35, [0, 4, 7, 10]], [40, [0, 3, 7]]], tune: [[N, 2], [71, 1], [76, 5], [N, 2], [74, 1], [71, 5], [N, 2], [67, 1], [72, 3], [71, 2], [69, 8]], lead: 'whistle', harp: 'gallop' },
  lumi: { bpm: 66, bars: [[45, [0, 3, 7, 11]], [45, [0, 3, 7, 10]], [41, [0, 4, 7, 11]], [40, [0, 4, 7, 10]], [38, [0, 3, 7, 10]], [36, [0, 4, 7, 11]], [35, [0, 3, 6, 10]], [40, [0, 4, 8, 10]]], tune: [[76, 4], [72, 2], [71, 2], [72, 6], [N, 2], [69, 4], [72, 2], [76, 2], [80, 6], [N, 2]], lead: 'glass', harp: 'arp' },
  replay: { bpm: 112, bars: [[38, [0, 3, 7]], [38, [0, 3, 8]], [38, [0, 3, 9]], [38, [0, 3, 8]]], tune: [], lead: 'vibe', harp: 'tense' }
};
export function createAudio() {
  let ac = null, out, mus, fx, rev, timer = 0, th = null, step = 0, next = 0, tuneAt = [], noise, vol = { music: .6, sfx: .8 }, lastWalk = 0;
  function ensure() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false; try { ac = new AC(); } catch { return false; }
      out = ac.createDynamicsCompressor(); out.threshold.value = -14; const lift = ac.createGain(); lift.gain.value = 1.9; const soft = ac.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, y = Math.abs(x); curve[i] = Math.sign(x) * (y < .6 ? y : .6 + .35 * Math.tanh((y - .6) / .35)); } soft.curve = curve; const half = ac.createGain(); half.gain.value = .5; out.connect(lift); lift.connect(half); half.connect(soft); soft.connect(ac.destination); mus = ac.createGain(); fx = ac.createGain(); mus.connect(out); fx.connect(out);
      const len = ac.sampleRate * 1.6 | 0, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; } rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .22; rev.connect(rg); rg.connect(mus);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; volumes(vol);
    }
    if (ac.state !== 'running') ac.resume?.().catch(() => {}); return true;
  }
  function volumes(v) { vol = { ...vol, ...v }; if (mus) { mus.gain.setTargetAtTime(vol.music * .55, ac.currentTime, .08); fx.gain.setTargetAtTime(vol.sfx * .8, ac.currentTime, .05); } }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function tone(type, f, t, a, p, d, bus, { cut = 0, q = .7, to = 0, wet = 0, det = 0 } = {}) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d); o.detune.value = det; env(g, t, a, p, d); let n = o; if (cut) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; b.Q.value = q; o.connect(b); n = b; } n.connect(g); g.connect(bus); if (wet) g.connect(rev); o.start(t); o.stop(t + a + d + .05); return o; }
  function hiss(t, p, d, type, f, bus, q = 1, a = .002, to = 0) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; env(g, t, a, p, d); s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random() * .4, d + .1); }
  const harp = (m, t, p = .05) => { tone('sawtooth', hz(m), t, .002, p, .5, mus, { cut: 3600, wet: 1 }); tone('square', hz(m + 12), t, .002, p * .35, .22, mus, { cut: 5200 }); };
  const bass = (m, t, d) => { tone('triangle', hz(m), t, .008, .3, d, mus, { cut: 520 }); tone('sine', hz(m), t, .008, .2, d * .8, mus); };
  const LEAD = {
    vibe: (m, t, d) => { const o = tone('sine', hz(m), t, .005, .13, d + .7, mus, { wet: 1 }); tone('sine', hz(m) * 4, t, .003, .03, .25, mus); const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 5.2; g.gain.value = 7; l.connect(g); g.connect(o.detune); l.start(t); l.stop(t + d + .8); },
    whistle: (m, t, d) => { const o = tone('sine', hz(m + 12) * .985, t, .06, .055, Math.max(.2, d), mus, { wet: 1 }); o.frequency.exponentialRampToValueAtTime(hz(m + 12), t + .09); const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(24, t + d); l.connect(g); g.connect(o.detune); l.start(t); l.stop(t + d + .3); hiss(t, .008, d, 'bandpass', hz(m + 12), mus, 8, .05); },
    glass: (m, t, d) => { tone('sine', hz(m + 12), t, .12, .07, d + 1, mus, { wet: 1 }); tone('sine', hz(m + 12) * 1.004, t, .15, .05, d + 1, mus, { wet: 1 }); }
  };
  function tick() {
    if (!th || !ac || ac.state !== 'running') return; const e = 30 / th.bpm;
    if (next < ac.currentTime - .2) next = ac.currentTime + .06;
    while (next < ac.currentTime + .28) {
      const s = step % 8, bar = Math.floor(step / 8) % th.bars.length, [root, ch] = th.bars[bar], [nr] = th.bars[(bar + 1) % th.bars.length], t = next + (s % 2 ? e * .12 : 0), C = ch.map((x) => root + 24 + x);
      if (th.harp !== 'gallop' && th.harp !== 'tense') { if (s === 0) bass(root, t, e * 2.4); if (s === 4) bass(root + 7, t, e * 1.8); if (s === 7) bass(nr + (nr > root ? -1 : 1), t, e); } else if ([0, 3, 4, 7].includes(s)) bass(root + (s === 4 ? 7 : 0), t, e * 1.2);
      if (th.harp === 'arp') harp(C[[0, 1, 2, 3, 2, 1, 3, 2][s] % C.length], t, .036); if (th.harp === 'offbeat' && [2, 5, 6].includes(s)) C.forEach((m) => harp(m, t, .026)); if (th.harp === 'waltzish' && [2, 3, 6].includes(s)) C.slice(1).forEach((m) => harp(m, t, .026)); if (th.harp === 'gallop' && [0, 2, 3, 4, 6, 7].includes(s)) harp(C[s % C.length], t, .03); if (th.harp === 'tense') harp(C[s % C.length] + (s > 5 ? 12 : 0), t, .034);
      hiss(t, s % 4 === 2 ? .028 : .012, .09, 'highpass', 6500, mus); if (s === 4) hiss(t, .02, .2, 'bandpass', 1800, mus, .6);
      const loop = Math.floor(step / (8 * th.bars.length)) % 2 === 0 || th === THEMES.title; if (loop) for (const [at, m, d] of tuneAt) if (at === step % (8 * th.bars.length)) LEAD[th.lead](m, t, d * e * .9);
      next += e; step++;
    }
  }
  function music(id) { const n = THEMES[id] || null; if (n === th) return; th = n; step = 0; tuneAt = []; if (n) { let at = 0; const L = 8 * n.bars.length; const len = n.tune.reduce((a, x) => a + x[1], 0) || 1; for (let r = 0; r * len < L; r++) for (const [m, d] of n.tune) { if (at < L && m != null) tuneAt.push([at, m, d]); at += d; } } next = ac ? ac.currentTime + .1 : 0; clearInterval(timer); if (n) timer = setInterval(tick, 90); }
  const SFX = {
    tap: (t) => tone('triangle', 520, t, .002, .09, .06, fx), tick: (t) => hiss(t, .1, .03, 'bandpass', 2600, fx, 3), paper: (t) => { hiss(t, .16, .16, 'highpass', 2600, fx, .5, .03); hiss(t + .1, .1, .12, 'highpass', 3600, fx, .5, .02); },
    photo: (t) => { hiss(t, .2, .05, 'bandpass', 2200, fx, 1); hiss(t + .07, .16, .05, 'bandpass', 1500, fx, 1); }, find: (t) => { [76, 81].forEach((m, i) => tone('sine', hz(m), t + i * .09, .004, .11, .5, fx, { wet: 1 })); },
    stamp: (t) => { tone('sine', 120, t, .002, .5, .16, fx, { to: 50 }); hiss(t, .3, .07, 'lowpass', 900, fx); }, lamp: (t) => { hiss(t, .3, .03, 'bandpass', 900, fx, 2); tone('sawtooth', 100, t + .03, .02, .05, .5, fx, { cut: 420 }); }, drop: (t) => tone('sine', 900, t, .003, .16, .12, fx, { to: 1500 }), chalk: (t) => hiss(t, .15, .1, 'bandpass', 4200, fx, 2, .02),
    reel: (t) => { for (let i = 0; i < 9; i++) hiss(t + i * .045, .09, .02, 'bandpass', 1900 + (i % 2) * 600, fx, 4); }, ok: (t) => [69, 73, 76, 81].forEach((m, i) => tone('sine', hz(m), t + i * .07, .004, .12, .7, fx, { wet: 1 })), no: (t) => { tone('sawtooth', 160, t, .01, .13, .3, fx, { cut: 700, to: 110 }); },
    stop: (t) => { hiss(t, .5, .05, 'bandpass', 1200, fx, 1); tone('square', 220, t, .002, .16, .12, fx, { cut: 1600 }); [50, 56, 62].forEach((m) => tone('sawtooth', hz(m), t + .04, .01, .07, 1, fx, { cut: 1800, wet: 1 })); }, clap: (t) => { hiss(t, .8, .04, 'bandpass', 1500, fx, .8); hiss(t + .012, .5, .06, 'bandpass', 900, fx, .8); }, crack: (t) => { hiss(t, .6, .06, 'bandpass', 700, fx, 1); hiss(t + .08, .5, .1, 'bandpass', 450, fx, 1); tone('sine', 90, t + .5, .004, .5, .2, fx, { to: 45 }); },
    click: (t) => { hiss(t, .4, .02, 'highpass', 3000, fx); tone('triangle', 2100, t + .015, .002, .1, .12, fx, { to: 1500 }); }, shatter: (t) => { hiss(t, .5, .12, 'highpass', 3200, fx); for (let i = 0; i < 9; i++) tone('sine', 1800 + Math.random() * 3600, t + .03 + Math.random() * .3, .001, .06, .2, fx); }, fire: (t) => { hiss(t, .35, 1.8, 'lowpass', 700, fx, .5, .5); for (let i = 0; i < 14; i++) hiss(t + .2 + Math.random() * 1.6, .25, .02, 'bandpass', 1000 + Math.random() * 2500, fx, 3); },
    blank: (t) => { hiss(t, .5, .16, 'lowpass', 2200, fx, .6); tone('sine', 130, t, .002, .4, .16, fx, { to: 50 }); hiss(t + .34, .14, .22, 'lowpass', 900, fx, .6, .03); hiss(t + .62, .06, .22, 'lowpass', 700, fx, .6, .03); }, live: (t) => { hiss(t, .8, .045, 'highpass', 1400, fx, .6); tone('square', 420, t, .001, .2, .04, fx, { to: 90 }); }, burn: (t) => { hiss(t, .3, .7, 'bandpass', 700, fx, .7, .05, 200); [57, 56, 53].forEach((m, i) => tone('sawtooth', hz(m), t + i * .22, .02, .09, .5, fx, { cut: 900 })); }, step: (t) => hiss(t, .1, .05, 'lowpass', 500, fx)
  };
  return {
    unlock: ensure, volumes, music, sfx(n) { if (vol.sfx <= 0 || !ensure() || !SFX[n]) return; SFX[n](ac.currentTime + .005); }, pause() { ac?.suspend?.().catch?.(() => {}); }, resume() { if (ac) ac.resume?.().catch?.(() => {}); }, get state() { return ac?.state || 'none'; }, themes: Object.keys(THEMES)
  };
}
