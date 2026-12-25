/* Sound: one context, two volumes, effects made on the spot, the music on its own bus. */
import { createMusic } from './music.js';

export function createAudio() {
  let ctx = null, sfx, music, vol = { music: 0.7, sfx: 0.8 }, wantTrack = null, noise, ears = { x: 0, z: 0, yaw: 0 }, wind = null;
  function unlock() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C({ latencyHint: 'interactive' });
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = vol.sfx; sfx.connect(comp);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      music = createMusic(ctx, comp); music.volume(vol.music);
      if (wantTrack) music.play(wantTrack);
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.8; g.gain.value = 0; n.connect(f).connect(g).connect(sfx); n.start(); wind = { f, g };
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  const T = () => ctx.currentTime;
  const place = at => { if (!at) return [1, 0]; const dx = at.x - ears.x, dz = at.z - ears.z, d = Math.hypot(dx, dz); const right = -(Math.cos(ears.yaw) * dx - Math.sin(ears.yaw) * dz); return [1 / (1 + d * d * 0.012), Math.max(-0.8, Math.min(0.8, right / 9))]; };
  function chan(at, v) { const g = ctx.createGain(), [k, p] = place(at); g.gain.value = v * k; if (p && ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = p; g.connect(s).connect(sfx); } else g.connect(sfx); return g; }
  const ok = () => ctx && ctx.state === 'running' && vol.sfx > 0;
  function nz(at, { f = 1200, to = f, q = 1, d = 0.2, v = 0.4, a = 0.004, type = 'bandpass', delay = 0 }) { if (!ok()) return; const t = T() + delay, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d); b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); n.connect(b).connect(g).connect(chan(at, 1)); n.start(t, Math.random()); n.stop(t + d + 0.02); }
  function tone(at, { f = 440, to = f, d = 0.2, v = 0.3, type = 'sine', a = 0.004, delay = 0 }) { if (!ok()) return; const t = T() + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g).connect(chan(at, 1)); o.start(t); o.stop(t + d + 0.02); }
  const metal = (at, base, v, d = 0.5) => { for (const [r, k] of [[1, 1], [1.51, 0.7], [2.33, 0.5], [3.17, 0.35], [4.6, 0.2]]) tone(at, { f: base * r, d: d / Math.sqrt(r), v: v * k, type: r > 2 ? 'sine' : 'triangle' }); };
  const S = {
    swing: (h, w) => nz(null, { f: h ? 500 : 900, to: h ? 1500 : 2600, d: h ? 0.28 : 0.15, v: w === 'glaive' ? 0.3 : 0.22, q: 1.4, a: 0.03 }),
    hit: (at, how, big) => { nz(at, { f: 2600, to: 500, d: 0.09, v: 0.5 }); tone(at, { f: how === 'heavy' || big ? 130 : 190, to: 48, d: 0.2, v: how === 'heavy' ? 0.75 : 0.5 }); if (how === 'riposte') metal(at, 620, 0.2, 0.7); },
    smoke: at => nz(at, { f: 700, to: 200, d: 0.35, v: 0.2, q: 0.5 }),
    hurt: () => { tone(null, { f: 160, to: 60, d: 0.28, v: 0.6, type: 'triangle' }); nz(null, { f: 900, to: 200, d: 0.16, v: 0.4 }); },
    block: at => { metal(at, 340, 0.2, 0.3); nz(at, { f: 1800, to: 700, d: 0.08, v: 0.4 }); },
    parry: at => { metal(at, 880, 0.3, 1.3); tone(at, { f: 1760, d: 0.9, v: 0.2 }); nz(at, { f: 5200, to: 2600, d: 0.25, v: 0.3 }); },
    telegraph: (at, strong) => { tone(at, { f: strong ? 300 : 980, to: strong ? 420 : 1320, d: strong ? 0.4 : 0.16, v: strong ? 0.2 : 0.1, type: strong ? 'sawtooth' : 'sine', a: 0.02 }); },
    dodge: () => nz(null, { f: 480, to: 1300, d: 0.22, v: 0.22, q: 0.7, a: 0.03 }), perfect: () => { tone(null, { f: 660, to: 990, d: 0.35, v: 0.14 }); },
    step: (surf, k) => nz(null, { f: surf === 'sand' || surf === 'grass' ? 700 : surf === 'water' ? 1100 : surf === 'wood' ? 330 : 1700, to: surf === 'water' ? 400 : 260, d: surf === 'water' ? 0.2 : 0.07, v: 0.07 * k, q: 0.8 }),
    roar: (at, k = 1) => { for (const f of [62, 78, 93]) tone(at, { f: f * k * 1.5, to: f * k * 0.8, d: 1.2, v: 0.35, type: 'sawtooth', a: 0.12 }); nz(at, { f: 500 * k, to: 160, d: 1.2, v: 0.6, q: 0.7, a: 0.1 }); },
    slam: at => { tone(at, { f: 95, to: 30, d: 0.6, v: 0.95 }); nz(at, { f: 500, to: 80, d: 0.5, v: 0.6, type: 'lowpass' }); },
    whoosh: at => nz(at, { f: 300, to: 1100, d: 0.3, v: 0.4, a: 0.05 }), arrow: at => { nz(at, { f: 3000, to: 1200, d: 0.12, v: 0.25 }); tone(at, { f: 300, to: 180, d: 0.09, v: 0.2, type: 'triangle' }); },
    fire: at => { nz(at, { f: 260, to: 900, d: 0.7, v: 0.6, type: 'lowpass', a: 0.05 }); tone(at, { f: 70, to: 40, d: 0.5, v: 0.4 }); }, beam: at => { for (const f of [330, 495, 660]) tone(at, { f, to: f * 1.02, d: 0.5, v: 0.12, type: 'sawtooth' }); },
    utter: () => { for (const f of [110, 165, 220, 277]) tone(null, { f, to: f * 1.01, d: 1.3, v: 0.22, type: 'sawtooth', a: 0.05 }); metal(null, 440, 0.1, 1); },
    heal: () => { [523, 659, 784].forEach((f, i) => tone(null, { f, d: 0.5, v: 0.14, delay: i * 0.07 })); nz(null, { f: 900, to: 1800, d: 0.3, v: 0.08 }); },
    pickup: () => [587, 784, 1175].forEach((f, i) => tone(null, { f, d: 0.45, v: 0.14, delay: i * 0.06, type: 'triangle' })), sistrum: (v = 0.3) => { for (let i = 0; i < 5; i++) nz(null, { f: 6200, to: 5200, d: 0.07, v: v * (1 - i * 0.14), delay: i * 0.07, q: 3 }); },
    ui: () => tone(null, { f: 660, to: 700, d: 0.06, v: 0.08, type: 'triangle' }), kill: at => { tone(at, { f: 420, to: 90, d: 0.7, v: 0.2, type: 'triangle' }); nz(at, { f: 1400, to: 200, d: 0.8, v: 0.2, q: 0.5 }); },
    brazier: () => { S.fire(); [220, 330, 440, 660].forEach((f, i) => tone(null, { f, d: 1.4, v: 0.1, delay: 0.1 + i * 0.09, a: 0.05 })); }, level: () => [392, 494, 587, 784].forEach((f, i) => tone(null, { f, d: 0.6, v: 0.13, delay: i * 0.08, type: 'triangle' })),
    fanfare: () => { [294, 370, 440, 587].forEach((f, i) => { tone(null, { f, d: 1.5 - i * 0.2, v: 0.16, delay: i * 0.13, type: 'sawtooth', a: 0.03 }); }); S.sistrum(0.4); }, death: () => { [220, 208, 165, 110].forEach((f, i) => tone(null, { f, to: f * 0.97, d: 1.3, v: 0.2, delay: i * 0.28, a: 0.05 })); },
    stone: at => { nz(at, { f: 180, to: 90, d: 0.7, v: 0.7, type: 'lowpass' }); tone(at, { f: 60, to: 48, d: 0.6, v: 0.4 }); }, gate: at => { nz(at, { f: 240, to: 120, d: 2.2, v: 0.5, type: 'lowpass', a: 0.2 }); metal(at, 98, 0.2, 1.6); }, water: at => nz(at, { f: 700, to: 300, d: 1.4, v: 0.35, a: 0.3, q: 0.6 }), splash: at => { nz(at, { f: 1500, to: 300, d: 0.5, v: 0.5 }); },
    solved: () => { [440, 554, 659, 880, 1109].forEach((f, i) => tone(null, { f, d: 1.1, v: 0.12, delay: i * 0.1, a: 0.02 })); S.sistrum(0.3); }, fail: () => { tone(null, { f: 196, to: 147, d: 0.5, v: 0.2, type: 'triangle' }); tone(null, { f: 185, to: 139, d: 0.5, v: 0.2, type: 'triangle' }); }, lamp: () => { nz(null, { f: 500, to: 1200, d: 0.25, v: 0.25 }); tone(null, { f: 740, d: 0.6, v: 0.12 }); },
    cat: () => { tone(null, { f: 520, to: 700, d: 0.14, v: 0.09, type: 'triangle' }); tone(null, { f: 700, to: 430, d: 0.26, v: 0.09, type: 'triangle', delay: 0.13 }); }, talk: k => tone(null, { f: 150 * k, to: 135 * k, d: 0.05, v: 0.035, type: 'triangle' }), guardBreak: () => { metal(null, 210, 0.3, 0.7); S.hurt(); }, hull: at => { nz(at, { f: 300, to: 140, d: 0.25, v: 0.6 }); tone(at, { f: 120, to: 70, d: 0.2, v: 0.5 }); },
  };
  return {
    unlock, get ctx() { return ctx; }, sfx: new Proxy(S, { get: (o, k) => (...a) => { if (ok()) o[k]?.(...a); } }),
    ears(x, z, yaw) { ears = { x, z, yaw }; }, wind(k) { if (wind) { wind.g.gain.setTargetAtTime(k * 0.5, T(), 0.3); wind.f.frequency.setTargetAtTime(300 + k * 500, T(), 0.4); } },
    track(n) { wantTrack = n; music?.play(n); }, mood(m) { music?.setMood(m); }, duck(s) { music?.duck(s); },
    volumes(m, s) { vol = { music: m, sfx: s }; music?.volume(m); if (sfx) sfx.gain.value = s; },
    update() { music?.update(); }, suspend() { ctx?.suspend().catch(() => {}); }, resume() { if (ctx) ctx.resume().catch(() => {}); },
  };
}
