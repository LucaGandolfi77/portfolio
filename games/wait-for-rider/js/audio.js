// Every sound is made here: rain, fridge, footsteps, a doorbell with bad news in it. No files, no borrowed music.
let ac = null, out, sfx, amb, noise, brown, on = true, mood = { home: 1, power: 1, fear: 0, act: 1, loc: 'home' }, nodes = null, timer = 0, beatAt = 0, noteAt = 0;
export const audioState = () => ac?.state || 'none';
export function unlock() {
  if (!ac) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 4; const m = ac.createGain(); m.gain.value = .9; out.connect(m); m.connect(ac.destination);
    sfx = ac.createGain(); amb = ac.createGain(); amb.gain.value = 0; sfx.connect(out); amb.connect(out);
    const n = ac.sampleRate * 2, mk = f => { const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); f(d); return b; }; noise = mk(d => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
    brown = mk(d => { let v = 0; for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * .04) / 1.02; d[i] = v * 6; } for (let i = 0; i < 2000; i++) { const w = i / 2000; d[i] = d[i] * w + d[n - 2000 + i] * (1 - w); } }); bed();
  }
  if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); amb.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .3); if (!timer) timer = setInterval(tick, 200);
}
export function setSound(v) { on = v; if (ac) { amb.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .1); sfx.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); } }
export function pause(h) { if (!ac) return; if (h) { clearInterval(timer); timer = 0; ac.suspend().catch(() => {}); } else unlock(); }
function bed() {
  const loop = (b, type, f, q, g) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; a.gain.value = g; s.connect(l); l.connect(a); a.connect(amb); s.start(0, Math.random()); return { l, a }; };
  const hum = ac.createOscillator(), h2 = ac.createOscillator(), hg = ac.createGain(), hl = ac.createBiquadFilter(); hum.type = 'sawtooth'; hum.frequency.value = 50; h2.frequency.value = 100.6; hl.type = 'lowpass'; hl.frequency.value = 170; hg.gain.value = 0; hum.connect(hl); h2.connect(hl); hl.connect(hg); hg.connect(amb); hum.start(); h2.start();
  nodes = { rain: loop(brown, 'lowpass', 900, .3, .1), drops: loop(noise, 'bandpass', 5200, .6, 0), hum: hg };
}
/** What the room sounds like now. */
export function setMood(m) {
  mood = { ...mood, ...m }; if (!nodes) return; const t = ac.currentTime, L = mood.loc; nodes.rain.a.gain.setTargetAtTime(L === 'street' ? .34 : L === 'home' ? .15 : .07, t, .5); nodes.rain.l.frequency.setTargetAtTime(L === 'street' ? 3200 : 700, t, .5); nodes.drops.a.gain.setTargetAtTime(L === 'street' ? .025 : L === 'home' ? .003 : 0, t, .5); nodes.hum.gain.setTargetAtTime(L === 'home' && mood.power ? .035 : 0, t, .15);
}
function tick() {
  if (!ac || ac.state !== 'running' || !on) return; const t = ac.currentTime;
  if (mood.fear > 52) { if (t > beatAt) { const g = Math.min(.5, (mood.fear - 48) * .012); thump(t + .02, 52, g); thump(t + .22, 44, g * .7); beatAt = t + 1.15 - (mood.fear - 50) * .009; } }
  // a very patient tune: a few bells that never quite finish the phrase
  if (t > noteAt) { const S = [[0, 4, 7, 11, 14], [0, 3, 7, 10, 14], [0, 3, 6, 10, 13]][mood.act - 1] || [0, 3, 7]; if (noteAt) { const r = mood.loc === 'street' ? 50 : 57, k = S[Math.random() * S.length | 0]; bell(r + k, t + .05, .022, 3.4); if (Math.random() < .4) bell(r + k + 12, t + .42, .012, 3); } noteAt = t + 3.5 + Math.random() * 6; }
}
const pan = p => { if (!ac.createStereoPanner) return sfx; const s = ac.createStereoPanner(); s.pan.value = p; s.connect(sfx); return s; };
let dst = null, dull = false;
const env = (a, t, g, d, at = .003) => { a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + at); a.gain.exponentialRampToValueAtTime(.0001, t + at + d); };
function tone(f, t, d, g, type = 'sine', f2, at) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(a, t, g, d, at); o.connect(a); a.connect(dst || sfx); o.start(t); o.stop(t + d + (at || 0) + .05); }
function hush(f, q, t, d, g, type = 'bandpass', f2, at) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f * (dull ? .5 : 1), t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); env(a, t, g * (dull ? .7 : 1), d, at); s.connect(b); b.connect(a); a.connect(dst || sfx); s.start(t, Math.random()); s.stop(t + d + (at || 0) + .05); }
function thump(t, f, g) { const k = dst; dst = sfx; tone(f * 1.6, t, .16, g, 'sine', f); dst = k; }
function bell(m, t, g, d) { const k = dst; dst = amb; const f = 440 * 2 ** ((m - 69) / 12); tone(f, t, d, g); tone(f * 2.76, t, d * .35, g * .35); tone(f * 5.4, t, d * .12, g * .15); dst = k; }
const S = {
  phone: t => { for (const o of [0, .22]) { tone(158, t + o, .15, .16, 'square', 150, .02); hush(420, 3, t + o, .15, .16); } tone(1244, t + .05, .3, .05); tone(1661, t + .2, .4, .05); },
  buzz: t => { for (const o of [0, .42]) { tone(118, t + o, .3, .2, 'sawtooth', 116, .01); tone(237, t + o, .3, .08, 'square', 233, .01); } },
  poweroff: t => { tone(190, t, 1.3, .16, 'sawtooth', 28); hush(900, 1, t, .05, .5); }, breaker: t => { hush(1400, 2, t, .05, .9); tone(130, t, .1, .4); tone(50, t + .15, .8, .1, 'sawtooth', 100, .3); },
  slide: t => hush(3600, .8, t, .4, .3, 'bandpass', 1700, .08), meow: t => { tone(520, t, .22, .1, 'triangle', 780, .08); tone(780, t + .24, .42, .11, 'triangle', 430, .04); tone(1560, t + .24, .35, .03, 'sine', 880, .04); }, purr: t => { for (let i = 0; i < 26; i++) hush(150, 2, t + i * .042, .03, .5 * Math.sin(i / 26 * Math.PI)); },
  steps: t => { for (let i = 0; i < 6; i++) { hush(260, 1.4, t + i * .62, .1, .6 + i * .08); tone(82, t + i * .62, .1, .3); hush(1700, 2, t + i * .62 + .03, .03, .1); } }, walk: t => { for (let i = 0; i < 3; i++) { hush(320, 1.2, t + i * .2, .07, .35); } },
  ring: t => { for (const o of [0, .9]) for (let i = 0; i < 9; i++) { tone(i % 2 ? 1480 : 1244, t + o + i * .05, .06, .075, 'triangle'); } }, knock3: t => { for (let i = 0; i < 3; i++) { hush(320, 2, t + i * .55, .09, 1.1); tone(125, t + i * .55, .12, .5); } },
  moped: t => { for (let i = 0; i < 34; i++) { const k = i / 34; tone(74 + 26 * Math.sin(k * 3), t + i * .05, .05, .13 * Math.min(1, k * 3) * (1 - k * .5), 'sawtooth'); hush(500, 1, t + i * .05, .04, .12 * (1 - k * .5)); } tone(60, t + 1.75, .25, .2, 'sawtooth', 25); },
  slam: t => { hush(190, .7, t, .35, 1.6, 'lowpass'); tone(70, t, .5, .8, 'sine', 34); hush(1500, 1, t, .05, .5); hush(260, 1, t + .28, .5, .22); }, creak: t => { for (let i = 0; i < 16; i++) tone(330 + 160 * Math.sin(i * .5) + i * 8, t + i * .062 + Math.random() * .02, .05, .055, 'sawtooth'); },
  ding: t => { for (const [f, o] of [[659, 0], [523, .62]]) { tone(f, t + o, 1.5, .24); tone(f * 2.01, t + o, .8, .07); tone(f * 3.9, t + o, .25, .04); hush(3000, 3, t + o, .02, .3); } }, bell: t => { for (let i = 0; i < 12; i++) tone(1150, t + i * .035, .06, .08, 'square'); },
  static: t => { hush(2200, .5, t, 1.1, .16, 'bandpass', 1500, .05); for (let i = 0; i < 7; i++) hush(4200, 3, t + Math.random(), .02, .3); }, bolt: t => { hush(2100, 4, t, .05, .9); tone(210, t, .08, .3); hush(1500, 3, t + .13, .06, 1); tone(150, t + .13, .1, .35); },
  scrape: t => { for (let i = 0; i < 9; i++) hush(520 + 60 * (i % 3), 4, t + i * .045, .06, .55); tone(140, t, .4, .07, 'sawtooth', 118); }, keys: t => { for (let i = 0; i < 7; i++) tone(2300 + Math.random() * 2400, t + i * .045, .12, .05); }, wipe: t => { tone(700, t, .22, .04, 'triangle', 1150, .05); hush(2600, 1, t, .4, .22, 'bandpass', 1500, .1); },
  fridge: t => { hush(240, 1, t, .14, .9); hush(900, 1, t + .08, .3, .12, 'bandpass', 500, .05); for (let i = 0; i < 3; i++) tone(2700 + i * 310, t + .15 + i * .05, .15, .02); }, click: t => { hush(2500, 3, t, .02, .5); }, timer: t => { hush(1700, 3, t, .03, .9); tone(180, t, .06, .3); for (let i = 0; i < 6; i++) hush(3000, 5, t + .25 + i * .25, .012, .12); },
  water: t => { hush(900, .8, t, 1.3, .32, 'bandpass', 1700, .2); for (let i = 0; i < 14; i++) tone(420 + Math.random() * 700, t + Math.random() * 1.2, .05, .035, 'sine', 900); }, salt: t => { for (let i = 0; i < 9; i++) hush(5200, 3, t + i * .03, .02, .22); S.boil(t + .3); }, eat: t => { for (let i = 0; i < 3; i++) { tone(3100, t + i * .5, .2, .03); hush(700, 1, t + i * .5 + .15, .12, .3); } },
  boil: t => { for (let i = 0; i < 22; i++) tone(160 + Math.random() * 260, t + Math.random() * 1.3, .07, .09, 'sine', 460); hush(600, .7, t, 1.3, .12, 'lowpass', 500, .2); }, hiss: t => hush(5200, .6, t, 1.3, .34, 'highpass', 3000, .03), sting: t => { for (const m of [146, 155, 220, 233]) tone(m, t, 1.6, .09, 'sawtooth', m * .985, .02); hush(300, 1, t, .5, .5); },
  tap: t => hush(1900, 3, t, .018, .2), paper: t => hush(3800, .8, t, .16, .22, 'bandpass', 2200, .02), print: t => { for (let i = 0; i < 22; i++) hush(2300 + (i % 3) * 300, 5, t + i * .055, .035, .28); }, key: t => tone(988, t, .09, .07), good: t => { [64, 68, 71, 76].forEach((m, i) => { const f = 440 * 2 ** ((m - 69) / 12); tone(f, t + i * .11, 1.1, .1); tone(f * 2.76, t + i * .11, .3, .03); }); }, clue: t => { tone(1318, t, .5, .06); tone(1760, t + .1, .7, .06); hush(2400, 2, t, .03, .4); },
};
export const SOUNDS = Object.keys(S);
/** p = -1 left … 1 right; back = behind the listener */
export function play(id, p = 0, back = false) { if (!ac || !on || ac.state !== 'running' || !S[id]) return; dst = pan(p * .85); dull = back; S[id](ac.currentTime + .01); dst = null; dull = false; }
