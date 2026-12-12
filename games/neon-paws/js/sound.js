/* Neon Paws sound: everything is synthesised with Web Audio (nothing is downloaded) and tuned to feel warm and soft:
   sine and triangle voices, music-box / bell / kalimba plucks, a gentle reverb and a slow generative lullaby per chapter (js/score.js).
   The effects are small musical gestures (pentatonic chimes, a little "mew", soft pitter-patter) so nothing is ever harsh. */
import { pickMeow } from './meows.js';
import { barEvents, beatSeconds, mtof, MOODS } from './score.js';

let ctx = null, master = null, sfx = null, mus = null, verbIn = null, noiseBuf = null, volume = 0.8, musicVol = 0.7, analyser = null;
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    master.connect(comp); comp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master); mus = ctx.createGain(); mus.gain.value = 0.55 * musicVol; mus.connect(master);
    // a warm, short reverb made of decaying noise (stereo), shared by everything
    const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, 2.6); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.5; verbIn = ctx.createGain(); verbIn.connect(conv); conv.connect(rg); rg.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  return ctx;
}
export function unlock() { ensure(); }
/** Optional sound captions: main.js registers a callback that receives a short key (meow, skitter, ...). */
let capFn = null; const cap = (k) => { if (capFn) capFn(k); };
export const onCaption = (f) => { capFn = f; };
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; }
export function setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, v)); if (mus) mus.gain.setTargetAtTime(0.55 * musicVol, ctx.currentTime, 0.1); }
/** Peak level of everything we play, 0..1 (for tests and the dev overlay). */
export function meter() { if (!ctx) return 0; if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 1024; master.connect(analyser); } const a = new Float32Array(1024); analyser.getFloatTimeDomainData(a); let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); return m; }

