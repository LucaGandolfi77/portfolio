/** Voices heard through a telephone: a murmur with each speaker's pitch, pace and mouth. The words are in the subtitles. */
import type { Voice } from '../sim/types';
interface Mouth { f0: number; range: number; rate: number; size: number; breath: number; shake: number; gain: number }
const M: Record<Voice, Mouth> = {
  sophie: { f0: 214, range: .22, rate: 5.6, size: 1.12, breath: .12, shake: 0, gain: .30 }, mum: { f0: 188, range: .16, rate: 4.4, size: 1.06, breath: .2, shake: .01, gain: .27 }, daniel: { f0: 112, range: .14, rate: 5.0, size: .92, breath: .1, shake: 0, gain: .36 },
  operator: { f0: 172, range: .09, rate: 3.9, size: 1.03, breath: .26, shake: .014, gain: .29 }, child: { f0: 298, range: .24, rate: 4.3, size: 1.3, breath: .2, shake: .01, gain: .24 }, false: { f0: 210, range: .035, rate: 5.0, size: 1.1, breath: .02, shake: 0, gain: .32 }, orsi: { f0: 102, range: .2, rate: 3.6, size: .95, breath: .3, shake: .03, gain: .33 }, emma: { f0: 220, range: .1, rate: 5, size: 1.1, breath: .2, shake: 0, gain: 0 },
};
const V: Record<string, [number, number, number]> = { a: [780, 1220, 2600], e: [500, 1850, 2550], i: [310, 2200, 2950], o: [480, 860, 2450], u: [340, 780, 2300], y: [330, 1900, 2700] };
let bus: { c: AudioContext; mob: AudioNode; land: AudioNode; to: AudioNode } | null = null; let noise: AudioBuffer | null = null;
function wire(c: AudioContext, to: AudioNode) {
  if (bus?.c === c && bus.to === to) return bus; const mk = (lo: number, hi: number, dr: number) => { const a = c.createBiquadFilter(), b = c.createBiquadFilter(), s = c.createWaveShaper(); a.type = 'highpass'; a.frequency.value = lo; b.type = 'lowpass'; b.frequency.value = hi; const cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * dr) / Math.tanh(dr); } s.curve = cv; a.connect(s).connect(b).connect(to); return a; };
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (bus = { c, to, mob: mk(320, 3500, 1.6), land: mk(420, 2700, 3.2) });
}
/** syllables from the letters themselves, so the murmur has the rhythm of the line */
export function syllables(text: string): { v: string; stop: number; hiss: boolean; pause: number }[] {
  const out: { v: string; stop: number; hiss: boolean; pause: number }[] = []; const s = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let cons = '';
  for (const ch of s) { if (V[ch]) { if (out.length && cons === '' && out[out.length - 1].pause === 0) { cons = ''; continue; } out.push({ v: ch, stop: /[ptkbdgcq]/.test(cons) ? 1 : 0, hiss: /[sfzvhx]/.test(cons), pause: 0 }); cons = ''; } else if (/[.!?…:]/.test(ch)) { if (out.length) out[out.length - 1].pause = .34; } else if (/[,;–-]/.test(ch)) { if (out.length) out[out.length - 1].pause = .16; } else if (ch === ' ') { cons += ''; } else cons += ch; } return out.slice(0, 60);
}
export function speak(c: AudioContext, to: AudioNode, who: Voice, text: string, land: boolean): number {
  const b = wire(c, to), m = M[who], S = syllables(text); if (!S.length || !m.gain) return 0; const dst = land ? b.land : b.mob, T0 = c.currentTime + .08; let t = T0; const total = S.reduce((n, s) => n + 1 / m.rate + s.pause, 0), ask = /\?\s*$/.test(text);
  const o = c.createOscillator(), o2 = c.createOscillator(), amp = c.createGain(), pre = c.createGain(), vib = c.createOscillator(), vg = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; pre.gain.value = 1; amp.gain.value = 0; vib.frequency.value = 5.1; vg.gain.value = m.f0 * (.006 + m.shake); vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); const g2 = c.createGain(); g2.gain.value = .5; o.connect(pre); o2.connect(g2).connect(pre);
  const br = c.createBufferSource(), bg = c.createGain(); br.buffer = noise; br.loop = true; bg.gain.value = m.breath * .5; br.connect(bg).connect(pre); pre.connect(amp); const F = [0, 1, 2].map((i) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = [7, 10, 11][i]; g.gain.value = [1.5, 1.0, .5][i]; amp.connect(f).connect(g).connect(dst); return f; });
  const sg = c.createGain(), sf = c.createBiquadFilter(), sn = c.createBufferSource(); sn.buffer = noise; sn.loop = true; sf.type = 'highpass'; sf.frequency.value = 2300; sg.gain.value = 0; sn.connect(sf).connect(sg).connect(dst);
  S.forEach((s, i) => {
    const d = 1 / m.rate * (.82 + Math.random() * .36), u = (t - T0) / total, stress = i % 3 === 0 ? 1 : .55, v = V[s.v], end = i === S.length - 1; let p = m.f0 * (1 + m.range * (.55 - u * .95) + m.range * stress * .45 * (Math.random() * .7 + .5)); if (ask && u > .75) p *= 1 + m.range * 1.6 * (u - .75) * 4; if (end && !ask) p *= 1 - m.range * .5;
    for (const q of [o, o2]) q.frequency.setTargetAtTime(p, t, .035); F.forEach((f, k) => f.frequency.setTargetAtTime(v[k] * m.size * (1 + (Math.random() - .5) * .05), t, .028)); if (s.hiss) { sg.gain.setValueAtTime(m.gain * .10, t); sg.gain.setTargetAtTime(0, t + .05, .02); } else if (s.stop) { sg.gain.setValueAtTime(m.gain * .16, t + .025); sg.gain.setTargetAtTime(0, t + .03, .008); }
    const on = t + (s.stop ? .045 : s.hiss ? .05 : .01); amp.gain.setTargetAtTime(m.gain * (.6 + .4 * stress), on, .018); amp.gain.setTargetAtTime(m.gain * .22, on + d * .55, .03); if (s.pause || end) amp.gain.setTargetAtTime(0, t + d * .9, .035); t += d + s.pause;
  });
  const E = t + .3; for (const n of [o, o2, vib, br, sn]) { n.start(T0); n.stop(E); } o.onended = () => { for (const n of [pre, amp, sg, ...F]) n.disconnect(); }; return t - T0;
}