/* ------------------------------------------------------------ building blocks */
/** One enveloped oscillator. o: f (Hz), t, dur, type, vol, atk, slide (end Hz), rv (reverb send 0..1), dest, detune, pan, lp (lowpass Hz) */
function voice(o) {
  const c = ctx, t = o.t ?? c.currentTime, atk = o.atk ?? 0.006, dur = Math.max(0.03, o.dur ?? 0.3), osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur * (o.slideT ?? 0.8)); if (o.detune) osc.detune.value = o.detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol ?? 0.1, t + atk); if (o.hold) g.gain.setValueAtTime(o.vol ?? 0.1, t + atk + o.hold); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g; osc.connect(g);
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); out = f; }
  if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; out.connect(p); out = p; }
  out.connect(o.dest || sfx); if (o.rv) { const s = c.createGain(); s.gain.value = o.rv; out.connect(s); s.connect(verbIn); }
  osc.start(t); osc.stop(t + dur + 0.05); return osc;
}
/** A burst of filtered noise (taps, breath, dust, shakers). */
function noise(o) {
  const c = ctx, t = o.t ?? c.currentTime, dur = o.dur ?? 0.06, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q ?? 0.8;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol ?? 0.05, t + (o.atk ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(o.dest || sfx); if (o.rv) { const r = c.createGain(); r.gain.value = o.rv; g.connect(r); r.connect(verbIn); }
  s.start(t, Math.random() * 0.5, dur + 0.02);
}
/* soft instruments (f in Hz, vel 0..1) */
const INST = {
  box(f, t, vel, dest) { voice({ f, t, dur: 1.5, vol: 0.2 * vel, dest, rv: 0.55, atk: 0.003 }); voice({ f: f * 2, t, dur: 0.5, vol: 0.07 * vel, dest, rv: 0.4, atk: 0.002 }); voice({ f: f * 4.01, t, dur: 0.16, vol: 0.025 * vel, dest, atk: 0.001 }); },
  bell(f, t, vel, dest) { [[1, 1, 2.4], [2.76, 0.28, 1.2], [5.4, 0.1, 0.6]].forEach(([r, a, d]) => voice({ f: f * r, t, dur: d, vol: 0.13 * vel * a, dest, rv: 0.7, atk: 0.004 })); },
  kalimba(f, t, vel, dest) { voice({ f, t, dur: 0.95, vol: 0.2 * vel, type: 'triangle', dest, rv: 0.3, atk: 0.002, lp: 3200 }); voice({ f: f * 5.4, t, dur: 0.07, vol: 0.03 * vel, dest, atk: 0.001 }); },
  pad(f, t, dur, vel, dest) { for (const d of [-6, 6]) voice({ f, t, dur: dur + 1.4, hold: Math.max(0, dur - 1.0), vol: 0.05 * vel, type: 'triangle', detune: d, atk: 1.0, lp: 720, dest, rv: 0.5 }); },
  bass(f, t, dur, vel, dest) { voice({ f, t, dur: Math.max(0.5, dur) + 0.3, vol: 0.2 * vel, dest, atk: 0.012, rv: 0.1 }); voice({ f: f * 2, t, dur: 0.3, vol: 0.04 * vel, type: 'triangle', dest, atk: 0.01 }); },
  arp(f, t, vel, dest) { voice({ f, t, dur: 0.7, vol: 0.12 * vel, type: 'triangle', dest, rv: 0.55, atk: 0.004, lp: 2600 }); },
};

/* ------------------------------------------------------------ the lullaby */
let session = null;
const sky = { night: 0, rain: 0 };                          // how the music is coloured by the hour and the weather
const skyCutoff = () => 16000 - 9500 * sky.night - 4500 * sky.rain;
const AMBIENCE = { rooftop: { f: 520, g: 0.016, lfo: 0.06 }, alley: { f: 380, g: 0.012, lfo: 0.05 }, market: { f: 700, g: 0.014, lfo: 0.2, q: 0.5 }, undercroft: { f: 260, g: 0.012, lfo: 0.04 }, tower: { f: 900, g: 0.022, lfo: 0.09 }, sky: { f: 640, g: 0.012, lfo: 0.05 } };
function schedule(s, t0) {
  const spb = s.spb * (1 + 0.14 * sky.night + 0.1 * sky.rain), evs = barEvents(s.mood, s.bar), M = MOODS[s.mood];
  for (const e of evs) {
    const t = t0 + e.t * spb, f = mtof(e.midi), dur = e.dur * spb;
    if (e.kind === 'pad') INST.pad(f, t, dur, e.vel, s.bus);
    else if (e.kind === 'bass') INST.bass(f, t, dur, e.vel, s.bus);
    else if (e.kind === 'lead') INST[M.lead](f, t, e.vel, s.bus);
    else if (e.kind === 'arp') INST.arp(f, t, e.vel, s.bus);
    else if (e.kind === 'shake') noise({ t, f: 7000, q: 1.2, dur: 0.05, vol: 0.022 * e.vel, type: 'highpass', dest: s.bus });
    else if (e.kind === 'tick') voice({ f: 1700, t, dur: 0.05, vol: 0.03, type: 'triangle', dest: s.bus, atk: 0.001 });
  }
  if (sky.night > 0.4 && s.mood !== 'undercroft' && Math.random() < 0.5 * sky.night) INST.bell(mtof([84, 88, 91, 93, 96][Math.floor(Math.random() * 5)]), t0 + (0.5 + Math.random() * 3) * spb, 0.3, s.bus);   // a star twinkles
  if (s.mood === 'undercroft' && Math.random() < 0.7) { const n = [76, 79, 81, 83, 86][Math.floor(Math.random() * 5)]; INST.bell(mtof(n + 12), t0 + (0.5 + Math.random() * 3) * spb, 0.4, s.bus); }   // a glowing-mushroom plink
}
function pump(s) {
  if (s.stopped || !ctx) return;
  if (s.next < ctx.currentTime - 0.2) s.next = ctx.currentTime + 0.1;
  while (s.next < ctx.currentTime + 0.8) { schedule(s, s.next); s.next += 4 * s.spb; s.bar++; }
}
function startMusic(mood) {
  const c = ctx, M = MOODS[mood]; if (!M) return null;
  const bus = c.createGain(); bus.gain.value = 0.0001; bus.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = skyCutoff(); lp.Q.value = 0.4; bus.connect(lp); lp.connect(mus);   // night and rain soften the music
  const s = { mood, bus, lp, bar: 0, next: c.currentTime + 0.25, spb: beatSeconds(mood), stopped: false, nodes: [] };
  const A = AMBIENCE[mood]; if (A) {                                                    // a soft breath of air under the music
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); src.buffer = noiseBuf; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = A.f; f.Q.value = A.q ?? 0.4; g.gain.value = A.g; l.frequency.value = A.lfo; lg.gain.value = A.g * 0.7; l.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(bus); src.start(); l.start(); s.nodes.push(src, l);
  }
  s.timer = setInterval(() => pump(s), 150); pump(s); return s;
}
function stopMusic(s) {
  if (!s) return; s.stopped = true; clearInterval(s.timer);
  s.bus.gain.cancelScheduledValues(ctx.currentTime); s.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.45);
  setTimeout(() => { for (const n of s.nodes) { try { n.stop(); } catch { /* already stopped */ } } s.bus.disconnect(); }, 3500);
}
/** Night (0..1) and rain (0..1) soften and slow the music a little; called every frame, cheap. */
export function setSkyMood(night = 0, rain = 0) {
  if (Math.abs(night - sky.night) < 0.01 && Math.abs(rain - sky.rain) < 0.01) return; sky.night = night; sky.rain = rain;
  if (ctx && session && session.lp) session.lp.frequency.setTargetAtTime(skyCutoff(), ctx.currentTime, 1.2);
}
/** Starts the music of a mood (rooftop, alley, market, undercroft, tower, sky) with a cross-fade; null stops it. */
export function setBed(mood) {
  const c = ensure(); if (!c) return; if (session && session.mood === mood) return;
  stopMusic(session); session = mood ? startMusic(mood) : null;
}

/* ------------------------------------------------------------ small sounds */
/** One voice of a meow: a triangle + sine pair following a pitch contour, through a moving vowel filter, with a little vibrato. */
function mewVoice(spec, t, pitch, len) {
  const c = ctx, dur = spec.dur * len, base = spec.base * pitch;
  const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), lp = c.createBiquadFilter(), g2 = c.createGain();
  o.type = 'triangle'; o2.type = 'sine';
  for (const [x, k] of [[o, 1], [o2, 2]]) spec.pitch.forEach(([u, m], i) => { const fr = base * m * k; if (i === 0) x.frequency.setValueAtTime(fr, t); else x.frequency.exponentialRampToValueAtTime(fr, t + dur * u); });
  const vs = [o, o2, g2]; let vib = null;
  if (spec.vib[0] > 0) { vib = c.createOscillator(); const vg = c.createGain(); vib.frequency.value = spec.vib[0]; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(base * spec.vib[1], t + dur * 0.55); vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); vib.start(t); vib.stop(t + dur + 0.05); }
  f.type = 'bandpass'; f.Q.value = 1.6; spec.vowel.forEach(([u, hz], i) => { if (i === 0) f.frequency.setValueAtTime(hz, t); else f.frequency.linearRampToValueAtTime(hz, t + dur * u); });
  lp.type = 'lowpass'; lp.frequency.value = 4800; g2.gain.value = 0.35; o2.connect(g2); g2.connect(f); o.connect(f); f.connect(lp); lp.connect(g);
  const v = spec.vol, a = Math.min(0.05, dur * 0.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(sfx); const r = c.createGain(); r.gain.value = 0.25; g.connect(r); r.connect(verbIn);
  o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  return dur;
}
let lastMeow = null;
/** A meow: one of several kinds (mew, long miao, chirp, trill, squeak, whine, grumble, double mew), never the same kind twice in a row. */
export function meow(pitch = 1) {
  const c = ensure(); if (!c) return; cap('meow');
  const m = pickMeow(lastMeow); lastMeow = m.kind; const t = c.currentTime + 0.005;
  const d = mewVoice(m.spec, t, m.pitch * pitch, m.len);
  if (m.spec.again) mewVoice(m.spec, t + d + m.spec.again.gap, m.pitch * pitch * m.spec.again.pitch, m.len * 0.9);
  return m.kind;
}
let stepFlip = false;
export const jump = () => { const c = ensure(); if (!c) return; voice({ f: 320, slide: 700, dur: 0.16, vol: 0.1, rv: 0.2 }); noise({ f: 900, to: 2400, dur: 0.12, vol: 0.02, q: 0.5 }); };
export const land = () => { const c = ensure(); if (!c) return; cap('thud'); voice({ f: 150, slide: 62, dur: 0.17, vol: 0.2 }); noise({ type: 'lowpass', f: 600, dur: 0.1, vol: 0.06 }); };
export const step = () => { const c = ensure(); if (!c) return; stepFlip = !stepFlip; noise({ f: stepFlip ? 1700 : 2300, q: 1.4, dur: 0.045, vol: 0.05 }); voice({ f: stepFlip ? 220 : 260, dur: 0.03, vol: 0.02 }); };
/** One soft note for the toy piano and the little games (midi number). */
export const note = (midi, inst = 'kalimba') => { const c = ensure(); if (!c) return; (INST[inst] || INST.kalimba)(mtof(midi), c.currentTime, 0.9, sfx); };
export const ui = () => { const c = ensure(); if (!c) return; const t = c.currentTime; voice({ f: 740, slide: 1180, dur: 0.08, vol: 0.09, t }); INST.bell(1760, t + 0.04, 0.5, sfx); };
/** A knocked-over thing lands: a wooden "tock". */
export const tock = () => { const c = ensure(); if (!c) return; cap('thud'); voice({ f: 460, slide: 230, dur: 0.1, vol: 0.14, rv: 0.2 }); noise({ f: 1100, q: 1, dur: 0.04, vol: 0.06 }); };
/** A pot rolls and clinks: a tiny ceramic bell. */
export const clink = () => { const c = ensure(); if (!c) return; cap('thud'); [[1, 1], [2.43, 0.5], [4.1, 0.25]].forEach(([r, a]) => voice({ f: 1250 * r, dur: 0.45 / r + 0.1, vol: 0.07 * a, rv: 0.4 })); noise({ f: 2600, q: 2, dur: 0.03, vol: 0.04 }); };
/** Something good: a little arpeggio of bells (pickups, favours). */
export function chime(n = 4, base = 84, gap = 0.075) {
  const c = ensure(); if (!c) return; cap('chime'); const t = c.currentTime, sc = [0, 4, 7, 12, 16, 19];
  for (let i = 0; i < n; i++) INST.box(mtof(base + sc[i % sc.length]), t + i * gap, 0.9, sfx);
  noise({ type: 'highpass', f: 5000, dur: 0.35, vol: 0.012, t: t + 0.05, rv: 0.5 });
}
export const pickup = () => chime(4, 79, 0.07);
export const success = () => { const c = ensure(); if (!c) return; cap('chime'); const t = c.currentTime; [72, 76, 79, 84, 88].forEach((m, i) => INST.bell(mtof(m), t + i * 0.09, 0.9, sfx)); [60, 67, 76].forEach((m) => INST.pad(mtof(m), t, 1.2, 0.8, sfx)); };
/** The sleepy tune of a nap: three falling notes. */
export const lullaby = () => { const c = ensure(); if (!c) return; cap('chime'); const t = c.currentTime; [88, 84, 79, 76].forEach((m, i) => INST.box(mtof(m), t + i * 0.34, 0.8, sfx)); };
/** Dot wakes up: two happy bloops. */
export const hello = () => { const c = ensure(); if (!c) return; cap('chime'); const t = c.currentTime; [[560, 840], [760, 1130]].forEach(([a, b], i) => voice({ f: a, slide: b, dur: 0.16, vol: 0.12, type: 'triangle', t: t + i * 0.17, rv: 0.4 })); INST.bell(2093, t + 0.36, 0.7, sfx); };
/** A door / gate sliding open. */
export const door = () => { const c = ensure(); if (!c) return; cap('door'); const t = c.currentTime; noise({ f: 220, to: 900, q: 0.9, dur: 0.85, vol: 0.07, atk: 0.2, t }); voice({ f: 90, slide: 140, dur: 0.8, vol: 0.1, t }); [72, 76, 79].forEach((m, i) => INST.bell(mtof(m + 12), t + 0.55 + i * 0.09, 0.7, sfx)); };
/** Scratching the post: four soft scritches. */
export const scritch = () => { const c = ensure(); if (!c) return; cap('scritch'); const t = c.currentTime; for (let i = 0; i < 5; i++) noise({ f: 3300 + i * 160, q: 1.2, dur: 0.07, vol: 0.05, t: t + i * 0.11 }); };
/** A purr: low, soft, wobbling noise for `dur` seconds. */
export function purr(dur = 2) {
  const c = ensure(); if (!c) return; cap('purr'); const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), o = c.createOscillator(), og = c.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 170; l.frequency.value = 24; lg.gain.value = 0.5; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1, t + 0.4); g.gain.setValueAtTime(0.1, t + dur - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.type = 'sine'; o.frequency.value = 52; og.gain.value = 0.5; l.connect(lg); lg.connect(g.gain); s.connect(f); o.connect(og); og.connect(f); f.connect(g); g.connect(sfx); s.start(t); o.start(t); l.start(t); for (const x of [s, o, l]) x.stop(t + dur + 0.05);
}
/** The held purr: a soft, wobbling low hum that swells while `on` and fades when it ends. k (0..1) makes it deeper and warmer (a friend is close). */
let purrNode = null;
export function purrLoop(on, k = 0) {
  const c = ensure(); if (!c) return;
  if (!purrNode) {
    if (!on) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), o = c.createOscillator(), og = c.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 170; l.frequency.value = 24; lg.gain.value = 0.5; g.gain.value = 0.0001;
    o.type = 'sine'; o.frequency.value = 52; og.gain.value = 0.5; l.connect(lg); lg.connect(g.gain); s.connect(f); o.connect(og); og.connect(f); f.connect(g); g.connect(sfx); s.start(); o.start(); l.start();
    purrNode = { g, f, o, l }; cap('purr');
  }
  const t = c.currentTime, n = purrNode; n.g.gain.setTargetAtTime(on ? 0.1 + 0.05 * k : 0.0001, t, on ? 0.35 : 0.25); n.f.frequency.setTargetAtTime(170 + 60 * k, t, 0.4); n.o.frequency.setTargetAtTime(52 - 4 * k, t, 0.4);
}
/** Rain on the roofs: a soft hiss plus little drops. k 0..1 is the strength; muffled = heard from indoors (the cafe window). */
let rainNode = null;
export function rainLoop(k = 0, muffled = false) {
  const c = ensure(); if (!c) return;
  if (!rainNode) {
    if (k <= 0.01) return;
    const s = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.8; hp.type = 'highpass'; hp.frequency.value = 700; lp.type = 'lowpass'; lp.frequency.value = 5200; g.gain.value = 0.0001;
    s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(sfx); s.start(); rainNode = { g, lp, drop: 0, cap: 0 };
  }
  const t = c.currentTime, n = rainNode; n.g.gain.setTargetAtTime(k > 0.01 ? (muffled ? 0.025 : 0.05) * k : 0.0001, t, 0.8); n.lp.frequency.setTargetAtTime(muffled ? 1100 : 5200, t, 0.5);
  if (k > 0.05) { if (t - n.cap > 6) { n.cap = t; cap('rain'); } n.drop -= 1; if (n.drop <= 0) { n.drop = Math.max(2, Math.round(14 - 10 * k)); if (Math.random() < 0.7) voice({ f: 1800 + Math.random() * 2600, slide: 900 + Math.random() * 500, dur: 0.05, vol: (muffled ? 0.01 : 0.022) * k, type: 'sine', rv: 0.3, atk: 0.001, pan: Math.random() * 1.2 - 0.6 }); } }
}
/** Far-away thunder: a long, soft rumble. */
export function thunder() {
  const c = ensure(); if (!c) return; cap('thunder'); const t = c.currentTime + 0.05;
  noise({ f: 160, to: 55, type: 'lowpass', q: 0.7, dur: 3.2, vol: 0.16, atk: 0.35, t, rv: 0.6 }); noise({ f: 90, to: 40, type: 'lowpass', q: 0.7, dur: 2.2, vol: 0.12, atk: 0.2, t: t + 0.6 });
  voice({ f: 52, slide: 34, dur: 2.4, vol: 0.09, atk: 0.3, t, rv: 0.4 });
}
/** A short burst of Tinker "chatter": soft marimba bloops on a pentatonic scale, one voice per speaker (seed). */
export function blip(seed = 1) {
  const c = ensure(); if (!c) return; cap('glyphs'); let h = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280; const t = c.currentTime, sc = [0, 2, 4, 7, 9], base = 60 + (h % 7);
  for (let i = 0; i < 6; i++) { h = (h * 9301 + 49297) % 233280; const m = base + sc[h % 5] + (h % 3 ? 12 : 0), f = mtof(m); voice({ f, slide: f * (h % 2 ? 1.06 : 0.94), dur: 0.11, vol: 0.075, t: t + i * 0.075, rv: 0.3, atk: 0.003 }); voice({ f: f * 2, dur: 0.05, vol: 0.018, t: t + i * 0.075 }); }
}
/** A burst of tiny scuttling ticks: the closer the swarm, the louder (near is the distance of the nearest mite in metres). */
export function skitter(near = 10) {
  const c = ensure(); if (!c) return; const v = Math.max(0, Math.min(1, (9 - near) / 8)) * 0.07; if (v <= 0.004) return; cap('skitter'); const t = c.currentTime;
  for (let i = 0; i < 3; i++) noise({ f: 3000 + Math.random() * 1800, q: 2, dur: 0.02, vol: v, t: t + i * 0.045 + Math.random() * 0.03 });
}
/** Dot's UV burst: a shimmering glissando and a few falling sparkles. */
export const zap = () => { const c = ensure(); if (!c) return; cap('zap'); const t = c.currentTime; voice({ f: 260, slide: 2200, dur: 0.38, vol: 0.1, type: 'triangle', rv: 0.6, lp: 3500 }); [88, 91, 95, 98].forEach((m, i) => INST.bell(mtof(m), t + 0.12 + i * 0.07, 0.5, sfx)); };

/** The fans of the tower: one low, soft hum, louder and higher the closer and faster the nearest spinning fan (k 0..1, speed in rad/s). */
let whirrNode = null;
export function whirr(k = 0, speed = 0) {
  const c = ensure(); if (!c) return;
  if (k > 0.25 && speed > 0) cap('whirr');
  if (!whirrNode) { if (k <= 0) return; const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 280; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(sfx); o.start(); whirrNode = { o, g }; }
  whirrNode.g.gain.setTargetAtTime(0.07 * Math.max(0, Math.min(1, k)), c.currentTime, 0.12); whirrNode.o.frequency.setTargetAtTime(52 + speed * 4, c.currentTime, 0.2);
}
/** The finale's swell: a rising major arpeggio of bells over a warm chord. */
export function swell() {
  const c = ensure(); if (!c) return; cap('swell'); const t = c.currentTime;
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => INST.bell(mtof(m), t + i * 0.38, 0.9, sfx)); [48, 55, 60, 64, 67].forEach((m) => INST.pad(mtof(m), t, 3.2, 0.9, sfx));
}
